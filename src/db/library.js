import { openDB } from 'idb';

const dbPromise = openDB('easy-reader', 1, {
  upgrade(db) {
    db.createObjectStore('books', { keyPath: 'id' });
    db.createObjectStore('progress', { keyPath: 'id' });
    db.createObjectStore('bookmarks', { keyPath: 'id', autoIncrement: true });
  },
});

export async function addBook(book) {
  return (await dbPromise).put('books', book);
}

export async function getBook(id) {
  return (await dbPromise).get('books', id);
}

export async function getAllBooks() {
  const books = await (await dbPromise).getAll('books');
  return books.sort((a, b) => b.addedAt - a.addedAt);
}

export async function deleteBook(id) {
  const db = await dbPromise;
  await db.delete('books', id);
  await db.delete('progress', id);
  const keys = await db.getAllKeys('bookmarks');
  for (const key of keys) {
    const bm = await db.get('bookmarks', key);
    if (bm.bookId === id) await db.delete('bookmarks', key);
  }
}

export async function saveProgress(id, cfi, percentage) {
  return (await dbPromise).put('progress', { id, cfi, percentage });
}

export async function getProgress(id) {
  return (await dbPromise).get('progress', id);
}

export async function getAllProgress() {
  return (await dbPromise).getAll('progress');
}

export async function addBookmark(bm) {
  return (await dbPromise).put('bookmarks', bm);
}

export async function getBookmarks(bookId) {
  const all = await (await dbPromise).getAll('bookmarks');
  return all.filter((b) => b.bookId === bookId).sort((a, b) => a.createdAt - b.createdAt);
}

export async function deleteBookmark(id) {
  return (await dbPromise).delete('bookmarks', id);
}
