import resume from './resume.md?raw';
import { getPosts, getProjects, isoDate } from '../content';
import { links } from '../links';
import type { Files } from '../scripts/shell';

/** The site's content as files, for the terminal. */
export async function GET() {
  const home = '/home/guest';
  const files: Files = {
    '/': { dir: true },
    '/home': { dir: true },
    [home]: { dir: true, url: '/' },
    [`${home}/about.txt`]: { text: 'Skyler Jokiel\nMy small slice of this wonderfully vast internet.\n', url: '/' },
    [`${home}/resume.md`]: { text: `# Skyler Jokiel\n${resume.replace(/^---[\s\S]*?\n---\n/, '')}`, url: '/resume' },
    [`${home}/blog`]: { dir: true, url: '/blog' },
    [`${home}/projects`]: { dir: true, url: '/projects' },
    [`${home}/links`]: { dir: true },
  };
  for (const { id, body, data } of await getPosts()) {
    files[`${home}/blog/${id}.md`] = { text: `# ${data.title}\n${isoDate(data.date)}\n\n${body?.trim()}\n`, url: `/blog/${id}` };
  }
  for (const { id, body, data } of await getProjects()) {
    files[`${home}/projects/${id}.md`] = {
      text: `# ${data.title}\nstatus: ${data.status}\nupdated: ${isoDate(data.updated)}\n\n${body?.trim()}\n${data.link ? `\n${data.link}\n` : ''}`,
      url: data.link ?? `/projects#${id}`,
    };
  }
  for (const [label, url] of links) files[`${home}/links/${label.toLowerCase()}`] = { text: `${url}\n`, url };
  return Response.json(files);
}
