const toneNames = {
  1: 'high flat',
  2: 'high rising',
  3: 'mid flat',
  4: 'low falling',
  5: 'low rising',
  6: 'low flat',
};
const tones = Object.keys(toneNames).map(Number);

const toneFilter = document.querySelector('#tone-filter');
const toneOptions = document.querySelector('#tone-options');
const referenceAudio = document.querySelector('#reference-audio');
const referenceButtons = document.querySelector('#reference-buttons');
const referenceStatus = document.querySelector('#reference-status');
const round = document.querySelector('#round');
const score = document.querySelector('#score');
const audio = document.querySelector('#clip');
const play = document.querySelector('#play');
const answers = document.querySelector('#answers');
const feedback = document.querySelector('#feedback');
const next = document.querySelector('#next');
const clips = await loadClips();

let selectedTones = [];
let pool = [];
let remaining = [];
let current;
let correct = 0;
let attempted = 0;
let heard = false;
let answered = false;

async function loadClips() {
  try {
    const response = await fetch('clips.json');
    if (!response.ok) throw new Error('Clip list unavailable');
    return await response.json();
  } catch {
    feedback.textContent = 'The clip list could not load. Reload the page to try again.';
    return [];
  }
}

function toneOf(clip) {
  return Number(clip.at(-1));
}

function shuffle(items) {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index--) {
    const swap = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swap]] = [shuffled[swap], shuffled[index]];
  }
  return shuffled;
}

function updateScore() {
  round.textContent = `Clip ${attempted + 1}`;
  score.textContent = `${correct} / ${attempted} correct`;
}

function showReferences() {
  referenceAudio.pause();
  referenceStatus.textContent = '';
  const buttons = selectedTones.map(tone => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = `▶ ${tone} · ${toneNames[tone]}`;
    button.addEventListener('click', async () => {
      audio.pause();
      referenceStatus.textContent = '';
      referenceAudio.src = `media/si${tone}.wav`;
      try {
        await referenceAudio.play();
      } catch (error) {
        if (error.name !== 'AbortError') {
          referenceStatus.textContent = 'The example could not play. Try it again.';
        }
      }
    });
    return button;
  });
  referenceButtons.replaceChildren(...buttons);
}

function showClip(autoplay = false) {
  if (!remaining.length) {
    remaining = shuffle(pool);
    if (remaining.length > 1 && remaining.at(-1) === current) {
      [remaining[0], remaining[remaining.length - 1]] =
        [remaining.at(-1), remaining[0]];
    }
  }
  current = remaining.pop();
  heard = false;
  answered = false;
  audio.src = `media/${current}.wav`;
  play.disabled = false;
  play.textContent = '▶ Play clip';
  next.disabled = true;
  feedback.textContent = 'Play the clip to hear the syllable.';

  answers.style.setProperty('--choices', selectedTones.length);
  const buttons = selectedTones.map(tone => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'answer';
    button.dataset.tone = String(tone);
    button.textContent = tone;
    button.setAttribute('aria-label', `Tone ${tone}`);
    button.disabled = true;
    button.addEventListener('click', () => grade(tone));
    return button;
  });
  answers.replaceChildren(...buttons);
  updateScore();
  if (autoplay) void playClip();
}

async function playClip() {
  if (play.disabled) return;
  referenceAudio.pause();
  const requested = current;
  try {
    audio.currentTime = 0;
    await audio.play();
  } catch (error) {
    if (requested !== current || error.name === 'AbortError') return;
    feedback.textContent = 'This clip could not play. Try again or go to the next clip.';
    next.disabled = false;
    return;
  }
  if (requested !== current) return;
  play.textContent = '↻ Replay clip';
  if (answered) return;
  heard = true;
  next.disabled = true;
  for (const button of answers.children) button.disabled = false;
  feedback.textContent = 'Which tone did you hear?';
}

function grade(guess) {
  if (!heard || answered || !selectedTones.includes(guess)) return;
  answered = true;
  const actual = toneOf(current);
  attempted++;
  if (guess === actual) correct++;
  score.textContent = `${correct} / ${attempted} correct`;
  for (const button of answers.children) {
    const tone = Number(button.dataset.tone);
    button.disabled = true;
    if (tone === actual) button.classList.add('correct');
    if (tone === guess && guess !== actual) button.classList.add('incorrect');
  }
  const result = guess === actual ? 'Correct.' : 'The answer was';
  feedback.textContent = `${result} ${current} · tone ${actual}, ${toneNames[actual]}.`;
  next.disabled = false;
}

function updateToneSelection() {
  const choices = [...toneOptions.querySelectorAll('input')];
  const checked = choices.filter(input => input.checked);
  for (const input of choices) input.disabled = input.checked && checked.length === 1;
  selectedTones = checked.map(input => Number(input.value));
  pool = clips.filter(clip => selectedTones.includes(toneOf(clip)));
  remaining = [];
  current = undefined;
  correct = 0;
  attempted = 0;
  showReferences();
  showClip();
}

if (clips.length) {
  for (const tone of tones) {
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.value = tone;
    input.checked = true;
    label.append(input, ` ${tone}`);
    toneOptions.append(label);
  }
  toneFilter.disabled = false;
  toneOptions.addEventListener('change', updateToneSelection);
  play.addEventListener('click', playClip);
  next.addEventListener('click', () => {
    showClip(true);
    play.focus();
  });

  document.addEventListener('keydown', event => {
    if (event.repeat || event.altKey || event.ctrlKey || event.metaKey ||
        event.target instanceof HTMLInputElement) return;
    if (event.code === 'Space' && !(event.target instanceof HTMLButtonElement)) {
      event.preventDefault();
      void playClip();
    } else if (event.key === 'Enter' && !next.disabled && event.target !== next &&
               !referenceButtons.contains(event.target)) {
      event.preventDefault();
      next.click();
    } else if (/^[1-6]$/.test(event.key)) {
      grade(Number(event.key));
    }
  });
  updateToneSelection();
}
