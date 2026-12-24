// Information from outside the shop: the forecast, food recalls and product names.
// Reading the answers is kept separate from fetching them, so the demo can use the same code.
import { addDays, goodBarcode } from './rules.js?v=e3fcd1b440';

export const PLACE = { lat: 53.7667, lon: -1.7305 }; // BD4 6AX
export const FORECAST = `https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=${PLACE.lat}&lon=${PLACE.lon}`;
export const RECALLS = 'https://data.food.gov.uk/food-alerts/id.json?_limit=40&_sort=-created&_view=full';
export const PRODUCT = code => `https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,product_name_en,brands,quantity`;

const local = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' });
const inLondon = t => { const p = Object.fromEntries(local.formatToParts(new Date(t)).map(x => [x.type, x.value])); return { date: `${p.year}-${p.month}-${p.day}`, hour: +p.hour }; };
const round = n => Math.round(n) || 0; // never -0
const str = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

// One line for each day: high, low, rain in mm, top wind in m/s, whether snow is likely, and a picture.
export function readForecast(json) {
  const days = new Map();
  for (const x of json.properties.timeseries) {
    const { date, hour } = inLondon(x.time), at = x.data.instant.details, hourly = x.data.next_1_hours, six = x.data.next_6_hours, next = hourly || six;
    const d = days.get(date) || { date, temps: [], wind: 0, rain: 0, snow: 0, looks: [], hours: new Set() };
    days.set(date, d); d.hours.add(hour); d.temps.push(at.air_temperature); d.wind = Math.max(d.wind, at.wind_speed || 0);
    if (!hourly && six) d.temps.push(...[six.details?.air_temperature_max, six.details?.air_temperature_min].filter(Number.isFinite));
    if (!next) continue;
    const mm = next.details?.precipitation_amount || 0, look = next.summary?.symbol_code || '';
    d.rain += mm; if (/snow/.test(look)) d.snow += mm;
    if (hour >= 6 && hour < 19) d.looks.push([look.replace(/_.*/, ''), Math.abs(hour - 13)]);
    d.last = look.replace(/_.*/, '');
  }
  return [...days.values()].filter((d, i) => i === 0 || [...d.hours].some(h => h >= 11)).slice(0, 9).map(d => ({
    date: d.date, max: round(Math.max(...d.temps)), min: round(Math.min(...d.temps)), rain: Math.round(d.rain * 10) / 10, wind: round(d.wind), snow: d.snow >= 0.5,
    look: picture(d.snow >= 0.5 ? 'snow' : d.rain >= 2 ? 'rain' : d.looks.sort((a, b) => a[1] - b[1])[0]?.[0] || d.last || ''),
  }));
}
const picture = c => /thunder/.test(c) ? 'storm' : /snow|sleet/.test(c) ? 'snow' : /rain/.test(c) ? 'rain' : /fog/.test(c) ? 'fog' : /clearsky|fair/.test(c) ? 'sun' : /partly/.test(c) ? 'mixed' : 'cloud';

const KIND = { AA: 'Allergy alert', PRIN: 'Recall', FAFA: 'Act now' };
export function readRecalls(json) {
  return (json.items || []).flatMap(a => {
    const types = [a.type].flat().map(t => String(t?.['@id'] ?? t).split('/').pop()), kind = KIND[types.find(t => KIND[t])];
    const ref = str(a.notation, 40), title = str(a.shortTitle || a.title, 200);
    if (!kind || !ref || !title || !/^\d{4}-\d\d-\d\d/.test(a.created || '') || (a.status?.label && a.status.label !== 'Published')) return [];
    const products = [a.productDetails].flat().filter(Boolean).slice(0, 30).map(p => {
      const lots = [p.batchDescription].flat().filter(Boolean).slice(0, 12).map(b => [[b.useByDescription ?? b.useByDate, 'use by'], [b.bestBeforeDescription ?? b.bestBeforeDate, 'best before'], [b.batchCode, 'batch'], [b.lotNumber, 'lot']].filter(([v]) => typeof v === 'string' && v).map(([v, l]) => `${l} ${str(v, 160).replace(/^All\b/, 'all')}`.replace(/^batch all batch/, 'all batch')).join(', ')).filter(Boolean);
      return { name: str(p.productName, 120), size: str(p.packSizeDescription, 80), lots: lots.join('; ').slice(0, 600) };
    }).filter(p => p.name);
    let url = null; try { const u = new URL(a.alertURL); if (u.protocol === 'https:' && /(^|\.)food\.gov\.uk$/.test(u.hostname)) url = u.href; } catch { /* no link */ }
    const why = [a.problem].flat().filter(Boolean).map(p => str(p.riskStatement, 400)).filter(Boolean).join(' ');
    return [{ ref, title, kind, created: a.created.slice(0, 10), why: why || str(a.description, 400), products, url }];
  });
}

