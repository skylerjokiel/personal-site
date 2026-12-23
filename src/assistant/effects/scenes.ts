import { ENGINE, FISH, SIT, THINGS, WALK } from './pictures';
import { BRIGHT, pick, random, share, type Color, type Show } from './stage';

/** Rockets that go up from the bottom and burst into rings, stars, hearts and willows. */
export const fireworks: Show = ({ width, height, spark }) => {
  interface Ember { x: number; y: number; speedX: number; speedY: number; age: number; life: number; color: Color; heavy: boolean }
  let embers: Ember[] = [];
  const rockets = Array.from({ length: 16 }, (_, index) => ({
    start: index < 13 ? index * 0.5 + random(0, 0.25) : 7.2 + (index - 13) * 0.12, // A last few at once.
    x: random(0.1, 0.9) * width,
    top: random(0.12, 0.45) * height,
    shape: pick(['ring', 'ball', 'heart', 'willow', 'star']),
    color: pick(BRIGHT),
    burst: false,
  }));
  return (time) => {
    for (const rocket of rockets) {
      const climb = share(time, rocket.start, rocket.start + 0.9);
      if (!climb || rocket.burst) continue;
      const y = height - (height - rocket.top) * (1 - (1 - climb) ** 2);
      const x = rocket.x + Math.sin(climb * 9) * 2;
      for (let tail = 0; tail < 4; tail++) spark(x + random(-1, 1), y + tail * 4, 'yellow', tail < 2 ? 2 : 1);
      if (climb < 1) continue;
      rocket.burst = true;
      const count = rocket.shape === 'ball' ? 100 : 64;
      for (let index = 0; index < count; index++) {
        const angle = (index / count) * Math.PI * 2;
        let [towardX, towardY] = [Math.cos(angle), Math.sin(angle)];
        if (rocket.shape === 'heart') [towardX, towardY] = [Math.sin(angle) ** 3, -(13 * Math.cos(angle) - 5 * Math.cos(2 * angle) - 2 * Math.cos(3 * angle) - Math.cos(4 * angle)) / 16];
        const reach = rocket.shape === 'ball' ? random(15, 125) : rocket.shape === 'willow' ? random(30, 95) : rocket.shape === 'star' ? 75 + 42 * Math.cos(angle * 5) : 110;
        const second = rocket.shape === 'ring' && index % 2 ? 0.55 : 1;
        embers.push({ x, y, speedX: towardX * reach * second, speedY: towardY * reach * second, age: 0, life: random(1.2, 1.7) * (rocket.shape === 'willow' ? 1.5 : 1), color: second < 1 ? 'yellow' : rocket.color, heavy: rocket.shape === 'willow' });
      }
    }
    embers = embers.filter((ember) => (ember.age += 1 / 60) < ember.life);
    for (const ember of embers) {
      const drag = 0.975;
      ember.speedX *= drag;
      ember.speedY = ember.speedY * drag + (ember.heavy ? 0.7 : 0.3);
      ember.x += ember.speedX / 60;
      ember.y += ember.speedY / 60;
      const left = 1 - ember.age / ember.life;
      // Flicker before going out.
      if (left > 0.3 || Math.random() < 0.6) spark(ember.x, ember.y, ember.color, left > 0.6 ? 3 : left > 0.35 ? 2 : 1);
    }
    return embers.length > 0 || rockets.some((rocket) => !rocket.burst);
  };
};

