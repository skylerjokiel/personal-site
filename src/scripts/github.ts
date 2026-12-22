const api = 'https://api.github.com';
const user = 'skylerjokiel';
/** Public repositories to leave out of the GitHub window. */
const hidden = ['claude-ditto-cowork-space'];

interface Repo {
  name: string;
  html_url: string;
  description: string | null;
  language: string | null;
  pushed_at: string;
  fork: boolean;
}

async function get(path: string, accept = 'application/vnd.github+json') {
  const response = await fetch(api + path, { headers: { accept }, signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(String(response.status));
  return response;
}

/** Fills the GitHub window with the latest repositories. */
export async function showRepos(win: HTMLElement) {
  const list = win.querySelector('ul')!;
  const status = win.querySelector<HTMLElement>('[role=status]')!;
  if (list.children.length || status.textContent === 'Loading...') return;
  status.hidden = false;
  status.textContent = 'Loading...';
  try {
    const repos: Repo[] = await (await get(`/users/${user}/repos?sort=pushed&per_page=30`)).json();
    list.replaceChildren(...repos.filter((repo) => !repo.fork && !hidden.includes(repo.name)).slice(0, 6).map(row));
    status.textContent = '';
    status.hidden = true;
  } catch {
    status.textContent = "Couldn't reach GitHub just now. The button below still works.";
  }
}

function row(repo: Repo) {
  const item = document.createElement('li');
  const link = document.createElement('a');
  link.href = repo.html_url;
  link.textContent = repo.name;
  const meta = document.createElement('span');
  meta.className = 'meta';
  meta.textContent = [repo.language, `updated ${repo.pushed_at.slice(0, 10)}`].filter(Boolean).join(' · ');
  item.append(link, meta);
  if (repo.description) {
    const text = document.createElement('p');
    text.textContent = repo.description;
    item.append(text);
  }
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
