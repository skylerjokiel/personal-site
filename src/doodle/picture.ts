import { FILLS, HEIGHT, WIDTH } from './vocabulary.js';

type Point = [x: number, y: number];

const [WHITE, BLACK] = [0, 1];
/** The most shapes and points in one drawing, so that a bad reply can't hang the page. */
const MOST_SHAPES = 80;
const MOST_POINTS = 60;

/** Whether a dot of each fill is black. These repeat across the whole paper, so shapes line up. */
const INK: ((x: number, y: number) => boolean)[] = [
  () => false,
  () => true,
  (x, y) => !(x % 2 === 0 && y % 2 === 0),
  (x, y) => (x + y) % 2 === 0,
  (x, y) => y % 2 === 0 && (x + y) % 4 === 0,
  (x, y) => (x + y) % 4 === 0,
  (x, y) => y % 4 === 0 || (x + (y % 8 < 4 ? 0 : 4)) % 8 === 0,
  (x, y) => (x % 6 < 2 && y % 6 < 2) || ((x + 3) % 6 < 2 && (y + 3) % 6 < 2),
];

/** Every dot holds which fill it was painted with, so the bucket can tell a pattern from what's around it. */
export class Picture {
  dots = new Uint8Array(WIDTH * HEIGHT);

  get blank() {
    return this.dots.every((dot) => dot === WHITE);
  }

  set(x: number, y: number, fill: number) {
    if (x >= 0 && y >= 0 && x < WIDTH && y < HEIGHT) this.dots[y * WIDTH + x] = fill;
  }

  /** A round dab. Size 1 is a single dot. */
  dab(x: number, y: number, size: number, fill: number) {
    const radius = size / 2;
    const start = -Math.floor((size - 1) / 2);
    for (let dy = start; dy < start + size; dy++)
      for (let dx = start; dx < start + size; dx++) {
        const [cx, cy] = [dx - start + 0.5 - radius, dy - start + 0.5 - radius];
        if (size < 3 || cx * cx + cy * cy <= radius * radius) this.set(x + dx, y + dy, fill);
      }
  }

  line([x, y]: Point, [toX, toY]: Point, size = 1, fill = BLACK) {
    const steps = Math.max(Math.abs(toX - x), Math.abs(toY - y), 1);
    for (let step = 0; step <= steps; step++) this.dab(Math.round(x + ((toX - x) * step) / steps), Math.round(y + ((toY - y) * step) / steps), size, fill);
  }

  path(points: Point[], size = 1, fill = BLACK) {
    points.forEach((point, index) => this.line(points[Math.max(0, index - 1)], point, size, fill));
  }

  /** Fills the inside of a closed shape, row by row. */
  inside(points: Point[], fill: number) {
    for (let y = 0; y < HEIGHT; y++) {
      const crossings: number[] = [];
      points.forEach(([x1, y1], index) => {
        const [x2, y2] = points[(index + 1) % points.length];
        if (y1 <= y !== y2 <= y) crossings.push(x1 + ((y - y1) / (y2 - y1)) * (x2 - x1));
      });
      crossings.sort((a, b) => a - b);
      for (let i = 0; i + 1 < crossings.length; i += 2)
        for (let x = Math.max(0, Math.ceil(crossings[i])); x <= Math.min(WIDTH - 1, crossings[i + 1]); x++) this.set(x, y, fill);
    }
  }

  /** Pours a fill into everything touching this dot that looks the same. */
  pour(x: number, y: number, fill: number) {
    const from = this.dots[y * WIDTH + x];
    if (from === fill) return;
    const queue = [y * WIDTH + x];
    while (queue.length) {
      const at = queue.pop()!;
      if (this.dots[at] !== from) continue;
      this.dots[at] = fill;
      const column = at % WIDTH;
      if (column > 0) queue.push(at - 1);
      if (column < WIDTH - 1) queue.push(at + 1);
      if (at >= WIDTH) queue.push(at - WIDTH);
      if (at < WIDTH * (HEIGHT - 1)) queue.push(at + WIDTH);
    }
  }

  /** The picture in black and white, `zoom` times as large. */
  render(canvas: HTMLCanvasElement, zoom = 1) {
    canvas.width = WIDTH * zoom;
    canvas.height = HEIGHT * zoom;
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = '#000';
    this.dots.forEach((dot, at) => {
      const [x, y] = [at % WIDTH, Math.floor(at / WIDTH)];
      if (INK[dot](x, y)) context.fillRect(x * zoom, y * zoom, zoom, zoom);
    });
  }

