const api = 'https://api.github.com';
const user = 'skylerjokiel';
/** Public repositories to leave out of the GitHub window. */
const hidden = ['claude-ditto-cowork-space'];
/** The repositories pinned on my profile, in order. GitHub's public API doesn't list these, so update them by hand. */
const pinned = ['demoapp-chat', 'ditto-dql-cli', 'learning-harness', 'hapi-with-api-subdomain', 'jspaint', 'react-motion'];

interface Person {
  company: string | null;
  location: string | null;
  followers: number;
  following: number;
}

interface Repo {
  name: string;
  html_url: string;
  description: string | null;
  language: string | null;
  stargazers_count: number;
  pushed_at: string;
  fork: boolean;
}

async function get(path: string, accept = 'application/vnd.github+json') {
  const response = await fetch(api + path, { headers: { accept }, signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(String(response.status));
  return response;
}

/** Fills the GitHub window with my details, pinned repositories and latest repositories. */
export async function showProfile(win: HTMLElement) {
  const status = win.querySelector<HTMLElement>('[role=status]')!;
  const facts = win.querySelector('.facts')!;
  if (facts.children.length || status.textContent === 'Loading...') return;
  status.hidden = false;
  status.textContent = 'Loading...';
  void refreshCalendar(win.querySelector<HTMLElement>('.contributions')!);
  try {
    const [person, all]: [Person, Repo[]] = await Promise.all([
      get(`/users/${user}`).then((response) => response.json()),
      get(`/users/${user}/repos?sort=pushed&per_page=100`).then((response) => response.json()),
    ]);
    const repos = all.filter((repo) => !hidden.includes(repo.name));
    fill(win.querySelector('.pinned')!, pinned.flatMap((name) => repos.find((repo) => repo.name === name) ?? []).map((repo) => row(repo)));
    fill(win.querySelector('.rows')!, repos.filter((repo) => !repo.fork).slice(0, 6).map((repo) => row(repo, true)));
    facts.replaceChildren(
      ...[person.company, person.location, `${person.followers} followers · ${person.following} following`]
        .filter((fact) => fact?.trim())
        .map((fact) => Object.assign(document.createElement('li'), { textContent: fact!.trim() })),
    );
    status.textContent = '';
    status.hidden = true;
  } catch {
    status.textContent = "Couldn't reach GitHub just now. The Open GitHub button still works.";
  }
}

/** Swaps the calendar from the last publish for today's. It stays as it was if that fails, or in the local view, which can't run the function. */
async function refreshCalendar(card: HTMLElement) {
  try {
    const response = await fetch('/api/contributions', { signal: AbortSignal.timeout(12000) });
    // The local view answers with the function's source code, as JavaScript.
    if (!response.ok || !response.headers.get('content-type')?.startsWith('text/plain')) return;
    card.innerHTML = await response.text();
    card.hidden = false;
  } catch {
    // Keep the published one.
  }
}

/** Fills a list and shows its card, unless there is nothing to list. */
function fill(list: Element, items: HTMLElement[]) {
  list.replaceChildren(...items);
  list.closest<HTMLElement>('.card')!.hidden = !items.length;
}

function row(repo: Repo, dated = false) {
  const item = document.createElement('li');
  const link = document.createElement('a');
  link.href = repo.html_url;
  link.textContent = repo.name;
  item.append(link);
  if (repo.description) {
    const text = document.createElement('p');
    text.textContent = repo.description;
    item.append(text);
  }
  const meta = document.createElement('span');
  meta.className = 'meta';
  const stars = repo.stargazers_count;
  meta.textContent = [repo.language, stars && `${stars} star${stars === 1 ? '' : 's'}`, repo.fork && 'fork', dated && `updated ${repo.pushed_at.slice(0, 10)}`]
    .filter(Boolean)
    .join(' · ');
  item.append(meta);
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
