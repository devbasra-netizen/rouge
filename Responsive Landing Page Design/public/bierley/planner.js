// Works out plans for the owner: holiday cover, sick cover and a daily briefing. No AI needed.
// A plan is a list of changes tried out on a copy of the data, so clashes show up before anything is real.
import { AREAS, DAYS, addDays, cashTaken, clock, dow, gaps, jobOn, mins, mondayOf, openOn, overlaps, takenIn, tillDifference, toTime, total, weekDays, worked } from './rules.js?v=e3fcd1b440';
import { PLAN_ACTIONS, Refused, hoursOf, run, specialOf } from './actions.js?v=e3fcd1b440';
import { alertSettings, jobsOnDay } from './alerts.js?v=e3fcd1b440';
import { weatherOf } from './feeds.js?v=e3fcd1b440';
import { weatherTips } from './weather.js?v=e3fcd1b440';
import { SCHEMA, memoryStore } from './schema.js?v=e3fcd1b440';

const fmt = (d, o) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...o }).format(new Date(d + 'T12:00:00Z')).replace(',', '');
export const nice = d => fmt(d, { weekday: 'short', day: 'numeric', month: 'short' });
export const span = (a, b) => a === b ? nice(a) : `${nice(a)} to ${nice(b)}`;
export const pounds = p => (p < 0 ? '-' : '') + '£' + (Math.abs(p) / 100).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const hrs = m => `${Math.floor(m / 60)}h${m % 60 ? ' ' + m % 60 + 'm' : ''}`;
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const days = (a, b) => { const out = []; for (let d = a; d <= b; d = addDays(d, 1)) out.push(d); return out; };
const times = x => `${clock(x.start)} to ${clock(x.end)}`;

const TABLE = { saveShift: 'shifts', deleteShift: 'shifts', decideTimeOff: 'timeoff', decideSwap: 'swaps', saveJob: 'jobs', handOverJob: 'jobs', deleteJob: 'jobs', payInvoice: 'invoices' };

// What a change will do, in plain words. Always written here, so the owner sees what will really happen.
function describe(s, me, action, b) {
  const name = id => id === me.id ? 'you' : s.get('users', { id })?.name ?? 'someone', Name = id => { const n = name(id); return n === 'you' ? 'You' : n; };
  const by = w => AREAS[w] ? (w === 'po' ? 'anyone on the Post Office counter' : 'anyone in the shop') : name(Number(w));
  const old = TABLE[action] && b.id ? s.get(TABLE[action], { id: b.id }) : null;
  switch (action) {
    case 'saveShift': return `${b.user_id ? `${Name(b.user_id)} on` : 'Open shift for'} ${AREAS[b.area]}, ${nice(b.date)}, ${times(b)}${old ? ` (was ${old.user_id ? name(old.user_id) : 'open'}, ${old.date === b.date ? '' : nice(old.date) + ', '}${times(old)})` : ''}${b.private ? ', private' : ''}`;
    case 'deleteShift': return `Remove ${old.user_id ? name(old.user_id) + '’s' : 'the open'} shift, ${nice(old.date)}, ${times(old)}`;
    case 'coverShift': { const x = findShift(s, b); return `${Name(b.user_id)} covers ${AREAS[b.area]}, ${nice(b.date)}, ${x ? times(x) : clock(b.start)}`; }
    case 'copyWeek': return `Copy the week before into the week of ${nice(b.week)}`;
    case 'publishWeek': return `${b.on ? 'Publish' : 'Hide'} the rota for the week of ${nice(b.week)}`;
    case 'addTimeOff': return `Book ${name(b.user_id)} off, ${span(b.from_date, b.to_date)}${b.kind === 'Holiday' ? `, holiday, ${plural(b.days, 'day')}` : ''}`;
    case 'decideTimeOff': return `${b.ok ? 'Approve' : 'Decline'} ${name(old.user_id)}’s time off, ${span(old.from_date, old.to_date)}`;
    case 'decideSwap': { const x = s.get('shifts', { id: old.shift_id }); return `${b.ok ? 'Approve' : 'Decline'} ${name(old.to_user)} taking the shift on ${nice(x.date)}, ${times(x)}`; }
    case 'saveJob': return `${old ? 'Change job' : 'New job'}: ${b.title}, ${nice(b.date)} by ${clock(b.due)}, for ${by(b.who)}${b.repeat === 'daily' ? ', every day' : b.repeat === 'weekly' ? `, every ${DAYS[dow(b.date)]}` : ''}`;
    case 'handOverJob': return `${old.title} goes to ${by(b.who)}, ${span(b.from, b.to)}`;
    case 'deleteJob': return `Stop the job: ${old.title}`;
    case 'saveNotice': return `Post a notice: ${b.title}`;
    case 'payInvoice': return `Mark ${old.supplier} ${old.number || ''}, ${pounds(old.total)}, as ${b.on ? 'paid' : 'not paid'}. This doesn’t pay it`;
    case 'saveSpecial': return `Special hours for ${b.label}, ${nice(b.date)}: ${Object.keys(AREAS).map(a => `${AREAS[a]} ${b[a] ? `${clock(b[a][0])} to ${clock(b[a][1])}` : 'closed'}`).join(', ')}`;
    case 'remember': return `Remember: ${b.text}`;
  }
}
const findShift = (s, b) => s.all('shifts', { date: b.date, area: b.area, start: b.start }).find(x => !x.user_id);

