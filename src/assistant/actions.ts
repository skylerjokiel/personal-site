import type { Doodle } from '../doodle';
import type { Notepad } from '../notepad';
import type { Files } from '../notepad/files';
import type { startTerminal } from '../scripts/terminal';
import { EFFECTS, PARTS, PLACES, PROPERTIES, THEMES } from './vocabulary.js';
import { startOver, type createRunner } from './code';
import { createEffects, meaning } from './effects';
import { fetchFont, findFont } from './fonts';

/** One thing to do. What each field means depends on `do`; see `api/assistant.js`. */
export interface Action {
  do: string;
  target?: string;
  property?: string;
  value?: string;
}

export interface Desktop {
  desk: HTMLElement;
  reveal(win: HTMLElement): void;
  /** The drawing window's paper. */
  doodle: Doodle;
  notepad: Notepad;
  /** The files on the desktop. */
  files: Files;
  runner: ReturnType<typeof createRunner>;
  terminal: ReturnType<typeof startTerminal>;
  /** Puts the windows, the Sudoku, the drawing, the notepad and the files back as they were on the first visit. */
  restart(): void;
}

type Undo = () => void;
/** What a request did: how to undo it, and which parts to do again after a refresh. */
interface Step {
  undo: Undo[];
  redo: Action[];
}

/** The only functions allowed in a style value. Notably, nothing that loads a file. */
const FUNCTIONS =
  /^(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color-mix|(repeating-)?(linear|radial|conic)-gradient|blur|brightness|contrast|drop-shadow|grayscale|hue-rotate|invert|saturate|sepia)$/;
/** The smallest and largest sizes that keep the page usable, in pixels unless the property has no unit. */
const LIMITS: Record<string, [number, number]> = {
  'font-size': [9, 40],
  'letter-spacing': [-2, 12],
  'line-height': [0.9, 40],
  'border-width': [0, 16],
  'border-radius': [0, 60],
  opacity: [0.25, 1],
  scale: [0.5, 1.6],
  width: [240, 1100],
  height: [120, 900],
};
const PIXELS: Record<string, number> = { px: 1, rem: 16, em: 16, pt: 4 / 3, '%': 0.16 };

