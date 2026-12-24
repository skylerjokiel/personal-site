/** Command on a Mac. Elsewhere Control, since the Windows key belongs to the system. */
const mac = /Mac|iPhone|iPad/.test(navigator.platform);

/** The keyboard shortcuts, as shown to visitors. */
export const LEFTY_KEYS = `${mac ? 'Command' : 'Control'} + K`;
export const TERMINAL_KEYS = `${mac ? 'Command' : 'Control'} + Shift + K`;

const isK = (event: KeyboardEvent) => event.key.toLowerCase() === 'k' && !event.altKey && (mac ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey);
export const isLeftyKeys = (event: KeyboardEvent) => isK(event) && !event.shiftKey;
export const isTerminalKeys = (event: KeyboardEvent) => isK(event) && event.shiftKey;

/** Runs `action` when the visitor presses the shortcut in Desktop mode, once however long it's held. */
export function onKeys(matches: (event: KeyboardEvent) => boolean, action: () => void) {
  document.addEventListener('keydown', (event) => {
    if (document.documentElement.dataset.mode !== 'windows' || !matches(event)) return;
    event.preventDefault();
    if (!event.repeat) action();
  });
}
