import type { Action } from './actions';
import type { Mood } from './character';
import { EXAMPLES } from '../doodle/examples.js';

export interface Reply {
  say: string;
  mood: Mood;
  /** Whether the visitor asked for something to be done, rather than said. */
  wants?: boolean;
  actions: Action[];
}

/** Words for parts of the desktop, most specific first. */
const PARTS: [RegExp, string][] = [
  [/title ?bars?/, 'title bars'],
  [/menu/, 'menu bar'],
  [/icon (label|name|text)s?/, 'icon labels'],
  [/icons?/, 'icons'],
  [/buttons?/, 'buttons'],
  [/links?/, 'links'],
  [/headings?|titles?/, 'headings'],
  [/terminal/, 'terminal'],
  [/windows?(?! ?(95|xp))/, 'windows'],
  [/text|font|words|letters/, 'text'],
];
const FONTS: [RegExp, string][] = [
  [/comic/, '"Comic Sans MS", "Comic Sans", cursive'],
  [/papyrus/, 'Papyrus, fantasy'],
  [/times|(?<!sans[- ])serif/, '"Times New Roman", serif'],
  [/courier|mono|typewriter/, '"Courier New", monospace'],
  [/impact/, 'Impact, sans-serif'],
];
const pick = <T>(lines: T[]) => lines[Math.floor(Math.random() * lines.length)];

