import './doodle.css';
import { EXAMPLES } from './examples.js';
import { ovalPoints, Picture, readShapes } from './picture';
import { FILLS, HEIGHT, WIDTH } from './vocabulary.js';

/** What the window remembers while the tab is open. */
interface Saved {
  picture: string;
  script: string;
  touched: boolean;
}

export interface Doodle {
  /** Draws shapes one at a time. Returns how to undo it, or nothing if there was no shape to draw. */
  draw(script: string, add: boolean): Promise<(() => void) | undefined>;
  clear(): () => void;
  /** What's on the paper, for the AI to add to. */
  describe(): string;
}

const TOOLS: Record<string, [label: string, art: string]> = {
  pencil: ['Pencil', '<path d="M3 17l2-6L14 2l4 4-9 9zM5 11l4 4"/><path class="ink" d="M3 17l1-3 2 2z"/>'],
  brush: ['Brush', '<path d="M12 9l5-7 2 2-6 6zM11 8l3 3-2 2-3-3z"/><path class="ink" d="M9 10l3 3c-1 4-5 6-10 5 3-1 2-7 7-8z"/>'],
  spray: ['Spray', '<path d="M8 8h8v11H8zM10 5h4v3h-4z"/><path class="ink" d="M10 3h4v2h-4zM6 3h1v2H6zM3 1h2v2H3zM3 5h2v2H3zM0 3h2v1H0z"/>'],
  bucket: ['Fill', '<path d="M9 3l8 8-7 7-8-8zM6 6V2"/><path class="ink" d="M4 10h12l-6 7zM17 12l2 5h-3z"/>'],
  line: ['Line', '<path d="M3 17L17 3"/>'],
  box: ['Box', '<path d="M3 4h14v12H3z"/>'],
  oval: ['Oval', '<ellipse cx="10" cy="10" rx="8" ry="6"/>'],
  eraser: ['Eraser', '<path d="M7 5h11l-5 10H2z"/><path d="M4 11h11"/>'],
};
const KEPT = 40;
/**
 * Turns `use cat` into the shapes of that picture. Lines after it that name one of its parts replace that part,
 * lines that start with `behind` go to the back, and the rest go on top.
 */
