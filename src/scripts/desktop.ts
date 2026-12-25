import { countView, startAnalytics } from './analytics';
import { readme, repoName, refreshProfile } from './github';
import { linkLabel } from '../links';
import { startAssistant } from '../assistant';
import { createRunner } from '../assistant/code';
import { startDoodle } from '../doodle';
import { startNotepad } from '../notepad';
import { FILE, startFiles } from '../notepad/files';
import { loadSession, markSwitch, saveSession, wasSwitch } from './session';
import { startSudoku } from './sudoku';
import { startTerminal } from './terminal';

/** Desktop mode needs at least this much room. Below it, everyone gets Paper mode. */
const wide = matchMedia('(min-width: 1000px)');
const siteTitle = 'Skyler Jokiel';
const root = document.documentElement;
/** The address that the traditional page in this document belongs to. */
let pagePath = location.pathname;
let started = false;
/** Whether Back or Forward was used while the windows were hidden. */
let moved = false;

document.addEventListener('click', (event) => {
  const button = (event.target as Element).closest<HTMLElement>('[data-mode-to]');
  if (!button) return;
  try {
    localStorage.setItem('mode', button.dataset.modeTo!);
  } catch {
    return;
  }
  markSwitch();
  location.reload();
});

/** The note about Desktop mode stays away once it's closed. */
document.addEventListener('click', (event) => {
  if (!(event.target as Element).closest('.tip .dismiss')) return;
  root.classList.add('no-tip');
  try {
    localStorage.setItem('note', 'hidden');
  } catch {
    // It comes back on the next page.
  }
});

startAnalytics();
applyMode();
wide.addEventListener('change', applyMode);

/** Shows windows or pages. Narrowing the browser only hides the windows, so widening it brings them back as they were. */
function applyMode() {
  if (matchMedia('print').matches) return; // Paper is narrow too.
  let choice: string | null = null;
  try {
    choice = localStorage.getItem('mode');
  } catch {
    // No saved choice.
  }
  root.dataset.mode = wide.matches && choice !== 'pages' ? 'windows' : 'pages';
  if (root.dataset.mode === 'pages') void matchPage();
  else if (!started) startDesktop();
  else if (moved) {
    moved = false;
    dispatchEvent(new PopStateEvent('popstate')); // Catch the windows up.
  }
}

/** Windows change the address without loading its page, so fetch the page if it isn't the one here. */
async function matchPage() {
  const path = location.pathname;
  if (path === pagePath) return;
  try {
    const html = await (await fetch(path)).text();
    const next = new DOMParser().parseFromString(html, 'text/html');
    const page = next.querySelector('.page')!;
    if (path !== location.pathname) return;
    document.querySelector('.page')!.replaceWith(page);
    document.title = next.title;
    pagePath = path;
  } catch {
    location.reload();
  }
}

