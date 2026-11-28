import { getOriginal, savePdfPage } from './library-repository.js';
import { openPdf, pageText } from './pdf-book.js';
import { localDay } from './planner.js';

export async function renderPdfPages(panel, book, activity, {
  page, frame, previous, next, finish, sectionLabel, progress, signal, reading, showError,
}) {
  const sheet = frame.querySelector('.book-pdf-sheet');
  const status = frame.querySelector('.book-pdf-status');
  const text = frame.querySelector('[data-pdf-text]');
  const zoom = panel.querySelector('[data-zoom]');
  const mode = panel.querySelector('[data-reading-mode]');
  let canvas = sheet.querySelector('canvas');
  let documentTask;
  let renderTask;
  let pdf;
  let current;
  let lastLayout;
  let zoomed = false;
  let busy = true;
  let finished = false;

  previous.disabled = next.disabled = true;

  function layout() {
    return `${frame.clientWidth},${frame.clientHeight},${devicePixelRatio},${zoomed}`;
  }

  async function paint(source, resetScroll) {
    const { clientWidth, clientHeight } = frame;
    const size = layout();
    const original = source.getViewport({ scale: 1 });
    const fit = Math.min(Math.max(1, clientWidth - 2) / original.width,
      Math.max(1, clientHeight - 2) / original.height);
    const viewport = source.getViewport({ scale: fit * (zoomed ? 2.5 : 1) });
    // Keep the backing canvas within a predictable memory budget on phones.
    const ratio = Math.min(devicePixelRatio || 1, 3072 / Math.max(viewport.width, viewport.height),
      Math.sqrt(6_000_000 / (viewport.width * viewport.height)));
    const display = document.createElement('canvas');
    display.width = Math.max(1, Math.ceil(viewport.width * ratio));
    display.height = Math.max(1, Math.ceil(viewport.height * ratio));
    display.style.width = `${viewport.width}px`;
    display.style.height = `${viewport.height}px`;
    display.setAttribute('role', 'img');
    display.setAttribute('aria-label', `Original PDF page ${source.pageNumber}`);

    renderTask = source.render({
      canvasContext: display.getContext('2d', { alpha: false }), viewport,
      transform: [ratio, 0, 0, ratio, 0, 0],
    });
    await renderTask.promise;
    if (signal.aborted) return;
    renderTask = undefined;
    lastLayout = size;
    canvas.replaceWith(display);
    canvas.width = canvas.height = 0;
    canvas = display;
    sheet.hidden = false;
    if (resetScroll) {
      frame.scrollTop = 0;
      frame.scrollLeft = Math.max(0, (frame.scrollWidth - frame.clientWidth) / 2);
    }
  }

  async function showPage(number) {
    const source = await pdf.getPage(number);
    if (signal.aborted) return;
    await paint(source, true);
    if (signal.aborted) return;
    current?.cleanup();
    current = source;
    text.textContent = '';
    void source.getTextContent().then(({ items }) => {
      if (current === source && !signal.aborted) text.textContent = pageText(items);
    }).catch(() => {});
    status.hidden = true;
    sectionLabel.textContent = `Page ${number} of ${pdf.numPages}`;
    progress.style.inlineSize = `${100 * number / pdf.numPages}%`;
    previous.disabled = number === 1;
    zoom.disabled = next.disabled = false;
    next.hidden = number === pdf.numPages;
    finish.hidden = !next.hidden;
  }

  async function redraw(resetScroll = false) {
    if (signal.aborted || busy || !current || lastLayout === layout()) return;
    busy = true;
    try {
      await paint(current, resetScroll);
    } catch {
      if (!signal.aborted) {
        lastLayout = layout();
        showError('Could not resize this PDF page.');
      }
    } finally {
      busy = false;
      void redraw();
    }
  }

  function record(number) {
    return activity.record([{ ...reading, pdfPages: [number], date: localDay().date }]);
  }

  async function turnPage(step, button) {
    if (busy || mode.disabled || !current) return;
    const number = current.pageNumber;
    const target = number + step;
    if (target < 1 || target > pdf.numPages) return;
    busy = true;
    showError('');
    try {
      await showPage(target);
      if (signal.aborted) return;
      if (button && (button.disabled || button.hidden)) page.focus({ preventScroll: true });
      await savePdfPage(book.id, target).catch(() => showError('Could not save your reading position.'));
      if (step > 0) await record(number).catch(() => showError('Could not update the activity report.'));
    } catch {
      if (!signal.aborted) showError(`Could not open page ${target}. Try again.`);
    } finally {
      busy = false;
      void redraw();
    }
  }

  previous.addEventListener('click', () => void turnPage(-1, previous));
  next.addEventListener('click', () => void turnPage(1, next));
  page.addEventListener('keydown', (event) => {
    if (zoomed || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (['ArrowLeft', 'PageUp'].includes(event.key)) {
      event.preventDefault();
      void turnPage(-1);
    } else if (['ArrowRight', 'PageDown'].includes(event.key)) {
      event.preventDefault();
      void turnPage(1);
    }
  });
  finish.addEventListener('click', async () => {
    if (busy || finished) return;
    finished = true;
    showError('');
    try {
      await record(current.pageNumber);
      finish.textContent = 'Recorded';
      finish.disabled = true;
      if (!signal.aborted) page.focus({ preventScroll: true });
    } catch {
      finished = false;
      showError('Could not update the activity report. Try again.');
    }
  });
  zoom.addEventListener('click', () => {
    if (busy) return;
    zoomed = !zoomed;
    panel.dataset.zoomed = String(zoomed);
    const label = zoomed ? 'Fit page' : 'Zoom in';
    zoom.title = label;
    zoom.setAttribute('aria-label', label);
    showError('');
    void redraw(true);
  });

  const observer = new ResizeObserver(() => void redraw());
  observer.observe(frame);
  signal.addEventListener('abort', () => {
    observer.disconnect();
    renderTask?.cancel();
    canvas.width = canvas.height = 0;
    void documentTask?.destroy().catch(() => {});
  }, { once: true });

  let passwordCode;
  try {
    const file = await getOriginal(book.id);
    if (signal.aborted) return;
    const { task, PasswordResponses } = await openPdf(file);
    if (signal.aborted) {
      // Attach handlers before destroying a task that started during navigation.
      void task.promise.catch(() => {});
      await task.destroy();
      return;
    }
    documentTask = task;
    passwordCode = PasswordResponses.NEED_PASSWORD;
    pdf = await task.promise;
    await showPage(Math.min(book.pdfPage ?? 1, pdf.numPages));
    if (!signal.aborted) activity.foreground(reading, panel);
  } catch (cause) {
    if (signal.aborted) return;
    void documentTask?.destroy().catch(() => {});
    documentTask = undefined;
    status.hidden = true;
    showError(passwordCode && cause?.code === passwordCode ? 'Unlock this file before opening it in SmartBot.' :
      'Could not open the original PDF. Try opening the book again or reimport the file.');
  } finally {
    busy = false;
    void redraw();
  }
}
