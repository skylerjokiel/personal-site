import { getCollection } from 'astro:content';

/** Published posts, newest first. Drafts only show up in `npm run dev`. */
export async function getPosts() {
  const posts = await getCollection('blog', ({ data }) => import.meta.env.DEV || !data.draft);
  return posts.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}

/** Projects, most recently updated first. */
export async function getProjects() {
  const projects = await getCollection('projects');
  return projects.sort((a, b) => b.data.updated.getTime() - a.data.updated.getTime());
}

/** 2026-12-22 */
export const isoDate = (date: Date) => date.toISOString().slice(0, 10);
