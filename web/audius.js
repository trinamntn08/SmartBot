import { audiusTracks } from './audius-provider.js';
import { escapeHtml } from './html.js';
import { hasNativePodcastPlayer, nativePodcast, observeNativeAudiusPlayback } from './podcast-native.js';

const playIcon = '<svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';

export function renderAudius(section, player, searchToggle) {
  const form = document.getElementById(searchToggle.getAttribute('aria-controls'));
  const input = form.elements.query;
  const lifecycle = new AbortController();
  const options = { signal: lifecycle.signal };
  let request;
  let tracks = [];
  let query = '';
  section.innerHTML = `
    <h2 data-audius-heading>Recommended music</h2>
    <p class="audius-description">Free, ad-free tracks from Audius.</p>
    <p class="audius-status" role="status"></p>
    <button type="button" class="quiet" data-audius-retry hidden>Retry</button>
    <ul class="audius-tracks" role="list"></ul>
    <p class="audius-links">
      <a href="https://audius.co/legal/api-terms" rel="noopener noreferrer">Audius API terms</a>
      <a href="https://audius.co/documents/PrivacyPolicy.pdf" rel="noopener noreferrer">Audius privacy policy</a>
    </p>`;
  const heading = section.querySelector('[data-audius-heading]');
  const description = section.querySelector('.audius-description');
  const status = section.querySelector('[role="status"]');
  const retry = section.querySelector('[data-audius-retry]');
  const list = section.querySelector('ul');
  if (location.origin !== 'https://appassets.androidplatform.net') {
    for (const link of section.querySelectorAll('a')) link.target = '_blank';
  }

  async function load(nextQuery) {
    query = nextQuery;
    request?.abort();
    const pending = request = new AbortController();
    heading.textContent = query ? 'Search results' : 'Recommended music';
    description.hidden = Boolean(query);
    tracks = [];
    list.replaceChildren();
    retry.hidden = true;
    status.textContent = query ? 'Searching Audius…' : 'Loading tracks…';
    try {
      const results = await audiusTracks(query, pending.signal);
      if (pending.signal.aborted) return;
      tracks = results;
      list.innerHTML = tracks.map(({ title, artist }, index) => `<li>
        <button type="button" class="audius-play" data-track="${index}" aria-controls="audius-player"
          aria-label="Play ${escapeHtml(title)} by ${escapeHtml(artist)}">
          ${playIcon}<span><strong>${escapeHtml(title)}</strong><small>${escapeHtml(artist)}</small></span>
        </button>
      </li>`).join('');
      status.textContent = tracks.length ? '' : query ? 'No free tracks found. Try another search.' : 'No recommendations available.';
    } catch {
      if (pending.signal.aborted) return;
      status.textContent = navigator.onLine ? 'Could not load Audius tracks.' : 'Connect to the internet to listen to Audius.';
      retry.hidden = false;
    }
  }

  function closeSearch() {
    form.hidden = true;
    input.value = '';
    searchToggle.setAttribute('aria-expanded', 'false');
    searchToggle.focus();
    if (query) void load('');
  }

  searchToggle.hidden = false;
  searchToggle.addEventListener('click', () => {
    if (!form.hidden) {
      closeSearch();
      return;
    }
    form.hidden = false;
    searchToggle.setAttribute('aria-expanded', 'true');
    input.focus();
  }, options);
  form.addEventListener('submit', event => {
    event.preventDefault();
    void load(input.value.trim());
  }, options);
  form.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeSearch();
    }
  }, options);
  input.addEventListener('input', () => {
    if (!input.value && query) void load('');
  }, options);
  retry.addEventListener('click', () => {
    (form.hidden ? searchToggle : input).focus();
    void load(query);
  }, options);
  list.addEventListener('click', event => {
    const button = event.target.closest('[data-track]');
    if (button) player.play(tracks[Number(button.dataset.track)], button);
  }, options);
  void load('');

  return () => {
    lifecycle.abort();
    request.abort();
    searchToggle.hidden = true;
    searchToggle.setAttribute('aria-expanded', 'false');
    form.hidden = true;
    input.value = '';
  };
}

