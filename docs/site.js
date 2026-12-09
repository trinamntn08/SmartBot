import { mountWordHighlight } from './site-assets/moments/word-highlight/moment.js';

const installHighlight = document.querySelector('[data-moment="word-highlight"]');
mountWordHighlight(installHighlight, installHighlight.querySelector('.install-note'));

const tabs = Array.from(document.querySelectorAll('[role="tab"]'));

function selectTab(index, focus = false) {
  for (const [position, tab] of tabs.entries()) {
    const active = position === index;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
    document.getElementById(tab.getAttribute('aria-controls')).hidden = !active;
    if (active && focus) tab.focus();
  }
}

for (const [index, tab] of tabs.entries()) {
  tab.addEventListener('click', () => selectTab(index));
  tab.addEventListener('keydown', event => {
    const destinations = {
      ArrowLeft: (index + tabs.length - 1) % tabs.length,
      ArrowRight: (index + 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    };
    if (!Object.hasOwn(destinations, event.key)) return;
    event.preventDefault();
    selectTab(destinations[event.key], true);
  });
}
