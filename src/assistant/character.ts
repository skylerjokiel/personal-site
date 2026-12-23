/** Clampy, a binder clip, drawn a pixel at a time on a small canvas and shown at double size. */
const WIDTH = 88;
const HEIGHT = 66;
const CENTER = WIDTH / 2;
const FLOOR = 60;
const FRAME = 1000 / 14;

export const MOODS = ['neutral', 'happy', 'smug', 'annoyed', 'surprised', 'sad'] as const;
export type Mood = (typeof MOODS)[number];

/** Everything that can move. Angles are in radians from straight up; positive leans right. */
const REST = {
  left: -0.42,
  right: 0.42,
  /** How much the far half of each handle bends. */
  leftBend: 0,
  rightBend: 0,
  /** 0 is wide open and 1 is shut. */
  lids: 0.12,
  browLeft: 0,
  browRight: 0,
  browLift: 0,
  /** -1 is a frown and 1 is a smile. */
  mouth: 0.4,
  lean: 0,
  squash: 0,
};
type Pose = typeof REST;

const FACES: Record<Mood, Partial<Pose>> = {
  neutral: {},
  happy: { left: -0.65, right: 0.65, browLift: 2, mouth: 1, lids: 0 },
  smug: { left: -0.3, right: 0.75, rightBend: 0.5, lids: 0.45, browRight: -2, browLift: 1, mouth: 0.8, lean: 1 },
  annoyed: { left: -0.9, right: 0.9, leftBend: -0.5, rightBend: 0.5, lids: 0.35, browLeft: 2, browRight: 2, mouth: -0.6 },
  surprised: { left: -0.12, right: 0.12, lids: -0.1, browLift: 4, mouth: 0, squash: -2 },
  sad: { left: -1.15, right: 1.15, leftBend: -0.9, rightBend: 0.9, lids: 0.35, browLeft: -2, browRight: -2, mouth: -1, squash: 1 },
};

type Activity = 'idle' | 'thinking' | 'working' | 'sleeping';
type Gesture = 'wave' | 'flick' | 'glance' | 'stretch' | 'hop' | 'poke';
const LENGTHS: Record<Gesture, number> = { wave: 1500, flick: 450, glance: 1800, stretch: 1300, hop: 500, poke: 500 };
const IDLE_GESTURES: Gesture[] = ['flick', 'glance', 'stretch', 'glance', 'flick'];

