/**
 * My public GitHub contribution calendar, as HTML for the GitHub window.
 *
 * Used twice: when the site is built, for a first copy, and by `api/contributions.js`, which keeps it current.
 * It's plain JavaScript so that both can import it. Browsers can't read this page from GitHub themselves.
 */
const source = 'https://github.com/users/skylerjokiel/contributions';
/** The distance between squares, and the size of the mark for each level of activity. */
const step = 9;
const sizes = [0, 3, 5, 6, 8];

/** Returns nothing if GitHub can't be reached or its format changes. */
export async function loadCalendar() {
  try {
    const response = await fetch(source, { signal: AbortSignal.timeout(8000) });
    if (response.ok) return draw(await response.text());
  } catch {
    // The caller leaves the calendar as it was.
  }
}

/** Only digits, commas and dashes are taken from GitHub's page, so the result is safe to insert. */
function draw(html) {
  const total = html.match(/(\d[\d,]*)\s+contributions?\s+in the last year/)?.[1];
  const days = [...html.matchAll(/data-date="(\d{4}-\d\d-\d\d)" id="contribution-day-component-(\d)-(\d+)" data-level="([0-4])"/g)].map(
    ([, date, weekday, week, level]) => ({ date, x: Number(week) * step, y: Number(weekday) * step + 12, week: Number(week), weekday, size: sizes[level] }),
  );
  if (!total || days.length < 300) return;

  const months = days
    .filter(({ date, week, weekday }) => weekday === '0' && Number(date.slice(8)) <= 7 && week < 52)
    .map(({ date, x }) => `<text x="${x}" y="8">${new Date(date).toLocaleString('en-US', { month: 'short', timeZone: 'UTC' })}</text>`);
  const squares = days.map(({ x, y, size }) => {
    const inset = (step - 1 - size) / 2;
    const mark = size ? `<rect x="${x + inset}" y="${y + inset}" width="${size}" height="${size}"/>` : '';
    return `<rect class="day" x="${x + 0.5}" y="${y + 0.5}" width="${step - 2}" height="${step - 2}"/>${mark}`;
  });
  const latest = days.map(({ date }) => date).sort().at(-1);
  return `<h3>${total} contributions in the last year</h3>
<svg class="calendar" viewBox="0 0 ${53 * step} ${7 * step + 12}" role="img" aria-label="Calendar of ${total} contributions in the last year">${months.join('')}${squares.join('')}</svg>
<span class="meta">Bigger squares are busier days. As of ${latest}.</span>`;
}
