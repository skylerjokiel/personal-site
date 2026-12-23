import { get, liveProfile, user, type Item } from '../profile';

let refreshed = false;

/** The GitHub window opens with the copy from the last publish. This swaps in what's new, and leaves the rest alone. */
export async function refreshProfile(win: HTMLElement) {
  if (refreshed) return;
  refreshed = true;
  void refreshCalendar(win.querySelector<HTMLElement>('.contributions')!);
  try {
    const { facts, pinned, latest } = await liveProfile();
    swap(win.querySelector('.facts')!, facts.map((fact) => Object.assign(document.createElement('li'), { textContent: fact })));
    swap(win.querySelector('.pinned')!, pinned.map(row));
    swap(win.querySelector('.rows')!, latest.map(row));
  } catch {
    refreshed = false; // Keep the copy, and try again the next time the window opens.
  }
}

/** Replaces only the entries that changed, so nothing flickers. */
function swap(list: Element, items: HTMLElement[]) {
  items.forEach((item, index) => {
    const old = list.children[index];
    if (!old) list.append(item);
    else if (old.textContent !== item.textContent) old.replaceWith(item);
  });
  while (list.children.length > items.length) list.lastElementChild!.remove();
}

/** Swaps the calendar from the last publish for today's. It stays as it was if that fails, or in the local view, which can't run the function. */
async function refreshCalendar(card: HTMLElement) {
  try {
    const response = await fetch('/api/contributions', { signal: AbortSignal.timeout(12000) });
    // The local view answers with the function's source code, as JavaScript.
    if (!response.ok || !response.headers.get('content-type')?.startsWith('text/plain')) return;
    const html = await response.text();
    const next = document.createElement('div');
    next.innerHTML = html;
    if (next.textContent !== card.textContent || next.querySelectorAll('rect').length !== card.querySelectorAll('rect').length) card.innerHTML = html;
    card.hidden = false;
  } catch {
    // Keep the published one.
  }
}

/** The same markup as in `GitHub.astro`. */
function row({ name, url, description, meta }: Item) {
  const item = document.createElement('li');
  item.append(Object.assign(document.createElement('a'), { href: url, textContent: name }));
  if (description) item.append(Object.assign(document.createElement('p'), { textContent: description }));
  item.append(Object.assign(document.createElement('span'), { className: 'meta', textContent: meta }));
  return item;
}

/** The name of one of my repositories, if that is where the link goes. */
export const repoName = (url: URL) =>
  url.hostname === 'github.com' ? url.pathname.match(new RegExp(`^/${user}/([^/]+)/?$`))?.[1] : undefined;

/** A repository's README, reduced to plain formatted text: no images, scripts or styling. */
export async function readme(name: string) {
  const text = document.createElement('div');
  try {
    const html = await (await get(`/repos/${user}/${name}/readme`, 'application/vnd.github.html+json')).text();
    const { body } = new DOMParser().parseFromString(html, 'text/html');
    body.querySelectorAll('img, picture, video, svg, script, style, iframe, form, input, button, object, embed, link, meta').forEach((node) => node.remove());
    for (const node of body.querySelectorAll('*')) {
      const href = node.getAttribute('href');
      for (const { name } of [...node.attributes]) node.removeAttribute(name);
      if (node.localName !== 'a') continue;
      if (!href || href.startsWith('#') || !node.textContent!.trim()) node.replaceWith(...node.childNodes);
      else (node as HTMLAnchorElement).href = new URL(href, `https://github.com/${user}/${name}/blob/HEAD/`).href;
    }
    body.querySelectorAll('p, td, th, tr, table').forEach((node) => node.textContent!.trim() || node.remove());
    text.append(...body.childNodes);
  } catch {
    text.textContent = 'No README to show here. The button below opens the repository.';
  }
  return text;
}
