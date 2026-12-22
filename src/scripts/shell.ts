/** A small Unix-like shell over an in-memory copy of the site. No DOM in here, so it can be tested with Node. */

export type Entry = { dir: true; url?: string } | { dir?: false; text: string; url?: string };
export type Files = Record<string, Entry>;

export interface Host {
  open(url: string): void;
  clear(): void;
  exit(): void;
  now(): Date;
}

export const HOME = '/home/guest';

class ShellError extends Error {}

type Command = {
  usage: string;
  about: string;
  run(args: string[], input: string | null): string;
};

export class Shell {
  files: Files;
  cwd = HOME;
  history: string[] = [];
  private original: Files;
  private host: Host;

  constructor(files: Files, host: Host) {
    this.original = files;
    this.files = { ...files };
    this.host = host;
  }

  get prompt() {
    return `guest@skylerjokiel:${this.short(this.cwd)}$ `;
  }

  /** Runs one line and returns what it prints. */
  run(line: string): string {
    line = line.trim();
    if (!line) return '';
    this.history.push(line);
    const out: string[] = [];
    try {
      const tokens = tokenize(line);
      let start = 0;
      let ok = true;
      for (let i = 0; i <= tokens.length; i++) {
        const token = tokens[i];
        const end = i === tokens.length;
        if (!end && !(token.op && (token.text === ';' || token.text === '&&'))) continue;
        const part = tokens.slice(start, i);
        if (part.length === 0 && !end) throw new ShellError(`syntax error near '${token.text}'`);
        if (part.length > 0 && ok) {
          try {
            out.push(this.pipeline(part));
          } catch (error) {
            if (!(error instanceof ShellError)) throw error;
            out.push(`${error.message}\n`);
            ok = false;
          }
        }
        if (!end && token.text === ';') ok = true;
        start = i + 1;
      }
    } catch (error) {
      if (!(error instanceof ShellError)) throw error;
      out.push(`${error.message}\n`);
    }
    return out.join('');
  }

  /** Completes the last word of a line. */
  complete(line: string): { line: string; options: string[] } {
    const word = /[^\s|;&>]*$/.exec(line)![0];
    const before = line.slice(0, line.length - word.length);
    let options: string[];
    if (/(^|[|;]|&&)\s*$/.test(before)) {
      options = Object.keys(this.commands).filter((name) => name.startsWith(word)).map((name) => `${name} `);
    } else {
      const slash = word.lastIndexOf('/') + 1;
      const dir = this.path(word.slice(0, slash) || '.');
      if (!this.files[dir]?.dir) return { line, options: [] };
      options = this.children(dir)
        .filter((name) => name.startsWith(word.slice(slash)))
        .map((name) => word.slice(0, slash) + name + (this.files[join(dir, name)].dir ? '/' : ' '));
    }
    options.sort();
    if (options.length === 0) return { line, options };
    let shared = options[0];
    for (const option of options) while (!option.startsWith(shared)) shared = shared.slice(0, -1);
    return { line: before + shared, options: options.length > 1 ? options.map((option) => option.trim()) : [] };
  }

  private pipeline(tokens: Token[]): string {
    let input: string | null = null;
    const stages: Token[][] = [[]];
    for (const token of tokens) {
      if (token.op && token.text === '|') stages.push([]);
      else stages.at(-1)!.push(token);
    }
    for (const stage of stages) {
      let target: { path: string; append: boolean } | undefined;
      const words: string[] = [];
      for (let i = 0; i < stage.length; i++) {
        const token = stage[i];
        if (token.op) {
          const file = stage[++i];
          if (!file || file.op) throw new ShellError(`syntax error near '${token.text}'`);
          target = { path: this.path(file.text), append: token.text === '>>' };
        } else if (!token.quoted && token.text.includes('*')) words.push(...this.glob(token.text));
        else words.push(token.text);
      }
      const [name, ...args] = words;
      if (!name) throw new ShellError("syntax error near '|'");
      if (!Object.hasOwn(this.commands, name)) throw new ShellError(`${name}: command not found. Type 'help' for a list.`);
      const output: string = this.commands[name].run(args, input);
      if (target) {
        const existing = this.files[target.path];
        if (existing?.dir) throw new ShellError(`${this.short(target.path)}: Is a directory`);
        this.write(target.path, (target.append && existing ? existing.text : '') + output);
        input = '';
      } else input = output;
    }
    return input ?? '';
  }

