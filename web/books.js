import { BookImportError, readTextBook } from './text-book.js';
import { convertPdf, importPdf } from './pdf-book.js';
import { makeEpub, saveBookFile } from './epub-book.js';
import {
  addBook, bookReaderMode, getBook, getOriginal, lastOpenedBookId, listBooks, rememberOpenedBook,
  saveBookReaderMode, saveConversion,
} from './library-repository.js';
import { renderReader } from './book-reader.js';

let pendingImport;
let savingFile = false;
let convertingPdf = false;

function showError(alert, message) {
  alert.textContent = message;
  alert.hidden = !message;
}

function displayTitle(book) {
  if (book.metadataTitle) return book.metadataTitle;
  const name = book.originalName || book.fileName || book.title;
  return name.replace(/\.(?:pdf|txt)$/i, '')
    .replace(/(?:\s*\(\d+\))+\s*$/, '')
    .replace(/[_.\-–—]+/g, ' ')
    .replace(/\s+/g, ' ').trim() || 'Untitled book';
}

function bookRow(book) {
  const item = document.createElement('li');
  item.innerHTML = `<a class="book-row">
    <span class="book-icon" aria-hidden="true">
      <svg viewBox="0 0 24 24"><path d="M6 19a2 2 0 0 1 2-2h10M9 4v13M8 4h10v17H8a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"/></svg>
    </span>
    <span class="book-row-copy">
      <strong class="book-title"></strong>
      <span class="book-detail"></span>
    </span>
  </a>`;
  const link = item.querySelector('a');
  const title = item.querySelector('strong');
  const detail = item.querySelector('.book-detail');
  link.href = `#book=${book.id}`;
  title.id = `book-title-${book.id}`;
  title.textContent = displayTitle(book);
  link.title = title.textContent;
  detail.id = `book-detail-${book.id}`;
  detail.textContent = bookReaderMode(book) === 'pdf' ? `PDF · Page ${book.pdfPage ?? 1}` :
    `Section ${book.position + 1} of ${book.count}`;
  link.setAttribute('aria-labelledby', title.id);
  link.setAttribute('aria-describedby', detail.id);
  if (book.originalName) item.append(bookOptions(book, title.textContent));
  return item;
}

async function importBook(file) {
  if (/\.pdf$/i.test(file.name)) return addBook(await importPdf(file));
  if (/\.txt$/i.test(file.name)) return addBook(await readTextBook(file));
  throw new BookImportError('Choose a PDF or plain text (.txt) file.');
}

function showLibrary(panel) {
  panel.className = 'book-library';
  panel.innerHTML = `<header class="book-library-header">
      <h1 tabindex="-1">Books</h1>
      <button class="book-add" type="button" data-add aria-label="Add book">+</button>
    </header>
    <ul class="book-list" role="list" aria-label="Books in your library" hidden></ul>
    <div class="book-empty" hidden>
      <p>No books yet</p>
      <button type="button" data-add>Add book</button>
    </div>
    <p class="book-import-status" role="status"></p>
    <p class="book-error" role="alert" hidden></p>
    <input type="file" accept=".pdf,application/pdf,.txt,text/plain" hidden>`;

  const fileInput = panel.querySelector('input');
  const buttons = panel.querySelectorAll('[data-add]');
  const status = panel.querySelector('[role="status"]');
  const error = panel.querySelector('[role="alert"]');

  async function loadBooks() {
    try {
      const books = await listBooks();
      const lastOpened = lastOpenedBookId();
      books.sort((first, second) => Number(second.id === lastOpened) - Number(first.id === lastOpened));
      const list = panel.querySelector('ul');
      list.replaceChildren(...books.map(bookRow));
      list.hidden = !books.length;
      panel.querySelector('.book-empty').hidden = Boolean(books.length);
    } catch {
      showError(error, 'Could not open your book library.');
    }
  }

  async function showImport(importing, openReader) {
    for (const button of buttons) button.disabled = true;
    status.textContent = 'Importing book…';
    showError(error, '');
    try {
      const id = await importing;
      if (!panel.isConnected) return;
      if (openReader) location.hash = `book=${id}`;
      else await loadBooks();
    } catch (cause) {
      showError(error, cause instanceof BookImportError ? cause.message : 'Could not import this book.');
    } finally {
      for (const button of buttons) button.disabled = false;
      status.textContent = '';
    }
  }

  for (const button of buttons) button.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', () => {
    const file = fileInput.files[0];
    fileInput.value = '';
    if (!file || pendingImport) return;
    pendingImport = importBook(file).finally(() => { pendingImport = undefined; });
    showImport(pendingImport, true);
  });

  loadBooks();
  dismissBookOptions(panel);
  if (pendingImport) showImport(pendingImport, false);
}

