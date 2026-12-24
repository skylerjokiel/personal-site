import type { createRunner } from '../assistant/code';
import { isScript, type Files } from '../notepad/files';
import { createConsole } from './console';

/** Command + K on a Mac. Elsewhere Control + K, since the Windows key belongs to the system. */
const mac = /Mac|iPhone|iPad/.test(navigator.platform);
const SHORTCUT = `${mac ? 'Command' : 'Control'} + K`;

/** Leaves out `js` and `help -all` on purpose, so people can find them for themselves. */
const HELP = `ls             see what's here
open <name>    e.g. open resume, open linkedin
clear          clear the screen
exit           close the terminal`;

const ALL_HELP = `ls             see what's here
open <name>    e.g. open resume, open linkedin
open <url>     e.g. open https://example.com
man <command>  read the manual, e.g. man open
touch <file>   put a new file on the desktop
echo <text>    repeat something, or save it in a file
run <file>     run a JavaScript file on the desktop
rm <file>      delete a file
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
  touch: ['make a new file', 'touch <file>', "It shows up on the desktop, empty. Open it to write in it. A name that ends in .js makes a script, which you can run. Files last until you close the tab."],
  echo: [
    'repeat something, or save it in a file',
    'echo <text>\n  echo <text> > <file>\n  echo <text> >> <file>',
    'With > the text goes into a file on the desktop, in place of anything that was in it. With >> it goes below what was there. Text that has a > or quotes in it needs quotes around it.',
  ],
  run: ['run a JavaScript file', 'run <file>', 'For the .js files on the desktop, whether you or Lefty made them. They open in the notepad, where you can change them. Anything they log, and any mistakes, show up here.'],
  rm: ['delete a file', 'rm <file>', 'For good. There is no trash can.'],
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

/** Splits a command line into words as a real terminal does, with quotes, backslashes, and > or >> before a file's name. A quote without a partner is only an apostrophe. */
function parse(line: string) {
  const words: string[] = [];
  /** The file that the text goes in, if any, and whether it goes below what's there. */
  let into: { file: string; add: boolean } | undefined;
  let word: string | undefined;
  let naming = false;
  const finish = () => {
    if (word === undefined) return;
    if (naming) into!.file = word;
    else words.push(word);
    naming = false;
    word = undefined;
  };
  for (const [part, double, single, escaped] of line.matchAll(/\s+|>>?|"((?:\\[^]|[^"\\])*)"|'([^']*)'|\\([^])|[^]/g)) {
    if (/^\s/.test(part)) finish();
    else if (/^>/.test(part)) {
      finish();
      into = { file: '', add: part === '>>' };
      naming = true;
    } else word = (word ?? '') + (double?.replace(/\\(["\\])/g, '$1') ?? single ?? escaped ?? part);
  }
  finish();
  return { words, into };
}

/** A small command line for getting around the desktop. It opens the same links as the icons and lists, and runs the files on the desktop. */
export function startTerminal(win: HTMLElement, desk: HTMLElement, files: Files, runner: ReturnType<typeof createRunner>) {
  const body = win.querySelector<HTMLElement>('.body')!;
  const log = win.querySelector<HTMLElement>('[role=log]')!;
  const form = win.querySelector('form')!;
  const input = win.querySelector('textarea')!;
  const prompt = form.querySelector('span')!;
  /** Commands and JavaScript each have their own earlier lines to go back to. */
  const histories = { commands: [] as string[], js: [] as string[] };
  let history = histories.commands;
  let at = 0;
  let scripting = false;
  /** Whether a file has run. It may still have something to say later, so keep listening. */
  let ran = false;

  const slug = (text: string) => text.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const collect = (selector: string, name: (link: HTMLAnchorElement) => string) =>
    new Map([...desk.querySelectorAll<HTMLAnchorElement>(selector)].map((link) => [name(link), link]));
  const items = collect('.icons .icon:not([href^="#file:"])', (link) => slug(link.textContent!));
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
    else if (!ran) js.stop();
  }

  function put(line: string) {
    input.value = line;
    fit();
  }

  /** Makes room for all of what's typed. */
  function fit() {
    input.style.height = 'auto';
    if (input.scrollHeight) input.style.height = `${input.scrollHeight}px`;
    body.scrollTop = body.scrollHeight;
  }

  /** Finds an item by name, or by the start of one if only one matches. */
  function pick(name: string, from = [...names, ...files.names()]) {
    if (from.includes(name)) return name;
    const wanted = slug(name.replace(/\.md$/, ''));
    const matches = wanted ? from.filter((item) => slug(item).startsWith(wanted)) : [];
    return matches.find((item) => slug(item) === wanted) ?? (matches.length === 1 ? matches[0] : undefined);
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
    const link = items.get(name) ?? posts.get(name);
    if (!link) {
      print(`Opening ${name}...`);
      return void files.open(name);
    }
    if (link.origin !== location.origin) return browse(link.href);
    print(`Opening ${name}...`);
    link.click();
  }

  const scripts = () => files.names().filter(isScript);

  /** Turns what someone typed into the name of a file they can write to, or says why it can't be one. */
  function writable(typed: string) {
    const name = typed.replace(/^(\.\/)+/, '').trim();
    if (name.includes('/')) return void print(`Can't make "${typed}". Files go on the desktop, so leave out the folder.`);
    if (!name || /^(-|\.+$)/.test(name) || name.length > 60) return void print(`"${typed}" won't work as a name. Try one like notes.txt.`);
    if (items.has(slug(name)) || slug(name) === 'terminal') return void print(`${name} is already on the desktop, and it's not a file you can change.`);
    return files.find(name) ?? name;
  }

  function touch(line: string) {
    const { words } = parse(line);
    if (!words.length) return print("What should it be called? For example, try 'touch notes.txt'.");
    for (const word of words) {
      const name = writable(word);
      if (!name) continue;
      // The real one also only updates the time of a file that exists.
      if (files.find(name)) print(`${name} is already there.`);
      else {
        files.put(name, '');
        print(`Created ${name}.`);
      }
    }
  }

  function echo(line: string) {
    const { words, into } = parse(line);
    const text = words.join(' ');
    if (!into) return print(text);
    if (!into.file) return print(`Which file? For example, try 'echo "hello" > notes.txt'.`);
    const name = writable(into.file);
    if (!name) return;
    const isNew = !files.find(name);
    const before = into.add ? files.read(name) : '';
    files.put(name, `${before}${before && !before.endsWith('\n') ? '\n' : ''}${text}\n`);
    print(`${isNew ? 'Created' : into.add ? 'Added to' : 'Replaced what was in'} ${name}.`);
  }

  /** Runs a file. Returns whether it did something, as far as can be told right away. */
  async function execute(name: string) {
    ran = true;
    js.start();
    return runner.run(files.read(name), name);
  }

  /** Returns whether a file did something, and nothing for other commands. */
  function run(line: string): Promise<boolean> | boolean | void {
    const [command, ...rest] = line.split(/\s+/);
    const target = rest.join(' ');
    switch (command.toLowerCase()) {
      case 'help':
        return print(/^(-a|--?all)$/i.test(target) ? ALL_HELP : HELP);
      case 'man':
        return print(manual(target.toLowerCase()));
      case 'ls':
        return print([...items.keys(), ...files.names()].join('  '));
      case 'open': {
        const name = pick(target);
        if (name) return open(name);
        const url = address(target);
        if (url) return browse(url);
        return print(target ? `Can't find "${target}". Type ls to see what's here.` : 'Open what? Try open resume.');
      }
      case 'touch':
        return touch(line.slice(command.length));
      case 'echo':
        return echo(line.slice(command.length));
      case 'run':
      case 'node':
      case 'rm': {
        const deleting = command.toLowerCase() === 'rm';
        const name = pick(target, deleting ? files.names() : scripts());
        if (!name) {
          const text = !deleting && pick(target, files.names());
          if (text) print(`${text} isn't a script. Only files that end in .js can run.`);
          else print(target ? `There's no file called "${target}".` : `Which file? For example, try '${command} ${(deleting ? files.names() : scripts())[0] ?? 'something.js'}'.`);
          return false;
        }
        if (!deleting) return execute(name);
        files.remove(name);
        return print(`Deleted ${name}.`);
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
        const name = [...names, ...files.names()].find((item) => item === line || (slug(line) && slug(item) === slug(line)));
        return name ? open(name) : print(`Unknown command: ${command}. Type help for the list.`);
      }
    }
  }

  /** Set while the visitor presses Enter, which is the only way to run what's typed as JavaScript. A script such as Lefty can only run files. */
  let pressed = false;

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    void enter();
  });

  /** Does what's on the command line. Returns whether that worked, as far as can be told. */
  async function enter(line = input.value) {
    line = line.trim();
    // Without that key press this is a command, so go back to those first.
    if (scripting && line && !pressed) script(false);
    put('');
    print(`${prompt.textContent} ${line.replaceAll('\n', '\n    ')}`);
    if (!line) return true;
    history.push(line);
    at = history.length;
    if (!scripting) return (await run(line)) ?? true;
    if (/^\.?(exit|quit)(\(\))?;?$/.test(line)) script(false);
    else void js.run(line);
    return true;
  }

  input.addEventListener('input', fit);

  input.addEventListener('keydown', (event) => {
    const { key, shiftKey, isComposing, isTrusted, repeat } = event;
    const { value, selectionStart, selectionEnd } = input;
    if (key === 'Enter' && !isComposing && !(scripting && shiftKey)) {
      event.preventDefault();
      pressed = isTrusted && !repeat;
      form.requestSubmit();
      pressed = false;
    } else if ((key === 'ArrowUp' && !value.slice(0, selectionStart).includes('\n')) || (key === 'ArrowDown' && !value.slice(selectionEnd).includes('\n'))) {
      event.preventDefault();
      at = Math.min(history.length, Math.max(0, at + (key === 'ArrowUp' ? -1 : 1)));
      put(history[at] ?? '');
    } else if (scripting && key.toLowerCase() === 'd' && event.ctrlKey && !value) {
      event.preventDefault();
      print(`${prompt.textContent} exit`);
      script(false);
    } else if (key === 'Tab' && !shiftKey && value.trim()) {
      const line = scripting ? finishCode(value) : finishName(value);
      if (line === undefined) return;
      event.preventDefault();
      put(line);
    }
  });

  /** Finishes a name, after a command or on its own. */
  function finishName(line: string) {
    const [, start = '', wanted] = line.match(/^(\s*(?:open|run|node|rm)\s+)?([^]*)$/)!;
    const name = wanted && pick(wanted, /^\s*(run|node)\b/.test(start) ? scripts() : /^\s*rm\b/.test(start) ? files.names() : undefined);
    return name && name !== wanted ? start + name : undefined;
  }

  /** Finishes a JavaScript name, or lists the choices. Tab never leaves the line here. */
  function finishCode(line: string) {
    const found = js.complete(line);
    if (found?.line === line && found.choices.length > 1)
      print(found.choices.slice(0, 60).join('  ') + (found.choices.length > 60 ? '  …' : ''));
    return found?.line ?? line;
  }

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

  return { enter };
}
