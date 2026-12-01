import { loadReaderPreferences, saveReaderPreferences, saveBookPosition } from './library-repository.js';
import { localDay } from './planner.js';
import { pageStarts } from './book-pagination.js';
import { pdfZoomLevels, renderPdfPages } from './pdf-reader.js';

const textSizes = [85, 100, 115, 130, 150, 175, 200];

function configureAppearance(panel, toggleSettings, reflow) {
  const saved = loadReaderPreferences();
  const smaller = panel.querySelector('[data-size="-1"]');
  const larger = panel.querySelector('[data-size="1"]');
  const size = panel.querySelector('#reader-size');
  const font = panel.querySelector('#reader-font');
  const spacing = panel.querySelector('#reader-spacing');
  const colors = [...panel.querySelectorAll('input[name="reader-color"]')];
  let sizeIndex = textSizes.indexOf(saved.size);
  if (sizeIndex === -1) sizeIndex = 1;
  if ([...font.options].some(option => option.value === saved.font)) font.value = saved.font;
  if ([...spacing.options].some(option => option.value === saved.spacing)) spacing.value = saved.spacing;
  const savedColor = colors.find(color => color.value === saved.color);
  if (savedColor) savedColor.checked = true;

  function apply() {
    const percent = textSizes[sizeIndex];
    const color = colors.find(option => option.checked).value;
    panel.dataset.readerFont = font.value;
    panel.dataset.readerColor = color;
    panel.style.setProperty('--reader-size', percent / 100);
    panel.style.setProperty('--reader-leading', spacing.value);
    size.value = `${percent}%`;
    smaller.disabled = sizeIndex === 0;
    larger.disabled = sizeIndex === textSizes.length - 1;
    return { size: percent, font: font.value, spacing: spacing.value, color };
  }

  function update() {
    saveReaderPreferences(apply());
    reflow();
  }

  for (const button of [smaller, larger]) {
    button.addEventListener('click', () => {
      sizeIndex += Number(button.dataset.size);
      update();
    });
  }
  for (const field of [font, spacing, ...colors]) field.addEventListener('change', update);
  panel.querySelector('[data-close-settings]').addEventListener('click', () => toggleSettings(false, true));
  apply();
}

