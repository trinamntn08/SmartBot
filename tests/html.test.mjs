import assert from 'node:assert/strict';
import test from 'node:test';
import { escapeHtml } from '../web/html.js';

test('escapes HTML text and double-quoted attribute values without changing apostrophes', () => {
  assert.equal(escapeHtml(`Café & <book title="L'été">`), "Café &amp; &lt;book title=&quot;L'été&quot;&gt;");
  assert.equal(escapeHtml(25), '25');
  assert.equal(escapeHtml(null), 'null');
});
