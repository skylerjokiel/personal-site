import data from './books.json';

export interface Book {
  title: string;
  author: string;
  /** Its Goodreads page, for the few that Goodreads can't find by title and author. */
  link?: string;
}

export function bookLink({ title, author, link }: Book) {
  return link ?? `https://www.goodreads.com/book/title?${new URLSearchParams({ id: title, author: author.split(/, | and /)[0] })}`;
}

export const reading: Book[] = data.reading;

/** The book finished most recently. `lastRead` in the file is its title. */
export const lastRead = Object.values<Book[]>(data.read).flat().find(({ title }) => title === data.lastRead);

/** Finished books by topic, in the file's order. */
export const read = Object.entries<Book[]>(data.read).map(([topic, books]) => ({
  topic,
  id: topic.toLowerCase().replaceAll(' ', '-'),
  books,
}));