// A copy of the data to try changes on. Passwords and devices never go into it.
function copyOf(s) {
  const t = {}, seq = {};
  for (const k in SCHEMA) {
    t[k] = ['devices', 'audit', 'ai_chat', 'ai_plans'].includes(k) ? [] : s.all(k).map(r => k === 'users' ? { ...r, pw: '' } : { ...r });
    seq[k] = t[k].reduce((n, r) => Math.max(n, r.id), 0);
  }
  return memoryStore({ t, seq });
}

export class Draft {
  constructor(s, me, now) { this.real = s; this.me = me; this.now = now; this.items = []; this.s = copyOf(s); }
  ctx() { return { now: this.now, hash: () => '', temp: () => '', revoke() {}, hasFile: () => false }; }
  propose(action, body) {
    if (!PLAN_ACTIONS.includes(action)) throw new Refused('That can’t be done from here.');
    if (this.items.length >= 60) throw new Refused('That is too many changes for one plan.');
    if (body.id != null && !this.real.get(TABLE[action], { id: body.id })) throw new Refused('There is nothing with that number. Look it up again.');
    // A second change to the same thing replaces the first.
    const same = body.id != null ? this.items.findIndex(i => i.body.id === body.id && TABLE[i.action] === TABLE[action]) : -1;
    if (same >= 0) this.drop(same);
    if (body.id != null && !this.s.get(TABLE[action], { id: body.id })) throw new Refused('That has already been dealt with in this plan.');
    const text = describe(this.s, this.me, action, body);
    run(this.s, this.me, action, structuredClone(body), this.ctx());
    this.items.push({ action, body, text, ...(action === 'saveNotice' ? { more: body.body } : {}) });
    return text;
  }
  drop(i) {
    if (!this.items[i]) throw new Refused('There is no change with that number.');
    const keep = this.items.filter((x, n) => n !== i); this.items = []; this.s = copyOf(this.real);
    for (const x of keep) { try { this.propose(x.action, x.body); } catch (e) { if (!(e instanceof Refused)) throw e; } }
  }
  list() { return this.items.map((x, i) => `${i + 1}. ${x.text}`).join('\n'); }
}

// Who could work a shift: trained, not off, not already on that day, rested, and under 48 hours for the week.
export function whoIsFree(s, sh, skip = []) {
  const week = mondayOf(sh.date), len = worked(sh);
  return s.all('users').filter(u => u.active && u.role !== 'owner' && !skip.includes(u.id) && (sh.area !== 'po' || u.po_trained)).map(u => {
    const mine = s.all('shifts', { user_id: u.id }).filter(x => !x.absent);
    if (mine.some(x => x.date === sh.date)) return null;
    if (s.all('timeoff', { user_id: u.id, status: 'approved' }).some(t => t.from_date <= sh.date && t.to_date >= sh.date)) return null;
    if (mine.some(x => (x.date === addDays(sh.date, -1) && 1440 - mins(x.end) + mins(sh.start) < 660) || (x.date === addDays(sh.date, 1) && 1440 - mins(sh.end) + mins(x.start) < 660))) return null;
    const hours = total(mine.filter(x => mondayOf(x.date) === week));
    return hours + len > 48 * 60 ? null : { id: u.id, name: u.name, hours, asked: s.all('timeoff', { user_id: u.id, status: 'pending' }).some(t => t.from_date <= sh.date && t.to_date >= sh.date) };
  }).filter(Boolean).sort((a, b) => a.asked - b.asked || a.hours - b.hours || a.id - b.id);
}

