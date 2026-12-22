interface Repo {
  name: string;
  html_url: string;
  description: string | null;
  language: string | null;
  pushed_at: string;
  fork: boolean;
}

/** Fills the GitHub window with the latest public repositories the first time it opens. */
const win = document.getElementById('github');
const list = win?.querySelector('ul');
const status = win?.querySelector<HTMLElement>('[role=status]');
let started = false;

async function load() {
  if (started || !list || !status) return;
  started = true;
  status.hidden = false;
  status.textContent = 'Loading repositories...';
  try {
    const response = await fetch('https://api.github.com/users/skylerjokiel/repos?sort=pushed&per_page=30', {
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error(String(response.status));
    const repos = ((await response.json()) as Repo[]).filter((repo) => !repo.fork).slice(0, 6);
    list.replaceChildren(...repos.map(row));
    status.hidden = true;
  } catch {
    started = false; // Reopening the window tries again.
    status.textContent = "Couldn't reach GitHub just now. The link below still works.";
  }
}

function row(repo: Repo) {
  const item = document.createElement('li');
  const link = document.createElement('a');
  link.href = repo.html_url;
  link.target = '_blank';
  link.rel = 'noopener';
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

document.querySelector('[data-opens=github]')?.addEventListener('click', load);
