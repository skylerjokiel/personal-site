import './notepad.css';

/** What the window remembers while the tab is open. */
export interface Saved {
  text: string;
  /** Whether the visitor wrote any of it. */
  touched: boolean;
}

export interface Notepad {
  /** Types text into the notepad. `all` replaces everything. Without a `way`, it starts a clean page unless that would wipe out the visitor's own words. Returns how to undo it. */
  write(text: string, way?: 'add' | 'replace' | 'all'): Promise<() => void>;
  clear(): () => void;
  /** What's in it, for the AI to work with. */
  describe(): string;
}

const KEPT = 100;
/** How much of the text the AI gets to see. */
const SEEN = 3000;
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A page of plain text, for people and for Lefty. It's the notepad itself, unless it's for a `file`. */
export function startNotepad(win: HTMLElement, saved?: unknown, file?: { name: string; type: string; changed(now: Saved): void }) {
  const page = win.querySelector('textarea')!;
  const before = saved as Saved | undefined;
  let now: Saved = { text: typeof before?.text === 'string' ? before.text : '', touched: Boolean(before?.touched) };
  const past: Saved[] = [];
  let future: Saved[] = [];
  let typedAt = 0;
  /** Goes up whenever the text changes, which stops Lefty's typing. */
  let turn = 0;
  page.value = now.text;
  page.readOnly = false;

  function remember() {
    past.push(now);
    if (past.length > KEPT) past.shift();
    future = [];
    typedAt = 0;
  }

  function put(next: Saved) {
    turn++;
    now = next;
    page.readOnly = false;
    page.value = next.text;
    file?.changed(now);
  }

  /** Takes a change back, in a way that Undo can bring back what was written since. */
  const revert = (old: Saved) => () => {
    remember();
    put(old);
  };

  /** Steps back through what both the visitor and Lefty did, or forward again. */
  function step(from: Saved[], to: Saved[]) {
    const next = from.pop();
    if (!next) return;
    to.push(now);
    typedAt = 0;
    put(next);
  }
  const undo = () => step(past, future);

  function clear() {
    const old = now;
    if (now.text) remember();
    put({ text: '', touched: false });
    return revert(old);
  }

  page.addEventListener('input', () => {
    // Typing without a pause counts as one change.
    const time = performance.now();
    if (!typedAt || time - typedAt > 1000) remember();
    typedAt = time;
    now = { text: page.value, touched: Boolean(page.value.trim()) };
    file?.changed(now);
  });
  // The browser's own undo doesn't know about what Lefty wrote.
  page.addEventListener('beforeinput', (event) => {
    if (event.inputType !== 'historyUndo' && event.inputType !== 'historyRedo') return;
    event.preventDefault();
    if (event.inputType === 'historyUndo') undo();
    else step(future, past);
  });
  win.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (!(event.metaKey || event.ctrlKey) || event.altKey || (key !== 'z' && !(key === 'y' && event.ctrlKey))) return;
    event.preventDefault();
    if (key === 'y' || event.shiftKey) step(future, past);
    else undo();
  });
  win.addEventListener('focus', () => page.focus({ preventScroll: true }));
  win.querySelector('.undo')!.addEventListener('click', undo);
  win.querySelector('.clear')?.addEventListener('click', clear);
  const copy = win.querySelector<HTMLElement>('.copy')!;
  let copied = 0;
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(now.text);
      copy.textContent = 'Copied!';
    } catch {
      // Not allowed to, so select it all, ready for the keyboard shortcut.
      page.focus({ preventScroll: true });
      page.select();
      copy.textContent = 'Selected';
    }
    clearTimeout(copied);
    copied = window.setTimeout(() => (copy.textContent = 'Copy'), 1500);
  });
  win.querySelector('.save')!.addEventListener('click', () => {
    const href = URL.createObjectURL(new Blob([now.text], { type: file?.type ?? 'text/plain' }));
    Object.assign(document.createElement('a'), { href, download: file?.name ?? 'notepad.txt' }).click();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  });

  return {
    async write(text: string, way?: 'add' | 'replace' | 'all') {
      const old = now;
      // Never replace more than the AI could see.
      const keep = way === 'add' || (way === 'replace' && now.text.length > SEEN) || (!way && now.touched);
      const above = now.text.trimEnd();
      // More of a list goes right below it, and anything else after an empty line.
      const last = above.split('\n').at(-1)!;
      const item = (line: string) => /^[-*] /.test(line) || (way === 'add' && line.length < 40 && /[^.!?,:;]$/.test(line));
      const list = item(text.split('\n')[0]) && item(last);
      const start = keep && above ? above + (list ? '\n' : '\n\n') : '';
      remember();
      put({ text: start + text, touched: Boolean(start) && old.touched });
      const mine = turn;
      const size = Math.ceil(text.length / 50);
      page.readOnly = true;
      for (let end = 0; end < text.length && !still(); end += size) {
        page.value = start + text.slice(0, end);
        page.scrollTop = page.scrollHeight;
        await new Promise((resolve) => setTimeout(resolve, 40));
        if (turn !== mine) return revert(old);
      }
      page.value = now.text;
      page.readOnly = false;
      page.scrollTop = file ? 0 : page.scrollHeight;
      return revert(old);
    },
    /** Replaces everything with the visitor's own text. */
    put(text: string) {
      remember();
      put({ text, touched: Boolean(text) });
    },
    clear,
    describe: () => (now.text.length > SEEN ? `${now.text.slice(0, SEEN)}\n(It goes on. Only add to it.)` : now.text),
    changed: () => Boolean(now.text),
    state: () => now,
    restart() {
      past.length = future.length = 0;
      put({ text: '', touched: false });
    },
  };
}
