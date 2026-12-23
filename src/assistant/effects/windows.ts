import { BOMB, SAUCER } from './pictures';
import { random, share, type Placement, type Show } from './stage';

/** Shows that do something to the windows and icons themselves, which all end up back where they were, unless blown up. */

/** How many elements all the copies of a window may add to the page. */
const MOST = 5000;

/** Fills a layer with copies of a window, each to be cut to a different shape. `most` is how many are wanted. */
function copies(win: HTMLElement, most: number) {
  // Named like the desktop, so that the copies look the same in every theme.
  const layer = document.createElement('div');
  layer.className = 'desk pieces';
  layer.inert = true;
  layer.setAttribute('aria-hidden', 'true');
  document.body.append(layer);
  const first = win.cloneNode(true) as HTMLElement;
  first.classList.remove('sliding');
  layer.append(first);
  // Leave out what's below the visible part, which can be a lot. Rows and grids would shift without it.
  const bottom = first.getBoundingClientRect().bottom;
  const below = [...first.querySelectorAll('.body *')].filter(
    (part) => part.getBoundingClientRect().top - win.querySelector('.body')!.scrollTop > bottom + 4 && /^(block|list-item)$/.test(getComputedStyle(part.parentElement!).display),
  );
  for (const part of below) part.remove();
  const count = Math.min(most, Math.max(6, Math.floor(MOST / first.getElementsByTagName('*').length)));
  const all = [first, ...Array.from({ length: count - 1 }, () => first.cloneNode(true) as HTMLElement)];
  layer.append(...all);
  const [scroll, text] = [win.querySelector('.body')!.scrollTop, win.querySelector('textarea')?.value];
  for (const copy of all) {
    copy.querySelector('.body')!.scrollTop = scroll;
    if (text) copy.querySelector('textarea')!.value = text;
    // What's drawn on a canvas isn't copied along.
    win.querySelectorAll('canvas').forEach((canvas, index) => {
      if (canvas.width && canvas.height) copy.querySelectorAll('canvas')[index]?.getContext('2d')!.drawImage(canvas, 0, 0);
    });
  }
  return { layer, all };
}

