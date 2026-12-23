/** The assistant: a one-button mouse, drawn a pixel at a time on a small canvas and shown at double size. */
const WIDTH = 88;
const HEIGHT = 84;
const CENTER = WIDTH / 2;
const FLOOR = 79;
const FRAME = 1000 / 14;

export const MOODS = ['neutral', 'happy', 'goofy', 'dreamy', 'surprised', 'sad'] as const;
export type Mood = (typeof MOODS)[number];

/** Everything that can move. The cord does the job that arms would. Angles are in radians from straight up; positive leans right. */
const REST = {
  /** Which way the cord leaves the body. */
  cord: 0.55,
  /** How much each piece of the cord turns from the one before. */
  curl: 0,
  /** How wavy the cord is. */
  wave: 1.5,
  /** 1 is the button held down. */
  button: 0,
  /** 0 is wide open and 1 is shut. */
  lids: 0,
  browLeft: 0,
  browRight: 0,
  browLift: 0,
  /** -1 is a frown and 1 is a smile. */
  mouth: 0.8,
  /** Above a half, the mouth is wide open. */
  grin: 0,
  /** Above a half, the tongue sticks out. */
  tongue: 0,
  /** How far each eye wanders off on its own: positive is outward and negative is cross-eyed. */
  stray: 0.12,
  lean: 0,
  squash: 0,
};
type Pose = typeof REST;

const FACES: Record<Mood, Partial<Pose>> = {
  neutral: {},
  happy: { cord: 0, wave: 1.2, browLift: 3, grin: 1 },
  goofy: { cord: 0.2, wave: 1.7, browLift: 2, browLeft: -1, mouth: 1, tongue: 1, stray: 0.7, lean: 2 },
  dreamy: { cord: -0.7, curl: 0.27, wave: 0, browLift: 4, mouth: 0.6, stray: 0.2, lean: -1 },
  surprised: { cord: 0, wave: 0, browLift: 5, mouth: 0, squash: -2 },
  sad: { cord: 0.3, curl: 0.17, wave: 0, browLeft: -2, browRight: -2, browLift: 1, mouth: -0.5, squash: 1 },
};

