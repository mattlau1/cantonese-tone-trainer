import { recordAnswer, renderStats } from './stats.js';

const toneNames = {
  1: 'high flat',
  2: 'high rising',
  3: 'mid flat',
  4: 'low falling',
  5: 'low rising',
  6: 'low flat',
};
const contours = {
  1: 'M20 24H94',
  2: 'M20 72C52 72 63 53 94 24',
  3: 'M20 56H94',
  4: 'M20 72Q54 87 94 88',
  5: 'M20 72C52 72 70 67 94 56',
  6: 'M20 72H94',
};
const tones = Object.keys(toneNames).map(Number);

const toneFilter = document.querySelector('#tone-filter');
const toneOptions = document.querySelector('#tone-options');
const referenceAudio = document.querySelector('#reference-audio');
const referenceButtons = document.querySelector('#reference-buttons');
const referenceStatus = document.querySelector('#reference-status');
const round = document.querySelector('#round');
const score = document.querySelector('#score');
const streakLabel = document.querySelector('#streak');
const stats = document.querySelector('#stats-dialog');
const openStats = document.querySelector('#open-stats');
const playLabel = document.querySelector('#play-label');
const audio = document.querySelector('#clip');
const play = document.querySelector('#play');
const answers = document.querySelector('#answers');
const feedback = document.querySelector('#feedback');
const next = document.querySelector('#next');
const volumeControl = document.querySelector('#volume');
const volumeValue = document.querySelector('#volume-value');
const volumePanel = document.querySelector('#volume-panel');
const compactHeader = matchMedia('(max-width: 520px)');
function positionVolume() {
  volumePanel.toggleAttribute('popover', compactHeader.matches);
}
compactHeader.addEventListener('change', positionVolume);
positionVolume();

let chimeGain;

function updateVolume() {
  const level = volumeControl.valueAsNumber / 100;
  for (const player of [audio, referenceAudio]) {
    player.volume = level;
    player.muted = level === 0;
  }
  if (chimeGain) chimeGain.gain.value = level;
  volumeValue.textContent = `${volumeControl.value}%`;
  volumeControl.setAttribute('aria-valuetext', volumeValue.textContent);
}

volumeControl.addEventListener('input', updateVolume);
updateVolume();
const clips = await loadClips();

let selectedTones = [];
let pool = [];
let remaining = [];
let current;
let correct = 0;
let attempted = 0;
let heard = false;
let answered = false;
let streak = 0;
let advanceTimer;
let chime;

function prepareChime() {
  try {
    if (!chime) {
      chime = new AudioContext();
      chimeGain = chime.createGain();
      chimeGain.connect(chime.destination);
      updateVolume();
    }
    if (chime.state !== 'running') void chime.resume().catch(() => {});
  } catch {
    chime = null;
  }
}

function playChime() {
  if (chime?.state !== 'running') return;
  const start = chime.currentTime;
  playNote(659.25, start, 0.062);
  playNote(987.77, start + 0.095, 0.052);
  if (streak % 5 === 0) {
    playNote(493.88, start, 0.027);
    playNote(830.61, start + 0.095, 0.023);
    playNote(1318.51, start + 0.17, 0.019);
  }
}

function playNote(frequency, start, peak) {
  const bell = chime.createOscillator();
  const volume = chime.createGain();
  bell.frequency.value = frequency;
  volume.gain.setValueAtTime(0, start);
  volume.gain.linearRampToValueAtTime(peak, start + 0.012);
  volume.gain.exponentialRampToValueAtTime(0.0001, start + 0.24);
  bell.connect(volume).connect(chimeGain);
  bell.start(start);
  bell.stop(start + 0.25);
}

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
  round.textContent = `Clip ${answered ? attempted : attempted + 1}`;
  const accuracy = attempted ? `${Math.round(correct / attempted * 100)}%` : '—';
  score.textContent = `${accuracy} · ${correct}/${attempted}`;
  streakLabel.textContent = `${streak} streak`;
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
  streakLabel.classList.remove('pulse');
  clearTimeout(advanceTimer);
  advanceTimer = undefined;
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
  playLabel.textContent = 'Play clip';
  next.disabled = true;
  feedback.textContent = 'Play the clip to hear the syllable.';

  answers.style.setProperty('--choices', selectedTones.length);
  const buttons = selectedTones.map(tone => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'answer';
    button.dataset.tone = String(tone);
    button.innerHTML = `
      <svg viewBox="0 0 114 102" aria-hidden="true" fill="none">
        <path d="M20 24H94M20 56H94M20 88H94" stroke="var(--line)"/>
        <path d="${contours[tone]}" stroke="currentColor" stroke-width="4.5" stroke-linecap="round"/>
      </svg>
      ${tone}
      <span>${toneNames[tone]}</span>`;
    button.setAttribute('aria-label', `Tone ${tone}, ${toneNames[tone]}`);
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
  prepareChime();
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
  playLabel.textContent = 'Replay clip';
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
  if (guess === actual) {
    correct++;
    streak++;
    streakLabel.classList.add('pulse');
    play.disabled = true;
    advanceTimer = setTimeout(() => {
      if (!stats.open) showClip(true);
    }, 500);
    playChime();
  } else {
    streak = 0;
    next.disabled = false;
  }
  recordAnswer(actual, guess);
  updateScore();
  for (const button of answers.children) {
    const tone = Number(button.dataset.tone);
    button.disabled = true;
    if (tone === actual) button.classList.add('correct');
    if (tone === guess && guess === actual) button.classList.add('hit');
    if (tone === guess && guess !== actual) button.classList.add('incorrect');
  }
  const result = guess === actual ? 'Correct.' : 'The answer was';
  feedback.textContent = `${result} ${current} · tone ${actual}, ${toneNames[actual]}.`;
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
  streak = 0;
  attempted = 0;
  showReferences();
  showClip();
}

openStats.addEventListener('click', () => {
  renderStats();
  stats.showModal();
  audio.pause();
  referenceAudio.pause();
  clearTimeout(advanceTimer);
});
stats.addEventListener('close', () => {
  if (advanceTimer !== undefined && !stats.open) showClip(true);
});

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
    if (stats.open || event.repeat || event.altKey || event.ctrlKey || event.metaKey ||
        toneOptions.contains(event.target) || event.target.id === 'volume-toggle') return;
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
