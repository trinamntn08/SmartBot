import { validatePrices } from './market-provider.js';
import { defaultMarkets, marketSymbol } from './market-symbols.js';

const prefix = 'smartbot-market:';
const cacheDuration = 4 * 60 * 60 * 1000;
const watchlistKey = 'smartbot-market-watchlist';
const chartKey = 'smartbot-market-chart';
const openKey = 'smartbot-markets-open';
const sources = new Set(['archive', 'dolthub', 'alphaVantage', 'bitstamp', 'bitcoinArchive', 'coinbaseArchive', 'dnse', 'euronext', 'yahoo']);
const defaults = new Set(defaultMarkets.map(({ symbol }) => symbol));
let snapshot;

function readWatchlist() {
  try {
    const value = JSON.parse(localStorage.getItem(watchlistKey));
    const added = Array.isArray(value) ? value : value?.added;
    return {
      added: Array.isArray(added) ? added : [],
      removed: Array.isArray(value?.removed) ? value.removed : [],
      order: Array.isArray(value?.order) ? value.order : [],
    };
  } catch {
    return { added: [], removed: [], order: [] };
  }
}

function listingsInOrder({ added, removed, order }) {
  const hidden = new Set(removed);
  const seen = new Set(defaults);
  const custom = added.flatMap(entry => {
    const listing = marketSymbol(entry?.symbol, entry?.name);
    if (!listing || seen.has(listing.symbol)) return [];
    seen.add(listing.symbol);
    return [listing];
  });
  const visible = [...defaultMarkets.filter(({ symbol }) => !hidden.has(symbol)), ...custom];
  const remaining = new Map(visible.map(listing => [listing.symbol, listing]));
  const ordered = [];
  for (const symbol of order) {
    if (!remaining.has(symbol)) continue;
    ordered.push(remaining.get(symbol));
    remaining.delete(symbol);
  }
  return [...ordered, ...remaining.values()];
}

function saveWatchlist(preferences) {
  try {
    localStorage.setItem(watchlistKey, JSON.stringify(preferences));
    return true;
  } catch {
    return false;
  }
}

export const marketRepository = {
  wasOpen() {
    try {
      return localStorage.getItem(openKey) === '1';
    } catch {
      return false;
    }
  },
  setOpen(open) {
    try {
      if (open) localStorage.setItem(openKey, '1');
      else localStorage.removeItem(openKey);
    } catch {
      // The chart remains usable when browser storage is blocked.
    }
  },
  lastChart() {
    try {
      return JSON.parse(localStorage.getItem(chartKey));
    } catch {
      return null;
    }
  },
  saveChart(symbol, range, style, interval = '1d') {
    try {
      localStorage.setItem(chartKey, JSON.stringify({ symbol, range, style, interval }));
    } catch {
      // The chart remains usable when browser storage is blocked.
    }
  },
  watchlist() {
    return listingsInOrder(readWatchlist());
  },
  setSaved(listing, saved) {
    const preferences = readWatchlist();
    const { symbol, name } = listing;
    if (defaults.has(symbol)) {
      preferences.removed = preferences.removed.filter(entry => entry !== symbol);
      if (!saved) preferences.removed.push(symbol);
    } else {
      preferences.added = preferences.added.filter(entry => entry?.symbol !== symbol);
      if (saved) preferences.added.push({ symbol, name });
    }
    if (!saved) preferences.order = preferences.order.filter(entry => entry !== symbol);
    return saveWatchlist(preferences);
  },
  moveSaved(symbol, beforeSymbol) {
    const preferences = readWatchlist();
    const order = listingsInOrder(preferences).map(listing => listing.symbol);
    const from = order.indexOf(symbol);
    if (from < 0 || beforeSymbol === symbol) return false;
    order.splice(from, 1);
    const to = beforeSymbol === null ? order.length : order.indexOf(beforeSymbol);
    if (to < 0) return false;
    order.splice(to, 0, symbol);
    return saveWatchlist({ ...preferences, order });
  },
  get(symbol, interval = '1d') {
    const key = interval === '4h' ? `${symbol}:4h` : symbol;
    try {
      const saved = JSON.parse(localStorage.getItem(prefix + key));
      return {
        prices: validatePrices(saved, symbol, interval),
        source: sources.has(saved.source) ? saved.source : 'alphaVantage',
        savedAt: saved.savedAt,
      };
    } catch {
      return null;
    }
  },
  isFresh(record) {
    return Number.isFinite(record?.savedAt) && Date.now() - record.savedAt < cacheDuration;
  },
  async bundled(symbol) {
    try {
      snapshot ??= fetch('./assets/market-closes.json').then((response) => {
        if (!response.ok) throw new Error('Included market history unavailable.');
        return response.json();
      });
      const data = await snapshot;
      if (!Object.hasOwn(data.series, symbol)) return null;
      const prices = validatePrices({ symbol, prices: data.series[symbol] }, symbol);
      const bitcoin = symbol === 'BTC-USD';
      if (prices.at(-1).date !== (bitcoin ? data.bitcoinAsOf : data.asOf)) {
        throw new Error('Included market history is incomplete.');
      }
      return { prices, source: bitcoin ? 'bitcoinArchive' : 'archive', bundled: true };
    } catch {
      snapshot = undefined;
      return null;
    }
  },
  save(symbol, prices, source, interval = '1d') {
    const key = interval === '4h' ? `${symbol}:4h` : symbol;
    const record = { symbol, prices, source, savedAt: Date.now() };
    try {
      localStorage.setItem(prefix + key, JSON.stringify(record));
    } catch {
      // The current chart is still available when browser storage is blocked.
    }
    return record;
  },
};
