/** The Matrix theme's falling code. It's drawn in big square pixels like the rest of the desktop, so it needs no Japanese font. */

/** Page pixels to one pixel of code. */
const SCALE = 2;
/** The space one character takes, and the character itself, in those pixels. */
const WIDTH = 8;
const HEIGHT = 9;
const SIZE = 7;
/** Milliseconds between steps. */
const STEP = 70;
/** From the brightest character at the bottom of a stream to its fading end. */
const SHADES = ['#d8ffe0', '#3df06a', '#22b84a', '#178a37', '#0f6427', '#0a4219', '#06280f'];

/** Katakana and digits. They're drawn the right way around here, and mirrored on the screen as in the film. */
const CHARACTERS = `
#######/......#/...#.#./...##../...#.../..#..../.#.....
.....#./....#../..##.../##.#.../...#.../...#.../...#...
...#.../#######/#.....#/......#/.....#./....#../..##...
......./.#####./...#.../...#.../...#.../#######/.......
....#../#######/....#../...##../..#.#../##..#../...##..
..#..../#######/..#...#/..#...#/..#...#/.#....#/#...##.
.#...../.######/#...#../....#../....#../...#.../.##....
......./######./.....#./.....#./.....#./######./.......
.#...#./#######/.#...#./.#...#./.....#./....#../..##...
##...../......#/##....#/......#/.....#./....#../####...
..#..../..#.###/####..#/..#..#./..#..../..#..../...####
..#..../..#####/.#....#/#.##..#/....##./....#../.###...
#..#..#/#..#..#/.#....#/.....#./.....#./....#../.###...
...#.../...#.../#######/...#.../...#.../..#..../##.....
......./.#####./......./......./......./#######/.......
......./..#.#../..#..#./.#...#./.#....#/#.....#/.......
#....../#...##./####.../#....../#....../#....../.######
...#.../#######/...#.../.#.#.#./#..#..#/#..#..#/..##...
#######/......#/.....#./.#..#../..##.../...#.../....#..
.####../.....##/.###.../....##./####.../....##./......#
...#.../...#.../..#..../..#..../.#...#./.#....#/#####.#
.#####./..#..../#######/..#..../..#..../..#..../...###.
.#####./......./#######/......#/.....#./....#../.###...
.#...#./.#...#./.#...#./.#...#./.....#./....#../..##...
.#...../.#...../.#...../.#....#/.#...#./.#.##../.##....
#######/#.....#/#.....#/......#/.....#./....#../.###...
..###../.#...#./.#..##./.#.#.#./.##..#./.#...#./..###..
...#.../..##.../...#.../...#.../...#.../...#.../..###..
..###../.#...#./.....#./....#../...#.../..#..../.#####.
.#####./....#../...#.../....#../.....#./.#...#./..###..
....#../...##../..#.#../.#..#../.#####./....#../....#..
.#####./.#...../.####../.....#./.....#./.#...#./..###..
.#####./.....#./....#../...#.../..#..../..#..../..#....
..###../.#...#./.#...#./..###../.#...#./.#...#./..###..
`.trim().split('\n').map((character) => character.split('/'));

interface Stream {
  /** The row its brightest character is on. */
  head: number;
  /** Rows per step. */
  speed: number;
  length: number;
}

const random = (from: number, to: number) => from + Math.random() * (to - from);
const anyCharacter = () => Math.floor(Math.random() * CHARACTERS.length);

/** Every character in every shade, one row per shade. */
function drawCharacters() {
  const sheet = Object.assign(document.createElement('canvas'), { width: CHARACTERS.length * SIZE, height: SHADES.length * SIZE });
  const context = sheet.getContext('2d')!;
  SHADES.forEach((shade, row) => {
    context.fillStyle = shade;
    CHARACTERS.forEach((lines, index) =>
      lines.forEach((line, y) => [...line].forEach((ink, x) => ink === '#' && context.fillRect(index * SIZE + SIZE - 1 - x, row * SIZE + y, 1, 1))),
    );
  });
  return sheet;
}

/** Lets the code fall until it's stopped. With reduced motion, it's a still picture. */
function rain(still: boolean) {
  const canvas = Object.assign(document.createElement('canvas'), { className: 'code-rain' });
  canvas.setAttribute('aria-hidden', 'true');
  const context = canvas.getContext('2d')!;
  const sheet = drawCharacters();
  let rows = 0;
  let streams: Stream[] = [];
  let characters: number[][] = [];
  let request = 0;
  let last = 0;

  const stream = (head: number): Stream => ({ head, speed: random(0.25, 0.9), length: Math.round(random(8, Math.max(12, rows * 0.7))) });

  function step() {
    streams.forEach((it, column) => {
      const before = Math.floor(it.head);
      it.head += it.speed;
      for (let row = before + 1; row <= it.head; row++) if (row >= 0 && row < rows) characters[column][row] = anyCharacter();
      // Now and then, one that's already there changes.
      if (Math.random() < 0.3) characters[column][Math.floor(Math.random() * rows)] = anyCharacter();
      if (it.head - it.length > rows) streams[column] = stream(random(-12, 0));
    });
  }

  function draw() {
    context.clearRect(0, 0, canvas.width, canvas.height);
    streams.forEach(({ head, length }, column) => {
      const bottom = Math.floor(head);
      for (let row = Math.max(0, bottom - length + 1); row <= Math.min(bottom, rows - 1); row++) {
        const back = bottom - row;
        const shade = back && 1 + Math.floor((back / length) * (SHADES.length - 1));
        context.drawImage(sheet, characters[column][row] * SIZE, shade * SIZE, SIZE, SIZE, column * WIDTH, row * HEIGHT, SIZE, SIZE);
      }
    });
  }

  /** Fits the screen, keeping the streams that are already falling. */
  function fit() {
    canvas.width = Math.ceil(innerWidth / SCALE);
    canvas.height = Math.ceil(innerHeight / SCALE);
    rows = Math.ceil(canvas.height / HEIGHT);
    const columns = Math.ceil(canvas.width / WIDTH);
    streams = Array.from({ length: columns }, (_, column) => streams[column] ?? stream(random(-rows, 0)));
    characters = streams.map((_, column) => Array.from({ length: rows }, (_, row) => characters[column]?.[row] ?? anyCharacter()));
    if (still) for (let count = 0; count < 150; count++) step();
    draw();
  }

  function frame(now: number) {
    request = requestAnimationFrame(frame);
    if (now - last < STEP) return;
    last = now;
    step();
    draw();
  }

  fit();
  addEventListener('resize', fit);
  document.body.append(canvas);
  if (!still) request = requestAnimationFrame(frame);
  return () => {
    cancelAnimationFrame(request);
    removeEventListener('resize', fit);
    canvas.remove();
  };
}

/** Starts and stops the code along with the theme, however that changes. */
export function startMatrix() {
  const root = document.documentElement;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let stop: (() => void) | undefined;
  const update = () => {
    const on = root.dataset.theme === 'matrix' && root.dataset.mode === 'windows';
    if (on) stop ??= rain(calm.matches);
    else {
      stop?.();
      stop = undefined;
    }
  };
  new MutationObserver(update).observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-mode'] });
  calm.addEventListener('change', () => {
    stop?.();
    stop = undefined;
    update();
  });
  update();
}
