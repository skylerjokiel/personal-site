type Item = [label: string, act?: () => void];
/** What a menu holds, or what it does if it's a single command. */
type Menus = Record<string, Item[] | (() => void)>;

/** The menus of the Macintosh and NeXTSTEP themes. They're always there, but each only shows in its own theme; see `macintosh.css` and `nextstep.css`. */
export function startMenus(desk: HTMLElement, { undo, reset }: { undo(): void; reset(): void }) {
  const windows = () => [...desk.querySelectorAll<HTMLElement>('.window:not([hidden])')];
  const close = (win?: HTMLElement | null) => win?.querySelector<HTMLElement>('.close')!.click();
  const open = (name: string) => desk.querySelector<HTMLElement>(`.icons [href="${name}"]`)!.click();
  const closing: Item[] = [
    ['Close', () => close(desk.querySelector<HTMLElement>('.window.front:not([hidden])'))],
    ['Close All', () => windows().forEach(close)],
  ];
  const view: Item[] = [['as Desktop'], ['as Paper']];
  const cleanUp: Item = ['Clean Up', () => windows().forEach((win) => Object.assign(win.style, { left: '', top: '', width: '', height: '', translate: '' }))];
  const logo = document.querySelector('.menu .logo')!;

  logo.after(
    build('mac-menus', {
      File: [...closing, ['Print...', () => print()]],
      Edit: [['Undo', undo]],
      View: view,
      Special: [cleanUp, ['Restart', reset]],
    }),
    build('next-menus', {
      Info: [
        ['About Skyler', () => open('/about')],
        ['Ask Lefty', () => open('#assistant')],
      ],
      File: closing,
      Edit: [['Undo', undo]],
      View: view,
      Windows: [cleanUp],
      'Print...': () => print(),
      'Log Out': reset,
    }),
  );
}

function build(className: string, menus: Menus) {
  const bar = Object.assign(document.createElement('div'), { className });
  const shut = () => bar.querySelectorAll('details').forEach((menu) => (menu.open = false));
  const button = (label: string, act?: () => void) => {
    const item = Object.assign(document.createElement('button'), { type: 'button', textContent: label });
    if (label === 'as Desktop') item.className = 'checked';
    if (label === 'as Paper') item.dataset.modeTo = 'pages'; // `desktop.ts` does the switch.
    item.addEventListener('click', () => {
      shut();
      act?.();
    });
    return item;
  };
  for (const [title, items] of Object.entries(menus)) {
    if (typeof items === 'function') {
      bar.append(button(title, items));
      continue;
    }
    const menu = document.createElement('details');
    menu.name = className; // Only one is open at a time.
    const list = document.createElement('div');
    list.dataset.title = title;
    list.append(...items.map(([label, act]) => button(label, act)));
    menu.append(Object.assign(document.createElement('summary'), { textContent: title }), list);
    // With one menu open, pointing at another opens that one.
    menu.addEventListener('pointerenter', () => {
      if (bar.querySelector('details[open]')) menu.open = true;
    });
    bar.append(menu);
  }

  document.addEventListener('pointerdown', (event) => {
    if (!bar.contains(event.target as Node)) shut();
  });
  bar.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    bar.querySelector<HTMLElement>('details[open] summary')?.focus();
    shut();
  });
  return bar;
}