/** Makes things rain down: water, confetti, the pictures above, or any emoji or word. */
export const rain = (what: string): Show => {
  if (!what || /^(the )?(rain|water|drops|raindrops|rain ?drops|a storm)$/i.test(what)) return water;
  if (/confetti|streamers|party|glitter/i.test(what)) return confetti;
  return (stage) => {
    const { width, height, put } = stage;
    const known = THINGS.filter(([words]) => words.test(what)).map(([, [rows, inks]]) => stage.picture(rows, inks));
    const pictures = known.length ? known : [lettering(what, stage.colorful)];
    const items = Array.from({ length: Math.round(width / 6) }, () => ({
      x: random(0, width),
      start: random(0, 7),
      speed: random(75, 130),
      sway: random(0, 6),
      turn: random(0, 8),
      spin: random(-4, 4),
      picture: pick(pictures),
    }));
    // Words stay the right way up.
    const upright = !known.length && /\w/.test(what);
    return (time) => {
      let left = false;
      for (const { x, start, speed, sway, turn, spin, picture } of items) {
        const y = (time - start) * speed - 20;
        if (y > height + 20) continue;
        left = true;
        if (time > start) put(picture, x + Math.sin(time * 2 + sway) * 5, y, { turn: upright ? 0 : turn + time * spin });
      }
      return left;
    };
  };
};

/** Turns an emoji or a word into a picture with hard edges. */
function lettering(text: string, colorful: boolean) {
  const emoji = text.match(/\p{RGI_Emoji}/v)?.[0];
  const label = emoji ?? text.trim().slice(0, 16);
  const paper = document.createElement('canvas');
  const paint = paper.getContext('2d', { willReadFrequently: true })!;
  const font = emoji ? '24px sans-serif' : '11px ChicagoFLF, Geneva, sans-serif';
  paint.font = font;
  paper.width = Math.ceil(paint.measureText(label).width) + 6;
  paper.height = emoji ? 32 : 18;
  paint.font = font;
  paint.textBaseline = 'middle';
  paint.fillText(label, 3, paper.height / 2 + 1);
  const image = paint.getImageData(0, 0, paper.width, paper.height);
  const { data } = image;
  const solid = Array.from({ length: data.length / 4 }, (_, at) => data[at * 4 + 3] > 110);
  const light = solid.map((_, at) => data[at * 4] * 0.3 + data[at * 4 + 1] * 0.59 + data[at * 4 + 2] * 0.11);
  // Go by how light the emoji is overall, so that each one gets some black and some white.
  const sorted = light.filter((_, at) => solid[at]).sort((a, b) => a - b);
  const [dark, bright] = [sorted[Math.floor(sorted.length * 0.25)], sorted[Math.floor(sorted.length * 0.55)]];
  solid.forEach((full, at) => {
    const near = [at - 1, at + 1, at - paper.width, at + paper.width].some((other) => solid[other]);
    // Words are black. An emoji gets a black outline.
    const edge = [at - 1, at + 1, at - paper.width, at + paper.width].some((other) => !solid[other]);
    const shade = !full ? 255 : !emoji || edge || light[at] <= dark ? 0 : light[at] >= bright ? 255 : 168;
    if (!(full && colorful)) data.fill(shade, at * 4, at * 4 + 3);
    data[at * 4 + 3] = full || near ? 255 : 0;
  });
  paint.putImageData(image, 0, 0);
  return paper;
}

const water: Show = ({ width, height, box }) => {
  const drops = Array.from({ length: Math.round(width / 2) }, () => ({ x: random(0, width + 40), start: random(-1, 1), speed: random(260, 380), floor: height - random(0, 26) }));
  return (time) => {
    let left = false;
    for (const drop of drops) {
      const fall = drop.floor + 10;
      const length = fall / drop.speed + 0.25;
      const age = time - drop.start - 1;
      const round = Math.floor(age / length);
      if (age < 0 || drop.start + 1 + round * length > 11) {
        left ||= time < 11;
        continue;
      }
      left = true;
      const y = (age - round * length) * drop.speed - 10;
      const x = ((drop.x + round * 71) % (width + 40)) - y / 9;
      if (y < drop.floor) {
        box(x + 1, y, 1, 7, 'white');
        box(x, y, 1, 7, 'blue');
      } else {
        // A splash that opens up.
        const open = 1 + (y - drop.floor) / 14;
        for (const side of [-1, 1]) {
          box(x + side * open, drop.floor - 1, 2, 2, 'white');
          box(x + side * open, drop.floor - 1, 1, 1, 'blue');
        }
      }
    }
    return left;
  };
};

