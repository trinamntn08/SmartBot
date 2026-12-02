import { fetchMarketHistory, fetchPrices, hasCandle } from './market-provider.js';
import { cryptoFourHourHistory, fetchCryptoQuote } from './market-crypto.js';
import { marketRepository } from './market-repository.js';
import { marketQuote, renderMarketQuote, renderPriceChart } from './market-chart.js';
import { defaultMarkets, searchMarkets } from './market-symbols.js';
import { enableWatchlistReordering } from './market-watchlist-reorder.js';

const ranges = [
  ['7', '1W', '1 week'], ['30', '1M', '1 month'], ['90', '3M', '3 months'],
  ['180', '6M', '6 months'], ['ytd', 'YTD', 'Year to date'], ['365', '1Y', '1 year'],
];
const intervals = [['4h', '4h', 'Four-hour intervals'], ['1d', '1D', 'Daily intervals']];
const chartStyles = [['line', 'Line'], ['candles', 'Candles']];
const cryptoRefreshInterval = 5 * 60 * 1000;
const historySources = {
  archive: ['S&P 500 archive on GitHub', 'https://github.com/Johnbrick123/sp500-data'],
  dolthub: ['post-no-preference on DoltHub', 'https://www.dolthub.com/repositories/post-no-preference/stocks'],
  alphaVantage: ['Alpha Vantage', 'https://www.alphavantage.co/'],
  bitstamp: ['Bitstamp', 'https://www.bitstamp.net/api/'],
  bitcoinArchive: ['Bitstamp daily candles on GitHub', 'https://github.com/daniegitx1/btc-price-history'],
  coinbaseArchive: ['Coinbase daily closes on GitHub', 'https://github.com/akpasz/btc-data'],
  dnse: ['DNSE', 'https://www.dnse.com.vn/'],
  euronext: ['Euronext', 'https://live.euronext.com/en'],
  yahoo: ['Yahoo Finance', 'https://finance.yahoo.com/'],
};

function preferBundled(bundled, saved) {
  if (!bundled) return false;
  if (!saved) return true;
  const bundledClose = bundled.prices.at(-1);
  const savedClose = saved.prices.at(-1);
  return bundledClose.date > savedClose.date || (bundledClose.date === savedClose.date
    && (bundled.prices.length > saved.prices.length || (hasCandle(bundledClose) && !hasCandle(savedClose))));
}

async function fetchLatestHistory(symbol, current, signal) {
  let latest;
  try {
    latest = await fetchMarketHistory(symbol, signal);
  } catch (error) {
    if (signal.aborted || current || symbol.endsWith('-USD') || symbol.includes(':')) throw error;
    latest = { prices: await fetchPrices(symbol, signal), source: 'alphaVantage' };
  }
  if (signal.aborted || (current && latest.prices.at(-1).date < current.prices.at(-1).date)) {
    throw new Error('The market update is no longer current.');
  }
  return marketRepository.save(symbol, latest.prices, latest.source);
}

function isFresh(record) {
  return marketRepository.isFresh(record) && record.source !== 'dolthub' && record.source !== 'alphaVantage';
}