/** Drops a bomb on a window. `gone` closes it at the right moment. */
export const explode = (win: HTMLElement, gone: () => void, delay = 0): Show => (stage) => {
  const { boxOf, picture, put, disc, spark, move, after } = stage;
  const bomb = picture(BOMB);
  const { x, y, width, height } = boxOf(win);
  const [middle, center] = [x + width / 2, y + height / 2];
  const boom = delay + 1.5;
  const puffs = Array.from({ length: 26 }, () => ({ angle: random(0, 7), far: random(0.2, 1), size: random(5, 15) }));
  const sparks = Array.from({ length: 70 }, () => ({ angle: random(0, 7), speed: random(60, 210) }));
  let burst = false;
  return (time) => {
    if (time < boom) {
      const drop = share(time, delay, delay + 0.45);
      const hop = Math.sin(share(time, delay + 0.45, delay + 0.75) * Math.PI) * 9;
      const shiver = time > boom - 0.5 ? random(-1, 1) : 0;
      if (time > delay) {
        const at = -20 + (center + 20) * drop ** 2 - hop;
        put(bomb, middle + shiver, at, { size: 2 });
        for (const color of ['yellow', 'orange', 'white'] as const) spark(middle + 8 + random(-4, 4), at - 15 + random(-4, 4), color);
      }
      return true;
    }
    if (!burst) {
      burst = true;
      if (win.hidden || !win.isConnected) return false; // Closed in the meantime.
      shatter();
      gone();
    }
    const age = time - boom;
    for (const { angle, speed } of sparks) if (age < 0.9) spark(middle + Math.cos(angle) * speed * age, center + Math.sin(angle) * speed * age + 90 * age * age, 'yellow', age < 0.5 ? 2 : 1);
    if (age < 0.12) disc(middle, center, Math.max(width, height) * 0.4, 'white');
    for (const inside of [false, true])
      for (const { angle, far, size } of puffs) {
        const reach = Math.max(width, height) * 0.5 * far * (1 - (1 - share(age, 0, 0.8)) ** 3);
        const radius = size * Math.min(1, age * 9) * (1 - share(age, 0.35, 1.2)) - (inside ? 1 : 0);
        if (radius > 0.5) disc(middle + Math.cos(angle) * reach, center + Math.sin(angle) * reach - age * 10, radius, inside ? (far < 0.5 ? 'yellow' : 'white') : 'black');
      }
    return age < 1.9;
  };

  function shatter() {
    const box = win.getBoundingClientRect();
    const { layer, all } = copies(win, 35);
    after(() => layer.remove());
    const columns = Math.max(2, Math.round(Math.sqrt((all.length * box.width) / box.height)));
    const rows = Math.max(1, Math.floor(all.length / columns));
    all.splice(columns * rows).forEach((extra) => extra.remove());
    all.forEach((piece, index) => {
      const [column, row] = [index % columns, Math.floor(index / columns)];
      const cut = { left: (column / columns) * 100, right: 100 - ((column + 1) / columns) * 100, top: (row / rows) * 100, bottom: 100 - ((row + 1) / rows) * 100 };
      piece.style.clipPath = `inset(${cut.top}% ${cut.right}% ${cut.bottom}% ${cut.left}%)`;
      piece.style.transformOrigin = `${(cut.left + 100 - cut.right) / 2}% ${(cut.top + 100 - cut.bottom) / 2}%`;
      const [towardX, towardY] = [(column + 0.5) / columns - 0.5, (row + 0.5) / rows - 0.5];
      const speed = { x: towardX * random(260, 420) + random(-20, 20), y: towardY * 260 - random(60, 170), turn: random(-420, 420) };
      move(piece, 1.9, (time) => ({ x: speed.x * time, y: speed.y * time + 260 * time * time, turn: speed.turn * time }), boom);
    });
    move(win.parentElement!, 0.45, (time) => ({ x: Math.sin(time * 70) * 3 * (1 - time / 0.45), y: Math.cos(time * 55) * 2 * (1 - time / 0.45) }), boom);
  }
};

/** A window runs down the screen like wax, and climbs back up. */
export const melt = (win: HTMLElement): Show => ({ height, move, hide, after, boxOf }) => {
  const length = 5.6;
  const { layer, all } = copies(win, 40);
  after(() => layer.remove());
  hide(win, length);
  const far = height - boxOf(win).y + 10;
  let late = random(0.2, 0.5);
  all.forEach((strip, index) => {
    late = Math.min(1, Math.max(0, late + random(-0.16, 0.16)));
    const wait = late;
    // The outer strips keep the window's shadow.
    const [left, right] = [index ? (index / all.length) * 100 : -2, index < all.length - 1 ? 100 - ((index + 1) / all.length) * 100 : -2];
    strip.style.clipPath = `inset(-2% ${right}% -2% ${left}%)`;
    move(strip, length, (time) => {
      const down = share(time, 0.2 + wait, 2.9 + wait * 0.4) ** 2.2;
      const up = 1 - (1 - share(time, 3.9 + wait * 0.4, 5.1 + wait * 0.4)) ** 3;
      return { y: far * (down - up) };
    });
  });
  return (time) => time < length;
};

