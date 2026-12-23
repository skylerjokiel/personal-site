const HELP = `ls               see what's here
open <name>      open it in a window, e.g. open resume
launch <name>    go to the real site, e.g. launch linkedin
clear            clear the screen
exit             close the terminal`;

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
  const sites = [...items].filter(([, link]) => link.origin !== location.origin).map(([name]) => name);

  const print = (text: string) => {
    log.append(`${text}\n`);
    body.scrollTop = body.scrollHeight;
  };

  /** Finds an item by name, or by the start of one if only one matches. */
  function pick(name: string, from: string[]) {
    const wanted = slug(name.replace(/\.md$/, ''));
    if (from.includes(wanted)) return wanted;
    const matches = wanted ? from.filter((item) => item.startsWith(wanted)) : [];
    return matches.length === 1 ? matches[0] : undefined;
  }

  function open(name: string) {
    print(`Opening ${name}...`);
    (items.get(name) ?? posts.get(name))!.click();
  }

  function run(line: string) {
    const [command, ...rest] = line.split(/\s+/);
    const target = rest.join(' ');
    switch (command.toLowerCase()) {
      case 'help':
        return print(HELP);
      case 'ls':
        return print(`${[...items.keys()].join('  ')}\n\nPosts:\n${[...posts.keys()].map((post) => `  ${post}`).join('\n')}`);
      case 'open': {
        const name = pick(target, names);
        if (name) return open(name);
        return print(target ? `Can't find "${target}". Type ls to see what's here.` : 'Open what? Try open resume.');
      }
      case 'launch': {
        const name = pick(target, sites);
        if (!name) return print(`Launch works with: ${sites.join(', ')}.`);
        print(`Launching ${name} in a new tab...`);
        window.open(items.get(name)!.href, '_blank', 'noopener');
        return;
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
      // Finish a name, after open or launch.
      const [, start, typed] = input.value.match(/^(\s*(?:open|launch)\s+)?(.*)$/)!;
      const name = typed && pick(typed, start?.trim() === 'launch' ? sites : names);
      if (!name || name === typed) return;
      event.preventDefault();
      input.value = (start ?? '') + name;
    }
  });

  // Opening the window or clicking in it puts the cursor on the command line.
  win.addEventListener('focus', () => input.focus({ preventScroll: true }));
  body.addEventListener('click', () => {
    if (!getSelection()?.toString()) input.focus({ preventScroll: true });
  });
}
