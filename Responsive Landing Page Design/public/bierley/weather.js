// What the forecast means for the shop. Used by the alerts, the assistant and the Today page.
import { addDays, dow, jobOn } from './rules.js?v=0e52e64829';

const name = d => ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][dow(d)];
// The most useful name for a run of days: "today", "at the weekend", "Fri to Sun".
function when(list, today) {
  const a = list[0].date, b = list.at(-1).date;
  if (a === b) return a === today ? 'today' : a === addDays(today, 1) ? 'tomorrow' : `on ${name(a)}`;
  if (list.length === 2 && dow(a) === 5) return 'at the weekend';
  return `${a === today ? 'from today' : name(a)} to ${name(b)}`;
}
const KINDS = [
  { kind: 'snow', test: d => d.snow, title: (l, w) => `Snow likely ${w}`, tip: 'Get extra bread, milk and batteries in early, and salt for outside the door. Deliveries could be late.', job: 'Get ready for snow', details: 'Salt outside the door, put a mat down and check there is enough bread and milk.' },
  { kind: 'hot', test: (d, set) => d.max >= set.hot, title: (l, w) => `Hot ${w}, up to ${Math.max(...l.map(d => d.max))}°`, tip: 'Get extra cold drinks, water, ice cream and ice in.', job: 'Fill the drinks fridges for the hot weather', details: 'Fill every shelf and keep spare cans and water in the back fridge.' },
  { kind: 'frost', test: d => d.min <= 0 && !d.snow, title: (l, w) => `Frost ${w}, down to ${Math.min(...l.map(d => d.min))}°`, tip: 'Put de-icer, soup and hot drinks near the front, and salt outside the door.', job: 'Salt outside the door', details: 'Do this before opening. Put de-icer and soup near the front.' },
  { kind: 'wet', test: d => d.rain >= 15 && !d.snow, title: (l, w) => `Heavy rain ${w}`, tip: 'Put umbrellas near the front and a mat down at the door.', job: 'Get ready for heavy rain', details: 'Mat down at the door, wet floor sign out, umbrellas near the front.' },
  { kind: 'wind', test: d => d.wind >= 13, title: (l, w) => `Strong wind ${w}`, tip: 'Bring in the pavement sign and anything else outside.', job: 'Bring in everything from outside', details: 'Pavement sign, news stand and anything loose.' },
];
// Looks at today and the next six days. Each kind of weather is mentioned once, for its first run of days.
export function weatherTips(w, set, today) {
  if (!w?.days?.length) return [];
  const near = w.days.filter(d => d.date >= today && d.date <= addDays(today, 6));
  return KINDS.flatMap(k => {
    const from = near.findIndex(d => k.test(d, set)); if (from < 0) return [];
    let to = from; while (to + 1 < near.length && k.test(near[to + 1], set)) to++;
    const l = near.slice(from, to + 1);
    return [{ kind: k.kind, from: l[0].date, to: l.at(-1).date, title: k.title(l, when(l, today)), tip: k.tip, job: k.job, details: k.details }];
  });
}
// The last regular order day before the weather arrives, if there is a job for placing an order.
export function orderBefore(jobs, today, from) {
  for (let d = addDays(from, -1); d >= today; d = addDays(d, -1)) if (jobs.some(j => /\border\b/i.test(j.title) && jobOn(j, d))) return d;
  return null;
}
