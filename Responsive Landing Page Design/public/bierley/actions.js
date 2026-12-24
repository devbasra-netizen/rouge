// Everything staff and the owner can do. Permission checks live here, not in the browser.
import { AREAS, addDays, clock, dow, forShift, goodBarcode, isDate, isTime, jobOn, mins, mondayOf, openOn, overlaps, takenIn, toTime, total, weekDays } from './rules.js?v=e3fcd1b440';
import { alertSettings, goodEndpoint, jobsOnDay } from './alerts.js?v=e3fcd1b440';
import { weatherOf } from './feeds.js?v=e3fcd1b440';
import { DEFAULT_HOURS } from './schema.js?v=e3fcd1b440';

export class Refused extends Error {}
const no = msg => { throw new Refused(msg); };
const need = (ok, msg) => ok || no(msg);
const text = (v, max, label) => {
  const s = String(v ?? '').trim();
  need(s, `Enter ${label}.`); need(s.length <= max, `Keep ${label} under ${max} characters.`);
  return s;
};
const optional = (v, max) => String(v ?? '').trim().slice(0, max);
const span = b => {
  need(isDate(b.date), 'Choose a date.');
  need(isTime(b.start) && isTime(b.end), 'Enter a start and finish time.');
  need(mins(b.end) > mins(b.start), 'The finish time must be after the start time.');
  const brk = Number(b.break_min || 0);
  need(Number.isInteger(brk) && brk >= 0 && brk < mins(b.end) - mins(b.start), 'The break must be shorter than the shift.');
  return { date: b.date, start: b.start, end: b.end, break_min: brk };
};
export const hoursOf = s => JSON.parse(s.get('settings', { key: 'hours' })?.value || 'null') || DEFAULT_HOURS;
export const specialOf = s => JSON.parse(s.get('settings', { key: 'special' })?.value || '[]');
export const profileOf = s => ({ call_me: '', in_charge: null, notes: '', length: 'short', ...JSON.parse(s.get('settings', { key: 'ai_profile' })?.value || '{}') });
const leaveStart = s => +(s.get('settings', { key: 'leave_start' })?.value || 1);
const setting = (s, key, value) => { const r = s.get('settings', { key }); r ? s.update('settings', r.id, { value }) : s.insert('settings', { key, value }); };
// Dates and times in the activity list, written the way people read them.
const plain = t => t.replace(/\b\d{4}-\d\d-\d\d\b/g, d => isDate(d) ? new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(d + 'T12:00:00Z')).replace(',', '') : d).replace(/\b([01]\d|2[0-3]):[0-5]\d\b/g, clock);
const pence = (v, label) => {
  const n = v === '' || v == null ? 0 : Math.round(Number(v) * 100);
  need(Number.isInteger(n) && n >= 0 && n < 1e8, `Enter ${label} in pounds, such as 120.50.`);
  return n;
};
const unsign = (s, x) => x.user_id && s.all('signoffs', { user_id: x.user_id, week: mondayOf(x.date) }).forEach(r => s.remove('signoffs', r.id));
const nameOf = (s, id) => s.get('users', { id })?.name ?? 'Someone';

// How much of the rota staff can see: 'day' shows who's on for days they work, 'mine' only their own shifts, 'all' everything.
export const seeOf = s => { const v = s.get('settings', { key: 'see' })?.value; return ['mine', 'day', 'all'].includes(v) ? v : 'day'; };
// What one member of staff may see. Names are taken out here, on the server, so they never reach the phone.
function staffRota(s, me, all) {
  const see = seeOf(s), days = new Set(all.filter(x => x.user_id === me.id && !x.absent).map(x => x.date));
  const clear = x => x.user_id === me.id || (x.user_id && !x.private && (see === 'all' || (see === 'day' && days.has(x.date))));
  const offers = new Set(s.all('swaps').filter(w => w.status === 'open' || (w.status === 'taken' && w.to_user === me.id)).map(w => w.shift_id)); // up for grabs, or they've asked for it
  const shifts = all.flatMap(({ private: hidden, ...x }) => {
    if (x.user_id === me.id) return [{ ...x, private: hidden ? 1 : 0 }];
    const bare = { ...x, absent: 0, started: null, ended: null, end_note: null };
    if (clear({ ...x, private: hidden })) return [bare];
    if (hidden || (x.user_id && !offers.has(x.id))) return [];
    return [{ ...bare, user_id: null, note: x.user_id ? '' : x.note }]; // needs someone, so they see the time but no names
  });
  const on = new Set(shifts.filter(x => x.user_id).map(x => `${x.user_id}:${x.date}`)), ids = new Set(shifts.map(x => x.user_id));
  return { shifts, ids, days, sees: (id, date) => id === me.id || see === 'all' || on.has(`${id}:${date}`), name: id => id === me.id || see === 'all' ? id : null };
}

const JOB_DAYS = 35; // how far back the notice board goes
const EASY = /^(password|qwerty|letmein|welcome|bierley|superstore|postoffice|\d+$)/i;
export function password(pw, username = '') {
  need(typeof pw === 'string' && pw.length >= 10, 'Use at least 10 characters. Three random words works well.');
  need(pw.length <= 200, 'That password is too long.');
  need(!EASY.test(pw.replace(/[\s_-]/g, '')) && !(username && pw.toLowerCase().includes(username.toLowerCase())), 'That one is too easy to guess. Three random words works well.');
  return pw;
}
const brief = ({ text, ...r }) => r;
export const onShift = (s, me, now) => me.role === 'owner' || s.all('shifts', { user_id: me.id, date: now.date }).some(x => x.started && !x.ended);

