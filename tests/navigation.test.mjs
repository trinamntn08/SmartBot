import assert from 'node:assert/strict';
import test from 'node:test';

import { enableBackSwipe, screenHistory } from '../web/navigation.js';

function setup(context) {
  const window = new EventTarget();
  window.closest = () => null;
  const location = { hash: '#markets' };
  const history = {
    length: 2,
    state: null,
    pushState: context.mock.fn(state => { history.state = state; }),
    replaceState: context.mock.fn(state => { history.state = state; }),
    back: context.mock.fn(),
  };
  const document = { getSelection: () => ({ isCollapsed: true }) };
  for (const [name, value] of Object.entries({ window, location, history, document })) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, configurable: true });
    context.after(() => {
      if (previous) Object.defineProperty(globalThis, name, previous);
      else delete globalThis[name];
    });
  }
  return { window, location, history };
}

test('detail screens get a history entry and restore only on the owning route', context => {
  const { window, location, history } = setup(context);
  const lifecycle = new AbortController();
  const render = context.mock.fn();
  const screen = screenHistory(render, lifecycle.signal);
  assert.equal(screen.current(), undefined);
  screen.open('NVDA');
  assert.equal(screen.current(), 'NVDA');
  assert.equal(history.pushState.mock.callCount(), 1);
  const chart = history.state;

  screen.back();
  assert.equal(history.back.mock.callCount(), 1);
  history.state = null;
  window.dispatchEvent(new Event('popstate'));
  history.state = chart;
  window.dispatchEvent(new Event('popstate'));
  assert.deepEqual(render.mock.calls.map(call => call.arguments[0]), ['NVDA', undefined, 'NVDA']);

  screen.replace('AAPL');
  assert.equal(screen.current(), 'AAPL');
  assert.equal(history.pushState.mock.callCount(), 1);
  location.hash = '#news';
  window.dispatchEvent(new Event('popstate'));
  screen.open('TSLA');
  lifecycle.abort();
  location.hash = '#markets';
  window.dispatchEvent(new Event('popstate'));
  assert.deepEqual(render.mock.calls.map(call => call.arguments[0]), ['NVDA', undefined, 'NVDA', 'AAPL']);
  assert.equal(history.pushState.mock.callCount(), 1);
});

function swipe(surface, start, end, move) {
  const touch = ([clientX, clientY]) => ({ identifier: 1, clientX, clientY });
  function fire(type, touches, changedTouches = []) {
    const event = new Event(type, { cancelable: true });
    Object.assign(event, { touches, changedTouches });
    surface.dispatchEvent(event);
    return event;
  }
  fire('touchstart', [touch(start)]);
  if (move) fire(move === 'cancel' ? 'touchcancel' : 'touchmove', move === 'cancel' ? [] : [touch(move)]);
  return fire('touchend', [], [touch(end)]);
}

test('a long right swipe from the left edge goes back, and other gestures stay available', context => {
  const { window, history } = setup(context);
  enableBackSwipe();
  assert.equal(swipe(window, [16, 200], [108, 210], [34, 202]).defaultPrevented, true);
  swipe(window, [64, 200], [172, 202]);
  swipe(window, [18, 200], [62, 200]);
  swipe(window, [18, 200], [100, 300], [28, 245]);
  swipe(window, [18, 200], [120, 200], 'cancel');
  swipe(window, [18, 200], [1, 200]);
  window.navigation = { canGoBack: false };
  swipe(window, [18, 200], [120, 200]);
  assert.equal(history.back.mock.callCount(), 1);
});
