import { createConsole, NEW_LINE } from './console';

/** Command + K on a Mac. Elsewhere Control + K, since the Windows key belongs to the system. */
const mac = /Mac|iPhone|iPad/.test(navigator.platform);
const SHORTCUT = `${mac ? 'Command' : 'Control'} + K`;

/** Leaves out `help -all` on purpose, so people can find it for themselves. */
const HELP = `ls             see what's here
open <name>    e.g. open resume, open linkedin
js             a JavaScript console
clear          clear the screen
exit           close the terminal`;

const ALL_HELP = `ls             see what's here
open <name>    e.g. open resume, open linkedin
open <url>     e.g. open https://example.com
man <command>  read the manual, e.g. man open
js             a JavaScript console, also called console
clear          clear the screen
exit           close the terminal
help           show the short list

${SHORTCUT} opens and closes this window.`;

/** Manual pages: what the command does, how to type it, and any details. */
const MANUAL: Record<string, [does: string, usage: string, details?: string]> = {
  ls: ['list what is on the desktop', 'ls', 'Anything listed can be opened by name.'],
  open: [
    'open pages, posts and web addresses',
    'open <name>\n  open <url>',
    'Pages and posts open in a window. Other websites open in a new browser tab. The start of a name is enough if nothing else matches, and Tab fills in the rest.',
  ],
  man: ['read the manual', 'man <command>'],
  js: [
    'run JavaScript on this page',
    'js\n  exit',
    "Like the console in a browser's developer tools. It only affects this tab, and a refresh undoes most things. Up and Down go through what you typed, Tab finishes a name, and Shift + Enter starts a new line. $(), $$(), $_ and await work too. Type exit or press Control + D to leave.",
  ],
  help: ['list the commands', 'help\n  help -all', 'Shows the main commands. Add -all, or -a, to see all of them.'],
  clear: ['clear the screen', 'clear'],
  exit: ['close the terminal', 'exit'],
};

function manual(command: string) {
  if (!command) return "What manual page do you want?\nFor example, try 'man man'.";
  if (command === 'console') command = 'js';
  if (!Object.hasOwn(MANUAL, command)) return `No manual entry for ${command}`;
  const [does, usage, details] = MANUAL[command];
  return `NAME\n  ${command} - ${does}\n\nUSAGE\n  ${usage}${details ? `\n\nDESCRIPTION\n  ${details}` : ''}`;
}

