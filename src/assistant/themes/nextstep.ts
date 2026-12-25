/** The size of the resize bar's two ends, which also change the width, and the smallest window. The bar itself is in `nextstep.css`. */
const CORNER = 28;
const SMALLEST = { width: 240, height: 120 };

/** The NeXTSTEP theme's resize bar, along the bottom of every window. */
export function startResizing(desk: HTMLElement) {
  desk.addEventListener('pointerdown', (event) => {
    const win = event.target as HTMLElement;
    // Everything else in a window covers it, so a press on the window itself is on the bar.
    if (document.documentElement.dataset.theme !== 'nextstep' || event.button !== 0 || !win.matches('.window:not(.rolled)')) return;
    const box = win.getBoundingClientRect();
    if (event.clientY < box.bottom - 12) return;
    event.preventDefault();
    win.setPointerCapture(event.pointerId);
    const side = event.clientX < box.left + CORNER ? -1 : event.clientX > box.right - CORNER ? 1 : 0;
    const left = parseFloat(getComputedStyle(win).left);
    const resize = ({ clientX, clientY }: PointerEvent) => {
      win.style.height = `${Math.max(SMALLEST.height, box.height + clientY - event.clientY)}px`;
      if (!side) return;
      const width = Math.max(SMALLEST.width, box.width + side * (clientX - event.clientX));
      win.style.width = `${width}px`;
      if (side < 0) win.style.left = `${left + box.width - width}px`;
    };
    win.addEventListener('pointermove', resize);
    win.addEventListener('lostpointercapture', () => win.removeEventListener('pointermove', resize), { once: true });
  });
}
