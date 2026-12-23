/**
 * The terminal's JavaScript console, like the one in a browser's developer tools. What is typed runs in this tab, on
 * the real page. `terminal.ts` only passes on code that the visitor typed or pasted themselves.
 */

/** Stands for a new line, since the command line is a single one. */
export const NEW_LINE = '↵';

const METHODS = ['log', 'info', 'debug', 'warn', 'error', 'dir', 'table', 'assert', 'trace', 'clear'] as const;
const AsyncFunction = (async () => {}).constructor as new (code: string) => () => Promise<unknown>;
const scope = globalThis as unknown as Record<string, unknown>;

export function createConsole(print: (text: string) => void, clear: () => void) {
  /** Puts everything back. Only set while the console is open. */
  let stop: (() => void) | undefined;

  const fail = (error: unknown) => print(`Uncaught ${inspect(error)}`);

  function start() {
    if (stop) return;
    const undo: (() => void)[] = [];

    // Show the page's own console messages too, and still send them to the real console.
    const target = console as unknown as Record<string, (...args: unknown[]) => void>;
    for (const method of METHODS) {
      const original = target[method];
      const wrapped = (...args: unknown[]) => {
        original.apply(console, args);
        try {
          if (method === 'clear') clear();
          else if (method !== 'assert') print(message(method, args));
          else if (!args[0]) print(`Assertion failed${args.length > 1 ? `: ${format(args.slice(1))}` : ''}`);
        } catch {
          // Whatever it was, it can't be shown. Never break the code that logged it.
        }
      };
      target[method] = wrapped;
      undo.push(() => {
        if (target[method] === wrapped) target[method] = original;
      });
    }

    // The shortcuts that developer tools have, unless the page already uses the name.
    const helpers: Record<string, unknown> = {
      $: (selector: string, from: ParentNode = document) => from.querySelector(selector),
      $$: (selector: string, from: ParentNode = document) => [...from.querySelectorAll(selector)],
      $_: undefined,
      clear,
    };
    for (const [name, value] of Object.entries(helpers)) {
      if (name in globalThis) continue;
      Object.defineProperty(globalThis, name, { value, writable: true, configurable: true });
      undo.push(() => delete scope[name]);
    }

    const onError = (event: ErrorEvent) => (event.error == null ? print(event.message) : fail(event.error));
    const onRejection = (event: PromiseRejectionEvent) => print(`Uncaught (in promise) ${inspect(event.reason)}`);
    addEventListener('error', onError);
    addEventListener('unhandledrejection', onRejection);
    undo.push(() => {
      removeEventListener('error', onError);
      removeEventListener('unhandledrejection', onRejection);
    });

    stop = () => {
      undo.forEach((step) => step());
      stop = undefined;
    };
  }

  async function run(line: string) {
    try {
      const result = await evaluate(line.replaceAll(NEW_LINE, '\n'));
      if (!stop) return; // Left before it finished.
      if (result.value !== undefined) scope.$_ = result.value;
      print(`< ${inspect(result.value)}`);
    } catch (error) {
      if (stop) fail(error);
    }
  }

  return { start, stop: () => stop?.(), run, complete };
}

/** Runs code and gives its last value. The value is wrapped so that a promise is shown as one, not waited for. */
async function evaluate(code: string): Promise<{ value: unknown }> {
  const { text, last, waits } = prepare(code);
  if (waits) {
    let mistake: unknown;
    // Only a function can wait, so return the last statement if it has a value.
    for (const body of [`${text.slice(0, last)}\nreturn (${text.slice(last).replace(/[;\s]+$/, '')}\n)`, text]) {
      let waiting;
      try {
        waiting = new AsyncFunction(body);
      } catch (error) {
        mistake = error;
        continue;
      }
      return { value: await waiting() };
    }
    throw mistake;
  }
  // {a: 1} is an object here, not a block.
  const object = /^\s*\{[^]*\}\s*$/.test(code) && valid(`(${code}\n)`);
  // Called this way, eval runs in the page's scope, so variables and functions last.
  return { value: (0, eval)(object ? `(${code}\n)` : text) };
}