const confetti: Show = ({ width, height, box }) => {
  const bits = Array.from({ length: Math.round(width / 2) }, () => ({ x: random(0, width), start: random(0, 5), speed: random(45, 85), phase: random(0, 6), quick: random(5, 11), color: pick([...BRIGHT, 'white'] as Color[]), long: pick([3, 4, 6]) }));
  return (time) => {
    let left = false;
    for (const { x, start, speed, phase, quick, color, long } of bits) {
      const y = (time - start) * speed - 8;
      if (y > height + 8) continue;
      left = true;
      if (time < start) continue;
      // It looks thin as it turns.
      const thin = Math.max(1, Math.abs(Math.sin(time * quick + phase)) * long);
      const at = x + Math.sin(time * 1.7 + phase) * 9;
      box(at, y, 5, thin + 1, 'black');
      box(at, y, 4, thin, color);
    }
    return left;
  };
};

/** A mirror ball comes down, the lights go low and everything dances. */
export const disco = (dancers: Element[]): Show => (stage) => {
  const { width, height, context, colorful, disc, box, move, dots } = stage;
  const length = 11;
  const spots = Array.from({ length: 26 }, (_, index) => ({ angle: index * 2.4, far: 0.25 + (index % 7) / 7, size: random(8, 17), color: BRIGHT[index % BRIGHT.length] }));
  const shade = dots('black', 4);
  dancers.forEach((dancer, index) => {
    const side = index % 2 ? -1 : 1;
    move(dancer, length, (time) => {
      const calm = Math.min(share(time, 1, 2), share(time, length, length - 1));
      const beat = time * Math.PI * 2;
      return { y: -Math.abs(Math.sin(beat)) * 3 * calm, turn: Math.sin(beat / 2) * (dancer.matches('.window') ? 1.2 : 9) * side * calm };
    });
  });
  return (time) => {
    const drop = Math.min(share(time, 0, 1.3), share(time, length, length - 1.2));
    const center = width / 2;
    const y = -30 + drop * 66;
    if (drop > 0.5) {
      context.fillStyle = shade;
      context.fillRect(0, 0, width, height);
      for (const { angle, far, size, color } of spots) {
        const turned = angle + time * 0.55;
        const x = center + Math.cos(turned) * far * width * 0.55;
        const across = y + 30 + (0.5 + Math.sin(turned * 1.3) * 0.5) * far * height;
        context.save();
        context.beginPath();
        context.ellipse(x, across, size * 1.3, size, 0, 0, Math.PI * 2);
        context.clip();
        context.clearRect(0, 0, width, height);
        context.globalAlpha = colorful ? 0.45 : 0.6;
        disc(x, across, size * 1.4, colorful ? color : 'white');
        context.restore();
      }
    }
    box(center - 1, 0, 2, Math.max(0, y - 22), 'black');
    disc(center, y, 24, 'white');
    disc(center, y, 23, 'black');
    for (let row = -5; row <= 5; row++) {
      const half = Math.sqrt(22 ** 2 - (row * 4) ** 2);
      for (let column = 0; column < 14; column++) {
        // Tiles go around the back, so only draw the half that faces this way.
        const around = ((column / 14 + time * 0.12) % 1) * Math.PI * 2;
        if (Math.cos(around) < 0.1) continue;
        const bright = (column * 5 + row * 3 + Math.floor(time * 5)) % 7;
        box(center + Math.sin(around) * half - 1, y + row * 4 - 1, Math.max(1, Math.cos(around) * 4), 3, bright < 3 ? 'white' : bright < 5 ? 'gray' : colorful ? pick(BRIGHT) : 'gray');
      }
    }
    return time < length;
  };
};