  /** Short enough to save: each run of the same fill as a letter and its length. */
  toString() {
    return String.fromCharCode(...[...this.dots].map((dot) => 97 + dot)).replace(/(.)\1*/g, (run) => run[0] + (run.length > 1 ? run.length : ''));
  }

  static from(text: unknown) {
    const picture = new Picture();
    if (typeof text !== 'string') return picture;
    let at = 0;
    for (const [, letter, length] of text.matchAll(/([a-z])(\d*)/g)) {
      const fill = letter.charCodeAt(0) - 97;
      const end = Math.min(picture.dots.length, at + Number(length || 1));
      if (fill < FILLS.length) picture.dots.fill(fill, at, end);
      at = end;
    }
    return picture;
  }
}

export function ovalPoints(x: number, y: number, across: number, down: number): Point[] {
  const count = Math.max(12, Math.ceil((across + down) * 1.5));
  return Array.from({ length: count }, (_, index) => {
    const angle = (index / count) * Math.PI * 2;
    return [x + across * Math.cos(angle), y + down * Math.sin(angle)];
  });
}

/** Extra points that turn a few corners into a smooth curve through all of them. */
function smooth(points: Point[], closed: boolean): Point[] {
  const count = points.length;
  const at = (index: number) => points[closed ? (index + count) % count : Math.min(count - 1, Math.max(0, index))];
  const result: Point[] = [];
  for (let i = 0; i < (closed ? count : count - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let step = 0; step < 10; step++) {
      const t = step / 10;
      const blend = (axis: 0 | 1) =>
        0.5 * (2 * b[axis] + (c[axis] - a[axis]) * t + (2 * a[axis] - 5 * b[axis] + 4 * c[axis] - d[axis]) * t * t + (3 * b[axis] - a[axis] - 3 * c[axis] + d[axis]) * t * t * t);
      result.push([blend(0), blend(1)]);
    }
  }
  return closed ? result : [...result, points[count - 1]];
}

/**
 * Reads a drawing: one shape per line, or separated by semicolons, as in `head: oval 80 60 30 20 gray`.
 * The name in front only helps the AI keep track of the parts.
 * Anything that isn't a known shape with enough numbers is skipped.
 */
export function readShapes(script: string): ((picture: Picture) => void)[] {
  const shapes: ((picture: Picture) => void)[] = [];
  for (const line of script.toLowerCase().split(/[;\n]/)) {
    const row = line.replace(/^.*:/, '');
    const [, kind] = row.match(/^\s*(oval|circle|box|rect|poly|line|curve|blob)\b/) ?? [];
    if (!kind || shapes.length >= MOST_SHAPES) continue;
    const numbers = (row.match(/-?\d+(\.\d+)?/g) ?? []).slice(0, MOST_POINTS * 2).map((number) => Math.min(400, Math.max(-400, Number(number))));
    const words: string[] = row.match(/[a-z]+/g)!;
    const size = words.includes('thick') ? 3 : 1;
    const fill = FILLS.findIndex((name) => words.includes(name));
    const points = numbers.flatMap((x, index): Point[] => (index % 2 || index + 1 >= numbers.length ? [] : [[x, numbers[index + 1]]]));

    if (kind === 'line' || kind === 'curve') {
      if (points.length < 2) continue;
      const path = kind === 'curve' ? smooth(points, false) : points;
      shapes.push((picture) => picture.path(path, size, fill < 0 ? BLACK : fill));
      continue;
    }
    let edge = points;
    const [x, y, across, down = across] = numbers;
    if (kind === 'oval' || kind === 'circle') {
      if (numbers.length < 3) continue;
      edge = ovalPoints(x, y, Math.abs(across), Math.abs(down));
    } else if (kind === 'box' || kind === 'rect') {
      if (numbers.length < 3) continue;
      const [right, bottom] = [x + across - 1, y + down - 1];
      edge = [[x, y], [right, y], [right, bottom], [x, bottom]];
    } else if (points.length < 3) continue;
    else if (kind === 'blob') edge = smooth(points, true);
    shapes.push((picture) => {
      if (fill >= 0) picture.inside(edge, fill);
      picture.path([...edge, edge[0]], size);
    });
  }
  return shapes;
}
