import assert from 'node:assert/strict';
import test from 'node:test';

import { createRadioPlayer } from '../web/radio-player.js';
import { radioStations } from '../web/radio-provider.js';

const [franceinfo, franceInter] = radioStations;

function setupPlayer(context) {
  const { timers } = context.mock;
  timers.enable({ apis: ['setTimeout'] });
  const connections = [];
  const network = { onLine: true };
  class TestAudio extends EventTarget {
    currentTime = 0;
    plays = 0;

    constructor() {
      super();
      connections.push(this);
    }

    play() {
      this.plays++;
      return Promise.resolve();
    }

    pause() {}

    removeAttribute(name) {
      assert.equal(name, 'src');
      this.src = '';
    }

    load() {
      this.currentTime = 0;
    }

    emit(type) {
      this.dispatchEvent(new Event(type));
    }
  }
  for (const [name, value] of Object.entries({ Audio: TestAudio, document: {}, navigator: network })) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    context.after(() => {
      if (original) Object.defineProperty(globalThis, name, original);
      else delete globalThis[name];
    });
  }
  const status = {};
  const retry = new EventTarget();
  const stop = new EventTarget();
  const controls = {
    '[data-radio-title]': {},
    '[role="status"]': status,
    '[data-radio-retry]': retry,
    '[data-radio-stop]': stop,
  };
  const panel = { querySelector: selector => controls[selector] };
  const view = { querySelector: () => null, focus() {} };
  const beforePlayback = context.mock.fn();
  const player = createRadioPlayer(panel, view, beforePlayback);
  return { player, panel, status, retry, stop, connections, network, timers, beforePlayback };
}

test('radio switches to the lower-bandwidth stream and refreshes retries after sustained playback', context => {
  const { player, status, retry, connections, timers, beforePlayback } = setupPlayer(context);
  player.play(franceinfo);
  const [audio] = connections;
  assert.equal(audio.src, franceinfo.url);
  audio.emit('playing');
  for (const event of ['ended', 'error', 'ended', 'error']) {
    audio.currentTime = 31;
    audio.emit(event);
    assert.equal(status.textContent, 'Reconnecting…');
    assert.equal(retry.hidden, true);
    timers.tick(1000);
    assert.equal(audio.src, franceinfo.fallbackUrl);
    audio.emit('playing');
    assert.equal(status.textContent, 'Live');
  }
  audio.currentTime = 31;
  audio.emit('waiting');
  audio.emit('playing');
  audio.currentTime = 32;
  audio.emit('error');
  timers.tick(1000);
  assert.equal(audio.plays, 6);
  assert.equal(connections.length, 1);
  assert.equal(beforePlayback.mock.callCount(), 1);
});

test('repeated ten-second streams exhaust the retries and manual Retry tunes to the original stream', context => {
  const { player, status, retry, connections, timers } = setupPlayer(context);
  player.play(franceinfo);
  const [audio] = connections;
  for (const [index, delay] of [1000, 2000, 4000].entries()) {
    audio.emit('playing');
    audio.currentTime = 10;
    audio.emit('waiting');
    timers.tick(4000);
    assert.equal(status.textContent, 'Reconnecting…');
    timers.tick(delay - 1);
    assert.equal(audio.plays, index + 1);
    timers.tick(1);
    assert.equal(audio.plays, index + 2);
  }
  audio.emit('playing');
  audio.currentTime = 10;
  audio.emit('waiting');
  timers.tick(4000);
  timers.tick(60000);
  assert.equal(audio.plays, 4);
  assert.equal(status.textContent, 'Stream unavailable. Try again.');
  assert.equal(retry.hidden, false);

  retry.dispatchEvent(new Event('click'));
  const replacement = connections.at(-1);
  assert.notEqual(replacement, audio);
  assert.equal(replacement.src, franceinfo.url);
  replacement.emit('playing');
  assert.equal(status.textContent, 'Live');
  assert.equal(retry.hidden, true);
});

test('a late rejection from the interrupted play call leaves the new attempt live', async context => {
  const { player, status, connections, timers } = setupPlayer(context);
  player.play(franceinfo);
  const [audio] = connections;
  const pending = Promise.withResolvers();
  context.mock.method(audio, 'play', () => pending.promise, { times: 1 });
  audio.emit('error');
  timers.tick(1000);
  audio.emit('error');
  timers.tick(2000);
  audio.emit('playing');
  pending.reject(new DOMException('Playback was interrupted.', 'AbortError'));
  await Promise.resolve();

  assert.equal(audio.src, franceinfo.fallbackUrl);
  assert.equal(status.textContent, 'Live');
});

test('waiting events share one buffering deadline and playback resumes without a retry if buffering ends', context => {
  const { player, status, connections, timers } = setupPlayer(context);
  player.play(franceinfo);
  const [audio] = connections;
  audio.emit('waiting');
  timers.tick(10000);
  assert.equal(status.textContent, 'Connecting…');
  audio.emit('playing');
  audio.emit('waiting');
  assert.equal(status.textContent, 'Buffering…');
  timers.tick(3000);
  audio.emit('playing');
  timers.tick(10000);
  assert.equal(status.textContent, 'Live');
  assert.equal(audio.plays, 1);

  audio.emit('waiting');
  timers.tick(3000);
  audio.emit('waiting');
  timers.tick(1000);
  assert.equal(status.textContent, 'Reconnecting…');
  timers.tick(1000);
  assert.equal(audio.plays, 2);
});

test('a saved custom station reconnects to its original URL', context => {
  const { player, status, connections, timers } = setupPlayer(context);
  const station = { name: 'Local radio', url: 'https://radio.example/live.mp3' };
  player.play(station);
  const [audio] = connections;
  audio.emit('playing');
  audio.currentTime = 10;
  audio.emit('waiting');
  timers.tick(4000);
  assert.equal(status.textContent, 'Reconnecting…');
  timers.tick(1000);
  assert.equal(audio.src, station.url);
  assert.equal(audio.plays, 2);
});

test('switching stations, stopping or going offline during retry keeps the old stream disconnected', context => {
  const { player, panel, status, retry, stop, connections, network, timers } = setupPlayer(context);
  player.play(franceinfo);
  const [first] = connections;
  first.emit('ended');
  player.play(franceInter);
  const [, second] = connections;
  second.emit('playing');
  first.emit('error');
  timers.tick(1000);
  assert.equal(first.plays, 1);
  assert.equal(status.textContent, 'Live');

  second.emit('error');
  stop.dispatchEvent(new Event('click'));
  timers.tick(1000);
  assert.equal(second.plays, 1);
  assert.equal(panel.hidden, true);

  player.play(franceInter);
  const third = connections.at(-1);
  third.emit('error');
  network.onLine = false;
  timers.tick(1000);
  assert.equal(third.plays, 1);
  assert.equal(status.textContent, 'Connect to the internet to listen.');
  assert.equal(retry.hidden, false);
});
