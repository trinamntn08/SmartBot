import { validatePrices } from './market-provider.js';

async function closingPrices(ticker, signal) {
  const query = new URLSearchParams({ symbol: ticker });
  const response = await fetch(`./api/markets/yahoo?${query}`, {
    signal, cache: 'no-store', headers: { 'X-SmartBot-Market': 'daily' },
  });
  if (!response.ok) throw new Error('Currency or gold prices are unavailable.');
  const result = (await response.json()).chart?.result?.[0];
  const timestamps = result?.timestamp;
  const closes = result?.indicators?.quote?.[0]?.close;
  if (!Array.isArray(timestamps) || !Array.isArray(closes)
    || timestamps.length !== closes.length || timestamps.length > 400) {
    throw new Error('The currency or gold history response was incomplete.');
  }

  const sessionDate = new Intl.DateTimeFormat('en-CA', {
    timeZone: result.meta?.exchangeTimezoneName || 'UTC',
    year: 'numeric', month: '2-digit', day: '2-digit',
  });
  const today = sessionDate.format(Date.now());
  const prices = new Map();
  timestamps.forEach((timestamp, index) => {
    const time = new Date(timestamp * 1000);
    const close = closes[index];
    if (!Number.isFinite(timestamp) || timestamp <= 0 || !Number.isFinite(time.getTime())
      || !Number.isFinite(close) || close <= 0) return;
    const date = sessionDate.format(time);
    if (date < today) prices.set(date, close);
  });
  return prices;
}

export async function vndHistory({ symbol, yahooTicker }, signal) {
  const [closes, usdToVnd] = await Promise.all([
    closingPrices(yahooTicker, signal),
    symbol === 'VND:XAU' ? closingPrices('VND=X', signal) : null,
  ]);
  const prices = [...closes].flatMap(([date, close]) => {
    if (!usdToVnd) return [{ date, close }];
    const exchangeRate = usdToVnd.get(date);
    return exchangeRate ? [{ date, close: close * exchangeRate }] : [];
  }).sort((a, b) => a.date.localeCompare(b.date));
  return { prices: validatePrices({ symbol, prices }, symbol), source: 'yahoo' };
}