type Activity = 'idle' | 'thinking' | 'working' | 'sleeping';
type Gesture = 'wave' | 'flick' | 'glance' | 'stretch' | 'hop' | 'poke' | 'blep' | 'cross' | 'wiggle';
const LENGTHS: Record<Gesture, number> = { wave: 1500, flick: 450, glance: 1800, stretch: 1300, hop: 500, poke: 500, blep: 1600, cross: 1500, wiggle: 1200 };
const IDLE_GESTURES: Gesture[] = ['flick', 'glance', 'stretch', 'hop', 'blep', 'cross', 'wiggle'];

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

  /** The cord, as short pieces that each turn a little. */
  function cord(x: number, y: number, now: number) {
    // A stiff sleeve where it leaves the body.
    for (let a = -2; a <= 3; a++) for (let b = -3; b <= 0; b++) dot(x + a, y + b, 1);
    y -= 3;
    for (let i = 0; i < 21; i++) {
      const turned = pose.cord + pose.curl * i + Math.sin(i * 0.42 + Math.sin(now / 900) * 0.5) * pose.wave;
      const [nextX, nextY] = [Math.min(WIDTH - 4, Math.max(2, x + Math.sin(turned) * 2.4)), Math.max(2, y - Math.cos(turned) * 2.4)];
      line(x, y, nextX, nextY, 1, 2);
      [x, y] = [nextX, nextY];
    }
  }

  /** The body seen from above: a tall box with very round corners. `inset` shrinks it, for drawing the white over the black. */
  function shell(top: number, bottom: number, inset: number, ink: number) {
    const half = 24;
    for (let y = top + inset; y <= bottom - inset; y++) {
      const [above, below] = [top + 17 - y, y - bottom + 13];
      const cut = above > 0 ? 17 - Math.sqrt(Math.max(0, (17 - inset) ** 2 - above ** 2)) : below > 0 ? 13 - Math.sqrt(Math.max(0, (13 - inset) ** 2 - below ** 2)) : inset;
      const reach = Math.round(half - cut);
      for (let x = -reach; x <= reach; x++) dot(CENTER + x, y, ink);
    }
  }

  function draw(now: number, lift: number, zzz: boolean) {
    pixels.fill(0);
    const base = FLOOR - 2 - lift;
    const top = Math.round(base - 49 + pose.squash);
    const middle = CENTER + Math.round(pose.lean);
    const split = top + 15;
    const open = talking && !calm.matches && Math.floor(now / 110) % 3 !== 0;
    const pressed = Math.round(Math.max(pose.button, open ? 0.4 : 0) * 5);

    // The button is the whole top of the mouse, and sinks into it when pressed.
    cord(CENTER, top + pressed, now);
    shell(top + pressed, base, 0, 1);
    shell(top + pressed, base, 2, 2);
    line(CENTER - 23, split, CENTER + 22, split, 1, 2);

    const eyeY = split + 10;
    const shut = Math.min(1, Math.max(0, pose.lids));
    [middle - 10, middle + 10].forEach((eyeX, side) => {
      disc(eyeX, eyeY, 7, 1);
      disc(eyeX, eyeY, 6, 2);
      const outward = side ? pose.stray : -pose.stray;
      disc(eyeX + Math.round((eyes.x + outward) * 3), eyeY + Math.round((eyes.y + (side ? 0.5 : -0.5) * Math.max(0, pose.stray)) * 3), 2, 1);
      if (shut > 0.8) {
        // Shut eyes curve up, like a laugh.
        disc(eyeX, eyeY, 7, 2);
        for (let x = -6; x <= 6; x++) for (let y = 0; y < 2; y++) dot(eyeX + x, eyeY - 1 + y + (x * x) / 9, 1);
      } else if (shut > 0.1) {
        const lid = eyeY - 6 + Math.round(shut * 13);
        for (let y = eyeY - 6; y <= lid; y++) for (let x = -6; x <= 6; x++) if (x * x + (y - eyeY) ** 2 <= 40) dot(eyeX + x, y, y === lid ? 1 : 2);
      }

      // Short round eyebrows. Flat ones look cross.
      const tilt = side ? -pose.browRight : pose.browLeft;
      const browY = eyeY - 14 - pose.browLift / 2;
      for (let x = -4; x <= 4; x++) for (let y = 0; y < 2; y++) dot(eyeX + x, browY + y + (x * x) / 8 + (x / 4) * tilt, 1);
    });

    const mouthY = split + 21;
    if (mood === 'surprised' && !open) disc(middle, mouthY + 2, 2, 1);
    else if (open || (pose.grin > 0.5 && !talking)) {
      const [half, deep] = open ? [5, 5] : [8, 7];
      for (let y = 0; y <= deep; y++)
        for (let x = -half; x <= half; x++) if ((x / half) ** 2 + (y / deep) ** 2 <= 1.05) dot(middle + x, mouthY + y, !open && y > 0 && y < 4 && x && Math.abs(x) < 4 ? 2 : 1); // Two front teeth.
    } else {
      const curve = (x: number) => mouthY + 2 - pose.mouth * ((x * x) / 16 - 1.5);
      if (pose.tongue > 0.5) {
        const [x, y] = [middle + 3, Math.round(curve(3))];
        for (let a = -3; a <= 3; a++) for (let b = 0; b <= 6; b++) if (Math.abs(a) + b < 9) dot(x + a, y + b, Math.abs(a) === 3 || b === 6 || Math.abs(a) + b === 8 ? 1 : 2);
        line(x, y + 1, x, y + 3, 1);
      }
      for (let x = -7; x <= 7; x++) dot(middle + x, curve(x), 1);
    }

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

    const spread = Math.max(8, 20 - lift / 2);
    for (let y = 0; y < 3; y++)
      for (let x = Math.round(CENTER - spread + y); x < CENTER + spread - y; x++) if ((x + y) % 2 && !pixels[(FLOOR + y) * WIDTH + x]) dot(x, FLOOR + y, 1);

    if (zzz) {
      const drift = Math.floor(now / 500) % 6;
      const [x, y, size] = [CENTER - 26 - (drift % 2) - drift, 24 - drift * 2, drift > 2 ? 4 : 3];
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
      target.mouth = 0.4;
      target.grin = target.tongue = 0;
      // Roughly a question mark.
      Object.assign(target, { cord: -1.1, curl: 0.24, wave: 0 });
      target.button = Math.sin(now / 160) > 0.6 ? 1 : 0;
    } else if (activity === 'working') {
      target.cord = 0.4 + Math.sin(now / 80) * 0.4;
      target.button = Math.sin(now / 60) > 0 ? 1 : 0;
      target.tongue = 1;
      target.grin = 0;
    } else if (activity === 'sleeping') {
      Object.assign(target, { cord: 0.4, curl: 0.16, wave: 0, lids: 1, mouth: 0.6, grin: 0, tongue: 0, squash: 2 + Math.sin(now / 900) });
    } else {
      // Sways as if there were music.
      target.squash += Math.sin(now / 350) > 0.3 ? 1 : 0;
      target.lean += Math.sin(now / 700) * 1.6;
      target.cord += Math.sin(now / 700) * 0.25;
      if (mood === 'dreamy') look = { x: 0.6 + Math.sin(now / 1100) * 0.3, y: -0.7 };
      if (now > nextGesture) {
        nextGesture = now + 6000 + Math.random() * 9000;
        if (!talking && !gesture) gesture = { kind: IDLE_GESTURES[Math.floor(Math.random() * IDLE_GESTURES.length)], start: now };
      }
    }

    if (talking) target.lean += Math.sin(now / 200) * 1.2;
    if (held) Object.assign(target, { cord: 0, curl: 0, wave: 0, browLift: 4, mouth: 1, grin: 1, tongue: 0, squash: -2 });

    if (gesture) {
      const share = (now - gesture.start) / LENGTHS[gesture.kind];
      if (share >= 1) gesture = undefined;
      else {
        const swell = Math.sin(share * Math.PI);
        switch (gesture.kind) {
          case 'wave':
            Object.assign(target, { cord: Math.sin(share * Math.PI * 7) * 0.5, curl: 0, wave: 0.3 });
            target.browLift = 3;
            target.grin = 1;
            break;
          case 'flick':
            target.cord += swell * 0.8;
            break;
          case 'glance':
            look = { x: share < 0.5 ? -1 : 1, y: 0 };
            break;
          case 'stretch':
            Object.assign(target, { cord: 0, curl: 0, wave: 0.75 * (1 - swell), lids: swell * 0.8, squash: -swell * 2 });
            break;
          case 'hop':
            lift = swell * 9;
            break;
          case 'poke':
            Object.assign(target, { button: 1, squash: swell * 3, lids: 1, grin: 1, wave: 1.4 });
            break;
          case 'blep':
            Object.assign(target, { tongue: 1, grin: 0, mouth: 1 });
            break;
          case 'cross':
            Object.assign(target, { stray: -1, browLift: 3 });
            look = { x: 0, y: 0.2 };
            break;
          case 'wiggle':
            target.lean = Math.sin(share * Math.PI * 8) * 4;
            target.lids = 1;
            target.grin = 1;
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
    for (const key of Object.keys(pose) as (keyof Pose)[]) pose[key] += (target[key] - pose[key]) * (key === 'lids' || key === 'button' ? 0.8 : quick);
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
