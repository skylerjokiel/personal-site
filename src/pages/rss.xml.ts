import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getPosts } from '../content';

export async function GET(context: APIContext) {
  return rss({
    title: 'Skyler Jokiel',
    description: "Skyler Jokiel's blog",
    site: context.site!,
    trailingSlash: false,
    items: (await getPosts()).map((post) => ({
      title: post.data.title,
      pubDate: post.data.date,
      description: post.data.description,
      link: `/blog/${post.id}`,
    })),
  });
}
