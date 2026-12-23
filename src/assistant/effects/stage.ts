/** A see-through layer over the desktop, drawn in big square pixels, with a clock that everything in a show goes by. */

/** Page pixels to one pixel on the stage. */
const SCALE = 3;
const TICK = 1 / 60;

const COLORS = {
  black: '#000',
  white: '#fff',
  gray: '#a8a8a8',
  red: '#e0301e',
  orange: '#f58a1f',
  yellow: '#ffd632',
  green: '#2fa84f',
  blue: '#2a62d8',
  purple: '#8a48c8',
  pink: '#ff8fc0',
  brown: '#8a5a33',
};
export type Color = keyof typeof COLORS;
export const BRIGHT: Color[] = ['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink'];
/** These stay white when there's no color. Everything else turns black. */
const LIGHT: Color[] = ['white', 'yellow', 'pink', 'orange'];

export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const random = (from: number, to: number) => from + Math.random() * (to - from);
export const pick = <T>(items: readonly T[]) => items[Math.floor(Math.random() * items.length)];
/** How far along something is that starts at `from` and ends at `to`, between 0 and 1. */
export const share = (time: number, from: number, to: number) => Math.min(1, Math.max(0, (time - from) / (to - from)));

/** How something on the page is moved. The angle is in degrees. */
export interface Placement {
  x?: number;
  y?: number;
  turn?: number;
  size?: number;
}

/** Draws one moment. The show is over once it returns false. */
type Draw = (time: number) => boolean;
type Stage = ReturnType<typeof build>;
export type Show = (stage: Stage) => Draw;