export function state(s, me, now, week, ai = null) {
  const own = me.role === 'owner';
  week = mondayOf(isDate(week) ? week : now.date);
  const lo = addDays(week < now.date ? week : mondayOf(now.date), -7);
  const hi = addDays(week > now.date ? week : mondayOf(now.date), 28);
  const inRange = r => r.date >= lo && r.date < hi;
  const published = s.all('published').map(p => p.week);
  const inView = s.all('shifts').filter(x => inRange(x) && (own || published.includes(mondayOf(x.date)))), lim = own ? null : staffRota(s, me, inView);
  const shifts = own ? inView : lim.shifts;
  const visible = new Set(shifts.map(x => x.id));
  const mine = r => own || r.user_id === me.id;
  return {
    now, week, published, shifts, see: seeOf(s), hours: hoursOf(s), special: specialOf(s), leave_start: leaveStart(s),
    me: { id: me.id, name: me.name, username: me.username, role: me.role, phone: me.phone, holiday_days: me.holiday_days, po_trained: me.po_trained, must_change: me.must_change },
    staff: s.all('users').map(u => own
      ? { id: u.id, name: u.name, username: u.username, role: u.role, po_trained: u.po_trained, phone: u.phone, rate_pence: u.rate_pence, holiday_days: u.holiday_days, active: u.active, last_in: u.last_in, must_change: u.must_change }
      : { id: u.id, name: u.name, role: u.role, active: u.active }).filter(u => own || u.id === me.id || lim.ids.has(u.id)),
    signoffs: s.all('signoffs').filter(r => mine(r) && r.week >= lo && r.week < hi).map(r => own ? r : { ...r, rate_pence: undefined }),
    records: s.all('records').filter(mine),
    takings: own ? s.all('takings').filter(r => r.date >= addDays(now.date, -400)).sort((a, b) => b.date.localeCompare(a.date)) : [],
    timeoff: s.all('timeoff').filter(r => mine(r) && r.to_date >= addDays(now.date, -800)),
    swaps: s.all('swaps').filter(w => ['open', 'taken'].includes(w.status) && visible.has(w.shift_id)).map(w => own ? w : { ...w, from_user: w.from_user && lim.name(w.from_user), to_user: w.to_user && lim.name(w.to_user) }),
    notices: s.all('notices').reverse().slice(0, 20),
    jobs: s.all('jobs').filter(j => (j.until || (j.repeat === 'once' ? j.date : now.date)) >= addDays(now.date, -JOB_DAYS) && (own || !j.user_id || j.user_id === me.id)),
    ticks: s.all('ticks').filter(x => x.date >= addDays(now.date, -JOB_DAYS) && (own || x.user_id === me.id || lim.days.has(x.date))).map(x => own || lim.sees(x.user_id, x.date) ? x : { ...x, user_id: null }),
    invoices: own ? s.all('invoices').filter(r => r.date >= addDays(now.date, -400) || !r.paid).map(brief).sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id) : [],
    alerts: own ? alertSettings(s) : null,
    alertLog: own ? s.all('alerts').slice(-30).reverse().map(({ key, ...a }) => a) : [],
    push: own ? { key: JSON.parse(s.get('settings', { key: 'push_keys' })?.value || '{}').publicKey, devices: s.all('devices', { user_id: me.id }).map(d => ({ id: d.id, label: d.label, date: d.date, tail: d.endpoint.slice(-24) })) } : null,
    ai: own ? ai : null,
    // Staff see what to check and what they've logged today. What things cost is for the owner.
    dates: s.all('dates', { status: 'open' }).filter(x => own || x.date <= addDays(now.date, 2)).sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name)).map(x => own ? x : { ...x, user_id: null }),
    waste: s.all('waste').filter(x => own ? x.date >= addDays(now.date, -60) : x.user_id === me.id && x.date === now.date).reverse().map(x => own ? x : { ...x, cost_pence: undefined }),
    products: own ? s.all('products').sort((a, b) => a.name.localeCompare(b.name)) : [],
    recalls: own ? s.all('recalls').sort((a, b) => b.created.localeCompare(a.created) || b.id - a.id).map(r => ({ ...r, products: JSON.parse(r.products) })) : [],
    weather: own ? weatherOf(s) : null,
    calendar: s.get('calendars', { user_id: me.id })?.date ?? null,
    audit: own ? s.all('audit').slice(-60).reverse() : [],
  };
}

const FRESH = { absent: 0, started: null, ended: null, end_note: null };

function checkPerson(s, userId, sh, ignoreId) {
  const u = s.get('users', { id: userId });
  need(u?.active, 'That person is not on the staff list.');
  need(sh.area !== 'po' || u.po_trained, `${u.name} is not marked as Post Office trained.`);
  const clash = s.all('shifts', { user_id: userId, date: sh.date }).find(x => x.id !== ignoreId && overlaps(x, sh));
  need(!clash, clash && `${u.name} is already working ${clash.start} to ${clash.end} that day.`);
  need(!s.all('timeoff', { user_id: userId, status: 'approved' }).some(t => t.from_date <= sh.date && t.to_date >= sh.date), `${u.name} has approved time off that day.`);
}
const dropSwaps = (s, shift_id) => s.all('swaps', { shift_id }).forEach(w => ['open', 'taken'].includes(w.status) && s.update('swaps', w.id, { status: 'cancelled' }));
const staffShift = (s, id, now) => {
  const x = s.get('shifts', { id });
  need(x && s.get('published', { week: mondayOf(x.date) }), 'That shift is no longer on the rota.');
  need(x.date + x.start > now.date + now.time, 'That shift has already started.');
  return x;
};

function leaveRequest(s, u, b) {
  need(isDate(b.from_date) && isDate(b.to_date), 'Choose the first and last day.');
  need(b.to_date >= b.from_date, 'The last day must be on or after the first day.');
  need(b.to_date <= addDays(b.from_date, 60), 'Add up to 60 days at a time.');
  need(['Holiday', 'Unpaid', 'Sick', 'Other'].includes(b.kind), 'Choose the type of time off.');
  need(!s.all('timeoff', { user_id: u.id }).some(t => ['pending', 'approved'].includes(t.status) && t.from_date <= b.to_date && t.to_date >= b.from_date), 'There is already a request covering some of those days.');
  const span = Math.round((Date.parse(b.to_date) - Date.parse(b.from_date)) / 864e5) + 1, days = Number(b.days);
  need(b.kind !== 'Holiday' || (days > 0 && days <= span && Number.isInteger(days * 2)), 'Enter how many working days this uses, in whole or half days.');
  s.insert('timeoff', { user_id: u.id, from_date: b.from_date, to_date: b.to_date, kind: b.kind, reason: optional(b.reason, 200), days: b.kind === 'Holiday' ? days : 0, status: 'pending' });
}

