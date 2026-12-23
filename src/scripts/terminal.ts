/** Command + K on a Mac. Elsewhere Control + K, since the Windows key belongs to the system. */
const mac = /Mac|iPhone|iPad/.test(navigator.platform);
const SHORTCUT = `${mac ? 'Command' : 'Control'} + K`;

/** Leaves out `help -all` on purpose, so people can find it for themselves. */
const HELP = `ls             see what's here
open <name>    e.g. open resume, open linkedin
clear          clear the screen
exit           close the terminal`;

const ALL_HELP = `ls             see what's here
open <name>    e.g. open resume, open linkedin
open <url>     e.g. open https://example.com
man <command>  read the manual, e.g. man open
clear          clear the screen
exit           close the terminal
help           show the short list

${SHORTCUT} opens and closes this window.`;

/** Manual pages: what the command does, how to type it, and any details. */
const MANUAL: Record<string, [does: string, usage: string, details?: string]> = {
  ls: ['list what is on the desktop', 'ls', 'Shows the icons, then the blog posts. Anything listed can be opened by name.'],
  open: [
    'open pages, posts and web addresses',
    'open <name>\n  open <url>',
    'Pages and posts open in a window. Other websites open in a new browser tab. The start of a name is enough if nothing else matches, and Tab fills in the rest.',
  ],
  man: ['read the manual', 'man <command>'],
  help: ['list the commands', 'help\n  help -all', 'Shows the main commands. Add -all, or -a, to see all of them.'],
  clear: ['clear the screen', 'clear'],
  exit: ['close the terminal', 'exit'],
};

function manual(command: string) {
  if (!command) return "What manual page do you want?\nFor example, try 'man man'.";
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
  const history: string[] = [];
  let at = 0;

  const slug = (text: string) => text.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const collect = (selector: string, name: (link: HTMLAnchorElement) => string) =>
    new Map([...desk.querySelectorAll<HTMLAnchorElement>(selector)].map((link) => [name(link), link]));
  const items = collect('.icon', (link) => slug(link.textContent!));
  items.delete('terminal');
  const posts = collect('[data-name="/blog"] .index a', (link) => link.pathname.split('/').pop()!);
  const names = [...items.keys(), ...posts.keys()];

  const print = (text: string) => {
    log.append(`${text}\n`);
    body.scrollTop = body.scrollHeight;
  };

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
        return print(`${[...items.keys()].join('  ')}\n\nPosts:\n${[...posts.keys()].map((post) => `  ${post}`).join('\n')}`);
      case 'open': {
        const name = pick(target);
        if (name) return open(name);
        const url = address(target);
        if (url) return browse(url);
        return print(target ? `Can't find "${target}". Type ls to see what's here.` : 'Open what? Try open resume.');
      }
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
    input.value = '';
    print(`> ${line}`);
    if (!line) return;
    history.push(line);
    at = history.length;
    run(line);
  });

  input.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      at = Math.min(history.length, Math.max(0, at + (event.key === 'ArrowUp' ? -1 : 1)));
      input.value = history[at] ?? '';
    } else if (event.key === 'Tab' && !event.shiftKey && input.value.trim()) {
      // Finish a name, after open or on its own.
      const [, start, typed] = input.value.match(/^(\s*open\s+)?(.*)$/)!;
      const name = typed && pick(typed);
      if (!name || name === typed) return;
      event.preventDefault();
      input.value = (start ?? '') + name;
    }
  });

  // The shortcut opens the terminal, brings it to the front, or closes it if it is already there.
  const icon = desk.querySelector<HTMLElement>('.icon[href="#terminal"]')!;
  icon.title = SHORTCUT;
  document.addEventListener('keydown', (event) => {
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
