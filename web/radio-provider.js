const radioFranceStream = 'https://icecast.radiofrance.fr/';

export const radioStations = [
  { name: 'franceinfo', genre: 'News', stream: 'franceinfo' },
  { name: 'France Inter', genre: 'News and talk', stream: 'franceinter' },
  { name: 'France Culture', genre: 'Culture and ideas', stream: 'franceculture' },
].map(({ name, genre, stream }) => ({
  name,
  genre,
  url: `${radioFranceStream}${stream}-midfi.mp3`,
  fallbackUrl: `${radioFranceStream}${stream}-lofi.mp3`,
}));

export function radioStreamUrl(value) {
  if (typeof value !== 'string' || value.length > 2048) return '';
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password) return '';
    url.hash = '';
    return url.href;
  } catch {
    return '';
  }
}
