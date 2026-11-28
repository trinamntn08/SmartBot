const sectionKey = 'smartbot-listen-section';
const listenSearchIcon = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none"
  stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
  <circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>
</svg>`;

export function listeningPage(route) {
  if (route === 'music' || route === 'podcasts') return 'podcasts';
  if (route === 'tracks' || route === 'radio') return route;
  if (route !== 'listen') return null;
  try {
    const stored = localStorage.getItem(sectionKey);
    return stored === 'tracks' || stored === 'radio' ? stored : 'podcasts';
  } catch {
    return 'podcasts';
  }
}

export function listenHeader(page, controls) {
  try {
    localStorage.setItem(sectionKey, page);
  } catch {
    // The current section is still usable without browser storage.
  }
  const searchLabel = page === 'tracks' ? 'Search music' : 'Search podcasts';
  const current = id => page === id ? ' aria-current="page"' : '';
  return `<header class="listen-header">
    <h1 tabindex="-1">Listen</h1>
    <div class="listen-toolbar">
      <nav class="listen-nav" aria-label="Listening sections">
        <a href="#tracks"${current('tracks')}>Music</a>
        <a href="#podcasts"${current('podcasts')}>Podcasts</a>
        <a href="#radio"${current('radio')}>Radio</a>
      </nav>
      ${controls ? `<button type="button" class="listen-tool listen-search-toggle" data-listen-search
        aria-expanded="false" aria-controls="${controls}" aria-label="${searchLabel}" title="${searchLabel}" hidden>${listenSearchIcon}</button>
      <form id="${controls}" class="listen-search-form" hidden>
        <input name="query" type="search" enterkeyhint="search" maxlength="120"
          aria-label="${searchLabel}" placeholder="Search" required>
      </form>` : ''}
    </div>
  </header>`;
}