/** Everything falls to the bottom of the screen, bounces, thinks about it and floats home. */
export const gravity = (things: Element[]): Show => ({ height, boxOf, move }) => {
  const length = 5.2;
  for (const thing of things) {
    const { y, height: tall } = boxOf(thing);
    const drop = Math.max(0, height - y - tall - 1);
    const wait = random(0, 0.35);
    const tilt = random(-1, 1) * (thing.matches('.window') ? 5 : 50);
    move(thing, length, (time) => {
      // Fall, then lose most of the speed on each bounce.
      let age = Math.max(0, time - wait);
      let [fall, bounce] = [Math.sqrt((2 * drop) / 620), 0];
      let up = drop - 310 * age * age;
      if (age > fall) {
        age -= fall;
        for (up = 0, bounce = fall * 0.5; bounce > 0.04; bounce *= 0.5) {
          if (age < bounce * 2) {
            up = 310 * age * (bounce * 2 - age);
            break;
          }
          age -= bounce * 2;
        }
      }
      const home = 1 - (1 - share(time, 3.7, 4.9)) ** 3;
      return { y: (drop - up) * (1 - home), turn: tilt * share(time, wait + 0.1, wait + 1) * (1 - home) };
    });
  }
  return (time) => time < length;
};

/** A hole opens in the middle, swallows everything and thinks better of it. */
export const blackHole = (things: Element[]): Show => ({ width, height, boxOf, move, disc, box }) => {
  const length = 6.4;
  const [middle, center] = [width / 2, height / 2];
  things.forEach((thing, index) => {
    const { x, y, width: wide, height: tall } = boxOf(thing);
    const [awayX, awayY] = [x + wide / 2 - middle, y + tall / 2 - center];
    const wait = 0.7 + (index / things.length) * 0.9;
    move(thing, length, (time): Placement => {
      const taken = share(time, wait, wait + 1.4) ** 2 * (1 - (1 - (1 - share(time, 4.6, 5.6)) ** 3));
      const angle = taken * 5;
      const near = 1 - taken;
      return {
        x: (awayX * Math.cos(angle) - awayY * Math.sin(angle)) * near - awayX,
        y: (awayX * Math.sin(angle) + awayY * Math.cos(angle)) * near - awayY,
        turn: taken * 540,
        size: Math.max(0, near),
      };
    });
  });
  const dust = Array.from({ length: 170 }, () => ({ angle: random(0, 7), far: random(0, 1), speed: random(0.25, 0.6) }));
  return (time) => {
    const open = Math.min(share(time, 0, 0.9), share(time, 6, 5.2));
    const radius = open * 27 + Math.sin(time * 9) * open;
    for (const { angle, far, speed } of dust) {
      const near = 1 - ((far + time * speed) % 1);
      const reach = radius + near * 85 * open;
      const turned = angle + time * 2 + (1 - near) * 4;
      const [x, y] = [middle + Math.cos(turned) * reach, center + Math.sin(turned) * reach * 0.8];
      box(x, y, 3, 3, 'black');
      box(x, y, 2, 2, 'white');
    }
    disc(middle, center, radius + 3, 'black');
    disc(middle, center, radius + 1.5, 'white');
    disc(middle, center, radius, 'black');
    return time < length;
  };
};

