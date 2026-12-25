import type { APIContext } from 'astro';
import { guide, markdown } from '../agents';

/** The same guide at both of the addresses that agents try. */
export const getStaticPaths = () => ['llms.txt', 'agents.md'].map((name) => ({ params: { guide: name } }));

export const GET = async ({ site }: APIContext) => markdown(await guide(site!));
