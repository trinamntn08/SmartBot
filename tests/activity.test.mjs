import assert from 'node:assert/strict';
import test from 'node:test';
import { activityIntervals, mergeActivity, summarizeActivity, trackForegroundActivity } from '../web/activity.js';
import { updateReading } from '../web/planner.js';

test('a timed interval is split by local midnight and keeps all elapsed time', () => {
  const before = new Date(2026, 10, 24, 23, 59, 57).valueOf();
  const after = new Date(2026, 10, 25, 0, 0, 2).valueOf();
  assert.deepEqual(activityIntervals({ category: 'podcasts' }, before, after), [
    { category: 'podcasts', date: '2026-11-24', ms: 3000 },
    { category: 'podcasts', date: '2026-11-25', ms: 2000 },
  ]);
});

test('book page and section counts remain distinct across repeated actions', () => {
  const book = { category: 'reading', topic: 'Introduction' };
  const first = mergeActivity(null, { ...book, ms: 1800, pdfPages: [1], sections: [0] });
  const again = mergeActivity(first, { ...book, ms: 2500, pdfPages: [1, 3], sections: [0, 1] });
  const log = { ...book, ms: 0, pages: 5, manual: true };
  const [reading] = summarizeActivity([again, log]);
  assert.deepEqual(reading.details, [{ label: 'Introduction', ms: 4300, pages: 7, sections: 2 }]);
});

test('historical reading time contributes without interpreting a bookmark as pages read', () => {
  const entry = { status: 'completed', book: { id: 1, title: 'Book', page: 48 }, outcome: { minutes: 9, page: 48 } };
  const date = '2026-11-24';
  const routine = { plans: { [date]: { reading: entry } }, book: { id: 1, page: 48 } };
  assert.equal(summarizeActivity([], entry)[0].ms, 9 * 60_000);
  assert.equal(summarizeActivity([], entry)[0].pages, 0);
  updateReading(routine, date, { type: 'undo' });
  assert.equal(summarizeActivity([], entry)[0].ms, 0);
  assert.equal(routine.book.page, 48);
});

test('foreground tracking stops at the idle cutoff and flushes on hide and navigation', t => {
  const start = new Date(2026, 10, 24, 12).valueOf();
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: start });
  t.mock.method(performance, 'now', () => Date.now() - start);
  const document = Object.assign(new EventTarget(), { hidden: false, hasFocus: () => true });
  globalThis.document = document;
  globalThis.window = new EventTarget();
  t.after(() => {
    delete globalThis.document;
    delete globalThis.window;
  });

  const entries = [];
  const track = trackForegroundActivity(records => entries.push(...records));
  const total = () => entries.reduce((sum, entry) => sum + entry.ms, 0);
  const advance = ms => t.mock.timers.tick(ms);
  const book = { category: 'reading', id: 'book:1' };

  advance(15_000);
  assert.equal(total(), 0);
  track(book, { isConnected: true });
  for (let checkpoint = 0; checkpoint < 8; checkpoint++) advance(15_000);
  assert.equal(entries.length, 8);
  assert.equal(total(), 120_000);
  advance(60_000);
  assert.equal(total(), 120_000);

  document.dispatchEvent(new Event('pointerdown'));
  advance(7_000);
  document.hidden = true;
  document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(total(), 127_000);
  advance(30_000);
  document.hidden = false;
  document.dispatchEvent(new Event('visibilitychange'));
  advance(9_000);
  track();
  assert.equal(total(), 136_000);
  advance(30_000);
  assert.equal(total(), 136_000);
});