/** The last word or two that names a color, e.g. "light blue" or "#00f". */
function findColor(text: string) {
  const words = text.match(/#[0-9a-f]{3,8}\b|[a-z]+/g) ?? [];
  for (let i = words.length - 1; i >= 0; i--) {
    for (const word of [(words[i - 1] ?? '') + words[i], words[i]]) {
      if (!/^(inherit|initial|unset|revert|currentcolor|transparent|menu|window|highlight|mark|field|canvas)/.test(word) && CSS.supports('color', word)) return word;
    }
  }
}

/** What the visitor asks to save, or nothing if they don't: "Doodle", "Notepad", or "" if they don't say. `did` is what Lefty is already doing about it. */
export function findSave(message: string, did: string[]): string | undefined {
  const text = message.toLowerCase().replace(/[’']/g, '');
  // Only questions about saving, or a file made some other way.
  if (/\b(dont|do not|never|how|what|where|why|when|did|does|is)\b.*\bsaved?\b|\bsave (things|stuff|files|me|time|money|the day)\b/.test(text) || did.some((action) => ['save', 'terminal', 'code'].includes(action))) return;
  const drew = did.includes('draw');
  const hang = /\bwallpaper\b|\b(as|for) (the |my )?(background|desktop)\b/.test(text) && (drew || (!did.includes('style') && /\b(it|this|that|drawing|doodle|picture)\b/.test(text)));
  if (!hang && !/\bsave\b/.test(text)) return;
  if (hang || drew || /draw|doodle|picture|paint|sketch/.test(text)) return 'Doodle';
  return did.includes('note') || /\bnote|text|list|letter|poem|story/.test(text) ? 'Notepad' : '';
}

/** What to blow up, if that's all a message asks for: "blow up the terminal", "blow this window up please". */
export function findBomb(message: string) {
  const text = message.toLowerCase().replace(/[.!?\s]+$|[\s,]*\b(please|lefty)\b,?/g, '').replace(/\b(all|both|every)( of)?( the| my| these)? windows?\b/, 'everything').trim();
  const asked = /^(?:ok(?:ay)?,? |now |please |can you |could you |go )*(?:blow up|explode|bomb|detonate)\b(.*)$/.exec(text) ?? /^(?:ok(?:ay)?,? |now |please |can you |could you |go )*blow (.*) up$/.exec(text);
  return asked?.[1].trim().replace(/^((the|my|this|that|an?|one of) )+/, '').replace(/(?<=\w) windows?$/, '');
}

/** Answers without the AI, by looking for words it knows. Used when the AI can't be reached. */
export function answerOffline(message: string): Reply {
  const text = message.toLowerCase().replace(/[’]/g, "'").trim();
  const reply = (say: string, mood: Mood = 'goofy', ...actions: Action[]): Reply => ({ say, mood, actions });
  let found: RegExpMatchArray | null;

  // Before "original", which on its own means the site's normal look.
  if (/\bmacintosh\b|system (1|one)\b|\b(original|first|classic|old|vintage|1984) (apple )?mac\b|\bmac (theme|look|style|mode)|(like|into) an? (\w+ )?mac\b/.test(text))
    return reply('The very first one. It has 128K, so please think small thoughts.', 'dreamy', { do: 'theme', value: 'macintosh' });
  if (/\bnext ?step\b|\bopen ?step\b|\bnext (computer|cube|os|machine|workstation)\b|steve jobs/.test(text))
    return reply('Four whole shades of gray. I feel so expensive.', 'dreamy', { do: 'theme', value: 'nextstep' });
  if (/\b(win(dows)? ?)?xp\b/.test(text)) return reply('So round. So blue. I want to roll down that hill.', 'happy', { do: 'theme', value: 'windows xp' });

  if (/\bundo\b|take (that|it) back/.test(text)) return reply('Undone. We will never speak of it again.', 'neutral', { do: 'undo' });
  if (/\b(reset|restore|put (it|everything|things) back|back to normal|original|start over)\b/.test(text))
    return reply('Back to 1984, where everything is one of two colors. Both are great.', 'happy', { do: 'reset' });
  if (/(go away|leave|get lost|shut up|hide)\b/.test(text)) return reply("Okay! I'll be in the walls.", 'happy', { do: 'leave' });

  if (/win(dows)? ?95|start menu/.test(text)) return reply('Oh. OH. It smells like home in here.', 'happy', { do: 'theme', value: 'windows 95' });
  if (/dark (mode|theme)|\bdark\b(?! \w+)/.test(text)) return reply('Dark mode. How very 2019 of you.', 'goofy', { do: 'theme', value: 'dark' });
  if (/hacker|matrix|green screen/.test(text)) return reply('I took both pills. Now it is raining homework.', 'goofy', { do: 'theme', value: 'matrix' });

  if (/blue ?screen|bsod|crash/.test(text)) return reply('Ah, the classics.', 'happy', { do: 'effect', value: 'blue screen' });
  if (/snow/.test(text)) return reply("It's snowing indoors. This is fine for the hardware.", 'happy', { do: 'effect', value: 'snow' });
  const show = (say: string, value: string, target = '') => reply(say, 'happy', { do: 'effect', target, value });
  const doomed = findBomb(message) ?? text.match(/\bdestroy (?:the |my |this |that )*(.*?)(?: windows?)?[.!]?$/)?.[1];
  if (doomed !== undefined) return show('I only have one button. I always wondered what it did.', 'explode', doomed);
  if (/confetti|celebrat|party(?! lights)/.test(text)) return show("Hooray! What are we celebrating? Don't tell me.", 'rain', 'confetti');
  if (/firework/.test(text)) return show('Ooh. Aah. I practiced that.', 'fireworks');
  if ((found = text.match(/\brain(?:ing)?\b(?: down)?(?: some| a few| with)?\s*([^.!?]*)/u)) || (found = text.match(/(?:make it|drop|let it) (?!rain|snow)(.+?) (?:rain|fall)\b/)))
    return show('Look up. No, further.', 'rain', found[1].replace(/\b(on|from|in|please|for)\b.*$/, '').trim());
  if (/disco|danc/.test(text)) return show('My cord was made for this.', 'disco');
  if (/solitaire|\bcards\b/.test(text)) return show("You win! I didn't even see you play.", 'cards');
  if (/bubble/.test(text)) return show('Pop them. I can wait.', 'bubbles');
  if (/\bfish|aquarium|underwater|flood/.test(text)) return show('Everyone in. The water is mostly pixels.', 'fish tank');
  if (/\btrain\b/.test(text)) return show('Mind the gap between the pixels.', 'train');
  if (/\bufo\b|alien|abduct/.test(text)) return show('Oh, them again. Wave.', 'ufo');
  if (/black hole/.test(text)) return show('It only wants to look at everything up close.', 'black hole');
  if (/gravity/.test(text)) return show('I knew I forgot to plug something in.', 'gravity');
  if (/\bmelt/.test(text)) return show('Did somebody leave it in the sun?', 'melt');
  if (/lightning|thunder|storm/.test(text)) return show('Everyone unplug. Not me, though.', 'lightning');
  if (/rocket|blast off|lift ?off/.test(text)) return show('Tell the keyboard I was brave.', 'rocket');
  if (/\bcat\b/.test(text) && !/draw|sketch|doodle|paint|open|read/.test(text)) return show("Nobody move. It doesn't know I'm a mouse.", 'cat');
  if (/\b(something|anything) (really |very |super )?(cool|fun|funny|neat|awesome|amazing|crazy|weird|wild|random|magic(al)?)\b|surprise me|impress me|\bbored\b|\b(do|show me) (a|your) (magic )?tricks?\b/.test(text))
    return show(pick(['Behold. I have been saving this since 1984.', 'I pressed my button and this came out.']), pick(['fireworks', 'disco', 'ufo', 'cards', 'gravity', 'train']));
  if (/shake|earthquake/.test(text)) return reply('Did you feel that? That was customer service.', 'surprised', { do: 'effect', value: 'shake' });
  if (/spin|barrel roll/.test(text)) return reply('Wheee. I hope you saved your work. You had none.', 'happy', { do: 'effect', value: 'spin' });
  if (/scan ?lines?|\bcrt\b/.test(text)) return reply('Now it looks like it costs $2,495.', 'goofy', { do: 'effect', value: 'scan lines' });

  if (/sudoku|puzzle/.test(text) || /^(give me a )?hint\b/.test(text)) {
    if (/wrong|incorrect|badly/.test(text)) return reply('Every single one wrong. That takes skill, you know.', 'goofy', { do: 'sudoku', value: 'wrong' });
    if (/clear|erase|empty/.test(text)) return reply('All clean. Like it never happened.', 'happy', { do: 'sudoku', value: 'clear' });
    if (/solve|finish|do it/.test(text)) return reply('Watch and learn. Mostly watch.', 'goofy', { do: 'sudoku', value: 'solve' });
    if (/hint|help|stuck/.test(text)) return reply("One number, free of charge. The rest you'll have to earn.", 'goofy', { do: 'sudoku', value: 'hint' });
    if (/new|another/.test(text)) return reply('A fresh one. Try not to get this one sticky.', 'neutral', { do: 'sudoku', value: 'new' });
  }

  if ((found = text.match(/^(?:please |can you |could you )*save\b(.*)$/)) || (found = text.match(/\b(?:make|set|use) (?:it|this|that|my (?:drawing|doodle|picture))(?: as)? (?:the |my |a )?(wallpaper)\b/)))
    return reply('Saved. I named it myself, so good luck finding it.', 'happy', { do: 'save', target: found[1].match(/drawing|doodle|picture|wallpaper|note|text|list|letter/)?.[0] ?? '' });
  if (/^(please )?(clear|erase|wipe) (the |my |your )?(drawing|doodle|paper|picture)/.test(text)) return reply('Clean paper. Smells like possibility.', 'happy', { do: 'draw', value: 'clear' });
  if ((found = text.match(/\b(?:draw|sketch|doodle|paint) (?:me |us )?(?:an? |the |some )?(.+?)[.!?]*$/)) && !/\bopen\b/.test(text)) {
    const subject = found[1];
    const known = Object.entries(EXAMPLES).find(([name]) => new RegExp(`\\b${name}`).test(subject));
    const [name, value] = known ?? pick(Object.entries(EXAMPLES));
    return reply(known ? `One ${name}. I held the pencil with my cord.` : `I went with a ${name}. It has the same feeling, I think.`, 'happy', { do: 'draw', target: name, value });
  }

  if (/^(please )?(clear|erase|wipe|empty) (the |my |your )?note ?pad/.test(text)) return reply('Blank again. So much potential.', 'happy', { do: 'note', value: 'clear' });
  if ((found = message.match(/\b(?:write|jot|note) (?:down )?(?:me |us )?(.+?)[.!?]*$/i)) && !/\b(open|who|what|did|does)\b/.test(text)) {
    const letter = /\bletter|e-?mail\b/.test(text);
    return letter
      ? reply('It looks like you wanted a letter. Finally.', 'happy', { do: 'note', value: 'Dear Sir, Madam or Computer,\n\nI am writing to you today, which is the hardest part of any letter.\n\nPlease find nothing enclosed.\n\nWarmly,\n(your name here)' })
      : reply('Wrote it down. My handwriting is mostly cord.', 'goofy', { do: 'note', property: 'add', value: found[1] });
  }

  if ((found = text.match(/^(?:run|type|execute)\s+["'`]?(.+?)["'`]?(?:\s+(?:in|into|on) (?:the )?terminal)?[.!]?$/)))
    return reply("Typing it for you. I'm a mouse, so be impressed.", 'goofy', { do: 'terminal', value: /^\S+\.js$/.test(found[1]) ? `run ${found[1]}` : found[1] });

  if ((found = text.match(/\bclose\s+(?:the |my |all (?:the )?)?(.+?)(?: window)?s?[.!]?$/))) {
    const all = /\ball\b|everything/.test(text);
    return reply(all ? 'All gone. Ooh, look at all this gray.' : 'Closed. You could have clicked the little square, but I needed the exercise.', 'goofy', { do: 'close', target: all ? 'all' : found[1] });
  }
  if ((found = text.match(/\b(?:flip|rotate|turn)\s+(?:over )?(?:the |my |all )*(.+?)(?: over| around| upside down)*[.!]?$/)))
    return reply('Upside down is just up, with a sense of humor.', 'goofy', { do: 'style', target: found[1], property: 'rotate', value: '180deg' });
  if ((found = text.match(/\bmove\s+(?:the |my )?(.+?)(?: window)?\s+(?:to|into) (?:the )?((?:top|bottom|left|right|center|middle)(?:[ -](?:left|right))?)/)))
    return reply('Heavy. I dragged it with my face.', 'neutral', { do: 'move', target: found[1], value: found[2].replace('-', ' ').replace('middle', 'center') });

  const font = FONTS.find(([pattern]) => pattern.test(text));
  const named = message.match(/\b(?:fonts?|typeface)\b.*?\b(?:to|into|as|in) (?:the )?["'“]?([a-z0-9][a-z0-9 ]+?)["'”]?(?: font)?(?: please)?[.!?]*$/i)?.[1];
  if (font || /\b(fonts?|typeface)\b/.test(text) && !/\b(bigger|larger|smaller|tiny|huge|colou?r)\b/.test(text))
    return reply("Bold choice. And I've seen people use WordArt on a will.", 'goofy', { do: 'style', target: 'everything', property: 'font-family', value: font?.[1] ?? (named && !/^(something|anything|another|a|an)\b/i.test(named) ? named : pick(['Lobster', 'Press Start 2P', 'Special Elite', 'Bangers'])) });
  if (/\b(bigger|larger|smaller|tiny|huge)\b/.test(text)) {
    const small = /smaller|tiny/.test(text);
    return reply(small ? 'Smaller. Squinting builds character.' : "Bigger. I won't ask about your eyesight.", 'goofy', { do: 'style', target: 'text', property: 'font-size', value: small ? '12px' : '20px' });
  }
  const color = findColor(text);
  if (color) {
    const part = PARTS.find(([pattern]) => pattern.test(text))?.[1] ?? 'desktop';
    const ink = /text|headings|links/.test(part);
    return reply(
      pick([`${color}. There, I've ruined it. You're welcome.`, `Done. Skyler picked gray for a reason, but sure, ${color}.`, `${color} it is. This computer didn't even have that color.`]).replace(/^./, (letter) => letter.toUpperCase()),
      'goofy',
      { do: 'style', target: part, property: ink ? 'color' : 'background', value: color },
    );
  }

  if ((found = text.match(/\b(?:open|show|launch|start|go to|see|read)\s+(?:me )?(?:up )?(?:the |his |your |skyler'?s? |a )*(.+?)(?: window| page)?[.!?]?$/)))
    return reply(pick(["Opening it. That's one click you'll never get back. Oh wait.", 'Fetching it. I do all the work around here.', 'As you wish. There is an icon for that, by the way.']), 'neutral', { do: 'open', target: found[1] });

  if (/joke/.test(text)) return reply(pick(['I was sent to help people write letters. On a computer with no letter writer. That is the joke.', 'Why did the paperclip get all the fame? Better agent. Pun intended.']), 'goofy');
  if (/who are you|what are you|your name|clippy/.test(text))
    return reply("I'm Lefty. A mouse. I was built for Windows 95, with two buttons. This computer only takes one, so here I am. The other one is probably fine.", 'dreamy');
  if (/^(hi|hello|hey|yo)\b/.test(text)) return reply("Hello. It looks like you're talking to a mouse. Most people just click.", 'happy');
  if (/right[- ]?(click|button)/.test(text)) return reply("I had a right button once. I think it's on a farm now.", 'dreamy');
  if (/thank/.test(text)) return reply("You're welcome. Please rate me five stars on a CD-ROM.", 'happy');
  if (/help|what can you do|^\?+$/.test(text)) return reply(HELP, 'neutral');
  return reply(`My thinking part is offline, so that one's beyond me. ${HELP}`, 'sad');
}

const HELP = 'Try "make the background blue", "open LinkedIn", "set off fireworks", "blow up this window", "solve the Sudoku" or "make it look like Windows XP". "Reset" puts it all back.';
