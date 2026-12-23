// The demo: the real rules running in the browser on sample data.
// Changes are kept on this device only, so the staff page and the admin page share them.
import { memoryStore, DEFAULT_HOURS } from './schema.js';
import { run, state } from './actions.js';
import { checkAlerts } from './alerts.js';
import { guess } from './invoice-text.js';
import { addDays, dow, mins, mondayOf, toTime } from './rules.js';

const KEY = 'bierley-demo-3', page = document.documentElement.dataset.as;
const now = () => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value])); return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` }; };

function sample() {
  const s = memoryStore(), id = {}, today = now().date, W = mondayOf(today), on = n => addDays(W, n);
  [['Owner', 1], ['Sam', 1], ['Priya', 1], ['Tom', 1], ['Grace', 1], ['Leo', 0], ['Nadia', 0], ['Owen', 0], ['Ruth', 0]].forEach(([name, po]) => {
    const boss = name === 'Owner';
    id[name] = s.insert('users', { name, username: name.toLowerCase(), role: boss ? 'owner' : 'staff', po_trained: po, phone: '', active: 1, pw: '', rate_pence: boss ? null : po ? 1350 : 1300, holiday_days: boss ? null : 28, must_change: 0 });
  });
  const y = today.slice(0, 4), special = [
    { date: `${y}-12-25`, label: 'Christmas Day', shop: null, po: null }, { date: `${y}-12-26`, label: 'Boxing Day', shop: ['09:00', '17:00'], po: null },
    { date: `${+y + 1}-01-01`, label: 'New Year’s Day', shop: ['10:00', '16:00'], po: null }];
  s.insert('settings', { key: 'special', value: JSON.stringify(special) });
  const PO = ['Sam', 'Priya', 'Tom', 'Grace', 'Sam', 'Grace'], AM = ['Leo', 'Nadia', 'Leo', 'Owen', 'Leo', 'Priya', 'Nadia'], PM = ['Ruth', 'Owen', 'Nadia', 'Ruth', 'Owen', 'Tom', 'Owen'];
  // The staff page is Sam's, so Sam always works today.
  const td = dow(today); if (PO[td]) PO[td] = 'Sam';
  for (const w of [-14, -7, 0, 7]) for (let i = 0; i < 7; i++) {
    const date = on(w + i), sp = special.find(x => x.date === date), shop = sp ? sp.shop : DEFAULT_HOURS.shop[i], po = sp ? sp.po : DEFAULT_HOURS.po[i];
    const add = (n, area, start, end, break_min) => s.insert('shifts', { user_id: n ? id[n] : null, date, area, start, end, break_min, note: '', absent: 0 });
    if (shop) { add(AM[i], 'shop', shop[0], '13:30', 30); add(w === 7 && i === 3 ? null : PM[i], 'shop', w === 7 && i === 1 ? '15:00' : '13:30', shop[1], 30); }
    if (po) add(PO[i], 'po', ...po, i < 5 ? 30 : 0);
  }
  if (!s.all('shifts', { user_id: id.Sam, date: today }).length) s.insert('shifts', { user_id: id.Sam, date: today, area: 'shop', start: '09:00', end: '17:00', break_min: 30, note: '', absent: 0 });
  const clock = now().time;
  for (const x of s.all('shifts')) if (x.user_id && x.user_id !== id.Sam && (x.date < today || (x.date === today && x.start < clock))) {
    s.update('shifts', x.id, { started: toTime(mins(x.start) + (x.id % 5 === 0 ? 9 : -4)), ended: x.date < today || x.end < clock ? toTime(mins(x.end) + 3) : null });
  } else if (x.user_id === id.Sam && x.date < today) s.update('shifts', x.id, { started: x.start, ended: x.end });
  for (const w of [-14, -7, 0, 7]) s.insert('published', { week: on(w) });
  const next = (n, test = () => true) => s.all('shifts').filter(x => x.user_id === id[n] && x.date > today && test(x))[0];
  const offered = next('Nadia'), taken = next('Tom', x => x.area === 'shop');
  if (offered) s.insert('swaps', { shift_id: offered.id, from_user: id.Nadia, to_user: null, status: 'open' });
  if (taken) s.insert('swaps', { shift_id: taken.id, from_user: id.Tom, to_user: id.Ruth, status: 'taken' });
  const off = (n, a, b, days, status) => s.insert('timeoff', { user_id: id[n], from_date: on(a), to_date: on(b), kind: 'Holiday', reason: '', days, status });
  off('Sam', 21, 25, 4, 'approved'); off('Priya', 8, 9, 2, 'pending'); off('Leo', 28, 32, 5, 'approved');
  s.insert('notices', { title: 'Deliveries come before stocking up', body: 'When a delivery arrives, check it against the invoice first and write down anything missing. Then put chilled and frozen away before anything else.', date: addDays(today, -1) });
  const at = m => { const x = Math.min(23.5 * 60, Math.max(9.5 * 60, Math.ceil((+clock.slice(0, 2) * 60 + +clock.slice(3) + m) / 30) * 30)); return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`; };
  const job = (title, due, whoOrArea, repeat = 'daily', date = on(-14), details = '') => s.insert('jobs', { title, details, due, repeat, date, until: null, user_id: id[whoOrArea] ?? null, area: whoOrArea === 'po' ? 'po' : 'shop' });
  const jobs = [
    job('Check fridge and freezer temperatures', '08:00', 'shop', 'daily', on(-14), 'Write them in the temperature book.'),
    job('Pull out-of-date bread and milk', '10:00', 'shop'),
    job('Face up the drinks fridges', '18:00', 'shop'),
  ];
  job('Put parcels ready for collection', at(20), 'Sam', 'once', today, 'Newest at the back, sorted by surname.');
  job('Restock the envelopes', at(45), 'Sam', 'once', today);
  job('Wipe down the counter and card machine', at(75), 'Sam', 'once', today);
  job('Check the Booker delivery against the invoice', '11:00', AM[(td + 1) % 7], 'once', addDays(today, 1), 'Write down anything missing before it goes on the shelf.');
  for (let n = 0; n < 9; n++) jobs.slice(0, 3).forEach((j, i) => {
    const date = addDays(today, -n), due = ['08:00', '10:00', '18:00'][i], time = ['06:45', '09:20', '17:10'][i];
    if ((n === 0 && (i === 1 || clock < time)) || (n === 2 && i === 2)) return; // one missed today, one earlier in the week
    const late = n === 1 && i === 1;
    s.insert('ticks', { job_id: j, date, time: late ? '10:35' : time, user_id: id[(i === 2 ? PM : AM)[dow(date)]], late: late ? 1 : 0 });
  });
  const said = s.all('shifts', { date: today, user_id: id[AM[td]] })[0]; // the 10am job was missed on this shift
  if (said?.ended) s.update('shifts', said.id, { end_note: 'Big delivery came at 9:30, so I didn’t get to the bread and milk.' });
  const rec = (n, title, kind, a, b, note) => s.insert('records', { user_id: id[n], title, kind, done_date: on(a), expiry_date: b == null ? null : on(b), note });
  rec('Leo', 'Age-restricted sales refresher', 'Training', -350, 15, 'Certificate in the office folder');
  rec('Sam', 'Post Office counter training', 'Training', -120, 245, ''); rec('Sam', 'Signed contract', 'Document', -400, null, 'Paper copy in the office');
  // The cash counted is worked out from the other figures, plus a small difference on some days.
  [[184250, 21400, 9600, 38150, 148300, 6500, -200], [162780, 18850, 8200, 41200, 139940, 3000, 0], [151520, 26300, 11400, 0, 121000, 12000, 0], [198640, 31200, 12800, 22900, 171500, 4000, 150], [176310, 19750, 7600, 35400, 150220, 2500, 0], [169900, 17300, 9100, 28800, 141870, 5000, 0], [158420, 16900, 6400, 31750, 133300, 1000, -500], [161075, 18200, 7900, 36100, 138450, 3500, 0], [149980, 24100, 10300, 0, 118640, 9000, 0]]
    .forEach(([sales, lottery, scratch, paypoint, card, prizes, diff], i) => s.insert('takings', { date: addDays(today, -i - 1), sales, lottery, scratch, paypoint, card, prizes, paid_out: 0, float_cash: 10000, counted: 10000 + sales + lottery + scratch + paypoint - card - prizes + diff, note: '' }));
  [['Sample Cash and Carry', 'S-10482', -2, 12, 64218, 7844, 0, 'Crisps ready salted 32x32g  2  11.49  22.98\nCola cans 24x330ml  6  9.99  59.94\nEnergy drink 12x500ml  4  12.79  51.16'], ['Sample Bakery', '7731', -1, 6, 8640, 0, 0, 'White bread 800g  40  0.98  39.20\nTeacakes 4pk  20  0.89  17.80'], ['Sample Cash and Carry', 'S-10391', -9, 5, 58805, 7120, 1, 'Crisps ready salted 32x32g  3  10.99  32.97\nMilk 2L  30  1.12  33.60'], ['Sample Dairy', 'D220', -5, -1, 11235, 0, 0, 'Milk 2L  60  1.09  65.40']]
    .forEach(([supplier, number, d, due, total, vat, paid, text]) => s.insert('invoices', { supplier, number, date: addDays(today, d), due_date: addDays(today, due), total, vat, paid, note: '', file: null, text }));
  // Play the day so far, so the alert list has the right times on it.
  for (let m = 6 * 60; m <= mins(clock); m += 5) checkAlerts(s, { date: today, time: toTime(m) });
  return s;
}

