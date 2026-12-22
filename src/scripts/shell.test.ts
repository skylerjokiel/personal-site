import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HOME, Shell, type Files } from './shell.ts';

function setup() {
  const calls: string[] = [];
  const files: Files = {
    '/': { dir: true },
    '/home': { dir: true },
    [HOME]: { dir: true },
    [`${HOME}/about.txt`]: { text: 'hello\nworld\n', url: '/' },
    [`${HOME}/blog`]: { dir: true, url: '/blog' },
    [`${HOME}/blog/books.md`]: { text: 'Books\nI read books\n', url: '/blog/books' },
    [`${HOME}/blog/arguing.md`]: { text: 'Arguing\n', url: '/blog/arguing' },
  };
  const shell = new Shell(files, {
    open: (url) => calls.push(url),
    clear: () => calls.push('clear'),
    exit: () => calls.push('exit'),
    now: () => new Date(0),
  });
  return { shell, calls };
}

test('moves around and lists files', () => {
  const { shell } = setup();
  assert.equal(shell.run('ls'), 'about.txt\nblog/\n');
  assert.equal(shell.run('cd blog && ls'), 'arguing.md\nbooks.md\n');
  assert.equal(shell.prompt, 'guest@skylerjokiel:~/blog$ ');
  assert.equal(shell.run('cat ../about.txt'), 'hello\nworld\n');
  assert.equal(shell.run('cd ../../../../..; pwd'), '/\n');
  assert.equal(shell.run('ls'), 'home/\n');
});

test('pipes, globs, quotes and redirects', () => {
  const { shell } = setup();
  assert.equal(shell.run('cat blog/*.md | grep -i "books" | wc'), '2 4 19\n');
  assert.equal(shell.run('grep oo blog/*'), 'blog/books.md: Books\nblog/books.md: I read books\n');
  assert.equal(shell.run("echo 'a | b' > note; echo c >> note; cat note"), 'a | b\nc\n');
  assert.equal(shell.run('cat about.txt | tail -1'), 'world\n');
  assert.equal(shell.run('echo "*"'), '*\n');
});

test('reports errors and stops an && chain', () => {
  const { shell } = setup();
  assert.match(shell.run('nope'), /command not found/);
  assert.match(shell.run('constructor'), /command not found/);
  assert.equal(shell.run('cat nope && echo hi'), 'nope: No such file or directory\n');
  assert.equal(shell.run('cat nope; echo hi'), 'nope: No such file or directory\nhi\n');
  assert.match(shell.run('echo "x'), /missing "/);
  assert.match(shell.run('| cat'), /syntax error/);
  assert.match(shell.run('echo x > blog'), /Is a directory/);
  assert.match(shell.run('cat'), /usage/);
});

test('deletes, protects home and restores', () => {
  const { shell } = setup();
  assert.match(shell.run('rm blog'), /Is a directory/);
  for (const path of ['/', '/home', '~']) assert.match(shell.run(`rm -rf ${path}`), /Permission denied/);
  assert.equal(shell.run('cd blog; rm -r ../blog; pwd; ls'), `${HOME}\nabout.txt\n`);
  shell.run('reset');
  assert.equal(shell.run('ls'), 'about.txt\nblog/\n');
});

test('open, clear and exit reach the host', () => {
  const { shell, calls } = setup();
  shell.run('open blog/books.md; clear; exit');
  assert.deepEqual(calls, ['/blog/books', 'clear', 'exit']);
});

test('completes commands and paths', () => {
  const { shell } = setup();
  assert.equal(shell.complete('who').line, 'whoami ');
  assert.equal(shell.complete('cat bl').line, 'cat blog/');
  assert.equal(shell.complete('cat blog/b').line, 'cat blog/books.md ');
  assert.deepEqual(shell.complete('cat blog/').options, ['blog/arguing.md', 'blog/books.md']);
  assert.equal(shell.complete('ls | gr').line, 'ls | grep ');
  assert.equal(shell.complete('cat zzz').line, 'cat zzz');
});

test('every command runs without crashing', () => {
  const { shell } = setup();
  for (const name of Object.keys(shell.commands)) {
    assert.equal(typeof shell.run(name), 'string');
    assert.equal(typeof shell.run(`${name} -n about.txt`), 'string');
  }
});
