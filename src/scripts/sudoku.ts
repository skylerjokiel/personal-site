/** 6 by 6 puzzles, read left to right and top to bottom. Each has one solution and needs no guessing. */
const PUZZLES = [
  '2.5.6.4.3...6..4..5...12.....1...536',
  '.6..2.52.6.1645.1.....5.3......5..6.',
  '31.642..61..1....44..5.......5...42.',
  '...431....2.4......6..5.65..4...256.',
  '5.........2....3..63.154.135....5.3.',
  '....54..132..4...3.6...52.4...6.5...',
  '1..546......4.3.6.6...14........4.2.',
  '..3..66......1....35.4......4.4..523',
  '42.1..5........654...3...1.53......2',
  '..5.14..62...4..3.1......31..2......',
  '.216.3.6.......2.....3....2...43...1',
  '.....6..21...1..4..6.....5.214...5..',
];
const SIZE = 6;

/** Cells sharing a row, a column or a box (2 rows by 3 columns) with this one. */
const peers = (cell: number) =>
  [...Array(SIZE * SIZE).keys()].filter((other) => {
    if (other === cell) return false;
    const [row, column] = [Math.floor(cell / SIZE), cell % SIZE];
    const [otherRow, otherColumn] = [Math.floor(other / SIZE), other % SIZE];
    return (
      row === otherRow ||
      column === otherColumn ||
      (Math.floor(row / 2) === Math.floor(otherRow / 2) && Math.floor(column / 3) === Math.floor(otherColumn / 3))
    );
  });

export function startSudoku(win: HTMLElement, saved?: unknown) {
  const grid = win.querySelector<HTMLElement>('.grid')!;
  const pad = win.querySelector<HTMLElement>('.pad')!;
  const status = win.querySelector<HTMLElement>('[role=status]')!;
  const related = [...Array(SIZE * SIZE).keys()].map(peers);
  let queue: string[] = [];
  let puzzle = '';
  let values: string[] = [];
  let selected = 0;

  const cells = related.map((_, index) => {
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.addEventListener('click', () => select(index));
    grid.append(cell);
    return cell;
  });

  const keys = new Map<string, HTMLElement>();
  for (const digit of ['1', '2', '3', '4', '5', '6', '']) {
    const key = document.createElement('button');
    key.type = 'button';
    key.textContent = digit || 'Erase';
    key.addEventListener('click', () => enter(digit));
    pad.append(key);
    if (digit) keys.set(digit, key);
  }

  /** Deals a random puzzle, going through all of them before any comes up again. */
  function deal() {
    if (!queue.length) {
      queue = PUZZLES.filter((item) => item !== puzzle);
      for (let i = queue.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [queue[i], queue[j]] = [queue[j], queue[i]];
      }
    }
    puzzle = queue.pop()!;
    values = [...puzzle].map((value) => (value === '.' ? '' : value));
    selected = values.indexOf('');
    draw();
  }

  function draw() {
    const clashes = values.map((value, index) => value !== '' && related[index].some((other) => values[other] === value));
    cells.forEach((cell, index) => {
      const given = puzzle[index] !== '.';
      cell.textContent = values[index];
      cell.className = [given && 'given', clashes[index] && 'clash', index === selected && 'selected'].filter(Boolean).join(' ');
      cell.tabIndex = index === selected ? 0 : -1;
      cell.setAttribute(
        'aria-label',
        `Row ${Math.floor(index / SIZE) + 1}, column ${(index % SIZE) + 1}: ${values[index] || 'empty'}${given ? ', fixed' : ''}${clashes[index] ? ', repeated' : ''}`,
      );
    });
    // A number is done when all six are placed and none of them clash. It can still be pressed, to fix a mistake.
    keys.forEach((key, digit) => {
      const placed = values.flatMap((value, index) => (value === digit ? [index] : []));
      const done = placed.length === SIZE && !placed.some((index) => clashes[index]);
      key.classList.toggle('done', done);
      key.setAttribute('aria-label', done ? `${digit}, all placed` : digit);
    });
    const solved = values.every(Boolean) && !clashes.includes(true);
    win.classList.toggle('solved', solved);
    status.textContent = solved ? 'Solved! Nicely done.' : clashes.includes(true) ? 'A number is repeated.' : 'Use 1 to 6 once in each row, column and box.';
  }

  function select(index: number) {
    selected = index;
    draw();
    cells[index].focus({ preventScroll: true });
  }

  function enter(digit: string) {
    if (puzzle[selected] !== '.' || win.classList.contains('solved')) return;
    values[selected] = digit;
    draw();
  }

  win.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const moves: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    const move = moves[event.key];
    if (move) {
      const row = Math.min(SIZE - 1, Math.max(0, Math.floor(selected / SIZE) + move[0]));
      const column = Math.min(SIZE - 1, Math.max(0, (selected % SIZE) + move[1]));
      select(row * SIZE + column);
    } else if (/^[1-6]$/.test(event.key)) enter(event.key);
    else if (['Backspace', 'Delete', '0'].includes(event.key)) enter('');
    else return;
    event.preventDefault();
  });

  win.addEventListener('focus', () => cells[selected].focus({ preventScroll: true }));
  win.querySelector('.new')!.addEventListener('click', () => {
    deal();
    select(selected);
  });

  const before = saved as { puzzle: string; values: string[] } | undefined;
  if (before && PUZZLES.includes(before.puzzle) && before.values?.length === SIZE * SIZE && before.values.every((value) => /^[1-6]?$/.test(value))) {
    ({ puzzle, values } = before);
    selected = Math.max(0, values.indexOf(''));
    draw();
  } else deal();

  return { state: () => ({ puzzle, values }), restart: deal };
}
