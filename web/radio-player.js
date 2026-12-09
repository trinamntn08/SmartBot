const startupTimeout = 15000;
const bufferingTimeout = 4000;
const reconnectDelays = [1000, 2000, 4000];
const minimumPlaybackForFreshRetries = 30;

export function createRadioPlayer(panel, view, beforePlayback) {
  const title = panel.querySelector('[data-radio-title]');
  const status = panel.querySelector('[role="status"]');
  const retry = panel.querySelector('[data-radio-retry]');
  const stop = panel.querySelector('[data-radio-stop]');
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
    panel.hidden = true;
    status.textContent = '';
  }

  function play(next) {
    if (audio && station?.url === next.url) return;
    disconnect();
    station = next;
    title.textContent = next.name;
    panel.hidden = false;
    const retryHadFocus = document.activeElement === retry;
    retry.hidden = true;
    if (retryHadFocus) stop.focus();

    function fail() {
      disconnect();
      status.textContent = navigator.onLine ? 'Stream unavailable. Try again.' : 'Connect to the internet to listen.';
      retry.hidden = false;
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
      status.textContent = 'Reconnecting…';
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
      status.textContent = 'Live';
    });
    connection.addEventListener('waiting', () => {
      if (audio !== connection || reconnecting) return;
      if (playbackStart !== undefined) status.textContent = 'Buffering…';
      waitForPlayback();
    });
    for (const event of ['error', 'ended']) {
      connection.addEventListener(event, recover);
    }
    status.textContent = 'Connecting…';
    connect();
  }

  retry.addEventListener('click', () => play(station));
  stop.addEventListener('click', () => {
    close();
    (view.querySelector('a[href="#radio"][aria-current], h1[tabindex]') ?? view).focus();
  });
  return { play, close, remove: removed => { if (station?.url === removed.url) close(); } };
}
