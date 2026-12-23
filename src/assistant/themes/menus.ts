/** The Macintosh theme's menus. They're always there, but `macintosh.css` only shows them in that theme. */
export function startMenus(desk: HTMLElement, { undo, reset }: { undo(): void; reset(): void }) {
  const windows = () => [...desk.querySelectorAll<HTMLElement>('.window:not([hidden])')];
  const close = (win?: HTMLElement | null) => win?.querySelector<HTMLElement>('.close')!.click();
  const menus: Record<string, [label: string, act?: () => void][]> = {
    File: [
      ['Close', () => close(desk.querySelector<HTMLElement>('.window.front:not([hidden])'))],
      ['Close All', () => windows().forEach(close)],
      ['Print...', () => print()],
    ],
    Edit: [['Undo', undo]],
    View: [['as Desktop'], ['as Paper']],
    Special: [
      ['Clean Up', () => windows().forEach((win) => Object.assign(win.style, { left: '', top: '', translate: '' }))],
      ['Restart', reset],
    ],
  };

  const bar = Object.assign(document.createElement('div'), { className: 'mac-menus' });
  const shut = () => bar.querySelectorAll('details').forEach((menu) => (menu.open = false));
  for (const [title, items] of Object.entries(menus)) {
    const menu = document.createElement('details');
    menu.name = 'mac-menu'; // Only one is open at a time.
    const list = document.createElement('div');
    for (const [label, act] of items) {
      const item = Object.assign(document.createElement('button'), { type: 'button', textContent: label });
      if (label === 'as Desktop') item.className = 'checked';
      if (label === 'as Paper') item.dataset.modeTo = 'pages'; // `desktop.ts` does the switch.
      item.addEventListener('click', () => {
        shut();
        act?.();
      });
      list.append(item);
    }
    menu.append(Object.assign(document.createElement('summary'), { textContent: title }), list);
    // With one menu open, pointing at another opens that one.
    menu.addEventListener('pointerenter', () => {
      if (bar.querySelector('details[open]')) menu.open = true;
    });
    bar.append(menu);
  }
  document.querySelector('.menu .logo')!.after(bar);

  document.addEventListener('pointerdown', (event) => {
    if (!bar.contains(event.target as Node)) shut();
  });
  bar.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    bar.querySelector<HTMLElement>('details[open] summary')?.focus();
    shut();
  });
}
