let connection;

const readerPreferencesKey = 'smartbot-reader-preferences';

export function loadReaderPreferences() {
  try { return JSON.parse(localStorage.getItem(readerPreferencesKey)) ?? {}; }
  catch { return {}; }
}

export function saveReaderPreferences(preferences) {
  try { localStorage.setItem(readerPreferencesKey, JSON.stringify(preferences)); }
  catch { /* Settings still apply to the open reader. */ }
}

export function rememberOpenedBook(id) {
  try { localStorage.setItem('smartbot-last-opened-book', String(id)); }
  catch { /* Reading positions are saved independently in IndexedDB. */ }
}

export function lastOpenedBookId() {
  try {
    const id = Number(localStorage.getItem('smartbot-last-opened-book'));
    if (Number.isSafeInteger(id) && id > 0) return id;
  } catch { /* The library is still available. */ }
}

export function resumeBookRoute() {
  const id = lastOpenedBookId();
  return id ? `#book=${id}` : '#books';
}

function openLibrary() {
  if (!connection) {
    connection = new Promise((resolve, reject) => {
      const request = indexedDB.open('smartbot-library', 2);
      request.onupgradeneeded = ({ oldVersion }) => {
        if (oldVersion < 1) {
          request.result.createObjectStore('books', { keyPath: 'id', autoIncrement: true });
          request.result.createObjectStore('sections');
        }
        request.result.createObjectStore('originals');
      };
      request.onsuccess = () => {
        const database = request.result;
        database.onversionchange = () => {
          database.close();
          connection = null;
        };
        resolve(database);
      };
      request.onerror = () => reject(request.error);
    }).catch((error) => {
      connection = null;
      throw error;
    });
  }
  return connection;
}

async function runTransaction(stores, mode, operation) {
  const database = await openLibrary();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(stores, mode);
    const result = operation(transaction);
    transaction.oncomplete = () => resolve(result());
    transaction.onabort = () => reject(transaction.error ?? new Error('Library transaction aborted'));
  });
}

export function listBooks() {
  return runTransaction('books', 'readonly', (transaction) => {
    const request = transaction.objectStore('books').getAll();
    return () => request.result.reverse();
  });
}

export function addBook({ title, metadataTitle, fileName, sections, original }) {
  return runTransaction(['books', 'sections', 'originals'], 'readwrite', (transaction) => {
    const request = transaction.objectStore('books').add({
      title, metadataTitle, fileName, position: 0, count: sections.length, originalName: original?.name,
    });
    request.onsuccess = () => {
      transaction.objectStore('sections').add(sections, request.result);
      if (original) transaction.objectStore('originals').add(original, request.result);
    };
    return () => request.result;
  });
}

export function getOriginal(id) {
  return runTransaction('originals', 'readonly', (transaction) => {
    const request = transaction.objectStore('originals').get(id);
    return () => request.result;
  });
}

export function bookReaderMode(book) {
  return book.originalName && (book.readerMode === 'pdf' || !book.count) ? 'pdf' : 'text';
}

function textPositionAtPage(book, page) {
  const boundaries = Object.entries(book.pageEnds ?? {});
  if (!boundaries.length) return {};
  const current = boundaries.find(([end]) => Number(end) >= book.position);
  if (current?.[1] === page) return {};

  const next = boundaries.findIndex(([, number]) => number >= page);
  const index = next === -1 ? boundaries.length - 1 : next;
  return { position: index ? Number(boundaries[index - 1][0]) + 1 : 0, offset: 0 };
}

export function saveConversion(id, { sections, pageEnds, skippedPages, metadataTitle }) {
  return runTransaction(['books', 'sections'], 'readwrite', (transaction) => {
    const books = transaction.objectStore('books');
    const request = books.get(id);
    request.onsuccess = () => {
      const book = request.result;
      if (!book?.originalName || book.count > 0) return;
      books.put({ ...book, count: sections.length, pageEnds, skippedPages,
        ...textPositionAtPage({ ...book, pageEnds }, book.pdfPage ?? 1), readerMode: 'text',
        metadataTitle: metadataTitle || book.metadataTitle });
      transaction.objectStore('sections').put(sections, id);
    };
    return () => undefined;
  });
}

export function getBook(id) {
  return runTransaction(['books', 'sections'], 'readonly', (transaction) => {
    const book = transaction.objectStore('books').get(id);
    const sections = transaction.objectStore('sections').get(id);
    return () => book.result ? { ...book.result, sections: sections.result } : null;
  });
}

export function saveBookReaderMode(id, readerMode) {
  return updateBook(id, (book) => {
    if (!book.originalName || !book.count || bookReaderMode(book) === readerMode) return;
    if (readerMode === 'pdf') {
      const boundary = Object.entries(book.pageEnds ?? {}).find(([end]) => Number(end) >= book.position);
      return { readerMode, pdfPage: boundary?.[1] ?? book.pdfPage ?? 1 };
    }
    return { readerMode, ...textPositionAtPage(book, book.pdfPage ?? 1) };
  });
}

export function savePdfPage(id, pdfPage) {
  return updateBook(id, (book) => book.originalName ? { pdfPage } : undefined);
}

export function saveBookPosition(id, position, offset = 0) {
  return updateBook(id, (book) => position >= 0 && position < book.count ? { position, offset } : undefined);
}

function updateBook(id, update) {
  return runTransaction('books', 'readwrite', (transaction) => {
    const store = transaction.objectStore('books');
    const request = store.get(id);
    request.onsuccess = () => {
      const book = request.result;
      const changes = book && update(book);
      if (changes) store.put({ ...book, ...changes });
    };
    return () => undefined;
  });
}
