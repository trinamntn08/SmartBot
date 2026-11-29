import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const webRoot = new URL('../web/', import.meta.url);
const scope = new URL('https://smartbot.example/app/');
const contents = (path) => readFile(new URL(path, webRoot), 'utf8');

test('the service worker precaches the app entry, its local dependencies, and PDF data', async () => {
  let install;
  let fetchAsset;
  let requests;
  const pdfCacheSource = await contents('vendor/pdfjs/cache-files.js');
  const context = vm.createContext({
    URL,
    Request,
    self: {
      registration: { scope: scope.href },
      addEventListener(event, listener) {
        if (event === 'install') install = listener;
        if (event === 'fetch') fetchAsset = listener;
      },
    },
    importScripts(path) {
      assert.equal(path, './vendor/pdfjs/cache-files.js');
      vm.runInContext(pdfCacheSource, context, { filename: path });
    },
    caches: {
      async open() {
        return { addAll(entries) { requests = entries; } };
      },
    },
  });
  vm.runInContext(await contents('sw.js'), context, { filename: 'sw.js' });
  let installing;
  install({ waitUntil(promise) { installing = promise; } });
  await installing;

  for (const request of [
    new Request(new URL('api/youtube', scope), { method: 'POST', body: '{"key":"dummy-credential"}' }),
    new Request(new URL('api/youtube/status', scope)),
    new Request(new URL('.env', scope)),
    new Request(new URL('app.js.map', scope)),
  ]) {
    fetchAsset({ request, respondWith() { assert.fail('The service worker handled a private request'); } });
  }

  const cached = new Set(requests.map(({ url }) => url));
  for (const url of cached) {
    assert.ok(url.startsWith(scope.href), `precache URL must stay under the app scope: ${url}`);
    const path = url.slice(scope.href.length);
    const file = await stat(new URL(path, webRoot)).catch(() => null);
    assert.ok(file?.isFile(), `precache asset is missing: ${path}`);
  }

  const visited = new Set();
  async function check(path, parent = 'app shell') {
    if (visited.has(path)) return;
    visited.add(path);
    assert.ok(cached.has(new URL(path, scope).href), `${parent} requires offline asset ${path}`);

    // Vendor distributions and runtime PDF paths are checked explicitly below.
    if (path.startsWith('vendor/') || !/\.(html|js|css)$/.test(path)) return;
    const source = await contents(path);
    let references;
    if (path.endsWith('.html')) {
      references = source.matchAll(/<(?:script|link)\b[^>]*?\b(?:src|href)=["'](\.\.?\/[^"']+)["']/g);
    } else if (path.endsWith('.css')) {
      references = [
        ...source.matchAll(/url\(\s*["']?(\.\.?\/[^"'\s)]+)["']?\s*\)/g),
        ...source.matchAll(/@import\s+["'](\.\.?\/[^"']+)["']/g),
      ];
    } else {
      references = source.matchAll(/\b(?:from\s+|import\s*(?:\(\s*)?)["'](\.\.?\/[^"']+)["']/g);
    }
    for (const [, reference] of references) {
      const url = new URL(reference, new URL(path, scope));
      assert.ok(url.href.startsWith(scope.href), `${path} links outside the app scope: ${reference}`);
      await check(url.href.slice(scope.href.length), path);
    }
  }

  await check('index.html');
  await check('version.txt', 'Settings');
  await check('vendor/pdfjs/pdf.worker.min.js', 'PDF.js');
  for (const directory of ['cmaps', 'standard_fonts']) {
    const root = `vendor/pdfjs/${directory}/`;
    const entries = await readdir(new URL(root, webRoot), { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isFile() && !entry.name.startsWith('LICENSE')) await check(root + entry.name, 'PDF.js');
    }
  }
});
