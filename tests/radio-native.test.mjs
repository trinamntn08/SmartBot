import assert from 'node:assert/strict';
import test from 'node:test';

import { radioStations } from '../web/radio-provider.js';

const bridge = {};
globalThis.SmartBotPodcasts = bridge;
const { createRadioPlayer } = await import('../web/radio-player.js');
delete globalThis.SmartBotPodcasts;

const [franceinfo, franceInter] = radioStations;

function setupRadio(context) {
  const requests = [];
  bridge.postMessage = payload => requests.push(JSON.parse(payload));
  const document = new EventTarget();
  const network = { onLine: true };
  for (const [name, value] of Object.entries({ document, navigator: network })) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, configurable: true });
    context.after(() => {
      if (previous) Object.defineProperty(globalThis, name, previous);
      else delete globalThis[name];
    });
  }
  const title = {};
  const status = {};
  const retry = new EventTarget();
  const stop = new EventTarget();
  const controls = {
    '[data-radio-title]': title,
    '[role="status"]': status,
    '[data-radio-retry]': retry,
    '[data-radio-stop]': stop,
  };
  const panel = { querySelector: selector => controls[selector] };
  const view = { querySelector: () => null, focus() {} };
  const beforePlayback = context.mock.fn();
  const player = createRadioPlayer(panel, view, beforePlayback);

  function nextRequest(action) {
    const request = requests.shift();
    assert.equal(request?.source, 'radio');
    assert.equal(request.action, action);
    return request;
  }

  async function reply({ requestId }, value) {
    bridge.onmessage({ data: JSON.stringify({ requestId, value }) });
    await Promise.resolve();
  }

  return { player, panel, title, status, retry, stop, beforePlayback, document, network, nextRequest, reply, requests };
}

test('native radio restores the service station and sends Stop without needing WebView audio', async context => {
  const radio = setupRadio(context);
  const { player, panel, title, status, stop, beforePlayback, document, nextRequest, reply } = radio;
  await reply(nextRequest('state'), { station: franceinfo, status: 'live' });
  assert.equal(title.textContent, franceinfo.name);
  assert.equal(status.textContent, 'Live');
  assert.equal(beforePlayback.mock.callCount(), 0);

  document.hidden = true;
  document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(radio.requests.length, 0);
  await reply({ requestId: 0 }, { radio: { station: franceinfo, status: 'buffering' } });
  assert.equal(status.textContent, 'Buffering…');

  document.hidden = false;
  document.dispatchEvent(new Event('visibilitychange'));
  await reply(nextRequest('state'), { station: franceinfo, status: 'live' });
  assert.equal(status.textContent, 'Live');
  stop.dispatchEvent(new Event('click'));
  await reply(nextRequest('stop'), null);
  assert.equal(panel.hidden, true);

  player.play(franceInter);
  const tune = nextRequest('play');
  assert.deepEqual(tune.station, { name: franceInter.name, url: franceInter.url });
  assert.equal(beforePlayback.mock.callCount(), 1);
  await reply(tune, { station: franceInter, status: 'live' });
  assert.equal(status.textContent, 'Live');
});

test('native radio ignores an older station reply after a switch and offers retry on failure', async context => {
  const { player, title, status, retry, network, nextRequest, reply } = setupRadio(context);
  await reply(nextRequest('state'), null);
  player.play(franceinfo);
  const older = nextRequest('play');
  player.play(franceInter);
  const recent = nextRequest('play');
  await reply(recent, { station: franceInter, status: 'unavailable' });
  await reply(older, { station: franceinfo, status: 'live' });
  assert.equal(title.textContent, franceInter.name);
  assert.equal(status.textContent, 'Stream unavailable. Try again.');
  assert.equal(retry.hidden, false);

  network.onLine = false;
  retry.dispatchEvent(new Event('click'));
  await reply(nextRequest('stop'), null);
  assert.equal(status.textContent, 'Connect to the internet to listen.');
  network.onLine = true;
  retry.dispatchEvent(new Event('click'));
  const resumed = nextRequest('play');
  assert.equal(resumed.station.url, franceInter.url);
  await reply(resumed, { station: franceInter, status: 'live' });
  assert.equal(retry.hidden, true);
});
