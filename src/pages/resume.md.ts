import type { APIContext } from 'astro';
import { markdown, resumeMarkdown } from '../agents';

export const GET = ({ site }: APIContext) => markdown(resumeMarkdown(site!));
