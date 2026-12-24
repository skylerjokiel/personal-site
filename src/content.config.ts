import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const blog = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/blog' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    description: z.string().optional(),
    medium: z.string().optional(),
    /** Where the full piece lives, when it's on someone else's site. */
    source: z.object({ name: z.string(), link: z.url() }).optional(),
    /** A list of book recommendations, which the Books page links to. */
    books: z.boolean().default(false),
    draft: z.boolean().default(false),
  }),
});

const projects = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/projects' }),
  schema: z.object({
    title: z.string(),
    /** One line for the home page. */
    summary: z.string(),
    /** Its icon in Desktop mode, from `Art.astro`. */
    icon: z.enum(['about', 'bowl', 'chat', 'terminal', 'page']).default('page'),
    status: z.enum(['active', 'paused', 'old']),
    started: z.coerce.date(),
    updated: z.coerce.date(),
    /** Its official home. */
    link: z.string().optional(),
    /** A page about it here. Without one, a GitHub link shows its README in Desktop mode. */
    page: z.string().optional(),
  }),
});

export const collections = { blog, projects };
