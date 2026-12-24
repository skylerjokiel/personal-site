import { loadFiles, saveFiles } from '../scripts/session';
import { startNotepad, type Saved } from './index';

/** What the links and windows of files start with, before the file's name. */
export const FILE = '#file:';
/** How much code the AI gets to see. */
const SEEN = 3000;

interface Room {
  desk: HTMLElement;
  reveal(win: HTMLElement): void;
  create(name: string, title: string, ...content: Node[]): HTMLElement;
  /** Runs a file in the terminal. */
  run(name: string): void;
}

export type Files = ReturnType<typeof startFiles>;

const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** The JavaScript files that Lefty puts on the desktop. Each opens in a notepad of its own, where the visitor can change and run it. They last as long as the tab, and nothing runs by itself. */
export function startFiles({ desk, reveal, create, run }: Room) {
  const icons = desk.querySelector<HTMLElement>('.icons')!;
  const drawing = desk.querySelector<HTMLTemplateElement>('.file-icon')!;
  const page = desk.querySelector<HTMLElement>('[data-name="#notepad"] .body')!;
  const files = new Map<string, Saved>(Object.entries(loadFiles<Saved>()));
  /** The notepads that are open. */
  const pads = new Map<string, { win: HTMLElement; pad: ReturnType<typeof startNotepad> }>();

  const iconOf = (name: string) => icons.querySelector(`[href="${CSS.escape(FILE + name)}"]`);
  const save = () => saveFiles(Object.fromEntries(files));

  function addIcon(name: string) {
    const icon = (drawing.content.cloneNode(true) as DocumentFragment).querySelector('a')!;
    icon.setAttribute('href', FILE + name);
    icon.querySelector('span')!.textContent = name;
    icons.append(icon);
  }

  function open(name: string) {
    if (!files.has(name)) return;
    let open = pads.get(name);
    if (!open?.win.isConnected) {
      const win = create(FILE + name, name, ...page.cloneNode(true).childNodes);
      win.classList.add('file');
      win.querySelector('.title')!.textContent = `${name} - Notepad`;
      const sheet = win.querySelector('textarea')!;
      sheet.setAttribute('aria-label', name);
      sheet.placeholder = '';
      sheet.spellcheck = false;
      const button = win.querySelector<HTMLElement>('.clear')!;
      button.className = 'button run';
      button.textContent = 'Run';
      button.parentElement!.prepend(button);
      button.addEventListener('click', () => run(name));
      win.querySelector('.save')!.textContent = 'Save file';
      const pad = startNotepad(win, files.get(name), {
        name,
        changed(now) {
          files.set(name, now);
          save();
        },
      });
      open = { win, pad };
      pads.set(name, open);
    }
    reveal(open.win);
    return open;
  }

  function remove(name: string) {
    if (!files.delete(name)) return false;
    const win = pads.get(name)?.win;
    if (win?.isConnected) win.querySelector<HTMLElement>('.close')!.click();
    pads.delete(name);
    iconOf(name)?.remove();
    save();
    return true;
  }

  for (const name of files.keys()) addIcon(name);

  return {
    open,
    remove,
    names: () => [...files.keys()],
    read: (name: string) => files.get(name)?.text ?? '',
    /** A proper file name for what Lefty calls it. Without one, it's a new file. */
    nameFor(wanted: string) {
      const name = slug(wanted.trim().replace(/\.\w+$/, '')).slice(0, 24).replace(/-$/, '');
      if (name) return `${name}.js`;
      let number = 1;
      while (files.has(number > 1 ? `script-${number}.js` : 'script.js')) number++;
      return number > 1 ? `script-${number}.js` : 'script.js';
    },
    /** Types code into a file while everyone watches, making the file first if it's new. */
    async write(name: string, code: string) {
      if (!files.has(name)) {
        files.set(name, { text: '', touched: false });
        addIcon(name);
      }
      await open(name)!.pad.write(code, 'all');
    },
    /** The newest files that fit, for the AI to work with. */
    describe() {
      let text = '';
      for (const [name, file] of [...files].reverse()) {
        const more = `${name}:\n${file.text}\n\n`;
        if (text.length + more.length <= SEEN) text += more;
      }
      return text.trim();
    },
    restart() {
      for (const name of [...files.keys()]) remove(name);
    },
  };
}
