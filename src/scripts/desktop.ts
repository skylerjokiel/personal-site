import { startTerminal } from './terminal';

/** Below this width windows stack in the page, so there is nothing to drag. */
const wide = matchMedia('(min-width: 1000px)');
const windows = [...document.querySelectorAll<HTMLElement>('.window')];
let top = 10;

const raise = (win: HTMLElement) => (win.style.zIndex = String(++top));

const terminal = startTerminal(document.getElementById('terminal')!, () => raise(document.getElementById('terminal')!));

for (const win of windows) {
  const bar = win.querySelector<HTMLElement>('.bar')!;
  let x = 0;
  let y = 0;

  win.addEventListener('pointerdown', () => raise(win));
  win.addEventListener('focusin', () => raise(win));
  win.querySelector('button.close')?.addEventListener('click', () => {
    if (win.id === 'terminal') terminal.close();
    else win.hidden = true;
  });

  // Double-clicking a title bar rolls the window up, as on an old Mac.
  bar.addEventListener('dblclick', (event) => {
    if (!(event.target as Element).closest('.close')) win.classList.toggle('rolled');
  });

  bar.addEventListener('pointerdown', (event) => {
    if (!wide.matches || event.button !== 0 || (event.target as Element).closest('.close')) return;
    event.preventDefault();
    bar.setPointerCapture(event.pointerId);
    const box = win.getBoundingClientRect();
    const from = { x: event.clientX - x, y: event.clientY - y };
    const limit = {
      left: x - box.left - box.width + 80,
      right: x + innerWidth - box.left - 80,
      top: y - box.top + 32,
      bottom: y + innerHeight - box.top - 30,
    };
    const move = (event: PointerEvent) => {
      x = Math.min(limit.right, Math.max(limit.left, event.clientX - from.x));
      y = Math.min(limit.bottom, Math.max(limit.top, event.clientY - from.y));
      win.style.translate = `${x}px ${y}px`;
    };
    bar.addEventListener('pointermove', move);
    bar.addEventListener('lostpointercapture', () => bar.removeEventListener('pointermove', move), { once: true });
  });
}

for (const button of document.querySelectorAll<HTMLElement>('[data-opens]')) {
  button.addEventListener('click', () => {
    const win = document.getElementById(button.dataset.opens!)!;
    win.classList.remove('rolled');
    if (win.id === 'terminal') terminal.open();
    win.hidden = false;
    raise(win);
    if (!wide.matches) win.scrollIntoView({ block: 'center' });
  });
}

const clock = document.getElementById('clock')!;
const tick = () => {
  const now = new Date();
  clock.textContent = `${now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }).replace(',', '')} ${now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
};
tick();
setInterval(tick, 10_000);