/** Bounces a deck of cards off the bottom of the screen, each leaving a trail. Play it with `trails`. */
export const cards: Show = ({ width, height, context, box, colorful }) => {
  const suits: [string[], Color][] = [
    [['  #  ', ' ### ', '#####', '#####', '  #  '], 'black'],
    [[' # # ', '#####', '#####', ' ### ', '  #  '], 'red'],
    [['  #  ', ' ### ', '#####', ' ### ', '  #  '], 'red'],
    [[' ### ', ' ### ', '#####', '#####', '  #  '], 'black'],
  ];
  const deck = Array.from({ length: 24 }, (_, index) => {
    const x = width * (0.2 + 0.2 * (index % 4)) + 10;
    return { start: index * 0.42, x, y: 12, speedX: pick([-1, 1]) * random(35, 120), speedY: random(-50, 20), suit: suits[index % 4], rank: ['K', 'Q', 'J', '10', '9', '8'][Math.floor(index / 4)] };
  });
  let turn = 0;
  return (time) => {
    if (++turn % 2) return true;
    for (const card of deck) {
      if (time < card.start || card.x < -30 || card.x > width + 30) continue;
      card.speedY += 380 / 30;
      card.x += card.speedX / 30;
      card.y += card.speedY / 30;
      if (card.y > height - 34) {
        card.y = height - 34;
        card.speedY *= -0.82;
      }
      const [x, y] = [Math.round(card.x), Math.round(card.y)];
      const [shape, color] = card.suit;
      box(x, y, 24, 33, 'black');
      box(x + 1, y + 1, 22, 31, 'white');
      const mark = (left: number, top: number, size: number) =>
        shape.forEach((row, down) => [...row].forEach((ink, across) => ink === '#' && box(left + across * size, top + down * size, size, size, colorful ? color : 'black')));
      context.font = '8px ChicagoFLF, Geneva, sans-serif';
      context.fillStyle = colorful && color === 'red' ? '#e0301e' : '#000';
      context.fillText(card.rank, x + 3, y + 9);
      mark(x + 15, y + 3, 1);
      mark(x + 7, y + 14, 2);
    }
    // Wipe the trails away from the top.
    const wipe = share(time, 13, 13.8);
    context.clearRect(0, 0, width, wipe * height);
    return wipe < 1;
  };
};

/** Bubbles that float up, and pop when the pointer touches them. */
export const bubbles: Show = ({ canvas, width, height, context, box, colorful, after }) => {
  const list = Array.from({ length: 46 }, () => ({ x: random(0, width), start: random(0, 7), radius: random(5, 19), speed: random(28, 60), phase: random(0, 6), popped: 0 }));
  const pointer = { x: -99, y: -99 };
  const follow = (event: PointerEvent) => {
    const area = canvas.getBoundingClientRect();
    pointer.x = ((event.clientX - area.left) / area.width) * width;
    pointer.y = ((event.clientY - area.top) / area.height) * height;
  };
  addEventListener('pointermove', follow);
  after(() => removeEventListener('pointermove', follow));
  return (time) => {
    let left = false;
    for (const bubble of list) {
      const { radius, phase } = bubble;
      const y = height + radius - (time - bubble.start) * bubble.speed;
      if (y < -radius || (bubble.popped && time - bubble.popped > 0.25)) continue;
      left = true;
      if (time < bubble.start) continue;
      const x = bubble.x + Math.sin(time * 1.5 + phase) * 8;
      if (!bubble.popped && Math.hypot(pointer.x - x, pointer.y - y) < radius + 2) bubble.popped = time;
      const count = Math.ceil(radius * 7);
      for (let index = 0; index < count; index++) {
        const angle = (index / count) * Math.PI * 2;
        const reach = radius + (bubble.popped ? (time - bubble.popped) * 40 : 0);
        if (bubble.popped && index % 8) continue;
        box(x + Math.cos(angle) * (reach - 1), y + Math.sin(angle) * (reach - 1), 1, 1, 'white');
        box(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach, 1, 1, 'blue');
      }
      if (bubble.popped) continue;
      if (colorful) {
        context.fillStyle = '#bfe4ff40';
        context.beginPath();
        context.arc(x, y, radius - 1, 0, Math.PI * 2);
        context.fill();
      }
      box(x - radius * 0.5, y - radius * 0.55, Math.max(2, radius / 4), 2, 'white');
      box(x - radius * 0.62, y - radius * 0.4, 2, Math.max(2, radius / 5), 'white');
    }
    return left;
  };
};