// Every word of the recalled product on one line of an invoice, or in the name of something scanned.
const words = t => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').split(' ').filter(w => w.length > 2);
function boughtHere(s, products) {
  const names = products.map(p => words(p.name)).filter(w => w.length), hit = line => { const have = new Set(words(line)); return names.some(n => n.every(w => have.has(w))); };
  if (!names.length) return null;
  const p = s.all('products').find(p => hit(p.name)); if (p) return `You’ve scanned ${p.name}`;
  const i = s.all('invoices').reverse().find(i => (i.text || '').split('\n').some(hit)); return i ? `There’s one like it on an invoice from ${i.supplier}, ${i.date.split('-').reverse().slice(0, 2).join('/')}` : null;
}
// Adds new recalls. Anything from the last week needs an answer; older ones are kept to look back on.
export function keepRecalls(s, list, now) {
  for (const r of list) {
    if (r.created < addDays(now.date, -45) || s.get('recalls', { ref: r.ref })) continue;
    s.insert('recalls', { ...r, products: JSON.stringify(r.products), status: r.created >= addDays(now.date, -7) ? 'new' : 'old' });
  }
  for (const r of s.all('recalls')) {
    if (r.created < addDays(now.date, -90)) s.remove('recalls', r.id);
    else if (r.status === 'new') { const match = boughtHere(s, JSON.parse(r.products)); if (match !== r.match) s.update('recalls', r.id, { match }); }
  }
}
export const keepWeather = (s, days, extra = {}) => {
  const value = JSON.stringify({ days, at: Date.now(), ...extra }), r = s.get('settings', { key: 'weather' });
  r ? s.update('settings', r.id, { value }) : s.insert('settings', { key: 'weather', value });
};
// A forecast over a day old is worse than none, so it is left out.
export function weatherOf(s) { const w = JSON.parse(s.get('settings', { key: 'weather' })?.value || 'null'); return w && Date.now() - w.at < 864e5 ? w : null; }

export async function findProduct(code, { get = fetch, headers } = {}) {
  if (!goodBarcode(code)) return null;
  const r = await get(PRODUCT(code), { headers, signal: AbortSignal.timeout(6000) });
  if (r.status === 404) return null; if (!r.ok) throw new Error(`Product lookup answered ${r.status}`);
  const p = (await r.json()).product, title = str(p?.product_name_en || p?.product_name, 80); if (!title) return null;
  const brand = str(String(p.brands || '').split(',')[0], 30), size = str(p.quantity, 20);
  return [brand && brand.length < 20 && !title.toLowerCase().includes(brand.toLowerCase()) ? brand : '', title, size && !title.toLowerCase().includes(size.toLowerCase()) ? size : ''].filter(Boolean).join(' ').slice(0, 80);
}

// Runs on the server. Both services ask apps to say who they are, and not to ask again before they need to.
export function feeds(s, { contact = '', get = fetch, clock, changed = () => {}, log = console.error }) {
  const headers = { 'user-agent': `BierleyStaffApp/1.0 ${contact.replace(/^mailto:/, '')}`.trim() }, next = { weather: 0, recalls: 0 }, missing = new Map();
  let modified = null;
  async function weather() {
    const r = await get(FORECAST, { headers: { ...headers, ...(modified && weatherOf(s) ? { 'if-modified-since': modified } : {}) }, signal: AbortSignal.timeout(15_000) });
    next.weather = Math.max(Date.now() + 30 * 6e4, Date.parse(r.headers.get('expires')) || 0);
    if (r.status === 304) return keepWeather(s, weatherOf(s).days);
    if (!r.ok) throw new Error(`The forecast answered ${r.status}`);
    keepWeather(s, readForecast(await r.json())); modified = r.headers.get('last-modified');
  }
  async function recalls() {
    next.recalls = Date.now() + 60 * 6e4;
    const r = await get(RECALLS, { headers, signal: AbortSignal.timeout(15_000) });
    if (!r.ok) throw new Error(`Food recalls answered ${r.status}`);
    const list = readRecalls(await r.json()); s.tx(() => keepRecalls(s, list, clock()));
  }
  // One service being down never stops the other, or the app. It tries again in 15 minutes.
  async function check() {
    for (const [name, job] of Object.entries({ weather, recalls })) if (Date.now() >= next[name]) {
      next[name] = Date.now() + 15 * 6e4;
      try { await job(); } catch (e) { next[name] = Date.now() + 15 * 6e4; log(`Couldn’t update ${name}: ${e.message}`); }
    }
    changed();
  }
  return {
    check,
    async product(code) {
      if (missing.get(code) > Date.now()) return null;
      const name = await findProduct(code, { get, headers }).catch(e => { log(`Product lookup failed: ${e.message}`); return undefined; });
      if (name === null) { if (missing.size > 5000) missing.clear(); missing.set(code, Date.now() + 864e5); }
      return name ?? null;
    },
  };
}
