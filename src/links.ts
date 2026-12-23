export const links = [
  ['GitHub', 'https://github.com/skylerjokiel'],
  ['LinkedIn', 'https://www.linkedin.com/in/skylerjokiel/'],
  ['Goodreads', 'https://www.goodreads.com/user/show/62972222-skyler-jokiel'],
  ['RSS', '/rss.xml'],
];

/** What a button to a project's official home says. */
export function linkLabel(link: string) {
  const host = new URL(link).hostname.replace(/^www\./, '');
  return host === 'github.com' ? 'Open on GitHub' : `Open ${host}`;
}