async function showReader(panel, id, activity, signal) {
  panel.className = 'book-entry';
  panel.innerHTML = `<a class="back-link" href="#books"><span class="arrow" aria-hidden="true"></span>Back to books</a>
    <header class="book-entry-header">
      <h1 tabindex="-1">Book</h1>
    </header>
    <p class="book-error" role="alert" hidden></p>`;
  const error = panel.querySelector('[role="alert"]');
  let reader;
  signal.addEventListener('abort', () => reader?.abort(), { once: true });

  async function changeMode(book, button, status, alert) {
    const needsConversion = !book.count;
    if (needsConversion && convertingPdf) {
      showError(alert, 'A PDF is already being converted. Try again when it finishes.');
      return;
    }
    button.disabled = true;
    showError(alert, '');
    try {
      if (needsConversion) {
        convertingPdf = true;
        status.textContent = 'Converting to EPUB…';
        const result = await convertPdf(await getOriginal(id), (page, total) => {
          status.textContent = `Recognizing page ${page} of ${total}…`;
        });
        await saveConversion(id, result);
      } else {
        await saveBookReaderMode(id, bookReaderMode(book) === 'pdf' ? 'text' : 'pdf');
      }
      if (signal.aborted) return;
      const updated = await getBook(id);
      if (!signal.aborted) open(updated, true);
    } catch (cause) {
      const fallback = needsConversion ? 'Could not convert this PDF.' : 'Could not switch reading modes.';
      showError(alert, cause instanceof BookImportError ? cause.message : fallback);
    } finally {
      if (needsConversion) convertingPdf = false;
      status.textContent = '';
      button.disabled = false;
    }
  }

  function open(book, focus) {
    activity.foreground();
    reader?.abort();
    reader = new AbortController();
    renderReader(panel, book, activity, {
      title: displayTitle(book), focus, signal: reader.signal, mode: bookReaderMode(book),
      changeMode: (button, status, alert) => changeMode(book, button, status, alert),
    });
  }

  try {
    const book = await getBook(id);
    if (signal.aborted) return;
    if (!book) {
      showError(error, 'This book is no longer in your library.');
      return;
    }

    const heading = panel.querySelector('h1');
    rememberOpenedBook(id);
    open(book, heading === document.activeElement);
  } catch {
    showError(panel.querySelector(':scope > .book-error, .book-footer > .book-error'), 'Could not open this book.');
  }
}

function dismissBookOptions(panel) {
  panel.addEventListener('click', event => {
    for (const options of panel.querySelectorAll('.book-options[open]')) {
      if (!options.contains(event.target)) options.open = false;
    }
  });
  panel.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    const options = panel.querySelector('.book-options[open]');
    if (!options) return;
    options.open = false;
    options.querySelector('summary').focus();
  });
}

function bookOptions(book, title) {
  const options = document.createElement('details');
  options.className = 'book-options';
  options.innerHTML = `<summary class="book-tool" title="Book options"><span aria-hidden="true">⋯</span></summary>
    <div class="book-options-panel">
      <p class="book-full-title"></p>
      <dl class="book-file-name" hidden><dt>File name</dt><dd></dd></dl>
      ${book.originalName ? `<div class="book-downloads">
        ${book.count ? '<button class="book-tool" type="button" data-save="EPUB">Save EPUB</button>' : ''}
        <button class="book-tool" type="button" data-save="PDF">Save original PDF</button>
      </div>` : ''}
      <p class="book-error" role="alert" hidden></p>
    </div>`;
  options.querySelector('.book-full-title').textContent = title;
  const fileName = book.originalName || book.fileName || book.title;
  if (fileName !== title) {
    options.querySelector('dd').textContent = fileName;
    options.querySelector('dl').hidden = false;
  }

  const summary = options.querySelector('summary');
  summary.setAttribute('aria-label', `Book options for ${title}`);
  const buttons = options.querySelectorAll('[data-save]');
  const error = options.querySelector('[role="alert"]');
  for (const button of buttons) button.addEventListener('click', async () => {
    if (savingFile) return;
    const format = button.dataset.save;
    savingFile = true;
    for (const action of buttons) action.disabled = true;
    showError(error, '');
    try {
      const epub = format === 'EPUB';
      const file = epub ? await makeEpub(await getBook(book.id)) : await getOriginal(book.id);
      const name = epub ? `${book.title}.epub` : book.originalName;
      const type = epub ? 'application/epub+zip' : 'application/pdf';
      if (await saveBookFile(file, name, type) && options.open) {
        options.open = false;
        if (options.isConnected) summary.focus({ preventScroll: true });
      }
    } catch {
      showError(error, `Could not save the ${format}.`);
    } finally {
      savingFile = false;
      for (const action of buttons) action.disabled = false;
    }
  });
  return options;
}

export function renderBooks(view, id, focus, activity) {
  const controller = new AbortController();
  const panel = document.createElement('div');
  view.replaceChildren(panel);
  if (id) showReader(panel, id, activity, controller.signal);
  else showLibrary(panel);
  if (focus) panel.querySelector('h1').focus();
  return () => controller.abort();
}
