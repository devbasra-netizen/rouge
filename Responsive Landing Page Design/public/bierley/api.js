// The demo: the real rules running in the browser on sample data.
// Changes are kept on this device only, so the staff page and the admin page share them.
import { memoryStore, DEFAULT_HOURS } from './schema.js?v=e3fcd1b440';
import { password, run, state } from './actions.js?v=e3fcd1b440';
import { checkAlerts } from './alerts.js?v=e3fcd1b440';
import { ask, assistantState, claude, quick, record } from './assistant.js?v=e3fcd1b440';
import { calendarFile } from './calendar.js?v=e3fcd1b440';
import { FORECAST, RECALLS, findProduct, keepRecalls, keepWeather, readForecast, readRecalls } from './feeds.js?v=e3fcd1b440';
import { guess } from './invoice-text.js?v=e3fcd1b440';
import { addDays, dow, jobOn, mins, mondayOf, toTime } from './rules.js?v=e3fcd1b440';
import { easyPassword } from './words.js?v=e3fcd1b440';

const KEY = 'bierley-demo-8', page = document.documentElement.dataset.as;
const now = () => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value])); return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` }; };

function sample() {
  const s = memoryStore(), id = {}, today = now().date, W = mondayOf(today), on = n => addDays(W, n);
  [['Owner', 1], ['Yusuf', 1], ['Jason', 1], ['Andy', 1], ['Hazel', 1], ['Kieran', 0], ['Henmat', 0], ['Sam', 0], ['Priya', 0]].forEach(([name, po]) => {
    const boss = name === 'Owner';
    id[name] = s.insert('users', { name, username: name.toLowerCase().replace(' ', ''), role: boss ? 'owner' : 'staff', po_trained: po, phone: '', active: 1, pw: '', rate_pence: boss ? null : 1300, holiday_days: boss ? null : 28, must_change: 0 });
  });
  const y = +today.slice(0, 4), special = [y - 1, y].flatMap(n => [
    { date: `${n}-12-25`, label: 'Christmas Day', shop: null, po: null }, { date: `${n}-12-26`, label: 'Boxing Day', shop: ['09:00', '17:00'], po: null },
    { date: `${n + 1}-01-01`, label: 'New Year’s Day', shop: ['10:00', '16:00'], po: null }]);
  s.insert('settings', { key: 'special', value: JSON.stringify(special) });
  const PO = ['Yusuf', 'Jason', 'Andy', 'Hazel', 'Yusuf', 'Hazel'], AM = ['Kieran', 'Henmat', 'Kieran', 'Sam', 'Kieran', 'Jason', 'Henmat'], PM = ['Priya', 'Sam', 'Henmat', 'Owner', 'Sam', 'Andy', 'Sam'];
  // The staff page is Yusuf's, so Yusuf always works today.
  const td = dow(today); if (PO[td]) PO[td] = 'Yusuf';
  // Anything made up that looks bad goes to a placeholder, never to a real member of staff. Sam and Priya are invented.
  if (PM[td] === 'Sam') PM[td] = AM[td] === 'Jason' ? 'Kieran' : AM[td];
  AM[td] = 'Sam';
  for (const w of [-14, -7, 0, 7]) for (let i = 0; i < 7; i++) {
    const date = on(w + i), sp = special.find(x => x.date === date), shop = sp ? sp.shop : DEFAULT_HOURS.shop[i], po = sp ? sp.po : DEFAULT_HOURS.po[i];
    const add = (n, area, start, end, break_min) => s.insert('shifts', { user_id: n ? id[n] : null, date, area, start, end, break_min, note: '', absent: 0 });
    if (shop) { add(AM[i], 'shop', shop[0], '13:30', 30); add(w === 7 && i === 3 ? null : PM[i], 'shop', w === 7 && i === 1 ? '15:00' : '13:30', shop[1], 30); }
    if (po) add(PO[i], 'po', ...po, i < 5 ? 30 : 0);
  }
  if (!s.all('shifts', { user_id: id.Yusuf, date: today }).length) s.insert('shifts', { user_id: id.Yusuf, date: today, area: 'shop', start: '09:00', end: '17:00', break_min: 30, note: '', absent: 0 });
  const clock = now().time;
  for (const x of s.all('shifts')) if (x.user_id && ![id.Yusuf, id.Owner].includes(x.user_id) && (x.date < today || (x.date === today && x.start < clock))) {
    s.update('shifts', x.id, { started: toTime(mins(x.start) + (x.user_id === id['Sam'] && x.date < today ? 9 : -4)), ended: x.date < today || x.end < clock ? toTime(mins(x.end) + 3) : null });
  } else if (x.user_id === id.Yusuf && x.date < today) s.update('shifts', x.id, { started: x.start, ended: x.end });
  for (const w of [-14, -7, 0, 7]) s.insert('published', { week: on(w) });
  // One private shift, for one of the invented staff, on a day the sample staff member works.
  const idle = (n, date) => !s.all('shifts', { user_id: id[n], date }).length, hush = s.all('shifts').filter(x => x.user_id === id.Yusuf && x.date > today).flatMap(x => ['Priya', 'Sam'].filter(n => idle(n, x.date)).map(n => ({ n, date: x.date })))[0]; if (hush) s.insert('shifts', { user_id: id[hush.n], date: hush.date, area: 'shop', start: '10:00', end: '12:00', break_min: 0, note: 'Stock count in the back', absent: 0, private: 1 });
  const next = (n, test = () => true) => s.all('shifts').filter(x => x.user_id === id[n] && x.date > today && test(x))[0];
  const offered = next('Henmat'), taken = next('Andy', x => x.area === 'shop');
  if (offered) s.insert('swaps', { shift_id: offered.id, from_user: id.Henmat, to_user: null, status: 'open' });
  if (taken) s.insert('swaps', { shift_id: taken.id, from_user: id.Andy, to_user: id['Priya'], status: 'taken' });
  const off = (n, a, b, days, status) => s.insert('timeoff', { user_id: id[n], from_date: on(a), to_date: on(b), kind: 'Holiday', reason: '', days, status });
  off('Yusuf', 21, 25, 4, 'approved'); off('Jason', 8, 9, 2, 'pending'); off('Kieran', 28, 32, 5, 'approved');
  s.insert('notices', { title: 'Deliveries come before stocking up', body: 'When a delivery arrives, check it against the invoice first and write down anything missing. Then put chilled and frozen away before anything else.', date: addDays(today, -1) });
  const at = m => { const x = Math.min(23.5 * 60, Math.max(9.5 * 60, Math.ceil((+clock.slice(0, 2) * 60 + +clock.slice(3) + m) / 30) * 30)); return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`; };
  const job = (title, due, whoOrArea, repeat = 'daily', date = on(-14), details = '') => s.insert('jobs', { title, details, due, repeat, date, until: null, user_id: id[whoOrArea] ?? null, area: whoOrArea === 'po' ? 'po' : 'shop' });
  const jobs = [
    job('Check fridge and freezer temperatures', '08:00', 'shop', 'daily', on(-14), 'Write them in the temperature book.'),
    job('Pull out-of-date bread and milk', '10:00', 'shop'),
    job('Face up the drinks fridges', '18:00', 'shop'),
  ];
  job('Put parcels ready for collection', at(20), 'Yusuf', 'once', today, 'Newest at the back, sorted by surname.');
  job('Restock the envelopes', at(45), 'Yusuf', 'once', today);
  job('Wipe down the counter and card machine', at(75), 'Yusuf', 'once', today);
  job('Check the Booker delivery against the invoice', '11:00', AM[(td + 1) % 7], 'once', addDays(today, 1), 'Write down anything missing before it goes on the shelf.');
  job('Place the Booker order', '16:00', 'Owner', 'weekly', on(-14));
  job('Bank the takings', '15:00', 'Owner', 'weekly', on(-10));
  s.insert('settings', { key: 'ai_profile', value: JSON.stringify({ call_me: '', in_charge: id.Hazel, length: 'short', notes: 'The Booker order has to be in by 4pm on Mondays.\nSaturdays before noon are the busiest time.\nI like two weeks’ notice for holidays.' }) });
  for (let n = 1; n < 14; n++) for (const j of s.all('jobs', { user_id: id.Owner })) if (jobOn(j, addDays(today, -n))) s.insert('ticks', { job_id: j.id, date: addDays(today, -n), time: '14:20', user_id: id.Owner, late: 0 });
  let slips = 0;
  for (let n = 0; n < 12; n++) jobs.slice(0, 3).forEach((j, i) => {
    const date = addDays(today, -n), due = ['08:00', '10:00', '18:00'][i], time = ['06:45', '09:20', '17:10'][i], name = (i === 2 ? PM : AM)[dow(date)];
    if (n === 0 && (i === 1 || clock < time)) return; // the 10am job was missed today
    // A couple of slips on earlier days, so looking back shows late and missed jobs too.
    if (n && i === 2 && s.all('shifts', { date, user_id: id[name] }).length && ['Sam', 'Priya'].includes(name) && ++slips < 3) {
      if (slips === 2) { s.update('shifts', s.all('shifts', { date, user_id: id[name] }).pop().id, { end_note: 'Queue out the door after 5, so I ran out of time.' }); return; }
      s.insert('ticks', { job_id: j, date, time: '18:25', user_id: id[name], late: 1 }); return;
    }
    s.insert('ticks', { job_id: j, date, time, user_id: id[name], late: 0 });
  });
  const said = s.all('shifts', { date: today, user_id: id[AM[td]] })[0]; // the 10am job was missed on this shift
  if (said?.ended) s.update('shifts', said.id, { end_note: 'Big delivery came at 9:30, so I didn’t get to the bread and milk.' });
  const rec = (n, title, kind, a, b, note) => s.insert('records', { user_id: id[n], title, kind, done_date: on(a), expiry_date: b == null ? null : on(b), note });
  rec('Priya', 'Age-restricted sales refresher', 'Training', -350, 15, 'Certificate in the office folder');
  rec('Yusuf', 'Post Office counter training', 'Training', -120, 245, ''); rec('Yusuf', 'Signed contract', 'Document', -400, null, 'Paper copy in the office');
  // The cash counted is worked out from the other figures, plus a small difference on some days.
  [[184250, 21400, 9600, 38150, 148300, 6500, -200], [162780, 18850, 8200, 41200, 139940, 3000, 0], [151520, 26300, 11400, 0, 121000, 12000, 0], [198640, 31200, 12800, 22900, 171500, 4000, 150], [176310, 19750, 7600, 35400, 150220, 2500, 0], [169900, 17300, 9100, 28800, 141870, 5000, 0], [158420, 16900, 6400, 31750, 133300, 1000, -500], [161075, 18200, 7900, 36100, 138450, 3500, 0], [149980, 24100, 10300, 0, 118640, 9000, 0]]
    .forEach(([sales, lottery, scratch, paypoint, card, prizes, diff], i) => s.insert('takings', { date: addDays(today, -i - 1), sales, lottery, scratch, paypoint, card, prizes, paid_out: 0, float_cash: 10000, counted: 10000 + sales + lottery + scratch + paypoint - card - prizes + diff, note: '' }));
  [['Sample Cash and Carry', 'S-10482', -2, 12, 64218, 7844, 0, 'Crisps ready salted 32x32g  2  11.49  22.98\nCola cans 24x330ml  6  9.99  59.94\nEnergy drink 12x500ml  4  12.79  51.16'], ['Sample Bakery', '7731', -1, 6, 8640, 0, 0, 'White bread 800g  40  0.98  39.20\nTeacakes 4pk  20  0.89  17.80'], ['Sample Cash and Carry', 'S-10391', -9, 5, 58805, 7120, 1, 'Crisps ready salted 32x32g  3  10.99  32.97\nMilk 2L  30  1.12  33.60'], ['Sample Dairy', 'D220', -5, -1, 11235, 0, 0, 'Milk 2L  60  1.09  65.40']]
    .forEach(([supplier, number, d, due, total, vat, paid, text]) => s.insert('invoices', { supplier, number, date: addDays(today, d), due_date: addDays(today, due), total, vat, paid, note: '', file: null, text }));
  // Barcodes starting with 2 are for a shop's own use, so these can't clash with a real product.
  const goods = Object.fromEntries([['Semi-skimmed milk 2 litres', 118], ['White bread 800g', 96], ['Cooked ham 120g', 142], ['Cheese and onion pasties 2 pack', 135], ['Free range eggs 6 pack', 155], ['Strawberry yoghurts 4 pack', null]].map(([name, cost_pence], i) => {
    const c = `20000000000${i + 1}`.padEnd(12, '0').slice(0, 12), n = [...c].reverse().reduce((t, d, k) => t + d * (k % 2 ? 1 : 3), 0), barcode = c + (10 - n % 10) % 10;
    s.insert('products', { barcode, name, cost_pence }); return [name, { barcode, name, cost_pence }];
  }));
  const dated = (name, qty, days, kind) => s.insert('dates', { barcode: goods[name].barcode, name, qty, date: addDays(today, days), kind, user_id: id.Sam, status: 'open' });
  dated('Semi-skimmed milk 2 litres', 4, 0, 'use_by'); dated('White bread 800g', 6, 1, 'best_before'); dated('Cooked ham 120g', 3, 1, 'use_by'); dated('Strawberry yoghurts 4 pack', 5, 4, 'use_by');
  [[13, 'White bread 800g', 3], [11, 'Cooked ham 120g', 2], [10, 'Semi-skimmed milk 2 litres', 2], [8, 'White bread 800g', 4], [6, 'Free range eggs 6 pack', 1, 'Damaged'], [5, 'Cheese and onion pasties 2 pack', 3], [3, 'White bread 800g', 2], [2, 'Cooked ham 120g', 1], [1, 'Semi-skimmed milk 2 litres', 3]]
    .forEach(([ago, name, qty, reason = 'Out of date']) => s.insert('waste', { ...goods[name], qty, reason, date: addDays(today, -ago), time: '09:15', user_id: ago % 2 ? id.Sam : id.Priya }));
  // Shown until the real forecast and recalls arrive, or if this device can't reach them.
  keepWeather(s, skies(today), { sample: true });
  keepRecalls(s, [{ ref: 'SAMPLE', title: 'Sample Bakery recalls Seeded Loaf because it contains sesame that isn’t on the label', kind: 'Allergy alert', created: addDays(today, -1), why: 'A made-up recall to show how it works.', products: [{ name: 'Seeded Loaf', size: '800g', lots: 'best before all dates this week' }], url: null }], { date: today });
  // Play the day so far, so the alert list has the right times on it.
  for (let m = 6 * 60; m <= mins(clock); m += 5) checkAlerts(s, { date: today, time: toTime(m) });
  return s;
}

