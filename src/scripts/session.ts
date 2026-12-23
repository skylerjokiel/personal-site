/** What the desktop looked like when this tab last showed it. Each tab has its own, and closing the tab forgets it. */
export interface Session {
  /** The address at the time. */
  path: string;
  /** Open windows, back to front. */
  windows: { name: string; style: string; rolled: boolean; scroll: number }[];
  /** Where closed windows will open again. */
  places: Record<string, string>;
  /** Whether anything was moved, opened or closed. */
  touched: boolean;
  sudoku?: unknown;
  doodle?: unknown;
  notepad?: unknown;
  assistant?: unknown;
}

const KEY = 'desktop';

export function loadSession(): Session | undefined {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? 'null');
    if (Array.isArray(saved?.windows)) return saved;
  } catch {
    // Nothing usable was saved, so start fresh.
  }
}

let forgotten = false;

/** Makes the next refresh start fresh. */
export function forgetSession() {
  forgotten = true;
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Nothing was saved then.
  }
}

export function saveSession(session: Session) {
  if (forgotten) return;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(session));
  } catch {
    // Storage is full or turned off. The page still works, it just won't be remembered.
  }
}

/** Marks a reload as a switch between Desktop and Paper, rather than a refresh. */
export function markSwitch() {
  try {
    sessionStorage.setItem('switched', 'yes');
  } catch {
    // Only the greeting depends on it.
  }
}

export function wasSwitch() {
  try {
    const switched = sessionStorage.getItem('switched') === 'yes';
    sessionStorage.removeItem('switched');
    return switched;
  } catch {
    return false;
  }
}
