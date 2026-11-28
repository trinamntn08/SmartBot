import { findSection, workspaceEditRoute } from './workspace.js';

const appPages = new Set(['today', 'activities', 'progress', 'settings']);

export function resolveRoute(hash, listeningPage) {
  const route = hash.slice(1);
  const id = Number(/^book=([1-9]\d*)$/.exec(route)?.[1]);
  const bookId = Number.isSafeInteger(id) ? id : undefined;
  const isLibrary = route === 'books' || bookId !== undefined;
  const fromSaved = route.startsWith('saved-story=');
  const isStory = fromSaved || route.startsWith('story=');
  const isSavedNews = route === 'saved-news';
  const section = findSection(isStory || isSavedNews ? 'news' : route);
  const listenPage = listeningPage(route);
  const page = isLibrary ? 'books' : listenPage ?? section?.id ?? (appPages.has(route) ? route : 'workspace');
  let storyUrl;
  if (isStory) {
    try { storyUrl = decodeURIComponent(route.slice(route.indexOf('=') + 1)); }
    catch { storyUrl = ''; }
  }
  return {
    page, section, listenPage, isLibrary, bookId, storyUrl, fromSaved, isSavedNews,
    editWorkspace: route === workspaceEditRoute,
  };
}