// Made-up weather. The hot version always has its hottest days at the weekend.
function skies(today, hot) {
  return Array.from({ length: 7 }, (_, n) => { const date = addDays(today, n), wkend = dow(date) >= 5;
    return hot ? { date, max: wkend ? 26 + (dow(date) === 6 ? 1 : 0) : 19 + n % 2, min: wkend ? 15 : 11, rain: 0, wind: 4, snow: false, look: wkend ? 'sun' : 'mixed' } : { date, max: 11 + n % 3, min: 5 + n % 2, rain: n % 3 === 1 ? 3 : 0, wind: 5, snow: false, look: ['cloud', 'rain', 'mixed'][n % 3] }; });
}
let s;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ day: now().date, data: s.dump() })); } catch { /* storage is off: the demo still works on this page */ } };
function open() {
  let old; try { const x = JSON.parse(localStorage.getItem(KEY)); if (x?.day === now().date) { s = memoryStore(x.data); return; } old = x?.data; } catch { /* start fresh */ }
  s = sample();
  // The rota starts again each day, but logins made here are kept.
  for (const u of old?.t?.users || []) { const { id, ...r } = u, mine = s.get('users', { username: u.username }); mine ? s.update('users', mine.id, { pw: u.pw, must_change: u.must_change }) : s.insert('users', r); }
  save();
}
open();
// The staff and admin pages are always the same two people. The front page asks who you are.
const WHO = 'bierley-demo-user', PASS = 'bierley-demo';
let user = null; try { user = localStorage.getItem(WHO) || sessionStorage.getItem(WHO); } catch { /* until the page closes */ }
const me = () => page ? s.get('users', { username: page === 'admin' ? 'owner' : 'yusuf' }) || s.all('users')[0] : s.all('users').find(u => String(u.id) === user && u.active && (u.pw || PASS));
const isOwner = () => me()?.role === 'owner';
// Passwords are scrambled before they're kept, even here. The sample people share one that's shown on the page.
async function scramble(pw, salt = crypto.randomUUID()) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
  const b = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 210_000 }, k, 256);
  return `${salt}:${[...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('')}`;
}
const matches = async (pw, u) => u.pw ? await scramble(pw, u.pw.split(':')[0]) === u.pw : pw === PASS;
function become(u, keep) { user = u ? String(u.id) : null; for (const [st, on] of [['localStorage', keep], ['sessionStorage', !keep]]) try { u && on ? window[st].setItem(WHO, user) : window[st].removeItem(WHO); } catch { /* this page only */ } }
// The owner's own API key. It lives in this tab only, and goes nowhere except Anthropic.
const KEYNAME = 'bierley-claude-key';
let key = null; try { key = sessionStorage.getItem(KEYNAME); } catch { /* kept in memory instead */ }
// The real forecast and food recalls, asked for at most once every two hours on each device.
let hot = false, real = null, asked = false;
const ASKED = 'bierley-demo-asked-7';
async function outside() {
  if (asked) return; asked = true;
  let old = {}; try { old = JSON.parse(localStorage.getItem(ASKED)) || {}; } catch { /* ask again */ }
  if (Date.now() - old.at < 72e5) { real = old.days || null; if (old.recalls) gather(old); return; }
  const json = async u => { const r = await fetch(u, { signal: AbortSignal.timeout(12_000) }); if (!r.ok) throw new Error(r.status); return r.json(); };
  const [days, recalls] = await Promise.all([json(FORECAST).then(readForecast).catch(() => null), json(RECALLS).then(readRecalls).catch(() => null)]);
  if (!days && !recalls) return;
  const got = { at: Date.now(), days, recalls }; try { localStorage.setItem(ASKED, JSON.stringify(got)); } catch { /* storage is off */ }
  gather(got); document.dispatchEvent(new Event('visibilitychange'));
}
function gather({ days, recalls }) {
  open(); real = days || null;
  if (days && !hot) keepWeather(s, days);
  if (recalls?.length) { s.all('recalls', { ref: 'SAMPLE' }).forEach(r => s.remove('recalls', r.id)); keepRecalls(s, recalls, now()); }
  save();
}
const files = new Map();
const here = p => new URL(p, import.meta.url).href;

