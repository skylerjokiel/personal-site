import * as scenes from './scenes';
import { play, still, type Show } from './stage';
import * as tricks from './windows';

interface Room {
  desk: HTMLElement;
  /** Open windows, front first. */
  open(): HTMLElement[];
  close(win: HTMLElement): void;
}

/** What a request means when it isn't the exact name of an effect. */
const MEANINGS: [RegExp, string][] = [
  [/firework/i, 'fireworks'],
  [/explo|blow|bomb|detonat|dynamite|\bboom\b/i, 'explode'],
  [/disco|danc|party lights/i, 'disco'],
  [/solitaire|\bcards?\b/i, 'cards'],
  [/bubble/i, 'bubbles'],
  [/\bfish|aquarium|under ?water|flood/i, 'fish tank'],
  [/train|locomotive/i, 'train'],
  [/ufo|alien|saucer|abduct/i, 'ufo'],
  [/gravity/i, 'gravity'],
  [/black ?hole|vortex/i, 'black hole'],
  [/melt/i, 'melt'],
  [/lightning|thunder/i, 'lightning'],
  [/rocket|lift ?off|blast off/i, 'rocket'],
  [/confetti|rain|falling/i, 'rain'],
  [/\bcat\b/i, 'cat'],
];
/** The effect that some words are about, if any. */
export const meaning = (text: string) => MEANINGS.find(([words]) => words.test(text))?.[1];

/** Lefty's shows. Each plays once and cleans up after itself. */
export function createEffects({ desk, open, close }: Room) {
  const playing = new Map<string, () => void>();

  function start(name: string, show: Show, options: { poster?: number; trails?: boolean } = {}) {
    // The same one again starts over.
    playing.get(name)?.();
    const stop = play(desk, show, { ...options, done: () => playing.get(name) === stop && playing.delete(name) });
    playing.set(name, stop);
    return stop;
  }

  return {
    /** Starts an effect. `what` is what should rain, and `targets` are the windows it's for. Returns how to stop it, or nothing if it can't be done. */
    start(name: string, what = '', targets: HTMLElement[] = []): (() => void) | undefined {
      const windows = open();
      const icons = [...desk.querySelectorAll<HTMLElement>('.icons .icon:not([hidden])')];
      const target = targets[0] ?? windows[0];
      const everything = [...windows, ...icons];
      switch (name) {
        case 'fireworks':
          return start(name, scenes.fireworks, { poster: 2.2 });
        case 'rain':
          return start(`${name} ${what}`, scenes.rain(what), { poster: 4 });
        case 'cards':
          return start(name, scenes.cards, { poster: 3, trails: true });
        case 'bubbles':
          return start(name, scenes.bubbles, { poster: 6 });
        case 'disco':
          return start(name, scenes.disco(everything));
        case 'fish tank':
          return start(name, scenes.fishTank(everything), { poster: 5 });
        case 'train':
          return start(name, scenes.train, { poster: 4 });
        case 'cat':
          return start(name, scenes.cat);
        case 'lightning':
          return start(name, tricks.lightning(target), { poster: 0.9 });
        case 'explode': {
          if (!target) return;
          const doomed = targets.length ? targets : [target];
          if (still()) return doomed.forEach(close), () => {};
          const stops = doomed.map((win, index) => start(`${name} ${win.dataset.name}`, tricks.explode(win, () => close(win), index * 0.3)));
          return () => stops.forEach((stop) => stop());
        }
      }
      // The rest is all movement, so there's no still picture of it.
      if (still()) return () => {};
      switch (name) {
        case 'melt':
          return target && start(name, tricks.melt(target));
        case 'gravity':
          return start(name, tricks.gravity(everything));
        case 'black hole':
          return start(name, tricks.blackHole(everything));
        case 'ufo':
          return start(name, tricks.ufo(target ?? icons[0]));
        case 'rocket':
          return start(name, tricks.rocket(desk.querySelector('.helper .mouse')!));
      }
    },
    stop: () => [...playing.values()].forEach((stop) => stop()),
  };
}