  path(value: string): string {
    if (value === '~' || value.startsWith('~/')) value = HOME + value.slice(1);
    const parts: string[] = [];
    for (const part of (value.startsWith('/') ? value : `${this.cwd}/${value}`).split('/')) {
      if (part === '..') parts.pop();
      else if (part && part !== '.') parts.push(part);
    }
    return `/${parts.join('/')}`;
  }

  private short(path: string) {
    return path === HOME || path.startsWith(`${HOME}/`) ? `~${path.slice(HOME.length)}` : path;
  }

  private children(dir: string): string[] {
    const prefix = dir === '/' ? '/' : `${dir}/`;
    return Object.keys(this.files)
      .filter((path) => path !== '/' && path.startsWith(prefix) && !path.slice(prefix.length).includes('/'))
      .map((path) => path.slice(prefix.length))
      .sort();
  }

  private entry(name: string): Entry {
    const entry = this.files[this.path(name)];
    if (!entry) throw new ShellError(`${name}: No such file or directory`);
    return entry;
  }

  private text(name: string): string {
    const entry = this.entry(name);
    if (entry.dir) throw new ShellError(`${name}: Is a directory`);
    return entry.text;
  }

  private write(path: string, text: string) {
    if (!this.files[parent(path)]?.dir) throw new ShellError(`${this.short(parent(path))}: No such directory`);
    this.files[path] = { text };
  }

  private glob(pattern: string): string[] {
    const slash = pattern.lastIndexOf('/') + 1;
    const dir = this.path(pattern.slice(0, slash) || '.');
    const escaped = pattern.slice(slash).replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
    const matches = this.children(dir).filter((name) => new RegExp(`^${escaped}$`).test(name));
    return matches.length ? matches.map((name) => pattern.slice(0, slash) + name) : [pattern];
  }

  /** Text from the named files, or from the pipe when no files are named. */
  private source(files: string[], input: string | null, command: string): string {
    if (files.length) return files.map((file) => this.text(file)).join('');
    if (input === null) throw new ShellError(`usage: ${this.commands[command].usage}`);
    return input;
  }

  private slice(name: 'head' | 'tail', args: string[], input: string | null): string {
    let count = 10;
    if (args[0] === '-n') count = Number(args.splice(0, 2)[1]);
    else if (/^-\d+$/.test(args[0] ?? '')) count = Number(args.shift()!.slice(1));
    if (!Number.isInteger(count) || count < 0) throw new ShellError(`${name}: invalid number of lines`);
    const all = lines(this.source(args, input, name));
    return print(name === 'head' ? all.slice(0, count) : count === 0 ? [] : all.slice(-count));
  }