function valid(code: string) {
  try {
    new Function(code);
    return true;
  } catch {
    return false;
  }
}

/**
 * Makes top-level variables last from one line to the next: eval would forget `let`, `const` and `class`. Also finds
 * where the last statement starts. It skips strings and comments, and leaves alone anything inside brackets.
 */
function prepare(code: string) {
  // Doubling every await is fine inside an async function, and a mistake outside one.
  const waits = /\bawait\b/.test(code) && !valid(code.replace(/(?<!\bfor\s*)\bawait\b/g, 'await await'));
  const token = /\/\/.*|\/\*[^]*?\*\/|'(?:\\[^]|[^'\\])*'|"(?:\\[^]|[^"\\])*"|`(?:\\[^]|[^`\\])*`|[([{]|[)\]}]|[;\n]|[\w$]+|\S/g;
  let text = '';
  let from = 0;
  let depth = 0;
  let begins = true;
  let last = 0;
  for (const match of code.matchAll(token)) {
    const [part] = match;
    if (/^\/[/*]/.test(part)) continue;
    if (depth === 0 && begins && !/^[;\n]$/.test(part)) {
      let put: string | undefined;
      const rest = code.slice(match.index);
      const named = rest.match(/^(?:let|const|var)\b\s*(?=[\w$]+\s*=|[{[])/);
      const made = rest.match(/^class\s+([\w$]+)/);
      let skip = part.length;
      if (/^(let|const)$/.test(part) && !free(rest)) {
        // Something like `location`, which would load another page. Keep it to this line.
      } else if (waits && named) {
        // Inside a function, only a plain assignment reaches the page.
        put = /^[{[]/.test(rest.slice(named[0].length)) ? '0, ' : '';
        skip = named[0].length;
      } else if (!waits && /^(let|const)\s*[\w$[{]/.test(rest) && /^(let|const)$/.test(part)) put = 'var';
      else if (made) put = `${waits ? '' : 'var '}${made[1]} = class`;
      text += code.slice(from, match.index);
      last = text.length;
      from = match.index;
      if (put !== undefined) {
        text += put;
        from += skip;
      }
    }
    if (/^[([{]$/.test(part)) depth++;
    else if (/^[)\]}]$/.test(part)) depth--;
    begins = part === ';' || (part === '\n' && depth === 0);
  }
  return { text: text + code.slice(from), last, waits };
}

/**
 * Makes room for a declaration whose name the browser already uses, such as `name` or `status`, which would turn the
 * value into text. Returns whether the names can be used.
 */
function free(declaration: string) {
  const names = declaration.match(/^\w+\s*([^=;\n]*)/)![1].match(/[\w$]+/g) ?? [];
  return names.every((name) => {
    const taken = Object.getOwnPropertyDescriptor(globalThis, name);
    if (!taken?.get) return true;
    if (taken.configurable) Object.defineProperty(globalThis, name, { value: undefined, writable: true, configurable: true, enumerable: true });
    return Boolean(taken.configurable);
  });
}

/** Finishes a name such as `document.ti`. Gives the finished text, and the choices if there are several. */
function complete(line: string): { line: string; choices: string[] } | undefined {
  const typed = line.match(/(?:[\w$]+\.)*[\w$]*$/)![0];
  const path = typed.split('.');
  const start = path.pop()!;
  if (!typed || /^\d/.test(typed)) return;
  try {
    let owner: unknown = globalThis;
    for (const name of path) owner = (owner as Record<string, unknown>)[name];
    if (owner == null) return;
    const names = new Set<string>();
    for (let from = Object(owner); from; from = Object.getPrototypeOf(from))
      for (const name of Object.getOwnPropertyNames(from)) if (name.startsWith(start) && /^[A-Za-z_$][\w$]*$/.test(name)) names.add(name);
    const choices = [...names].sort();
    if (!choices.length) return;
    let shared = choices[0];
    while (!choices.every((name) => name.startsWith(shared))) shared = shared.slice(0, -1);
    return { line: line.slice(0, line.length - start.length) + shared, choices };
  } catch {
    return;
  }
}

function message(method: string, args: unknown[]) {
  if (method === 'table') return table(args[0]);
  if (method === 'dir') return inspect(args[0]);
  const label = { warn: 'Warning: ', error: 'Error: ', trace: 'Trace: ' }[method] ?? '';
  return label + format(args);
}

/** Joins what was logged, filling in %s and the like. Text is shown without quotes. */
function format(args: unknown[]) {
  const rest = [...args];
  let text = '';
  if (typeof rest[0] === 'string' && rest.length > 1) {
    text = (rest.shift() as string).replace(/%([sdifoOc%])/g, (all, kind) => {
      if (kind === '%') return '%';
      if (!rest.length) return all;
      const value = rest.shift();
      if (kind === 'c') return ''; // Styles aren't shown.
      if (kind === 'd' || kind === 'i') return String(typeof value === 'symbol' ? NaN : Math.trunc(Number(value)));
      if (kind === 'f') return String(typeof value === 'symbol' ? NaN : Number(value));
      return kind === 's' && typeof value === 'string' ? value : inspect(value);
    });
    if (!rest.length) return text;
    text += ' ';
  }
  return text + rest.map((value) => (typeof value === 'string' ? value : inspect(value))).join(' ');
}

function table(data: unknown) {
  if (typeof data !== 'object' || data === null) return inspect(data);
  const rows = Object.entries(data).slice(0, 100);
  const isRow = (row: unknown): row is object => typeof row === 'object' && row !== null;
  const columns = [...new Set(rows.flatMap(([, row]) => (isRow(row) ? Object.keys(row) : [])))].slice(0, 12);
  const plain = rows.some(([, row]) => !isRow(row));
  const cell = (value: unknown) => inspect(value, 1).replace(/\s+/g, ' ').slice(0, 40);
  const lines = [
    ['(index)', ...columns, ...(plain ? ['Value'] : [])],
    ...rows.map(([key, row]) => [
      key,
      ...columns.map((name) => (isRow(row) && Object.hasOwn(row, name) ? cell((row as Record<string, unknown>)[name]) : '')),
      ...(plain ? [isRow(row) ? '' : cell(row)] : []),
    ]),
  ];
  const widths = lines[0].map((_, column) => Math.max(...lines.map((line) => line[column].length)));
  return lines.map((line) => line.map((text, column) => text.padEnd(widths[column])).join('  ').trimEnd()).join('\n');
}

/** Describes a value the way developer tools do. Never throws, whatever the value does. */
export function inspect(value: unknown, depth = 0, seen: unknown[] = []): string {
  try {
    return describe(value, depth, seen);
  } catch {
    return "[can't be shown]";
  }
}

function describe(value: unknown, depth: number, seen: unknown[]): string {
  if (typeof value === 'string') return quote(value.length > 10_000 ? `${value.slice(0, 10_000)}…` : value);
  if (typeof value === 'bigint') return `${value}n`;
  if (Object.is(value, -0)) return '-0';
  if (typeof value === 'function') {
    const source = Function.prototype.toString.call(value);
    if (depth === 0) return source.length > 2000 ? `${source.slice(0, 2000)}…` : source;
    return `${source.startsWith('class') ? 'class' : 'ƒ'} ${value.name || '(anonymous)'}`;
  }
  if (typeof value !== 'object' || value === null) return String(value);
  if (seen.includes(value)) return '[Circular]';

  if (value instanceof Error) {
    const cause = value.cause === undefined ? '' : `\n  cause: ${inspect(value.cause, depth + 1, [...seen, value])}`;
    return `${value.name}: ${value.message}${cause}`;
  }
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? 'Invalid Date' : value.toString();
  if (value instanceof RegExp) return String(value);
  if (value instanceof Element) {
    const html = value.outerHTML;
    if (depth === 0 && html.length <= 600) return html;
    const tag = (value.cloneNode(false) as Element).outerHTML;
    return value.childNodes.length ? tag.replace(/(<\/[^>]*>)$/, '…$1') : tag;
  }
  if (value instanceof Document) return `#document (${value.URL})`;
  if (value instanceof Text) return `#text ${quote(value.data)}`;
  if (value instanceof Promise) return 'Promise (put await in front to see its result)';

  const name = (Object.getPrototypeOf(value) as object | null)?.constructor?.name ?? 'Object: null prototype';
  const inside = [...seen, value];
  const show = (item: unknown) => inspect(item, depth + 1, inside);
  const most = depth === 0 ? 100 : 10;
  const list = Array.isArray(value) || ArrayBuffer.isView(value) || value instanceof NodeList || value instanceof HTMLCollection || value instanceof DOMTokenList;

  if (list && !(value instanceof DataView)) {
    const items = value as unknown as ArrayLike<unknown>;
    const title = Array.isArray(value) && name === 'Array' ? '' : `${name}(${items.length}) `;
    if (depth > 2) return `${name}(${items.length})`;
    const shown = Array.from({ length: Math.min(items.length, most) }, (_, index) => (index in items ? show(items[index]) : 'empty'));
    return title + wrap('[', shown, items.length - shown.length, ']', depth);
  }
  if (value instanceof Map || value instanceof Set) {
    if (depth > 2) return `${name}(${value.size})`;
    const shown = [...value.entries()].slice(0, most).map(([key, item]) => (value instanceof Map ? `${show(key)} => ${show(item)}` : show(item)));
    return `${name}(${value.size}) ${wrap('{', shown, value.size - shown.length, '}', depth)}`;
  }

  const title = name === 'Object' ? '' : `${name} `;
  if (depth > 2) return `${title}{…}`;
  const keys = Reflect.ownKeys(value).filter((key) => Object.prototype.propertyIsEnumerable.call(value, key));
  const shown = keys.slice(0, most).map((key) => {
    const property = Object.getOwnPropertyDescriptor(value, key)!;
    const label = typeof key === 'symbol' ? `[${String(key)}]` : /^[A-Za-z_$][\w$]*$/.test(key) ? key : quote(key);
    // Reading a getter could change something, so leave it alone, except on the browser's own objects.
    const getter = property.get && !isBuiltIn(property.get);
    return `${label}: ${getter ? '[Getter]' : show(property.get ? (value as Record<PropertyKey, unknown>)[key] : property.value)}`;
  });
  // The browser's own objects, such as a Response, keep their details one level up.
  if (!keys.length && depth === 0 && name !== 'Object')
    for (const [key, property] of Object.entries(Object.getOwnPropertyDescriptors(Object.getPrototypeOf(value) ?? {}))) {
      if (!property.get || !isBuiltIn(property.get)) continue;
      const item = property.get.call(value);
      if (item === null || !['object', 'function'].includes(typeof item)) shown.push(`${key}: ${show(item)}`);
    }
  return title + wrap('{', shown, Math.max(0, keys.length - most), '}', depth);
}

const isBuiltIn = (code: () => unknown) => /\{\s*\[native code\]\s*\}$/.test(Function.prototype.toString.call(code));

/** On one line if it fits, otherwise one line each. */
function wrap(open: string, items: string[], more: number, close: string, depth: number) {
  const all = more > 0 ? [...items, `… ${more} more`] : items;
  if (!all.length) return open + close;
  const gap = open === '{' ? ' ' : '';
  const line = `${open}${gap}${all.join(', ')}${gap}${close}`;
  if (line.length <= 64 && !line.includes('\n')) return line;
  const indent = '  '.repeat(depth);
  return `${open}\n${all.map((item) => `${indent}  ${item}`).join(',\n')}\n${indent}${close}`;
}

function quote(text: string) {
  const mark = ["'", '"', '`'].find((mark) => !text.includes(mark)) ?? "'";
  const safe = text.replace(/\\/g, '\\\\').replace(/\n/g, '\\n');
  return mark + (mark === "'" ? safe.replace(/'/g, "\\'") : safe) + mark;
}
