const holdDuration = 400;
const pressTolerance = 8;
const scrollEdge = 52;

export function enableWatchlistReordering(list, move, signal) {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let gesture;
  let suppressClick = false;

  function setInsertionPoint(before) {
    if (gesture.before === before) return;
    gesture.before?.classList.remove('is-insertion-point');
    gesture.before = before;
    before?.classList.add('is-insertion-point');
    list.classList.toggle('is-drop-at-end', before === null);
  }

  function updateInsertionPoint() {
    const { source, x, y } = gesture;
    const bounds = list.getBoundingClientRect();
    if (x < bounds.left || x > bounds.right || y < bounds.top - pressTolerance || y > bounds.bottom + pressTolerance) {
      setInsertionPoint(undefined);
      return;
    }
    const before = Array.from(list.children).find(row => {
      if (row === source) return false;
      const { top, height } = row.getBoundingClientRect();
      return y < top + height / 2;
    }) ?? null;
    setInsertionPoint(before === source.nextElementSibling ? undefined : before);
  }

  function positionGhost() {
    const { ghost, x, y, offsetX, offsetY } = gesture;
    ghost.style.transform = `translate3d(${x + offsetX}px, ${y + offsetY}px, 0)`;
  }

  function scrollWhileDragging() {
    const { x, y } = gesture;
    const bounds = list.getBoundingClientRect();
    const distance = y < scrollEdge ? y - scrollEdge : Math.max(0, y - (window.innerHeight - scrollEdge));
    const top = window.scrollY;
    if (distance && x >= bounds.left && x <= bounds.right) {
      window.scrollBy(0, Math.sign(distance) * Math.min(16, Math.abs(distance)));
    }
    updateInsertionPoint();
    gesture.frame = window.scrollY !== top ? requestAnimationFrame(scrollWhileDragging) : undefined;
  }

  function lift() {
    const { source, x, y, pointerId } = gesture;
    if (!list.contains(source)) {
      finish();
      return;
    }
    if (pointerId !== undefined) list.setPointerCapture(pointerId);
    const bounds = source.getBoundingClientRect();
    const ghost = source.firstElementChild.cloneNode(true);
    ghost.classList.add('market-drag-ghost');
    ghost.inert = true;
    ghost.setAttribute('aria-hidden', 'true');
    ghost.style.width = `${bounds.width}px`;
    ghost.style.height = `${bounds.height}px`;
    gesture.ghost = ghost;
    gesture.offsetX = bounds.left - x;
    gesture.offsetY = bounds.top - y;
    suppressClick = true;
    source.classList.add('is-dragging');
    document.body.append(ghost);
    positionGhost();
  }

  function begin(target, point) {
    if (gesture) return;
    suppressClick = false;
    const source = target.closest('.market-row')?.parentElement;
    if (source?.parentElement !== list || list.children.length < 2) return;
    const { clientX: x, clientY: y, pointerId, identifier: touchId } = point;
    gesture = { source, x, y, pointerId, touchId, timer: setTimeout(lift, holdDuration) };
  }

  function track(point) {
    const { clientX: x, clientY: y } = point;
    if (!gesture.ghost) {
      if (Math.hypot(x - gesture.x, y - gesture.y) > pressTolerance) finish();
      return;
    }
    gesture.x = x;
    gesture.y = y;
    positionGhost();
    gesture.frame ??= requestAnimationFrame(scrollWhileDragging);
  }

  function moveRow(source, before, ghost) {
    const button = source.firstElementChild;
    const focused = document.activeElement === button;
    const rows = Array.from(list.children);
    // Measure visual positions so a second move continues any in-progress animation.
    const starts = reducedMotion.matches ? [] : rows.map(row =>
      [row, (row === source && ghost ? ghost : row).getBoundingClientRect()]);
    if (!move(source, before)) return;
    if (focused) button.focus({ preventScroll: true });
    for (const row of rows) {
      for (const animation of row.getAnimations()) animation.cancel();
    }
    for (const [row, start] of starts) {
      if (!list.contains(row)) continue;
      const end = row.getBoundingClientRect();
      if (start.top === end.top && start.left === end.left) continue;
      row.animate([
        { transform: `translate(${start.left - end.left}px, ${start.top - end.top}px)` },
        { transform: 'none' },
      ], { duration: 180, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
    }
    if (focused && !ghost) button.scrollIntoView({ block: 'nearest' });
  }

  function finish(point) {
    if (!gesture) return;
    if (point && gesture.ghost) {
      gesture.x = point.clientX;
      gesture.y = point.clientY;
      positionGhost();
      updateInsertionPoint();
    }
    const { source, before, ghost, timer, frame, pointerId } = gesture;
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    setInsertionPoint(undefined);
    gesture = undefined;
    if (pointerId !== undefined && list.hasPointerCapture(pointerId)) list.releasePointerCapture(pointerId);
    source.classList.remove('is-dragging');
    if (point && before !== undefined) moveRow(source, before, ghost);
    ghost?.remove();
  }

  list.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch' && event.isPrimary && event.button === 0) begin(event.target, event);
  }, { signal });
  list.addEventListener('pointermove', event => {
    if (gesture?.pointerId === event.pointerId) track(event);
  }, { signal });
  list.addEventListener('pointerup', event => {
    if (gesture?.pointerId === event.pointerId) finish(event);
  }, { signal });
  for (const type of ['pointercancel', 'pointerleave', 'lostpointercapture']) {
    list.addEventListener(type, event => {
      if (gesture?.pointerId !== event.pointerId) return;
      if (type !== 'pointerleave' || !list.hasPointerCapture(event.pointerId)) finish();
    }, { signal });
  }

  function changedTouch(event) {
    return Array.from(event.changedTouches).find(touch => touch.identifier === gesture?.touchId);
  }

  // Follow the original contact after the hold. A swipe before the hold can scroll normally.
  list.addEventListener('touchstart', event => {
    if (event.touches.length === 1) begin(event.target, event.changedTouches[0]);
    else finish();
  }, { passive: true, signal });
  list.addEventListener('touchmove', event => {
    const touch = changedTouch(event);
    if (!touch) return;
    if (event.touches.length !== 1) {
      finish();
      return;
    }
    track(touch);
    if (gesture?.ghost && event.cancelable) event.preventDefault();
  }, { passive: false, signal });
  list.addEventListener('touchend', event => {
    const touch = changedTouch(event);
    if (!touch) return;
    if (gesture.ghost && event.cancelable) event.preventDefault();
    finish(event.touches.length === 0 ? touch : undefined);
  }, { passive: false, signal });
  list.addEventListener('touchcancel', event => {
    if (changedTouch(event)) finish();
  }, { signal });
  list.addEventListener('contextmenu', event => {
    if (gesture?.touchId !== undefined || event.pointerType === 'touch' || event.sourceCapabilities?.firesTouchEvents) {
      event.preventDefault();
    }
  }, { signal });
  list.addEventListener('click', event => {
    if (suppressClick && event.detail) event.stopPropagation();
  }, { capture: true, signal });

  document.addEventListener('keydown', event => {
    if (gesture && event.key === 'Escape') {
      event.preventDefault();
      finish();
      return;
    }
    if (gesture || !event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const source = event.target.closest?.('.market-row')?.parentElement;
    if (source?.parentElement !== list) return;
    const previous = source.previousElementSibling;
    const next = source.nextElementSibling;
    if (event.key === 'ArrowUp' && previous) {
      event.preventDefault();
      moveRow(source, previous);
    } else if (event.key === 'ArrowDown' && next) {
      event.preventDefault();
      moveRow(source, next.nextElementSibling);
    }
  }, { signal });
  window.addEventListener('blur', () => finish(), { signal });
  signal.addEventListener('abort', () => finish(), { once: true });
}
