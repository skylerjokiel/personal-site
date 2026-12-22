import { Shell, type Files } from './shell';

const KEY = 'terminal';
const WELCOME = "SkylerOS 1.0\nType 'help' for commands, or try 'ls'.\n";

interface Saved {
  open?: boolean;
  focus?: boolean;
  log?: string;
  cwd?: string;
  history?: string[];
  files?: Files;
  removed?: string[];
}

function load(): Saved {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? '{}');
  } catch {
    return {};
  }
}

/** Runs the terminal window. The session follows the visitor between pages until the tab closes. */
export function startTerminal(win: HTMLElement, raise: () => void) {
  const log = win.querySelector<HTMLElement>('.log')!;
  const form = win.querySelector('form')!;
  const label = form.querySelector('label')!;
  const input = form.querySelector('input')!;
  const body = win.querySelector<HTMLElement>('.body')!;

  const saved = load();
  let text = saved.log ?? WELCOME;
  let original: Files = {};
  let shell: Shell | undefined;
  let recall = 0;
  let draft = '';

  const save = (changes: Saved) => {
    Object.assign(saved, changes);
    if (shell) {
      // Only keep files that differ from the site's own.
      const files: Files = {};
      for (const [path, entry] of Object.entries(shell.files)) if (original[path] !== entry) files[path] = entry;
      const removed = Object.keys(original).filter((path) => !shell!.files[path]);
      Object.assign(saved, { cwd: shell.cwd, history: shell.history.slice(-200), files, removed });
    }
    try {
      sessionStorage.setItem(KEY, JSON.stringify({ ...saved, log: text }));
    } catch {
      // Storage can be full or blocked. The terminal still works on this page.
    }
  };

  const show = () => {
    text = text.slice(-50_000);
    log.textContent = text;
    label.textContent = shell?.prompt ?? 'guest@skylerjokiel:~$ ';
    body.scrollTop = body.scrollHeight;
  };

  const api = {
    open() {
      win.hidden = false;
      raise();
      save({ open: true });
      show();
      input.focus();
    },
    close() {
      win.hidden = true;
      save({ open: false });
    },
  };

  const booting = async () => {
    if (shell) return shell;
    const response = await fetch('/files.json');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    original = await response.json();
    shell ??= new Shell(original, {
      clear: () => (text = ''),
      exit: api.close,
      now: () => new Date(),
      open: (url) => {
        if (url.startsWith('/')) {
          saved.focus = true;
          setTimeout(() => location.assign(url));
        } else window.open(url, '_blank', 'noopener');
      },
    });
    for (const path of saved.removed ?? []) delete shell.files[path];
    Object.assign(shell.files, saved.files);
    if (saved.cwd && shell.files[saved.cwd]) shell.cwd = saved.cwd;
    shell.history = saved.history ?? [];
    recall = shell.history.length;
    return shell;
  };
  let boot: ReturnType<typeof booting> | undefined;
  const ready = () =>
    (boot ??= booting().catch((error) => {
      boot = undefined;
      throw error;
    }));

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const line = input.value;
    input.value = '';
    try {
      const current = await ready();
      text += `${current.prompt}${line}\n`;
      const output = current.run(line);
      text += output;
      recall = current.history.length;
      saved.open = !win.hidden;
      save({});
    } catch {
      text += 'Could not load the files. Check your connection and try again.\n';
      input.value = line;
    }
    show();
  });

  input.addEventListener('keydown', async (event) => {
    if (event.ctrlKey && event.key === 'l') {
      event.preventDefault();
      text = '';
      show();
    } else if (event.ctrlKey && event.key === 'c' && input.selectionStart === input.selectionEnd) {
      event.preventDefault();
      text += `${label.textContent}${input.value}^C\n`;
      input.value = '';
      show();
    } else if (event.key === 'Tab' && !event.shiftKey && input.value) {
      event.preventDefault();
      const current = await ready().catch(() => undefined);
      if (!current) return;
      const result = current.complete(input.value);
      if (result.line === input.value && result.options.length) {
        text += `${current.prompt}${input.value}\n${result.options.join('  ')}\n`;
        show();
      }
      input.value = result.line;
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      const current = await ready().catch(() => undefined);
      if (!current) return;
      if (recall === current.history.length) draft = input.value;
      recall = Math.min(current.history.length, Math.max(0, recall + (event.key === 'ArrowUp' ? -1 : 1)));
      input.value = current.history[recall] ?? draft;
      input.setSelectionRange(input.value.length, input.value.length);
    }
  });

  // Clicking anywhere in the window types into it, unless text is being selected.
  body.addEventListener('click', () => {
    if (!getSelection()?.toString()) input.focus({ preventScroll: true });
  });

  if (saved.open !== undefined) win.hidden = !saved.open;
  show();
  if (saved.cwd || saved.history?.length) ready().then(show, () => {});
  if (saved.focus && !win.hidden) {
    save({ focus: false });
    if (matchMedia('(min-width: 1000px)').matches) input.focus({ preventScroll: true });
  }
  return api;
}