/** Something from far away borrows a window, or an icon, and brings it back. */
export const ufo = (thing: Element): Show => ({ width, boxOf, move, picture, put, context, colorful }) => {
  const saucer = picture(SAUCER, { a: 'gray', b: 'yellow' });
  const { x, y, width: wide, height: tall } = boxOf(thing);
  const middle = x + wide / 2;
  const hover = Math.max(22, y - 30);
  const bottom = y + tall;
  const length = 8.4;
  const lifted = (time: number) => share(time, 1.7, 3.1) ** 1.5 * (1 - share(time, 5.7, 6.8) ** 0.7);
  move(thing, length, (time) => {
    const up = lifted(time);
    return { y: (hover + 6 - (y + tall / 2)) * up, x: up ? Math.sin(time * 9) * 2 * (1 - up) : 0, turn: Math.sin(time * 5) * 7 * Math.sin(up * Math.PI), size: up > 0.98 ? 0 : 1 - up };
  });
  return (time) => {
    const arrive = 1 - (1 - share(time, 0, 1.2)) ** 3;
    const go = share(time, 7.1, 8.3) ** 2;
    // A lap around the screen with the window on board.
    const lap = share(time, 3.5, 5.3);
    const loop = Math.sin(lap * Math.PI * 2) * width * 0.28 * Math.sin(lap * Math.PI);
    const at = -50 + (middle + 50) * arrive + loop + (width + 60 - middle) * go;
    const high = hover + Math.sin(time * 4) * 2 - go * 40;
    const beam = Math.min(share(time, 1.2, 1.6), share(time, 3.4, 3.2)) || Math.min(share(time, 5.4, 5.7), share(time, 7, 6.8));
    if (beam) {
      const half = 14 + Math.min(60, wide * 0.35) * beam;
      context.fillStyle = colorful ? '#fff27a99' : '#ffffffb0';
      context.beginPath();
      context.moveTo(at - 9, high + 9);
      context.lineTo(at + 9, high + 9);
      context.lineTo(at + half, high + (bottom - high) * beam);
      context.lineTo(at - half, high + (bottom - high) * beam);
      context.fill();
      context.fillStyle = '#000';
      for (let ring = 0; ring < 7; ring++) {
        const down = 1 - ((ring / 7 + time * 0.8) % 1);
        const reach = 9 + (half - 9) * down;
        for (let dot = -reach; dot < reach; dot += 4) context.fillRect(Math.round(at + dot), Math.round(high + 6 + (bottom - high - 6) * beam * down), 2, 1);
      }
    }
    put(saucer, at, high, { size: 2 });
    return time < length;
  };
};

/** A short storm. The last bolt hits the window. The flashes are far enough apart to be safe to look at. */
export const lightning = (win?: Element): Show => ({ width, height, boxOf, move, context, box }) => {
  const hit = win ? boxOf(win) : { x: width * 0.4, y: height * 0.8, width: width * 0.2, height: 0 };
  const bolts = [
    { time: 0.7, x: width * random(0.1, 0.3), y: height },
    { time: 2.1, x: width * random(0.65, 0.85), y: height },
    { time: 3.5, x: hit.x + hit.width / 2, y: hit.y + hit.height * 0.6 },
  ].map(({ time, x, y }) => {
    const path = (startX: number, startY: number, endX: number, endY: number, wild: number) =>
      Array.from({ length: 13 }, (_, step) => [startX + ((endX - startX) * step) / 12 + (step % 12 ? random(-wild, wild) : 0), startY + ((endY - startY) * step) / 12]);
    const main = path(x + random(-50, 50), 0, x, y, 13);
    const branches = [4, 7].map((from) => path(main[from][0], main[from][1], main[from][0] + random(35, 100) * (from === 4 ? 1 : -1), main[from][1] + y * 0.3, 6));
    return { time, lines: [main, ...branches] };
  });
  if (win) move(win, 0.7, (time) => ({ x: Math.sin(time * 60) * 3 * (1 - time / 0.7), y: Math.cos(time * 47) * 2 * (1 - time / 0.7) }), 3.5);
  const drops = Array.from({ length: 120 }, () => ({ x: random(0, width + 60), offset: random(0, 1), speed: random(0.9, 1.4) }));
  return (time) => {
    const wet = Math.min(share(time, 0, 0.5), share(time, 5.2, 4.5));
    drops.slice(0, drops.length * wet).forEach(({ x, offset, speed }) => {
      const y = ((offset + time * speed) % 1) * (height + 20) - 10;
      box(x - y / 5, y, 1, 8, 'black');
      box(x - y / 5 + 1, y, 1, 8, 'white');
    });
    for (const bolt of bolts) {
      const age = time - bolt.time;
      if (age < 0 || age > 0.6) continue;
      context.fillStyle = `rgb(255 255 255 / ${0.55 * (1 - share(age, 0, 0.35))})`;
      context.fillRect(0, 0, width, height);
      if (age > 0.45) continue;
      for (const [thick, name] of [[5, 'black'], [3, 'white'], [1, 'yellow']] as const)
        bolt.lines.forEach((line, index) => {
          for (let part = 1; part < line.length; part++) {
            const [[fromX, fromY], [toX, toY]] = [line[part - 1], line[part]];
            const steps = Math.ceil(Math.max(Math.abs(toX - fromX), Math.abs(toY - fromY)));
            const size = Math.max(1, thick - (index ? 2 : 0));
            for (let step = 0; step <= steps; step++) box(fromX + ((toX - fromX) * step) / steps - size / 2, fromY + ((toY - fromY) * step) / steps, size, size, name);
          }
        });
    }
    if (time > 3.6)
      for (let puff = 0; puff < 5; puff++) {
        const age = (time - 3.6) * 0.8 - puff * 0.12;
        if (age > 0 && age < 1) box(hit.x + hit.width / 2 + Math.sin(age * 9 + puff) * 4, hit.y + hit.height * 0.6 - age * 32, 4 - age * 2, 4 - age * 2, 'gray');
      }
    return time < 5.2;
  };
};