/** A small command line for getting around the desktop. It opens the same links as the icons and lists. */
export function startTerminal(win: HTMLElement, desk: HTMLElement) {
  const body = win.querySelector<HTMLElement>('.body')!;
  const log = win.querySelector<HTMLElement>('[role=log]')!;
  const form = win.querySelector('form')!;
  const input = win.querySelector('input')!;
  const prompt = form.querySelector('span')!;
  /** Commands and JavaScript each have their own earlier lines to go back to. */
  const histories = { commands: [] as string[], js: [] as string[] };
  let history = histories.commands;
  let at = 0;
  let scripting = false;
  /** What the visitor typed themselves. It differs from what's in the box if a script, such as Lefty, wrote there. */
  let typed = '';

  const slug = (text: string) => text.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const collect = (selector: string, name: (link: HTMLAnchorElement) => string) =>
    new Map([...desk.querySelectorAll<HTMLAnchorElement>(selector)].map((link) => [name(link), link]));
  const items = collect('.icons .icon', (link) => slug(link.textContent!));
  items.delete('terminal');
  const posts = collect('[data-name="/blog"] .index a', (link) => link.pathname.split('/').pop()!);
  const names = [...items.keys(), ...posts.keys()];

  const print = (text: string) => {
    log.append(`${text}\n`);
    body.scrollTop = body.scrollHeight;
  };

  const js = createConsole(print, () => log.replaceChildren());

  /** Switches between commands and JavaScript. */
  function script(on: boolean) {
    scripting = on;
    history = on ? histories.js : histories.commands;
    at = history.length;
    prompt.textContent = on ? 'js>' : '>';
    input.setAttribute('aria-label', on ? 'JavaScript' : 'Command');
    if (on) js.start();
    else js.stop();
  }

  /** Changes the line for the visitor, such as when they go back to an earlier one. */
  function put(line: string) {
    input.value = typed = line;
  }

  /** Finds an item by name, or by the start of one if only one matches. */
  function pick(name: string) {
    const wanted = slug(name.replace(/\.md$/, ''));
    if (names.includes(wanted)) return wanted;
    const matches = wanted ? names.filter((item) => item.startsWith(wanted)) : [];
    return matches.length === 1 ? matches[0] : undefined;
  }

  /** A web address, with or without https:// in front. */
  function address(text: string) {
    const full = /^https?:\/\//i.test(text) ? text : /^[\w-]+(\.[\w-]+)+([/?#]\S*)?$/.test(text) ? `https://${text}` : '';
    return URL.canParse(full) ? new URL(full).href : undefined;
  }

  function browse(url: string) {
    print(`Opening ${url} in a new tab...`);
    window.open(url, '_blank', 'noopener');
  }

  /** Things on this site open in a window. My pages on other sites open for real, as `open` does on a Mac. */
  function open(name: string) {
    const link = (items.get(name) ?? posts.get(name))!;
    if (link.origin !== location.origin) return browse(link.href);
    print(`Opening ${name}...`);
    link.click();
  }

  function run(line: string) {
    const [command, ...rest] = line.split(/\s+/);
    const target = rest.join(' ');
    switch (command.toLowerCase()) {
      case 'help':
        return print(/^(-a|--?all)$/i.test(target) ? ALL_HELP : HELP);
      case 'man':
        return print(manual(target.toLowerCase()));
      case 'ls':
        return print([...items.keys()].join('  '));
      case 'open': {
        const name = pick(target);
        if (name) return open(name);
        const url = address(target);
        if (url) return browse(url);
        return print(target ? `Can't find "${target}". Type ls to see what's here.` : 'Open what? Try open resume.');
      }
      case 'js':
      case 'console':
        script(true);
        return print('JavaScript runs on this page, in this tab only. Type exit to go back.');
      case 'clear':
        return log.replaceChildren();
      case 'exit':
        return win.querySelector<HTMLElement>('.close')!.click();
      default: {
        // A name on its own opens it too.
        const name = names.find((item) => item === slug(line));
        return name ? open(name) : print(`Unknown command: ${command}. Type help for the list.`);
      }
    }
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const line = input.value.trim();
    // Only run JavaScript that the visitor typed. Anything else is a command, so go back to those first.
    if (scripting && input.value !== typed) script(false);
    put('');
    print(`${prompt.textContent} ${line.replaceAll(NEW_LINE, '\n    ')}`);
    if (!line) return;
    history.push(line);
    at = history.length;
    if (!scripting) return run(line);
    if (/^\.?(exit|quit)(\(\))?;?$/.test(line)) script(false);
    else void js.run(line);
  });

  // Follow the visitor's own typing, unless it adds to something a script wrote.
  let own = true;
  input.addEventListener('beforeinput', () => {
    own = input.value === typed;
  });
  input.addEventListener('input', (event) => {
    if (event.isTrusted && (own || !input.value)) typed = input.value;
  });

  /** Adds text where the cursor is. */
  function insert(text: string) {
    if (input.value !== typed) return;
    input.setRangeText(text, input.selectionStart!, input.selectionEnd!, 'end');
    typed = input.value;
  }

  // The box can't hold line breaks, so show them as a sign instead of losing them.
  input.addEventListener('paste', (event) => {
    const text = event.clipboardData?.getData('text/plain').trim() ?? '';
    if (!scripting || !event.isTrusted || !/[\r\n]/.test(text)) return;
    event.preventDefault();
    insert(text.replace(/\r\n?|\n/g, NEW_LINE));
  });

  /** The keys that only the JavaScript console has. Returns whether it used this one. */
  function scriptKey(event: KeyboardEvent) {
    if (event.key === 'Enter' && event.shiftKey) insert(NEW_LINE);
    else if (event.key.toLowerCase() === 'd' && event.ctrlKey && !input.value) {
      print(`${prompt.textContent} exit`);
      script(false);
    } else if (event.key === 'Tab' && !event.shiftKey && input.value.trim()) {
      const found = input.value === typed ? js.complete(typed) : undefined;
      if (found && found.line === typed && found.choices.length > 1)
        print(found.choices.slice(0, 60).join('  ') + (found.choices.length > 60 ? '  …' : ''));
      if (found) put(found.line);
    } else return false;
    return true;
  }

  input.addEventListener('keydown', (event) => {
    if (scripting && event.isTrusted && scriptKey(event)) return event.preventDefault();
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      at = Math.min(history.length, Math.max(0, at + (event.key === 'ArrowUp' ? -1 : 1)));
      put(history[at] ?? '');
    } else if (event.key === 'Tab' && !event.shiftKey && input.value.trim()) {
      // Finish a name, after open or on its own.
      const [, start, wanted] = input.value.match(/^(\s*open\s+)?(.*)$/)!;
      const name = wanted && pick(wanted);
      if (!name || name === wanted) return;
      event.preventDefault();
      put((start ?? '') + name);
    }
  });

  // The shortcut opens the terminal, brings it to the front, or closes it if it is already there.
  const icon = desk.querySelector<HTMLElement>('.icon[href="#terminal"]')!;
  icon.title = SHORTCUT;
  document.addEventListener('keydown', (event) => {
    if (document.documentElement.dataset.mode !== 'windows') return;
    if (event.key.toLowerCase() !== 'k' || event.altKey || event.shiftKey) return;
    if (mac ? !event.metaKey || event.ctrlKey : !event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    if (event.repeat) return;
    if (!win.hidden && win.classList.contains('front')) win.querySelector<HTMLElement>('.close')!.click();
    else icon.click();
  });

  // Opening the window or clicking in it puts the cursor on the command line.
  win.addEventListener('focus', () => input.focus({ preventScroll: true }));
  body.addEventListener('click', () => {
    if (!getSelection()?.toString()) input.focus({ preventScroll: true });
  });
}
