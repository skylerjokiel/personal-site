import './assistant.css';
import './themes/macintosh.css';
import './themes/matrix.css';
import './themes/nextstep.css';
import './themes/windows-95.css';
import './themes/windows-xp.css';
import { isLeftyKeys, isTerminalKeys, LEFTY_KEYS, onKeys } from '../scripts/keys';
import { createActions, type Action, type Desktop } from './actions';
import { createCharacter, type Mood } from './character';
import { hadAccident } from './code';
import { answerOffline, findBomb, findSave, type Reply } from './offline';
import { startMatrix } from './themes/matrix';
import { startMenus } from './themes/menus';
import { startResizing } from './themes/nextstep';

/** What Lefty says when a window comes to the front, once each, with things to tap in reply. */
const NUDGES: Record<string, [say: string, mood: Mood, ...chips: string[]]> = {
  '/resume': ["It looks like you're reading a resume. Would you like help being impressed?", 'happy', 'Sum it up for me', 'Close the resume'],
  '#terminal': ["It looks like you're about to type commands into a computer. On purpose. Want me to do it?", 'goofy', 'Run ls in the terminal'],
  '#sudoku': ["It looks like you're playing Sudoku. I already know the answer, but I'm being polite.", 'goofy', 'Give me a hint', 'Solve the Sudoku'],
  '/books': ['Careful, the top shelf is loose. I may have been climbing it.', 'goofy', 'Which one should I read?'],
  '#doodle': ["Ooh, paper. You draw something, or I will. I hold the pencil with my cord.", 'happy', 'Draw a cat', 'Draw a boat'],
  '#notepad': ["It looks like you're writing a letter. I have waited my whole life to say that.", 'happy', 'Write a letter for me', 'Write a poem about soup'],
  'https://www.linkedin.com/in/skylerjokiel/': ['Ah, LinkedIn. I have 0 connections, which is embarrassing for something with a cord.', 'dreamy', 'Close LinkedIn'],
};
/** What Lefty adds to that. */
const SHOWS: Record<string, [effect: string, about: string]> = { '/books': ['rain', 'books'] };
const STARTERS = ['What can you do?', 'Make the background blue', 'Make it look like Windows 95'];
const STORE = 'assistant';

interface Turn {
  role: 'user' | 'assistant';
  text: string;
}

/** What the assistant remembers while the tab is open. */
interface Memory {
  changes: Action[][];
  turns: Turn[];
  nudged: string[];
  style: string;
}

const OOPS = [
  "Oops. That didn't go as expected. In my head it was much more graceful.",
  'Oops. I pressed something. I only have the one button, so it was that one.',
  "Huh. That's not what the cloud told me would happen. Oops.",
  'Oops. Something fell off the page. Probably not an important something.',
];