const root = document.documentElement;
const slug = (text = '') => text.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const wait = (time: number) => new Promise((resolve) => setTimeout(resolve, time));
/** Ways to ask for the font that was there before. */
const NORMAL = /^[\s"']*(original|normal|default|initial|inherit|unset|revert|none)\b/i;
const LABELS = PARTS['icon labels'];
/** What else the AI may call a theme. The Matrix one used to be "green screen". */
const OTHER_NAMES: Record<string, string> = { 'green screen': 'matrix', next: 'nextstep', 'next step': 'nextstep', openstep: 'nextstep' };
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Checks a style before it's used, and pulls extreme sizes back into range. */
export function safeStyle(property: string, value: string) {
  value = value.trim().replace(/\s*!important$/i, '').replace(/;$/, '');
  if (property === 'rotate') value = value.replace(/^(-?[\d.]+)\s*(°|degrees?)?$/i, '$1deg');
  // Mirrored, which is the only time that two sizes are fine.
  if (property === 'scale' && /^(-1[ ,]+1|1[ ,]+-1|-1([ ,]+-1)?)$/.test(value)) return value.replace(/[ ,]+/, ' ');
  if (!PROPERTIES.includes(property) || !value || value.length > 160 || /[;{}\\<>@!]|\/\*/.test(value)) return;
  if ([...value.matchAll(/([\w-]*)\(/g)].some(([, name]) => !FUNCTIONS.test(name.toLowerCase()))) return;
  const limit = LIMITS[property];
  const size = limit && value.match(/^(-?[\d.]+)([a-z%]*)$/i);
  if (size) {
    const unit = size[2].toLowerCase();
    const bare = ['opacity', 'scale', 'line-height'].includes(property) && !unit;
    const share = ['opacity', 'scale'].includes(property) && unit === '%';
    const pixels = Number(size[1]) * (bare ? 1 : share ? 0.01 : (PIXELS[unit] ?? 1));
    const clamped = Math.min(limit[1], Math.max(limit[0], pixels));
    value = bare || share ? String(clamped) : `${clamped}px`;
  } else if (limit && !/^[a-z-]+$/i.test(value)) return; // Several sizes at once, or a calculation.
  // A strong blur would hide everything.
  if (property === 'filter') value = value.replace(/blur\([^)]*\)/gi, 'blur(1.5px)');
  return CSS.supports(property, value) ? value : undefined;
}

/** Carries out actions on this tab's copy of the site. A refresh does the ones in `saved` again. */
export function createActions({ desk, reveal, restart, doodle, notepad, files, runner, terminal }: Desktop, saved: Action[][] = []) {
  const sheet = document.head.appendChild(document.createElement('style'));
  const styles = new Map<string, string>();
  /** One entry for each request, so that "undo" takes back all of it. */
  const history: Step[] = [];
  const effects = createEffects({ desk, open: () => openWindows(), close: (win) => win.querySelector<HTMLElement>('.close')!.click() });

  const windows = () => [...desk.querySelectorAll<HTMLElement>('.window')];
  const titleOf = (win: HTMLElement) => win.getAttribute('aria-label')!;
  const openWindows = () =>
    windows()
      .filter((win) => !win.hidden)
      .sort((a, b) => Number(b.style.zIndex) - Number(a.style.zIndex));

  /** Everything that can be opened: icons first, then posts and projects. */
  function links() {
    const found = new Map<string, HTMLAnchorElement>();
    for (const link of desk.querySelectorAll<HTMLAnchorElement>('.icons .icon, [data-name="/projects"] .icon, [data-name="/blog"] .index a')) {
      const name = link.textContent!.trim();
      if (!found.has(name) && !link.closest('.helper') && link.getAttribute('href') !== '#assistant') found.set(name, link);
    }
    return found;
  }

  /** The closest match for a name: exact, then the start, then anywhere in it. */
  function match<T>(items: [string, T][], wanted = '') {
    const name = slug(wanted);
    if (!name) return;
    const tests = [(item: string) => item === name, (item: string) => item.startsWith(name), (item: string) => item.includes(name) || (item.length > 3 && name.includes(item))];
    for (const test of tests) {
      const hit = items.find(([item]) => test(slug(item)));
      if (hit) return hit[1];
    }
  }

  function findWindow(name = '') {
    const open = openWindows();
    if (/^(front|this|current|it)?$/.test(slug(name))) return open[0];
    const link = match([...links()], name);
    return match(open.map((win) => [titleOf(win), win]), name) ?? (link && open.find((win) => win.dataset.name === link.getAttribute('href')));
  }

  const everyWindow = (target = '') => /^(all|everything|windows|all-windows|every-window)$/.test(slug(target));
  const aboutIcons = (target = '') => /\bicons?$/i.test(target.trim());
  /** The most exact place in a phrase, such as "top left" in "the top left corner". */
  const findPlace = (text: string) => PLACES.toSorted((a, b) => b.length - a.length).find((place) => text.toLowerCase().replace(/-/g, ' ').includes(place));

  /** The name of a part of the desktop, forgiving a missing "s", as in "window" or "title bar". */
  function findPart(name = '') {
    const wanted = name.trim().toLowerCase();
    return [wanted, `${wanted}s`].find((part) => Object.hasOwn(PARTS, part));
  }

  function render() {
    sheet.textContent = [...styles].map(([key, value]) => {
      const [selector, property] = key.split('|');
      // Turn things over slowly enough to see, since many icons look the same mirrored.
      const slow = ['rotate', 'scale'].includes(property) && !still() ? ' transition: rotate 0.7s steps(9), scale 0.7s steps(9) !important;' : '';
      return `${selector} { ${property}: ${value} !important;${slow} }`;
    }).join('\n');
  }

  function setTheme(name: string): Undo {
    const before = root.dataset.theme;
    // A theme is a whole look, so it replaces any one-off styles.
    const old = [...styles];
    styles.clear();
    render();
    if (name === 'original') delete root.dataset.theme;
    else root.dataset.theme = slug(name);
    return () => {
      if (before) root.dataset.theme = before;
      else delete root.dataset.theme;
      styles.clear();
      for (const [key, value] of old) styles.set(key, value);
      render();
    };
  }

  const aboutFont = ({ do: what, property = '' }: Action) => what === 'style' && /^(fonts?|typeface|font[ -]?(family|face|type))$/i.test(property.trim());

  /** The part whose font to change. "Text", "the page" and the like mean all of the words, not only those without a font of their own. */
  function fontArea(target: string) {
    const named = findPart(target);
    if (named === 'icons') return LABELS;
    if (named && !['text', 'desktop', 'everything'].includes(named)) return PARTS[named as keyof typeof PARTS];
    const code = /^(#|\/|https?:)/.test(target) ? target : !named && target.trim() ? findWindow(target)?.dataset.name : undefined;
    return code ? `.desk [data-name="${CSS.escape(code)}"]` : PARTS.everything;
  }

  /** Changes the font. Many parts have a font of their own, so this goes for everything inside them too. */
  function setFont(target: string, value: string): Undo | undefined {
    const area = fontArea(target);
    const normal = NORMAL.test(value);
    const font = normal ? undefined : safeStyle('font-family', value);
    if (!normal && !font) return;
    const selector = area === PARTS.everything ? area : `:is(${area}), :is(${area}) *`;
    const key = `${selector}|font-family`;
    const old = [...styles];
    // A font for everything replaces the ones that parts had.
    for (const name of [...styles.keys()]) if (name === key || (area === PARTS.everything && name.endsWith('|font-family'))) styles.delete(name);
    if (font) {
      styles.set(key, font);
      fetchFont(font);
    } else if (styles.size === old.length) return;
    render();
    return () => {
      styles.clear();
      for (const [name, before] of old) styles.set(name, before);
      render();
    };
  }

  function style(target: string, property: string, value: string): Undo | undefined {
    const named = findPart(target);
    const part = PARTS[named as keyof typeof PARTS];
    const win = part ? undefined : findWindow(target);
    // After a refresh, windows go by the name they have in the code, open or not.
    const code = /^(#|\/|https?:)/.test(target) ? target : win?.dataset.name;
    let selector = part ?? (code && `.desk [data-name="${CSS.escape(code)}"]`);
    const safe = safeStyle(property, value);
    if (!selector || !safe) return;
    // The page itself holds everything in place, so it only takes colors.
    if (part === 'body' && !['background', 'color'].includes(property)) selector = '.desk';
    // These add up when things are inside each other, so apply them once.
    if (part === PARTS.everything && ['opacity', 'filter', 'rotate', 'scale'].includes(property)) selector = '.desk .window';
    if (['width', 'height'].includes(property) && !code && named !== 'windows') return;
    // Icons have no text inside to line up, so this means the icons themselves.
    if (part === PARTS.icons && property === 'text-align') return arrange(safe);
    // An icon turns together with its name.
    if (part === PARTS.icons && ['rotate', 'scale'].includes(property)) selector += `, ${LABELS}`;
    // The insides of some windows have a color of their own.
    if (!part && ['background', 'color'].includes(property)) selector += `, ${selector} .body`;
    if (part === PARTS.windows && property === 'color') selector += ', .desk .window .body a';
    // Everything but the color themes is black and white, where these change nothing.
    if (property === 'filter' && /^((hue-rotate|saturate)\([^)]*\)\s*)+$/.test(safe) && !root.dataset.theme?.startsWith('windows')) return;
    const key = `${selector}|${property}`;
    // Flipping something again turns it back.
    const again = styles.get(key) === safe && { rotate: '0deg', scale: '1' }[property];
    const entries: [string, string][] = [[key, again || safe]];
    // Text that runs along a line can't be turned, only blocks can.
    if (selector.includes(LABELS) && ['rotate', 'scale'].includes(property)) entries.unshift([`${LABELS}|display`, 'inline-block']);
    return put(entries);
  }

  function put(entries: [key: string, value: string][]): Undo {
    const before = entries.map(([key]) => [key, styles.get(key)] as const);
    for (const [key, value] of entries) {
      styles.delete(key); // The newest goes last, where it wins.
      styles.set(key, value);
    }
    render();
    return () => {
      for (const [key, value] of before) {
        if (value) styles.set(key, value);
        else styles.delete(key);
      }
      render();
    };
  }

  /** Lines the desktop's icons up along a side, or in the middle. */
  function arrange(place: string): Undo {
    const side = ['left', 'right', 'top', 'bottom'].find((side) => place.includes(side));
    const upright = side === 'left' || side === 'right';
    const [top, right, bottom, left] = { left: '24px auto 8px 12px', right: '24px 12px 8px auto', top: '24px 12px auto 12px', bottom: 'auto 12px 8px 12px' }[side ?? '']?.split(' ') ?? ['24px', '25%', '8px', '25%'];
    const looks = { top, right, bottom, left, 'flex-flow': side === 'left' ? 'column wrap' : side === 'right' ? 'column wrap-reverse' : 'row wrap', 'place-content': upright ? 'normal' : 'center' };
    return put(Object.entries(looks).map(([property, value]) => [`.desk > .icons|${property}`, value]));
  }

  function move(win: HTMLElement, place: string): Undo {
    const { left, top } = win.style;
    const box = win.getBoundingClientRect();
    const area = desk.getBoundingClientRect();
    const gap = 16;
    const x = place.includes('left') ? gap : place.includes('right') ? area.width - box.width - gap - 100 : (area.width - box.width) / 2;
    const y = place.includes('top') ? gap : place.includes('bottom') ? area.height - box.height - gap : Math.max(gap, (area.height - box.height) / 2);
    const now = getComputedStyle(win);
    // Start from where it is, so that it slides.
    Object.assign(win.style, { left: now.left, top: now.top });
    win.offsetWidth;
    win.classList.add('sliding');
    setTimeout(() => win.classList.remove('sliding'), 600);
    win.style.left = `${parseFloat(now.left) + area.left + x - box.left}px`;
    win.style.top = `${parseFloat(now.top) + area.top + y - box.top}px`;
    return () => Object.assign(win.style, { left, top });
  }

  /** Changes words on the page. Plain text only, so it can't add anything else. */
  function rewrite(find: string, text: string, areas = [desk, document.querySelector('.menu')!]): Undo | undefined {
    const wanted = find.trim();
    if (wanted.length < 2) return;
    const pattern = new RegExp(wanted.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+'), 'gi');
    const changed: [Text, string][] = [];
    for (const area of areas) {
      const walker = document.createTreeWalker(area, NodeFilter.SHOW_TEXT);
      while (walker.nextNode() && changed.length < 60) {
        const node = walker.currentNode as Text;
        if (node.parentElement!.closest('.helper, [role=log], .grid, time')) continue;
        const next = node.data.replace(pattern, () => text.slice(0, 200));
        if (next !== node.data) {
          changed.push([node, node.data]);
          node.data = next;
        }
      }
    }
    return changed.length ? () => changed.forEach(([node, before]) => (node.data = before)) : undefined;
  }

  /** Writes in the notepad. The words are in `value`, a title in `target`, and whether to add or replace in `property`. */
  async function note({ target = '', property = '', value = '' }: Action): Promise<Undo | undefined> {
    let text = value.trim();
    // The AI sometimes leaves out the line breaks in a list.
    if (/^- /.test(text)) text = text.replace(/(?<=\w)- (?=\w)/g, '\n- ');
    const empty = [text, property, target].some((field) => /^(clear|erase|empty)$/i.test(field.trim()));
    if (!text && !empty) return;
    reveal(desk.querySelector<HTMLElement>('[data-name="#notepad"]')!);
    if (empty) return notepad.clear();
    // It doesn't always stick to the words it was given.
    const way = /^(add|append|below|continue|insert)/i.test(property.trim()) ? 'add' : /^(replace|edit|change|update|rewrite|fix)/i.test(property.trim()) ? 'replace' : undefined;
    const title = target.trim().slice(0, 60);
    // The AI sometimes names the window here, or starts the text with the title too.
    const titled = title && !way && !/^(the )?note ?pad$/i.test(title) && !text.toLowerCase().startsWith(title.toLowerCase());
    return notepad.write(titled ? `${title}\n\n${text}` : text, way);
  }

  let snowing = 0;
  function effect(name: string, about = ''): Undo | undefined {
    const stop = () => {
      effects.stop();
      cancelAnimationFrame(snowing);
      document.querySelector('.snow')?.remove();
      document.querySelector('.blue-screen')?.remove();
      root.classList.remove('scan-lines');
    };
    if (name === 'stop') return stop(), () => {};
    if (name === 'scan lines') return root.classList.add('scan-lines'), stop;
    if (name === 'blue screen') return blueScreen(), stop;
    if (name === 'explode') return explode(about);
    if (!['snow', 'shake', 'spin'].includes(name)) return effects.start(name, about, [findWindow(about)].filter((win) => win !== undefined));
    if (still()) return;
    if (name === 'snow') return snow(), stop;
    const moving = name === 'shake' ? [desk] : openWindows();
    const frames =
      name === 'shake'
        ? ['0', '-8px 4px', '7px -5px', '-6px -3px', '5px 4px', '-3px 1px', '0'].map((translate) => ({ translate }))
        : [{ rotate: '0deg' }, { rotate: '360deg' }];
    // Rotating with the page's own `translate` keeps dragged windows where they are.
    for (const item of moving) item.animate(frames, { duration: name === 'shake' ? 600 : 900, easing: 'steps(14)' });
    return () => {};
  }

  /** Blows up a window, or all of them. Without a name, it's the one in front. */
  function explode(about: string): Undo | undefined {
    const doomed = everyWindow(about) ? openWindows() : [findWindow(about)].filter((win) => win !== undefined);
    // Something that could be open but isn't can't be blown up. Any other words just mean "something".
    if (!doomed.length && match([...links()], about)) return;
    const stop = effects.start('explode', '', doomed);
    const gone = doomed.length ? doomed : openWindows().slice(0, 1);
    return (
      stop &&
      (() => {
        stop();
        gone.reverse().forEach((win) => win.isConnected && reveal(win));
      })
    );
  }

  function blueScreen() {
    if (document.querySelector('.blue-screen')) return;
    const screen = document.createElement('button');
    screen.type = 'button';
    screen.className = 'blue-screen';
    screen.append(
      Object.assign(document.createElement('b'), { textContent: 'Lefty' }),
      'A fatal exception has occurred because this is not Windows 95.\nThe current assistant will be sarcastic about it.\n\n* Press any key to pretend this never happened.\n* No work was lost, because you were not doing any.\n\nPress any key to continue _',
    );
    const done = (event: Event) => {
      event.preventDefault();
      event.stopPropagation();
      screen.remove();
      removeEventListener('keydown', done, true);
    };
    screen.addEventListener('click', done);
    addEventListener('keydown', done, true);
    document.body.append(screen);
    screen.focus();
  }

  function snow() {
    document.querySelector('.snow')?.remove();
    const canvas = Object.assign(document.createElement('canvas'), { className: 'snow', width: innerWidth / 4, height: innerHeight / 4 });
    document.body.append(canvas);
    const context = canvas.getContext('2d')!;
    const flakes = Array.from({ length: 130 }, () => ({ x: Math.random() * canvas.width, y: -Math.random() * canvas.height, speed: 0.15 + Math.random() * 0.35 }));
    const end = performance.now() + 25_000;
    const fall = (now: number) => {
      context.clearRect(0, 0, canvas.width, canvas.height);
      let left = 0;
      for (const flake of flakes) {
        flake.y += flake.speed;
        if (flake.y > canvas.height) {
          if (now > end) continue;
          flake.y = 0;
        }
        left++;
        const x = Math.round(flake.x + Math.sin(flake.y / 9) * 3);
        context.fillStyle = '#000';
        context.fillRect(x, Math.round(flake.y) + 1, 1, 1);
        context.fillStyle = '#fff';
        context.fillRect(x, Math.round(flake.y), 1, 1);
      }
      if (left) snowing = requestAnimationFrame(fall);
      else canvas.remove();
    };
    snowing = requestAnimationFrame(fall);
  }

  /** Types a command into the terminal for everyone to see. */
  async function command(line: string) {
    await type(line.slice(0, 300));
    return terminal.enter();
  }

  /** Writes JavaScript in a file on the desktop and runs it in the terminal, for everyone to see. Without any code, it runs the file again. */
  async function code(target: string, script: string) {
    const name = files.nameFor(target);
    if (script) {
      await files.write(name, script);
      await wait(still() ? 0 : 700); // Long enough to see that it's done.
    } else if (!files.names().includes(name)) return false;
    return command(`run ${name}`);
  }

  /** Types on the terminal's command line, faster if it's long. */
  async function type(text: string) {
    const win = desk.querySelector<HTMLElement>('[data-name="#terminal"]')!;
    const input = win.querySelector('textarea')!;
    const step = Math.ceil(text.length / 40);
    reveal(win);
    for (let end = 0; end < text.length; ) {
      end += step;
      input.value = text.slice(0, end);
      input.dispatchEvent(new Event('input')); // Makes room for it.
      await wait(still() ? 0 : 45);
    }
    await wait(150);
  }

  /** Plays the puzzle, one cell at a time. Besides the words below, it takes numbers to fill the grid with, over and over. */
  async function sudoku(what: string): Promise<boolean> {
    const way = /wrong|incorrect|bad/.test(what) ? 'wrong' : (what.match(/^(new|hint|solve|random|clear|[1-6]{1,36})$/)?.[0] ?? '');
    if (!way) return false;
    const win = desk.querySelector<HTMLElement>('[data-name="#sudoku"]')!;
    reveal(win);
    // A solved puzzle is locked, so carry on with a fresh one.
    if (way === 'new' || win.classList.contains('solved')) win.querySelector<HTMLElement>('.new')!.click();
    if (way === 'new') return true;
    const cells = [...win.querySelectorAll<HTMLElement>('.grid button')];
    const keys = [...win.querySelectorAll<HTMLElement>('.pad button')];
    const answer = solve(cells.map((cell) => (cell.classList.contains('given') ? Number(cell.textContent) : 0)));
    const any = (count: number) => Math.floor(Math.random() * count);
    let blanks = cells.flatMap((cell, index) => (cell.classList.contains('given') ? [] : [index]));
    if (way === 'hint') {
      blanks = blanks.filter((index) => Number(cells[index].textContent) !== answer[index]);
      blanks = [blanks[any(blanks.length)]];
    }
    for (const [turn, index] of blanks.entries()) {
      const digit =
        way === 'clear' ? 0 : way === 'random' ? 1 + any(6) : way === 'wrong' ? 1 + ((answer[index] + any(5)) % 6) : /\d/.test(way) ? Number(way[turn % way.length]) : answer[index];
      if (Number(cells[index].textContent) === digit) continue;
      if (win.hidden || win.classList.contains('solved')) break;
      cells[index].click();
      await wait(still() ? 0 : 90);
      keys[digit ? digit - 1 : 6].click(); // The last key erases.
      await wait(still() ? 0 : 60);
    }
    return true;
  }

  /** The window whose Save button the visitor means, open or not. Without a hint, it's the one in front, or else the one with something in it. */
  function findSaver({ target = '', property = '', value = '' }: Action) {
    const about = `${target} ${property} ${value}`;
    const canSave = (win?: HTMLElement | null) => (win?.querySelector('.save') ? win : undefined);
    const named = target.trim() && canSave(findWindow(target));
    if (named) return named;
    const app = (name: string) => desk.querySelector<HTMLElement>(`[data-name="#${name}"]`)!;
    if (/draw|doodle|paint|pic|image|sketch|art\b|wallpaper/i.test(about)) return app('doodle');
    if (/note|text|list|letter|poem|story|writ/i.test(about)) return app('notepad');
    return openWindows().find(canSave) ?? (notepad.describe() ? app('notepad') : doodle.describe() ? app('doodle') : undefined);
  }

  /** Presses Save and waits for the file to get its name. */
  async function save(action: Action) {
    const win = findSaver(action);
    if (!win) return false;
    const button = win.querySelector<HTMLElement>('.save')!;
    const named = async () => {
      while (button.ariaBusy) await wait(100);
    };
    reveal(win);
    await named(); // The visitor may have just pressed it.
    await wait(still() ? 0 : 300);
    button.click();
    await named();
    return true;
  }

  /** Draws in the drawing window. The shapes are in `value`, unless the AI put them in another field. */
  async function draw({ target = '', property = '', value = '' }: Action): Promise<Undo | undefined> {
    const win = desk.querySelector<HTMLElement>('[data-name="#doodle"]')!;
    reveal(win);
    const fields = [value, target, property];
    if (fields.some((field) => /^(clear|erase|empty)$/i.test(field.trim()))) return doodle.clear();
    const add = fields.some((field) => /^add$/i.test(field.trim()));
    for (const field of fields) {
      const undo = await doodle.draw(field, add);
      if (undo) return undo;
    }
  }

  /** Does one thing. Returns how to undo it, or nothing if it couldn't be done. */
  async function perform(action: Action): Promise<Undo | undefined> {
    const target = action.target ?? '';
    const value = action.value ?? '';
    const plain = value.trim().toLowerCase();
    switch (action.do) {
      case 'open': {
        const link = match([...links()], target);
        if (!link) return;
        // Opening something again brings it to the front.
        link.click();
        return () => {};
      }
      case 'close': {
        const doomed = everyWindow(target) ? openWindows() : [findWindow(target)];
        if (!doomed[0]) return;
        for (const win of doomed) win!.querySelector<HTMLElement>('.close')!.click();
        const kept = doomed.filter((win) => win!.isConnected) as HTMLElement[];
        return () => kept.reverse().forEach(reveal);
      }
      case 'move': {
        if (aboutIcons(target)) return change(action);
        const win = findWindow(target);
        const place = findPlace(value);
        return win && place ? move(win, place) : undefined;
      }
      case 'terminal':
        if (!value.trim()) return;
        return (await command(value.trim())) ? () => {} : undefined;
      case 'code':
        return (await code(target, value.trim())) ? () => {} : undefined;
      case 'sudoku':
        return (await sudoku(plain || target.trim().toLowerCase())) ? () => {} : undefined;
      case 'draw':
        return draw(action);
      case 'note':
        return note(action);
      case 'save':
        return (await save(action)) ? () => {} : undefined;
      default:
        // Swap the name for a font that's sure to show, which is also the one to remember.
        if (aboutFont(action)) action.value = NORMAL.test(value) ? 'original' : ((await findFont(value)) ?? '');
        return change(action);
    }
  }

  /** Finds the effect that the AI means, and what it's about: "rain" and "books", in any order, or "book rain". */
  function findEffect({ target = '', property = '', value = '' }: Action) {
    const fields = [value, target, property].map((text) => text.trim());
    const exact = fields.find((field) => EFFECTS.includes(field.toLowerCase()));
    // Anything else is most likely something to rain, such as "tacos".
    const name = exact?.toLowerCase() ?? fields.map(meaning).find(Boolean) ?? 'rain';
    if (!fields.some(Boolean)) return;
    const rest = exact ? fields.filter((field) => field !== exact) : fields.map((field) => field.replace(/\b(rain(ing)?|falling)\b/gi, '').trim());
    return effect(name, rest.filter(Boolean).join(' '));
  }

  /** The changes that last, which can be done again after a refresh. */
  function change(action: Action): Undo | undefined {
    const target = action.target ?? '';
    const value = action.value ?? '';
    // The AI sometimes puts the name in the wrong field.
    const either = (names: string[], act: (name: string) => Undo | undefined) => {
      const name = [value, target, action.property ?? ''].map((text) => text.trim().toLowerCase()).find((name) => names.includes(name));
      return name ? act(name) : undefined;
    };
    switch (action.do) {
      case 'move': {
        const place = findPlace(value);
        return aboutIcons(target) && place ? arrange(place) : undefined;
      }
      case 'style':
        if (aboutFont(action)) return setFont(target, value);
        return style(target, (action.property ?? '').trim().toLowerCase(), value);
      case 'theme':
        return either([...THEMES, ...Object.keys(OTHER_NAMES)], (name) => setTheme(OTHER_NAMES[name] ?? name));
      case 'effect':
        return findEffect(action);
      case 'rewrite':
        return rewrite(target, value);
    }
  }

  /** How to do an action again after a refresh, if it's one that lasts. */
  function lasting(action: Action): Action[] {
    if (aboutFont(action)) return [{ ...action, target: findPart(action.target) ?? findWindow(action.target || 'none')?.dataset.name ?? 'everything' }];
    if (action.do === 'style') return [{ ...action, target: findPart(action.target) ? action.target : findWindow(action.target)?.dataset.name }];
    if (action.do === 'effect') return /scan lines|stop/i.test(`${action.value} ${action.target} ${action.property}`) ? [action] : [];
    return ['theme', 'rewrite'].includes(action.do) || (action.do === 'move' && aboutIcons(action.target)) ? [action] : [];
  }

  function undo() {
    const step = history.pop();
    step?.undo.reverse().forEach((undo) => undo());
    return Boolean(step);
  }

  /** Puts everything back as it was on the first visit. */
  function reset() {
    // Code can do anything to the page, so load it again, after a moment to read what Lefty says.
    if (runner.ran()) return void setTimeout(startOver, 1500);
    while (undo());
    setTheme('original');
    effect('stop');
    restart();
  }

  // Do what was done before the refresh.
  for (const redo of saved) {
    const undo = redo.map((action) => change(action)).filter((undo) => undo !== undefined);
    if (undo.length) history.push({ undo, redo });
  }

  return {
    findWindow,
    findSaver,
    undo,
    reset,
    /** Puts on a show that Lefty thought of. */
    show: (name: string, about?: string) => void effect(name, about),
    /** Does each action in turn and says which ones didn't work. */
    async run(actions: Action[], before: (action: Action) => void) {
      const step: Step = { undo: [], redo: [] };
      const failed: Action[] = [];
      for (const action of actions.slice(0, 8)) {
        before(action);
        if (action.do === 'undo') undo();
        else if (action.do === 'reset') reset();
        else if (action.do !== 'leave') {
          const undo = await perform(action);
          if (undo) {
            step.undo.push(undo);
            step.redo.push(...lasting(action));
          } else failed.push(action);
        }
        await wait(still() ? 0 : 220);
      }
      // Opening things needs no undoing, so only remember requests that changed something.
      if (actions.some((action) => ['close', 'move', 'draw', 'style', 'theme', 'effect', 'rewrite', 'note'].includes(action.do)) && step.undo.length) history.push(step);
      return failed;
    },
    /** Changes the words in a page that finished loading after the refresh. */
    catchUp(win: HTMLElement) {
      for (const { undo, redo } of history)
        for (const action of redo) {
          const back = action.do === 'rewrite' && rewrite(action.target ?? '', action.value ?? '', [win]);
          if (back) undo.push(back);
        }
    },
    /** What to do again after a refresh. */
    lasting: () => history.map(({ redo }) => redo).filter((redo) => redo.length),
    /** What the AI needs to know about the desktop right now. */
    describe() {
      const open = openWindows();
      const text = (win?: HTMLElement | null) => win?.querySelector('.body')?.textContent!.replace(/\s+/g, ' ').trim() ?? '';
      // What's typed in a text box isn't part of the page's text.
      const written = notepad.describe();
      const sheet = open[0]?.querySelector<HTMLTextAreaElement>('.sheet');
      const named = (name: string) => desk.querySelector<HTMLElement>(`[data-name^="${name}"]`);
      const projects = desk.querySelector<HTMLTemplateElement>('.project-facts')!.content.textContent!.trim();
      return {
        items: [...links().keys()].join(', '),
        open: open.map(titleOf).join(', '),
        front: open[0] ? `${titleOf(open[0])}: ${sheet ? sheet.value || '(empty)' : text(open[0])}`.slice(0, 3500) : '',
        about: `Skyler's own projects:\n${projects}\n\n${text(named('/about'))} ${text(named('https://www.linkedin.com'))}`.slice(0, 5000),
        theme: root.dataset.theme ?? 'original',
        drawing: doodle.describe().slice(-2500),
        notepad: written,
        files: files.describe(),
      };
    },
  };
}

/** Solves a 6 by 6 puzzle by trying numbers in turn. 0 is an empty cell. */
export function solve(cells: number[]): number[] {
  const at = cells.indexOf(0);
  if (at < 0) return cells;
  const [row, column] = [Math.floor(at / 6), at % 6];
  for (let digit = 1; digit <= 6; digit++) {
    const clash = cells.some((value, other) => {
      if (value !== digit) return false;
      const [otherRow, otherColumn] = [Math.floor(other / 6), other % 6];
      return (
        otherRow === row ||
        otherColumn === column ||
        (Math.floor(otherRow / 2) === Math.floor(row / 2) && Math.floor(otherColumn / 3) === Math.floor(column / 3))
      );
    });
    if (clash) continue;
    const solved = solve(cells.with(at, digit));
    if (solved.length) return solved;
  }
  return [];
}
