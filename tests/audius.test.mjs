import assert from 'node:assert/strict';
import test from 'node:test';

import { audiusTracks } from '../web/audius-provider.js';

test('Audius serves only public, free streams and sends searches without credentials', async context => {
  const track = {
    id: 'mRqz49r',
    title: 'A track',
    user: { name: 'An artist' },
    is_streamable: true,
    access: { stream: true },
    permalink: '/artist/track',
  };
  const items = [
    track,
    { ...track, is_streamable: false },
    { ...track, access: { stream: false } },
    { ...track, stream_conditions: { usdc_purchase: { price: 100 } } },
    { ...track, is_stream_gated: true },
    { ...track, is_unlisted: true },
    { ...track, id: '../other' },
    { ...track, permalink: '//example.org/song' },
    { ...track, permalink: '/artist/../' },
    null,
  ];
  const fetch = context.mock.method(globalThis, 'fetch', async () => Response.json({ data: items }));
  const signal = new AbortController().signal;
  assert.deepEqual(await audiusTracks('House & Soul', signal), [{
    id: 'mRqz49r',
    title: 'A track',
    artist: 'An artist',
    page: 'https://audius.co/artist/track',
    stream: 'https://api.audius.co/v1/tracks/mRqz49r/stream?app_name=SmartBot',
  }]);

  const [url, options] = fetch.mock.calls[0].arguments;
  assert.equal(new URL(url).pathname, '/v1/tracks/search');
  assert.equal(new URL(url).searchParams.get('query'), 'House & Soul');
  assert.deepEqual(options, { signal, cache: 'no-store', credentials: 'omit' });

  assert.equal((await audiusTracks('', signal)).length, 1);
  assert.equal(new URL(fetch.mock.calls[1].arguments[0]).pathname, '/v1/tracks/recommended');
  fetch.mock.mockImplementation(async () => new Response(null, { status: 429 }));
  await assert.rejects(audiusTracks('', signal), /unavailable/);
});

test('Audius search uses the app asset router on Android', async context => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'location');
  Object.defineProperty(globalThis, 'location', {
    configurable: true, value: new URL('https://appassets.androidplatform.net/assets/index.html'),
  });
  context.after(() => {
    if (original) Object.defineProperty(globalThis, 'location', original);
    else delete globalThis.location;
  });
  const fetch = context.mock.method(globalThis, 'fetch', async () => Response.json({ data: [] }));
  await audiusTracks('House & Soul');
  const url = new URL(fetch.mock.calls[0].arguments[0], location.href);
  assert.equal(url.origin, location.origin);
  assert.equal(url.pathname, '/assets/api/audius/search');
  assert.equal(url.searchParams.get('query'), 'House & Soul');
});
