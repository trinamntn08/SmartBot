const api = 'https://api.audius.co/v1/tracks';
export const audiusOrigin = 'https://audius.co';

function publicTrack(track) {
  if (track?.is_streamable !== true || track.access?.stream !== true ||
      track.is_unlisted || track.is_stream_gated || track.stream_conditions ||
      typeof track.id !== 'string' || !/^[a-zA-Z0-9]{1,32}$/.test(track.id) ||
      typeof track.title !== 'string' || !track.title.trim() ||
      typeof track.user?.name !== 'string' || !track.user.name.trim() ||
      typeof track.permalink !== 'string' || !/^\/[^/\\?#]+\/[^/\\?#]+$/.test(track.permalink)) return;
  const url = new URL(track.permalink, audiusOrigin);
  if (url.origin !== audiusOrigin || !/^\/[^/]+\/[^/]+$/.test(url.pathname)) return;
  return {
    id: track.id,
    title: track.title,
    artist: track.user.name,
    page: url.href,
    stream: `${api}/${track.id}/stream?app_name=SmartBot`,
  };
}

export async function audiusTracks(query, signal) {
  const endpoint = query ? 'search' : 'recommended';
  const params = new URLSearchParams({ app_name: 'SmartBot', limit: '20' });
  if (query) params.set('query', query);
  const catalog = globalThis.location?.origin === 'https://appassets.androidplatform.net' ? './api/audius' : api;
  const response = await fetch(`${catalog}/${endpoint}?${params}`, { signal, cache: 'no-store', credentials: 'omit' });
  if (!response.ok) throw new Error('Audius catalog unavailable.');
  const { data } = await response.json();
  if (!Array.isArray(data)) throw new Error('Invalid Audius catalog.');
  return data.map(publicTrack).filter(Boolean);
}