export function renderMarkets(view, focusHeading) {
  const lastChart = marketRepository.lastChart();
  let range = ranges.some(([value]) => value === lastChart?.range) ? lastChart.range : '30';
  let interval = lastChart?.interval === '4h' || lastChart?.range === '4h' ? '4h' : '1d';
  let chartStyle = lastChart?.style === 'candles' ? 'candles' : 'line';
  view.innerHTML = `<h1 class="market-heading" tabindex="-1">Markets</h1>
    <section class="market-watchlist" aria-labelledby="market-watchlist-title">
      <header class="market-watchlist-header">
        <h2 id="market-watchlist-title">Watchlist</h2>
        <button type="button" class="market-add" aria-expanded="false" aria-controls="market-search">
          <span aria-hidden="true">+</span> Add symbol
        </button>
      </header>
      <form id="market-search" class="market-search" role="search" aria-label="Market symbols" hidden>
        <label for="market-search-input" class="market-search-label">Search Markets</label>
        <input id="market-search-input" type="search" placeholder="Symbol or name"
          enterkeyhint="search" autocomplete="off" spellcheck="false" maxlength="100"
          aria-controls="market-search-results">
        <ul id="market-search-results" class="market-search-results" hidden></ul>
        <p class="market-search-status" role="status"></p>
      </form>
      <p class="market-empty" role="status" hidden>Your watchlist is empty. Add a symbol to get started.</p>
      <p class="market-reorder-status visually-hidden" role="status"></p>
      <p id="market-reorder-instructions" class="visually-hidden">Press and hold to drag. Use Alt and the Up or Down arrow to move this row with a keyboard.</p>
      <div class="market-watchlist-quotes">
        <div class="market-watchlist-labels" aria-hidden="true">
          <span>Symbol</span><span>Last price / Day change</span>
        </div>
        <ul class="market-watchlist-items" role="list"></ul>
      </div>
    </section>
    <button type="button" class="market-back" hidden><span aria-hidden="true">←</span> Watchlist</button>
    <section class="market-panel" aria-labelledby="market-instrument-name" hidden>
      <header class="market-instrument-row">
        <div class="market-instrument">
          <h2 id="market-instrument-name" tabindex="-1"></h2>
          <p></p>
        </div>
        <button type="button" class="market-remove">Remove</button>
      </header>
      <p class="market-status" role="status"></p>
      <div class="market-quote" hidden></div>
      <div class="market-history" hidden>
        <div class="market-chart-options">
          <div class="market-chart-style market-interval" role="group" aria-label="Chart interval" hidden>
            ${intervals.map(([value, short, label]) => `<button type="button" value="${value}" aria-label="${label}"
              aria-pressed="${value === interval}">${short}</button>`).join('')}
          </div>
          <div class="market-chart-style" role="group" aria-label="Chart type">
            ${chartStyles.map(([value, label]) => `<button type="button" value="${value}"
              aria-pressed="${value === chartStyle}">${label}</button>`).join('')}
          </div>
        </div>
        <p class="market-chart-notice market-interval-status" role="status" hidden></p>
        <figure class="market-chart"></figure>
        <div class="market-period" role="group" aria-label="Chart range">
          ${ranges.map(([value, short, label]) => `<button type="button" value="${value}" aria-label="${label}"
            aria-pressed="${value === range}">${short}</button>`).join('')}
        </div>
        <section class="market-summary" aria-labelledby="market-summary-title">
          <h3 id="market-summary-title">Range summary</h3>
          <dl></dl>
        </section>
        <details class="market-prices">
          <summary>Price history table</summary>
          <table class="market-table">
            <thead><tr><th scope="col" class="market-table-date">Date</th><th scope="col" class="market-table-currency">Closing price</th></tr></thead>
            <tbody></tbody>
          </table>
        </details>
        <p class="market-source">Source · <a></a><span hidden> · <a href="https://finance.yahoo.com/quote/VND%3DX/history/">USD/VND</a></span></p>
      </div>
      <div class="market-actions" hidden>
        <button class="market-retry" type="button">Retry chart</button>
        <a class="market-link" rel="nofollow">Open on TradingView</a>
      </div>
    </section>`;
  const panel = view.querySelector('.market-panel');
  const watchlist = view.querySelector('.market-watchlist');
  const watchlistQuotes = watchlist.querySelector('.market-watchlist-quotes');
  const items = watchlist.querySelector('.market-watchlist-items');
  const reorderStatus = watchlist.querySelector('.market-reorder-status');
  const add = watchlist.querySelector('.market-add');
  const back = view.querySelector('.market-back');
  const empty = view.querySelector('.market-empty');
  const search = view.querySelector('.market-search');
  const searchInput = search.querySelector('input');
  const results = search.querySelector('ul');
  const searchStatus = search.querySelector('[role="status"]');
  const name = panel.querySelector('#market-instrument-name');
  const exchangeLabel = panel.querySelector('.market-instrument p');
  const remove = panel.querySelector('.market-remove');
  const styleControls = panel.querySelector('[aria-label="Chart type"]');
  const intervalControls = panel.querySelector('.market-interval');
  const intervalStatus = panel.querySelector('.market-interval-status');
  const figure = panel.querySelector('.market-chart');
  const chartDetails = panel.querySelectorAll('.market-summary, .market-prices, .market-source');
  const period = panel.querySelector('.market-period');
  const quote = panel.querySelector('.market-quote');
  const history = panel.querySelector('.market-history');
  const actions = panel.querySelector('.market-actions');
  const retry = panel.querySelector('.market-retry');
  const status = panel.querySelector('[role="status"]');
  const historyLink = history.querySelector('a');
  const link = panel.querySelector('.market-link');
  const controller = new AbortController();
  const { signal } = controller;
  let chartLoad;
  let watchlistRefresh;
  let quoteTimer;
  let searchRequest;
  let selected;
  let rows = new Map();
  let matches = [];

  function drawRow(row) {
    const { currency } = row.listing;
    const summary = marketQuote(row.record?.prices, row.trade, currency);
    row.price.textContent = summary ? summary.price + (currency === 'points' ? ' pts' : '') : '—';
    row.price.title = summary ? `${summary.isTrade ? 'Last trade' : 'Closed'} ${summary.time}` : 'Price unavailable';
    row.amount.textContent = summary?.change || '—';
    row.percent.textContent = summary?.percent || '';
    row.change.dataset.trend = summary?.trend ?? 'flat';
  }

  function makeRow(listing) {
    const item = document.createElement('li');
    item.dataset.symbol = listing.symbol;
    item.innerHTML = `<button type="button" class="market-row"
        aria-describedby="market-reorder-instructions" aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown">
        <span class="market-row-mark" aria-hidden="true"></span>
        <span class="market-row-instrument"><strong></strong><span></span></span>
        <span class="market-row-quote">
          <strong></strong>
          <span class="market-row-change"><span></span><span></span></span>
        </span>
        <span class="market-row-arrow" aria-hidden="true">›</span>
      </button>`;
    const button = item.firstElementChild;
    const mark = button.querySelector('.market-row-mark');
    const [label, detail] = button.querySelector('.market-row-instrument').children;
    const [price, change] = button.querySelector('.market-row-quote').children;
    const [amount, percent] = change.children;
    const row = { item, button, price, change, amount, percent, listing, record: marketRepository.get(listing.symbol) };
    mark.textContent = listing.symbol === 'BTC-USD' ? '₿' : listing.label.slice(0, 2);
    mark.dataset.kind = listing.market === 'Crypto' ? 'crypto' : listing.currency === 'points' ? 'index' : 'equity';
    label.textContent = listing.label;
    detail.textContent = listing.name === listing.label ? listing.market : listing.name;
    button.addEventListener('click', () => openListing(row));
    drawRow(row);
    return row;
  }

  function setListings() {
    rows = new Map(marketRepository.watchlist().map(listing =>
      [listing.symbol, rows.get(listing.symbol) ?? makeRow(listing)]));
    items.replaceChildren(...Array.from(rows.values(), row => row.item));
    empty.hidden = rows.size > 0;
    watchlistQuotes.hidden = !rows.size;
    updateQuoteTimer();
  }

  function moveListing(source, before) {
    const { symbol } = source.dataset;
    const { label } = rows.get(symbol).listing;
    const saved = marketRepository.moveSaved(symbol, before?.dataset.symbol ?? null);
    reorderStatus.classList.toggle('visually-hidden', saved);
    if (!saved) {
      reorderStatus.textContent = 'This device could not save the watchlist order.';
      return false;
    }
    setListings();
    const position = Array.from(rows.keys()).indexOf(symbol) + 1;
    reorderStatus.textContent = `${label} moved to position ${position} of ${rows.size}.`;
    return true;
  }

  async function loadBundled(row) {
    const bundled = await marketRepository.bundled(row.listing.symbol);
    if (!signal.aborted && preferBundled(bundled, row.record)) {
      row.record = bundled;
      drawRow(row);
      if (row === selected) drawQuote();
    }
  }

  function refreshHistory(row) {
    row.historyRequest ??= fetchLatestHistory(row.listing.symbol, row.record, signal).then(record => {
      row.record = record;
      drawRow(row);
      if (row === selected) drawQuote();
    }).finally(() => { row.historyRequest = undefined; });
    return row.historyRequest;
  }

  async function refreshRow(row) {
    if (signal.aborted || navigator.onLine === false || isFresh(row.record)) return;
    try {
      await refreshHistory(row);
    } catch {
      // Keep the most recent available close on the watchlist.
    }
  }

  async function updateWatchlist() {
    const pending = Array.from(rows.values());
    await Promise.all(pending.map(loadBundled));
    pending.sort((a, b) => Number(Boolean(a.record)) - Number(Boolean(b.record)));
    const queue = pending.values();
    await Promise.all(Array.from({ length: Math.min(3, pending.length) }, async () => {
      for (const row of queue) {
        if (signal.aborted || navigator.onLine === false) return;
        if (rows.has(row.listing.symbol)) await refreshRow(row);
      }
    }));
  }

  function refreshWatchlist() {
    watchlistRefresh ??= updateWatchlist().finally(() => { watchlistRefresh = undefined; });
    refreshTrades();
  }

  function clearSearch() {
    searchRequest?.abort();
    searchInput.value = '';
    searchStatus.textContent = '';
    matches = [];
    results.replaceChildren();
    results.hidden = true;
  }

  function toggleSearch(open) {
    if (!open) clearSearch();
    search.hidden = !open;
    add.setAttribute('aria-expanded', String(open));
    if (open) searchInput.focus();
  }

  async function updateSearch() {
    searchRequest?.abort();
    const controller = new AbortController();
    searchRequest = controller;
    const query = searchInput.value;
    matches = [];
    results.replaceChildren();
    results.hidden = true;
    searchStatus.textContent = '';
    if (!query.trim()) return;
    const found = await searchMarkets(query, Array.from(rows.values(), row => row.listing));
    if (controller.signal.aborted) return;
    matches = found;
    for (const listing of matches) {
      const item = document.createElement('li');
      const button = document.createElement('button');
      const symbol = document.createElement('strong');
      const detail = document.createElement('span');
      const action = document.createElement('span');
      button.type = 'button';
      symbol.textContent = listing.label;
      detail.textContent = listing.name === listing.label ? listing.market : `${listing.name} · ${listing.market}`;
      action.textContent = rows.has(listing.symbol) ? 'Open' : 'Add';
      button.append(symbol, detail, action);
      button.addEventListener('click', () => void choose(listing));
      item.append(button);
      results.append(item);
    }
    results.hidden = !matches.length;
    if (!matches.length) searchStatus.textContent = 'No matches. For crypto, try a pair like ETH/USD.';
  }

  async function choose(listing) {
    const { symbol, label } = listing;
    const existing = rows.get(symbol);
    if (existing) {
      openListing(existing);
      return;
    }
    searchRequest?.abort();
    const controller = new AbortController();
    searchRequest = controller;
    const { signal } = controller;
    try {
      if (!defaultMarkets.some(item => item.symbol === symbol) && !marketRepository.get(symbol)) {
        if (navigator.onLine === false) {
          searchStatus.textContent = 'Connect to the internet to add this symbol.';
          return;
        }
        searchStatus.textContent = `Checking price history for ${label}…`;
        const record = await fetchMarketHistory(symbol, signal);
        if (signal.aborted) return;
        marketRepository.save(symbol, record.prices, record.source);
      }
      if (!marketRepository.setSaved(listing, true)) {
        searchStatus.textContent = 'This device could not save your watchlist.';
        return;
      }
      toggleSearch(false);
      setListings();
      const row = rows.get(symbol);
      row.button.focus();
      await loadBundled(row);
      void refreshRow(row);
      void refreshTrade(row);
    } catch {
      if (!signal.aborted) searchStatus.textContent = `Price history for ${label} is unavailable. Try another symbol or try again later.`;
    }
  }

  function openListing(row) {
    toggleSearch(false);
    selected = row;
    watchlist.hidden = true;
    back.hidden = false;
    panel.hidden = false;
    panel.querySelector('details').open = false;
    void load();
    window.scrollTo(0, 0);
    name.focus({ preventScroll: true });
    void refreshTrade(row);
  }

  function showWatchlist(focus) {
    selected = undefined;
    chartLoad = undefined;
    panel.hidden = true;
    back.hidden = true;
    watchlist.hidden = false;
    focus.focus();
  }

  async function refreshTrade(row) {
    const { listing } = row;
    if (signal.aborted || listing.market !== 'Crypto' || document.hidden || navigator.onLine === false || row.refreshingTrade) return;
    row.refreshingTrade = true;
    try {
      const latest = await fetchCryptoQuote(listing.symbol, signal);
      if (signal.aborted || (row.trade && latest.time < row.trade.time)) return;
      row.trade = latest;
      drawRow(row);
      if (row === selected) drawQuote();
    } catch {
      // Keep the timestamped quote or the most recent available close.
    } finally {
      row.refreshingTrade = false;
    }
  }

  function refreshTrades() {
    for (const row of rows.values()) void refreshTrade(row);
  }

  function updateQuoteTimer() {
    clearInterval(quoteTimer);
    if (!document.hidden && navigator.onLine !== false
      && [...rows.values()].some(row => row.listing.market === 'Crypto')) {
      quoteTimer = setInterval(refreshTrades, cryptoRefreshInterval);
    }
  }

  function onTradeVisibilityChange() {
    updateQuoteTimer();
    if (!document.hidden) refreshTrades();
  }

  function drawQuote() {
    renderMarketQuote(quote, selected.record?.prices, selected.trade, selected.listing.currency);
  }

  function drawChart(message = '') {
    const { symbol, currency, market } = selected.listing;
    const intraday = market === 'Crypto' && interval === '4h';
    const record = intraday ? selected.intraday : selected.record;
    const chartRange = intraday && !['7', '30'].includes(range) ? '30' : range;
    intervalControls.hidden = market !== 'Crypto';
    for (const button of intervalControls.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.value === interval));
    }
    for (const button of period.querySelectorAll('button')) {
      button.hidden = intraday && !['7', '30'].includes(button.value);
      button.setAttribute('aria-pressed', String(button.value === chartRange));
    }
    intervalStatus.textContent = message;
    intervalStatus.hidden = !message;
    figure.hidden = !record;
    for (const detail of chartDetails) detail.hidden = !record;
    marketRepository.saveChart(symbol, range, chartStyle, interval);
    if (!record) return;

    const [label, url] = historySources[record.source];
    const isGold = symbol === 'VND:XAU';
    historyLink.textContent = isGold ? 'Yahoo Finance gold futures' : label;
    historyLink.nextElementSibling.hidden = !isGold;
    historyLink.href = selected.listing.sourceUrl ?? url;
    renderPriceChart(history, record.prices, chartRange, chartStyle, currency, intraday ? '4h' : '1d');
  }

  async function loadIntraday(row, stillOpen, force) {
    const { symbol } = row.listing;
    row.intraday ??= marketRepository.get(symbol, '4h');
    history.hidden = false;
    const offline = navigator.onLine === false;
    const savedMessage = 'Showing saved four-hour prices.';
    if (offline) {
      drawChart(row.intraday ? savedMessage : 'Connect to the internet to load four-hour prices.');
      return;
    }
    if (!force && marketRepository.isFresh(row.intraday)
      && Date.parse(row.intraday.prices.at(-1).date) + 8 * 60 * 60 * 1000 > Date.now()) {
      drawChart();
      return;
    }

    drawChart(row.intraday ? savedMessage : 'Loading four-hour prices…');
    try {
      row.intradayRequest ??= cryptoFourHourHistory(symbol, signal).then(({ prices, source }) => {
        if (signal.aborted) return;
        if (row.intraday && row.intraday.prices.at(-1).date > prices.at(-1).date) {
          throw new Error('The market update is no longer current.');
        }
        row.intraday = marketRepository.save(symbol, prices, source, '4h');
      }).finally(() => { row.intradayRequest = undefined; });
      await row.intradayRequest;
      if (stillOpen()) drawChart();
    } catch {
      if (!stillOpen()) return;
      drawChart(row.intraday ? savedMessage : 'Four-hour prices are unavailable for this symbol.');
      actions.hidden = false;
    }
  }

  function showHistory(message = '') {
    status.textContent = message;
    history.hidden = false;
    drawQuote();
    drawChart();
  }

  async function load(force = false) {
    const row = selected;
    if (!row) return;
    const loadId = Symbol();
    chartLoad = loadId;
    const stillOpen = () => !signal.aborted && chartLoad === loadId;
    const { name: title, label, market, tradingView } = row.listing;
    name.textContent = title;
    exchangeLabel.textContent = `${label} · ${market}`;
    remove.setAttribute('aria-label', `Remove ${label} from watchlist`);
    const saved = row.record;
    actions.hidden = true;
    history.hidden = true;
    const vndPair = row.listing.symbol.startsWith('VND:');
    link.textContent = vndPair ? 'Open on Yahoo Finance' : 'Open on TradingView';
    link.href = vndPair ? row.listing.sourceUrl
      : `https://www.tradingview.com/symbols/${tradingView}/`;
    drawQuote();
    if (market === 'Crypto' && interval === '4h') {
      status.textContent = '';
      await loadIntraday(row, stillOpen, force);
      return;
    }
    const savedMessage = record => record?.bundled ? 'Showing closing prices included with this build.' : 'Showing saved closing prices.';
    if (saved) showHistory(saved.bundled ? savedMessage(saved) : '');
    else {
      history.hidden = market !== 'Crypto';
      if (!history.hidden) drawChart();
      status.textContent = `Loading ${label} chart…`;
    }
    await loadBundled(row);
    if (!stillOpen()) return;
    const current = row.record;
    if (current && current !== saved) showHistory(current.bundled ? savedMessage(current) : '');
    if (navigator.onLine === false) {
      status.textContent = current ? savedMessage(current) : 'Connect to the internet to load the price chart.';
      return;
    }
    if (!force && isFresh(current)
      && (chartStyle === 'line' || ['euronext', 'yahoo'].includes(current.source) || hasCandle(current.prices.at(-1)))) return;

    try {
      await refreshHistory(row);
      if (stillOpen()) showHistory();
    } catch {
      if (!stillOpen()) return;
      status.textContent = current ? savedMessage(current) : 'Daily closing prices are unavailable right now.';
      actions.hidden = false;
    }
  }

  function reload() {
    updateQuoteTimer();
    void load();
  }
  function reconnect() {
    updateQuoteTimer();
    refreshWatchlist();
    void load(true);
  }

  back.addEventListener('click', () => showWatchlist(selected.button));
  add.addEventListener('click', () => {
    toggleSearch(search.hidden);
    if (search.hidden) add.focus();
  });
  searchInput.addEventListener('input', () => void updateSearch());
  search.addEventListener('submit', (event) => {
    event.preventDefault();
    if (matches.length) void choose(matches[0]);
  });
  search.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    toggleSearch(false);
    add.focus();
  });
  remove.addEventListener('click', () => {
    const row = selected;
    if (!marketRepository.setSaved(row.listing, false)) {
      status.textContent = 'This device could not update your watchlist.';
      return;
    }
    const focus = (row.item.nextElementSibling ?? row.item.previousElementSibling)?.firstElementChild;
    setListings();
    showWatchlist(focus ?? add);
  });
  period.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button || button.hidden || button.getAttribute('aria-pressed') === 'true') return;
    range = button.value;
    drawChart(intervalStatus.textContent);
  });
  intervalControls.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || interval === button.value) return;
    interval = button.value;
    void load();
  });
  styleControls.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button || chartStyle === button.value) return;
    styleControls.querySelector('[aria-pressed="true"]').setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-pressed', 'true');
    chartStyle = button.value;
    drawChart(intervalStatus.textContent);
    const latest = selected.record?.prices.at(-1);
    if (chartStyle === 'candles' && (selected.listing.market !== 'Crypto' || interval === '1d')
      && latest && !hasCandle(latest)) reload();
  });
  retry.addEventListener('click', () => {
    void load(true);
    void refreshTrade(selected);
  });
  window.addEventListener('online', reconnect);
  window.addEventListener('offline', reload);
  document.addEventListener('visibilitychange', onTradeVisibilityChange);
  setListings();
  enableWatchlistReordering(items, moveListing, signal);
  if (focusHeading) view.querySelector('h1').focus();
  refreshWatchlist();
  return () => {
    controller.abort();
    window.clearInterval(quoteTimer);
    searchRequest?.abort();
    window.removeEventListener('online', reconnect);
    window.removeEventListener('offline', reload);
    document.removeEventListener('visibilitychange', onTradeVisibilityChange);
  };
}