function playbackTime(seconds = 0) {
  const total = Math.floor(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function nativeAudiusControls(panel, showTrack) {
  const controls = panel.querySelector('.audius-native-controls');
  const toggle = controls.querySelector('button');
  const seek = controls.querySelector('input');
  const time = controls.querySelector('[data-audius-time]');
  const status = panel.querySelector('[role="status"]');
  const request = (action, data) => nativePodcast(action, { ...data, source: 'audius' });
  let state;
  let timer;
  let seeking = false;
  let synced = false;
  let version = 0;
  let commands = 0;
  let reading = false;

  function updateTimer() {
    if (!document.hidden && state?.playing) timer ??= setInterval(sync, 1000);
    else {
      clearInterval(timer);
      timer = undefined;
    }
  }

  function render(next) {
    state = next;
    panel.hidden = !state?.track;
    updateTimer();
    if (panel.hidden) return;
    showTrack(state.track);
    const action = state.playing ? 'Pause' : state.error ? 'Retry' : 'Play';
    const label = `${action} track`;
    if (toggle.title !== label) {
      toggle.dataset.playback = state.playing ? 'pause' : 'play';
      toggle.setAttribute('aria-label', label);
      toggle.title = label;
    }
    seek.disabled = !state.seekable || !state.duration;
    seek.max = state.duration || 0;
    if (!seeking) seek.value = state.position ?? 0;
    const elapsed = playbackTime(Number(seek.value));
    time.textContent = elapsed;
    seek.setAttribute('aria-valuetext', state.duration ? `${elapsed} of ${playbackTime(state.duration)}` : elapsed);
    const message = state.error || (state.buffering ? 'Buffering…' : '');
    if (status.textContent !== message) status.textContent = message;
  }

  async function sync() {
    if (reading || commands || document.hidden) return;
    reading = true;
    const revision = version;
    try {
      const current = await request('state');
      if (revision !== version || commands) return;
      synced = true;
      render(current);
    } catch {
      // The next player event or foreground sync can restore the controls.
    } finally {
      reading = false;
    }
  }

  async function control(action, data) {
    const revision = ++version;
    commands++;
    if (action === 'play') render({ track: data.track, playing: true, buffering: true });
    if (action === 'stop') render(null);
    try {
      const current = await request(action, data);
      if (revision === version) {
        synced = true;
        render(current);
      }
    } catch (error) {
      if (revision === version && state?.track) {
        const message = navigator.onLine ? error.message : 'Connect to the internet to play this track.';
        render({ ...state, requestFailed: true, playing: false, error: message });
      }
    } finally {
      commands--;
    }
  }

  controls.hidden = false;
  toggle.addEventListener('click', () => {
    if (!state?.track) return;
    if (state.requestFailed) void control('play', { track: state.track });
    else void control(state.playing ? 'pause' : 'resume');
  });
  seek.addEventListener('input', () => {
    seeking = true;
    render(state);
  });
  seek.addEventListener('change', () => {
    seeking = false;
    void control('seek', { position: Number(seek.value) });
  });
  seek.addEventListener('blur', () => {
    seeking = false;
    render(state);
  });
  observeNativeAudiusPlayback(current => {
    if (commands) return;
    version++;
    synced = true;
    render(current);
  });
  document.addEventListener('visibilitychange', () => {
    updateTimer();
    void sync();
  });
  void sync();
  return {
    play(track) { void control('play', { track }); },
    close() {
      if (state?.track || commands || !synced) void control('stop');
    },
  };
}

export function createAudiusPlayer(panel, view, beforePlayback) {
  const audio = panel.querySelector('audio');
  const title = panel.querySelector('a');
  const status = panel.querySelector('[role="status"]');
  const dismiss = panel.querySelector('.embedded-player-toolbar button');
  let sourceButton;
  let selection = 0;
  if (location.origin !== 'https://appassets.androidplatform.net') title.target = '_blank';

  function showTrack(track) {
    const label = `${track.title} · ${track.artist}`;
    if (title.textContent !== label) title.textContent = label;
    if (title.href !== track.page) title.href = track.page;
  }

  const native = hasNativePodcastPlayer ? nativeAudiusControls(panel, showTrack) : null;
  audio.hidden = Boolean(native);

  function close() {
    selection += 1;
    sourceButton = undefined;
    if (native) {
      native.close();
      return;
    }
    if (panel.hidden) return;
    panel.hidden = true;
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
  }

  function showError() {
    status.textContent = navigator.onLine ? 'Track unavailable. Try again or open it on Audius.' : 'Connect to the internet to play this track.';
  }

  audio.addEventListener('playing', () => { status.textContent = ''; });
  audio.addEventListener('error', () => { if (!panel.hidden) showError(); });
  dismiss.addEventListener('click', () => {
    const returnTarget = sourceButton?.isConnected ? sourceButton : view.querySelector('h1[tabindex]') ?? view;
    close();
    returnTarget.focus();
  });
  return {
    play(track, button) {
      const current = ++selection;
      beforePlayback();
      sourceButton = button;
      if (native) {
        native.play(track);
        panel.focus();
        return;
      }
      showTrack(track);
      status.textContent = 'Loading track…';
      panel.hidden = false;
      audio.src = track.stream;
      audio.play().catch(error => {
        if (selection !== current) return;
        if (error.name === 'NotAllowedError') status.textContent = 'Press Play to start listening.';
        else showError();
      });
      panel.focus();
    },
    close,
  };
}