  commands: Record<string, Command> = {
    help: {
      usage: 'help',
      about: 'list the commands',
      run: () =>
        print([
          ...Object.values(this.commands).map((command) => `${command.usage.padEnd(24)}${command.about}`),
          '',
          'Pipes (|), redirects (> and >>), ; and && work. Tab completes, up and down recall.',
        ]),
    },
    ls: {
      usage: 'ls [-l] [path]',
      about: 'list files',
      run: (args) => {
        const long = args.some((arg) => /^-\w*l/.test(arg));
        const paths = args.filter((arg) => !arg.startsWith('-'));
        const show = (path: string, name: string) => {
          const entry = this.files[path];
          const label = entry.dir ? `${name}/` : name;
          return long ? `${entry.dir ? 'd' : '-'}rw-r--r--  ${String(entry.dir ? 0 : entry.text.length).padStart(6)}  ${label}` : label;
        };
        const rows: string[] = [];
        for (const name of paths.length ? paths : ['.']) {
          if (!this.entry(name).dir) rows.push(show(this.path(name), name));
          else {
            if (paths.length > 1) rows.push(`${name}:`);
            rows.push(...this.children(this.path(name)).map((child) => show(join(this.path(name), child), child)));
          }
        }
        return print(rows);
      },
    },
    cd: {
      usage: 'cd [dir]',
      about: 'change directory',
      run: ([dir = '~']) => {
        if (!this.entry(dir).dir) throw new ShellError(`${dir}: Not a directory`);
        this.cwd = this.path(dir);
        return '';
      },
    },
    pwd: { usage: 'pwd', about: 'show the current directory', run: () => `${this.cwd}\n` },
    cat: {
      usage: 'cat <file>',
      about: 'print a file',
      run: (args, input) => this.source(args, input, 'cat'),
    },
    open: {
      usage: 'open <file>',
      about: 'open a post, page or project in the browser',
      run: ([name]) => {
        if (!name) throw new ShellError('usage: open <file>');
        const { url } = this.entry(name);
        if (!url) throw new ShellError(`${name}: nothing to open. Try 'cat'.`);
        this.host.open(url);
        return `opening ${url}\n`;
      },
    },
    tree: {
      usage: 'tree [dir]',
      about: 'show files as a tree',
      run: ([dir = '.']) => {
        if (!this.entry(dir).dir) throw new ShellError(`${dir}: Not a directory`);
        const walk = (path: string, indent: string): string[] =>
          this.children(path).flatMap((name, i, all) => {
            const last = i === all.length - 1;
            const child = join(path, name);
            return [`${indent}${last ? '└── ' : '├── '}${name}`, ...(this.files[child].dir ? walk(child, indent + (last ? '    ' : '│   ')) : [])];
          });
        return print([dir, ...walk(this.path(dir), '')]);
      },
    },
    grep: {
      usage: 'grep [-i] <text> [file]',
      about: 'find lines containing text',
      run: (args, input) => {
        const ignoreCase = args[0] === '-i';
        const [needle, ...files] = ignoreCase ? args.slice(1) : args;
        if (needle === undefined) throw new ShellError('usage: grep [-i] <text> [file]');
        const fold = (value: string) => (ignoreCase ? value.toLowerCase() : value);
        const find = (text: string, label = '') =>
          lines(text).filter((row) => fold(row).includes(fold(needle))).map((row) => label + row);
        if (files.length > 1) return print(files.flatMap((file) => find(this.text(file), `${file}: `)));
        return print(find(this.source(files, input, 'grep')));
      },
    },
    head: { usage: 'head [-n N] <file>', about: 'print the first lines', run: (args, input) => this.slice('head', args, input) },
    tail: { usage: 'tail [-n N] <file>', about: 'print the last lines', run: (args, input) => this.slice('tail', args, input) },
    sort: { usage: 'sort <file>', about: 'sort lines', run: (args, input) => print(lines(this.source(args, input, 'sort')).sort()) },
    wc: {
      usage: 'wc <file>',
      about: 'count lines, words and characters',
      run: (args, input) => {
        const text = this.source(args, input, 'wc');
        return `${lines(text).length} ${text.split(/\s+/).filter(Boolean).length} ${text.length}\n`;
      },
    },
    echo: { usage: 'echo <text>', about: 'print text', run: (args) => `${args.join(' ')}\n` },
    touch: {
      usage: 'touch <file>',
      about: 'create an empty file',
      run: (args) => {
        if (!args.length) throw new ShellError('usage: touch <file>');
        for (const name of args) if (!this.files[this.path(name)]) this.write(this.path(name), '');
        return '';
      },
    },
    mkdir: {
      usage: 'mkdir <dir>',
      about: 'create a directory',
      run: (args) => {
        if (!args.length) throw new ShellError('usage: mkdir <dir>');
        for (const name of args) {
          const path = this.path(name);
          if (this.files[path]) throw new ShellError(`${name}: File exists`);
          if (!this.files[parent(path)]?.dir) throw new ShellError(`${name}: No such file or directory`);
          this.files[path] = { dir: true };
        }
        return '';
      },
    },
    rm: {
      usage: 'rm [-r] <file>',
      about: "delete a file (your copy only; 'reset' restores it)",
      run: (args) => {
        const recursive = args.some((arg) => /^-\w*r/i.test(arg));
        const names = args.filter((arg) => !arg.startsWith('-'));
        if (!names.length) throw new ShellError('usage: rm [-r] <file>');
        for (const name of names) {
          const path = this.path(name);
          if (this.entry(name).dir && !recursive) throw new ShellError(`${name}: Is a directory. Use rm -r.`);
          if (HOME === path || HOME.startsWith(path === '/' ? path : `${path}/`)) throw new ShellError(`${name}: Permission denied`);
          for (const key of Object.keys(this.files)) if (key === path || key.startsWith(`${path}/`)) delete this.files[key];
          if (!this.files[this.cwd]) this.cwd = HOME;
        }
        return '';
      },
    },
    reset: {
      usage: 'reset',
      about: 'restore all files',
      run: () => {
        this.files = { ...this.original };
        this.cwd = HOME;
        return 'Files restored.\n';
      },
    },
    history: { usage: 'history', about: 'list past commands', run: () => print(this.history.map((line, i) => `${String(i + 1).padStart(4)}  ${line}`)) },
    man: {
      usage: 'man <command>',
      about: 'explain a command',
      run: ([name]) => {
        if (!name) throw new ShellError('What manual page do you want?');
        if (!Object.hasOwn(this.commands, name)) throw new ShellError(`No manual entry for ${name}`);
        const { usage, about } = this.commands[name];
        return print(['NAME', `    ${name} - ${about}`, '', 'SYNOPSIS', `    ${usage}`]);
      },
    },
    date: { usage: 'date', about: 'show the date and time', run: () => `${this.host.now().toString()}\n` },
    whoami: { usage: 'whoami', about: 'show your user name', run: () => 'guest\n' },
    uname: { usage: 'uname', about: 'show the system name', run: () => 'SkylerOS 1.0\n' },
    sudo: { usage: 'sudo <command>', about: 'ask for more power', run: () => 'guest is not in the sudoers file. This incident will be reported.\n' },
    clear: {
      usage: 'clear',
      about: 'clear the screen',
      run: () => {
        this.host.clear();
        return '';
      },
    },
    exit: {
      usage: 'exit',
      about: 'close the terminal',
      run: () => {
        this.host.exit();
        return '';
      },
    },
  };
}

