import { getOriginal, savePdfPage } from './library-repository.js';
import { openPdf, pageText } from './pdf-book.js';
import { localDay } from './planner.js';

export const pdfZoomLevels = [50, 75, 100, 125, 150, 200, 250, 300, 400];

function pinchGeometry([first, second]) {
  return {
    x: (first.clientX + second.clientX) / 2,
    y: (first.clientY + second.clientY) / 2,
    distance: Math.hypot(first.clientX - second.clientX, first.clientY - second.clientY),
  };
}

export async function renderPdfPages(panel, book, activity, {
  page, frame, previous, next, finish, sectionLabel, progress, signal, reading, showError,
}) {
  const sheet = frame.querySelector('.book-pdf-sheet');
  const status = frame.querySelector('.book-pdf-status');
  const text = frame.querySelector('[data-pdf-text]');
  const zoom = panel.querySelector('[data-zoom]');
  const zoomLevels = panel.querySelector('#pdf-zoom-levels');
  const zoomOptions = [...zoomLevels.querySelectorAll('[data-zoom-level]')];
  const customZoom = zoomLevels.querySelector('[data-zoom-custom]');
  const mode = panel.querySelector('[data-reading-mode]');
  let canvas = sheet.querySelector('canvas');
  let documentTask;
  let renderTask;
  let pdf;
  let current;
  let lastLayout;
  let scale = 1;
  let fitPage;
  let pinch;
  let pinchFrame;
  let changingPage = true;
  let finished = false;

  previous.disabled = next.disabled = true;

  function layout() {
    return `${frame.offsetWidth},${frame.offsetHeight},${devicePixelRatio},${scale}`;
  }

  function frameCenter() {
    const { left, top } = frame.getBoundingClientRect();
    return { x: left + frame.clientWidth / 2, y: top + frame.clientHeight / 2 };
  }

  function pagePosition({ x, y }) {
    const bounds = canvas.getBoundingClientRect();
    return { x: (x - bounds.left) / bounds.width, y: (y - bounds.top) / bounds.height };
  }

  function sizeCanvas() {
    canvas.style.width = `${fitPage.width * scale}px`;
    canvas.style.height = `${fitPage.height * scale}px`;
  }

  function keepPagePosition(position, { x, y }) {
    const bounds = canvas.getBoundingClientRect();
    frame.scrollLeft += bounds.left + position.x * bounds.width - x;
    frame.scrollTop += bounds.top + position.y * bounds.height - y;
  }

  function updateZoomControls() {
    const percent = Math.round(scale * 100);
    panel.dataset.zoomed = String(scale > 1);
    const selected = zoomOptions.find(option => Number(option.dataset.zoomLevel) === percent);
    const label = percent === 100 ? 'Fit page' : `${percent}%`;
    zoom.title = `Zoom (${label})`;
    zoom.setAttribute('aria-label', zoom.title);
    for (const option of zoomOptions) option.setAttribute('aria-pressed', String(option === selected));
    customZoom.hidden = Boolean(selected);
    customZoom.value = selected ? '' : label;
  }

  async function paint(source, resetScroll) {
    const { offsetWidth, offsetHeight } = frame;
    const renderScale = scale;
    const size = layout();
    const original = source.getViewport({ scale: 1 });
    const fit = Math.min(Math.max(1, offsetWidth - 2) / original.width,
      Math.max(1, offsetHeight - 2) / original.height);
    const viewport = source.getViewport({ scale: fit * renderScale });
    // Keep the backing canvas within a predictable memory budget on phones.
    const ratio = Math.min(devicePixelRatio || 1, 2, 3072 / Math.max(viewport.width, viewport.height),
      Math.sqrt(6_000_000 / (viewport.width * viewport.height)));
    const display = document.createElement('canvas');
    display.width = Math.max(1, Math.ceil(viewport.width * ratio));
    display.height = Math.max(1, Math.ceil(viewport.height * ratio));
    display.setAttribute('role', 'img');
    display.setAttribute('aria-label', `Original PDF page ${source.pageNumber}`);

    try {
      renderTask = source.render({
        canvasContext: display.getContext('2d', { alpha: false }), viewport,
        transform: [ratio, 0, 0, ratio, 0, 0],
      });
      await renderTask.promise;
    } catch (error) {
      display.width = display.height = 0;
      throw error;
    } finally {
      renderTask = undefined;
    }
    if (signal.aborted) {
      display.width = display.height = 0;
      return;
    }

    const center = frameCenter();
    const position = resetScroll ? null : pagePosition(center);
    lastLayout = size;
    fitPage = { width: original.width * fit, height: original.height * fit };
    canvas.replaceWith(display);
    canvas.width = canvas.height = 0;
    canvas = display;
    sizeCanvas();
    sheet.hidden = false;
    if (position) {
      keepPagePosition(position, frameCenter());
    } else {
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

  async function redraw() {
    if (signal.aborted || document.hidden || changingPage || renderTask || pinch || !current) return;
    const size = layout();
    if (lastLayout === size) return;
    try {
      await paint(current, false);
    } catch {
      if (!signal.aborted) {
        lastLayout = size;
        showError('Could not resize this PDF page.');
      }
    } finally {
      void redraw();
    }
  }

  function record(number) {
    return activity.record([{ ...reading, pdfPages: [number], date: localDay().date }]);
  }

  async function turnPage(step, button) {
    if (changingPage || renderTask || pinch || mode.disabled || !current) return;
    const number = current.pageNumber;
    const target = number + step;
    if (target < 1 || target > pdf.numPages) return;
    changingPage = true;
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
      changingPage = false;
      void redraw();
    }
  }

  previous.addEventListener('click', () => void turnPage(-1, previous));
  next.addEventListener('click', () => void turnPage(1, next));
  page.addEventListener('keydown', (event) => {
    if (scale > 1 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (['ArrowLeft', 'PageUp'].includes(event.key)) {
      event.preventDefault();
      void turnPage(-1);
    } else if (['ArrowRight', 'PageDown'].includes(event.key)) {
      event.preventDefault();
      void turnPage(1);
    }
  });
  finish.addEventListener('click', async () => {
    if (changingPage || renderTask || pinch || finished) return;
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
  function toggleZoomLevels(open, restoreFocus = false) {
    zoomLevels.hidden = !open;
    zoom.setAttribute('aria-expanded', String(open));
    if (open) {
      const selected = zoomLevels.querySelector('[aria-pressed="true"]');
      (selected ?? zoomLevels.querySelector('[data-zoom-level="100"]')).focus({ preventScroll: true });
    } else if (restoreFocus) {
      zoom.focus({ preventScroll: true });
    }
  }

  updateZoomControls();
  zoom.addEventListener('click', () => toggleZoomLevels(zoomLevels.hidden, true));
  zoomLevels.addEventListener('click', (event) => {
    const option = event.target.closest('[data-zoom-level]');
    if (!option || changingPage || pinch) return;
    const center = frameCenter();
    const position = pagePosition(center);
    scale = Number(option.dataset.zoomLevel) / 100;
    sizeCanvas();
    keepPagePosition(position, center);
    updateZoomControls();
    toggleZoomLevels(false, true);
    showError('');
    void redraw();
  });
  function dismissZoomLevels(event) {
    if (!zoomLevels.hidden && !zoomLevels.contains(event.target) && !zoom.contains(event.target)) {
      toggleZoomLevels(false);
    }
  }
  panel.addEventListener('pointerdown', dismissZoomLevels, { signal });
  panel.addEventListener('click', dismissZoomLevels, { signal });
  panel.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !zoomLevels.hidden) {
      event.preventDefault();
      toggleZoomLevels(false, true);
    }
  }, { signal });

  function applyPinch() {
    pinchFrame = undefined;
    const { geometry, position, distance, scale: startScale } = pinch;
    const min = pdfZoomLevels[0] / 100;
    const max = pdfZoomLevels.at(-1) / 100;
    // Scale the existing bitmap until the gesture ends and PDF.js can sharpen it.
    scale = Math.min(max, Math.max(min, startScale * geometry.distance / distance));
    sizeCanvas();
    keepPagePosition(position, geometry);
  }

  function endPinch() {
    if (!pinch) return;
    if (pinchFrame !== undefined) {
      cancelAnimationFrame(pinchFrame);
      applyPinch();
    }
    pinch = undefined;
    updateZoomControls();
    void redraw();
  }

  frame.addEventListener('touchstart', (event) => {
    if (changingPage || !current || event.touches.length !== 2) {
      endPinch();
      return;
    }
    const touches = Array.from(event.touches);
    if (!touches.every(touch => frame.contains(touch.target))) return;
    if (event.cancelable) event.preventDefault();
    const geometry = pinchGeometry(touches);
    pinch = { distance: Math.max(1, geometry.distance), scale, position: pagePosition(geometry) };
    showError('');
  }, { passive: false, signal });
  frame.addEventListener('touchmove', (event) => {
    if (!pinch || event.touches.length !== 2) return;
    if (event.cancelable) event.preventDefault();
    pinch.geometry = pinchGeometry(event.touches);
    pinchFrame ??= requestAnimationFrame(applyPinch);
  }, { passive: false, signal });
  frame.addEventListener('touchend', endPinch, { passive: true, signal });
  frame.addEventListener('touchcancel', endPinch, { passive: true, signal });

  const observer = new ResizeObserver(() => void redraw());
  observer.observe(frame);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) void redraw();
  }, { signal });
  signal.addEventListener('abort', () => {
    observer.disconnect();
    if (pinchFrame !== undefined) cancelAnimationFrame(pinchFrame);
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
    changingPage = false;
    void redraw();
  }
}