const STAFF = {
  requestTimeOff(s, me, b, { now }) {
    need(b.kind !== 'Sick', 'Tell the owner if you are off sick.');
    need(isDate(b.from_date) && b.from_date >= now.date, 'Time off has to start today or later.');
    leaveRequest(s, me, b);
    return 'Request sent';
  },
  cancelTimeOff(s, me, b, { now }) {
    const t = s.get('timeoff', { id: b.id });
    need(t && t.user_id === me.id && ['pending', 'approved'].includes(t.status), 'That request can no longer be cancelled.');
    need(t.status === 'pending' || t.from_date > now.date, 'That time off has already started.');
    s.update('timeoff', t.id, { status: 'cancelled' });
    return 'Request cancelled';
  },
  offerShift(s, me, b, { now }) {
    const x = staffShift(s, b.shift_id, now);
    need(x.user_id === me.id, 'You can only offer your own shifts.');
    need(!x.private, 'This shift is just between you and the owner. Speak to them if you can’t do it.');
    need(!s.all('swaps', { shift_id: x.id }).some(w => ['open', 'taken'].includes(w.status)), 'You have already offered this shift.');
    s.insert('swaps', { shift_id: x.id, from_user: me.id, to_user: null, status: 'open' });
    return 'Shift offered. It stays yours until the swap is approved';
  },
  cancelOffer(s, me, b) {
    const w = s.get('swaps', { id: b.id });
    need(w && ['open', 'taken'].includes(w.status), 'That offer has already been dealt with.');
    if (w.from_user === me.id) s.update('swaps', w.id, { status: 'cancelled' });
    else if (w.to_user === me.id) s.update('swaps', w.id, w.from_user ? { status: 'open', to_user: null } : { status: 'cancelled' });
    else no('That is not your offer.');
    return 'Withdrawn';
  },
  takeShift(s, me, b, { now }) {
    const w = s.get('swaps', { id: b.id });
    need(w?.status === 'open', 'Someone else has already asked for that shift.');
    need(w.from_user !== me.id, 'That is already your shift.');
    checkPerson(s, me.id, staffShift(s, w.shift_id, now));
    s.update('swaps', w.id, { to_user: me.id, status: 'taken' });
    return 'Sent to the owner to approve';
  },
  askOpen(s, me, b, { now }) {
    const x = staffShift(s, b.shift_id, now);
    need(!x.user_id && !x.private, 'That shift has been filled.');
    need(!s.all('swaps', { shift_id: x.id, status: 'taken' }).length, 'Someone else has already asked for that shift.');
    checkPerson(s, me.id, x);
    s.insert('swaps', { shift_id: x.id, from_user: null, to_user: me.id, status: 'taken' });
    return 'Sent to the owner to approve';
  },
  // Starting and finishing a shift opens and closes the job list. Paid hours still come from the rota.
  startShift(s, me, b, { now, anyTime }) {
    const x = s.get('shifts', { id: b.id });
    need(x && x.user_id === me.id && x.date === now.date && !x.absent && s.get('published', { week: mondayOf(x.date) }), 'That isn’t your shift today.');
    need(!x.started || x.ended, 'You have already started this shift.');
    need(!s.all('shifts', { user_id: me.id, date: now.date }).some(o => o.started && !o.ended), 'Finish your other shift first.');
    need(anyTime || mins(now.time) >= mins(x.start) - 30, 'You can start up to 30 minutes early.');
    need(anyTime || now.time < x.end, 'This shift has finished.');
    s.update('shifts', x.id, { started: x.started || now.time, ended: null, end_note: null });
    return x.started ? 'Back on shift' : 'Shift started';
  },
  endShift(s, me, b, { now }) {
    const x = s.get('shifts', { id: b.id });
    need(x && x.user_id === me.id && x.date === now.date && x.started && !x.ended, 'That shift isn’t open.');
    const left = jobsOnDay(s, x.date).filter(j => forShift(j, x) && !s.get('ticks', { job_id: j.id, date: x.date }));
    const note = optional(b.end_note, 200);
    need(!left.length || note, 'Say why the jobs aren’t done.');
    s.update('shifts', x.id, { ended: now.time, end_note: note });
    return 'Shift finished';
  },
  tickJob(s, me, b, { now }) {
    const j = s.get('jobs', { id: b.id });
    need(j && jobOn(j, now.date), 'You can only tick a job off on the day it is for.');
    need(!j.user_id || j.user_id === me.id || me.role === 'owner', 'This job is for someone else.');
    need(me.role === 'owner' || s.all('shifts', { user_id: me.id, date: now.date }).some(x => x.started && !x.ended), 'Start your shift first.');
    const t = s.get('ticks', { job_id: j.id, date: now.date });
    if (t) { need(t.user_id === me.id || me.role === 'owner', 'Someone else ticked this one.'); s.remove('ticks', t.id); return 'Unticked'; }
    s.insert('ticks', { job_id: j.id, date: now.date, time: now.time, user_id: me.id, late: j.due && now.time > j.due ? 1 : 0 });
    return 'Done';
  },
  // Scanning. The name is only typed the first time a barcode is seen; after that the shop's own list is used.
  logWaste(s, me, b, { now }) {
    const p = scanned(s, me, b, now), qty = count(b.qty);
    need(REASONS.includes(b.reason), 'Choose why it’s being thrown away.');
    s.insert('waste', { date: now.date, time: now.time, barcode: p.barcode, name: p.name, qty, reason: b.reason, cost_pence: p.cost_pence, user_id: me.id });
    // Take the same number off the dates list, oldest first.
    let left = qty;
    for (const x of s.all('dates', { status: 'open' }).filter(x => same(x, p) && x.date <= now.date).sort((x, y) => x.date.localeCompare(y.date))) {
      if (!left) break; const n = Math.min(left, x.qty); left -= n;
      s.update('dates', x.id, n === x.qty ? { status: 'binned' } : { qty: x.qty - n });
    }
    return `Logged ${qty} × ${p.name}`;
  },
  undoWaste(s, me, b, { now }) {
    const w = s.get('waste', { id: b.id });
    need(w && (me.role === 'owner' || (w.user_id === me.id && w.date === now.date)), 'You can only undo your own from today.');
    s.remove('waste', w.id);
    return 'Removed';
  },
  addDate(s, me, b, { now }) {
    const p = scanned(s, me, b, now), qty = count(b.qty);
    need(isDate(b.date), 'Enter the date on the packet.');
    need(b.date >= now.date, 'That date has gone. Log it as thrown away instead.');
    need(b.date <= addDays(now.date, 400), 'Check the date. That’s over a year away.');
    need(['use_by', 'best_before'].includes(b.kind), 'Choose use by or best before.');
    // Counting the same thing again replaces the old count.
    const old = s.all('dates', { status: 'open', date: b.date }).find(x => same(x, p) && x.kind === b.kind);
    old ? s.update('dates', old.id, { qty, user_id: me.id }) : s.insert('dates', { barcode: p.barcode, name: p.name, qty, date: b.date, kind: b.kind, user_id: me.id, status: 'open' });
    return `Saved ${qty} × ${p.name}`;
  },
  // Something on the dates list has been dealt with: some thrown away, or none if it all sold.
  closeDate(s, me, b, { now }) {
    const x = s.get('dates', { id: b.id });
    need(onShift(s, me, now), 'Start your shift first.');
    need(x?.status === 'open', 'Someone has already dealt with that one.');
    const n = Number(b.qty || 0); need(Number.isInteger(n) && n >= 0 && n <= x.qty, `Enter a number up to ${x.qty}.`);
    s.update('dates', x.id, { status: n ? 'binned' : 'sold' });
    if (n) s.insert('waste', { date: now.date, time: now.time, barcode: x.barcode, name: x.name, qty: n, reason: 'Out of date', cost_pence: s.all('products').find(p => same(p, x))?.cost_pence ?? null, user_id: me.id });
    return n ? `Logged ${n} × ${x.name}` : 'Taken off the list';
  },
  // A private address that a phone calendar can follow. Only a fingerprint of it is kept, so it can't be read back.
  calendarLink(s, me, b, { now, secret }) {
    const { token, print } = secret(), old = s.get('calendars', { user_id: me.id });
    old ? s.update('calendars', old.id, { token: print, date: now.date }) : s.insert('calendars', { user_id: me.id, token: print, date: now.date });
    return ['Your calendar link is ready', { token }];
  },
  calendarOff(s, me) { s.all('calendars', { user_id: me.id }).forEach(c => s.remove('calendars', c.id)); return 'Calendar link turned off'; },
  updateMe(s, me, b) { s.update('users', me.id, { phone: optional(b.phone, 30) }); return 'Phone number saved'; },
};

