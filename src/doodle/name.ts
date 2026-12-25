import { Picture } from './picture';

/** How long to wait for the AI, in milliseconds. */
const PATIENCE = 8000;

/** Asks the AI what a drawing shows, in a word or a few. Without an answer, it's a masterpiece. */
export async function nameDrawing(drawing: string): Promise<string> {
  const picture = Picture.from(drawing);
  if (picture.blank) return 'nothing';
  try {
    const canvas = document.createElement('canvas');
    picture.render(canvas, 2);
    const response = await fetch('/api/assistant', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ picture: canvas.toDataURL('image/png') }),
      signal: AbortSignal.timeout(PATIENCE),
    });
    if (response.ok) return (await response.json()).name || 'masterpiece';
  } catch {
    // Offline, or too slow.
  }
  return 'masterpiece';
}