export function renderReader(panel, book, activity, { title, focus, signal, mode, changeMode }) {
  const isPdf = mode === 'pdf';
  const modeLabel = isPdf ? (book.count ? 'Read as text' : 'Convert to EPUB') : 'Read original PDF';
  panel.className = 'book-reader';
  panel.dataset.bookMode = mode;
  if (isPdf) delete panel.dataset.readerColor;
  panel.innerHTML = `
    <header class="book-toolbar">
      <div class="book-toolbar-row">
        <a href="#books" class="book-tool" aria-label="Back to books" title="Back to books">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H4m7-7-7 7 7 7"/></svg>
        </a>
        <h1 tabindex="-1"></h1>
        <div class="book-tool-group">
          ${book.originalName ? `<button type="button" class="book-tool" data-reading-mode
            aria-label="${modeLabel}" title="${modeLabel}">${isPdf ? (book.count ? 'Text' : 'Convert') : 'PDF'}</button>` : ''}
          ${isPdf ? `<button type="button" class="book-tool" data-zoom disabled
            aria-label="Zoom" title="Zoom" aria-expanded="false" aria-controls="pdf-zoom-levels">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 5 5M8 10.5h5m-2.5-2.5v5"/></svg>
          </button>` : `<button type="button" class="book-tool" data-settings aria-label="Reading settings"
            title="Reading settings" aria-expanded="false" aria-controls="reader-settings">Aa</button>`}
          <button type="button" class="book-tool" data-focus aria-label="Enter full view" title="Enter full view">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/></svg>
          </button>
        </div>
      </div>
      ${isPdf ? `<div class="book-options-panel book-pdf-zoom-levels" id="pdf-zoom-levels"
        role="group" aria-label="PDF zoom levels" hidden>
        <output data-zoom-custom aria-label="Current zoom" hidden></output>
        ${pdfZoomLevels.map(level => `<button type="button" class="book-tool" data-zoom-level="${level}"
          aria-pressed="${level === 100}">${level === 100 ? 'Fit page' : `${level}%`}</button>`).join('')}
      </div>` : `<section class="book-settings" id="reader-settings" aria-labelledby="reader-settings-title" hidden>
        <header>
          <h2 id="reader-settings-title" tabindex="-1">Reading settings</h2>
          <button type="button" class="book-tool" data-close-settings aria-label="Close reading settings">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>
          </button>
        </header>
        <div class="book-size" role="group" aria-label="Text size">
          <span aria-hidden="true">Text size</span>
          <div class="book-stepper">
            <button type="button" class="book-tool" data-size="-1" aria-label="Decrease text size">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12"/></svg>
            </button>
            <output id="reader-size" aria-label="Current text size"></output>
            <button type="button" class="book-tool" data-size="1" aria-label="Increase text size">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12m-6-6v12"/></svg>
            </button>
          </div>
        </div>
        <div class="book-type">
          <label for="reader-font">Typeface
            <select id="reader-font">
              <option value="serif">Serif</option>
              <option value="sans">Sans serif</option>
            </select>
          </label>
          <label for="reader-spacing">Line spacing
            <select id="reader-spacing">
              <option value="1.45">Compact</option>
              <option value="1.7" selected>Standard</option>
              <option value="2">Open</option>
            </select>
          </label>
        </div>
        <fieldset class="book-colors">
          <legend>Page color</legend>
          <div>
            <label><input name="reader-color" type="radio" value="app" checked><span>App</span></label>
            <label><input name="reader-color" type="radio" value="light"><span>Light</span></label>
            <label><input name="reader-color" type="radio" value="sepia"><span>Sepia</span></label>
            <label><input name="reader-color" type="radio" value="dark"><span>Dark</span></label>
          </div>
        </fieldset>
      </section>`}
    </header>
    <section class="book-page" tabindex="0" aria-label="Book text">
      <div class="book-page-frame">
        ${isPdf ? `<p class="book-pdf-status" role="status">Opening PDF…</p>
          <div class="book-pdf-sheet" hidden>
            <canvas role="img"></canvas><p class="visually-hidden" data-pdf-text></p>
          </div>` : `<p class="book-content"></p>
          <div class="book-measure-frame" aria-hidden="true"><p class="book-measure"></p></div>`}
      </div>
    </section>
    <footer class="book-footer">
      ${book.originalName ? '<p class="book-mode-status" role="status"></p>' : ''}
      <p class="book-error" role="alert" hidden></p>
      <div class="book-progress-track" aria-hidden="true"><span></span></div>
      <div class="book-footer-row">
        <button type="button" class="book-tool" data-step="-1" aria-label="Previous page">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 6-6 6 6 6"/></svg>Previous
        </button>
        <div class="book-footer-center">
          <div class="book-location" role="status" aria-atomic="true">
            <span data-current-section></span>
          </div>
          <button type="button" class="book-tool" data-show-controls hidden>Show controls</button>
        </div>
        <button type="button" class="book-tool" data-step="1" aria-label="Next page">
          Next<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m10 6 6 6-6 6"/></svg>
        </button>
        <button type="button" class="book-tool" data-finish-section hidden>Mark read</button>
      </div>
    </footer>`;

  const toolbar = panel.querySelector('.book-toolbar');
  const heading = toolbar.querySelector('h1');
  const settings = panel.querySelector('#reader-settings');
  const settingsButton = panel.querySelector('[data-settings]');
  const modeButton = panel.querySelector('[data-reading-mode]');
  const focusButton = panel.querySelector('[data-focus]');
  const showControls = panel.querySelector('[data-show-controls]');
  const page = panel.querySelector('.book-page');
  const frame = panel.querySelector('.book-page-frame');
  const sectionLabel = panel.querySelector('[data-current-section]');
  const progress = panel.querySelector('.book-progress-track span');
  const error = panel.querySelector('.book-error');
  const previous = panel.querySelector('[data-step="-1"]');
  const next = panel.querySelector('[data-step="1"]');
  const finish = panel.querySelector('[data-finish-section]');
  const reading = { category: 'reading', id: `book:${book.id}`, topic: book.title };
  heading.textContent = title;
  page.setAttribute('aria-label', `${isPdf ? 'Original PDF' : 'Book text'}: ${title}`);

  function toggleSettings(open, restoreFocus = false) {
    settings.hidden = !open;
    settingsButton.setAttribute('aria-expanded', String(open));
    if (open) settings.querySelector('h2').focus();
    else if (restoreFocus) settingsButton.focus();
  }

  function setFullView(full, moveFocus) {
    if (settings) toggleSettings(false);
    toolbar.hidden = full;
    showControls.hidden = !full;
    if (moveFocus) (full ? page : focusButton).focus({ preventScroll: true });
  }

  settingsButton?.addEventListener('click', () => toggleSettings(settings.hidden, true));
  modeButton?.addEventListener('click', () => changeMode(modeButton, panel.querySelector('.book-mode-status'), error));
  focusButton.addEventListener('click', () => setFullView(true, true));
  showControls.addEventListener('click', () => setFullView(false, true));
  if (!isPdf) panel.addEventListener('click', (event) => {
    if (!settings.hidden) {
      if (!settings.contains(event.target) && !settingsButton.contains(event.target)) toggleSettings(false);
      return;
    }
    if (page.contains(event.target) && document.getSelection()?.isCollapsed) {
      setFullView(!toolbar.hidden, toolbar.contains(document.activeElement));
    }
  }, { signal });
  panel.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (settings && !settings.hidden) toggleSettings(false, true);
    else if (toolbar.hidden) setFullView(false, true);
  }, { signal });

  function showError(message) {
    error.textContent = message;
    error.hidden = !message;
  }

  if (focus) heading.focus({ preventScroll: true });
  if (isPdf) {
    renderPdfPages(panel, book, activity, {
      page, frame, previous, next, finish, sectionLabel, progress, signal, reading, showError,
    });
    configurePageSwipe(page, () => panel.dataset.zoomed !== 'true', (step) => {
      (step < 0 ? previous : next).click();
    });
    return;
  }

  const content = panel.querySelector('.book-content');
  const measure = panel.querySelector('.book-measure');
  let section = book.position;
  let offset = book.offset ?? 0;
  let starts;
  let pageIndex;
  let lastLayout;
  let finished = false;
  let savingProgress = false;

  function paginate(index) {
    const lineHeight = parseFloat(getComputedStyle(measure).lineHeight);
    const height = Math.max(frame.getBoundingClientRect().height, lineHeight);
    const result = pageStarts(book.sections[index], (text) => {
      measure.textContent = text;
      return measure.getBoundingClientRect().height <= height;
    });
    measure.textContent = '';
    return result;
  }

  function renderPage() {
    const text = book.sections[section];
    const following = starts.findIndex(start => start > offset);
    pageIndex = (following < 0 ? starts.length : following) - 1;
    const end = starts[pageIndex + 1] ?? text.length;
    const visibleText = text.slice(starts[pageIndex], end);
    if (content.textContent !== visibleText) content.textContent = visibleText;
    frame.scrollTop = 0;
    sectionLabel.textContent = `Section ${section + 1} of ${book.count}`;
    progress.style.inlineSize = `${100 * (section + (text ? end / text.length : 1)) / book.count}%`;
    previous.disabled = section === 0 && pageIndex === 0;
    const atEnd = section === book.count - 1 && pageIndex === starts.length - 1;
    next.hidden = atEnd;
    finish.hidden = !atEnd;
    finish.textContent = finished ? 'Recorded' : 'Mark read';
    finish.disabled = finished;
  }

  function reflow() {
    const { width, height } = frame.getBoundingClientRect();
    const { fontFamily, fontSize, lineHeight } = getComputedStyle(measure);
    const layout = [width, height, fontFamily, fontSize, lineHeight].join('|');
    if (lastLayout === layout) return;
    lastLayout = layout;
    starts = paginate(section);
    renderPage();
  }

  async function recordSection(index) {
    const pdfPage = book.pageEnds?.[index];
    const progress = book.pageEnds ? (pdfPage ? { pdfPages: [pdfPage] } : null) : { sections: [index] };
    if (progress) await activity.record([{ ...reading, ...progress, date: localDay().date }]);
  }

  async function turnPage(step, button) {
    if (savingProgress || modeButton?.disabled) return;
    let targetPage = pageIndex + step;
    let targetSection = section;
    let targetStarts = starts;
    if (targetPage < 0 || targetPage >= starts.length) {
      targetSection += step;
      if (targetSection < 0 || targetSection >= book.count) return;
      targetStarts = paginate(targetSection);
      targetPage = step < 0 ? targetStarts.length - 1 : 0;
    }
    const oldStarts = starts;
    const targetOffset = targetStarts[targetPage];
    savingProgress = true;
    showError('');
    try {
      await saveBookPosition(book.id, targetSection, targetOffset);
      const completed = section;
      section = targetSection;
      offset = targetOffset;
      if (!signal.aborted) {
        starts = starts === oldStarts ? targetStarts : paginate(section);
        renderPage();
        if (button && (button.hidden || button.disabled)) page.focus({ preventScroll: true });
      }
      if (targetSection > completed) await recordSection(completed).catch(() => {
        showError('Your place is saved. The activity report could not be updated.');
      });
    } catch {
      showError('Could not save your reading position.');
    } finally {
      savingProgress = false;
    }
  }

  previous.addEventListener('click', event => void turnPage(-1, event.currentTarget));
  next.addEventListener('click', event => void turnPage(1, event.currentTarget));
  configurePageSwipe(page, () => settings.hidden && frame.scrollHeight <= frame.clientHeight + 1, turnPage);
  finish.addEventListener('click', async () => {
    if (savingProgress) return;
    savingProgress = true;
    finish.disabled = true;
    showError('');
    try {
      await recordSection(section);
      finished = true;
      finish.textContent = 'Recorded';
      if (!signal.aborted) page.focus({ preventScroll: true });
    } catch {
      finish.disabled = false;
      showError('Could not update the activity report. Try again.');
    } finally {
      savingProgress = false;
    }
  });
  configureAppearance(panel, toggleSettings, reflow);
  reflow();
  document.fonts.addEventListener('loadingdone', () => {
    lastLayout = undefined;
    reflow();
  }, { signal });
  const viewport = new ResizeObserver(reflow);
  viewport.observe(frame);
  signal.addEventListener('abort', () => viewport.disconnect(), { once: true });
  activity.foreground(reading, panel);
}