export function gapsOn(s, d) {
  return Object.keys(AREAS).flatMap(a => gaps(s.all('shifts', { date: d, area: a }), openOn(hoursOf(s), specialOf(s), a, d)).map(([x, y]) => ({ area: a, date: d, start: toTime(x), end: toTime(y) })));
}

// Post Office first each day, because fewer people are trained for it.
const inOrder = (a, b) => a.date.localeCompare(b.date) || a.area.localeCompare(b.area) || a.start.localeCompare(b.start);
// Put someone on each open shift between two dates, sharing the hours out.
function fillOpen(draft, from, to, prefer) {
  const notes = [], open = draft.s.all('shifts').filter(x => !x.user_id && x.date >= from && x.date <= to && x.date + x.start > draft.now.date + draft.now.time).sort(inOrder);
  for (const x of open) {
    const free = whoIsFree(draft.s, x).filter(f => !f.asked), pick = free.find(f => f.id === prefer) || free[0];
    if (pick) draft.propose('coverShift', { date: x.date, area: x.area, start: x.start, user_id: pick.id });
    else notes.push(`Nobody is free for ${AREAS[x.area]} on ${nice(x.date)}, ${times(x)}. It stays open for staff to take.`);
  }
  return notes;
}

// Fill stretches with nobody on. Long ones are split into two shifts.
function fillGaps(draft, from, to, prefer) {
  const short = [];
  for (const d of days(from, to)) for (const g of gapsOn(draft.s, d).sort(inOrder)) {
    const len = mins(g.end) - mins(g.start);
    if (draft.s.all('shifts', { date: d, area: g.area }).some(x => !x.user_id && overlaps(x, g))) continue; // already waiting for staff to take
    if (len < 60) { short.push(`${AREAS[g.area]} on ${nice(d)}, ${times(g)}`); continue; }
    const mid = toTime(Math.round((mins(g.start) + mins(g.end)) / 60) * 30), parts = len > 540 ? [[g.start, mid], [mid, g.end]] : [[g.start, g.end]];
    for (const [start, end] of parts) {
      const sh = { date: d, area: g.area, start, end, break_min: mins(end) - mins(start) >= 360 ? 30 : 0 }, free = whoIsFree(draft.s, sh).filter(f => !f.asked), pick = free.find(f => f.id === prefer) || free[0];
      draft.propose('saveShift', { ...sh, user_id: pick?.id ?? null, note: '' });
    }
  }
  return short.length ? [`Short gaps left on the rota: ${short.join('; ')}.`] : [];
}

const attempt = (notes, fn) => { try { fn(); return true; } catch (e) { if (!(e instanceof Refused)) throw e; notes.push(e.message); return false; } };

