import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveRoute } from '../web/routes.js';

const resolve = (hash) => resolveRoute(hash, () => null);

test('recognizes library routes and rejects unsafe or malformed book IDs', () => {
  assert.equal(resolve('#books').page, 'books');
  assert.equal(resolve('#book=27').bookId, 27);
  for (const hash of ['#book=0', '#book=01', '#book=9007199254740992', '#book=1/foo']) {
    assert.equal(resolve(hash).page, 'workspace');
    assert.equal(resolve(hash).bookId, undefined);
  }
});

test('resolves current and saved stories including malformed escaped URLs', () => {
  const url = 'https://example.test/a=b';
  const story = resolve('#story=' + encodeURIComponent(url));
  assert.equal(story.page, 'news');
  assert.equal(story.storyUrl, url);
  assert.equal(story.fromSaved, false);
  const saved = resolve('#saved-story=%ZZ');
  assert.equal(saved.storyUrl, '');
  assert.equal(saved.fromSaved, true);
  assert.equal(resolve('#saved-news').isSavedNews, true);
});

test('preserves section previews, workspace editing, and remembered listening routes', () => {
  assert.equal(resolve('').page, 'workspace');
  assert.equal(resolve('#unknown').page, 'workspace');
  assert.equal(resolve('#workspace-edit').editWorkspace, true);
  assert.equal(resolve('#languages').section.id, 'languages');
  assert.equal(resolve('#today').page, 'today');
  const listening = resolveRoute('#listen', (route) => {
    assert.equal(route, 'listen');
    return 'radio';
  });
  assert.equal(listening.page, 'radio');
  assert.equal(listening.listenPage, 'radio');
});
