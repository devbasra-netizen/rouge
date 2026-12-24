// Date, cover and working-time rules. Used by both the server and the browser.
export const AREAS = { shop: 'Shop', po: 'Post Office' };
export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const utc = d => new Date(d + 'T12:00:00Z');
export const isDate = d => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d)
  && !isNaN(utc(d)) && utc(d).toISOString().slice(0, 10) === d;
export const isTime = t => typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
export const addDays = (d, n) => { const x = utc(d); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
export const dow = d => (utc(d).getUTCDay() + 6) % 7; // Monday is 0
export const mondayOf = d => addDays(d, -dow(d));
export const weekDays = w => [0, 1, 2, 3, 4, 5, 6].map(i => addDays(w, i));
export const mins = t => +t.slice(0, 2) * 60 + +t.slice(3);
export const toTime = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
export const clock = t => { const H = +t.slice(0, 2), m = t.slice(3); return (H % 12 || 12) + (m === '00' ? '' : ':' + m) + (H < 12 ? 'am' : 'pm'); };
export const worked = x => x.absent ? 0 : mins(x.end) - mins(x.start) - (x.break_min || 0);
export const total = list => list.reduce((n, x) => n + worked(x), 0);
export const overlaps = (a, b) => a.date === b.date && mins(a.start) < mins(b.end) && mins(b.start) < mins(a.end);

// Opening hours for one counter on one date. A special day beats the normal week.
export function openOn(hours, special, area, date) {
  const s = special.find(x => x.date === date);
  return s ? s[area] : hours[area][dow(date)];
}

// Stretches of the opening hours with nobody on that counter.
export function gaps(shifts, open) {
  if (!open) return [];
  let at = mins(open[0]);
  const close = mins(open[1]), out = [];
  for (const s of shifts.filter(s => s.user_id && !s.absent).sort((a, b) => mins(a.start) - mins(b.start))) {
    if (mins(s.start) > at && at < close) out.push([at, Math.min(mins(s.start), close)]);
    at = Math.max(at, mins(s.end));
  }
  if (at < close) out.push([at, close]);
  return out;
}

// Whether a job on the notice board is for a given day. Jobs are once, daily or weekly.
const handedOver = (j, d) => j.skip && JSON.parse(j.skip).some(([a, b]) => d >= a && d <= b);
export const jobOn = (j, d) => d >= (j.date || '') && (!j.until || d <= j.until) && !handedOver(j, d)
  && (j.repeat === 'once' ? d === j.date : j.repeat === 'weekly' ? dow(d) === dow(j.date) : true);

// The jobs for a day. Repeating jobs take a day off when that counter is closed.
export const jobsFor = (jobs, d, hours, special) => jobs.filter(j => jobOn(j, d) && (j.repeat === 'once' || openOn(hours, special, j.area, d)));

// Whether a job belongs to a shift: given to that person, or for whoever is on that counter when it is due.
export const forShift = (j, s) => jobOn(j, s.date) && (j.user_id ? j.user_id === s.user_id
  : j.area === s.area && (!j.due || (mins(j.due) > mins(s.start) && mins(j.due) <= mins(s.end))));

// Things the owner should look at. They do not stop a shift being saved.
export function restWarnings(shifts, week) {
  const out = [], by = {}, end = addDays(week, 7);
  for (const s of shifts) if (s.user_id && !s.absent) (by[s.user_id] ??= []).push(s);
  for (const id in by) {
    const list = by[id].sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
    const total48 = total(list.filter(s => s.date >= week && s.date < end));
    if (total48 > 48 * 60) out.push({ user_id: +id, kind: 'long', mins: total48 });
    list.forEach((s, i) => {
      const next = list[i + 1];
      if (!next || next.date !== addDays(s.date, 1) || next.date < week || next.date >= end) return;
      const rest = 1440 - mins(s.end) + mins(next.start);
      if (rest < 11 * 60) out.push({ user_id: +id, kind: 'rest', date: next.date, mins: rest });
    });
  }
  return out;
}

// Which holiday year a date falls in. `start` is the month the year begins, 1 to 12.
export const leaveYear = (date, start = 1) => +date.slice(0, 4) - (+date.slice(5, 7) < start ? 1 : 0);
// Money is held in pence. Positive means more cash in the till than expected.
// `card` is every card payment, whatever it was for.
export const takenIn = t => t.sales + t.lottery + t.scratch + t.paypoint;
export const cashTaken = t => takenIn(t) - t.card;
export const tillDifference = t => t.counted - (t.float_cash + cashTaken(t) - t.prizes - t.paid_out);

// Checks a shop barcode (EAN-8, EAN-13 or UPC-A) using its last digit, and returns it in one standard form.
export function goodBarcode(v) {
  let c = String(v ?? '').replace(/[\s-]/g, '');
  if (!/^(\d{8}|\d{12}|\d{13}|0\d{13})$/.test(c)) return null;
  if (c.length === 14) c = c.slice(1); if (c.length === 12) c = '0' + c;
  const n = [...c].reverse().reduce((t, d, i) => t + d * (i % 2 ? 3 : 1), 0);
  return n % 10 === 0 && +c ? c : null;
}
// Food can't be sold after its use-by date. After a best before date it can, as long as it is still fine.
export const pastDate = (x, today) => x.date < today;
