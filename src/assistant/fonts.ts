/** Finds fonts by name for Lefty: ones the visitor's computer has, and otherwise from Google Fonts. */

/** Real fonts for the plain words that CSS allows, which look different on every computer or like no change at all. */
const KINDS: Record<string, string> = {
  serif: 'Playfair Display',
  'sans-serif': 'Poppins',
  sans: 'Poppins',
  monospace: 'Space Mono',
  mono: 'Space Mono',
  cursive: 'Pacifico',
  handwriting: 'Caveat',
  handwritten: 'Caveat',
  script: 'Pacifico',
  fantasy: 'Uncial Antiqua',
  pixel: 'Press Start 2P',
  'system-ui': 'Inter',
};
/** Close matches for well-known fonts that a computer may not have and Google doesn't offer. */
const TWINS: Record<string, string> = {
  'comic sans ms': 'Comic Neue',
  papyrus: 'Metamorphous',
  'times new roman': 'Tinos',
  times: 'Tinos',
  georgia: 'Gelasio',
  garamond: 'EB Garamond',
  arial: 'Arimo',
  helvetica: 'Arimo',
  'helvetica neue': 'Arimo',
  futura: 'Jost',
  impact: 'Anton',
  'courier new': 'Cousine',
  courier: 'Courier Prime',
  'brush script mt': 'Pacifico',
  'old english text mt': 'UnifrakturMaguntia',
};
/** Other names for the same font. */
const NAMES: Record<string, string> = { 'comic sans': 'Comic Sans MS', 'times roman': 'Times New Roman', 'brush script': 'Brush Script MT', 'old english': 'Old English Text MT', chicago: 'ChicagoFLF' };

const quiet = <T>(promise: Promise<T>, time: number) => Promise.race([promise.catch(() => undefined), new Promise<undefined>((resolve) => setTimeout(resolve, time))]);

/** Whether the computer has a font: text in it then has another width than in at least one of the plain fonts. */
function installed(name: string) {
  const context = document.createElement('canvas').getContext('2d')!;
  const width = (font: string) => {
    context.font = `72px ${font}`;
    return context.measureText('mmmMWWli10&@ Lefty').width;
  };
  return ['monospace', 'serif', 'sans-serif'].some((plain) => width(`"${name}", ${plain}`) !== width(plain));
}

/** Google's names are exact about capitals: "Press Start 2P", "IBM Plex Mono", "VT323". */
function spellings(name: string) {
  const title = name.toLowerCase().replace(/(?<=^|[ -])[a-z]/g, (letter) => letter.toUpperCase());
  const short = title.replace(/\b(\w*\d\w*|Ibm|Eb|Dm|Pt|Vt|Gfs|Im|Sc|Stix)\b/g, (word) => word.toUpperCase());
  return [...new Set([name, short, title])];
}

const asked = new Map<string, Promise<boolean>>();
/** Gets a font from Google Fonts, and says whether there is one by that exact name. */
function download(name: string) {
  let found = asked.get(name);
  if (!found) {
    found = new Promise<boolean>((resolve) => {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      // This older address skips the weights that a font doesn't have. The newer one refuses the whole font.
      link.href = `https://fonts.googleapis.com/css?family=${encodeURIComponent(name)}:400,700,400italic&display=swap`;
      link.onload = () => resolve(true);
      link.onerror = () => {
        link.remove();
        asked.delete(name);
        resolve(false);
      };
      document.head.append(link);
    }).then(async (listed) => {
      if (listed) await quiet(document.fonts.load(`16px "${name}"`), 4000);
      return listed;
    });
    asked.set(name, found);
  }
  return found;
}

const clean = (name: string) => name.trim().replace(/^["']|["']$/g, '').trim();
const stack = (name: string) => `"${name}", ${/mono|courier|code|consol|cousine|vt323/i.test(name) ? 'monospace' : 'sans-serif'}`;

async function find(wanted: string) {
  const name = NAMES[wanted.toLowerCase()] ?? KINDS[wanted.toLowerCase()] ?? wanted;
  // Names only, since this goes into an address and a style.
  if (!/^[a-z0-9][a-z0-9 &+-]{1,40}$/i.test(name)) return;
  if (name === 'ChicagoFLF' || installed(name)) return name;
  const twin = TWINS[name.toLowerCase()];
  for (const spelling of twin ? [twin] : spellings(name)) if (await quiet(download(spelling), 6000)) return spelling;
}

/** Turns a list of fonts into one that is sure to show, with the first one that can be found. */
export async function findFont(value: string) {
  for (const wanted of value.split(',').slice(0, 5).map(clean)) {
    const name = await find(wanted);
    if (name) return stack(name);
  }
}

/** After a refresh, gets a font from `findFont` again. The words change over to it once it's there. */
export function fetchFont(value: string) {
  const name = clean(value.split(',')[0]);
  if (name !== 'ChicagoFLF' && /^[a-z0-9][a-z0-9 &+-]+$/i.test(name) && !installed(name)) void download(name);
}
