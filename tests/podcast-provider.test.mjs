import assert from 'node:assert/strict';
import { test } from 'node:test';

test('an Android build without a hosted service can search and import RSS', async t => {
  const origin = 'https://appassets.androidplatform.net';
  globalThis.location = { origin, hostname: new URL(origin).hostname };
  globalThis.document = { querySelector: () => null };
  t.after(() => {
    delete globalThis.location;
    delete globalThis.document;
  });
  const feedUrl = 'https://feeds.soundcloud.com/users/soundcloud:users:123/sounds.rss';
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (path, options) => {
    const url = new URL(path, `${origin}/assets/index.html`);
    requests.push({ path: url.pathname, params: Object.fromEntries(url.searchParams), method: options.method });
    return url.pathname.endsWith('/search')
      ? Response.json({ results: [
        { collectionName: 'Sample Show', artistName: 'Sample Publisher', feedUrl },
        { collectionName: 'No RSS link' },
      ] })
      : Response.json({ error: 'The podcast source could not be reached. Try again.' }, { status: 502 });
  });

  const { searchPodcasts, loadPodcast } = await import('../web/podcast-provider.js');
  assert.deepEqual(await searchPodcasts('Sample Show'), {
    shows: [{ title: 'Sample Show', publisher: 'Sample Publisher', feedUrl }], limited: false,
  });
  await assert.rejects(loadPodcast(feedUrl), /podcast source could not be reached/);
  await assert.rejects(loadPodcast('https://127.0.0.1/feed'), /public HTTPS podcast RSS link/);
  assert.deepEqual(requests, [
    { path: '/assets/api/podcasts/search', params: { q: 'Sample Show' }, method: undefined },
    { path: '/assets/api/podcasts/feed', params: { url: feedUrl }, method: undefined },
  ]);
});

test('a hosted podcast service only receives validated public feed links', async t => {
  const origin = 'https://smartbot.example';
  const backend = 'https://podcasts.example';
  globalThis.location = { origin, hostname: new URL(origin).hostname };
  globalThis.document = { querySelector: () => ({ content: backend }) };
  t.after(() => {
    delete globalThis.location;
    delete globalThis.document;
  });
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ episodes: [] }));
  const { loadPodcast } = await import('../web/podcast-provider.js?hosted');
  for (const link of [
    'https://user:dummy-password@feeds.example/show.rss',
    'https://feeds.example/show.rss?access_token=dummy-token',
    'https://feeds.example/show.rss?%72EFRESH_TOKEN=dummy-token',
    'https://feeds.example/show.rss?api_key=dummy-key',
  ]) {
    await assert.rejects(loadPodcast(link), /public HTTPS podcast RSS link/);
  }
  assert.equal(fetch.mock.callCount(), 0);
  const feed = 'https://feeds.example/show.rss?format=rss';
  await loadPodcast(feed);
  const [url, request] = fetch.mock.calls[0].arguments;
  assert.equal(url, `${backend}/api/podcasts/feed`);
  assert.deepEqual(JSON.parse(request.body), { url: feed });
});
