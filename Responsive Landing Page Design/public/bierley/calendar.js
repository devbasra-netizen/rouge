// Someone's published shifts as a calendar file that phones and laptops can open or follow.
import { AREAS, addDays, mondayOf } from './rules.js?v=d27c739b12';

export const ADDRESS = 'Bierley Superstore, 73 Hambledon Avenue, Bradford BD4 6AX';
const london = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
// The rota is in UK time. Calendars get UTC, so the clocks changing can't move a shift.
export function toUTC(date, time) {
  const t = Date.parse(`${date}T${time}:00Z`), summer = london.format(new Date(t - 36e5)) === time;
  return new Date(summer ? t - 36e5 : t).toISOString().replace(/[-:]|\.\d+/g, '');
}
const safe = v => String(v).replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/[;,]/g, '\\$&');
// Lines are at most 75 bytes. A longer one carries on after a space.
function fold(line) {
  let out = '', n = 0;
  for (const c of line) { const size = new TextEncoder().encode(c).length; if (n + size > 73) { out += '\r\n '; n = 1; } out += c; n += size; }
  return out;
}
export function calendarFile(s, user, now, stamp = new Date()) {
  const seen = new Set(s.all('published').map(p => p.week)), at = stamp.toISOString().replace(/[-:]|\.\d+/g, '');
  const shifts = s.all('shifts', { user_id: user.id }).filter(x => !x.absent && x.date >= addDays(now.date, -60) && seen.has(mondayOf(x.date))).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Bierley Superstore//Staff rota//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Bierley shifts', 'REFRESH-INTERVAL;VALUE=DURATION:PT2H', 'X-PUBLISHED-TTL:PT2H',
    ...shifts.flatMap(x => ['BEGIN:VEVENT', `UID:shift-${x.id}@bierley-staff`, `DTSTAMP:${at}`, `DTSTART:${toUTC(x.date, x.start)}`, `DTEND:${toUTC(x.date, x.end)}`, `SUMMARY:${safe(`${AREAS[x.area]} shift`)}`, `LOCATION:${safe(ADDRESS)}`,
      ...(x.break_min || x.note ? [`DESCRIPTION:${safe([x.break_min ? `${x.break_min} minute break` : '', x.note].filter(Boolean).join('\n'))}`] : []), 'END:VEVENT']),
    'END:VCALENDAR', ''].map(fold).join('\r\n');
}