export function draftHoliday(draft, { from, to, in_charge_id }) {
  const { me, now } = draft, S = () => draft.s, notes = [], before = [];
  if (from < now.date || to < from || to > addDays(from, 41)) throw new Refused('Choose dates from today, up to six weeks.');
  const lead = in_charge_id && S().get('users', { id: in_charge_id });
  if (in_charge_id && (!lead?.active || lead.id === me.id)) throw new Refused('Choose a member of staff to be in charge.');
  // A rota has to exist for every week away, so carry the latest one forward.
  const has = w => S().all('shifts').some(x => mondayOf(x.date) === w); let base = mondayOf(from);
  for (let n = 0; n < 9 && !has(base); n++) base = addDays(base, -7);
  if (has(base)) for (let w = addDays(base, 7); w <= to; w = addDays(w, 7)) if (!has(w)) attempt(notes, () => draft.propose('copyWeek', { week: w }));
  const mine = S().all('shifts', { user_id: me.id }).filter(x => x.date >= from && x.date <= to);
  const booked = S().all('timeoff', { user_id: me.id, status: 'approved' }).some(t => t.from_date <= from && t.to_date >= to);
  if (!booked) attempt(notes, () => draft.propose('addTimeOff', { user_id: me.id, kind: 'Holiday', from_date: from, to_date: to, days: Math.max(1, new Set(mine.map(x => x.date)).size), reason: '' }));
  notes.push(...fillOpen(draft, from, to, in_charge_id), ...fillGaps(draft, from, to, in_charge_id));
  const open = S().all('shifts').filter(x => !x.user_id && x.date >= from && x.date <= to).length;
  if (open) notes.push(`${plural(open, 'shift')} left open for staff to take.`);
  for (let w = mondayOf(from); w <= to; w = addDays(w, 7)) if (S().all('shifts').some(x => mondayOf(x.date) === w) && !S().get('published', { week: w })) attempt(notes, () => draft.propose('publishWeek', { week: w, on: true }));
  // The owner's own jobs go to whoever is there when they are due.
  for (const j of S().all('jobs', { user_id: me.id })) {
    const on = days(from, to).filter(d => jobOn(j, d)); if (!on.length) continue;
    const there = d => S().all('shifts', { date: d }).filter(x => x.user_id && !x.absent && j.due && mins(x.start) <= mins(j.due) && mins(x.end) >= mins(j.due));
    const people = on.map(d => there(d).map(x => x.user_id)), everyDay = people[0].filter(id => people.every(p => p.includes(id)));
    const who = in_charge_id && everyDay.includes(in_charge_id) ? in_charge_id : everyDay[0] ?? j.area;
    attempt(notes, () => draft.propose('handOverJob', { id: j.id, from, to, who: String(who) }));
  }
  const bills = S().all('invoices', { paid: 0 }).filter(i => i.due_date && i.due_date <= addDays(to, 3)), eve = addDays(from, -1);
  if (bills.length) {
    before.push(`Pay ${plural(bills.length, 'invoice')}, ${pounds(bills.reduce((n, i) => n + i.total, 0))}: ${bills.map(i => `${i.supplier} ${i.due_date < now.date ? 'was due' : 'by'} ${nice(i.due_date)}`).join(', ')}.`);
    if (eve > now.date) attempt(notes, () => draft.propose('saveJob', { title: `Pay ${plural(bills.length, 'invoice')} before going away`, details: bills.map(i => `${i.supplier} ${i.number || ''} ${pounds(i.total)}`).join('\n'), who: String(me.id), date: eve, due: '17:00', repeat: 'once', alert: false }));
  }
  const waiting = S().all('timeoff', { status: 'pending' }).length + S().all('swaps', { status: 'taken' }).length;
  if (waiting) before.push(`Answer ${plural(waiting, 'request')} from staff.`);
  for (const r of S().all('records')) if (r.expiry_date >= from && r.expiry_date <= to) before.push(`${S().get('users', { id: r.user_id })?.name}’s ${r.title.toLowerCase()} runs out on ${nice(r.expiry_date)}.`);
  for (const x of specialOf(S())) if (x.date >= from && x.date <= to) notes.push(`${x.label} falls while you’re away, with special opening hours.`);
  attempt(notes, () => draft.propose('saveNotice', {
    title: `Away ${span(from, to)}`,
    body: `I’m away from ${fmt(from, { weekday: 'long', day: 'numeric', month: 'long' })} to ${fmt(to, { weekday: 'long', day: 'numeric', month: 'long' })}.${lead ? ` ${lead.name} is in charge, so go to ${lead.name} first with any problems.` : ''}\n\nThe rota is up to date, so please check your shifts. Keep ticking off your jobs as usual. I’ll still see them.`,
  }));
  return { notes, before, lead: lead?.name };
}

