// Works out what the owner should be alerted about. Each thing is only ever alerted once.
import { addDays, clock, forShift, jobsFor, mins, mondayOf } from './rules.js?v=e3fcd1b440';
import { orderBefore, weatherTips } from './weather.js?v=e3fcd1b440';
import { weatherOf } from './feeds.js?v=e3fcd1b440';
import { DEFAULT_HOURS } from './schema.js?v=e3fcd1b440';

export const DEFAULT_ALERTS = { missed: true, grace: 15, late: true, late_min: 15, left: true, weather: true, hot: 22, dates: true, recalls: true };
const read = (s, key, other) => JSON.parse(s.get('settings', { key })?.value || 'null') ?? other;
export const alertSettings = s => ({ ...DEFAULT_ALERTS, ...read(s, 'alerts', {}) });
export const jobsOnDay = (s, d) => jobsFor(s.all('jobs'), d, read(s, 'hours', DEFAULT_HOURS), read(s, 'special', []));

export function checkAlerts(s, now) {
  const set = alertSettings(s), d = now.date, at = mins(now.time), fresh = [];
  const name = id => s.get('users', { id })?.name ?? 'Someone';
  const add = (key, title, body) => {
    if (s.get('alerts', { key })) return;
    s.insert('alerts', { key, date: d, time: now.time, title, body });
    fresh.push({ title, body });
  };
  const shifts = s.get('published', { week: mondayOf(d) }) ? s.all('shifts', { date: d }).filter(x => x.user_id && !x.absent) : [];
  const staff = shifts.filter(x => s.get('users', { id: x.user_id })?.role !== 'owner'); // the owner doesn't sign in to shifts
  const jobs = jobsOnDay(s, d), done = new Set(s.all('ticks', { date: d }).map(t => t.job_id));

  if (set.missed) for (const j of jobs) {
    if (!j.due || j.alert === 0 || done.has(j.id) || at < Math.min(1439, mins(j.due) + Math.max(1, set.grace))) continue;
    const on = shifts.filter(x => forShift(j, x)).map(x => name(x.user_id));
    add(`job:${j.id}:${d}:${j.due}`, `Not done: ${j.title}`, `It was due by ${clock(j.due)}. ${j.user_id ? `${name(j.user_id)} was down to do it.` : on.length ? `${on.join(' and ')} ${on.length > 1 ? 'were' : 'was'} on.` : 'Nobody was on the rota then.'}`);
  }
  if (set.late) for (const x of staff) {
    if (!x.started && at >= mins(x.start) + set.late_min && at < mins(x.end)) add(`late:${x.id}:${x.user_id}:${d}:${x.start}`, `${name(x.user_id)} hasn’t started`, `Their shift was due to start at ${clock(x.start)}.`);
  }
  if (set.left) for (const x of staff) {
    if (!x.ended || x.ended > now.time) continue;
    const left = jobs.filter(j => forShift(j, x) && !done.has(j.id));
    if (left.length) add(`left:${x.id}:${x.ended}`, `${name(x.user_id)} finished with ${left.length} job${left.length > 1 ? 's' : ''} left`, `${left.map(j => j.title).join(', ')}.${x.end_note ? ` They said: ${x.end_note}` : ''}`);
  }
  // These can wait for a sensible time of day. Most recalls won't be for anything the shop sells, so only a likely match is worth a buzz.
  const awake = at >= 7 * 60 && at < 21 * 60, nice = x => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'long' }).format(new Date(x + 'T12:00:00Z'));
  if (set.recalls && awake) for (const r of s.all('recalls', { status: 'new' })) if (r.match && r.created >= addDays(d, -3)) add(`recall:${r.ref}`, `${r.kind}: ${r.title}`.slice(0, 140), `${r.match}. Open the app to get it checked.`);
  if (set.weather && awake) for (const w of weatherTips(weatherOf(s), set, d)) if (w.from <= addDays(d, 4)) {
    const order = orderBefore(s.all('jobs'), d, w.from), ends = mondayOf(w.from);
    if (s.get('alerts', { key: `weather:${w.kind}:${addDays(ends, -7)}` })?.date >= addDays(w.from, -4)) continue; // the same spell, seen again
    add(`weather:${w.kind}:${ends}`, w.title, `${w.tip}${order && ['hot', 'snow', 'frost'].includes(w.kind) ? ` Your next order is ${order === d ? 'today' : nice(order)}.` : ''}`);
  }
  if (set.dates && at >= 10 * 60 && at < 21 * 60) for (const x of s.all('dates', { status: 'open' })) if (x.date < d && x.kind === 'use_by') add(`date:${x.id}`, `Past its use-by date: ${x.name}`, `${x.qty} still on the list from ${nice(x.date)}. They can’t be sold.`);
  s.all('alerts').filter(a => a.date < addDays(d, -60)).forEach(a => s.remove('alerts', a.id));
  return fresh;
}

// Alerts go out through the phone maker's own service. Only accept addresses that belong to one.
const SERVICES = /^(fcm\.googleapis\.com|android\.googleapis\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/;
export function goodEndpoint(url) {
  try { const u = new URL(url); return u.protocol === 'https:' && !u.port && !u.username && SERVICES.test(u.hostname) && url.length < 1000; } catch { return false; }
}
