import { loadFiles, loadWallpaper, saveFiles, saveWallpaper } from '../scripts/session';
import { startDoodle, type Saved as Drawing } from '../doodle';
import { nameDrawing } from '../doodle/name';
import { Picture } from '../doodle/picture';
import { startNotepad, type Saved as Note } from './index';

/** What the links and windows of files start with, before the file's name. */
export const FILE = '#file:';
/** How much code the AI gets to see. */
const SEEN = 3000;
/** How long the windows step aside to show a new wallpaper, in milliseconds. */
const PEEK = 1800;

interface Room {
  desk: HTMLElement;
  reveal(win: HTMLElement): void;
  create(name: string, title: string, ...content: Node[]): HTMLElement;
  /** Runs a file in the terminal. */
  run(name: string): void;
}

/** Text or a picture. */
type File = Note | Drawing;

export type Files = ReturnType<typeof startFiles>;

/** Whether a file can run. Any other file is plain text. */
export const isScript = (name: string) => /\.js$/i.test(name);

const drawn = (file?: File): file is Drawing => Boolean(file && 'picture' in file);
const same = (one?: File, other?: File) => JSON.stringify(one) === JSON.stringify(other);
const slug = (text: string) => text.normalize('NFKD').replace(/[\u0300-\u036f'’]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** A name for a note: its first few words. */
function nameNote(text: string) {
  const [first = 'note', ...more] = slug(text.trim().slice(0, 200)).split('-').filter(Boolean);
  let name = first.slice(0, 24);
  for (const word of more) {
    if (name.length + word.length > 23) break;
    name += `-${word}`;
  }
  return name;
}

/** The files on the desktop: scripts that Lefty writes, what visitors save in Doodle and Notepad, and anything they make with `touch` and `echo` in the terminal. Each opens in a window of its own, where the visitor can change it, and run it if it's a script. They last as long as the tab, and nothing runs by itself. */
export function startFiles({ desk, reveal, create, run }: Room) {
  const icons = desk.querySelector<HTMLElement>('.icons')!;
  const drawings = desk.querySelector<HTMLTemplateElement>('.file-icons')!;
  const wall = desk.querySelector<HTMLCanvasElement>('.wallpaper')!;
  // Copied before anything is in them.
  const [page, paper] = ['#notepad', '#doodle'].map((name) => desk.querySelector(`[data-name="${name}"] .body`)!.cloneNode(true));
  const files = new Map<string, File>(Object.entries(loadFiles<File>()));
  /** The notepads and drawings that are open. */
  const pads = new Map<string, { win: HTMLElement; pad: ReturnType<typeof startNotepad> }>();
  const papers = new Map<string, { win: HTMLElement; doodle: ReturnType<typeof startDoodle> }>();
  let wallpaper = '';
  let peeking = 0;
  /** Goes up when everything is cleared away, which stops saves in progress. */
  let turn = 0;

  const iconOf = (name: string) => icons.querySelector(`[href="${CSS.escape(FILE + name)}"]`);
  const save = () => saveFiles(Object.fromEntries(files));

  function addIcon(name: string) {
    const kind = drawn(files.get(name)) ? 'picture' : isScript(name) ? 'script' : 'text';
    const icon = drawings.content.querySelector(`[href="${kind}"]`)!.cloneNode(true) as HTMLAnchorElement;
    icon.setAttribute('href', FILE + name);
    const dot = name.lastIndexOf('.');
    // A long name breaks before its ending, not in the middle of it.
    icon.querySelector('span')!.replaceChildren(...(dot > 0 ? [name.slice(0, dot), document.createElement('wbr'), name.slice(dot)] : [name]));
    icons.append(icon);
  }

  /** A file with this name. Capitals don't matter, as on a Mac. */
  const find = (name: string) => [...files.keys()].find((file) => file.toLowerCase() === name.toLowerCase());

  /** Keeps a file as it is now. */
  const keep = (name: string) => (now: File) => {
    files.set(name, now);
    save();
    if (name === wallpaper && drawn(now)) Picture.from(now.picture).render(wall);
  };

  /** Makes a file, or replaces the words in it. It stays closed if it was, and Undo in its notepad works. */
  function store(name: string, file: File) {
    const open = pads.get(name);
    if (open?.win.isConnected && !drawn(file)) return open.pad.put(file.text);
    const isNew = !files.has(name);
    keep(name)(file);
    if (isNew) addIcon(name);
  }

  /** Makes a picture the wallpaper, or takes it down when there's no name. Returns how to undo it. */
  function hang(name: string) {
    const before = wallpaper;
    const file = files.get(name);
    wallpaper = drawn(file) ? name : '';
    if (drawn(file)) Picture.from(file.picture).render(wall);
    wall.hidden = !wallpaper;
    saveWallpaper(wallpaper);
    return () => void hang(before);
  }

  /** Moves the windows out of the way for a moment. */
  function peek() {
    desk.classList.add('peek');
    clearTimeout(peeking);
    peeking = window.setTimeout(() => desk.classList.remove('peek'), PEEK);
  }

  /** The name with its ending, and a number if it's taken. */
  function freeName(name: string, ending: string) {
    let number = 1;
    const full = () => `${name}${number > 1 ? `-${number}` : ''}.${ending}`;
    while (find(full())) number++;
    return full();
  }

  /** Makes a window's Save button put what `state` returns on the desktop, as a new file with a name that fits. A drawing also becomes the wallpaper. `own` is the file that the window is for, if any, which is always saved already. */
  function addSave(win: HTMLElement, state: () => File, own = '') {
    const button = win.querySelector<HTMLButtonElement>('.save')!;
    /** The file this window saved last. */
    let last = own;
    let done = 0;
    button.addEventListener('click', async () => {
      if (button.ariaBusy) return;
      const mine = turn;
      const now = state();
      if (drawn(now)) {
        // Show it right away, since a name can take a moment.
        Picture.from(now.picture).render(wall);
        wall.hidden = false;
        peek();
      }
      if (!same(files.get(last), now)) {
        button.ariaBusy = 'true';
        clearTimeout(done);
        button.textContent = 'Saving...';
        const name = drawn(now) ? slug(await nameDrawing(now.picture)).slice(0, 40) || 'masterpiece' : nameNote(now.text);
        button.ariaBusy = null;
        button.textContent = 'Save';
        if (turn !== mine) return;
        last = freeName(name, drawn(now) ? 'png' : 'txt');
        store(last, now);
      }
      if (drawn(now)) hang(last);
      button.textContent = 'Saved!';
      clearTimeout(done);
      done = window.setTimeout(() => (button.textContent = 'Save'), 1500);
    });
  }

  function openPicture(name: string, file: Drawing) {
    let open = papers.get(name);
    if (!open?.win.isConnected) {
      const win = create(FILE + name, name, ...paper.cloneNode(true).childNodes);
      win.classList.add('drawing');
      win.querySelector('.title')!.textContent = `${name} - Doodle`;
      const doodle = startDoodle(win, file, keep(name));
      addSave(win, doodle.state, name);
      open = { win, doodle };
      papers.set(name, open);
    }
    reveal(open.win);
    return open;
  }

  function openText(name: string) {
    let open = pads.get(name);
    if (!open?.win.isConnected) {
      const win = create(FILE + name, name, ...page.cloneNode(true).childNodes);
      win.classList.add('file');
      win.querySelector('.title')!.textContent = `${name} - Notepad`;
      const sheet = win.querySelector('textarea')!;
      sheet.setAttribute('aria-label', name);
      sheet.placeholder = '';
      if (isScript(name)) {
        win.classList.add('script');
        sheet.spellcheck = false;
        const button = win.querySelector<HTMLElement>('.clear')!;
        button.className = 'button run';
        button.textContent = 'Run';
        button.parentElement!.prepend(button);
        button.addEventListener('click', () => run(name));
      }
      const pad = startNotepad(win, files.get(name), keep(name));
      addSave(win, pad.state, name);
      open = { win, pad };
      pads.set(name, open);
    }
    reveal(open.win);
    return open;
  }

  function open(name: string) {
    const file = files.get(name);
    if (file) return drawn(file) ? openPicture(name, file) : openText(name);
  }

  function remove(name: string) {
    if (!files.delete(name)) return false;
    const win = (pads.get(name) ?? papers.get(name))?.win;
    if (win?.isConnected) win.querySelector<HTMLElement>('.close')!.click();
    pads.delete(name);
    papers.delete(name);
    iconOf(name)?.remove();
    save();
    if (name === wallpaper) hang('');
    return true;
  }

  for (const name of files.keys()) addIcon(name);
  hang(loadWallpaper());

  return {
    open,
    remove,
    find,
    names: () => [...files.keys()],
    isPicture: (name: string) => drawn(files.get(name)),
    /** The words in a file. A picture has none. */
    read(name: string) {
      const file = files.get(name);
      return file && !drawn(file) ? file.text : '';
    },
    addSave,
    hang,
    /** A proper file name for what Lefty calls it. Without one, it's a new file. */
    nameFor(wanted: string) {
      const known = find(wanted.trim());
      if (known && isScript(known)) return known;
      const name = slug(wanted.trim().replace(/\.\w+$/, '')).slice(0, 24).replace(/-$/, '');
      if (name) return `${name}.js`;
      let number = 1;
      while (files.has(number > 1 ? `script-${number}.js` : 'script.js')) number++;
      return number > 1 ? `script-${number}.js` : 'script.js';
    },
    /** Saves the visitor's own text in a file, making the file first if it's new. */
    put: (name: string, text: string) => store(name, { text, touched: Boolean(text) }),
    /** Types code into a file while everyone watches, making the file first if it's new. */
    async write(name: string, code: string) {
      if (!files.has(name)) {
        files.set(name, { text: '', touched: false });
        addIcon(name);
      }
      await openText(name).pad.write(code, 'all');
    },
    /** The newest files that fit, without the pictures, for the AI to work with. */
    describe() {
      let text = '';
      for (const [name, file] of [...files].reverse()) {
        if (drawn(file)) continue;
        const more = `${name}:\n${file.text}\n\n`;
        if (text.length + more.length <= SEEN) text += more;
      }
      return text.trim();
    },
    restart() {
      turn++;
      hang('');
      for (const name of [...files.keys()]) remove(name);
    },
  };
}
