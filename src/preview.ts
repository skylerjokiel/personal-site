/** The pictures that show up when a link to the site is pasted into a chat or a post: the page's title in a window. */
import { resolve } from 'node:path';
import sharp from 'sharp';
import { getEntry } from 'astro:content';
import { getPosts, isoDate } from './content';

export interface Preview {
  /** The window's title bar. */
  bar: string;
  title: string;
  text: string;
}

export const width = 1200;
export const height = 630;

/** Each page's picture, by the page's address. A page that isn't here uses the home page's. */
export async function getPreviews(): Promise<Record<string, Preview>> {
  const { data: kitchen } = (await getEntry('projects', 'simple-kitchen'))!;
  return {
    '/': { bar: 'skylerjokiel.com', title: 'Skyler Jokiel', text: 'My small slice of this wonderfully vast internet.' },
    '/about': { bar: 'About', title: "Hi, I'm Skyler.", text: 'Here are a few things I love.' },
    '/blog': { bar: 'Writing', title: 'Blog', text: 'Things I wrote. I really need to write more.' },
    '/projects': { bar: 'Projects', title: 'Projects', text: "What I'm building, and a few older things." },
    '/projects/simple-kitchen': { bar: 'Projects', title: kitchen.title, text: kitchen.summary },
    '/books': { bar: 'Books', title: 'Books', text: "What I'm reading and what I've read." },
    '/books/read': { bar: 'Books', title: "Books I've read", text: 'Every shelf, by topic.' },
    '/resume': { bar: 'Resume', title: 'Resume', text: 'Director of Product at Ditto' },
    ...Object.fromEntries(
      (await getPosts()).map(({ id, data }) => [`/blog/${id}`, { bar: 'Writing', title: data.title, text: isoDate(data.date) }]),
    ),
  };
}

/** Where a page's picture is. The home page's is `/preview/home.png`. */
export const previewPath = (page: string) => `/preview${page === '/' ? '/home' : page}.png`;

const escape = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;');

/** Draws text in Chicago, wrapped to `room` pixels, in the biggest of the sizes that fits in `tall` pixels. */
async function write(text: string, sizes: number[], room: number, tall: number) {
  for (const size of sizes) {
    const { data, info } = await sharp({
      text: { text: escape(text), font: `ChicagoFLF ${size}`, fontfile: resolve('src/fonts/ChicagoFLF.ttf'), width: room, dpi: 72, rgba: true, wrap: 'word' },
    }).png().toBuffer({ resolveWithObject: true });
    if ((info.height <= tall && info.width <= room) || size === sizes.at(-1)) return { input: data, width: info.width, height: info.height };
  }
  throw new Error('No sizes to try');
}

export async function drawPreview({ bar, title, text }: Preview) {
  // The window, and the photo inside it.
  const box = { x: 72, y: 68, w: 1048, h: 484, bar: 68 };
  const photo = { size: 256, x: 800, y: 214 };
  const left = 128;
  const room = photo.x - left - 48;

  const label = await write(bar, [36], 700, 60);
  const heading = await write(title, [84, 72, 60, 52, 44, 38], room, 270);
  const small = await write(text, [32], room, 90);
  const gap = 30;
  const top = Math.round(box.y + box.bar + (box.h - box.bar - heading.height - gap - small.height) / 2);
  const middle = box.x + box.w / 2;

  const stripes = [0, 1, 2, 3, 4, 5].map((line) => `<path d="M${box.x + 14} ${box.y + 16 + line * 8}h${box.w - 28}"/>`).join('');
  const background = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" shape-rendering="crispEdges">
    <defs><pattern id="gray" width="8" height="8" patternUnits="userSpaceOnUse"><path fill="#c4c4c4" d="M0 0h8v8H0z"/><path fill="#b3b3b3" d="M4 0h4v4H4zM0 4h4v4H0z"/></pattern></defs>
    <path fill="url(#gray)" d="M0 0h${width}v${height}H0z"/>
    <path d="M${box.x + 10} ${box.y + 10}h${box.w}v${box.h}h-${box.w}z"/>
    <path fill="#fff" stroke="#000" stroke-width="6" d="M${box.x} ${box.y}h${box.w}v${box.h}h-${box.w}z"/>
    <path stroke="#000" stroke-width="6" d="M${box.x} ${box.y + box.bar}h${box.w}"/>
    <g stroke="#000" stroke-width="3">${stripes}</g>
    <path fill="#fff" d="M${box.x + 32} ${box.y + 10}h52v52h-52zM${middle - label.width / 2 - 20} ${box.y + 10}h${label.width + 40}v52h-${label.width + 40}z"/>
    <path fill="#fff" stroke="#000" stroke-width="4" d="M${box.x + 40} ${box.y + 18}h36v36h-36z"/>
    <path fill="#fff" stroke="#000" stroke-width="6" d="M${photo.x - 3} ${photo.y - 3}h${photo.size + 6}v${photo.size + 6}h-${photo.size + 6}z"/>
  </svg>`;
  const face = await sharp(resolve('src/images/profile.png')).resize(photo.size, photo.size, { kernel: 'nearest' }).png().toBuffer();

  return sharp(Buffer.from(background))
    .composite([
      { input: label.input, left: Math.round(middle - label.width / 2), top: Math.round(box.y + 36 - label.height / 2) },
      { input: heading.input, left, top },
      { input: small.input, left, top: top + heading.height + gap },
      { input: face, left: photo.x, top: photo.y },
    ])
    .png({ palette: true })
    .toBuffer();
}
