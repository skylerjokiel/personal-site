import { forgetSession } from '../scripts/session';

/**
 * Runs the JavaScript files on the desktop, for the terminal's `run` command. Lefty writes them when no other action
 * fits, from the AI's answer to what the visitor asked in this tab, and the visitor can change them. The code never comes
 * from a link or the page, and a refresh keeps the files but never runs them again.
 */

/** How long a loop may hold up the page, in milliseconds, before it's stopped. */
const LONGEST = 1500;
/** More parts than this and the page is too full to use. */
const MOST_PARTS = 20_000;
/** How many late errors, such as one on every frame, before giving up on the page. */
const MOST_ERRORS = 5;
const KEY = 'oops';

const AsyncFunction = (async () => {}).constructor as new (...code: string[]) => (tick: () => void) => Promise<unknown>;
const wait = (time: number) => new Promise((resolve) => setTimeout(resolve, time));

/** `helper` is Lefty, and `trouble` is called if the code goes wrong later on. */
export function createRunner(helper: HTMLElement, trouble: () => void) {
  const vital = [helper, ...document.querySelectorAll('.desk, .menu, .icons')];
  let ran = false;
  let errors = 0;
  let broke = false;

  function broken() {
    const seen = helper.hidden || helper.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    return !seen || !vital.every((part) => part.isConnected) || document.getElementsByTagName('*').length > MOST_PARTS;
  }

  function check() {
    if (broken()) startOver(true);
  }

  function late() {
    errors++;
    if (errors >= MOST_ERRORS || broken()) startOver(true);
    else if (errors === 1) trouble();
  }

  /**
   * Starts watching what the code touches. The answer is whether all of it is out of sight, such as a button on the Paper
   * page. Code that touches nothing yet may be waiting for the pointer, so that doesn't count.
   */
  function watch() {
    const before = new Set(document.getAnimations());
    const records: MutationRecord[] = [];
    const observer = new MutationObserver((more) => void records.push(...more));
    observer.observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
    return () => {
      const changed = [...records, ...observer.takeRecords()].map(({ target }) => (target instanceof Element ? target : target.parentElement));
      observer.disconnect();
      const moved = document.getAnimations().filter((animation) => !before.has(animation)).map(({ effect }) => (effect instanceof KeyframeEffect ? effect.target : null));
      // Lefty talks and the terminal prints meanwhile, which isn't the code's doing.
      const touched = [...changed.filter((part) => !part?.closest('.helper, [data-name="#terminal"]')), ...moved].filter((part) => part !== null);
      return touched.length > 0 && !touched.some((part) => part.checkVisibility());
    };
  }

  return {
    ran: () => ran,
    /** Whether the last code went wrong, and didn't just change something that nobody can see. */
    broke: () => broke,
    /** Returns whether it did something, as far as can be told right away. */
    async run(script: string, name: string) {
      if (!ran) {
        ran = true;
        addEventListener('error', late);
        addEventListener('unhandledrejection', late);
        setInterval(check, 1000);
      }
      errors = 0;
      broke = false;
      const unseen = watch();
      let waiting = true;
      try {
        const work = new AsyncFunction('$tick', guard(script))(tick);
        work.catch((error) => {
          if (waiting) return;
          console.error(`${name}:`, error);
          late();
        });
        await Promise.race([work, wait(400)]);
        return !unseen();
      } catch (error) {
        broke = true;
        console.error(`${name}:`, error);
        return false;
      } finally {
        waiting = false;
        check();
      }
    },
  };
}

/** Loads the page again as it was on the first visit. After an accident, the files stay and Lefty has something to say about it. */
export function startOver(accident = false) {
  // The file that caused it stays, to see what went wrong.
  forgetSession(accident);
  try {
    if (accident) sessionStorage.setItem(KEY, 'yes');
  } catch {
    // Then it goes without saying.
  }
  location.reload();
}

/** Whether the page was just loaded again because of an accident. */
export function hadAccident() {
  try {
    const accident = sessionStorage.getItem(KEY) === 'yes';
    sessionStorage.removeItem(KEY);
    return accident;
  } catch {
    return false;
  }
}

/** Makes every loop check the time, since an endless one would freeze the tab. */
export function guard(script: string) {
  return script
    .replace(/\bwhile\s*\(/g, '$&$tick(), ')
    .replace(/\bfor\s*\((?:[^;()]|\((?:[^()]|\([^()]*\))*\))*;(\s*;)?/g, (start, empty) => (empty ? `${start.slice(0, -1)} !$tick();` : `${start} $tick(), `));
}

let since = 0;
/** Timers can't run during a loop, so the clock only starts over once the page gets a turn. */
function tick() {
  if (!since) {
    since = performance.now();
    setTimeout(() => (since = 0));
  } else if (performance.now() - since > LONGEST) throw new Error('A loop went on for too long.');
}
