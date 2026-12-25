import type { APIContext, InferGetStaticPropsType } from 'astro';
import { markdown, postMarkdown } from '../../agents';
import { getPosts } from '../../content';

export async function getStaticPaths() {
  return (await getPosts()).map((post) => ({ params: { id: post.id }, props: { post } }));
}

export const GET = ({ props, site }: APIContext<InferGetStaticPropsType<typeof getStaticPaths>>) => markdown(postMarkdown(props.post, site!));
