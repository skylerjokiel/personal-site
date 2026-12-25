/** What the assistant can do. The AI in `api/assistant.js` picks from these, and `actions.ts` carries them out. */
export const MOODS = ['neutral', 'happy', 'goofy', 'dreamy', 'surprised', 'sad'];

export const ACTIONS = ['open', 'close', 'move', 'terminal', 'code', 'sudoku', 'draw', 'style', 'theme', 'effect', 'rewrite', 'note', 'save', 'undo', 'reset', 'leave'];

/** Parts of the desktop that can be restyled, as selectors. A window can also be named, e.g. `terminal`. */
export const PARTS = {
  desktop: 'body',
  everything: ':is(.desk, .menu) :not(.show, .helper, .helper *)',
  windows: '.desk .window',
  'title bars': '.desk .window .bar',
  titles: '.desk .window .title',
  headings: '.desk .body :is(h1, h2, h3)',
  text: '.desk .body',
  links: '.desk .body a',
  buttons: '.desk .button, .desk .pad button',
  icons: '.desk .icon .art',
  'icon labels': '.desk .icon span',
  'menu bar': 'body .menu',
};

/** CSS properties that can be changed. Nothing here can hide or remove things. */
export const PROPERTIES = [
  'background',
  'color',
  'font-family',
  'font-size',
  'font-weight',
  'font-style',
  'letter-spacing',
  'line-height',
  'text-align',
  'text-transform',
  'text-decoration',
  'text-shadow',
  'border-color',
  'border-width',
  'border-style',
  'border-radius',
  'box-shadow',
  'opacity',
  'filter',
  'rotate',
  'scale',
  'width',
  'height',
];

export const THEMES = ['original', 'windows 95', 'windows xp', 'macintosh', 'nextstep', 'dark', 'matrix'];
export const EFFECTS = [
  'shake',
  'spin',
  'snow',
  'scan lines',
  'blue screen',
  'fireworks',
  'rain',
  'explode',
  'disco',
  'cards',
  'bubbles',
  'fish tank',
  'train',
  'cat',
  'ufo',
  'gravity',
  'black hole',
  'melt',
  'lightning',
  'rocket',
  'stop',
];
export const PLACES = ['center', 'left', 'right', 'top left', 'top right', 'bottom left', 'bottom right', 'top', 'bottom'];
