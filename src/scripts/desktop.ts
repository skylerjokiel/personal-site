import { readme, repoName, refreshProfile } from './github';
import { startSudoku } from './sudoku';
import { startTerminal } from './terminal';

/** Sites of mine that can run inside a window. Most sites, GitHub and LinkedIn included, refuse to. */
const embeddable = ['www.simplekitchen.app'];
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
  location.reload();
});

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
  /** The ones open on the first visit. */
  const home = permanent.slice(0, 3);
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

  function reveal(win: HTMLElement, hash = '') {
    win.hidden = false;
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
    if (how !== 'none' && (pathname !== location.pathname || how === 'replaceState')) history[how](null, '', path);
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
    let x = 0;
    let y = 0;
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
      const box = win.getBoundingClientRect();
      const from = { x: event.clientX - x, y: event.clientY - y };
      const limit = {
        left: x - box.left - box.width + 80,
        right: x + innerWidth - box.left - 80,
        top: y - box.top + 32,
        bottom: y + innerHeight - box.top - 30,
      };
      const move = (event: PointerEvent) => {
        x = Math.min(limit.right, Math.max(limit.left, event.clientX - from.x));
        y = Math.min(limit.bottom, Math.max(limit.top, event.clientY - from.y));
        win.style.translate = `${x}px ${y}px`;
      };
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
      const body = win.querySelector('.body')!;
      try {
        const html = await (await fetch(url.pathname)).text();
        fill(win, new DOMParser().parseFromString(html, 'text/html').querySelector('.page main')!);
      } catch {
        name(win, 'Error');
        body.replaceChildren(element('p', "That page didn't load. Close this window and try again."));
      }
      if (!win.isConnected) return; // Closed while it was loading.
    }
    address(url.pathname + url.hash, win.getAttribute('aria-label')!, how);
    reveal(win, url.hash);
    const info = url.hash && find(url.pathname + url.hash);
    if (info) reveal(info);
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
    body.replaceChildren(...main.childNodes);
  }

  function openElsewhere(url: URL) {
    let win = find(url.href);
    if (win) {
      if (url.href === 'https://github.com/skylerjokiel') void refreshProfile(win);
      return reveal(win);
    }
    const repo = repoName(url);
    const host = url.hostname.replace(/^www\./, '');
    if (repo) {
      const text = element('p', 'Loading...');
      win = create(url.href, repo, text);
      win.classList.add('readme');
      win.querySelector('.body')!.classList.add('doc');
      void readme(repo).then((content) => text.replaceWith(content, outButton(url, 'Open on GitHub')));
    } else if (embeddable.includes(url.hostname)) {
      const frame = Object.assign(document.createElement('iframe'), { src: url.href, title: host });
      win = create(url.href, host, frame);
      win.classList.add('site');
    } else {
      win = create(url.href, host, element('p', `${host} is another site and opens in a new tab.`), outButton(url, `Open ${host}`));
      win.classList.add('dialog');
    }
    reveal(win);
  }

  document.addEventListener('click', (event) => {
    if (root.dataset.mode !== 'windows') return;
    const link = (event.target as Element).closest('a');
    if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (link.hasAttribute('download')) return;
    if (link.dataset.out !== undefined) {
      link.target = '_blank';
      link.rel = 'noopener';
      return;
    }
    const url = new URL(link.href);
    if (!url.protocol.startsWith('http')) return;
    event.preventDefault();
    const raw = link.getAttribute('href')!;
    if (url.origin !== location.origin) openElsewhere(url);
    else if (raw === '/') showHome();
    else if (find(raw)) {
      if (raw.startsWith('/') && raw !== '/rss.xml' && !raw.includes('#')) void openPage(url);
      else reveal(find(raw)!);
    } else void openPage(url);
  });

  /** Puts the windows from the first visit back, on top. */
  function showHome() {
    for (const win of [...home].reverse()) reveal(win);
    address('/', siteTitle, 'pushState');
  }

  addEventListener('popstate', () => {
    if (root.dataset.mode !== 'windows') {
      moved = true;
      return void matchPage();
    }
    const last = find(shown);
    if (location.pathname !== shown && last && !home.includes(last)) close(last);
    shown = location.pathname;
    if (location.pathname === '/') document.title = siteTitle;
    else void openPage(new URL(location.href), 'none');
  });

  permanent.forEach(setUp);
  startTerminal(find('#terminal')!, desk);
  startSudoku(find('#sudoku')!);
  raise(permanent[0]);
  if (location.pathname !== '/') {
    // Arrived on a page directly, so show it in a window over the desktop.
    const win = find(location.pathname) ?? create(location.pathname, '');
    if (!permanent.includes(win)) fill(win, document.querySelector('.page main')!.cloneNode(true) as Element);
    shown = location.pathname;
    reveal(win, location.hash);
    const info = location.hash && find(location.pathname + location.hash);
    if (info) reveal(info);
  }

  const clock = document.getElementById('clock')!;
  const tick = () => {
    const now = new Date();
    clock.textContent = `${now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }).replace(',', '')} ${now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
  };
  tick();
  setInterval(tick, 10_000);
}
