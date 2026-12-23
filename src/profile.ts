import saved from './profile.json';

/** What the GitHub window shows besides the calendar. The build and the browser both read it from here. */
export interface Item {
  name: string;
  url: string;
  description: string;
  meta: string;
}
export interface Profile {
  facts: string[];
  pinned: Item[];
  latest: Item[];
}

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

export const api = 'https://api.github.com';
export const user = 'skylerjokiel';
/** Public repositories to leave out of the GitHub window. */
const hidden = ['claude-ditto-cowork-space'];
/** The repositories pinned on my profile, in order. GitHub's public API doesn't list these, so update them by hand. */
const pinned = ['demoapp-chat', 'ditto-dql-cli', 'learning-harness', 'hapi-with-api-subdomain', 'jspaint', 'react-motion'];

export async function get(path: string, accept = 'application/vnd.github+json') {
  const response = await fetch(api + path, { headers: { accept }, signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(String(response.status));
  return response;
}

/** The profile as it is on GitHub right now. */
export async function liveProfile(): Promise<Profile> {
  const [person, all]: [Person, Repo[]] = await Promise.all([
    get(`/users/${user}`).then((response) => response.json()),
    get(`/users/${user}/repos?sort=pushed&per_page=100`).then((response) => response.json()),
  ]);
  const repos = all.filter((repo) => !hidden.includes(repo.name));
  return {
    facts: [person.company, person.location, `${person.followers} followers · ${person.following} following`].flatMap((fact) => fact?.trim() || []),
    pinned: pinned.flatMap((name) => repos.find((repo) => repo.name === name) ?? []).map((repo) => item(repo)),
    latest: repos.filter((repo) => !repo.fork).slice(0, 6).map((repo) => item(repo, true)),
  };
}

function item(repo: Repo, dated = false): Item {
  const stars = repo.stargazers_count;
  const meta = [repo.language, stars && `${stars} star${stars === 1 ? '' : 's'}`, repo.fork && 'fork', dated && `updated ${repo.pushed_at.slice(0, 10)}`];
  return { name: repo.name, url: repo.html_url, description: repo.description ?? '', meta: meta.filter(Boolean).join(' · ') };
}

/** The copy built into the site: today's if GitHub answers during the build, otherwise the one saved in `profile.json`. */
let built: Promise<Profile> | undefined;
export const builtProfile = () => (built ??= liveProfile().catch(() => saved));
