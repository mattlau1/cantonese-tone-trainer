const key = 'tone-practice.stats.v1';
let temporary;

function readStats() {
  if (temporary) return temporary;
  const empty = { days: {}, counts: Array(36).fill(0) };
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return empty;
    const { days, counts } = JSON.parse(raw);
    const valid = n => Number.isSafeInteger(n) && n >= 0;
    if (Array.isArray(counts) && counts.length === 36 && counts.every(valid) &&
        days && typeof days === 'object' && !Array.isArray(days) &&
        Object.entries(days).every(([date, pair]) =>
          /^\d{4}-\d\d-\d\d$/.test(date) && Array.isArray(pair) &&
          pair.length === 2 && pair.every(valid) && pair[0] <= pair[1] && pair[1] > 0)) {
      return { days, counts };
    }
  } catch {
    temporary = empty;
  }
  return empty;
}

export function recordAnswer(actual, guess) {
  const stats = readStats();
  const now = new Date();
  const date = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const day = stats.days[date] ??= [0, 0];
  if (actual === guess) day[0]++;
  day[1]++;
  stats.counts[(actual - 1) * 6 + guess - 1]++;
  if (!temporary) {
    try {
      localStorage.setItem(key, JSON.stringify(stats));
    } catch {
      temporary = stats;
    }
  }
}

function dayBar(date, [correct, total]) {
  const label = new Date(date + 'T12:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const rate = Math.round(100 * correct / total);
  const detail = `${label} · ${rate}% (${correct}/${total})`;
  return `<li title="${detail}" aria-label="${detail}">
    <div><span style="height:${rate}%"></span></div>
    <small>${label}</small>
  </li>`;
}

function toneRow(counts, i) {
  const row = counts.slice(i * 6, i * 6 + 6);
  const total = row.reduce((a, b) => a + b);
  const rate = total ? Math.round(100 * row[i] / total) : 0;
  return `<li>Tone ${i + 1}
    <div><span style="width:${rate}%"></span></div>
    <small>${row[i]} / ${total}</small>
    <strong>${total ? rate + '%' : '—'}</strong>
  </li>`;
}

export function renderStats() {
  const { days, counts } = readStats();
  const dates = Object.keys(days).sort().slice(-14);
  const content = document.querySelector('#stats-content');
  const note = temporary ? 'Browser storage unavailable. New answers last until reload.' : 'Saved only in this browser.';
  if (!dates.length) {
    content.innerHTML = `<p>Answer a clip to see your progress here.</p><small>${note}</small>`;
    return;
  }
  const mistakes = counts.map((count, i) => ({ count, actual: Math.floor(i / 6) + 1, guess: i % 6 + 1 }))
    .filter(item => item.count && item.actual !== item.guess)
    .sort((a, b) => b.count - a.count).slice(0, 3);
  const [correct, total] = days[dates.at(-1)];
  content.innerHTML = `
    <h3>Daily accuracy <small>Last ${dates.length} practice ${dates.length === 1 ? 'day' : 'days'}</small></h3>
    <p>Latest · ${Math.round(100 * correct / total)}% (${correct}/${total})</p>
    <ol class="stats-days">${dates.map(date => dayBar(date, days[date])).join('')}</ol>
    <h3>Accuracy by tone <small>All time</small></h3>
    <ul class="stats-tones">${Array.from({ length: 6 }, (_, i) => toneRow(counts, i)).join('')}</ul>
    <h3>Common mix-ups <small>All time</small></h3>
    ${mistakes.length ? `<ul>${mistakes.map(({ count, actual, guess }) =>
      `<li>Tone ${actual} mistaken for ${guess}<strong>${count}×</strong></li>`).join('')}</ul>` : '<p>No mix-ups yet.</p>'}
    <small>${note}</small>`;
}
