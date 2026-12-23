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

/** Finished books by topic, in the file's order. */
export const read = Object.entries<Book[]>(data.read).map(([topic, books]) => ({
  topic,
  id: topic.toLowerCase().replaceAll(' ', '-'),
  books,
}));

export const readCount = read.reduce((total, { books }) => total + books.length, 0);
