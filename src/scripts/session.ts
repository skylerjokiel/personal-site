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
const FILES = 'files';
const WALLPAPER = 'wallpaper';

export function loadSession(): Session | undefined {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? 'null');
    if (Array.isArray(saved?.windows)) return saved;
  } catch {
    // Nothing usable was saved, so start fresh.
  }
}

let forgotten = false;

/** Makes the next refresh start fresh, apart from the files if they should stay. */
export function forgetSession(keepFiles = false) {
  forgotten = true;
  try {
    sessionStorage.removeItem(KEY);
    if (!keepFiles) for (const key of [FILES, WALLPAPER]) sessionStorage.removeItem(key);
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

/** The files on the desktop, by name. They're saved on every change, so that they survive an accident. */
export function loadFiles<T>(): Record<string, T> {
  try {
    return JSON.parse(sessionStorage.getItem(FILES) ?? '{}');
  } catch {
    return {};
  }
}

export function saveFiles(files: Record<string, unknown>) {
  if (forgotten) return;
  try {
    sessionStorage.setItem(FILES, JSON.stringify(files));
  } catch {
    // As above.
  }
}

/** The name of the picture that's the wallpaper, or nothing. */
export function loadWallpaper() {
  try {
    return sessionStorage.getItem(WALLPAPER) ?? '';
  } catch {
    return '';
  }
}

export function saveWallpaper(name: string) {
  if (forgotten) return;
  try {
    sessionStorage.setItem(WALLPAPER, name);
  } catch {
    // As above.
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