/** The desktop fills up with water and fish, and drains again. */
export const fishTank = (floaters: Element[]): Show => (stage) => {
  const { width, height, context, colorful, box, put, picture, dots, move } = stage;
  const length = 15;
  const kinds = FISH.map(([rows, inks]) => picture(rows, inks));
  const fish = Array.from({ length: 13 }, (_, index) => ({ depth: random(0.22, 0.92), speed: random(16, 42) * (index % 2 ? 1 : -1), from: random(0, width), phase: random(0, 6), kind: kinds[index % kinds.length], size: index % 3 ? 1 : 2 }));
  const weeds = Array.from({ length: 16 }, () => ({ x: random(0, width), tall: random(18, 60), phase: random(0, 6) }));
  const air = Array.from({ length: 24 }, () => ({ x: random(0, width), speed: random(25, 45), offset: random(0, height) }));
  const shade = dots('black', 6);
  floaters.forEach((floater, index) => move(floater, length, (time) => {
    const wet = Math.min(share(time, 1, 3), share(time, length, length - 2));
    return { y: Math.sin(time * 1.4 + index) * 3 * wet, turn: Math.sin(time * 1.1 + index * 2) * (floater.matches('.window') ? 1 : 6) * wet };
  }));
  return (time) => {
    const full = Math.min(share(time, 0, 2.5), share(time, length, length - 2));
    const surface = (x: number) => height * (1 - full * 0.9) + Math.sin(x / 17 + time * 2.4) * 3 + Math.sin(x / 41 - time * 1.6) * 3;
    context.beginPath();
    context.moveTo(0, height);
    for (let x = 0; x <= width; x += 2) context.lineTo(x, Math.round(surface(x)));
    context.lineTo(width, height);
    context.fillStyle = colorful ? '#2a7de055' : shade;
    context.fill();
    for (let x = 0; x < width; x += 2) {
      box(x, surface(x) - 1, 2, 1, 'white');
      box(x, surface(x), 2, 2, 'blue');
    }
    for (const { x, tall, phase } of weeds)
      for (let up = 0; up < tall * full; up++) {
        const at = x + Math.sin(up / 8 + time * 1.5 + phase) * (up / 14 + 1);
        box(at - 1, height - up, 5, 1, 'white');
        box(at, height - up, 3, 1, 'green');
      }
    for (const { x, speed, offset } of air) {
      const y = height - ((time * speed + offset) % height);
      if (y > surface(x) + 5) {
        box(x - 1, y - 1, 4, 4, 'black');
        box(x, y, 2, 2, 'white');
      }
    }
    for (const { depth, speed, from, phase, kind, size } of fish) {
      const span = width + 60;
      const x = ((((from + time * speed) % span) + span) % span) - 30;
      const y = Math.max(depth * height + Math.sin(time * 1.5 + phase) * 6, surface(x) + 9 * size);
      if (y < height + 10) put(kind, x, y, { flip: speed > 0, size });
    }
    return time < length;
  };
};