function configurePageSwipe(page, canSwipe, turnPage) {
  let swipe;
  page.addEventListener('touchstart', event => {
    swipe = undefined;
    if (event.touches.length !== 1 || !canSwipe() || !document.getSelection()?.isCollapsed) return;
    const touch = event.touches[0];
    const { left, right, width } = page.getBoundingClientRect();
    const edgeWidth = Math.min(width / 4, 96);
    const step = touch.clientX < left + edgeWidth ? -1 : touch.clientX > right - edgeWidth ? 1 : 0;
    if (step) swipe = { id: touch.identifier, x: touch.clientX, y: touch.clientY, step };
  }, { passive: true });
  page.addEventListener('touchmove', event => {
    if (!swipe) return;
    const touch = event.touches[0];
    if (event.touches.length !== 1 || touch.identifier !== swipe.id) {
      swipe = undefined;
      return;
    }
    const dx = Math.abs(touch.clientX - swipe.x);
    const dy = Math.abs(touch.clientY - swipe.y);
    if (dx > 12 && dx >= dy) swipe = undefined;
    else if (dy > 8 && dy > 1.5 * dx && event.cancelable) event.preventDefault();
  }, { passive: false });
  page.addEventListener('touchend', event => {
    if (!swipe) return;
    const { id, x, y, step } = swipe;
    swipe = undefined;
    const touch = Array.from(event.changedTouches).find(item => item.identifier === id);
    if (event.touches.length || !touch || !document.getSelection()?.isCollapsed) return;
    const dx = Math.abs(touch.clientX - x);
    const dy = Math.abs(touch.clientY - y);
    if (dy < 48 || dy <= 1.5 * dx) return;
    if (event.cancelable) event.preventDefault();
    void turnPage(step);
  }, { passive: false });
  page.addEventListener('touchcancel', () => { swipe = undefined; }, { passive: true });
}
