const bridge = globalThis.SmartBotPodcasts;
export const hasNativePodcastPlayer = Boolean(bridge);
let sequence = 0;
let playbackListener;
let audiusListener;
let radioListener;
const pending = new Map();

if (bridge) {
  bridge.onmessage = event => {
    const { requestId, value, error } = JSON.parse(event.data);
    if (requestId === 0) {
      playbackListener?.(value);
      audiusListener?.(value?.audius ?? null);
      radioListener?.(value?.radio ?? null);
      return;
    }
    const request = pending.get(requestId);
    if (!request) return;
    clearTimeout(request.timeout);
    pending.delete(requestId);
    if (error) request.reject(new Error(error));
    else request.resolve(value);
  };
}

export function observeNativePlayback(listener) {
  playbackListener = listener;
}

export function observeNativeAudiusPlayback(listener) {
  audiusListener = listener;
}

export function observeNativeRadioPlayback(listener) {
  radioListener = listener;
}

export function nativePodcast(action, data = {}) {
  return new Promise((resolve, reject) => {
    if (!bridge) return reject(new Error('Android podcast playback is unavailable.'));
    const requestId = ++sequence;
    const timeout = setTimeout(() => {
      pending.delete(requestId);
      reject(new Error('The Android player did not respond. Try again.'));
    }, 5000);
    pending.set(requestId, { resolve, reject, timeout });
    try {
      bridge.postMessage(JSON.stringify({ ...data, requestId, action }));
    } catch (error) {
      clearTimeout(timeout);
      pending.delete(requestId);
      reject(error);
    }
  });
}