let s;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ day: now().date, data: s.dump() })); } catch { /* storage is off: the demo still works on this page */ } };
function open() {
  try { const x = JSON.parse(localStorage.getItem(KEY)); if (x?.day === now().date) { s = memoryStore(x.data); return; } } catch { /* start fresh */ }
  s = sample(); save();
}
open();
const me = () => s.get('users', { username: page === 'admin' ? 'owner' : 'sam' }) || s.all('users')[0];
const files = new Map();
const here = p => new URL(p, import.meta.url).href;

export const api = {
  demo: true,
  reset() { s = sample(); save(); },
  async state(week) {
    if (!page) throw Object.assign(new Error('Choose a page'), { status: 401 });
    open(); checkAlerts(s, now()); save();
    return state(s, me(), now(), week);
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
    if (name === 'password') throw new Error('There are no passwords in the demo.');
    if (name === 'testAlert') { s.insert('alerts', { key: 'test:' + Date.now(), ...now(), title: 'Test alert', body: 'Alerts from the shop will look like this.' }); save(); return { message: 'Test alert sent' }; }
    open(); // pick up changes made on the other page
    const r = run(s, me(), name, structuredClone(body), { now: now(), anyTime: true, hash: () => '', temp: () => 'sample-password', revoke() {}, hasFile: f => files.has(f) });
    save(); return r;
  },
};
// With both pages open side by side, each one follows the other.
addEventListener('storage', e => { if (e.key === KEY) { open(); document.dispatchEvent(new Event('visibilitychange')); } });