const REASONS = ['Out of date', 'Damaged', 'Other'];
const count = v => { const n = Number(v); need(Number.isInteger(n) && n >= 1 && n <= 999, 'Enter how many, from 1 to 999.'); return n; };
const same = (a, b) => b.barcode ? a.barcode === b.barcode : !a.barcode && a.name.toLowerCase() === b.name.toLowerCase();
function scanned(s, me, b, now) {
  need(onShift(s, me, now), 'Start your shift first.');
  const barcode = b.barcode ? goodBarcode(b.barcode) ?? no('That barcode number isn’t right. Check it and try again.') : null;
  const known = barcode ? s.get('products', { barcode }) : s.all('products').find(p => same(p, { name: String(b.name ?? '') }));
  if (known) return known;
  const p = { barcode, name: text(b.name, 80, 'what it is'), cost_pence: null };
  s.insert('products', p); return p;
}

const OWNER = {
  saveProduct(s, me, b) {
    const p = s.get('products', { id: b.id }) || no('That product has been removed.'), name = text(b.name, 80, 'a name');
    const cost_pence = b.cost === '' || b.cost == null ? null : pence(b.cost, 'the cost');
    s.update('products', p.id, { name, cost_pence });
    for (const t of ['dates', 'waste']) for (const x of s.all(t).filter(x => same(x, p))) s.update(t, x.id, { name, ...(t === 'waste' && x.cost_pence == null ? { cost_pence } : {}) });
    return ['Product saved', `Changed ${name}${cost_pence == null ? '' : `, costs £${(cost_pence / 100).toFixed(2)}`}`];
  },
  // The owner says whether the shop sells something that has been recalled. If it might, it becomes a job for today.
  answerRecall(s, me, b, ctx) {
    const r = s.get('recalls', { id: b.id }) || no('That recall has gone.');
    if (!b.ok) { s.update('recalls', r.id, { status: 'clear', job_id: null }); return ['Marked as not sold here', `Food recall, not sold here: ${r.title}`]; }
    const { now } = ctx, hours = hoursOf(s), special = specialOf(s), names = JSON.parse(r.products).map(p => p.name + (p.size ? ` (${p.size})` : ''));
    let date = now.date, open = openOn(hours, special, 'shop', date), by = Math.ceil((mins(now.time) + 60) / 15) * 15;
    if (open && by < mins(open[0]) + 60) by = mins(open[0]) + 60;
    for (let n = 0; n < 14 && (!open || by > mins(open[1])); n++) { date = addDays(date, 1); open = openOn(hours, special, 'shop', date); by = open ? mins(open[0]) + 60 : 0; }
    const lots = JSON.parse(r.products).map(p => p.lots).filter(Boolean).join('; ');
    OWNER.saveJob(s, me, { title: `Food recall: check for ${names[0] || r.title}`.slice(0, 100), details: `${names.length > 1 ? `Also: ${names.slice(1).join(', ')}. ` : ''}${lots ? `Affected: ${lots}. ` : ''}Take any off sale, keep it apart and tell the owner.`.slice(0, 500), date, due: toTime(by), who: 'shop', repeat: 'once', alert: true }, ctx);
    s.update('recalls', r.id, { status: 'job', job_id: s.all('jobs').at(-1).id });
    return [`Added to the jobs, to do by ${clock(toTime(by))}${date === now.date ? '' : ` on ${date.split('-').reverse().slice(0, 2).join('/')}`}`, `Food recall, checking the shelves: ${r.title}`];
  },
  saveShift(s, me, b) {
    need(AREAS[b.area], 'Choose the shop or the Post Office.');
    const sh = { ...span(b), area: b.area, user_id: b.user_id ? Number(b.user_id) : null, note: optional(b.note, 120) };
    const old = b.id && s.get('shifts', { id: b.id });
    need(!b.id || old, 'That shift has been deleted.');
    // A private shift is only ever shown to the owner and the person doing it.
    sh.private = b.private === undefined ? old?.private ?? 0 : b.private ? 1 : 0;
    need(!b.private || sh.user_id, 'Choose who it’s for, or put it on the rota.');
    if (sh.user_id) checkPerson(s, sh.user_id, sh, b.id);
    unsign(s, sh); if (old) unsign(s, old);
    if (old) { s.update('shifts', old.id, { ...sh, ...(old.user_id === sh.user_id && old.date === sh.date ? {} : FRESH) }); if (['user_id', 'date', 'start', 'end', 'area'].some(k => old[k] !== sh[k]) || (sh.private && !old.private)) dropSwaps(s, old.id); }
    else s.insert('shifts', { ...sh, absent: 0 });
    return ['Shift saved', `${old ? 'Changed' : 'Added'} ${sh.user_id ? nameOf(s, sh.user_id) : 'an open shift'}: ${AREAS[sh.area]}, ${sh.date} ${sh.start} to ${sh.end}${sh.private ? ' (private)' : ''}`];
  },
  // The same shift for one person on several days. If one day can't be done, none are added.
  addShifts(s, me, b) {
    const dates = [...new Set(Array.isArray(b.dates) ? b.dates : [])].sort(), { id, dates: _, ...rest } = b;
    need(dates.length, 'Choose at least one day.'); need(dates.length <= 14, 'Add up to 14 days at a time.');
    for (const date of dates) { const sh = span({ ...rest, date }); if (b.user_id) checkPerson(s, Number(b.user_id), { ...sh, area: b.area }); }
    const logs = dates.map(date => OWNER.saveShift(s, me, { ...rest, date })[1]);
    return [dates.length === 1 ? 'Shift added' : `${dates.length} shifts added`, logs.length === 1 ? logs[0] : `${logs[0]}, and ${dates.length - 1} more day${dates.length > 2 ? 's' : ''}`];
  },
  savePrivacy(s, me, b) {
    need(['mine', 'day', 'all'].includes(b.see), 'Choose what staff can see.');
    setting(s, 'see', b.see);
    return ['Saved', `Staff can now see ${{ mine: 'only their own shifts', day: 'who’s on for days they work', all: 'the whole rota' }[b.see]}`];
  },
  deleteShift(s, me, b) {
    const x = s.get('shifts', { id: b.id }) || no('That shift has already been deleted.');
    dropSwaps(s, x.id); unsign(s, x); s.remove('shifts', x.id);
    return ['Shift deleted', `Deleted ${x.user_id ? nameOf(s, x.user_id) : 'open'} shift on ${x.date} ${x.start} to ${x.end}`];
  },
  copyWeek(s, me, b) {
    need(isDate(b.week) && dow(b.week) === 0, 'Choose a week.');
    const days = weekDays(b.week), all = s.all('shifts');
    need(!all.some(x => days.includes(x.date)), 'This week already has shifts. Delete them first if you want to copy over it.');
    const from = all.filter(x => days.includes(addDays(x.date, 7)));
    need(from.length, 'The week before has no shifts to copy.');
    let open = 0;
    for (const x of from) {
      const sh = { ...x, date: addDays(x.date, 7), note: '', ...FRESH };
      if (sh.user_id) try { checkPerson(s, sh.user_id, sh); } catch (e) { if (!(e instanceof Refused)) throw e; sh.user_id = null; open++; }
      delete sh.id; s.insert('shifts', sh);
    }
    return [`${from.length} shifts copied` + (open ? `. ${open} left open because that person is off` : ''), `Copied the previous week into week of ${b.week}`];
  },
  publishWeek(s, me, b) {
    need(isDate(b.week) && dow(b.week) === 0, 'Choose a week.');
    const p = s.get('published', { week: b.week });
    if (b.on && !p) s.insert('published', { week: b.week });
    if (!b.on && p) s.remove('published', p.id);
    return [b.on ? 'Published. Staff can see this week' : 'Hidden from staff', `${b.on ? 'Published' : 'Hid'} week of ${b.week}`];
  },
  decideTimeOff(s, me, b, { now }) {
    const t = s.get('timeoff', { id: b.id });
    need(t?.status === 'pending', 'That request has already been dealt with.');
    if (b.ok && t.kind === 'Holiday' && b.days != null) {
      const d = Number(b.days); need(d >= 0 && d <= 61 && Number.isInteger(d * 2), 'Enter the days in whole or half days.');
      s.update('timeoff', t.id, { days: d });
    }
    s.update('timeoff', t.id, { status: b.ok ? 'approved' : 'declined' });
    let freed = 0;
    if (b.ok) for (const x of s.all('shifts', { user_id: t.user_id })) if (x.date >= t.from_date && x.date <= t.to_date) {
      dropSwaps(s, x.id);
      // A day that has gone can't be covered now, so it is marked as not worked instead.
      const begun = x.date === now.date && x.start <= now.time;
      if (begun && x.started) continue; // they came in, so the owner corrects the finish time
      if (x.date < now.date || begun) { unsign(s, x); s.update('shifts', x.id, { absent: 1 }); } else { s.update('shifts', x.id, { user_id: null, ...FRESH }); freed++; }
    }
    return [(b.ok ? 'Time off approved' : 'Time off declined') + (freed ? `. ${freed} shift${freed > 1 ? 's' : ''} now need cover` : ''), `${b.ok ? 'Approved' : 'Declined'} time off for ${nameOf(s, t.user_id)}, ${t.from_date} to ${t.to_date}`];
  },
  decideSwap(s, me, b) {
    const w = s.get('swaps', { id: b.id });
    need(w?.status === 'taken', 'That swap has already been dealt with.');
    const x = s.get('shifts', { id: w.shift_id });
    if (b.ok) {
      need(x && x.user_id === w.from_user, 'That shift has changed since the request.');
      checkPerson(s, w.to_user, x);
      s.update('shifts', x.id, { user_id: w.to_user });
      s.update('swaps', w.id, { status: 'approved' });
    } else s.update('swaps', w.id, { status: 'declined' });
    return [b.ok ? 'Approved. The rota is updated' : 'Declined', `${b.ok ? 'Approved' : 'Declined'} ${nameOf(s, w.to_user)} taking the shift on ${x?.date}`];
  },
  markAbsent(s, me, b, { now }) {
    const x = s.get('shifts', { id: b.id });
    need(x?.user_id, 'That shift is no longer on the rota.');
    need(x.date <= now.date, 'You can only do this once the day of the shift arrives.');
    unsign(s, x); s.update('shifts', x.id, { absent: b.on ? 1 : 0 });
    return [b.on ? 'Marked as not worked' : 'Marked as worked', `Marked ${nameOf(s, x.user_id)} as ${b.on ? 'not having worked' : 'having worked'} ${x.date} ${x.start}`];
  },
  approveHours(s, me, b, { now }) {
    need(isDate(b.week) && dow(b.week) === 0, 'Choose a week.');
    need(addDays(b.week, 6) < now.date, 'You can approve a week once it has finished.');
    const u = s.get('users', { id: b.user_id }) || no('Choose a member of staff.');
    const list = s.all('shifts', { user_id: u.id }).filter(x => mondayOf(x.date) === b.week);
    need(list.length, 'There are no hours to approve.');
    need(!s.get('signoffs', { user_id: u.id, week: b.week }), 'Those hours are already approved.');
    s.insert('signoffs', { user_id: u.id, week: b.week, mins: total(list), rate_pence: u.rate_pence });
    return ['Hours approved', `Approved hours for ${u.name}, week of ${b.week}`];
  },
  saveRecord(s, me, b) {
    need(s.get('users', { id: b.user_id }), 'Choose a member of staff.');
    need(['Training', 'Document'].includes(b.kind), 'Choose training or document.');
    for (const k of ['done_date', 'expiry_date']) need(!b[k] || isDate(b[k]), 'Check the dates.');
    const r = { user_id: b.user_id, kind: b.kind, title: text(b.title, 80, 'a name for this record'), done_date: b.done_date || null, expiry_date: b.expiry_date || null, note: optional(b.note, 200) };
    b.id ? s.update('records', b.id, r) : s.insert('records', r);
    return ['Record saved', `Saved record for ${nameOf(s, r.user_id)}: ${r.title}`];
  },
  addTimeOff(s, me, b, ctx) {
    const u = s.get('users', { id: b.user_id });
    need(u?.active, 'Choose a member of staff.');
    leaveRequest(s, u, b);
    const t = s.all('timeoff', { user_id: u.id, status: 'pending' }).pop();
    const [message] = OWNER.decideTimeOff(s, me, { id: t.id, ok: true }, ctx);
    return [message.replace('approved', 'added'), `Added time off for ${u.name}, ${b.from_date} to ${b.to_date}`];
  },
  cancelStaffTimeOff(s, me, b) {
    const t = s.get('timeoff', { id: b.id });
    need(t?.status === 'approved', 'That time off has already been cancelled.');
    s.update('timeoff', t.id, { status: 'cancelled' });
    return ['Time off cancelled', `Cancelled time off for ${nameOf(s, t.user_id)}, ${t.from_date} to ${t.to_date}`];
  },
  deleteTakings(s, me, b) { const t = s.get('takings', { id: b.id }); if (t) s.remove('takings', t.id); return ['Takings deleted', `Deleted takings for ${t?.date}`]; },
  saveInvoice(s, me, b, ctx) {
    const old = b.id && s.get('invoices', { id: b.id });
    need(!b.id || old, 'That invoice has been deleted.');
    need(isDate(b.date), 'Enter the invoice date.');
    need(!b.due_date || isDate(b.due_date), 'Check the date it is due.');
    const r = { supplier: text(b.supplier, 60, 'the supplier'), number: optional(b.number, 40), date: b.date, due_date: b.due_date || null, total: pence(b.total, 'the total'), vat: pence(b.vat, 'the VAT'), paid: b.paid ? 1 : 0, note: optional(b.note, 300) };
    need(r.total > 0, 'Enter the total.'); need(r.vat <= r.total, 'VAT cannot be more than the total.');
    const same = r.number && s.all('invoices').find(x => x.id !== b.id && x.number?.toLowerCase() === r.number.toLowerCase() && x.supplier.toLowerCase() === r.supplier.toLowerCase());
    need(!same, same && `Invoice ${r.number} from ${r.supplier} is already saved, dated ${plain(same.date)}.`);
    if (b.file) { need(ctx.hasFile(b.file), 'The photo did not upload. Add it again.'); r.file = b.file; r.text = optional(b.text, 20000); }
    old ? s.update('invoices', old.id, r) : s.insert('invoices', r);
    return ['Invoice saved', `${old ? 'Changed' : 'Added'} invoice ${r.number} from ${r.supplier}, £${(r.total / 100).toFixed(2)}`];
  },
  payInvoice(s, me, b) {
    const r = s.get('invoices', { id: b.id }) || no('That invoice has been deleted.');
    s.update('invoices', r.id, { paid: b.on ? 1 : 0 });
    return [b.on ? 'Marked as paid' : 'Marked as not paid', `Marked invoice ${r.number} from ${r.supplier} as ${b.on ? 'paid' : 'not paid'}`];
  },
  deleteInvoice(s, me, b) { const r = s.get('invoices', { id: b.id }); if (r) s.remove('invoices', r.id); return ['Invoice deleted', `Deleted invoice ${r?.number ?? ''} from ${r?.supplier ?? ''}`]; },
  // Looks through suppliers, numbers, notes and the words read off each photo.
  findInvoices(s, me, b) {
    const words = optional(b.q, 80).toLowerCase().split(/\s+/).filter(Boolean);
    need(words.length, 'Enter something to look for.');
    const has = t => words.every(w => t.toLowerCase().includes(w));
    const found = s.all('invoices').filter(r => has([r.supplier, r.number, r.note, r.date, (r.total / 100).toFixed(2), r.text].join(' ')))
      .sort((x, y) => y.date.localeCompare(x.date)).slice(0, 100);
    return ['', null, found.map(r => ({ ...brief(r), lines: (r.text || '').split('\n').filter(l => l.trim() && has(l)).slice(0, 3) }))];
  },
  deleteRecord(s, me, b) { s.remove('records', b.id); return ['Record deleted', 'Deleted a staff record']; },
  saveTakings(s, me, b, { now }) {
    need(isDate(b.date) && b.date <= now.date, 'Choose today or an earlier date.');
    const r = { date: b.date, note: optional(b.note, 200) };
    for (const [k, l] of [['sales', 'shop sales'], ['lottery', 'lottery sales'], ['scratch', 'scratchcard sales'], ['paypoint', 'PayPoint'], ['card', 'card payments'], ['prizes', 'prizes paid out'], ['paid_out', 'other cash paid out'], ['float_cash', 'the float'], ['counted', 'cash counted']]) r[k] = pence(b[k], l);
    need(r.card <= takenIn(r), 'Card payments cannot be more than everything taken.');
    const old = s.get('takings', { date: r.date });
    old ? s.update('takings', old.id, r) : s.insert('takings', r);
    return ['Till check saved', `${old ? 'Changed' : 'Added'} till check for ${r.date}`];
  },
  saveStaff(s, me, b, ctx) {
    const name = text(b.name, 60, 'a name');
    const username = text(b.username, 30, 'a username').toLowerCase();
    need(/^[a-z0-9._-]{3,30}$/.test(username), 'Usernames need 3 or more letters or numbers, with no spaces.');
    const rate = b.rate === '' || b.rate == null ? null : Math.round(Number(b.rate) * 100);
    need(rate === null || (rate >= 0 && rate < 100000), 'Enter the hourly rate in pounds, such as 13.00.');
    const hol = b.holiday_days === '' || b.holiday_days == null ? null : Number(b.holiday_days);
    need(hol === null || (hol >= 0 && hol <= 60), 'Enter the holiday allowance in days.');
    const u = { name, username, rate_pence: rate, holiday_days: hol, phone: optional(b.phone, 30), po_trained: b.po_trained ? 1 : 0, role: b.role === 'owner' ? 'owner' : 'staff', active: b.active === false ? 0 : 1 };
    const same = s.get('users', { username });
    need(!same || same.id === b.id, 'That username is taken.');
    if (!b.id) {
      const temp = b.password ? password(b.password, username) : ctx.temp();
      s.insert('users', { ...u, active: 1, pw: ctx.hash(temp), must_change: b.must_change === false ? 0 : 1 });
      return ['Login created', `Added ${name}`, { name, username, temp, must_change: b.must_change !== false }];
    }
    const old = s.get('users', { id: b.id }) || no('That person is not on the staff list.');
    need(old.id !== me.id || (u.active && u.role === 'owner'), 'You cannot remove your own owner access.');
    s.update('users', old.id, u);
    if (!u.active || u.role !== 'owner') s.all('devices', { user_id: old.id }).forEach(d => s.remove('devices', d.id));
    if (!u.active) {
      ctx.revoke(old.id); s.all('calendars', { user_id: old.id }).forEach(c => s.remove('calendars', c.id));
      s.all('jobs', { user_id: old.id }).filter(j => !j.until && (j.repeat !== 'once' || j.date >= ctx.now.date)).forEach(j => s.update('jobs', j.id, { user_id: null }));
      s.all('shifts', { user_id: old.id }).filter(x => x.date > ctx.now.date).forEach(x => { dropSwaps(s, x.id); s.update('shifts', x.id, { user_id: null }); });
      s.all('swaps', { to_user: old.id, status: 'taken' }).forEach(w => s.update('swaps', w.id, w.from_user ? { status: 'open', to_user: null } : { status: 'cancelled' }));
      s.all('timeoff', { user_id: old.id, status: 'pending' }).forEach(t => s.update('timeoff', t.id, { status: 'cancelled' }));
    }
    return ['Details saved', `Updated ${name}${u.active ? '' : ' (login turned off)'}`];
  },
  resetPassword(s, me, b, ctx) {
    const u = s.get('users', { id: b.id }) || no('That person is not on the staff list.');
    need(u.id !== me.id, 'Change your own password from Account.');
    const temp = b.password ? password(b.password, u.username) : ctx.temp();
    s.update('users', u.id, { pw: ctx.hash(temp), must_change: b.must_change === false ? 0 : 1 }); ctx.revoke(u.id);
    return ['Password set', `Set a new password for ${u.name}`, { name: u.name, username: u.username, temp, must_change: b.must_change !== false }];
  },
  saveNotice(s, me, b, { now }) {
    const n = { title: text(b.title, 80, 'a title'), body: text(b.body, 1000, 'a message') };
    b.id ? s.update('notices', b.id, n) : s.insert('notices', { ...n, date: now.date });
    return ['Notice posted', `Posted notice: ${n.title}`];
  },
  deleteNotice(s, me, b) { s.remove('notices', b.id); return ['Notice deleted', 'Deleted a notice']; },
  saveJob(s, me, b, { now }) {
    const person = /^\d+$/.test(b.who ?? '') ? s.get('users', { id: Number(b.who) }) : null;
    need(person?.active || AREAS[b.who], 'Choose who does it.');
    need(isDate(b.date), 'Choose the day.');
    need(isTime(b.due), 'Enter the time it must be done by.');
    need(['once', 'daily', 'weekly'].includes(b.repeat), 'Choose how often.');
    const old = b.id ? s.get('jobs', { id: b.id }) : null;
    need(!b.id || old, 'That job has been deleted.');
    const repeats = b.repeat !== 'once', step = b.repeat === 'weekly' ? 7 : 1;
    let date = b.date;
    need(repeats || date >= now.date, 'Choose today or a later day.');
    while (date < now.date) date = addDays(date, step);
    // A new job can't start already overdue.
    if (!old && date === now.date && b.due <= now.time) { need(repeats, 'That time has already passed today.'); date = addDays(date, step); }
    const j = {
      title: text(b.title, 100, 'the job'), details: optional(b.details, 500), date, due: b.due, repeat: b.repeat, until: null, alert: b.alert === false ? 0 : 1, skip: old?.skip ?? null,
      user_id: person?.id ?? null, area: person ? s.get('shifts', { user_id: person.id, date })?.area ?? 'shop' : b.who,
    };
    if (old && old.repeat !== 'once' && (old.date || '') < date) {
      // Changing a repeating job starts a new version, so what was done before stays as it was.
      s.update('jobs', old.id, { until: addDays(date, -1) });
      const id = s.insert('jobs', j);
      s.all('ticks', { job_id: old.id }).filter(x => x.date >= date).forEach(x => s.update('ticks', x.id, { job_id: id }));
    } else if (old) s.update('jobs', old.id, j);
    else s.insert('jobs', j);
    return ['Job saved', `${old ? 'Changed' : 'Added'} job: ${j.title}, by ${j.due}, for ${person ? person.name : `anyone (${AREAS[j.area]})`}, ${b.repeat} from ${date}`];
  },
  // Give a job to someone else for a while. It goes back to normal afterwards.
  handOverJob(s, me, b, { now }) {
    const j = s.get('jobs', { id: b.id }) || no('That job has been deleted.');
    const person = /^\d+$/.test(b.who ?? '') ? s.get('users', { id: Number(b.who) }) : null;
    need(person?.active || AREAS[b.who], 'Choose who does it.');
    need(isDate(b.from) && isDate(b.to) && b.to >= b.from && b.to <= addDays(b.from, 60) && b.to >= now.date, 'Check the dates.');
    let first = b.from < now.date ? now.date : b.from; const from = first;
    while (first <= b.to && !jobOn(j, first)) first = addDays(first, 1);
    need(first <= b.to, 'That job isn’t due between those dates.');
    const { id, ...copy } = j, who = { user_id: person?.id ?? null, area: person ? j.area : b.who };
    if (j.repeat === 'once') s.update('jobs', id, who);
    else {
      s.insert('jobs', { ...copy, ...who, date: first, until: j.until && j.until < b.to ? j.until : b.to, skip: null });
      s.update('jobs', id, { skip: JSON.stringify([...JSON.parse(j.skip || '[]'), [from, b.to]]) });
    }
    return ['Job handed over', `Gave ${j.title} to ${person ? person.name : `anyone (${AREAS[b.who]})`}, ${from} to ${b.to}`];
  },
  // Put someone on an open shift, found by its day, counter and start time.
  coverShift(s, me, b) {
    const x = s.all('shifts', { date: b.date, area: b.area, start: b.start }).find(x => !x.user_id) || no('That shift is no longer open.');
    checkPerson(s, b.user_id, x, x.id); dropSwaps(s, x.id);
    s.update('shifts', x.id, { user_id: b.user_id, ...FRESH });
    return ['Shift covered', `Put ${nameOf(s, b.user_id)} on ${AREAS[x.area]}, ${x.date} ${x.start} to ${x.end}`];
  },
  saveProfile(s, me, b) {
    const lead = b.in_charge ? s.get('users', { id: Number(b.in_charge) }) : null;
    setting(s, 'ai_profile', JSON.stringify({ call_me: optional(b.call_me, 30), in_charge: lead?.active ? lead.id : null, notes: optional(b.notes, 3000), length: b.length === 'detail' ? 'detail' : 'short' }));
    return ['Saved', null];
  },
  remember(s, me, b) {
    const p = profileOf(s), fact = text(b.text, 200, 'something to remember').replace(/\s+/g, ' ');
    need(p.notes.length + fact.length < 3000, 'There is no room left. Clear out some old notes first.');
    setting(s, 'ai_profile', JSON.stringify({ ...p, notes: [p.notes, fact].filter(Boolean).join('\n') }));
    return ['Remembered', null];
  },
  // Carry out the parts of a plan that the owner has ticked. Each one is checked again as it is done.
  applyPlan(s, me, b, ctx) {
    const p = s.get('ai_plans', { id: b.id });
    need(p?.user_id === me.id && p.status === 'open', 'That plan has already been dealt with.');
    const items = JSON.parse(p.items), keep = new Set(Array.isArray(b.keep) ? b.keep.map(Number) : []), failed = [];
    need(items.some((x, i) => keep.has(i)), 'Tick at least one change.');
    let done = 0;
    items.forEach((x, i) => {
      if (!keep.has(i)) return;
      try { need(PLAN_ACTIONS.includes(x.action), 'That can’t be done from here.'); run(s, me, x.action, structuredClone(x.body), ctx); done++; }
      catch (e) { if (!(e instanceof Refused)) throw e; failed.push(`${x.text}. ${e.message}`); }
    });
    const result = `${done} change${done === 1 ? '' : 's'} made.${failed.length ? ` Not done: ${failed.join(' ')}` : ''}`;
    s.update('ai_plans', p.id, { status: 'done', result, items: JSON.stringify(items.map((x, i) => ({ ...x, kept: keep.has(i) }))) });
    return [result, `Approved ${done} change${done === 1 ? '' : 's'} from the assistant`];
  },
  dismissPlan(s, me, b) {
    const p = s.get('ai_plans', { id: b.id });
    need(p?.user_id === me.id && p.status === 'open', 'That plan has already been dealt with.');
    s.update('ai_plans', p.id, { status: 'dismissed' });
    return ['Nothing was changed', null];
  },
  clearChat(s, me) {
    s.all('ai_chat', { user_id: me.id }).forEach(r => s.remove('ai_chat', r.id)); s.all('ai_plans', { user_id: me.id }).forEach(r => s.remove('ai_plans', r.id));
    return ['Chat cleared', null];
  },
  deleteJob(s, me, b, { now }) {
    const j = s.get('jobs', { id: b.id }) || no('That job has already been deleted.');
    const from = isDate(b.date) && b.date > now.date ? b.date : now.date;
    if (j.repeat !== 'once' && (j.date || '') < from) {
      s.update('jobs', j.id, { until: addDays(from, -1) });
      s.all('ticks', { job_id: j.id }).filter(x => x.date >= from).forEach(x => s.remove('ticks', x.id));
      return ['Job stopped', `Stopped job: ${j.title}, from ${from}`];
    }
    s.remove('jobs', j.id); s.all('ticks', { job_id: j.id }).forEach(x => s.remove('ticks', x.id));
    return ['Job deleted', `Deleted job: ${j.title}`];
  },
  saveAlerts(s, me, b) {
    const grace = Number(b.grace), late_min = Number(b.late_min);
    need([0, 15, 30, 60].includes(grace) && [5, 15, 30].includes(late_min), 'Choose how long to wait.');
    const hot = Number(b.hot ?? 22); need(hot >= 15 && hot <= 35, 'Choose how hot it has to be.');
    setting(s, 'alerts', JSON.stringify({ missed: !!b.missed, grace, late: !!b.late, late_min, left: !!b.left, weather: !!b.weather, hot, dates: !!b.dates, recalls: !!b.recalls }));
    return ['Alerts saved', 'Changed the alert settings'];
  },
  addDevice(s, me, b, { now }) {
    const k = b.keys || {};
    need(goodEndpoint(b.endpoint) && /^[\w-]{80,100}={0,2}$/.test(k.p256dh) && /^[\w-]{16,32}={0,2}$/.test(k.auth), 'This browser can’t receive alerts.');
    need(s.all('devices', { user_id: me.id }).length < 10, 'Remove an old device first.');
    s.all('devices', { endpoint: b.endpoint }).forEach(d => s.remove('devices', d.id));
    s.insert('devices', { user_id: me.id, endpoint: b.endpoint, p256dh: k.p256dh, auth: k.auth, label: optional(b.label, 40) || 'Phone', date: now.date });
    return ['Alerts are on for this device', null];
  },
  removeDevice(s, me, b) {
    s.all('devices', { user_id: me.id }).filter(d => d.id === b.id || (b.endpoint && d.endpoint === b.endpoint)).forEach(d => s.remove('devices', d.id));
    return ['Alerts are off for that device', null];
  },
  saveSpecial(s, me, b) {
    need(isDate(b.date), 'Choose a date.');
    const d = { date: b.date, label: text(b.label, 40, 'a name for the day') };
    for (const a in AREAS) {
      const h = b[a];
      if (!h) { d[a] = null; continue; }
      need(Array.isArray(h) && isTime(h[0]) && isTime(h[1]) && mins(h[1]) > mins(h[0]), 'Closing time must be after opening time.');
      d[a] = [h[0], h[1]];
    }
    setting(s, 'special', JSON.stringify([...specialOf(s).filter(x => x.date !== d.date), d].sort((x, y) => x.date.localeCompare(y.date))));
    return ['Special day saved', `Set special hours for ${d.label}, ${d.date}`];
  },
  deleteSpecial(s, me, b) {
    setting(s, 'special', JSON.stringify(specialOf(s).filter(x => x.date !== b.date)));
    return ['Back to normal hours', `Removed special hours for ${b.date}`];
  },
  saveHours(s, me, b) {
    const out = {};
    for (const a in AREAS) {
      need(Array.isArray(b.hours?.[a]) && b.hours[a].length === 7, 'Enter hours for every day.');
      out[a] = b.hours[a].map(h => {
        if (!h) return null;
        need(isTime(h[0]) && isTime(h[1]) && mins(h[1]) > mins(h[0]), 'Closing time must be after opening time.');
        return [h[0], h[1]];
      });
    }
    const m = Number(b.leave_start || 1); need(Number.isInteger(m) && m >= 1 && m <= 12, 'Choose the month the holiday year starts.');
    setting(s, 'hours', JSON.stringify(out)); setting(s, 'leave_start', String(m));
    return ['Opening hours saved', 'Changed the opening hours'];
  },
};