export function draftSick(draft, { user_id, from, to }) {
  const u = draft.s.get('users', { id: user_id }), notes = [];
  if (!u?.active || u.id === draft.me.id) throw new Refused('Choose a member of staff.');
  if (from < addDays(draft.now.date, -7) || to < from || to > addDays(from, 27)) throw new Refused('Check the dates.');
  const { now } = draft, mine = draft.s.all('shifts', { user_id }).filter(x => x.date >= from && x.date <= to && !x.absent), begun = mine.find(x => x.date === now.date && x.start <= now.time && x.end > now.time);
  draft.propose('addTimeOff', { user_id, kind: 'Sick', from_date: from, to_date: to, reason: '' });
  notes.push(...fillOpen(draft, from, to));
  if (begun) {
    // Part of today's shift has gone, so cover starts from the next half hour.
    const start = toTime(Math.min(1410, Math.ceil(mins(now.time) / 30) * 30)), sh = { date: now.date, area: begun.area, start, end: begun.end, break_min: 0 };
    if (begun.started) notes.push(`${u.name} started work today. Correct the finish time on the rota once they’ve gone.`);
    if (mins(begun.end) - mins(start) >= 60) { const pick = whoIsFree(draft.s, sh).filter(f => !f.asked)[0]; if (pick) draft.propose('saveShift', { ...sh, user_id: pick.id, note: `Covering for ${u.name}` }); else notes.push(`Nobody is free to cover the rest of today, ${times(sh)}.`); }
  }
  return { notes, name: u.name, shifts: mine.length };
}

export function moneyFor(s, from, to) {
  const inside = d => d >= from && d <= to, till = s.all('takings').filter(t => inside(t.date)), sum = f => till.reduce((n, t) => n + f(t), 0), inv = s.all('invoices').filter(i => inside(i.date));
  const wages = s.all('users').reduce((n, u) => n + Math.round(total(s.all('shifts', { user_id: u.id }).filter(x => inside(x.date))) * (u.rate_pence || 0) / 60), 0);
  return { days: till.length, taken: sum(takenIn), sales: sum(t => t.sales), lottery: sum(t => t.lottery + t.scratch), paypoint: sum(t => t.paypoint), card: sum(t => t.card), cash: sum(cashTaken), difference: sum(tillDifference), wages, invoices: inv.reduce((n, i) => n + i.total, 0), count: inv.length };
}

// What the owner should know right now, most pressing first.
export function briefing(s, me, now) {
  const d = now.date, out = [], name = id => s.get('users', { id })?.name ?? 'Someone';
  const done = new Set(s.all('ticks', { date: d }).map(t => t.job_id)), missed = jobsOnDay(s, d).filter(j => j.due && now.time > j.due && !done.has(j.id));
  if (missed.length) out.push({ tab: 'board', text: `${plural(missed.length, 'job')} missed today: ${missed.map(j => j.title).join(', ')}` });
  for (const x of s.all('shifts', { date: d })) if (x.user_id && !x.absent && !x.started && s.get('users', { id: x.user_id })?.role !== 'owner' && mins(now.time) > mins(x.start) + 5 && now.time < x.end) out.push({ tab: 'board', text: `${name(x.user_id)} hasn’t started. They were due at ${clock(x.start)}` });
  const recalls = s.all('recalls', { status: 'new' }), off = s.all('dates', { status: 'open' }).filter(x => x.date < d);
  if (off.length) out.push({ page: 'stock', text: `Past the date and still on the list: ${off.slice(0, 3).map(x => x.name).join(', ')}${off.length > 3 ? ` and ${off.length - 3} more` : ''}` });
  for (const w of weatherTips(weatherOf(s), alertSettings(s), d)) out.push({ page: 'stock', text: `${w.title}. ${w.tip}` });
  const waiting = s.all('timeoff', { status: 'pending' }).length + s.all('swaps', { status: 'taken' }).length;
  if (waiting) out.push({ tab: 'requests', text: `${plural(waiting, 'request')} from staff to answer` });
  const holes = days(d, addDays(d, 7)).filter(x => gapsOn(s, x).some(g => x > d || g.end > now.time));
  if (holes.length) out.push({ tab: 'rota', text: `Gaps in the rota on ${holes.map(nice).join(', ')}` });
  const next = addDays(mondayOf(d), 7); if (!s.get('published', { week: next })) out.push({ tab: 'rota', text: 'Next week’s rota isn’t published' });
  const bills = s.all('invoices', { paid: 0 }).filter(i => i.due_date && i.due_date <= addDays(d, 7));
  if (bills.length) out.push({ tab: 'money', text: `${plural(bills.length, 'invoice')} due by ${nice(addDays(d, 7))}, ${pounds(bills.reduce((n, i) => n + i.total, 0))}` });
  const till = s.all('takings').sort((a, b) => b.date.localeCompare(a.date))[0], diff = till && tillDifference(till);
  if (diff) out.push({ tab: 'money', text: `The till was ${pounds(Math.abs(diff))} ${diff < 0 ? 'short' : 'over'} on ${nice(till.date)}` });
  if (recalls.length) out.push({ page: 'stock', text: `${plural(recalls.length, 'food recall')} to look at` });
  return out;
}