export const api = {
  demo: true, page, pass: PASS,
  reset() { hot = false; s = sample(); save(); asked = false; outside(); },
  async state(week) {
    open(); if (!me()) throw Object.assign(new Error('Sign in to continue.'), { status: 401 });
    outside(); checkAlerts(s, now()); save();
    return state(s, me(), now(), week, isOwner() ? assistantState(s, me(), now(), !!key) : null);
  },
  setKey(k) {
    if (k && !/^sk-ant-[\w-]{20,}$/.test(k)) throw new Error('That doesn’t look like a Claude API key. They start with sk-ant-.');
    key = k; try { k ? sessionStorage.setItem(KEYNAME, k) : sessionStorage.removeItem(KEYNAME); } catch { /* memory only */ }
  },
  async ask(text, onStep) {
    if (!key) throw new Error('Add your API key first.');
    const t = now(), out = await ask(s, me(), text, t, claude({ key, browser: true }), onStep);
    open(); record(s, me(), t, out); save();
  },
  // Swaps the forecast for a made-up hot weekend, to show the reminder in any season.
  hotWeek() { open(); hot = !hot; hot ? keepWeather(s, skies(now().date, true), { sample: 'hot' }) : real ? keepWeather(s, real) : keepWeather(s, skies(now().date), { sample: true }); save(); },
  calendarFile: () => calendarFile(s, me(), now()),
  async product(barcode) {
    open(); const mine = s.get('products', { barcode }); if (mine) return { barcode, name: mine.name, known: true };
    return { barcode, name: await findProduct(barcode).catch(() => null) || '', known: false };
  },
  fileUrl: name => files.get(name) || '#',
  // Reads the photo on this device. It is never uploaded.
  async upload(file) {
    const name = crypto.randomUUID(); files.set(name, URL.createObjectURL(file));
    if (file.type === 'application/pdf') return { file: name, text: '', guess: {}, message: 'PDFs are kept but not read. Fill these in from the invoice.' };
    let worker;
    try {
      const { createWorker } = (await import(here('ocr/tesseract.esm.min.js'))).default;
      worker = await createWorker('eng', 1, { workerPath: here('ocr/worker.min.js'), corePath: here('ocr/tesseract-core-simd-lstm.wasm.js'), langPath: here('ocr'), workerBlobURL: false, gzip: true });
      const text = (await worker.recognize(file)).data.text.slice(0, 20000);
      return { file: name, text, guess: guess(text, s.all('invoices').map(i => i.supplier)) };
    } catch { return { file: name, text: '', guess: {}, message: 'This photo couldn’t be read here. Fill these in from the invoice.' }; } finally { worker?.terminate(); }
  },
  async post(name, body = {}) {
    open();
    if (name === 'login') {
      const u = s.get('users', { username: String(body.username || '').trim().toLowerCase() });
      if (!u?.active || !await matches(String(body.password || ''), u)) throw new Error('That username and password do not match.');
      s.update('users', u.id, { last_in: Object.values(now()).join(' ') }); save(); become(u, body.keep !== false); return { message: 'Signed in' };
    }
    if (name === 'logout') { become(null); return { message: 'Signed out' }; }
    if (!me()) throw Object.assign(new Error('Sign in to continue.'), { status: 401 });
    if (name === 'password') {
      if (page) throw new Error('These two pages don’t use passwords. Sign in from the front page to try this.');
      const u = me(); if (!await matches(String(body.current || ''), u)) throw new Error('Your current password is not right.');
      if (body.current === body.password) throw new Error('Choose a different password from the current one.');
      s.update('users', u.id, { pw: await scramble(password(body.password, u.username)), must_change: 0 }); save(); return { message: 'Password changed' };
    }
    if (name === 'testAlert') { s.insert('alerts', { key: 'test:' + Date.now(), ...now(), title: 'Test alert', body: 'Alerts from the shop will look like this.' }); save(); return { message: 'Test alert sent' }; }
    if (name === 'quickPlan') { const r = quick(s, me(), now(), body); save(); return r; }
    const given = ['saveStaff', 'resetPassword'].includes(name) ? body.password || easyPassword(n => crypto.getRandomValues(new Uint32Array(1))[0] % n) : null, print = given && await scramble(String(given));
    open(); // pick up changes made on another page
    const r = run(s, me(), name, structuredClone(body), { now: now(), anyTime: true, hash: () => print, temp: () => given, revoke() {}, hasFile: f => files.has(f), secret: () => ({ token: '', print: '' }) });
    save(); return r;
  },
};
// With both pages open side by side, each one follows the other.
addEventListener('storage', e => { if (e.key === KEY) { open(); document.dispatchEvent(new Event('visibilitychange')); } });
