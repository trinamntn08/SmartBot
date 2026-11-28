import assert from 'node:assert/strict';
import test from 'node:test';

import { listenHeader, listeningPage } from '../web/listen-header.js';

test('Listen remembers the rendered tab and works without storage', context => {
  const key = 'smartbot-listen-section';
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const preferences = new Map([[key, 'tracks']]);
  const storage = {
    getItem(name) { return preferences.get(name); },
    setItem(name, value) { preferences.set(name, value); },
  };
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  context.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  });

  assert.equal(listeningPage('listen'), 'tracks');
  assert.equal(listeningPage('music'), 'podcasts');
  assert.equal(preferences.get(key), 'tracks');

  const radio = listenHeader('radio');
  assert.match(radio, /href="#radio" aria-current="page"/);
  assert.doesNotMatch(radio, /data-listen-search/);
  assert.equal(preferences.get(key), 'radio');
  assert.equal(listeningPage('listen'), 'radio');

  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() { throw new Error('Storage is disabled'); },
  });
  assert.equal(listeningPage('listen'), 'podcasts');
  const podcasts = listenHeader('podcasts', 'podcast-search');
  assert.match(podcasts, /href="#podcasts" aria-current="page"/);
  assert.match(podcasts, /aria-controls="podcast-search" aria-label="Search podcasts"/);
  assert.match(podcasts, /<form id="podcast-search"/);
});