export function weekReport(s, now) {
  const w = mondayOf(now.date), a = moneyFor(s, w, now.date), b = moneyFor(s, addDays(w, -7), addDays(now.date, -7)), last = weekDays(w).filter(d => d <= now.date);
  const missed = last.flatMap(d => { const done = new Set(s.all('ticks', { date: d }).map(t => t.job_id)); return jobsOnDay(s, d).filter(j => j.due && !done.has(j.id) && (d < now.date || now.time > j.due)).map(j => `${j.title} on ${nice(d)}`); });
  const change = b.taken ? Math.round((a.taken / b.taken - 1) * 100) : null;
  return [`${pounds(a.taken)} taken so far this week over ${plural(a.days, 'day')}${change == null || a.days !== b.days ? '' : `, ${change === 0 ? 'the same as' : `${Math.abs(change)}% ${change > 0 ? 'up on' : 'down on'}`} the same days last week`}.`,
    `${pounds(a.cash)} was cash and ${pounds(a.card)} was card.`, `Wages come to ${pounds(a.wages)} so far, before tax. Invoices dated this week come to ${pounds(a.invoices)}.`,
    a.difference ? `The till is ${pounds(Math.abs(a.difference))} ${a.difference < 0 ? 'short' : 'over'} for the week.` : 'The till is correct for the week.',
    missed.length ? `${plural(missed.length, 'job')} not done: ${missed.join(', ')}.` : 'Every job was done.'];
}

const bullets = l => l.map(x => `- ${x}`).join('\n');
// The buttons on the assistant page. These answer without AI.
export function quickPlan(s, me, now, b) {
  const draft = new Draft(s, me, now);
  if (b.kind === 'holiday') {
    const r = draftHoliday(draft, { from: b.from, to: b.to, in_charge_id: Number(b.who) || null });
    return { draft, ask: `Plan for me being away, ${span(b.from, b.to)}${r.lead ? `, with ${r.lead} in charge` : ''}`, text: `Here’s a plan for while you’re away, ${span(b.from, b.to)}.${r.before.length ? `\n\n**Before you go**\n${bullets(r.before)}` : ''}${r.notes.length ? `\n\n**Worth knowing**\n${bullets(r.notes)}` : ''}\n\nCheck with people before giving them extra shifts.` };
  }
  if (b.kind === 'sick') {
    const r = draftSick(draft, { user_id: Number(b.who), from: b.from, to: b.to }), n = draft.items.length - 1;
    return { draft, ask: `${r.name} is off, ${span(b.from, b.to)}`, text: `${n ? `I’ve found cover for ${plural(n, 'shift')}. Ring them to check before you press the button.` : r.shifts ? '' : `${r.name} has no shifts then, so nothing needs cover.`}${r.notes.length ? `\n${bullets(r.notes)}` : ''}`.trim() };
  }
  if (b.kind === 'brief') { const l = briefing(s, me, now); return { draft, ask: 'What needs my attention?', text: l.length ? bullets(l.map(x => x.text + '.')) : 'Nothing needs you right now.' }; }
  if (b.kind === 'week') return { draft, ask: 'How is this week going?', text: bullets(weekReport(s, now)) };
  throw new Refused('Choose something to plan.');
}