export function expand(script: string) {
  const lines: string[] = [];
  const part = (line: string) => line.match(/^\s*([^:]+?)\s*:/)?.[1].toLowerCase();
  const replaced = new Set<string>();
  let used = false;
  let behind = 0;
  for (const line of script.split(/[;\n]/)) {
    const name = line.match(/^\s*use:?\s+(?:the |an? )?(\w+)/i)?.[1].toLowerCase();
    if (name) {
      if (!Object.hasOwn(EXAMPLES, name)) continue;
      lines.push(...EXAMPLES[name as keyof typeof EXAMPLES].split('\n'));
      used = true;
      continue;
    }
    const at = used && part(line) ? lines.findIndex((other) => part(other) === part(line)) : -1;
    if (/^\s*behind\b/i.test(line)) lines.splice(behind++, 0, line);
    else if (at >= 0 && !replaced.has(part(line)!)) {
      // The first one takes the place of every part with that name.
      const name = part(line)!;
      replaced.add(name);
      lines.splice(0, lines.length, ...lines.flatMap((other, index) => (index === at ? [line] : part(other) === name ? [] : [other])));
    } else if (at >= 0) lines.splice(lines.findLastIndex((other) => part(other) === part(line)) + 1, 0, line);
    else lines.push(line);
  }
  return lines.join('\n');
}
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A small drawing program, for people and for Lefty. */
export function startDoodle(win: HTMLElement, saved?: unknown) {
  const paper = win.querySelector<HTMLCanvasElement>('.paper')!;
  const before = saved as Saved | undefined;
  let picture = Picture.from(before?.picture);
  /** The shapes Lefty drew that are still there, in the AI's own words. */
  let script = typeof before?.script === 'string' ? before.script : '';
  /** Whether someone drew by hand since the paper was last empty. */
  let touched = Boolean(before?.touched);
  let tool = 'pencil';
  let fill = FILLS.indexOf('black');
  /** Goes up whenever the paper changes hands, which stops a drawing in progress. */
  let turn = 0;
  const history: Saved[] = [];

  const state = (): Saved => ({ picture: String(picture), script, touched });
  const show = () => picture.render(paper);

  function remember() {
    turn++;
    history.push(state());
    if (history.length > KEPT) history.shift();
  }

  function put(old: Saved) {
    turn++;
    picture = Picture.from(old.picture);
    ({ script, touched } = old);
    show();
  }

  function undo() {
    const old = history.pop();
    if (old) put(old);
  }

  function clear() {
    const old = state();
    if (!picture.blank) remember();
    put({ picture: '', script: '', touched: false });
    return () => put(old);
  }

  // Tools and patterns: each group acts as one set of choices.
  function choices(selector: string, names: string[], chosen: string, make: (button: HTMLButtonElement, name: string) => void, pick: (name: string) => void) {
    const group = win.querySelector<HTMLElement>(selector)!;
    const buttons = names.map((name) => {
      const button = Object.assign(document.createElement('button'), { type: 'button' });
      make(button, name);
      button.setAttribute('aria-pressed', String(name === chosen));
      button.addEventListener('click', () => {
        for (const other of buttons) other.setAttribute('aria-pressed', String(other === button));
        pick(name);
      });
      return button;
    });
    group.replaceChildren(...buttons);
  }
  choices(
    '.tools',
    Object.keys(TOOLS),
    tool,
    (button, name) => {
      const [label, art] = TOOLS[name];
      button.title = label;
      button.setAttribute('aria-label', label);
      button.innerHTML = `<svg viewBox="0 0 20 20" width="22" height="22" aria-hidden="true">${art}</svg>`;
    },
    (name) => (tool = name),
  );
  choices(
    '.fills',
    FILLS,
    'black',
    (button, name) => {
      button.title = `${name[0].toUpperCase()}${name.slice(1)}`;
      button.setAttribute('aria-label', `Paint with ${name}`);
      const swatch = document.createElement('canvas');
      const sample = new Picture();
      sample.dots.fill(FILLS.indexOf(name));
      sample.render(swatch);
      button.append(swatch);
    },
    (name) => (fill = FILLS.indexOf(name)),
  );

  /** The dot under the pointer. Offsets stay right even when Lefty has turned the window upside down. */
  const spot = ({ offsetX, offsetY }: PointerEvent): [number, number] => [Math.floor((offsetX / paper.clientWidth) * WIDTH), Math.floor((offsetY / paper.clientHeight) * HEIGHT)];

  paper.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    paper.focus({ preventScroll: true });
    remember();
    touched = true;
    const mine = turn;
    const start = spot(event);
    let last = start;
    if (tool === 'bucket') {
      const [x, y] = start;
      if (x >= 0 && y >= 0 && x < WIDTH && y < HEIGHT) picture.pour(x, y, fill);
      return show();
    }
    const clean = picture.dots.slice();
    const mark = (to: [number, number]) => {
      if (tool === 'pencil') picture.line(last, to);
      else if (tool === 'brush') picture.line(last, to, 5, fill);
      else if (tool === 'eraser') picture.line(last, to, 9, FILLS.indexOf('white'));
      else if (tool === 'spray') {
        for (let i = 0; i < 14; i++) {
          const [angle, far] = [Math.random() * Math.PI * 2, Math.sqrt(Math.random()) * 8];
          picture.set(Math.round(to[0] + far * Math.cos(angle)), Math.round(to[1] + far * Math.sin(angle)), fill);
        }
      } else {
        // Shapes stretch from where the button went down.
        picture.dots.set(clean);
        const [[x1, y1], [x2, y2]] = [start, to];
        if (tool === 'line') picture.line(start, to);
        else if (tool === 'box') picture.path([start, [x2, y1], to, [x1, y2], start]);
        else {
          const edge = ovalPoints((x1 + x2) / 2, (y1 + y2) / 2, Math.abs(x2 - x1) / 2, Math.abs(y2 - y1) / 2);
          picture.path([...edge, edge[0]]);
        }
      }
      last = to;
    };
    mark(start);
    show();
    paper.setPointerCapture(event.pointerId);
    const move = (event: PointerEvent) => {
      if (turn !== mine) return;
      mark(spot(event));
      show();
    };
    paper.addEventListener('pointermove', move);
    paper.addEventListener('lostpointercapture', () => paper.removeEventListener('pointermove', move), { once: true });
  });

  win.addEventListener('keydown', (event) => {
    if (event.key.toLowerCase() !== 'z' || !(event.metaKey || event.ctrlKey) || event.shiftKey || event.altKey) return;
    event.preventDefault();
    undo();
  });
  win.addEventListener('focus', () => paper.focus({ preventScroll: true }));
  win.querySelector('.undo')!.addEventListener('click', undo);
  win.querySelector('.clear')!.addEventListener('click', clear);
  win.querySelector('.save')!.addEventListener('click', () => {
    const copy = document.createElement('canvas');
    picture.render(copy, 6);
    Object.assign(document.createElement('a'), { href: copy.toDataURL('image/png'), download: 'doodle.png' }).click();
  });
  show();

  return {
    async draw(next: string, add: boolean) {
      next = expand(next);
      const shapes = readShapes(next);
      if (!shapes.length) return;
      const old = state();
      remember();
      if (!add) {
        picture = new Picture();
        script = '';
        touched = false;
      }
      script = `${script}\n${next.trim()}`.trim();
      const mine = turn;
      const pause = still() ? 0 : Math.min(260, 4000 / shapes.length);
      show();
      for (const shape of shapes) {
        if (turn !== mine) break;
        shape(picture);
        if (!pause) continue;
        show();
        await new Promise((resolve) => setTimeout(resolve, pause));
      }
      if (turn === mine) show();
      return () => put(old);
    },
    clear,
    describe: () => (picture.blank ? '' : `${script}${touched ? '\n(The visitor also drew on it by hand.)' : ''}`),
    changed: () => !picture.blank,
    state,
    restart() {
      history.length = 0;
      put({ picture: '', script: '', touched: false });
    },
  };
}