export function createCharacter(canvas: HTMLCanvasElement) {
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext('2d')!;
  const image = context.createImageData(WIDTH, HEIGHT);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  /** 0 is clear, 1 is black and 2 is white. */
  const pixels = new Uint8Array(WIDTH * HEIGHT);

  let mood: Mood = 'neutral';
  let activity: Activity = 'idle';
  let talking = false;
  let held = false;
  let gesture: { kind: Gesture; start: number } | undefined;
  const pose: Pose = { ...REST };
  const eyes = { x: 0, y: 0 };
  /** Where to look, in page pixels. */
  let gaze: { x: number; y: number } | undefined;
  let stare: { x: number; y: number } | undefined;
  let nextBlink = 2000;
  let nextGesture = 6000;
  let last = 0;

  const dot = (x: number, y: number, ink: number) => {
    x = Math.round(x);
    y = Math.round(y);
    if (x >= 0 && y >= 0 && x < WIDTH && y < HEIGHT) pixels[y * WIDTH + x] = ink;
  };
  const line = (x0: number, y0: number, x1: number, y1: number, ink: number, thick = 1) => {
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= steps; i++) {
      const x = x0 + ((x1 - x0) * i) / steps;
      const y = y0 + ((y1 - y0) * i) / steps;
      for (let a = 0; a < thick; a++) for (let b = 0; b < thick; b++) dot(x + a, y + b, ink);
    }
  };
  const disc = (cx: number, cy: number, radius: number, ink: number) => {
    for (let y = -radius; y <= radius; y++) for (let x = -radius; x <= radius; x++) if (x * x + y * y <= radius * radius + radius * 0.6) dot(cx + x, cy + y, ink);
  };

  /** One wire handle: two ends that pinch together, then open into a loop. */
  function handle(x: number, y: number, angle: number, bend: number) {
    const spine: [number, number, number][] = [];
    let [px, py] = [x, y];
    const widths = [5, 3, 1.8, 2.2, 3.8, 4.8, 4.8, 3];
    widths.forEach((width, index) => {
      const turned = angle + (bend * index) / (widths.length - 1);
      spine.push([px + Math.cos(turned) * width, py + Math.sin(turned) * width, 0], [px - Math.cos(turned) * width, py - Math.sin(turned) * width, 1]);
      px += Math.sin(turned) * 3.9;
      py -= Math.cos(turned) * 3.9;
    });
    const outline = [...spine.filter((point) => !point[2]), ...spine.filter((point) => point[2]).reverse()];
    for (let i = 1; i < outline.length; i++) line(outline[i - 1][0], outline[i - 1][1], outline[i][0], outline[i][1], 1, 2);
  }

  function draw(now: number, lift: number, zzz: boolean) {
    pixels.fill(0);
    const base = FLOOR - 2 - lift;
    const top = Math.round(base - 24 + pose.squash);
    const middle = CENTER + Math.round(pose.lean);

    handle(middle - 10, top + 1, pose.left, pose.leftBend);
    handle(middle + 9, top + 1, pose.right, pose.rightBend);

    // The body widens toward the bottom, with a curled lip along the top.
    for (let y = top; y <= base; y++) {
      const share = (y - top) / (base - top);
      const half = 12 + share * 9;
      const shift = CENTER + (middle - CENTER) * (1 - share);
      for (let x = Math.round(shift - half); x < Math.round(shift + half); x++) dot(x, y, 1);
    }
    for (let x = middle - 15; x < middle + 15; x++) for (let y = top; y < top + 3; y++) dot(x, y, 1);
    line(CENTER - 17, base - 3, CENTER - 15, base - 9, 2);

    // Eyes sit half above the body, so they need an outline of their own.
    const eyeY = top + 5;
    const shut = Math.min(1, Math.max(0, pose.lids));
    [middle - 8, middle + 7].forEach((eyeX, side) => {
      disc(eyeX, eyeY, 7, 1);
      disc(eyeX, eyeY, 6, 2);
      disc(eyeX + Math.round(eyes.x * 3), eyeY + Math.round(eyes.y * 3), 2, 1);
      const lid = eyeY - 6 + Math.round(shut * 13);
      for (let y = eyeY - 6; y < lid; y++) for (let x = -6; x <= 6; x++) if (x * x + (y - eyeY) ** 2 <= 40) dot(eyeX + x, y, 1);
      if (shut > 0.9) line(eyeX - 4, eyeY + 2, eyeX + 4, eyeY + 2, 2);

      const tilt = side ? -pose.browRight : pose.browLeft;
      const browY = eyeY - 11 - pose.browLift;
      line(eyeX - 5, browY - tilt, eyeX + 4, browY + tilt, 1, 2);
    });

    const mouthY = top + 17;
    const open = talking && !calm.matches && Math.floor(now / 110) % 3 !== 0;
    if (open || mood === 'surprised') {
      disc(middle, mouthY, 2, 2);
      dot(middle, mouthY, 1);
    } else for (let x = -5; x <= 5; x++) dot(middle + x, mouthY - Math.round(pose.mouth * ((x * x) / 9 - 1)), 2);

    // A thin white edge keeps the black lines visible on any background.
    const edge: number[] = [];
    for (let y = 0; y < HEIGHT; y++)
      for (let x = 0; x < WIDTH; x++) {
        if (pixels[y * WIDTH + x]) continue;
        let near = false;
        for (let a = -1; a <= 1 && !near; a++) for (let b = -1; b <= 1; b++) if (x + a >= 0 && x + a < WIDTH && pixels[(y + b) * WIDTH + x + a] === 1) near = true;
        if (near) edge.push(y * WIDTH + x);
      }
    for (const at of edge) pixels[at] = 2;

    const spread = Math.max(8, 23 - lift / 2);
    for (let y = 0; y < 3; y++)
      for (let x = Math.round(CENTER - spread + y); x < CENTER + spread - y; x++) if ((x + y) % 2 && !pixels[(FLOOR + y) * WIDTH + x]) dot(x, FLOOR + y, 1);

    if (zzz) {
      const drift = Math.floor(now / 500) % 6;
      const [x, y, size] = [CENTER + 16 + (drift % 2) + drift, 26 - drift * 2, drift > 2 ? 4 : 3];
      line(x, y, x + size, y, 1);
      line(x + size, y, x, y + size, 1);
      line(x, y + size, x + size, y + size, 1);
    }

    for (let at = 0; at < pixels.length; at++) {
      const shade = pixels[at] === 2 ? 255 : 0;
      image.data.set([shade, shade, shade, pixels[at] ? 255 : 0], at * 4);
    }
    context.putImageData(image, 0, 0);
  }

  function frame(now: number) {
    requestAnimationFrame(frame);
    if (now - last < FRAME) return;
    // Skip the work while hidden, as in Paper mode or after being sent away.
    if (!canvas.offsetParent) return;
    last = now;

    const target: Pose = { ...REST, ...FACES[mood] };
    let look = { x: 0, y: 0 };
    let lift = 0;
    const focus = stare ?? gaze;
    if (focus) {
      const box = canvas.getBoundingClientRect();
      const [dx, dy] = [focus.x - box.left - box.width / 2, focus.y - box.top - box.height * 0.6];
      const far = Math.hypot(dx, dy) || 1;
      const reach = Math.min(1, far / 90);
      look = { x: (dx / far) * reach, y: (dy / far) * reach };
    }

    if (activity === 'thinking') {
      look = { x: Math.sin(now / 700) * 0.7, y: -0.9 };
      target.browLift = 2;
      target.browRight = -2;
      target.mouth = 0;
      target.right = 0.15 + Math.sin(now / 180) * 0.12;
      target.rightBend = -1.1;
      target.left = -0.7;
    } else if (activity === 'working') {
      target.left = -0.5 + Math.sin(now / 70) * 0.3;
      target.right = 0.5 + Math.sin(now / 70) * 0.3;
      target.lids = 0.2;
    } else if (activity === 'sleeping') {
      Object.assign(target, { left: -1.3, right: 1.3, leftBend: -0.7, rightBend: 0.7, lids: 1, mouth: 0, squash: 1 + Math.sin(now / 900) });
    } else {
      target.squash += Math.sin(now / 700) > 0.3 ? 1 : 0;
      if (now > nextGesture) {
        nextGesture = now + 6000 + Math.random() * 9000;
        if (!talking && !gesture) gesture = { kind: IDLE_GESTURES[Math.floor(Math.random() * IDLE_GESTURES.length)], start: now };
      }
    }

    if (talking) target.lean += Math.sin(now / 200) * 1.2;
    if (held) Object.assign(target, { left: -0.1, right: 0.1, lids: -0.1, browLift: 4, squash: -3 });

    if (gesture) {
      const share = (now - gesture.start) / LENGTHS[gesture.kind];
      if (share >= 1) gesture = undefined;
      else {
        const swell = Math.sin(share * Math.PI);
        switch (gesture.kind) {
          case 'wave':
            target.right = 0.5 + Math.sin(share * Math.PI * 7) * 0.45;
            target.rightBend = Math.sin(share * Math.PI * 7) * 0.3;
            target.browLift = 2;
            break;
          case 'flick':
            target.left -= swell * 0.7;
            break;
          case 'glance':
            look = { x: share < 0.5 ? -1 : 1, y: 0 };
            break;
          case 'stretch':
            Object.assign(target, { left: -swell * 1.4, right: swell * 1.4, lids: swell * 0.8, squash: -swell * 3 });
            break;
          case 'hop':
            lift = swell * 9;
            break;
          case 'poke':
            Object.assign(target, { squash: swell * 6, lids: -0.1, browLift: 4, left: -1.2, right: 1.2 });
        }
      }
    }

    if (activity !== 'sleeping' && now > nextBlink) {
      target.lids = 1;
      if (now > nextBlink + 130) nextBlink = now + 1800 + Math.random() * 4000;
    }

    if (calm.matches) {
      // Hold a still pose that only changes with the mood.
      Object.assign(pose, { ...REST, ...FACES[mood], lids: activity === 'sleeping' ? 1 : (FACES[mood].lids ?? REST.lids) });
      Object.assign(eyes, activity === 'thinking' ? { x: 0.4, y: -0.9 } : { x: 0, y: 0 });
      return draw(0, 0, activity === 'sleeping');
    }
    const quick = activity === 'working' || gesture?.kind === 'wave' ? 0.75 : 0.4;
    for (const key of Object.keys(pose) as (keyof Pose)[]) pose[key] += (target[key] - pose[key]) * (key === 'lids' ? 0.8 : quick);
    eyes.x += (look.x - eyes.x) * 0.5;
    eyes.y += (look.y - eyes.y) * 0.5;
    draw(now, lift, activity === 'sleeping');
  }
  requestAnimationFrame(frame);

  return {
    feel(next: Mood) {
      mood = next;
    },
    act(next: Activity) {
      activity = next;
    },
    talk(on: boolean) {
      talking = on;
    },
    hold(on: boolean) {
      held = on;
    },
    play(kind: Gesture) {
      gesture = { kind, start: performance.now() };
    },
    /** Follows the pointer. */
    watch(x: number, y: number) {
      gaze = { x, y };
    },
    /** Looks at something on the page until told to stop. */
    lookAt(element?: Element) {
      const box = element?.getBoundingClientRect();
      stare = box?.width ? { x: box.left + box.width / 2, y: box.top + box.height / 2 } : undefined;
    },
  };
}
