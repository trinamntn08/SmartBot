import { hasNativePodcastPlayer, nativePodcast, observeNativeRadioPlayback } from './podcast-native.js';

const startupTimeout = 15000;
const bufferingTimeout = 4000;
const reconnectDelays = [1000, 2000, 4000];
const minimumPlaybackForFreshRetries = 30;

function unavailableMessage() {
  return navigator.onLine ? 'Stream unavailable. Try again.' : 'Connect to the internet to listen.';
}

function createNativeRadioPlayer(show, hide, beforePlayback) {
  const request = (action, data) => nativePodcast(action, { source: 'radio', ...data });
  let state;
  let version = 0;
  let commands = 0;
  let synced = false;

  function render(next) {
    state = next;
    if (!state?.station) {
      hide();
      return;
    }
    const messages = { connecting: 'Connecting…', buffering: 'Buffering…', live: 'Live', paused: 'Paused' };
    const failed = state.status === 'unavailable';
    show(state.station, failed ? unavailableMessage() : messages[state.status], failed);
  }

  async function sync() {
    if (commands || document.hidden) return;
    const revision = version;
    try {
      const current = await request('state');
      if (revision !== version || commands) return;
      synced = true;
      render(current);
    } catch {
      // The next service event or foreground sync can restore the display.
    }
  }

  async function control(station) {
    const revision = ++version;
    const offline = station && !navigator.onLine;
    commands++;
    render(station ? { station, status: offline ? 'unavailable' : 'connecting' } : null);
    try {
      const current = station && !offline
        ? await request('play', { station: { name: station.name, url: station.url } })
        : await request('stop');
      if (revision !== version) return;
      synced = true;
      if (!offline) render(current);
    } catch {
      if (revision === version && station) render({ station, status: 'unavailable' });
    } finally {
      commands--;
    }
  }

  function play(station) {
    if (state?.station.url === station.url && ['connecting', 'buffering', 'live'].includes(state.status)) return;
    if (navigator.onLine) beforePlayback();
    void control(station);
  }

  function close() {
    if (state || commands || !synced) void control();
  }

  observeNativeRadioPlayback(current => {
    if (commands) return;
    version++;
    synced = true;
    render(current);
  });
  document.addEventListener('visibilitychange', sync);
  void sync();
  return {
    play, close,
    retry() { if (state?.station) play(state.station); },
    remove(removed) { if (state?.station.url === removed.url) close(); },
  };
}

export function createRadioPlayer(panel, view, beforePlayback) {
  const title = panel.querySelector('[data-radio-title]');
  const status = panel.querySelector('[role="status"]');
  const retry = panel.querySelector('[data-radio-retry]');
  const stop = panel.querySelector('[data-radio-stop]');

  function show(next, message, canRetry = false) {
    title.textContent = next.name;
    panel.hidden = false;
    if (status.textContent !== message) status.textContent = message;
    const retryHadFocus = document.activeElement === retry;
    retry.hidden = !canRetry;
    if (!canRetry && retryHadFocus) stop.focus();
  }

  function hide() {
    panel.hidden = true;
    status.textContent = '';
  }

  const player = hasNativePodcastPlayer
    ? createNativeRadioPlayer(show, hide, beforePlayback)
    : createBrowserRadioPlayer(show, hide, beforePlayback);
  retry.addEventListener('click', player.retry);
  stop.addEventListener('click', () => {
    player.close();
    (view.querySelector('a[href="#radio"][aria-current], h1[tabindex]') ?? view).focus();
  });
  return player;
}

function createBrowserRadioPlayer(show, hide, beforePlayback) {
  let station;
  let audio;
  let timer;

  function clearTimer() {
    clearTimeout(timer);
    timer = undefined;
  }

  function resetAudio(connection) {
    connection.pause();
    connection.removeAttribute('src');
    connection.load();
  }

  function disconnect() {
    clearTimer();
    const previous = audio;
    audio = undefined;
    if (previous) resetAudio(previous);
  }

  function close() {
    disconnect();
    station = undefined;
    hide();
  }

  function play(next) {
    if (audio && station?.url === next.url) return;
    disconnect();
    station = next;
    show(next, 'Connecting…');

    function fail() {
      disconnect();
      show(next, unavailableMessage(), true);
    }

    if (!navigator.onLine) {
      fail();
      return;
    }
    beforePlayback();
    const connection = new Audio();
    audio = connection;
    let reconnects = 0;
    let attempt = 0;
    let reconnecting = false;
    let playbackStart;

    function waitForPlayback() {
      timer ??= setTimeout(recover, playbackStart === undefined ? startupTimeout : bufferingTimeout);
    }

    function refreshRetryBudget() {
      if (playbackStart !== undefined && connection.currentTime - playbackStart >= minimumPlaybackForFreshRetries) {
        reconnects = 0;
      }
    }

    function recover() {
      if (audio !== connection || reconnecting) return;
      refreshRetryBudget();
      if (!navigator.onLine || reconnects === reconnectDelays.length) {
        fail();
        return;
      }
      reconnecting = true;
      clearTimer();
      resetAudio(connection);
      show(next, 'Reconnecting…');
      timer = setTimeout(() => {
        if (audio !== connection) return;
        if (navigator.onLine) connect();
        else fail();
      }, reconnectDelays[reconnects++]);
    }

    function connect() {
      clearTimer();
      reconnecting = false;
      playbackStart = undefined;
      const currentAttempt = ++attempt;
      waitForPlayback();
      // Reuse the element that received the tap so mobile playback can resume automatically.
      connection.src = attempt > 1 ? next.fallbackUrl ?? next.url : next.url;
      connection.play().catch(error => {
        if (audio !== connection || reconnecting || currentAttempt !== attempt) return;
        if (error.name === 'NotAllowedError') fail();
        else recover();
      });
    }

    connection.addEventListener('playing', () => {
      if (audio !== connection || reconnecting) return;
      clearTimer();
      refreshRetryBudget();
      playbackStart = connection.currentTime;
      show(next, 'Live');
    });
    connection.addEventListener('waiting', () => {
      if (audio !== connection || reconnecting) return;
      if (playbackStart !== undefined) show(next, 'Buffering…');
      waitForPlayback();
    });
    for (const event of ['error', 'ended']) {
      connection.addEventListener(event, recover);
    }
    connect();
  }

  return {
    play, close,
    retry() { if (station) play(station); },
    remove(removed) { if (station?.url === removed.url) close(); },
  };
}