/** Lefty takes off, leaves the screen and comes back by parachute. */
export const rocket = (body: Element): Show => ({ boxOf, move, disc, box, context }) => {
  const { x, y, width, height } = boxOf(body);
  const middle = x + width / 2;
  const gone = y + height + 50;
  const length = 7.6;
  const place = (time: number) => {
    if (time < 1) return { x: Math.sin(time * 80) * time * 1.2, y: 0, turn: 0 };
    if (time < 3) return { x: 0, y: -gone * share(time, 1, 2.6) ** 2.4, turn: 0 };
    const down = share(time, 3.4, 7.2);
    return { x: Math.sin(down * 11) * 14 * (1 - down), y: -gone * (1 - down), turn: Math.cos(down * 11) * 9 * (1 - down) };
  };
  move(body, length, place);
  let smoke: { x: number; y: number; time: number; side: number }[] = [];
  return (time) => {
    const at = place(time);
    const [left, bottom] = [middle + at.x, y + height + at.y - 3];
    if (time > 0.3 && time < 2.7) {
      smoke.push({ x: left + random(-5, 5), y: bottom + 8, time, side: random(-1, 1) });
      for (const [size, color] of [[9, 'black'], [8, 'orange'], [5, 'yellow'], [3, 'white']] as const)
        for (let down = 0; down < size * 2.6; down++) {
          const half = (size * (1 - down / (size * 2.6))) / 1.4 + random(0, 1);
          box(left - half, bottom + down, half * 2, 1, color);
        }
    }
    smoke = smoke.filter((puff) => time - puff.time < 1.3);
    for (const inside of [false, true])
      for (const { x: from, y: start, time: born, side } of smoke) {
        const age = time - born;
        disc(from + side * age * 34, Math.min(start + age * 24, y + height + 2), Math.max(1, 5 * Math.sin((age / 1.3) * Math.PI) + (inside ? 0 : 1)), inside ? 'white' : 'black');
      }
    if (time > 3.4 && time < 7.2) {
      const top = y + at.y - 14;
      context.strokeStyle = '#000';
      context.beginPath();
      for (const side of [-26, -9, 9, 26]) {
        context.moveTo(left + side, top);
        context.lineTo(left, y + at.y + 24);
      }
      context.stroke();
      for (let row = 0; row < 20; row++) {
        const half = Math.sqrt(1 - ((19 - row) / 20) ** 2) * 28;
        box(left - half - 1, top - 19 + row, half * 2 + 2, 1, 'black');
        for (let stripe = -2; stripe <= 2; stripe++) box(left + (stripe * half * 2) / 5 - half / 5, top - 19 + row, (half * 2) / 5, 1, stripe % 2 ? 'red' : 'white');
      }
    }
    return time < length;
  };
};
