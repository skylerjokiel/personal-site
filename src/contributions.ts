const user = 'skylerjokiel';

/** One square of the calendar: its column, its row (Sunday is 0) and how busy the day was, from 0 to 4. */
type Day = { date: string; week: number; weekday: number; level: number };

/**
 * My public contribution calendar from GitHub, read when the site is built because browsers can't fetch it.
 * It is as fresh as the last publish. Returns nothing if GitHub can't be reached or the format changes.
 */
async function load() {
  try {
    const response = await fetch(`https://github.com/users/${user}/contributions`, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) return;
    const html = await response.text();
    const total = html.match(/([\d,]+)\s+contributions?\s+in the last year/)?.[1];
    const days: Day[] = [...html.matchAll(/data-date="([\d-]+)" id="contribution-day-component-(\d)-(\d+)" data-level="([0-4])"/g)].map(
      ([, date, weekday, week, level]) => ({ date, week: Number(week), weekday: Number(weekday), level: Number(level) }),
    );
    if (total && days.length > 300) return { total, days };
  } catch {
    // The window leaves the calendar out.
  }
}

let calendar: ReturnType<typeof load> | undefined;
export const getContributions = () => (calendar ??= load());