interface Token {
  text: string;
  op: boolean;
  quoted: boolean;
}

function tokenize(line: string): Token[] {
  const tokens: Token[] = [];
  let word: Token | undefined;
  let quote = '';
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (quote) {
      if (char === quote) quote = '';
      else word!.text += char;
      continue;
    }
    const op = /^(&&|>>|[|;>])/.exec(line.slice(i))?.[0];
    if (op) {
      tokens.push({ text: op, op: true, quoted: false });
      i += op.length - 1;
      word = undefined;
    } else if (/\s/.test(char)) word = undefined;
    else {
      if (!word) tokens.push((word = { text: '', op: false, quoted: false }));
      if (char === '"' || char === "'") {
        quote = char;
        word.quoted = true;
      } else if (char === '\\' && i + 1 < line.length) word.text += line[++i];
      else word.text += char;
    }
  }
  if (quote) throw new ShellError(`syntax error: missing ${quote}`);
  return tokens;
}

const print = (rows: string[]) => rows.map((row) => `${row}\n`).join('');
const lines = (text: string) => (text ? text.replace(/\n$/, '').split('\n') : []);
const parent = (path: string) => path.slice(0, path.lastIndexOf('/')) || '/';
const join = (dir: string, name: string) => (dir === '/' ? `/${name}` : `${dir}/${name}`);