/** A steam train along the bottom of the screen, with this and that on board. */
export const train: Show = ({ width, height, box, disc, put, picture }) => {
  const engine = picture(ENGINE, { a: 'red', b: 'gray' });
  const cargo = THINGS.map(([, [rows, inks]]) => picture(rows, inks)).sort(() => Math.random() - 0.5).slice(0, 6);
  const speed = 78;
  let smoke: { x: number; y: number; born: number; size: number }[] = [];
  let puffs = 0;
  const wheel = (x: number, time: number) => {
    disc(x, height - 7, 5, 'white');
    disc(x, height - 7, 4, 'black');
    disc(x, height - 7, 2, 'white');
    const angle = (time * speed) / 4;
    box(x + Math.cos(angle) * 2, height - 7 + Math.sin(angle) * 2, 1, 1, 'black');
  };
  return (time) => {
    const front = time * speed - 10;
    box(0, height - 2, width, 2, 'black');
    for (let x = 0; x < width; x += 8) box(x, height - 3, 4, 1, 'white');
    const chimney = front - 8;
    if (time * 7 > puffs) {
      puffs++;
      if (chimney < width + 5) smoke.push({ x: chimney, y: height - 26, born: time, size: random(3, 5) });
    }
    smoke = smoke.filter(({ born }) => time - born < 1.9);
    for (const { x, y, born, size } of smoke) {
      const age = time - born;
      const radius = Math.max(1, size + age * 5 - Math.max(0, age - 1.3) * 18);
      disc(x - age * 9, y - age * 26, radius + 1, 'black');
      disc(x - age * 9, y - age * 26, radius, 'white');
    }
    const bounce = Math.floor(time * 6) % 2;
    cargo.forEach((load, index) => {
      const x = front - 34 - (index + 1) * 35;
      box(x + 31, height - 10, 5, 2, 'black');
      put(load, x + 16, height - 23 - bounce);
      box(x - 1, height - 19, 34, 11, 'white');
      box(x, height - 18, 32, 9, 'black');
      box(x + 1, height - 17, 30, 7, 'white');
      for (let plank = 6; plank < 30; plank += 6) box(x + plank, height - 17, 1, 7, 'black');
      wheel(x + 7, time);
      wheel(x + 25, time);
    });
    put(engine, front - 17, height - 16 - bounce);
    for (const at of [28, 18, 8]) wheel(front - at, time);
    return front < width + 34 + cargo.length * 35 + 60 || smoke.length > 0;
  };
};

/** A cat walks past, sits down for a moment, says so and moves on. */
export const cat: Show = ({ width, height, box, put, picture, context }) => {
  const steps = WALK.map((rows) => picture(rows));
  const sitting = picture(SIT);
  const speed = 62;
  const seat = width * random(0.3, 0.55);
  const [arrive, leave] = [(seat + 25) / speed, (seat + 25) / speed + 3];
  const end = leave + (width - seat + 40) / speed;
  const prints: { x: number; time: number }[] = [];
  return (time) => {
    const x = time < arrive ? time * speed - 25 : time < leave ? seat : seat + (time - leave) * speed;
    if (x - (prints.at(-1)?.x ?? -30) > 16) prints.push({ x, time });
    for (const [index, print] of prints.entries()) {
      if (time - print.time > 4) continue;
      const y = height - 3 - (index % 2) * 3;
      box(print.x - 19, y, 4, 2, 'white');
      box(print.x - 18, y, 2, 2, 'black');
      box(print.x - 19, y - 1, 1, 1, 'black');
      box(print.x - 16, y - 1, 1, 1, 'black');
    }
    if (time >= arrive && time < leave) {
      put(sitting, x, height - 18, { size: 2 });
      // A blink, and a word.
      if ((time - arrive) % 1.4 > 1.25) for (const eye of [-8, 2]) box(x + eye, height - 28, 6, 4, 'black');
      if (time > arrive + 0.8 && time < leave - 0.5) {
        box(x + 10, height - 58, 41, 16, 'black');
        box(x + 11, height - 57, 39, 14, 'white');
        box(x + 12, height - 42, 4, 3, 'black');
        context.fillStyle = '#000';
        context.font = '9px ChicagoFLF, Geneva, sans-serif';
        context.fillText('Meow.', x + 14, height - 47);
      }
    } else put(steps[[0, 1, 2, 1][Math.floor(time * 9) % 4]], x, height - 14, { size: 2 });
    return time < end;
  };
};