function build(desk: HTMLElement) {
  const canvas = document.createElement('canvas');
  canvas.className = 'show';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.width = Math.ceil(desk.clientWidth / SCALE);
  canvas.height = Math.ceil(desk.clientHeight / SCALE);
  const context = canvas.getContext('2d')!;
  context.imageSmoothingEnabled = false;
  /** Only the Windows themes have color. The rest of the site is black and white. */
  const colorful = Boolean(document.documentElement.dataset.theme?.startsWith('windows'));
  const color = (name: Color) => (colorful || name === 'gray' ? COLORS[name] : LIGHT.includes(name) ? COLORS.white : COLORS.black);
  const animations: Animation[] = [];
  const endings: (() => void)[] = [];

  const box = (x: number, y: number, width: number, height: number, name: Color) => {
    context.fillStyle = color(name);
    context.fillRect(Math.round(x), Math.round(y), Math.round(width), Math.round(height));
  };

  return {
    canvas,
    context,
    colorful,
    animations,
    endings,
    width: canvas.width,
    height: canvas.height,
    box,
    /** A dot that shows on black and on white. */
    spark(x: number, y: number, name: Color, size = 2) {
      box(x + 1, y + 1, size, size, 'black');
      box(x, y, size, size, colorful ? name : 'white');
    },
    disc(x: number, y: number, radius: number, name: Color) {
      context.fillStyle = color(name);
      for (let row = -Math.floor(radius); row <= radius; row++) {
        const half = Math.round(Math.sqrt(radius * radius - row * row));
        context.fillRect(Math.round(x) - half, Math.round(y) + row, half * 2 + 1, 1);
      }
    },
    /** Fills an area with dots, as a one-bit gray. A larger `gap` is lighter. */
    dots(name: Color, gap: number) {
      const tile = Object.assign(document.createElement('canvas'), { width: gap, height: gap });
      const paint = tile.getContext('2d')!;
      paint.fillStyle = color(name);
      paint.fillRect(0, 0, 1, 1);
      paint.fillRect(gap / 2, gap / 2, 1, 1);
      return context.createPattern(tile, 'repeat')!;
    },
    /** Draws a picture around a point. `turn` is in eighths of a circle, since finer ones look smudged. */
    put(picture: HTMLCanvasElement, x: number, y: number, { turn = 0, flip = false, size = 1 } = {}) {
      context.save();
      context.translate(Math.round(x), Math.round(y));
      if (turn) context.rotate((Math.round(turn) * Math.PI) / 4);
      context.scale(flip ? -size : size, size);
      context.drawImage(picture, -Math.floor(picture.width / 2), -Math.floor(picture.height / 2));
      context.restore();
    },
    /** Makes a picture out of rows of letters: # is black, . is white, and `inks` names any others. A white edge keeps it visible on black. */
    picture(rows: string[], inks: Record<string, Color> = {}) {
      const width = Math.max(...rows.map((row) => row.length));
      const paper = Object.assign(document.createElement('canvas'), { width: width + 2, height: rows.length + 2 });
      const paint = paper.getContext('2d')!;
      const cells = rows.flatMap((row, y) => [...row].map((ink, x) => ({ ink, x, y })).filter(({ ink }) => ink !== ' '));
      paint.fillStyle = COLORS.white;
      for (const { x, y } of cells) paint.fillRect(x, y, 3, 3);
      for (const { ink, x, y } of cells) {
        paint.fillStyle = color(ink === '#' ? 'black' : ink === '.' ? 'white' : inks[ink]);
        paint.fillRect(x + 1, y + 1, 1, 1);
      }
      return paper;
    },
    /** Where something on the page is, in stage pixels. */
    boxOf(element: Element) {
      const area = desk.getBoundingClientRect();
      const { left, top, width, height } = element.getBoundingClientRect();
      return { x: (left - area.left) / SCALE, y: (top - area.top) / SCALE, width: width / SCALE, height: height / SCALE };
    },
    /** Moves something on the page along with the show, and puts it back afterwards. Distances are in stage pixels. */
    move(element: Element, seconds: number, place: (time: number) => Placement, from = 0) {
      if (still()) return;
      const steps = Math.ceil(seconds * 40);
      const frames = Array.from({ length: steps + 1 }, (_, index) => {
        const { x = 0, y = 0, turn = 0, size = 1 } = place((index / steps) * seconds);
        return { transform: `translate(${x * SCALE}px, ${y * SCALE}px) rotate(${turn}deg) scale(${size})` };
      });
      // This leaves `translate`, `rotate` and `scale` alone, which hold where a window was dragged and how Lefty turned it.
      const animation = element.animate(frames, { duration: seconds * 1000, delay: from * 1000, fill: 'both' });
      animation.pause();
      animations.push(animation);
    },
    /** Hides something without taking the cursor out of it. */
    hide(element: Element, seconds: number) {
      const animation = element.animate([{ clipPath: 'inset(100%)' }, { clipPath: 'inset(100%)' }], seconds * 1000);
      animation.pause();
      animations.push(animation);
    },
    /** Cleans up when the show is over or stopped. */
    after(ending: () => void) {
      endings.push(ending);
    },
  };
}

/** Plays a show and returns how to stop it. With reduced motion, it's one still picture from `poster` seconds in. */
export function play(desk: HTMLElement, show: Show, { poster = 2, trails = false, done = () => {} } = {}) {
  const stage = build(desk);
  const draw = show(stage);
  desk.append(stage.canvas);
  let time = 0;
  let last = 0;
  let owed = 0;
  let request = 0;
  let timer = 0;
  let over = false;

  const stop = () => {
    if (over) return;
    over = true;
    cancelAnimationFrame(request);
    clearTimeout(timer);
    for (const animation of stage.animations) animation.cancel();
    for (const ending of stage.endings) ending();
    stage.canvas.remove();
    done();
  };
  const advance = () => {
    time += TICK;
    if (!trails) stage.context.clearRect(0, 0, stage.width, stage.height);
    return draw(time);
  };

  if (still()) {
    while (time < poster && advance());
    timer = window.setTimeout(stop, 4000);
    return stop;
  }
  const frame = (now: number) => {
    // A tab in the background gets no frames, so carry on from where it was.
    owed = Math.min(0.1, owed + (last ? (now - last) / 1000 : TICK));
    last = now;
    for (; owed >= TICK; owed -= TICK) if (!advance()) return stop();
    for (const animation of stage.animations) animation.currentTime = time * 1000;
    request = requestAnimationFrame(frame);
  };
  for (const animation of stage.animations) animation.currentTime = 0;
  request = requestAnimationFrame(frame);
  return stop;
}