function startDesktop() {
  started = true;
  document.body.append(document.querySelector<HTMLTemplateElement>('#desktop')!.content.cloneNode(true));
  const desk = document.querySelector<HTMLElement>('.desk')!;
  const permanent = [...desk.querySelectorAll<HTMLElement>('.window')];
  /** The one open on the first visit. */
  const home = permanent[0];
  /** How the windows are arranged on the first visit. */
  const layout = permanent.map((win) => ({ style: win.getAttribute('style') ?? '', hidden: win.hidden }));
  const saved = loadSession();
  const switched = wasSwitch();
  let top = 10;
  let opened = 0;
  /** The page the address bar shows. */
  let shown = '/';

  const find = (name: string) =>
    [...desk.querySelectorAll<HTMLElement>('.window')].find((win) => win.dataset.name === name);

  function raise(win: HTMLElement) {
    if (win.classList.contains('front')) return;
    desk.querySelector('.front')?.classList.remove('front');
    win.classList.add('front');
    win.style.zIndex = String(++top);
    for (const icon of desk.querySelectorAll('.window .icon')) icon.classList.toggle('on', icon.getAttribute('href') === win.dataset.name);
  }

  /** Where a window is, and how far it can go with its title bar still in reach. Themes put the menu bar in different places, so this goes by the desk. */
  function placeOf(win: HTMLElement) {
    const box = win.getBoundingClientRect();
    const area = desk.getBoundingClientRect();
    const [x = 0, y = 0] = win.style.translate.split(' ').map((length) => parseFloat(length) || 0);
    const limit = {
      left: x + area.left - box.right + 80,
      right: x + area.right - box.left - 80,
      top: y + area.top - box.top,
      bottom: y + area.bottom - box.top - 30,
    };
    const move = (toX: number, toY: number) => {
      const newX = Math.min(limit.right, Math.max(limit.left, toX));
      const newY = Math.min(limit.bottom, Math.max(limit.top, toY));
      if (newX !== x || newY !== y || win.style.translate) win.style.translate = `${newX}px ${newY}px`;
    };
    return { x, y, move };
  }

  /** Brings a window back if it's out of reach, as after the browser got smaller. */
  function keepInReach(win: HTMLElement) {
    if (win.getAnimations().length) return; // One of Lefty's effects has it, and will bring it back.
    const { x, y, move } = placeOf(win);
    move(x, y);
  }

  function reveal(win: HTMLElement, hash = '') {
    win.hidden = false;
    keepInReach(win);
    win.classList.remove('rolled');
    raise(win);
    win.focus({ preventScroll: true });
    const body = win.querySelector<HTMLElement>('.body')!;
    const target = hash.length > 1 ? body.querySelector(`#${CSS.escape(decodeURIComponent(hash.slice(1)))}`) : null;
    if (target) body.scrollTop += target.getBoundingClientRect().top - body.getBoundingClientRect().top - 12;
  }

  function close(win: HTMLElement) {
    if (permanent.includes(win)) win.hidden = true;
    else win.remove();
    win.classList.remove('front');
    const next = [...desk.querySelectorAll<HTMLElement>('.window:not([hidden])')].sort(
      (a, b) => Number(b.style.zIndex) - Number(a.style.zIndex),
    )[0];
    if (next) raise(next);
    if (win.dataset.name === shown) address('/', siteTitle, 'replaceState');
  }

  function address(path: string, title: string, how: 'pushState' | 'replaceState' | 'none') {
    const pathname = new URL(path, location.origin).pathname;
    if (how !== 'none' && (pathname !== location.pathname || how === 'replaceState')) {
      history[how](null, '', path);
      if (how === 'pushState') countView(); // A window counts like the page it shows. Closing one doesn't.
    }
    shown = pathname;
    document.title = title === siteTitle ? title : `${title} - ${siteTitle}`;
  }

  function create(name: string, title: string, ...content: Node[]) {
    const win = permanent[0].cloneNode(true) as HTMLElement;
    win.removeAttribute('style');
    win.className = 'window opened';
    win.dataset.name = name;
    win.setAttribute('aria-label', title);
    win.querySelector('.title')!.textContent = title;
    win.querySelector('.close')!.setAttribute('aria-label', `Close ${title}`);
    win.querySelector('.body')!.replaceChildren(...content);
    const step = opened++ % 6;
    win.style.setProperty('--step', String(step));
    setUp(win);
    desk.prepend(win);
    return win;
  }

  function setUp(win: HTMLElement) {
    const bar = win.querySelector<HTMLElement>('.bar')!;
    win.addEventListener('pointerdown', () => raise(win));
    win.addEventListener('focusin', () => raise(win));
    win.querySelector('.close')!.addEventListener('click', () => close(win));

    // Double-clicking a title bar rolls the window up, as on an old Mac.
    bar.addEventListener('dblclick', (event) => {
      if (!(event.target as Element).closest('.close')) win.classList.toggle('rolled');
    });

    bar.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || (event.target as Element).closest('.close')) return;
      event.preventDefault();
      bar.setPointerCapture(event.pointerId);
      const place = placeOf(win);
      const from = { x: event.clientX - place.x, y: event.clientY - place.y };
      const move = (event: PointerEvent) => place.move(event.clientX - from.x, event.clientY - from.y);
      bar.addEventListener('pointermove', move);
      bar.addEventListener('lostpointercapture', () => bar.removeEventListener('pointermove', move), { once: true });
    });
  }

  const element = (tag: string, text: string, className = '') => Object.assign(document.createElement(tag), { textContent: text, className });

  function outButton(url: URL, label: string) {
    const link = Object.assign(document.createElement('a'), { href: url.href, textContent: label, className: 'button' });
    link.dataset.out = '';
    return link;
  }

  /** Shows one of this site's pages in a window. */
  async function openPage(url: URL, how: 'pushState' | 'none' = 'pushState') {
    let win = find(url.pathname);
    if (!win) {
      win = create(url.pathname, 'Loading...', element('p', 'Loading...'));
      reveal(win);
      await load(win);
      if (!win.isConnected) return; // Closed while it was loading.
    }
    address(url.pathname + url.hash, win.getAttribute('aria-label')!, how);
    reveal(win, url.hash);
  }

  /** Fetches the page that a window is for. */
  async function load(win: HTMLElement) {
    try {
      const html = await (await fetch(win.dataset.name!)).text();
      fill(win, new DOMParser().parseFromString(html, 'text/html').querySelector('.page main')!);
    } catch {
      name(win, 'Error');
      win.querySelector('.body')!.replaceChildren(element('p', "That page didn't load. Close this window and try again."));
    }
  }

  function name(win: HTMLElement, title: string) {
    win.setAttribute('aria-label', title);
    win.querySelector('.title')!.textContent = title;
    win.querySelector('.close')!.setAttribute('aria-label', `Close ${title}`);
  }

  function fill(win: HTMLElement, main: Element) {
    const heading = main.querySelector<HTMLElement>('h1');
    name(win, heading?.dataset.title ?? heading?.textContent ?? siteTitle);
    const body = win.querySelector('.body')!;
    body.classList.add('doc');
    const source = main.querySelector('.source');
    if (source) win.querySelector('.bar')!.after(source);
    body.replaceChildren(...main.childNodes);
  }

  /** Opens another site's window: GitHub, LinkedIn or a repository's README. Says if it has none, for links that go to a new tab. */
  function openElsewhere(url: URL) {
    let win = find(url.href);
    if (win) {
      if (url.href === 'https://github.com/skylerjokiel') void refreshProfile(win);
      reveal(win);
      return true;
    }
    const repo = repoName(url);
    if (!repo) return false;
    const text = element('p', 'Loading...');
    win = create(url.href, repo, text);
    win.classList.add('readme');
    win.querySelector('.body')!.classList.add('doc');
    void readme(repo).then((content) => text.replaceWith(content));
    // The same markup as in `Source.astro`.
    const source = element('p', '', 'source');
    source.append(element('span', url.host + url.pathname), outButton(url, linkLabel(url.href)));
    win.querySelector('.bar')!.after(source);
    reveal(win);
    return true;
  }

  document.addEventListener('click', (event) => {
    if (root.dataset.mode !== 'windows') return;
    const link = (event.target as Element).closest('a');
    if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (link.hasAttribute('download')) return;
    const url = new URL(link.href);
    if (!url.protocol.startsWith('http')) return;
    if (link.dataset.out !== undefined || (url.origin !== location.origin && !openElsewhere(url))) {
      link.target = '_blank';
      link.rel = 'noopener';
      return;
    }
    event.preventDefault();
    if (url.origin !== location.origin) return;
    const raw = link.getAttribute('href')!;
    if (raw === '/') showHome();
    else if (raw.startsWith(FILE)) files.open(raw.slice(FILE.length));
    else if (find(raw)) {
      if (raw.startsWith('/')) void openPage(url);
      else reveal(find(raw)!);
    } else void openPage(url);
  });

  /** Puts the window from the first visit back, on top. */
  function showHome() {
    reveal(home);
    address('/', siteTitle, 'pushState');
  }

  addEventListener('popstate', () => {
    if (root.dataset.mode !== 'windows') {
      moved = true;
      return void matchPage();
    }
    const last = find(shown);
    if (location.pathname !== shown && last && last !== home) close(last);
    shown = location.pathname;
    if (location.pathname === '/') document.title = siteTitle;
    else void openPage(new URL(location.href), 'none');
  });

  permanent.forEach(setUp);
  const files = startFiles({
    desk,
    reveal,
    create,
    run(name) {
      reveal(find('#terminal')!);
      void terminal.enter(`run ${name}`);
    },
  });
  const runner = createRunner(desk.querySelector<HTMLElement>('.helper')!, () => assistant.blunder());
  const terminal = startTerminal(find('#terminal')!, desk, files, runner);
  const sudoku = startSudoku(find('#sudoku')!, saved?.sudoku);
  const doodle = startDoodle(find('#doodle')!, saved?.doodle);
  const notepad = startNotepad(find('#notepad')!, saved?.notepad);
  files.addSave(find('#doodle')!, doodle.state);
  files.addSave(find('#notepad')!, notepad.state);
  const assistant = startAssistant({ desk, reveal, restart, doodle, notepad, files, runner, terminal, saved: saved?.assistant, refreshed: Boolean(saved?.touched) && !switched });
  raise(home);
  if (saved) restore();
  if (location.pathname !== '/' && !(saved?.path === location.pathname && find(location.pathname))) {
    // Arrived on a page directly, so show it in a window over the desktop.
    const win = find(location.pathname) ?? create(location.pathname, '');
    if (!permanent.includes(win)) fill(win, document.querySelector('.page main')!.cloneNode(true) as Element);
    shown = location.pathname;
    reveal(win, location.hash);
  }

  /** Opens the windows that were open before, where they were. */
  function restore() {
    permanent.forEach((win, index) => {
      win.hidden = true;
      win.classList.remove('front'); // So that each gets a new place in the stack below.
      win.setAttribute('style', saved!.places[win.dataset.name!] ?? layout[index].style);
    });
    for (const { name, style, rolled, scroll } of saved!.windows) {
      let win = find(name);
      if (!win && name.startsWith('/')) {
        win = create(name, 'Loading...', element('p', 'Loading...'));
        const page = win;
        void load(page).then(() => {
          page.querySelector('.body')!.scrollTop = scroll;
          assistant.catchUp(page);
        });
      } else if (!win && name.startsWith('http')) {
        openElsewhere(new URL(name));
        win = find(name);
      } else if (!win && name.startsWith(FILE)) win = files.open(name.slice(FILE.length))?.win;
      if (!win) continue;
      win.setAttribute('style', style);
      win.hidden = false;
      keepInReach(win);
      raise(win);
      win.classList.toggle('rolled', rolled);
      win.querySelector('.body')!.scrollTop = scroll;
    }
    shown = location.pathname;
  }

  /** Puts everything back as it was on the first visit. */
  function restart() {
    for (const win of desk.querySelectorAll<HTMLElement>('.window')) if (!permanent.includes(win)) win.remove();
    permanent.forEach((win, index) => {
      win.setAttribute('style', layout[index].style);
      win.hidden = layout[index].hidden;
      win.classList.remove('front', 'rolled');
      win.querySelector('.body')!.scrollTop = 0;
    });
    opened = 0;
    sudoku.restart();
    doodle.restart();
    notepad.restart();
    files.restart();
    raise(home);
    address('/', siteTitle, 'replaceState');
  }

  /** Where a window is, and nothing else that JavaScript did to it, so that a refresh clears that up. */
  const placing = ({ style }: HTMLElement) =>
    ['left', 'top', 'width', 'height', 'translate', 'z-index', '--step']
      .filter((name) => style.getPropertyValue(name))
      .map((name) => `${name}: ${style.getPropertyValue(name)};`)
      .join(' ');

  // Remember the desktop for when this tab is refreshed or comes back from Paper.
  addEventListener('pagehide', () => {
    const open = [...desk.querySelectorAll<HTMLElement>('.window[data-name]:not([hidden])')].sort((a, b) => Number(a.style.zIndex) - Number(b.style.zIndex));
    const place = (win: HTMLElement) => win.style.left + win.style.top + win.style.translate;
    saveSession({
      path: location.pathname,
      windows: open.map((win) => ({
        name: win.dataset.name!,
        style: placing(win),
        rolled: win.classList.contains('rolled'),
        scroll: win.querySelector('.body')!.scrollTop,
      })),
      places: Object.fromEntries(permanent.map((win) => [win.dataset.name, placing(win)])),
      touched:
        assistant.changed() ||
        doodle.changed() ||
        notepad.changed() ||
        files.names().length > 0 ||
        open.some((win) => !permanent.includes(win)) ||
        permanent.some((win, index) => win.hidden !== layout[index].hidden || Boolean(place(win))),
      sudoku: sudoku.state(),
      doodle: doodle.state(),
      notepad: notepad.state(),
      assistant: assistant.state(),
    });
  });

  const clock = document.getElementById('clock')!;
  const tick = () => {
    const now = new Date();
    clock.textContent = `${now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }).replace(',', '')} ${now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
  };
  tick();
  setInterval(tick, 10_000);
}
