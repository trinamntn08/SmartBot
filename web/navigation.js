const detailKey = 'smartBotDetail';
const backSwipeEdge = 24;
const backSwipeDistance = 56;

export function screenHistory(render, signal) {
  const route = location.hash;
  const current = () => history.state?.[detailKey]?.route === route ? history.state[detailKey].screen : undefined;
  const state = screen => ({ ...history.state, [detailKey]: { route, screen } });

  window.addEventListener('popstate', () => {
    if (location.hash === route) render(current());
  }, { signal });

  return {
    current,
    open(screen) {
      if (location.hash !== route) return;
      history.pushState(state(screen), '');
      render(screen);
    },
    replace(screen) {
      if (location.hash !== route) return;
      history.replaceState(state(screen), '');
      render(screen);
    },
    back() { history.back(); },
  };
}

export function startsAtBackEdge(x) {
  return x <= backSwipeEdge;
}

export function enableBackSwipe() {
  let gesture;
  window.addEventListener('touchstart', event => {
    gesture?.abort();
    if (event.touches.length !== 1 || !(window.navigation?.canGoBack ?? history.length > 1)
      || event.target.closest('dialog[open], input, textarea, select, [contenteditable]')
      || !document.getSelection()?.isCollapsed) return;
    const { identifier, clientX: x, clientY: y } = event.touches[0];
    if (!startsAtBackEdge(x)) return;

    gesture = new AbortController();
    const { signal } = gesture;
    const options = { capture: true, passive: false, signal };
    window.addEventListener('popstate', () => gesture.abort(), { signal });
    window.addEventListener('touchmove', event => {
      const touch = event.touches[0];
      if (event.touches.length !== 1 || touch.identifier !== identifier) {
        gesture.abort();
        return;
      }
      const dx = touch.clientX - x;
      const dy = Math.abs(touch.clientY - y);
      if (dx < -12 || (dy > 12 && dy >= dx)) gesture.abort();
      else if (dx > 12 && dx > 1.5 * dy && event.cancelable) event.preventDefault();
    }, options);
    window.addEventListener('touchend', event => {
      gesture.abort();
      const touch = Array.from(event.changedTouches).find(item => item.identifier === identifier);
      if (!touch || event.touches.length || !document.getSelection()?.isCollapsed) return;
      const dx = touch.clientX - x;
      const dy = Math.abs(touch.clientY - y);
      if (dx < backSwipeDistance || dx <= 1.5 * dy) return;
      if (event.cancelable) event.preventDefault();
      event.stopPropagation();
      history.back();
    }, options);
    window.addEventListener('touchcancel', () => gesture.abort(), { capture: true, signal });
  }, { capture: true, passive: true });
}