export function startAssistant({ saved, refreshed, ...desktop }: Desktop & { saved?: unknown; refreshed: boolean }) {
  const { desk } = desktop;
  const home = desk.querySelector<HTMLElement>('.helper')!;
  const canvas = home.querySelector('canvas')!;
  const body = home.querySelector<HTMLButtonElement>('.mouse')!;
  const balloon = home.querySelector<HTMLElement>('.balloon')!;
  const words = home.querySelector<HTMLElement>('.words')!;
  const spoken = home.querySelector<HTMLElement>('.spoken')!;
  const chips = home.querySelector<HTMLElement>('.chips')!;
  const form = home.querySelector('form')!;
  const input = home.querySelector('input')!;
  const icon = desk.querySelector<HTMLElement>('.icon[href="#assistant"]')!;

  const memory = saved as Memory | undefined;
  const character = createCharacter(canvas);
  const actions = createActions(
    {
      ...desktop,
      restart() {
        desktop.restart();
        home.removeAttribute('style');
        place();
      },
    },
    memory?.changes,
  );
  const turns: Turn[] = memory?.turns ?? [];
  const nudged = new Set<string>(memory?.nudged);
  if (memory?.style) home.setAttribute('style', memory.style);
  let busy = false;
  /** Whether the visitor's attention is on the balloon. */
  let chatting = false;
  /** Whether the visitor is clicking or pressing something right now, and where that left the cursor. */
  let acting = false;
  let spot: HTMLElement | null = null;
  let typing = 0;
  let quietSince = performance.now();
  let met = remember();

  startMatrix();
  startResizing(desk);
  startMenus(desk, {
    undo: () => void (actions.undo() || say('Nothing to undo. You must be very careful.', 'dreamy')),
    reset: actions.reset,
  });

  function remember(value?: string) {
    try {
      if (value) localStorage.setItem(STORE, value);
      return localStorage.getItem(STORE);
    } catch {
      return null; // No saved choice.
    }
  }

  /** Shows the words a few letters at a time. Screen readers get them all at once. */
  function say(text: string, mood: Mood = 'neutral', options: string[] = []) {
    clearInterval(typing);
    wake();
    character.feel(mood);
    balloon.hidden = false;
    place();
    spoken.textContent = text;
    chips.replaceChildren(
      ...options.map((option) => {
        const chip = Object.assign(document.createElement('button'), { type: 'button', textContent: option });
        chip.addEventListener('click', () => void ask(option));
        return chip;
      }),
    );
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return void (words.textContent = text);
    // The rest of the text is there but invisible, so the balloon doesn't grow as it's typed.
    const rest = document.createElement('span');
    let at = 0;
    character.talk(true);
    typing = window.setInterval(() => {
      at = Math.min(text.length, at + 2);
      rest.textContent = text.slice(at);
      words.replaceChildren(text.slice(0, at), rest);
      if (at < text.length) return;
      clearInterval(typing);
      character.talk(false);
    }, 32);
  }

  function hush() {
    clearInterval(typing);
    character.talk(false);
    character.feel('neutral');
    balloon.hidden = true;
  }

  /** Opens the balloon toward the middle of the screen. */
  function place() {
    const box = home.getBoundingClientRect();
    home.classList.toggle('below', box.top < 330);
    home.classList.toggle('rightward', box.left < innerWidth / 2 - 90);
  }

  function wake() {
    quietSince = performance.now();
    if (!busy) character.act('idle');
  }

  function appear() {
    home.hidden = false;
    icon.hidden = true;
    remember('here');
    met = 'here';
    home.classList.remove('landed');
    void home.offsetWidth;
    home.classList.add('landed');
    setTimeout(() => character.play('wave'), 700);
  }

  async function leave() {
    remember('away');
    met = 'away';
    await new Promise((resolve) => setTimeout(resolve, 2600));
    if (met !== 'away') return;
    hush();
    home.hidden = true;
    icon.hidden = false;
  }

  async function think(message: string, more: Turn[] = []): Promise<Reply> {
    try {
      const response = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ turns: [...turns, ...more].slice(-10), desktop: actions.describe() }),
        signal: AbortSignal.timeout(28_000),
      });
      if (response.status === 429) return { say: 'Whoa, so many clicks. I only have the one button. Try me again in a minute.', mood: 'goofy', actions: [] };
      if (!response.ok) throw new Error(String(response.status));
      const reply = (await response.json()) as Reply;
      // It sometimes copies the notes about what it did, which are only for itself.
      return { ...reply, say: reply.say.replace(/\s*\[did:.*$/s, '') || 'Done.' };
    } catch {
      return answerOffline(message);
    }
  }

  /** Asks the AI again after a reply that didn't change anything. */
  async function retry(message: string, reply: Reply) {
    const tried = reply.actions.map((action) => [action.do, action.target, action.property, action.value?.slice(0, 80)].filter(Boolean).join(' ')).join('; ');
    const second = await think(message, [
      { role: 'assistant', text: `${reply.say} [did: ${tried || 'nothing'}]` },
      { role: 'user', text: `Nothing changed on the page. Do it with ${tried ? 'different' : 'some'} actions this time: ${message}` },
    ]);
    return second.actions.length ? second : reply;
  }

  async function ask(message: string) {
    message = message.trim().slice(0, 400);
    if (!message || busy) return;
    busy = true;
    form.classList.add('busy');
    chips.replaceChildren();
    clearInterval(typing);
    character.talk(false);
    character.feel('neutral');
    character.act('thinking');
    words.textContent = 'Hmm...';
    turns.push({ role: 'user', text: message });
    chatting = true;
    keepCursor();

    const started = performance.now();
    let reply = await think(message);
    // The AI sometimes says that it saved something without doing it.
    const unsaved = findSave(message, reply.actions.map((action) => action.do));
    if (unsaved !== undefined && (unsaved || actions.findSaver({ do: 'save' }))) reply.actions.push({ do: 'save', target: unsaved });
    if (reply.wants && !reply.actions.length) reply = await retry(message, reply);
    // Blowing something up always takes a bomb. The AI sometimes makes the window fade or fly off instead.
    const doomed = findBomb(message);
    if (doomed !== undefined && !reply.actions.some(({ target, property, value }) => /explode/i.test(`${target} ${property} ${value}`)) && (/^(it|all|everything|(all )?windows?)?$/.test(doomed) || actions.findWindow(doomed)))
      reply.actions = [{ do: 'effect', target: doomed === 'it' ? 'front' : doomed, value: 'explode' }];
    // Long enough to see the thinking, even when the answer is instant.
    await new Promise((resolve) => setTimeout(resolve, Math.max(0, 600 - (performance.now() - started))));

    say(reply.say, reply.mood);
    if (reply.actions.length) character.act('working');
    const run = () => actions.run(reply.actions, (action) => character.lookAt(subject(action)));
    let failed = await run();
    const oops = () => failed.some((action) => ['code', 'terminal'].includes(action.do)) && desktop.runner.broke();
    if (!oops() && reply.actions.length && failed.length === reply.actions.length) {
      // None of it worked, so think of another way.
      character.act('thinking');
      reply = await retry(message, reply);
      say(reply.say, reply.mood);
      character.act('working');
      failed = await run();
    }
    character.lookAt();
    busy = false;
    form.classList.remove('busy');
    wake();
    if (oops()) blunder();
    else if (failed.length) say(`${reply.say} Except part of that didn't work. Huh. Neat.`, 'dreamy');

    // Drawings, notes and code are long, and go along with what's on the desktop instead.
    const done = reply.actions.map((action) => `${failed.includes(action) ? 'FAILED ' : ''}${[action.do, action.target, action.property, ['draw', 'note', 'code'].includes(action.do) ? '' : action.value].filter(Boolean).join(' ')}`);
    turns.push({ role: 'assistant', text: reply.say + (done.length ? ` [did: ${done.join('; ')}]` : '') });
    if (reply.actions.some((action) => action.do === 'leave')) void leave();
    else keepCursor();
  }

  /** For when code goes wrong. */
  function blunder() {
    say(OOPS[Math.floor(Math.random() * OOPS.length)], 'surprised');
  }

  /** Puts the cursor back in the balloon, unless the visitor has moved on to something else. */
  function keepCursor() {
    if (chatting && !balloon.hidden && !home.hidden) input.focus({ preventScroll: true });
  }

  // Windows take the cursor as they open, some of them only once they've loaded. While the visitor is chatting,
  // hand it straight back, so that what they type never ends up in the wrong place. If they've gone on to
  // something else while Lefty works, leave them there.
  document.addEventListener('focusin', (event) => {
    if (home.contains(event.target as Node)) return;
    if (chatting) keepCursor();
    else if (busy && !acting && spot?.isConnected && !spot.contains(event.target as Node)) spot.focus({ preventScroll: true });
  });
  for (const kind of ['pointerdown', 'click', 'keydown'] as const) {
    addEventListener(
      kind,
      (event) => {
        if (!event.isTrusted) return;
        // Clicking elsewhere, or moving there with Tab or the terminal's shortcut, ends the chat.
        if (!(event instanceof KeyboardEvent)) chatting = home.contains(event.target as Node);
        else if (event.key === 'Tab' || isTerminalKeys(event)) chatting = false;
        acting = true;
        setTimeout(() => {
          acting = false;
          // Dragging a window by its title bar doesn't move the cursor there, but it counts.
          const win = event instanceof KeyboardEvent ? null : (event.target as Element).closest<HTMLElement>('.window:not([hidden])');
          spot = win && !win.contains(document.activeElement) ? win : (document.activeElement as HTMLElement | null);
        });
      },
      true,
    );
  }
  input.addEventListener('input', () => (chatting = true));

  /** The thing an action is about, for looking at. */
  function subject(action: Action) {
    if (action.do === 'effect' && /explode|melt|ufo/.test(`${action.value} ${action.target}`)) return actions.findWindow(action.target) ?? actions.findWindow('front');
    if (action.do === 'draw') return desk.querySelector('[data-name="#doodle"]') ?? undefined;
    if (action.do === 'note') return desk.querySelector('[data-name="#notepad"]') ?? undefined;
    if (action.do === 'save') return actions.findSaver(action);
    if (action.do === 'code') return actions.findWindow(action.target) ?? desk.querySelector('[data-name="#notepad"]') ?? undefined;
    if (action.do === 'terminal' || action.do === 'sudoku') return desk.querySelector(`[data-name="#${action.do}"]`) ?? undefined;
    return action.target ? actions.findWindow(action.target) : undefined;
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (busy) return;
    const message = input.value;
    input.value = '';
    void ask(message);
  });
  home.querySelector('.hush')!.addEventListener('click', () => {
    hush();
    body.focus({ preventScroll: true });
  });
  home.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !balloon.hidden) {
      hush();
      body.focus({ preventScroll: true });
    }
  });

  function greet() {
    say("You again. It looks like you're trying to use a website. Would you like help?", 'neutral', STARTERS);
    input.focus({ preventScroll: true });
  }

  // The icon is only there while Lefty isn't. It doesn't stand for a window, so keep the click from opening one.
  icon.hidden = met !== 'away';
  icon.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (home.hidden) {
      appear();
      say("Oh, hi! Was I gone? I was looking at a cloud.", 'happy', STARTERS);
    } else greet();
  });

  // The shortcut brings Lefty over to talk, or closes the balloon if the visitor is already in it.
  icon.title = body.title = LEFTY_KEYS;
  onKeys(isLeftyKeys, () => {
    if (!balloon.hidden && balloon.contains(document.activeElement)) {
      hush();
      body.focus({ preventScroll: true });
      return;
    }
    chatting = true;
    if (home.hidden || balloon.hidden) icon.click();
    input.focus({ preventScroll: true });
  });

  // Drag to move, or click to talk.
  let dragged = false;
  body.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    dragged = false;
    const box = home.getBoundingClientRect();
    const area = desk.getBoundingClientRect();
    const from = { x: event.clientX, y: event.clientY };
    body.setPointerCapture(event.pointerId);
    const drag = (event: PointerEvent) => {
      if (!dragged && Math.hypot(event.clientX - from.x, event.clientY - from.y) < 5) return;
      dragged = true;
      character.hold(true);
      home.style.right = `${Math.min(area.width - box.width, Math.max(0, area.right - box.right - event.clientX + from.x))}px`;
      home.style.bottom = `${Math.min(area.height - box.height, Math.max(0, area.bottom - box.bottom - event.clientY + from.y))}px`;
      place();
    };
    body.addEventListener('pointermove', drag);
    body.addEventListener(
      'lostpointercapture',
      () => {
        body.removeEventListener('pointermove', drag);
        character.hold(false);
        if (dragged) character.play('hop');
        wake();
      },
      { once: true },
    );
  });
  body.addEventListener('dragstart', (event) => event.preventDefault());
  body.addEventListener('click', () => {
    if (dragged) return void (dragged = false);
    character.play('poke');
    if (balloon.hidden) greet();
    else input.focus({ preventScroll: true });
  });

  addEventListener('pointermove', (event) => character.watch(event.clientX, event.clientY), { passive: true });
  home.addEventListener('pointerenter', wake);
  input.addEventListener('input', wake);
  setInterval(() => {
    if (busy || performance.now() - quietSince < 90_000) return;
    character.act('sleeping');
    // While Lefty is asleep, once.
    if (nudged.has('cat') || home.hidden || document.hidden) return;
    nudged.add('cat');
    actions.show('cat');
  }, 5000);

  // A visitor who solves the Sudoku without help gets a party.
  const sudoku = desk.querySelector<HTMLElement>('[data-name="#sudoku"]')!;
  let solved = sudoku.classList.contains('solved');
  new MutationObserver(() => {
    const before = solved;
    solved = sudoku.classList.contains('solved');
    if (!solved || before || busy || home.hidden) return;
    actions.show(Math.random() < 0.5 ? 'cards' : 'fireworks');
    say('You solved it! Without me! I am so proud and only a little bit unnecessary.', 'happy');
  }).observe(sudoku, { attributeFilter: ['class'] });

  // Comment on what's opened, but never over a conversation.
  let front = desk.querySelector<HTMLElement>('.window.front')?.dataset.name;
  new MutationObserver(() => {
    const name = desk.querySelector<HTMLElement>('.window.front')?.dataset.name;
    if (!name || name === front) return;
    front = name;
    const nudge = NUDGES[name];
    if (!nudge || nudged.has(name) || busy || home.hidden || !balloon.hidden) return;
    nudged.add(name);
    const [text, mood, ...options] = nudge;
    setTimeout(() => {
      if (!busy && !home.hidden && balloon.hidden && front === name) {
        say(text, mood, options);
        if (SHOWS[name]) actions.show(...SHOWS[name]);
      }
    }, 1200);
  }).observe(desk, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });

  if (met !== 'away') {
    const stranger = !met;
    const accident = hadAccident();
    setTimeout(() => {
      appear();
      if (accident) say("Oops. That didn't go as expected, so I turned the page off and on again. Let's never speak of it.", 'surprised');
      else if (stranger) say("Hi, I'm Lefty. I was built for Windows 95, with two buttons. Then I got shipped here. Need anything?", 'happy', STARTERS);
      else if (refreshed) say('Oh, you refreshed! I kept everything how you left it. If you want it back to normal, just ask me to reset it.', 'happy', ['Reset the page']);
    }, 1200);
  }

  return {
    blunder,
    catchUp: actions.catchUp,
    changed: () => actions.lasting().length > 0,
    state: (): Memory => ({ changes: actions.lasting(), turns: turns.slice(-10), nudged: [...nudged], style: home.getAttribute('style') ?? '' }),
  };
}