// The only changes an assistant plan can hold. Logins, pay rates and alerts are left out on purpose.
export const PLAN_ACTIONS = ['saveShift', 'deleteShift', 'coverShift', 'copyWeek', 'publishWeek', 'addTimeOff', 'decideTimeOff', 'decideSwap', 'saveJob', 'handOverJob', 'deleteJob', 'saveNotice', 'payInvoice', 'saveSpecial', 'remember'];
const ON_SHIFT = ['tickJob', 'startShift', 'endShift', 'logWaste', 'undoWaste', 'addDate', 'closeDate'];

export function run(s, me, action, body, ctx) {
  const b = body && typeof body === 'object' ? body : {};
  for (const k of ['id', 'shift_id', 'user_id']) if (b[k] != null && b[k] !== '') { b[k] = Number(b[k]); need(Number.isInteger(b[k]), 'That request was not valid.'); }
  // Once a shift is started, staff can only tick off jobs, scan stock or finish it.
  if (me.role !== 'owner' && !ON_SHIFT.includes(action) && s.all('shifts', { user_id: me.id, date: ctx.now.date }).some(x => x.started && !x.ended)) no('Finish your shift first.');
  if (Object.hasOwn(STAFF, action)) { const [message, extra] = [STAFF[action](s, me, b, ctx)].flat(); return { message, extra }; }
  need(Object.hasOwn(OWNER, action), 'That action does not exist.');
  need(me.role === 'owner', 'Only the owner can do that.');
  const [message, log, extra] = OWNER[action](s, me, b, ctx);
  if (log) s.insert('audit', { at: `${ctx.now.date} ${ctx.now.time}`, user_id: me.id, what: plain(log) });
  return { message, extra };
}
