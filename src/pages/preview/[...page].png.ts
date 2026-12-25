import type { APIContext } from 'astro';
import { drawPreview, getPreviews, previewPath, type Preview } from '../../preview';

export async function getStaticPaths() {
  return Object.entries(await getPreviews()).map(([page, preview]) => ({
    params: { page: previewPath(page).slice('/preview/'.length, -'.png'.length) },
    props: { preview },
  }));
}

export async function GET({ props }: APIContext<{ preview: Preview }>) {
  return new Response(new Uint8Array(await drawPreview(props.preview)), { headers: { 'Content-Type': 'image/png' } });
}
