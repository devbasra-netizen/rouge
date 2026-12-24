import { api } from './api.js?v=e3fcd1b440';
import { BRAND } from './brand.js?v=e3fcd1b440';
import { startCamera } from './scan.js?v=e3fcd1b440';
import { orderBefore, weatherTips } from './weather.js?v=e3fcd1b440';
import { easyPassword } from './words.js?v=e3fcd1b440';
import { AREAS, DAYS, addDays, cashTaken, clock as t12, dow, forShift, gaps, goodBarcode, jobsFor, leaveYear, mins, mondayOf, openOn, overlaps, restWarnings, takenIn, tillDifference, toTime, total, weekDays, worked } from './rules.js?v=e3fcd1b440';

/* ---------- small helpers ---------- */
const $ = q => document.querySelector(q);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
// Everything put into h`...` is escaped unless it came from another h`...`.
const h = (parts, ...vals) => new Raw(parts.reduce((out, p, i) => { const v = vals[i - 1]; return out + (Array.isArray(v) ? v.map(x => x instanceof Raw ? x.s : esc(x)).join('') : v instanceof Raw ? v.s : v === false || v == null ? '' : esc(v)) + p; }));
const fmt = (d, o) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...o }).format(new Date(d + 'T12:00:00Z'));
const day = d => fmt(d, { weekday: 'short', day: 'numeric', month: 'short' });
const range = (a, b) => a === b ? day(a) : `${day(a)} to ${day(b)}`;
const hrs = m => `${Math.floor(m / 60)}h${m % 60 ? ' ' + m % 60 + 'm' : ''}`;
const gbp = p => (p < 0 ? '-' : '') + '£' + (Math.abs(p) / 100).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const plural = (n, w, many = w + 's') => `${n} ${n === 1 ? w : many}`;
const ICON = {
  privacy: 'M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', alerts: 'M6 16V10a6 6 0 0 1 12 0v6l2 2H4zM10 21h4',
  today: 'M3 10h18M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM8 3v4M16 3v4M9 15l2 2 4-4',
  left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4', lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3', plus: 'M12 5v14M5 12h14', eye: 'M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  stock: 'M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8', staff: 'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM2.500 20a6.500 6.500 0 0 1 13 0M16 4.300a3.500 3.500 0 0 1 0 6.400M18 14.500a6.500 6.500 0 0 1 3.500 5.500', records: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6', account: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0', activity: 'M3 12h4l3 7 4-14 3 7h4', notices: 'M4 10v4h3l7 4V6l-7 4zM17.500 9a4 4 0 0 1 0 6',
  rota: 'M4 6h10M4 12h16M10 18h10', requests: 'M4 5h16v11H9l-5 4z', board: 'M9 3h6v4H9zM9 5H5v16h14V5h-4M8.500 13l2 2 4-4M8.500 18h7', ask: 'M4 5h16v11H9l-5 4zM8 9h8M8 12.500h5', bell: 'M6 16V10a6 6 0 0 1 12 0v6l2 2H4zM10 21h4', money: 'M3 6h18v12H3zM12 9.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5zM6 12h.01M18 12h.01', hours: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2', more: 'M4 7h16M4 12h16M4 17h16',
};
const icon = n => h`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[n]}"/></svg>`;
const chev = h`<svg class="ic chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>`;

/* ---------- state ---------- */
let S, week, tab = 'today', page = null, picked = null, mineOnly = false, hoursView = null, moneyTab = 'takings', found = null, query = '', scan = null, boardDay = null, seenAlert = null, device = null, pending = null, typed = '', scanMode = 'waste', camera = null, lastScan = null;
const own = () => S.me.role === 'owner';
const who = id => S.staff.find(u => u.id === id)?.name ?? 'Former staff';
const active = () => S.staff.filter(u => u.active);
const openAt = (a, d) => openOn(S.hours, S.special, a, d);
const special = d => S.special.find(x => x.date === d);
const inWeek = (d, w = S.week) => d >= w && d < addDays(w, 7);
const byTime = (a, b) => (a.date + a.start).localeCompare(b.date + b.start);
const shiftOf = id => S.shifts.find(x => x.id === id);
const pendingCount = () => own() ? S.timeoff.filter(t => t.status === 'pending').length + S.swaps.filter(w => w.status === 'taken').length
  : S.swaps.filter(w => w.status === 'open' && w.from_user !== S.me.id).length;

let toastTimer;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 3600); }
async function load() {
  try { S = await api.state(week); week = S.week; if (!picked || !inWeek(picked)) picked = inWeek(S.now.date) ? S.now.date : S.week; render(); announce(); }
  catch (e) { if (e.status === 401) { if (S) tab = 'today'; S = null; week = picked = page = null; hoursView = found = scan = boardDay = null; query = ''; signIn(e.setup); } else if (S) toast(e.message); else $('#app').innerHTML = h`<p class="loading">${e.message}</p>`; }
}
// When a new alert comes in while the owner has the app open, show it across the top.
function announce() {
  const a = S.alertLog[0], last = seenAlert; seenAlert = a?.id ?? 0;
  if (a && last !== null && a.id > last) banner(a);
}
let bannerTimer;
function banner(a) {
  $('#banner').innerHTML = h`<button class="alertbar" data-tab="board" role="alert">${icon('bell')}<span><strong>${a.title}</strong><br>${a.body}</span></button>`;
  clearTimeout(bannerTimer); bannerTimer = setTimeout(() => { $('#banner').innerHTML = ''; }, 9000);
}
async function act(name, body, quiet) {
  const r = await api.post(name, body);
  if (r.extra) showLogin(r.extra, r.message); else { closeSheet(); if (!quiet) toast(r.message); }
  await load(); return r;
}

/* ---------- frame ---------- */
const board = (cls, name, logo) => h`<span class="${cls}">${logo ? h`<img src="${logo}" alt="${name}">` : name}</span>`;
const fascia = () => h`<header class="fascia">${board('shopname', BRAND.shop, BRAND.shopLogo)}${board('poname', BRAND.postOffice, BRAND.postOfficeLogo)}</header>`;
const TABS = () => own() ? [['today', 'Today'], ['rota', 'Rota'], ['board', 'Jobs'], ['money', 'Money'], ['ask', 'Ask'], ['more', 'More']] : [['today', 'Today'], ['rota', 'Rota'], ['requests', 'Time off'], ['hours', 'Hours'], ['more', 'More']];
const demoBar = () => api.demo && h`<div class="demo"><span>Demo, sample data</span><span><button data-act="reset">Start again</button>${api.page ? h`<a href="${own() ? '../staff/' : '../admin/'}">${own() ? 'Staff page' : 'Admin page'}</a>` : h`<button data-act="signout">Sign out</button>`}</span></div>`;
// The heading of a page, with its buttons and anything used to move through dates.
const head = (title, { sub, acts, nav, back } = {}) => h`<div class="top">${back ? h`<button class="back" data-act="back">${icon('left')}Back</button>` : ''}<div class="titles"><h1>${title}</h1>${sub ? h`<p>${sub}</p>` : ''}</div>${acts ? h`<div class="acts">${acts}</div>` : ''}${nav || ''}</div>`;
const ava = (id, area) => h`<span class="ava ${area || ''}" aria-hidden="true">${who(id).slice(0, 1)}</span>`;
function render() {
  if (S.me.must_change) return firstPassword();
  // While on shift there is nothing else to open: just the job list.
  const live = !own() && openShift();
  document.body.className = live ? 'on-shift ' + live.area : '';
  if (live) { const y = scrollY; $('#app').innerHTML = shiftScreen(live); return scrollTo(0, y); }
  if (!own() && ['board', 'ask', 'money'].includes(tab)) tab = 'today';
  if (own() && tab === 'hours') { tab = 'money'; moneyTab = 'wages'; }
  const n = pendingCount(), todo = own() ? jobsOn(S.now.date).filter(j => jobState(j, S.now.date) === 'missed').length : 0, views = { today: own() ? ownerToday : myToday, rota, ask: askPage, board: boardPage, requests, money, hours: myHours, more };
  const y = scrollY;
  $('#app').innerHTML = h`${demoBar()}<div class="side">${fascia()}
    <nav class="tabs" aria-label="Main">${TABS().map(([k, l]) => h`<button data-tab="${k}" ${tab === k || (own() && tab === 'requests' && k === 'today') ? h`aria-current="page"` : ''}><span class="pip">${icon(k)}${k === (own() ? 'today' : 'requests') && n ? h`<b aria-label="${n} waiting">${n}</b>` : ''}${k === 'board' && todo ? h`<b aria-label="${todo} overdue">${todo}</b>` : ''}</span>${l}</button>`)}</nav>
    <div class="me"><span class="ava" aria-hidden="true">${S.me.name.slice(0, 1)}</span><div><strong>${S.me.name}</strong><button data-act="signout">${api.page ? 'Leave demo' : 'Sign out'}</button></div></div></div>
    <main>${views[tab]()}</main>`;
  scrollTo(0, y);
}

/* ---------- today ---------- */
const future = s => s && s.date + s.start > S.now.date + S.now.time;
// Shifts that need someone. Staff see when they are, never who else is on.
function toTake(d) {
  const taken = S.swaps.filter(w => w.status === 'taken'), open = S.swaps.filter(w => w.status === 'open'), offers = open.filter(w => w.from_user !== S.me.id && future(shiftOf(w.shift_id)));
  const free = S.shifts.filter(s => !s.user_id && future(s) && !taken.some(w => w.shift_id === s.id) && !open.some(w => w.shift_id === s.id));
  return [...offers.map(w => ({ s: shiftOf(w.shift_id), w })), ...free.map(s => ({ s }))].filter(x => !d || x.s.date === d).sort((a, b) => byTime(a.s, b.s))
    .map(x => ({ ...x, why: x.s.area === 'po' && !S.me.po_trained ? 'Post Office trained staff only' : S.shifts.some(o => o.user_id === S.me.id && overlaps(o, x.s)) ? 'You’re already working then' : '' }));
}
const takeRow = ({ s, w, why }, dated) => h`<div class="row"><div><strong>${dated ? day(s.date) : `${t12(s.start)} to ${t12(s.end)}`}</strong><br><span class="soft">${dated ? `${t12(s.start)} to ${t12(s.end)}, ` : ''}${AREAS[s.area]}${s.note ? `. ${s.note}` : ''}${why ? `. ${why}` : ''}</span></div>${why ? '' : w ? h`<button class="btn line" data-act="takeShift" data-id="${w.id}">Take it</button>` : h`<button class="btn line" data-act="askOpen" data-shift="${s.id}">Take it</button>`}</div>`;
function coverPanel(hideEmpty) {
  const list = toTake(); if (!list.length && hideEmpty) return '';
  return h`<section class="panel"><h2>Shifts you can take</h2>${list.length ? h`${S.see === 'day' ? h`<p class="small soft">You’ll see who else is on once the owner says yes.</p>` : ''}${list.map(x => takeRow(x, true))}` : h`<p>Everything is covered.</p>`}</section>`;
}
const onWith = s => S.shifts.filter(x => x.id !== s.id && x.user_id && !x.absent && overlaps(x, s)).sort(byTime);
const byDue = (a, b) => (a.due || '99').localeCompare(b.due || '99') || a.id - b.id;
const jobsOn = d => jobsFor(S.jobs, d, S.hours, S.special).sort(byDue);
const tickOf = (j, d) => S.ticks.find(t => t.job_id === j.id && t.date === d);
const shiftsOn = (id, d) => S.shifts.filter(s => s.user_id === id && s.date === d && !s.absent).sort(byTime);
const isMine = (j, d) => j.user_id === S.me.id || shiftsOn(S.me.id, d).some(s => forShift(j, s));
const openShift = () => S.shifts.find(s => s.user_id === S.me.id && s.date === S.now.date && s.started && !s.ended);
const segments = (l, d) => h`<div class="segs" role="img" aria-label="${l.filter(j => tickOf(j, d)).length} of ${l.length} jobs done">${l.map(j => h`<i class="${tickOf(j, d) ? 'on' : jobState(j, d) === 'missed' ? 'miss' : ''}"></i>`)}</div>`;
const jobWho = j => j.user_id ? (j.user_id === S.me.id ? 'You' : who(j.user_id)) : j.area === 'po' ? 'Anyone on the Post Office counter' : 'Anyone in the shop';
function jobState(j, d) {
  const t = tickOf(j, d); if (t) return t.late ? 'late' : 'done';
  if (d < S.now.date || (d === S.now.date && j.due && S.now.time > j.due)) return 'missed';
  return d === S.now.date && j.due && mins(j.due) - nowMin() <= 60 ? 'soon' : 'todo';
}
function jobRow(j, d) {
  const st = jobState(j, d), t = tickOf(j, d), can = d === S.now.date && (own() || openShift()) && (own() || !j.user_id || j.user_id === S.me.id) && (!t || own() || t.user_id === S.me.id);
  const label = t ? `${t.late ? 'Done late' : 'Done'}, ${t12(t.time)}` : st === 'missed' ? (d < S.now.date ? 'Not done' : 'Overdue') : st === 'soon' ? (mins(j.due) === nowMin() ? 'Due now' : `${plural(mins(j.due) - nowMin(), 'minute')} left`) : null;
  const off = d < S.now.date || t ? '' : j.user_id ? (shiftsOn(j.user_id, d).length ? '' : `${who(j.user_id)} isn’t on the rota that day`) : S.shifts.some(s => s.user_id && !s.absent && s.date === d && forShift(j, s)) ? '' : 'Nobody is on the rota then';
  return h`<div class="job ${st}"><button class="check" data-act="tickJob" data-id="${j.id}" aria-pressed="${!!t}" ${can ? '' : 'disabled'}><i></i><span><strong>${j.title}</strong>${j.details ? h`<br><span class="more">${j.details}</span>` : ''}<br><span class="small soft">${j.due ? `By ${t12(j.due)}. ` : ''}${t?.user_id && t.user_id !== j.user_id ? `Ticked by ${who(t.user_id)}` : jobWho(j)}${own() && j.repeat !== 'once' ? (j.repeat === 'weekly' ? `, every ${DAYS[dow(d)]}` : ', every day') : ''}</span>${own() && off ? h`<br><span class="small bad">${off}</span>` : ''}</span></button>
    <div class="side">${label ? h`<span class="tag ${st === 'done' ? 'ok' : st === 'soon' ? 'wait' : 'bad'}">${label}</span>` : ''}${own() && d >= S.now.date ? h`<button class="pencil" data-form="job" data-id="${j.id}" data-date="${d}" aria-label="Edit ${j.title}">${icon('edit')}</button>` : ''}</div></div>`;
}
const progress = (l, d) => h`<p class="small soft">${l.filter(j => tickOf(j, d)).length} of ${l.length} done</p>${segments(l, d)}`;
function jobsPanel(d = S.now.date) {
  const today = d === S.now.date, l = jobsOn(d).filter(j => own() || isMine(j, d));
  if (!l.length && !own()) return '';
  return h`<section class="panel"><h2>${own() || today ? 'Jobs for today' : `Your jobs on ${day(d)}`}</h2>${!own() && today && !openShift() && shiftsOn(S.me.id, d).some(s => !s.ended) && l.some(j => !tickOf(j, d)) ? h`<p class="soft">Start your shift to tick these off.</p>` : ''}${l.length ? h`${today ? progress(l, d) : ''}${l.map(j => jobRow(j, d))}` : h`<p>No jobs set for today.</p>`}${own() ? h`<button class="btn line" data-form="job" data-date="${d}" style="margin-top:12px">Add a job</button>` : ''}</section>`;
}
function boardPage() {
  const d = boardDay ?? S.now.date, l = jobsOn(d);
  const name = d === S.now.date ? 'Today' : d === addDays(S.now.date, 1) ? 'Tomorrow' : d === addDays(S.now.date, -1) ? 'Yesterday' : null;
  return h`${head('Jobs and notices', { acts: h`<button class="btn" data-form="job" data-date="${d < S.now.date ? S.now.date : d}">Add a job</button><button class="btn line" data-form="notice">Post a notice</button>`, nav: h`<div class="week"><button data-board="-1" aria-label="Day before" ${d <= addDays(S.now.date, -34) ? 'disabled' : ''}>${icon('left')}</button><div>${fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })}${name ? h`<br><span class="small soft">${name}</span>` : ''}</div><button data-board="1" aria-label="Day after" ${d >= addDays(S.now.date, 27) ? 'disabled' : ''}>${icon('right')}</button></div>` })}
  <div class="cols"><section class="panel"><h2>What needs doing</h2>${l.length ? h`${progress(l, d)}${l.map(j => jobRow(j, d))}` : h`<p>Nothing set for this day.</p>`}</section>
  <div>${shiftsPanel(d)}<section class="panel"><h2>Phone alerts</h2><p>${S.alerts.missed ? (S.alerts.grace ? `Sent ${plural(S.alerts.grace, 'minute')} after a missed deadline.` : 'Sent as soon as a deadline is missed.') : 'Off for missed jobs.'}</p><button class="link" data-page="alerts">Alert settings</button></section>${S.notices.length ? S.notices.map(noticePanel) : ''}</div></div>`;
}
// Who has started, how far through their jobs they are, and what they said when they finished.
function shiftsPanel(d) {
  const l = S.shifts.filter(s => s.date === d && s.user_id && !s.absent).sort(byTime), today = d === S.now.date;
  if (!l.length) return '';
  return h`<section class="panel"><h2>${today ? 'Who’s on today' : 'Who was on'}</h2>${l.map(s => {
    const jobs = jobsOn(d).filter(j => forShift(j, s)), left = jobs.filter(j => !tickOf(j, d)), late = s.started ? mins(s.started) - mins(s.start) : 0, over = d < S.now.date || (today && S.now.time >= s.end);
    const boss = S.staff.find(u => u.id === s.user_id)?.role === 'owner', [cls, label] = boss ? [null] : s.ended ? ['', `Finished ${t12(s.ended)}`] : s.started ? (over ? ['wait', 'Not signed out'] : ['ok', 'On shift']) : over ? ['bad', 'Never started'] : today && nowMin() > mins(s.start) + 5 ? ['bad', 'Not started'] : ['', today ? `From ${t12(s.start)}` : ''];
    return h`<div class="onshift">${ava(s.user_id, s.area)}<div><div class="name"><strong>${who(s.user_id)}${s.private ? icon('lock') : ''}</strong>${label ? h`<span class="tag ${cls}">${label}</span>` : ''}</div><p class="small soft">${AREAS[s.area]}, ${t12(s.start)} to ${t12(s.end)}${late > 5 ? h`. <span class="bad">${late < 60 ? plural(late, 'minute') : hrs(late)} late</span>` : ''}</p>
      ${jobs.length ? h`${segments(jobs, d)}<p class="small soft">${jobs.length - left.length} of ${plural(jobs.length, 'job')} done${left.length && (s.ended || over) ? h`. <span class="bad">Not done: ${left.map(j => j.title).join(', ')}</span>` : ''}</p>` : ''}${s.end_note ? h`<p class="said">${s.end_note}</p>` : ''}</div></div>`; })}</section>`;
}

/* ---------- the owner's assistant ---------- */
// Turns the assistant's plain text into paragraphs, lists and bold. Everything is escaped first.
function rich(text) {
  const bold = l => new Raw(esc(l).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')), out = [];
  for (const l of text.split('\n')) {
    const li = /^\s*(?:[-•*]|\d+[.)])\s+(.*)/.exec(l);
    if (li) { if (!Array.isArray(out.at(-1))) out.push([]); out.at(-1).push(bold(li[1])); } else if (l.trim()) out.push(bold(l));
  }
  return h`${out.map(x => Array.isArray(x) ? h`<ul>${x.map(i => h`<li>${i}</li>`)}</ul>` : h`<p>${x}</p>`)}`;
}
function planCard(p) {
  if (p.status === 'dismissed') return h`<p class="small soft planned">You left this one.</p>`;
  if (p.status === 'done') return h`<div class="plan done"><p><strong>${p.result}</strong></p><details><summary>See what was approved</summary><ul>${p.items.filter(i => i.kept).map(i => h`<li>${i.text}</li>`)}</ul></details></div>`;
  return h`<form class="plan" data-form-act="applyPlan" data-id="${p.id}"><h3>Ready for your OK</h3><p class="small soft">Nothing changes until you press the button. Untick anything you don’t want.</p>
    ${p.items.map((x, i) => h`<label class="tick"><input type="checkbox" name="k${i}" checked><span>${x.text}${x.more ? h`<span class="letter">${x.more}</span>` : ''}</span></label>`)}
    <p class="err" role="alert"></p><div class="acts"><button class="btn">${p.items.length === 1 ? 'Do this' : `Do all ${p.items.length}`}</button><button type="button" class="btn line" data-act="dismissPlan" data-id="${p.id}">Not now</button></div></form>`;
}
function askPage() {
  const a = S.ai, p = a.profile, hour = +S.now.time.slice(0, 2), plan = id => a.plans.find(x => x.id === id);
  const say = (m, extra) => h`<div class="msg ${m.role}">${m.role === 'user' ? h`<p>${m.text}</p>` : rich(m.text)}${extra}</div>`;
  const todo = [['holiday', 'I’m going away'], ['sick', 'Someone’s off sick'], ['brief', 'What needs my attention?'], ['week', 'How is this week going?']];
  const more = ['Plan next week’s rota and share the hours out fairly', 'Write a friendly notice about keeping phones away on shift', 'What are we spending the most on this month?'];
  return h`${head(`Good ${hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening'}${p.call_me ? `, ${p.call_me}` : ''}`)}
  <div class="askcols"><div>
    ${a.brief.length ? h`<details class="panel brief" ${a.chat.length || pending ? '' : 'open'}><summary><h2>Right now</h2><span class="tag bad">${a.brief.length}</span></summary>${a.brief.slice(0, 6).map(x => h`<button ${x.page ? h`data-page="${x.page}"` : h`data-tab="${x.tab}"`}><span>${x.text}</span>${chev}</button>`)}</details>` : h`<section class="panel"><p>Nothing needs you right now.</p></section>`}
    <div class="chat">${a.chat.map(m => say(m, m.plan_id && plan(m.plan_id) ? planCard(plan(m.plan_id)) : ''))}
      ${pending ? h`${say({ role: 'user', text: pending.q })}<div class="msg assistant working" role="status">${pending.step}<i></i></div>` : ''}<div id="chatend"></div></div>
    <div class="asks">${todo.map(([k, l]) => h`<button ${['holiday', 'sick'].includes(k) ? h`data-form="${k}"` : h`data-act="quick" data-kind="${k}"`}>${l}</button>`)}${a.on ? more.map(l => h`<button data-act="say">${l}</button>`) : ''}</div>
    ${a.on ? h`<form class="composer" data-form-act="ask"><textarea name="text" rows="2" maxlength="2000" aria-label="Ask or tell me anything about the shop" placeholder="Ask or tell me anything about the shop" required ${pending ? 'disabled' : ''}>${typed}</textarea><button class="btn" ${pending ? 'disabled' : ''}>Send</button><p class="err" role="alert"></p></form>`
      : api.demo ? h`<form class="panel" data-form-act="setKey"><h2>Switch on the AI</h2><p style="margin-bottom:12px">The buttons above work without it. To type your own questions, add your Claude API key. It stays in this tab, goes only to Anthropic, and is forgotten when you close the tab.</p><label>Claude API key<input name="key" type="password" autocomplete="off" spellcheck="false" required placeholder="sk-ant-"></label><p class="err" role="alert"></p><button class="btn">Switch on</button></form>`
      : h`<section class="panel"><h2>The AI isn’t switched on yet</h2><p>The buttons above still work. Typing your own questions needs an API key adding on the server.</p></section>`}
    ${a.chat.length ? h`<div class="acts" style="margin:12px 0"><button class="link" data-act="clearChat" data-sure="Tap again to clear">Clear chat</button>${api.demo && a.on ? h`<button class="link" data-act="forgetKey" style="margin-left:14px">Remove my key</button>` : ''}</div>` : ''}
  </div>
  <form class="panel" data-form-act="saveProfile"><h2>What I know about you</h2>${field('What should I call you?', 'call_me', 'text', p.call_me, h`maxlength="30"`)}${pick('Who’s in charge when you’re away?', 'in_charge', [['', 'Nobody set'], ...active().filter(u => u.role !== 'owner').map(u => [u.id, u.name])], p.in_charge)}<label>Things to remember<span class="hint">One on each line. I use these every time you ask me something.</span><textarea name="notes" rows="6" maxlength="3000">${p.notes}</textarea></label>${pick('How should I answer?', 'length', [['short', 'Short and to the point'], ['detail', 'With the reasons']], p.length)}<p class="err" role="alert"></p><button class="btn line">Save</button>
    <p class="small soft" style="margin-top:14px">I can see the rota, jobs, takings, invoices, dates, waste and the forecast. I can’t see phone numbers, passwords or the Post Office’s system, and I can’t pay anyone.</p></form></div>`;
}
const showEnd = () => $('#chatend')?.scrollIntoView({ block: 'center' });
async function sendAsk(q) {
  if (pending) return;
  pending = { q, step: 'Thinking' }; typed = ''; render(); showEnd();
  try { await api.ask(q, step => { if (!pending) return; pending.step = step; const w = $('.working'); if (w) w.firstChild.data = step; }); }
  catch (e) { typed = q; pending = null; await load(); const er = $('.composer .err'); if (er) er.textContent = e.message; else toast(e.message); return; }
  pending = null; await load(); showEnd();
}

/* ---------- on shift: the whole screen becomes the job list ---------- */
function timeLeft(j) {
  if (!j.due) return 'Today'; const m = mins(j.due) - nowMin();
  return m < 0 || S.now.time > j.due ? `Overdue. It was due by ${t12(j.due)}` : m === 0 ? 'Due now' : `By ${t12(j.due)}, ${m < 60 ? plural(m, 'minute') : hrs(m)} left`;
}
function shiftScreen(s) {
  const d = S.now.date, all = jobsOn(d).filter(j => forShift(j, s)), left = all.filter(j => !tickOf(j, d)), did = all.filter(j => tickOf(j, d));
  const over = jobsOn(d).filter(j => !j.user_id && j.area === s.area && !tickOf(j, d) && !all.includes(j) && j.due && mins(j.due) <= mins(s.start)), [first, ...rest] = left;
  const line = j => h`<button class="check" data-act="tickJob" data-id="${j.id}" aria-pressed="${!!tickOf(j, d)}"><i></i><span><strong>${j.title}</strong>${j.details && !tickOf(j, d) ? h`<br>${j.details}` : ''}<br><span class="small ${jobState(j, d) === 'missed' ? 'bad' : 'soft'}">${tickOf(j, d) ? `Done ${t12(tickOf(j, d).time)}${tickOf(j, d).user_id && tickOf(j, d).user_id !== S.me.id ? ` by ${who(tickOf(j, d).user_id)}` : ''}` : timeLeft(j)}</span></span></button>`;
  return h`${demoBar()}<div class="shift"><div class="bartop"><span><strong>${S.me.name}</strong>, ${AREAS[s.area]} until ${t12(s.end)}</span><span class="small">Started ${t12(s.started)}</span></div>
    <h1>Put your phone away</h1><p class="lead">Get these jobs done. Only pick it up to tick one off or scan something.</p>
    ${all.length ? h`<p class="count"><strong>${did.length} of ${all.length}</strong> done</p>${segments(all, d)}` : ''}
    <div class="shiftcols"><div>${first ? h`<section class="nextjob ${jobState(first, d)}"><h2>Do this next</h2><p class="what">${first.title}</p>${first.details ? h`<p class="how">${first.details}</p>` : ''}<p class="by">${timeLeft(first)}</p><button class="btn" data-act="tickJob" data-id="${first.id}">I’ve done this</button></section>`
      : h`<section class="nextjob"><h2>${all.length ? 'All your jobs are done' : 'No jobs set for this shift'}</h2><p class="how">Look after customers and keep the ${s.area === 'po' ? 'counter' : 'shelves'} tidy until ${t12(s.end)}.</p></section>`}
      ${rest.length ? h`<section class="card"><h2>After that</h2>${rest.map(line)}</section>` : ''}</div>
    <div>${over.length ? h`<section class="card"><h2>Left over from earlier</h2>${over.map(line)}</section>` : ''}
      ${S.dates.length ? h`<section class="card"><h2>Check these dates</h2>${S.dates.map(dateRow)}</section>` : ''}
      <section class="card"><h2>Out of date, damaged or going off soon?</h2><p>Scan it so it’s counted.</p><button class="btn" data-form="stock" style="margin:12px 0 4px">Scan a barcode</button>${S.waste.map(wasteRow)}</section>
      ${did.length ? h`<section class="card"><h2>Done</h2>${did.map(line)}</section>` : ''}
      ${S.notices[0] ? h`<section class="card"><h2>${S.notices[0].title}</h2><p style="white-space:pre-line">${S.notices[0].body}</p></section>` : ''}</div></div>
    ${S.now.time >= s.end ? h`<p style="margin:6px 0 4px">Your shift ended at ${t12(s.end)}. Finish it before you go.</p>` : ''}<button class="btn line finish" data-form="finish" data-id="${s.id}">Finish shift</button></div>`;
}
// The shop shutter comes down, the screen changes behind it, and it rolls back up.
async function shutter(change) {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return change();
  const el = document.createElement('div'); el.className = 'shutter'; el.setAttribute('aria-hidden', 'true'); document.body.append(el);
  const roll = (from, to, ms) => el.animate([{ transform: `translateY(${from})` }, { transform: `translateY(${to})` }], { duration: ms, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'forwards' }).finished;
  try { await roll('-101%', '0', 420); await change(); scrollTo(0, 0); await roll('0', '-101%', 620); } finally { el.remove(); }
}

/* ---------- dates, waste, recalls and weather ---------- */
const dateTag = x => { const n = x.date < S.now.date ? 'Past it' : x.date === S.now.date ? 'Today' : x.date === addDays(S.now.date, 1) ? 'Tomorrow' : day(x.date); return h`<span class="tag ${x.date < S.now.date ? 'bad' : x.date === S.now.date ? 'wait' : ''}">${n}</span>`; };
const dateRow = x => { const over = x.date < S.now.date && x.kind === 'use_by', says = `${x.kind === 'use_by' ? 'Use by' : 'Best before'} ${day(x.date)}`;
  return h`<div class="row"><div><strong>${x.qty} × ${x.name}</strong><br><span class="small ${over ? 'bad' : 'soft'}">${says}${over ? '. It can’t be sold' : ''}</span></div>${dateTag(x)}<button class="link" data-form="date" data-id="${x.id}" aria-label="Check ${x.name}">Check</button></div>`; };
const wasteRow = w => h`<div class="row"><div>${w.qty} × ${w.name}<br><span class="small soft">${own() ? `${w.date === S.now.date ? 'Today' : day(w.date)}, ${t12(w.time)}, ${who(w.user_id)}. ` : 'Thrown away. '}${w.reason}</span></div>${own() ? h`<span class="num">${w.cost_pence == null ? 'No cost' : gbp(w.cost_pence * w.qty)}</span>` : ''}<button class="link" data-act="undoWaste" data-id="${w.id}" data-sure="Tap again">${own() ? 'Remove' : 'Undo'}</button></div>`;
// One line each until it's opened.
function recallCard(r) {
  const job = r.job_id && S.jobs.find(j => j.id === r.job_id), t = job && tickOf(job, job.date);
  const status = r.status === 'job' ? (t ? `Checked by ${who(t.user_id)}, ${t12(t.time)}` : job ? `On the jobs list for ${job.date === S.now.date ? 'today' : day(job.date)}, by ${t12(job.due)}` : 'The job was deleted') : r.status === 'clear' ? 'Not sold here' : r.status === 'new' && r.match ? 'You may sell this' : '';
  return h`<details class="recall"><summary><span><strong>${r.title}</strong><br><span class="small soft">${day(r.created)}${status ? `. ${status}` : ''}</span></span></summary><p>${r.why}</p>${r.products.length ? h`<ul>${r.products.map(p => h`<li><strong>${p.name}</strong>${p.size ? `, ${p.size}` : ''}${p.lots ? h`<br><span class="small">${p.lots}</span>` : ''}</li>`)}</ul>` : ''}${r.status === 'new' && r.match ? h`<p>${r.match}.</p>` : ''}
    <div class="acts">${r.status === 'new' ? h`<button class="btn line" data-act="answerRecall" data-id="${r.id}" data-ok="1">Get it checked</button><button class="btn line" data-act="answerRecall" data-id="${r.id}">We don’t sell it</button>` : ''}${r.url ? h`<a class="link" href="${r.url}" target="_blank" rel="noopener">Official notice</a>` : ''}</div></details>`;
}
const CLOUD = 'M7 14.500h10.500a3.800 3.800 0 0 0 .4-7.500 5.800 5.800 0 0 0-11.200-.7A4.200 4.200 0 0 0 7 14.500z';
const SKY = {
  sun: ['Sunny', 'M12 7.500a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9zM12 2v2.500M12 19.500V22M2 12h2.500M19.500 12H22M5 5l1.700 1.700M17.300 17.300L19 19M19 5l-1.700 1.700M6.700 17.300L5 19'],
  mixed: ['Sun and cloud', 'M8 4V2.500M3.800 6.200L2.700 5.100M2.500 10H1M12.200 6.200l1.100-1.100M5 12.500a3.600 3.600 0 1 1 6-3.900M8 20h9.500a3.500 3.500 0 0 0 .4-7 5 5 0 0 0-9.600-.8A3.900 3.900 0 0 0 8 20z'],
  cloud: ['Cloudy', 'M7 18.500h10.500a4 4 0 0 0 .4-8 6 6 0 0 0-11.500-.9A4.500 4.500 0 0 0 7 18.500z'],
  rain: ['Rain', CLOUD + 'M8 18l-1 3M12.500 18l-1 3M17 18l-1 3'], snow: ['Snow', CLOUD + 'M7.500 18.500h.01M12 18.500h.01M16.500 18.500h.01M9.700 21.500h.01M14.200 21.500h.01'],
  storm: ['Thunder', CLOUD + 'M13 11l-3 5h4l-3 5.500'], fog: ['Fog', 'M7 13h10.500a3.800 3.800 0 0 0 .4-7.500 5.800 5.800 0 0 0-11.200-.7A4.200 4.200 0 0 0 7 13zM4 17h16M7 20.500h10'],
};
const skyTips = () => own() ? weatherTips(S.weather, S.alerts, S.now.date).map(t => ({ ...t, order: ['hot', 'snow', 'frost'].includes(t.kind) ? orderBefore(S.jobs, S.now.date, t.from) : null, added: S.jobs.some(j => j.title === t.job && (j.until || j.date) >= S.now.date) })) : [];
function weatherPanel() {
  const w = S.weather, tips = skyTips(); if (!w) return '';
  return h`<section class="panel"><h2>Weather at the shop</h2><div class="sky">${w.days.filter(d => d.date >= S.now.date).slice(0, 6).map(d => h`<div class="${tips.some(t => d.date >= t.from && d.date <= t.to) ? 'mark' : ''}"><span>${d.date === S.now.date ? 'Today' : fmt(d.date, { weekday: 'short' })}</span><svg viewBox="0 0 24 24" role="img" aria-label="${SKY[d.look][0]}"><path d="${SKY[d.look][1]}"/></svg><strong>${d.max}°</strong><span class="soft">${d.min}°</span></div>`)}</div>
    ${tips.map(t => h`<div class="row"><div><strong>${t.title}</strong><br>${t.tip}${t.order ? ` Your next order is ${t.order === S.now.date ? 'today' : day(t.order)}.` : ''}</div>${t.added ? h`<span class="tag">Job added</span>` : h`<button class="link" data-form="job" data-tip="${t.kind}">Add a job</button>`}</div>`)}
    <p class="small soft credit">${w.sample ? 'A made-up forecast, to show how it works.' : h`Forecast from <a href="https://www.met.no/en" target="_blank" rel="noopener">MET Norway</a>.`}${api.demo ? h` <button class="link" data-act="hotWeek">${w.sample === 'hot' ? 'Back to this week' : 'Show a hot weekend'}</button>` : ''}</p></section>`;
}
function stockPage() {
  const wk = mondayOf(S.now.date), now = S.waste.filter(w => w.date >= wk), last = S.waste.filter(w => w.date >= addDays(wk, -7) && w.date < wk), cost = l => sum(l, w => (w.cost_pence || 0) * w.qty);
  const by = {}; for (const w of S.waste.filter(w => w.date >= addDays(S.now.date, -28))) { const k = by[w.name] ??= { name: w.name, qty: 0, cost: 0 }; k.qty += w.qty; k.cost += (w.cost_pence || 0) * w.qty; }
  const top = Object.values(by).sort((a, b) => b.cost - a.cost || b.qty - a.qty).slice(0, 5), blank = S.products.filter(p => p.cost_pence == null).length, checked = r => { const j = S.jobs.find(j => j.id === r.job_id); return !j || tickOf(j, j.date); }, fresh = S.recalls.filter(r => r.status === 'new'), doing = S.recalls.filter(r => r.status === 'job' && !checked(r)), rest = S.recalls.filter(r => !fresh.includes(r) && !doing.includes(r));
  return h`<div class="cols"><div>
    <section class="panel"><h2>Dates to check</h2>${S.dates.length ? S.dates.map(dateRow) : h`<p>Nothing on the list. Staff add dates by scanning while they’re on shift.</p>`}</section>
    <section class="panel"><h2>Thrown away</h2><dl class="figs"><div><dt>This week</dt><dd>${gbp(cost(now))}</dd></div><div><dt>Last week</dt><dd>${gbp(cost(last))}</dd></div></dl>${blank ? h`<p class="small soft">${plural(blank, 'product')} ${blank === 1 ? 'has' : 'have'} no cost set, so the real figure could be higher.</p>` : ''}
      ${top.length ? h`<h3 style="margin-top:14px">Most in the last four weeks</h3>${top.map(k => h`<div class="row"><div>${k.name}<br><span class="small soft">${k.qty} thrown away</span></div><span class="num">${k.cost ? gbp(k.cost) : 'No cost'}</span></div>`)}` : h`<p style="margin-top:8px">Nothing logged yet.</p>`}${S.waste.length ? h`<details class="fold"><summary>Everything logged</summary>${S.waste.slice(0, 60).map(wasteRow)}</details>` : ''}</section></div>
  <div><section class="panel"><h2>Food recalls</h2>${fresh.length || doing.length ? [...fresh, ...doing].map(recallCard) : h`<p>No new recalls to answer.</p>`}${rest.length ? h`<details class="fold"><summary>Earlier recalls</summary>${rest.map(recallCard)}</details>` : ''}<p class="small soft credit">From the Food Standards Agency, under the <a href="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/" target="_blank" rel="noopener">Open Government Licence v3.0</a>. Your suppliers may tell you about others.</p></section>
    <section class="panel"><h2>Products</h2>${S.products.length ? h`<p class="soft">Set what each one costs you, so waste shows in pounds.</p>${S.products.slice().sort((a, b) => (a.cost_pence != null) - (b.cost_pence != null)).slice(0, 200).map(p => h`<div class="row"><div>${p.name}${p.barcode ? h`<br><span class="small soft num">${p.barcode}</span>` : ''}</div><button class="link" data-form="product" data-id="${p.id}">${p.cost_pence == null ? 'Set cost' : gbp(p.cost_pence)}</button></div>`)}` : h`<p>Products are added the first time they’re scanned.</p>`}</section></div></div>`;
}
const stepper = (label, name, value, max, hint, min = 1) => h`<div class="step"><label for="step-${name}">${label}${hint && h`<span class="hint">${hint}</span>`}</label><div><button type="button" data-act="step" data-by="-1" aria-label="One fewer">−</button><input id="step-${name}" name="${name}" type="number" inputmode="numeric" min="${min}" max="${max}" value="${value}" required><button type="button" data-act="step" data-by="1" aria-label="One more">+</button></div></div>`;
// Uses the browser's secure random numbers.
const newPass = () => easyPassword(n => { const a = new Uint32Array(1); do crypto.getRandomValues(a); while (a[0] >= 4294967296 - 4294967296 % n); return a[0] % n; });
const stopCamera = () => { camera?.stop(); camera = null; };
async function lookup(v) {
  v = v.trim(); const code = goodBarcode(v);
  if (!v) throw new Error('Enter the number, or what it is.');
  if (!code && /^[\d\s-]{5,}$/.test(v)) throw new Error('That barcode number isn’t right. Check it and try again.');
  const from = $('#sheet form'), p = code ? await api.product(code) : { barcode: '', name: v, known: false };
  if (from.isConnected) { lastScan = p.barcode; FORMS.scanned(p); } // unless it was closed while looking
}

const noticePanel = n => n && h`<section class="panel"><h2>${n.title}</h2><p style="white-space:pre-line">${n.body}</p><div class="row" style="padding-bottom:0"><div class="small soft">Posted ${day(n.date)}</div>${own() ? h`<button class="link" data-form="notice" data-id="${n.id}">Edit</button>` : ''}</div></section>`;
const nowMin = () => mins(S.now.time);
const onNow = a => S.shifts.filter(s => s.date === S.now.date && s.area === a && s.user_id && !s.absent && mins(s.start) <= nowMin() && mins(s.end) > nowMin());

function myToday() {
  const mineToday = S.shifts.filter(s => s.user_id === S.me.id && s.date === S.now.date && !s.absent).sort(byTime);
  const now = openShift() || mineToday.find(s => !s.ended && (api.demo || S.now.time < s.end));
  const next = now || S.shifts.filter(s => s.user_id === S.me.id && !s.absent && s.date > S.now.date).sort(byTime)[0], ended = mineToday.filter(s => s.ended).pop();
  const ready = now && (api.demo || nowMin() >= mins(now.start) - 30);
  const mates = next ? S.shifts.filter(s => s.date === next.date && s.user_id && s.user_id !== S.me.id).sort(byTime) : [];
  const label = next && (next.date === S.now.date ? 'Today' : next.date === addDays(S.now.date, 1) ? 'Tomorrow' : day(next.date));
  return h`${head(`Hello ${S.me.name}`, { sub: fmt(S.now.date, { weekday: 'long', day: 'numeric', month: 'long' }) })}
  ${ended && !now ? h`<div class="panel row finished"><div>You finished at ${t12(ended.ended)}.</div>${api.demo || S.now.time < ended.end ? h`<button class="link" data-act="startShift" data-id="${ended.id}">Go back on shift</button>` : ''}</div>` : ''}
  <div class="cols"><div>${next ? h`<section class="ticket ${next.area}"><p class="band">${label}<span>${AREAS[next.area]}</span></p><p class="when num">${t12(next.start)} to ${t12(next.end)}</p>
    <p>${hrs(worked(next))} paid${next.break_min ? `, ${next.break_min} minute break` : ''}${next.private ? '. Only you and the owner can see this shift' : ''}</p>${next.note && h`<p>${next.note}</p>`}${ready ? h`<button class="btn start" data-act="startShift" data-id="${now.id}">Start shift</button><p class="small">You’ll only see your jobs until you finish.</p>` : now ? h`<p class="small">You can start from ${t12(toTime(Math.max(0, mins(now.start) - 30)))}.</p>` : ''}</section>
    ${next.date !== S.now.date ? jobsPanel() : ''}${jobsPanel(next.date)}</div><div>${S.see === 'mine' ? '' : h`<section class="panel"><h2>${next.date === S.now.date ? 'On with you today' : `On with you ${label.toLowerCase() === 'tomorrow' ? 'tomorrow' : `on ${label}`}`}</h2>${mates.length ? mates.map(mateRow) : h`<p>Nobody else is down for that day yet.</p>`}</section>`}`
    : h`<section class="panel"><h2>No shifts coming up</h2><p>Your next shift will show here once the rota is published.</p></section>${jobsPanel()}</div><div>`}${coverPanel(true)}${noticePanel(S.notices[0])}</div></div>`;
}
const mateRow = s => h`<div class="row mate">${ava(s.user_id, s.area)}<div><strong>${who(s.user_id)}</strong><br><span class="small soft">${AREAS[s.area]}</span></div><span class="num">${t12(s.start)} to ${t12(s.end)}</span></div>`;
function ownerToday() {
  const d = S.now.date, needs = [], add = (text, kind, go) => needs.push({ text, kind, go }), nice = l => l.length > 2 ? `${l.slice(0, 2).join(', ')} and ${l.length - 2} more` : l.join(' and ');
  const TO = { rota: h`data-tab="rota"`, jobs: h`data-tab="board"`, requests: h`data-tab="requests"`, invoices: h`data-tab="money" data-sub="invoices"`, stock: h`data-page="stock"`, records: h`data-page="records"` };
  for (const a in AREAS) for (const [x, y] of gaps(S.shifts.filter(s => s.date === d && s.area === a), openAt(a, d))) if (y > nowMin()) add(`${AREAS[a]} has nobody on from ${t12(toTime(x))} to ${t12(toTime(y))}`, 'bad', TO.rota);
  for (const j of jobsOn(d)) {
    if (jobState(j, d) === 'missed') add(`${j.title}: not done by ${t12(j.due)}`, 'bad', TO.jobs);
    else if (j.user_id && !tickOf(j, d) && !shiftsOn(j.user_id, d).length) add(`${j.title} is down for ${who(j.user_id)}, who isn’t working today`, 'soon', TO.jobs);
  }
  const gone = S.dates.filter(x => x.date < d); if (gone.length) add(`Past the date: ${nice(gone.map(x => x.name))}`, 'bad', TO.stock);
  const n = pendingCount(), nw = addDays(mondayOf(d), 7), till = S.takings[0], late = S.invoices.filter(i => !i.paid && i.due_date && i.due_date <= addDays(d, 7)), recalls = S.recalls.filter(r => r.status === 'new');
  if (n) add(`${plural(n, 'request')} from staff`, 'soon', TO.requests);
  if (!S.published.includes(nw)) add('Next week’s rota isn’t published', 'soon', TO.rota);
  if (late.length) add(`${plural(late.length, 'invoice')} to pay by ${day(addDays(d, 7))}, ${gbp(late.reduce((n, i) => n + i.total, 0))}`, 'soon', TO.invoices);
  for (const r of S.records) if (r.expiry_date && r.expiry_date <= addDays(d, 30) && S.staff.find(u => u.id === r.user_id)?.active) add(`${who(r.user_id)}’s ${r.title.toLowerCase()} ${r.expiry_date < d ? 'ran out' : 'runs out'} ${day(r.expiry_date)}`, 'soon', TO.records);
  if (recalls.length) add(`${plural(recalls.length, 'food recall')} to look at${recalls.some(r => r.match) ? '. You may sell one of them' : ''}`, '', TO.stock);
  return h`${head(fmt(d, { weekday: 'long', day: 'numeric', month: 'long' }), { acts: h`<button class="btn" data-form="shift" data-date="${d}" data-area="shop">Add a shift</button><button class="btn line" data-form="job" data-date="${d}">Add a job</button>` })}
  <div class="cols"><div>${needs.length ? h`<section class="panel"><h2>Needs you</h2>${needs.map(x => h`<button class="need ${x.kind}" ${x.go}><i></i><span>${x.text}</span>${chev}</button>`)}</section>` : h`<section class="panel"><h2>Nothing needs you</h2><p>No requests, missed jobs or bills due this week.</p></section>`}
    ${shiftsPanel(d) || h`<section class="panel"><h2>Who’s on today</h2><p>Nobody is on the rota today.</p></section>`}
    <section class="panel"><h2>Last takings</h2>${till ? tillRow(till) : h`<p>No takings yet.</p>`}<button class="btn line" data-form="takings" style="margin-top:8px">Add takings</button></section></div>
  <div>${jobsPanel()}${weatherPanel()}${noticePanel(S.notices[0])}</div></div>`;
}

/* ---------- rota ---------- */
const weekBar = () => h`<div class="week"><button data-week="-7" aria-label="Week before">${icon('left')}</button><div>${fmt(S.week, { day: 'numeric', month: 'short' })} to ${fmt(addDays(S.week, 6), { day: 'numeric', month: 'short' })}${S.week === mondayOf(S.now.date) ? h`<br><span class="small">This week</span>` : ''}</div><button data-week="7" aria-label="Week after">${icon('right')}</button></div>`;
function counter(d, a) {
  const open = openAt(a, d), list = S.shifts.filter(s => s.date === d && s.area === a).sort(byTime);
  const all = [...S.hours.shop, ...S.hours.po].filter(Boolean), dayShifts = S.shifts.filter(s => s.date === d);
  const lo = Math.floor(Math.min(...all.map(o => mins(o[0])), ...dayShifts.map(s => mins(s.start)), 1200) / 60) * 60;
  const hi = Math.ceil(Math.max(...all.map(o => mins(o[1])), ...dayShifts.map(s => mins(s.end)), lo + 60) / 60) * 60;
  const pc = m => (m - lo) / (hi - lo) * 100, pos = (x, y) => h`style="margin-left:${pc(x)}%;width:${pc(y) - pc(x)}%"`;
  const ticks = []; for (let m = Math.ceil(lo / 180) * 180; m < hi; m += 180) ticks.push(m);
  return h`<section class="counter ${a}"><header><h3>${AREAS[a]} <span style="font-weight:600">${open ? `${t12(open[0])} to ${t12(open[1])}` : 'closed'}</span></h3>${own() ? h`<button data-form="shift" data-date="${d}" data-area="${a}">${icon('plus')}Add</button>` : ''}</header>
  ${list.length || open ? h`<div class="track">${ticks.map(m => h`<span class="hr" style="left:${pc(m)}%">${t12(toTime(m))}</span>`)}
    ${list.map(s => { const wide = pc(mins(s.end)) - pc(mins(s.start)) > 30;
      return h`<button class="bar ${s.user_id ? '' : 'open'} ${s.user_id === S.me.id ? 'me' : ''} ${s.absent ? 'absent' : ''}" data-form="${own() ? 'shift' : 'view'}" data-id="${s.id}" aria-label="${s.user_id ? who(s.user_id) : 'Needs cover'}, ${s.start} to ${s.end}" ${pos(mins(s.start), mins(s.end))}><b>${s.user_id ? who(s.user_id) : 'Cover'}${s.private && own() ? icon('lock') : ''}</b><span class="num">${wide ? `${t12(s.start)} to ${t12(s.end)}` : `${t12(s.start).replace(/[ap]m/, '')}–${t12(s.end).replace(/[ap]m/, '')}`}</span></button>`; })}
    ${gaps(list, open).map(([x, y]) => h`<div class="gap" ${pos(x, y)} title="Nobody on from ${toTime(x)} to ${toTime(y)}">${pc(y) - pc(x) > 24 ? 'Nobody on' : ''}</div>`)}</div>` : h`<p class="none soft">Closed, and nobody is on the rota.</p>`}</section>`;
}
function rota() {
  const pub = S.published.includes(S.week), days = weekDays(S.week), any = S.shifts.some(s => inWeek(s.date));
  const warn = own() ? restWarnings(S.shifts, S.week).map(w => w.kind === 'long' ? `${who(w.user_id)} is down for ${hrs(w.mins)} this week, which is over 48.` : `${who(w.user_id)} only has ${hrs(w.mins)} off before ${day(w.date)}. The usual minimum is 11.`) : [];
  const mine = S.shifts.filter(s => s.user_id === S.me.id && inWeek(s.date)).sort(byTime);
  // Staff get their own week. The owner, or staff who are allowed to see everything, get the full rota.
  if (!own() && (S.see !== 'all' || mineOnly)) return h`${head('Your week', { acts: h`${S.see === 'all' ? viewSeg() : ''}<button class="btn line" data-form="calendar">Add to my calendar</button>`, nav: weekBar() })}${pub ? myWeek(days) : notYet}`;
  return h`${head('Rota', { sub: own() ? (pub ? 'Published. Staff can see their shifts.' : 'Draft. Staff can’t see this week yet.') : '', acts: own() ? h`<button class="btn" data-form="shift" data-date="${picked}" data-area="shop">Add a shift</button>${any ? '' : h`<button class="btn line" data-act="copyWeek">Copy last week</button>`}<button class="btn line" data-act="publish">${pub ? 'Hide from staff' : 'Publish week'}</button>` : viewSeg(), nav: weekBar() })}
  ${warn.length ? h`<section class="panel">${warn.map(w => h`<div class="need soon"><i></i><span>${w}</span></div>`)}</section>` : ''}
  ${!own() && !pub ? notYet : h`<div class="days">${days.map(d => h`<button data-day="${d}" class="${d === S.now.date ? 'today' : ''}" aria-pressed="${d === picked}" aria-label="${day(d)}">${DAYS[dow(d)].slice(0, 3)}<strong>${+d.slice(8)}</strong>${own() && Object.keys(AREAS).some(a => gaps(S.shifts.filter(s => s.date === d && s.area === a), openAt(a, d)).length) ? h`<i title="Has gaps"></i>` : ''}</button>`)}</div>
    ${weekGrid(days)}<h2 class="wide dayname">${fmt(picked, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>${offOn(picked)}<div class="cols">${counter(picked, 'shop')}${counter(picked, 'po')}</div>
    ${own() ? h`<p class="seen">${icon('eye')}<span>${SEE[S.see][1]} <button class="link" data-page="privacy">Change this</button></span></p>` : ''}`}`;
}
const notYet = h`<section class="panel"><h2>Not published yet</h2><p>This week will show here when the rota is ready.</p></section>`;
const viewSeg = () => h`<div class="seg"><button data-act="mine" data-on="" aria-pressed="${!mineOnly}">Everyone</button><button data-act="mine" data-on="1" aria-pressed="${mineOnly}">Just me</button></div>`;
const SEE = {
  day: ['Only on days they’re working', 'Staff only see who else is on for days they’re working.'],
  mine: ['Never', 'Staff only ever see their own shifts.'],
  all: ['Always', 'Staff can see the whole rota.'],
};
// Day by day: your shift and who you're with. On other days, just any shifts that need someone.
function myWeek(days) {
  const l = S.shifts.filter(s => s.user_id === S.me.id && inWeek(s.date)), any = days.some(d => toTake(d).length);
  return h`<section class="panel weeklist">${days.map(d => {
    const mine = shiftsOn(S.me.id, d), mates = mine.length ? S.shifts.filter(s => s.date === d && s.user_id && s.user_id !== S.me.id).sort(byTime) : [], need = toTake(d), sp = special(d), shut = !openAt('shop', d) && !openAt('po', d);
    return h`<div class="dayrow ${mine.length ? 'on' : ''} ${d === S.now.date ? 'today' : ''}"><div class="date"><span>${DAYS[dow(d)].slice(0, 3)}</span><strong>${+d.slice(8)}</strong></div><div>
      ${mine.map(s => h`<button class="myshift ${s.area}" data-form="view" data-id="${s.id}"><strong class="num">${t12(s.start)} to ${t12(s.end)}</strong><span>${AREAS[s.area]}${s.private ? h`${icon('lock')}Only you and the owner see this` : ''}</span></button>`)}
      ${mates.length ? h`<ul class="mates">${mates.map(s => h`<li>${ava(s.user_id, s.area)}<span>${who(s.user_id)}</span><span class="small soft num">${t12(s.start)} to ${t12(s.end)}</span></li>`)}</ul>` : ''}
      ${mine.length ? '' : h`<p class="soft">${sp ? `${sp.label}. ` : ''}${shut ? 'Closed' : 'Not working'}</p>`}${need.filter(x => !x.why || !mine.length).map(x => h`<div class="needs">${takeRow(x)}</div>`)}</div></div>`; })}
    <div class="row total"><strong>Paid hours</strong><strong class="num">${hrs(total(l))}</strong></div></section>
    ${S.see === 'all' ? '' : h`<p class="seen">${icon('eye')}<span>${S.see === 'day' ? `You see who’s on for days you’re working.${any ? ' Take a shift and you’ll see who’s on once the owner says yes.' : ''}` : 'You only see your own shifts here.'}</span></p>`}`;
}
// The whole week at once, for laptops. Phones get the day buttons instead.
function weekGrid(days) {
  const people = S.staff.filter(u => S.shifts.some(s => s.user_id === u.id && inWeek(s.date)) || (own() && u.active)).sort((a, b) => (b.id === S.me.id && !own()) - (a.id === S.me.id && !own()) || a.name.localeCompare(b.name));
  const chip = s => h`<button class="chip ${s.area} ${s.user_id ? '' : 'open'} ${s.absent ? 'absent' : ''}" data-form="${own() ? 'shift' : 'view'}" data-id="${s.id}" title="${AREAS[s.area]}${s.private ? ', private' : ''}">${t12(s.start)}–<wbr>${t12(s.end)}${s.private && own() ? icon('lock') : ''}</button>`;
  const cells = id => days.map(d => { const l = S.shifts.filter(s => s.user_id === id && s.date === d).sort(byTime), off = own() && id && S.timeoff.find(t => t.user_id === id && t.status === 'approved' && t.from_date <= d && t.to_date >= d);
    return h`<td class="${d === picked ? 'on' : ''}">${l.map(chip)}${off ? h`<span class="tag">${off.kind}</span>` : own() && !l.length ? h`<button class="add" data-form="shift" data-date="${d}" data-area="shop" data-user="${id ?? ''}" aria-label="Add shift, ${id ? who(id) : 'needs cover'}, ${day(d)}">+</button>` : ''}</td>`; });
  const cover = S.shifts.some(s => !s.user_id && inWeek(s.date));
  return h`<table class="grid wide"><thead><tr><th scope="col"><span class="chip shop">Shop</span> <span class="chip po">Post Office</span></th>${days.map(d => { const gap = own() && Object.keys(AREAS).some(a => gaps(S.shifts.filter(s => s.date === d && s.area === a), openAt(a, d)).length);
    return h`<th scope="col"><button data-day="${d}" aria-pressed="${d === picked}">${fmt(d, { weekday: 'short' })} ${+d.slice(8)}${d === S.now.date ? h`<span class="small"> today</span>` : ''}${special(d) ? h`<br><span class="small">${special(d).label}</span>` : ''}${gap ? h`<br><span class="small" style="color:var(--post-dark)">Has gaps</span>` : ''}</button></th>`; })}</tr></thead><tbody>
    ${cover ? h`<tr><th scope="row">Needs cover</th>${cells(null)}</tr>` : ''}${people.map(u => h`<tr class="${u.id === S.me.id && !own() ? 'mine' : ''}"><th scope="row"><strong>${u.name}</strong><br><span class="small soft num">${hrs(total(S.shifts.filter(s => s.user_id === u.id && inWeek(s.date))))}</span></th>${cells(u.id)}</tr>`)}</tbody></table>`;
}
const offOn = d => { const sp = special(d), l = own() ? S.timeoff.filter(t => t.status === 'approved' && t.from_date <= d && t.to_date >= d) : []; return h`${sp ? h`<p style="margin-bottom:12px"><span class="tag wait">${sp.label}</span> Special opening hours</p>` : ''}${l.length ? h`<p style="margin-bottom:12px"><strong>Off:</strong> ${l.map(t => who(t.user_id)).join(', ')}</p>` : ''}`; };
const shiftRow = s => h`<div class="row"><div><strong>${day(s.date)}</strong><br><span class="num">${t12(s.start)} to ${t12(s.end)}</span></div><span class="tag ${s.area}">${AREAS[s.area]}</span>${s.date + s.start > S.now.date + S.now.time && !S.swaps.some(w => w.shift_id === s.id) ? h`<button class="link" data-act="offerShift" data-shift="${s.id}">Offer it</button>` : ''}</div>`;

/* ---------- requests and leave ---------- */
const STATUS = { pending: ['wait', 'Waiting'], approved: ['ok', 'Approved'], declined: ['bad', 'Declined'], cancelled: ['', 'Cancelled'] };
const tag = s => h`<span class="tag ${STATUS[s][0]}">${STATUS[s][1]}</span>`;
function leave(u) {
  const y = leaveYear(S.now.date, S.leave_start), l = S.timeoff.filter(t => t.user_id === u.id && t.kind === 'Holiday' && leaveYear(t.from_date, S.leave_start) === y);
  const add = st => l.filter(t => t.status === st).reduce((n, t) => n + t.days, 0);
  return { used: add('approved'), wait: add('pending'), all: u.holiday_days };
}
const leavePanel = u => { const l = leave(u); return l.all == null ? h`<p class="soft">No holiday allowance set yet.</p>` : h`<p><strong>${l.all - l.used} days left</strong> of ${l.all}${l.wait ? `, with ${l.wait} waiting` : ''}</p><div class="meter" aria-hidden="true"><i style="width:${Math.min(100, l.used / (l.all || 1) * 100)}%"></i><i style="width:${Math.min(100 - Math.min(100, l.used / (l.all || 1) * 100), l.wait / (l.all || 1) * 100)}%"></i></div>`; };
const shiftText = s => `${day(s.date)}, ${t12(s.start)} to ${t12(s.end)}, ${AREAS[s.area]}`;
function requests() {
  const wait = S.timeoff.filter(t => t.status === 'pending'), taken = S.swaps.filter(w => w.status === 'taken');
  if (own()) return h`${head('Time off and swaps', { acts: h`<button class="btn" data-form="timeoff">Add time off</button>` })}<div class="cols"><div>
    <section class="panel"><h2>Time off</h2>${wait.length ? wait.map(t => h`<div class="row" style="flex-wrap:wrap"><div style="flex-basis:100%"><strong>${who(t.user_id)}</strong>, ${t.kind.toLowerCase()}${t.days ? `, ${plural(t.days, 'day')}` : ''}<br>${range(t.from_date, t.to_date)}${t.reason && h`<br><span class="soft">${t.reason}</span>`}${clash(t)}</div><div class="acts"><button class="btn" data-form="approveOff" data-id="${t.id}">Approve</button><button class="btn line" data-act="decideTimeOff" data-id="${t.id}">Decline</button></div></div>`) : h`<p>Nothing waiting.</p>`}</section>
    <section class="panel"><h2>Shift swaps</h2>${taken.length ? taken.map(w => h`<div class="row" style="flex-wrap:wrap"><div style="flex-basis:100%"><strong>${who(w.to_user)}</strong> wants to ${w.from_user ? `take ${who(w.from_user)}’s shift` : 'cover this shift'}<br>${shiftText(shiftOf(w.shift_id))}</div><div class="acts"><button class="btn" data-act="decideSwap" data-id="${w.id}" data-ok="1">Approve</button><button class="btn line" data-act="decideSwap" data-id="${w.id}">Decline</button></div></div>`) : h`<p>Nothing waiting.</p>`}</section></div>
    <section class="panel"><h2>Coming up</h2>${(l => l.length ? l.map(t => h`<div class="row"><div><strong>${who(t.user_id)}</strong><br>${range(t.from_date, t.to_date)}, ${t.kind.toLowerCase()}</div><button class="link" data-act="cancelStaffTimeOff" data-id="${t.id}" data-sure="Tap to confirm">Cancel</button></div>`) : h`<p>No approved time off coming up.</p>`)(S.timeoff.filter(t => t.status === 'approved' && t.to_date >= S.now.date).sort((a, b) => a.from_date.localeCompare(b.from_date)))}</section></div>`;
  const my = S.swaps.filter(w => w.from_user === S.me.id || w.to_user === S.me.id);
  return h`${head('Time off and cover', { acts: h`<button class="btn" data-form="timeoff">Ask for time off</button>` })}<div class="cols"><div>
    <section class="panel"><h2>Holiday</h2>${leavePanel(S.me)}</section>
    <section class="panel"><h2>Your requests</h2>${S.timeoff.length ? S.timeoff.slice().reverse().slice(0, 12).map(t => h`<div class="row"><div><strong>${range(t.from_date, t.to_date)}</strong><br>${t.kind}${t.days ? `, ${plural(t.days, 'day')}` : ''}</div>${tag(t.status)}${t.status === 'pending' || (t.status === 'approved' && t.from_date > S.now.date) ? h`<button class="link" data-form="cancelOff" data-id="${t.id}">Cancel</button>` : ''}</div>`) : h`<p>You haven’t asked for any time off.</p>`}</section></div><div>
    ${coverPanel()}
    ${my.length ? h`<section class="panel"><h2>Your swaps</h2>${my.map(w => h`<div class="row"><div>${shiftText(shiftOf(w.shift_id))}<br><span class="soft">${w.status === 'open' ? 'Nobody has taken it yet, so it’s still yours' : w.to_user === S.me.id ? 'Waiting for the owner to approve' : `${w.to_user ? who(w.to_user) : 'Someone'} wants it. Waiting for the owner`}</span></div><button class="link" data-act="cancelOffer" data-id="${w.id}">Withdraw</button></div>`)}</section>` : ''}</div></div>`;
}
const clash = t => { const n = S.shifts.filter(s => s.user_id === t.user_id && s.date >= t.from_date && s.date <= t.to_date).length; return n ? h`<br><strong>${plural(n, 'shift')} would need cover</strong>` : ''; };

/* ---------- hours ---------- */
const done = s => s.date + s.end <= S.now.date + S.now.time;
function myHours() {
  const l = S.shifts.filter(s => s.user_id === S.me.id && inWeek(s.date)).sort(byTime), past = l.filter(done), ok = S.signoffs.some(x => x.week === S.week);
  return h`${head('Your hours', { sub: ok ? 'Approved by the owner.' : '', nav: weekBar() })}<section class="panel"><dl class="figs"><div><dt>Worked</dt><dd>${hrs(total(past))}</dd></div><div><dt>Still to do</dt><dd>${hrs(total(l) - total(past))}</dd></div></dl>
  ${l.length ? l.map(s => h`<div class="row"><div><strong>${day(s.date)}</strong><br>${t12(s.start)} to ${t12(s.end)}, ${AREAS[s.area]}</div>${s.absent ? h`<span class="tag bad">Not worked</span>` : h`<span class="num">${hrs(worked(s))}</span>`}</div>`) : h`<p>No shifts this week.</p>`}</section><p class="soft">Hours come from the rota, less breaks. If something is wrong, tell the owner so it can be corrected.</p>`;
}
function hoursRows() {
  return S.staff.map(u => { const l = S.shifts.filter(s => s.user_id === u.id && inWeek(s.date)).sort(byTime), so = S.signoffs.find(x => x.user_id === u.id && x.week === S.week), m = so ? so.mins : total(l), rate = so ? so.rate_pence : u.rate_pence;
    return { u, l, so, m, rate, pay: rate == null ? null : Math.round(m * rate / 60) }; }).filter(r => r.l.length);
}
function wagesView() {
  const rows = hoursRows(), ended = addDays(S.week, 6) < S.now.date;
  return h`  <section class="panel"><dl class="figs"><div><dt>Paid hours</dt><dd>${hrs(rows.reduce((n, r) => n + r.m, 0))}</dd></div><div><dt>Wages before tax</dt><dd>${gbp(rows.reduce((n, r) => n + (r.pay || 0), 0))}</dd></div></dl><p class="small soft">An estimate: hours times hourly rate. It leaves out holiday pay, tax and National Insurance.${rows.some(r => r.pay == null) ? ' Some staff have no rate set.' : ''}</p></section>
  <section class="panel">${rows.length ? rows.map(r => h`<div class="row" style="flex-wrap:wrap"><div><strong>${r.u.name}</strong><br><button class="link small" data-act="expand" data-id="${r.u.id}" aria-expanded="${hoursView === r.u.id}">${plural(r.l.length, 'shift')}</button></div><div class="num" style="text-align:right"><strong>${hrs(r.m)}</strong><br>${r.pay == null ? 'No rate' : gbp(r.pay)}</div>${r.so ? h`<span class="tag ok">Approved</span>` : ended ? h`<button class="btn line" data-act="approveHours" data-user="${r.u.id}">Approve</button>` : h`<span class="tag">In progress</span>`}
    ${hoursView === r.u.id ? h`<div style="flex-basis:100%">${r.l.map(s => h`<div class="row"><div>${day(s.date)}, ${t12(s.start)} to ${t12(s.end)}${s.absent ? h` <span class="tag bad">Not worked</span>` : ''}</div><button class="link" data-form="shift" data-id="${s.id}">Correct</button></div>`)}</div>` : ''}</div>`) : h`<p>No shifts this week.</p>`}</section>`;
}
function csv() {
  const cell = v => { v = String(v ?? ''); if (/^[=+\-@\t]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
  const text = [['Name', 'Week starting', 'Paid hours', 'Hourly rate', 'Wages before tax', 'Approved'], ...hoursRows().map(r => [r.u.name, S.week, (r.m / 60).toFixed(2), r.rate == null ? '' : (r.rate / 100).toFixed(2), r.pay == null ? '' : (r.pay / 100).toFixed(2), r.so ? 'Yes' : 'No'])].map(r => r.map(cell).join(',')).join('\r\n');
  if (api.demo) return navigator.clipboard.writeText(text).then(() => toast('Copied. Paste it into a spreadsheet'), () => toast('Your browser blocked copying'));
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + text], { type: 'text/csv' })); a.download = `hours-${S.week}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e3);
}

/* ---------- money ---------- */
const sum = (l, f) => l.reduce((n, x) => n + f(x), 0);
function money() {
  const tabs = [['takings', 'Takings'], ['invoices', 'Invoices'], ['wages', 'Wages']];
  return h`${head('Money', { acts: { takings: h`<button class="btn" data-form="takings">Add takings</button>`, invoices: h`<button class="btn" data-form="scan">Scan an invoice</button>`, wages: h`<button class="btn line" data-act="csv">${api.demo ? 'Copy for spreadsheet' : 'Download for payroll'}</button>` }[moneyTab], nav: moneyTab === 'invoices' ? '' : weekBar() })}
  <div class="seg tabseg">${tabs.map(([k, l]) => h`<button data-money="${k}" aria-pressed="${moneyTab === k}">${l}</button>`)}</div>${{ takings: takingsView, invoices: invoicesView, wages: wagesView }[moneyTab]()}`;
}
function takingsView() {
  const l = S.takings.filter(t => inWeek(t.date)), inv = S.invoices.filter(i => inWeek(i.date)), pay = sum(hoursRows(), r => r.pay || 0);
  const lines = [['Shop sales', t => t.sales], ['Lottery', t => t.lottery], ['Scratchcards', t => t.scratch], ['PayPoint', t => t.paypoint]];
  return h`<div class="cols"><div>
  <section class="panel"><dl class="figs"><div><dt>Taken</dt><dd>${gbp(sum(l, takenIn))}</dd></div><div><dt><i class="dot-cash"></i>Cash</dt><dd>${gbp(sum(l, cashTaken))}</dd></div><div><dt><i class="dot-card"></i>Card</dt><dd>${gbp(sum(l, t => t.card))}</dd></div></dl>
    ${lines.map(([n, f]) => h`<div class="row"><div>${n}</div><span class="num">${gbp(sum(l, f))}</span></div>`)}<div class="row"><div>Prizes paid out</div><span class="num">${gbp(-sum(l, t => t.prizes))}</span></div></section>
  <section class="panel"><h2>Going out this week</h2><div class="row"><div>Wages before tax</div><span class="num">${gbp(pay)}</span></div><div class="row"><div>${plural(inv.length, 'invoice')}</div><span class="num">${gbp(sum(inv, i => i.total))}</span></div><p class="small soft">Lottery and PayPoint money mostly belongs to them, so it isn’t shop income.</p></section></div>
  <section class="panel"><h2>Day by day</h2>${l.length ? l.map(tillRow) : h`<p>No takings for this week.</p>`}</section></div>`;
}
const invoiceRow = i => { const late = !i.paid && i.due_date && i.due_date < S.now.date;
  return h`<div class="row"><button data-form="invoice" data-id="${i.id}" class="open-inv"><strong>${i.supplier}</strong><br><span class="small soft">${[i.number, day(i.date), !i.paid && i.due_date && `pay by ${day(i.due_date)}`].filter(Boolean).join(', ')}</span>${(i.lines || []).map(x => h`<br><span class="small">${x}</span>`)}</button><div class="amount"><strong class="num">${gbp(i.total)}</strong>${i.paid ? h`<span class="tag">Paid</span>` : h`<button class="link" data-act="payInvoice" data-id="${i.id}" data-on="1" ${late ? h`style="color:var(--post-dark)"` : ''}>${late ? 'Late, mark paid' : 'Mark paid'}</button>`}</div></div>`; };
function invoicesView() {
  const owed = S.invoices.filter(i => !i.paid).sort((a, b) => (a.due_date || '9').localeCompare(b.due_date || '9')), month = S.now.date.slice(0, 7), by = {};
  for (const i of S.invoices) if (i.date.startsWith(month)) by[i.supplier] = (by[i.supplier] || 0) + i.total;
  return h`  <form class="panel" data-form-act="findInvoices"><label style="margin:0">Search invoices<span class="hint">Supplier, invoice number or a product on the invoice.</span></label><div style="display:flex;gap:8px"><input name="q" type="search" value="${query}" aria-label="Search invoices" required><button class="btn" style="margin-top:4px">Search</button></div><p class="err" role="alert"></p>
  ${found ? h`<div style="margin-top:12px">${found.length ? found.map(invoiceRow) : h`<p>Nothing found for “${query}”.</p>`}<button type="button" class="link" data-act="clearFind">Clear search</button></div>` : ''}</form>
  <div class="cols"><section class="panel"><h2>To pay: ${gbp(sum(owed, i => i.total))}</h2>${owed.length ? owed.map(invoiceRow) : h`<p>Everything is paid.</p>`}</section>
  <div><section class="panel"><h2>Spent in ${fmt(S.now.date, { month: 'long' })}</h2>${Object.keys(by).length ? Object.entries(by).sort((a, b) => b[1] - a[1]).map(([n, v]) => h`<div class="row"><div>${n}</div><span class="num">${gbp(v)}</span></div>`) : h`<p>No invoices this month.</p>`}</section>
  <section class="panel"><h2>Paid</h2>${(l => l.length ? l.map(invoiceRow) : h`<p>None yet.</p>`)(S.invoices.filter(i => i.paid).slice(0, 30))}</section></div></div>`;
}

/* ---------- more ---------- */
const tillTag = t => { const d = tillDifference(t); return h`<span class="tag ${d ? 'bad' : ''}">${d === 0 ? 'Till correct' : d > 0 ? gbp(d) + ' over' : gbp(-d) + ' short'}</span>`; };
const split = (t, max) => h`<span class="split" aria-hidden="true"><i class="dot-card" style="width:${t.card / max * 100}%"></i><i class="dot-cash" style="width:${cashTaken(t) / max * 100}%"></i></span>`;
const tillRow = (t, i, all) => h`<button class="row" data-form="takings" data-id="${t.id}" style="width:100%;text-align:left"><div><strong>${day(t.date)}</strong><br>${gbp(takenIn(t))} taken${Array.isArray(all) ? split(t, Math.max(1, ...all.map(takenIn))) : ''}</div>${tillTag(t)}</button>`;
const isPhone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
async function mySubscription() { const reg = await navigator.serviceWorker?.getRegistration(); return reg?.pushManager?.getSubscription(); }
// Works out whether this phone or laptop can get alerts, and whether it already does.
async function checkDevice() {
  if (api.demo) return 'demo';
  if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) return isPhone ? 'install' : 'none';
  if (Notification.permission === 'denied') return 'blocked';
  const sub = await mySubscription().catch(() => null);
  return sub && S.push.devices.some(d => sub.endpoint.endsWith(d.tail)) ? 'on' : 'off';
}
const DEVICE = {
  demo: () => h`<p>In this demo, alerts show at the top of the admin page while it’s open. The full version sends them to the owner’s phone, even when the app is closed.</p><button class="btn" data-act="testAlert" style="margin-top:12px">Show a test alert</button>`,
  on: () => h`<p>Alerts are on for this device.</p><div class="acts" style="margin-top:12px"><button class="btn" data-act="testAlert">Send a test alert</button><button class="btn line" data-act="alertsOff">Turn off here</button></div>`,
  off: () => h`<p>Get alerts on this device, even when the app is closed.</p><button class="btn" data-act="alertsOn" style="margin-top:12px">Turn on alerts</button>`,
  install: () => h`<p>On iPhone and iPad, add the app to the Home Screen first:</p><ol><li>In Safari, tap the menu button by the web address, then Share. On older iPhones, tap the Share button.</li><li>Scroll down, tap Add to Home Screen, then Add.</li><li>Open the app from the Home Screen and come back to this page.</li></ol>`,
  blocked: () => h`<p>Alerts are blocked for this app. Allow notifications for it in your phone or browser settings, then come back here.</p>`,
  none: () => h`<p>This browser can’t get alerts. Try Chrome on Android, or Safari on iPhone.</p>`,
};
const alertsPage = () => { const a = S.alerts, tick = (n, l) => h`<label class="tick"><input type="checkbox" name="${n}" ${a[n] ? 'checked' : ''}>${l}</label>`;
  return h`<div class="cols"><div><section class="panel"><h2>This device</h2>${device ? DEVICE[device]() : h`<p class="soft">Checking</p>`}
    ${S.push.devices.length ? h`<h3 style="margin-top:16px">Getting alerts</h3>${S.push.devices.map(d => h`<div class="row"><div>${d.label}<br><span class="small soft">Since ${day(d.date)}</span></div><button class="link" data-act="removeDevice" data-id="${d.id}">Remove</button></div>`)}` : ''}</section>
  <form class="panel" data-form-act="saveAlerts"><h2>Alert me when</h2>${tick('missed', 'A job isn’t ticked off in time')}${pick('How long after the deadline', 'grace', [[0, 'Straight away'], [15, '15 minutes'], [30, '30 minutes'], [60, 'An hour']], a.grace)}${tick('late', 'Someone hasn’t started their shift')}${pick('How long after the start time', 'late_min', [[5, '5 minutes'], [15, '15 minutes'], [30, '30 minutes']], a.late_min)}${tick('left', 'Someone finishes with jobs not done')}${tick('recalls', 'A food recall matches something you buy')}${tick('dates', 'Something is past its use-by date')}${tick('weather', 'The weather could change what sells')}${pick('Count it as hot from', 'hot', [20, 22, 25, 28].map(n => [n, `${n}°`]), a.hot)}<p class="err" role="alert"></p><button class="btn">Save alerts</button></form></div>
  <section class="panel"><h2>Recent alerts</h2>${S.alertLog.length ? S.alertLog.map(x => h`<div class="row"><div><strong>${x.title}</strong><br>${x.body}<br><span class="small soft">${x.date === S.now.date ? 'Today' : day(x.date)}, ${t12(x.time)}</span></div></div>`) : h`<p>No alerts yet.</p>`}</section></div>`; };
const PAGES = {
  stock: ['Dates, waste and recalls', stockPage, () => h`<button class="btn" data-form="stock">Scan a barcode</button>`],
  alerts: ['Alerts', alertsPage],
  staff: ['Staff', () => h`<section class="panel menu">${S.staff.slice().sort((a, b) => b.active - a.active || a.name.localeCompare(b.name)).map(u => h`<button data-form="staff" data-id="${u.id}">${ava(u.id, u.active ? '' : 'off')}<span><strong>${u.name}</strong>${u.role === 'owner' ? ' (owner)' : ''}<br><span class="small soft">${u.active ? [u.po_trained ? 'Shop and Post Office' : 'Shop', u.rate_pence != null && gbp(u.rate_pence) + ' an hour', u.holiday_days != null && `${u.holiday_days - leave(u).used} days’ holiday left`].filter(Boolean).join(', ') : 'Login turned off'}${u.active && u.last_in ? h`<br>Last signed in ${u.last_in.slice(0, 10) === S.now.date ? 'today' : day(u.last_in.slice(0, 10))}, ${t12(u.last_in.slice(11))}` : ''}</span></span>${u.active && !u.last_in && !api.demo ? h`<span class="tag wait">Not signed in yet</span>` : ''}${chev}</button>`)}</section>`, () => h`<button class="btn" data-form="staff">Add someone</button>`],
  privacy: ['Who staff can see', () => { const hid = S.shifts.filter(s => s.private && s.date >= S.now.date).sort(byTime);
    return h`<div class="cols"><form class="panel" data-form-act="savePrivacy"><h2>When can staff see who else is on?</h2>${choices('see', [['day', ...SEE.day], ['mine', ...SEE.mine], ['all', ...SEE.all]], S.see)}<p class="soft" style="margin-bottom:14px">Whatever you choose, a shift that needs someone only shows its time. Names stay hidden until you’ve said yes to them taking it.</p><p class="err" role="alert"></p><button class="btn">Save</button></form>
    <section class="panel"><h2>Private shifts</h2><p class="soft">Only you and the person doing them can see these. Choose this when you add or change a shift.</p>${hid.length ? hid.map(s => h`<div class="row"><div><strong>${s.user_id ? who(s.user_id) : 'Needs cover'}</strong><br><span class="small soft">${shiftText(s)}</span></div><button class="link" data-form="shift" data-id="${s.id}">Change</button></div>`) : h`<p style="margin-top:8px">None coming up.</p>`}</section></div>`; }],
  records: ['Training and documents', () => h`<section class="panel">${S.records.length ? S.records.slice().sort((a, b) => (a.expiry_date || '9').localeCompare(b.expiry_date || '9')).map(r => { const e = r.expiry_date, bad = e && e <= addDays(S.now.date, 30); return h`<div class="row"><div><strong>${r.title}</strong><br>${own() ? who(r.user_id) + ', ' : ''}${r.kind.toLowerCase()}${r.note && h`<br><span class="small soft">${r.note}</span>`}</div>${e ? h`<span class="tag ${bad ? 'bad' : ''}">${e < S.now.date ? 'Ran out' : 'Until'} ${fmt(e, { day: 'numeric', month: 'short', year: 'numeric' })}</span>` : ''}${own() ? h`<button class="link" data-form="record" data-id="${r.id}">Edit</button>` : ''}</div>`; }) : h`<p>No records yet.</p>`}</section><p class="soft">This keeps the dates and where each document is kept, not copies of the documents.</p>`, () => own() && h`<button class="btn" data-form="record">Add record</button>`],
  notices: ['Notices', () => h`${S.notices.length ? S.notices.map(noticePanel) : h`<p>No notices.</p>`}`],
  hours: ['Opening hours', () => h`<div class="cols"><section class="panel"><h2>Bank holidays and special days</h2><p class="soft">These replace the normal hours for one date.</p>${S.special.filter(x => x.date >= S.now.date).map(x => h`<div class="row"><div><strong>${x.label}</strong><br>${day(x.date)}<br><span class="small soft">${Object.keys(AREAS).map(a => `${AREAS[a]} ${x[a] ? `${t12(x[a][0])} to ${t12(x[a][1])}` : 'closed'}`).join(', ')}</span></div><button class="link" data-form="special" data-date="${x.date}">Change</button></div>`)}<button class="btn line" data-form="special" style="margin-top:10px">Add special day</button></section><form class="panel" data-form-act="saveHours">${Object.keys(AREAS).map(a => h`<h2 style="margin:6px 0">${AREAS[a]}</h2>${DAYS.map((n, i) => { const o = S.hours[a][i]; return h`<div style="display:grid;grid-template-columns:44px 1fr 1fr;gap:8px;align-items:center;margin-bottom:8px"><span>${n.slice(0, 3)}</span><input type="time" name="${a}${i}a" value="${o?.[0]}" aria-label="${n} opens"><input type="time" name="${a}${i}b" value="${o?.[1]}" aria-label="${n} closes"></div>`; })}`)}<p class="soft" style="margin-bottom:14px">Leave both times blank for closed.</p><label>Holiday year starts in<select name="leave_start">${Array.from({ length: 12 }, (_, i) => h`<option value="${i + 1}" ${S.leave_start === i + 1 ? 'selected' : ''}>${fmt(`2026-${String(i + 1).padStart(2, '0')}-01`, { month: 'long' })}</option>`)}</select></label><p class="err" role="alert"></p><button class="btn">Save opening hours</button></form></div>`],
  activity: ['Activity', () => h`<section class="panel">${S.audit.length ? S.audit.map(a => h`<div class="row"><div>${a.what}<br><span class="small soft">${who(a.user_id)}, ${day(a.at.slice(0, 10))} at ${t12(a.at.slice(11))}</span></div></div>`) : h`<p>Owner changes will be listed here.</p>`}</section>`],
  account: ['Your account', () => h`<div class="cols"><form class="panel" data-form-act="updateMe"><h2>${S.me.name}</h2><p style="margin-bottom:14px">Username: ${S.me.username}</p><label>Phone number<span class="hint">Only you and the owner can see this.</span><input name="phone" type="tel" value="${S.me.phone}" autocomplete="tel"></label><p class="err" role="alert"></p><button class="btn">Save phone number</button></form><div>${passwordForm('panel')}<section class="panel"><h2>Your shifts in your calendar</h2><p>They show up next to everything else in your phone’s calendar.</p><button class="btn line" data-form="calendar" style="margin-top:12px">Set it up</button></section></div></div>`],
};
const passwordForm = (cls, first) => h`<form class="${cls}" data-form-act="password">${first ? h`<h1>Choose your own password</h1><br>` : h`<h2>Change password</h2>`}<label>${first ? 'Temporary password' : 'Current password'}<input type="password" name="current" autocomplete="current-password" required></label><label>New password<span class="hint">At least 10 characters. Three random words works well.</span><input type="password" name="password" autocomplete="new-password" minlength="10" required></label><p class="err" role="alert"></p><button class="btn">Change password</button></form>`;
function more() {
  if (page) return h`${head(PAGES[page][0], { back: true, acts: PAGES[page][2]?.() })}${PAGES[page][1]()}`;
  const list = own() ? ['stock', 'staff', 'privacy', 'alerts', 'records', 'hours', 'activity', 'account'] : ['notices', 'records', 'account'], fresh = S.recalls.filter(r => r.status === 'new').length, never = S.staff.filter(u => u.active && own() && !u.last_in && u.id !== S.me.id).length;
  const says = { stock: fresh ? `${plural(fresh, 'recall')} to look at` : 'Use-by dates and what’s been thrown away', staff: never && !api.demo ? `${plural(never, 'person', 'people')} yet to sign in` : 'Logins, pay rates and holiday', privacy: SEE[S.see][1], alerts: 'What to tell you about, and when', records: 'When training and papers run out', hours: 'Normal hours, bank holidays and special days', activity: 'What’s been changed, and by who', account: 'Password, phone number and calendar', notices: S.notices[0]?.title ?? 'Messages from the owner' };
  return h`${head('More')}<section class="panel menu tiles">${list.map(k => h`<button data-page="${k}">${icon(k)}<span><strong>${PAGES[k][0]}</strong><br><span class="small soft">${says[k]}</span></span>${chev}</button>`)}</section><button class="btn line signout" data-act="signout">Sign out</button>`;
}

/* ---------- sheets ---------- */
const field = (label, name, type, value, extra = '', hint) => h`<label>${label}${hint && h`<span class="hint">${hint}</span>`}<input name="${name}" type="${type}" value="${value}" ${extra}></label>`;
const pick = (label, name, opts, value) => h`<label>${label}<select name="${name}">${opts.map(([v, l]) => h`<option value="${v}" ${String(v) === String(value ?? '') ? 'selected' : ''}>${l}</option>`)}</select></label>`;
// A short list of options shown in full, each with a line saying what it does.
const choices = (name, opts, value) => h`<div class="choices">${opts.map(([v, l, hint]) => h`<label><input type="radio" name="${name}" value="${v}" ${v === value ? 'checked' : ''}><span><strong>${l}</strong>${hint ? h`<br><span class="small">${hint}</span>` : ''}</span></label>`)}</div>`;
const passField = (label, hint, value = '') => h`<label for="newpass">${label}<span class="hint">${hint}</span></label><div class="passrow"><input id="newpass" name="password" type="text" value="${value}" required minlength="10" autocomplete="off" autocapitalize="none" spellcheck="false"><button type="button" class="btn line" data-act="makePass">Make one up</button></div>`;
const REQ = h`required`, MONEY = h`inputmode="decimal" step="0.01" min="0"`;
const pounds = p => p == null ? '' : (p / 100).toFixed(2);
const areaPick = v => pick('Where', 'area', Object.entries(AREAS), v);
function sheet(title, body, action, id, button, del) {
  stopCamera();
  $('#sheet').innerHTML = h`<form ${action ? h`data-form-act="${action}"` : ''} data-id="${id}"><div class="shead"><h2 id="sheet-title">${title}</h2><button type="button" class="link" data-act="close">Close</button></div>${body}<p class="err" role="alert"></p><div class="acts">${button && h`<button class="btn">${button}</button>`}${del}</div></form>`;
  if (!$('#sheet').open) $('#sheet').showModal();
}
const closeSheet = () => $('#sheet').open && $('#sheet').close();
const delBtn = (act, id, label = 'Delete') => id ? h`<button type="button" class="btn line" data-act="${act}" data-id="${id}" data-sure="Tap again to ${label.toLowerCase()}">${label}</button>` : '';
const FORMS = {
  shift({ id, date, area, user }) {
    const s = shiftOf(+id) || { date, area, user_id: user, start: openAt(area, date)?.[0] ?? '09:00', end: area === 'po' ? openAt('po', date)?.[1] ?? '17:00' : '14:00', break_min: 0 };
    const past = s.id && s.date <= S.now.date && s.user_id, week = s.id || !inWeek(s.date) ? null : weekDays(S.week);
    sheet(s.id ? (past ? 'Correct shift' : 'Change shift') : 'Add a shift', h`${pick('Who', 'user_id', [['', 'Nobody yet, needs cover'], ...S.staff.filter(u => u.active || u.id === s.user_id).map(u => [u.id, u.name + (u.po_trained ? '' : ' (shop only)')])], s.user_id)}
      ${week ? h`<fieldset><legend>Which days?</legend><div class="daypick">${week.map(d => h`<label><input type="checkbox" name="day" value="${d}" ${d === s.date ? 'checked' : ''}><span>${DAYS[dow(d)].slice(0, 3)}<strong>${+d.slice(8)}</strong></span></label>`)}</div></fieldset>` : ''}
      <div class="two">${week ? '' : field('Date', 'date', 'date', s.date, REQ)}${areaPick(s.area)}${week ? field('Unpaid break, mins', 'break_min', 'number', s.break_min || 0, h`min="0" max="180" step="5"`) : ''}${field('Start', 'start', 'time', s.start, REQ)}${field('Finish', 'end', 'time', s.end, REQ)}${week ? '' : field('Unpaid break, mins', 'break_min', 'number', s.break_min || 0, h`min="0" max="180" step="5"`)}</div>
      <fieldset><legend>Who can see it?</legend>${choices('visible', [['rota', 'On the rota', { day: 'Them, you, and anyone else working that day.', mine: 'Them and you. Staff only see their own shifts.', all: 'Everyone.' }[S.see]], ['private', 'Just me and them', 'Nobody else sees this shift.']], s.private ? 'private' : 'rota')}</fieldset>
      ${field('Note', 'note', 'text', s.note, h`maxlength="120"`, 'Optional. Anyone who can see the shift can read it.')}`,
      'saveShift', s.id, s.id ? 'Save shift' : 'Add shift', h`${past ? h`<button type="button" class="btn line" data-act="markAbsent" data-id="${s.id}" data-on="${s.absent ? '' : 1}">${s.absent ? 'Did work' : 'Didn’t work'}</button>` : ''}${delBtn('deleteShift', s.id)}`); free();
  },
  view({ id }) {
    const s = shiftOf(+id), fut = s.date + s.start > S.now.date + S.now.time, sw = S.swaps.find(w => w.shift_id === s.id), mine = s.user_id === S.me.id, know = shiftsOn(S.me.id, s.date).length || S.see === 'all';
    sheet(mine ? 'Your shift' : s.user_id ? who(s.user_id) : 'Needs someone', h`<p>${shiftText(s)}</p>${s.break_min ? h`<p>${s.break_min} minute break</p>` : ''}${s.note && h`<p>${s.note}</p>`}${s.private && mine ? h`<p class="said">Only you and the owner can see this shift. Speak to them if you can’t do it.</p>` : ''}
      ${S.see === 'mine' ? '' : know ? h`<h3 style="margin:16px 0 4px">On at the same time</h3>${onWith(s).length ? onWith(s).map(mateRow) : h`<p>Nobody else.</p>`}` : h`<p class="soft" style="margin-top:10px">You’ll see who else is on once this shift is yours.</p>`}<br>`, null, null, null,
      fut && !sw && !s.private && (mine ? h`<button type="button" class="btn" data-act="offerShift" data-shift="${s.id}">Offer to someone else</button>` : !s.user_id && h`<button type="button" class="btn" data-act="askOpen" data-shift="${s.id}">Take this shift</button>`));
  },
  special({ date }) {
    const x = special(date) || {}, row = a => h`<h3>${AREAS[a]}</h3><div class="two">${field('Opens', a + '_a', 'time', x[a]?.[0])}${field('Closes', a + '_b', 'time', x[a]?.[1])}</div>`;
    sheet(x.date ? 'Change special day' : 'Add special day', h`<div class="two">${field('Name', 'label', 'text', x.label, h`required maxlength="40" placeholder="Christmas Day"`)}${field('Date', 'date', 'date', x.date, h`required ${x.date ? 'readonly' : ''}`)}</div>${row('shop')}${row('po')}<p class="soft" style="margin-bottom:12px">Leave the times blank if it’s closed.</p>`, 'saveSpecial', null, 'Save special day', x.date ? h`<button type="button" class="btn line" data-act="deleteSpecial" data-date="${x.date}">Use normal hours</button>` : '');
  },
  timeoff() { const d = addDays(S.now.date, 14); sheet(own() ? 'Add time off' : 'Ask for time off', h`${own() ? pick('Who', 'user_id', active().map(u => [u.id, u.name])) : ''}${pick('Type', 'kind', [['Holiday', 'Holiday'], ['Unpaid', 'Unpaid'], own() && ['Sick', 'Sick'], ['Other', 'Other']].filter(Boolean))}<div class="two">${field('First day', 'from_date', 'date', d, REQ)}${field('Last day', 'to_date', 'date', d, REQ)}</div>${field('Working days it uses', 'days', 'number', 1, h`min="0.5" step="0.5" inputmode="decimal"`, 'For holiday only. Leave out your normal days off.')}${field('Reason', 'reason', 'text', '', h`maxlength="200"`, own() ? 'Optional. Only you and they see this.' : 'Optional. Only the owner sees this.')}`, own() ? 'addTimeOff' : 'requestTimeOff', null, own() ? 'Add time off' : 'Send request'); },
  approveOff({ id }) { const t = S.timeoff.find(x => x.id === +id); sheet(`Approve time off for ${who(t.user_id)}`, h`<p>${range(t.from_date, t.to_date)}</p><p style="margin-bottom:12px">Any shifts on those days will need cover.</p>${t.kind === 'Holiday' ? field('Days off the allowance', 'days', 'number', t.days, h`min="0" step="0.5"`) : ''}`, 'approveOff', t.id, 'Approve time off'); },
  cancelOff({ id }) { const t = S.timeoff.find(x => x.id === +id); sheet('Cancel this time off?', h`<p>${range(t.from_date, t.to_date)}</p>${t.status === 'approved' ? h`<p>Your shifts for those days won’t come back on their own. Speak to the owner.</p>` : ''}<br>`, 'cancelTimeOff', t.id, 'Cancel time off'); },
  staff({ id }) {
    const u = S.staff.find(x => x.id === +id) || { active: 1, holiday_days: 28 };
    sheet(u.id ? u.name : 'Add someone', h`<div class="two">${field('Name', 'name', 'text', u.name, h`required autocomplete="off"`)}${field('Username', 'username', 'text', u.username, h`required autocapitalize="none" autocomplete="off" spellcheck="false"`)}</div>
      ${u.id ? '' : h`${passField('Password', 'Type one, or let the app make one that’s easy to read out.', newPass())}<label class="tick"><input type="checkbox" name="must_change" checked>Ask them to choose their own when they first sign in</label>`}
      <div class="two">${field('Hourly rate (£)', 'rate', 'number', pounds(u.rate_pence), MONEY)}${field('Holiday days a year', 'holiday_days', 'number', u.holiday_days, h`min="0" max="60" step="0.5"`)}</div>${field('Phone number', 'phone', 'tel', u.phone)}<label class="tick"><input type="checkbox" name="po_trained" ${u.po_trained ? 'checked' : ''}>Can work the Post Office counter</label>${pick('Access', 'role', [['staff', 'Staff'], ['owner', 'Owner, can see and change everything']], u.role || 'staff')}${u.id && u.id !== S.me.id ? h`<label class="tick"><input type="checkbox" name="active" ${u.active ? 'checked' : ''}>Can sign in</label>` : ''}`, 'saveStaff', u.id, u.id ? 'Save details' : 'Create login', u.id && u.id !== S.me.id && u.active ? h`<button type="button" class="btn line" data-form="password" data-id="${u.id}">Set a new password</button>` : '');
  },
  password({ id }) {
    const u = S.staff.find(x => x.id === +id);
    sheet(`New password for ${u.name}`, h`${passField('Password', 'Type one, or let the app make one that’s easy to read out.', newPass())}<label class="tick"><input type="checkbox" name="must_change" checked>Ask them to choose their own when they sign in</label><p class="soft" style="margin-bottom:14px">Their old password stops working, and they’re signed out everywhere.</p>`, 'resetPassword', u.id, 'Set password');
  },
  notice({ id }) { const n = S.notices.find(x => x.id === +id) || {}; sheet(n.id ? 'Edit notice' : 'Post a notice', h`${field('Title', 'title', 'text', n.title, h`required maxlength="80"`)}<label>Message<textarea name="body" rows="5" maxlength="1000" required>${n.body}</textarea></label>`, 'saveNotice', n.id, 'Post notice', delBtn('deleteNotice', n.id)); },
  holiday() {
    const d = addDays(S.now.date, 14);
    sheet('Plan my time away', h`<div class="two">${field('First day away', 'from', 'date', d, h`required min="${S.now.date}"`)}${field('Last day away', 'to', 'date', addDays(d, 6), h`required min="${S.now.date}"`)}</div>${pick('Who’s in charge?', 'who', [['', 'Nobody in particular'], ...active().filter(u => u.role !== 'owner').map(u => [u.id, u.name])], S.ai.profile.in_charge)}${S.ai.on ? h`<label>Anything else?<span class="hint">Such as where you’ll be, or jobs to keep an eye on.</span><textarea name="note" rows="3" maxlength="1000"></textarea></label>` : ''}<p class="soft" style="margin-bottom:12px">I’ll sort cover, your jobs, the rota and a notice for staff. You approve it all before anything changes.</p>`, 'holiday', null, 'Make a plan');
  },
  sick() {
    sheet('Someone’s off sick', h`${pick('Who?', 'who', active().filter(u => u.role !== 'owner').map(u => [u.id, u.name]))}<div class="two">${field('First day', 'from', 'date', S.now.date, REQ)}${field('Last day', 'to', 'date', S.now.date, REQ)}</div>`, 'sick', null, 'Find cover');
  },
  finish({ id }) {
    const s = shiftOf(+id), left = jobsOn(s.date).filter(j => forShift(j, s) && !tickOf(j, s.date));
    sheet(left.length ? `${plural(left.length, 'job')} not done` : 'Finish your shift?', left.length ? h`<ul style="margin-bottom:14px">${left.map(j => h`<li class="row"><div><strong>${j.title}</strong>${j.due ? h`<br><span class="small soft">By ${t12(j.due)}</span>` : ''}</div></li>`)}</ul><label>Why not?<span class="hint">The owner will see this.</span><textarea name="end_note" rows="2" maxlength="200" required></textarea></label>` : h`<p style="margin-bottom:14px">All your jobs are done.</p>`, 'endShift', s.id, 'Finish shift');
  },
  stock({ said, again }) {
    sheet('Scan a barcode', h`${said ? h`<p class="said" role="status" style="margin:0 0 12px">${said}</p>` : ''}<div class="cam"><video playsinline muted></video><i></i><button type="button" data-act="light" hidden>Light</button></div><p id="camsay" class="soft" role="status" style="margin:10px 0 14px">Starting the camera</p>${field('Or type it in', 'code', 'text', '', h`maxlength="80" autocomplete="off" enterkeyhint="next"`, 'The number under the barcode, or what it is if there’s no barcode.')}`, 'lookup', null, 'Next');
    const video = $('.cam video'), say = m => { if (video.isConnected) $('#camsay').textContent = m; };
    startCamera(video, code => { say('Looking it up'); lookup(code).catch(e => say(e.message)); }, again && lastScan).then(c => {
      if (!video.isConnected) return c.stop();
      camera = c; $('.cam').classList.add('on'); say(again ? 'Scan the next one, or close this if you’re done.' : 'Hold the barcode inside the frame.'); if (c.light) $('.cam button').hidden = false;
    }, e => { if (video.isConnected) { say(e.message); $('.cam').remove(); $('#sheet [name=code]').focus(); } });
  },
  scanned(p) {
    const waste = scanMode === 'waste', f = $('#sheet form'), was = f?.dataset.formAct === 'saveScan' ? Object.fromEntries(new FormData(f)) : {}, name = was.name ?? p.name;
    sheet(p.known ? p.name : 'What is it?', h`${p.known ? '' : field('Name and size', 'name', 'text', name, h`required maxlength="80" placeholder="Semi-skimmed milk 2 litres"`, p.barcode ? (p.name ? 'Check this is right. You only do this once.' : 'It’s new, so type it in. You only do this once.') : '')}
      <div class="seg wide-seg" role="group" aria-label="What are you doing?"><button type="button" data-act="scanMode" data-mode="waste" aria-pressed="${waste}">Throwing it away</button><button type="button" data-act="scanMode" data-mode="date" aria-pressed="${!waste}">Adding its date</button></div>
      ${stepper(waste ? 'How many?' : 'How many have this date?', 'qty', was.qty || 1, 999)}
      ${waste ? pick('Why?', 'reason', ['Out of date', 'Damaged', 'Other'].map(x => [x, x]), was.reason) : h`<div class="two">${pick('It says', 'kind', [['use_by', 'Use by'], ['best_before', 'Best before']], was.kind)}${field('Date', 'date', 'date', was.date, h`required min="${S.now.date}"`)}</div>`}
      <input type="hidden" name="barcode" value="${p.barcode}">`, 'saveScan', null, waste ? 'Log it' : 'Save date', h`<button type="button" class="btn line" data-form="stock" data-again="1">Scan again</button>`);
    $('#sheet form').product = p;
    if (!p.known && !name) $('#sheet [name=name]').focus();
  },
  date({ id }) {
    const x = S.dates.find(x => x.id === +id), past = x.date < S.now.date, over = past && x.kind === 'use_by';
    sheet(x.name, h`<p style="margin-bottom:14px">${x.qty} on the list, ${x.kind === 'use_by' ? 'use by' : 'best before'} ${day(x.date)}.${over ? ' Take any that are left off the shelf. They can’t be sold.' : past ? ' You can still sell these if they’re fine.' : ''}</p>${stepper('How many are you throwing away?', 'qty', over ? x.qty : 0, x.qty, 'Put 0 if they’ve all sold.', 0)}`, 'closeDate', x.id, 'Take off the list');
  },
  product({ id }) {
    const p = S.products.find(x => x.id === +id);
    sheet('Product', h`${field('Name and size', 'name', 'text', p.name, h`required maxlength="80"`)}${field('What one costs you (£)', 'cost', 'number', pounds(p.cost_pence), MONEY, 'The price you pay, not the shelf price. For a case, divide it by how many are in it.')}`, 'saveProduct', p.id, 'Save product');
  },
  calendar({ link }) {
    if (api.demo) return sheet('Shifts in your calendar', h`<p>In the full version you tap one button and your shifts appear in your phone’s calendar. When the rota changes, your calendar changes too.</p><p style="margin:10px 0 14px">The demo can’t keep a live link, but this file opens in most calendars with ${S.me.name}’s sample shifts in it.</p>`, null, null, null, h`<button type="button" class="btn" data-act="calendarFile">Get the file</button>`);
    if (!link) return sheet('Shifts in your calendar', h`<p style="margin-bottom:14px">${S.calendar ? `You made a link on ${day(S.calendar)}. If it’s stopped working or you’ve changed phone, make a new one. The old one will stop.` : 'Your shifts can show up next to everything else in your phone’s calendar, and change when the rota does.'}</p>`, null, null, null, h`<button type="button" class="btn" data-act="calendarLink">${S.calendar ? 'Make a new link' : 'Make my link'}</button>${S.calendar ? h`<button type="button" class="btn line" data-act="calendarOff" data-sure="Tap again to turn off">Turn it off</button>` : ''}`);
    const live = link.replace(/^https?/, 'webcal');
    sheet('Your link is ready', h`<h3>iPhone, iPad or Mac</h3><a class="btn" href="${live}" style="margin:8px 0 16px">Add to my calendar</a><h3>Android or Google Calendar</h3><p>Copy the link and open Google Calendar on a laptop. Under Other calendars, choose From URL and paste it in. It then shows on your phone too.</p><button type="button" class="btn line" data-act="copyLink" data-link="${link}" style="margin:8px 0 14px">Copy the link</button><p class="soft">Changes can take a few hours to show, or up to a day in Google. For a last-minute change, check the app. Keep the link to yourself: anyone who has it can see your shifts.</p>`);
  },
  job({ id, date, tip }) {
    const w = tip && skyTips().find(t => t.kind === tip), before = w && addDays(w.from, -1), d = date || (w && before > S.now.date ? before : S.now.date);
    const j = S.jobs.find(x => x.id === +id) || { area: 'shop', repeat: 'once', ...(w && { title: w.job, details: w.details, due: d > S.now.date ? (w.kind === 'frost' ? '07:00' : '12:00') : toTime(Math.min(1410, Math.ceil((nowMin() + 60) / 30) * 30)) }) };
    sheet(j.id ? 'Change job' : 'Add a job', h`${field('What needs doing', 'title', 'text', j.title, h`required maxlength="100"`)}<label>Details<span class="hint">Optional. Anything they need to know.</span><textarea name="details" rows="2" maxlength="500">${j.details}</textarea></label>
      <div class="two">${field('Day', 'date', 'date', d, h`required min="${S.now.date}"`)}${field('Done by', 'due', 'time', j.due, REQ)}</div>
      ${pick('Who does it', 'who', [['shop', 'Anyone in the shop'], ['po', 'Anyone on the Post Office counter'], ...S.staff.filter(u => u.active || u.id === j.user_id).sort((a, b) => shiftsOn(b.id, d).length - shiftsOn(a.id, d).length || a.name.localeCompare(b.name)).map(u => [u.id, u.name])], j.user_id || j.area)}
      ${pick('How often', 'repeat', [['once', 'Just that day'], ['daily', 'Every day from then'], ['weekly', 'Every week on that day']], j.repeat || 'daily')}<label class="tick"><input type="checkbox" name="alert" ${j.alert === 0 ? '' : 'checked'}>Alert me if it’s missed</label>`,
      'saveJob', j.id, 'Save job', j.id ? h`<button type="button" class="btn line" data-act="deleteJob" data-id="${j.id}" data-date="${d}" data-sure="${j.repeat === 'once' ? 'Tap again to delete' : 'Tap again to stop it'}">${j.repeat === 'once' ? 'Delete' : 'Stop from this day'}</button>` : '');
    rostered();
  },
  record({ id }) { const r = S.records.find(x => x.id === +id) || {}; sheet(r.id ? 'Edit record' : 'Add record', h`${pick('Who', 'user_id', active().map(u => [u.id, u.name]), r.user_id)}${pick('Type', 'kind', [['Training', 'Training'], ['Document', 'Document']], r.kind)}${field('What it is', 'title', 'text', r.title, h`required maxlength="80"`)}<div class="two">${field('Done on', 'done_date', 'date', r.done_date)}${field('Runs out on', 'expiry_date', 'date', r.expiry_date)}</div>${field('Note', 'note', 'text', r.note, h`maxlength="200"`, 'Such as where the paper copy is kept. Don’t enter ID numbers.')}`, 'saveRecord', r.id, 'Save record', delBtn('deleteRecord', r.id)); },
  takings({ id }) {
    const t = S.takings.find(x => x.id === +id) || { date: S.now.date, float_cash: S.takings[0]?.float_cash ?? 10000 }, m = (l, n, hint) => field(l, n, 'number', pounds(t[n]), MONEY, hint);
    sheet(t.id ? 'Change takings' : 'Add takings', h`${field('Date', 'date', 'date', t.date, h`required max="${S.now.date}"`)}<h3>Taken in, cash and card together (£)</h3><div class="two" style="margin-top:8px">${m('Shop sales', 'sales')}${m('Lottery', 'lottery')}${m('Scratchcards', 'scratch')}${m('PayPoint', 'paypoint')}</div>${m('How much of that was card?', 'card', 'The total from the card machine.')}<h3>Paid out in cash (£)</h3><div class="two" style="margin-top:8px">${m('Lottery prizes', 'prizes')}${m('Anything else', 'paid_out')}</div><h3>In the till (£)</h3><div class="two" style="margin-top:8px">${m('Float at start', 'float_cash')}${m('Cash counted', 'counted')}</div>${field('Note', 'note', 'text', t.note, h`maxlength="200"`)}<p class="pass" id="tilldiff"></p>`, 'saveTakings', null, 'Save takings', delBtn('deleteTakings', t.id)); tillSum();
  },
  scan() {
    scan = null;
    sheet('Add an invoice', h`<p style="margin-bottom:14px">Lay the invoice flat in good light and get the whole page in. The app reads the supplier, date and total for you to check.</p><label>Photo or PDF<input type="file" id="scanfile" accept="image/*,application/pdf"></label><p id="scanning" class="soft" role="status"></p>`, null, null, null, h`<button type="button" class="btn line" data-form="invoice">Type it in instead</button>`);
  },
  invoice({ id }, g) {
    const r = [...S.invoices, ...(found || [])].find(x => x.id === +id) || { date: S.now.date, ...g, total: g?.total ? Math.round(g.total * 100) : null, vat: g?.vat ? Math.round(g.vat * 100) : null }, file = scan?.file || r.file;
    if (r.id) scan = null;
    sheet(r.id ? 'Invoice' : g ? 'Check these details' : 'Add an invoice', h`${file ? h`<p style="margin-bottom:12px"><a class="link" href="${api.fileUrl(file)}" target="_blank" rel="noopener">Open the original</a></p>` : ''}<label>Supplier<input name="supplier" list="suppliers" value="${r.supplier}" required maxlength="60"><datalist id="suppliers">${[...new Set(S.invoices.map(i => i.supplier))].map(x => h`<option value="${x}">`)}</datalist></label><div class="two">${field('Invoice number', 'number', 'text', r.number)}${field('Invoice date', 'date', 'date', r.date || '', REQ)}${field('Total with VAT (£)', 'total', 'number', pounds(r.total), h`${MONEY} required`)}${field('VAT (£)', 'vat', 'number', pounds(r.vat), MONEY)}</div>${field('Pay by', 'due_date', 'date', r.due_date)}<label class="tick"><input type="checkbox" name="paid" ${r.paid ? 'checked' : ''}>Paid</label>${field('Note', 'note', 'text', r.note, h`maxlength="300"`)}`, 'saveInvoice', r.id, 'Save invoice', delBtn('deleteInvoice', r.id));
  },
};
function tillSum() {
  const f = $('#sheet form'), o = $('#tilldiff'); if (!o) return;
  const t = Object.fromEntries(['sales', 'lottery', 'scratch', 'paypoint', 'card', 'prizes', 'paid_out', 'float_cash', 'counted'].map(n => [n, Math.round((+f.elements[n].value || 0) * 100)])), d = tillDifference(t);
  o.textContent = f.elements.counted.value ? (d === 0 ? 'Till is correct' : d > 0 ? `${gbp(d)} over` : `${gbp(-d)} short`) : `Should be ${gbp(t.counted - d)} in the till`;
}
// Shows who is working on the day a job is for.
function rostered() {
  const f = $('#sheet form[data-form-act=saveJob]'); if (!f) return;
  for (const o of f.elements.who.options) {
    const u = S.staff.find(u => u.id === +o.value); if (!u) continue;
    const l = shiftsOn(u.id, f.elements.date.value);
    o.textContent = u.name + (l.length ? ` (${l.map(s => `${t12(s.start)} to ${t12(s.end)}`).join(', ')})` : ' (not on the rota)');
  }
}
// Shows who is free for the shift being edited.
function free() {
  const f = $('#sheet form[data-form-act=saveShift]'); if (!f) return;
  const v = n => f.elements[n].value, dates = f.elements.date ? [v('date')] : [...f.querySelectorAll('[name=day]:checked')].map(x => x.value), start = v('start'), end = v('end');
  if (!dates[0] || !start || !end) return;
  for (const o of f.elements.user_id.options) {
    const u = S.staff.find(u => u.id === +o.value); if (!u) continue;
    const off = S.timeoff.some(t => t.user_id === u.id && t.status === 'approved' && dates.some(d => t.from_date <= d && t.to_date >= d));
    const busy = dates.some(date => S.shifts.some(s => s.user_id === u.id && s.id !== +f.dataset.id && overlaps(s, { date, start, end })));
    o.textContent = u.name + (off ? ' (time off)' : busy ? ' (already working)' : v('area') === 'po' && !u.po_trained ? ' (shop only)' : ' (free)');
  }
}
async function readScan(file) {
  const say = $('#scanning');
  try {
    if (file.type !== 'application/pdf') {
      // Shrink big phone photos, and turn iPhone photos into JPEG.
      const img = await createImageBitmap(file).catch(() => { throw new Error('That photo can’t be opened. Try taking it again.'); });
      const k = Math.min(1, 2400 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = img.width * k; c.height = img.height * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      file = await new Promise(r => c.toBlob(r, 'image/jpeg', .85));
    }
    say.textContent = 'Reading the invoice. This can take up to 20 seconds.';
    const r = await api.upload(file);
    if (!$('#scanning')) return; // closed while reading
    scan = r; FORMS.invoice({}, r.guess);
    if (r.message) $('#sheet .err').textContent = r.message;
    else if (!r.guess.total) $('#sheet .err').textContent = 'The total couldn’t be read. Copy it from the invoice.';
  } catch (e) { if ($('#scanning')) say.textContent = e.message; }
}
document.addEventListener('change', e => { if (e.target.id === 'scanfile' && e.target.files[0]) readScan(e.target.files[0]); });
const appUrl = () => api.demo ? new URL(api.page ? '..' : '.', location.href).href : location.origin + '/';
function showLogin({ name, username, temp, must_change }, msg) {
  const text = `${BRAND.shop} staff app\n${appUrl()}\nUsername: ${username}\nPassword: ${temp}`;
  sheet(msg, h`<p style="margin-bottom:12px">Give these to ${name}. The password won’t be shown again.</p><dl class="login"><div><dt>Username</dt><dd>${username}</dd></div><div><dt>Password</dt><dd>${temp}</dd></div></dl>${must_change ? h`<p class="soft" style="margin-bottom:14px">They’ll choose their own the first time they sign in.</p>` : ''}`, null, null, null,
    h`<button type="button" class="btn" data-act="copyLogin">Copy both</button>${navigator.share ? h`<button type="button" class="btn line" data-act="shareLogin">Send to them</button>` : ''}`);
  $('#sheet form').login = text;
}

/* ---------- signing in ---------- */
const shopfront = () => {
  const bricks = h`${Array.from({ length: 21 }, (_, r) => h`<path stroke="#94492f" d="M0 ${54 + r * 9}h400${Array.from({ length: 17 }, (_, i) => `M${i * 24 + (r % 2 ? 12 : 0)} ${54 + r * 9}v9`).join('')}"/>`)}`;
  const sash = x => h`<path fill="#7b3a26" d="M${x - 5} 92h70v9h-70z"/><path fill="#fff" d="M${x} 101h60v88h-60z"/><path fill="#3d4f63" d="M${x + 5} 106h50v36h-50zM${x + 5} 147h50v37h-50z"/><path fill="#dfe6ea" d="M${x + 5} 106h14q2 40-14 56zM${x + 55} 106h-14q-2 40 14 56z"/><path stroke="#fff" stroke-width="2.500" d="M${x + 30} 106v78"/><path fill="#e9e3d8" d="M${x - 5} 189h70v7h-70z"/>`;
  const shelf = (y, n, cs) => cs.split(' ').map((c, i) => h`<path fill="#${c}" d="M${24 + i * 12.7} ${y - n[i % n.length]}h9.500v${n[i % n.length]}h-9.500z"/>`);
  return h`<svg class="shopfront" viewBox="0 0 400 420" role="img" aria-label="Drawing of the shop front">
  <path fill="#cfe3ef" d="M0 0h400v60H0z"/><path fill="#fff" d="M60 20h44a9 9 0 0 0-10-9 13 13 0 0 0-24 0 9 9 0 0 0-10 9zM300 28h34a7 7 0 0 0-8-7 10 10 0 0 0-18 0 7 7 0 0 0-8 7z"/>
  <path fill="#8a4029" d="M206 8h34v36h-34z"/><path fill="#6d3120" d="M202 4h42v7h-42z"/><path fill="#c7774f" d="M212-6h8v11h-8zM226-6h8v11h-8z"/>
  <path fill="#4a4f59" d="M0 34h400v14H0z"/><path fill="#fff" d="M0 46h400v6H0z"/><path fill="#a9573f" d="M0 52h400v350H0z"/>${bricks}
  ${sash(48)}${sash(170)}${sash(292)}<path fill="#2b2f37" d="M388 48h6v194h-6z"/><path fill="#ffe000" d="M128 204h18l-3 18h-12z"/><path fill="#3d1461" d="M133 211h8v3h-8z"/>
  <path fill="#3d1461" d="M0 236h246v6H0z"/><path fill="#8f0f1a" d="M246 236h154v6H246z"/><path fill="#5a2583" d="M0 242h246v44H0z"/><path fill="#d5152f" d="M246 242h154v44H246z"/><path fill="#ffe000" d="M0 286h400v5H0z"/>
  <g fill="#fff" font-family="Nunito Sans,Avenir Next,Arial,sans-serif" font-weight="900" font-size="25"><text x="16" y="274" textLength="210" lengthAdjust="spacingAndGlyphs">${BRAND.shop}</text><text x="262" y="274" textLength="122" lengthAdjust="spacingAndGlyphs">${BRAND.postOffice}</text></g>
  <path fill="#22262e" d="M8 291h384v111H8z"/><path fill="#fff1bd" d="M18 299h124v82H18zM216 299h102v82H216zM326 299h58v82h-58z"/>
  <path fill="#fff" opacity=".45" d="M40 299h20l-34 82h-8v-28zM240 299h14l-34 82h-4v-20z"/>
  ${shelf(327, [17, 14, 19], 'd3202c 17408b ffd21f 2f8a57 d3202c ee7d2b 17408b ffd21f 2f8a57')}${shelf(353, [19, 15], 'ee7d2b ffd21f d3202c 17408b 8a3f8f 2f8a57 ee7d2b d3202c 17408b')}${shelf(379, [18, 20, 15], '17408b 2f8a57 ee7d2b d3202c ffd21f 17408b 8a3f8f ee7d2b d3202c')}
  <path stroke="#7a5a2c" stroke-width="3" d="M18 328h124M18 354h124M18 380h124"/>
  <path fill="#f7e6a6" d="M152 299h54v103h-54z"/><path stroke="#22262e" stroke-width="4" d="M179 299v103"/><path fill="#5a2583" d="M157 326h18v11h-18z"/><path fill="#fff" d="M160 330h12v3h-12z"/><path fill="#22262e" d="M173 345h2.500v16h-2.500zM182.500 345h2.500v16h-2.500z"/><path fill="#565c68" d="M152 388h54v14h-54z" opacity=".35"/>
  <path fill="#d5152f" d="M216 352h102v29H216z"/><path fill="#ffe000" d="M216 349h102v3H216z"/><path fill="#fff" d="M226 306h36v28h-36zM272 306h36v28h-36z"/><path stroke="#22262e" stroke-width="2" d="M231 313h26M231 319h19M231 325h23M277 313h26M277 319h21M277 325h14"/>
  <path fill="#737a86" d="M0 402h400v18H0z"/><path stroke="#5d646f" d="M0 411h400M50 402v9M130 402v9M210 402v9M290 402v9M90 411v9M170 411v9M250 411v9"/>
  <path fill="#c21823" d="M338 334q17-14 34 0v74h-34z"/><path fill="#7f0d15" d="M335 333h40v5h-40zM344 346h22v4h-22z"/><path fill="#fff" d="M346 356h18v15h-18z"/><path stroke="#565c68" d="M349 360h12M349 364h9"/><path fill="#16181d" d="M334 402h42v9h-42z"/></svg>`;
};
const signInPage = form => h`<div class="front"><div class="scene">${shopfront()}</div>${form}</div>`;
function signIn(setup) {
  closeSheet();
  $('#app').innerHTML = signInPage(setup ? h`<form data-form-act="setup"><h1>Create the owner login</h1><p>The setup code is in the server log.</p>${field('Setup code', 'code', 'text', '', REQ)}${field('Your name', 'name', 'text', '', REQ)}${field('Username', 'username', 'text', '', h`required autocapitalize="none" autocomplete="username"`)}${field('Password', 'password', 'password', '', h`required minlength="10" autocomplete="new-password"`, 'At least 10 characters. Three random words works well.')}<p class="err" role="alert"></p><button class="btn">Create owner login</button></form>`
  : h`<form data-form-act="login"><h1>Sign in</h1><p class="soft">${BRAND.shop} and ${BRAND.postOffice}, ${BRAND.postcode}</p>${field('Username', 'username', 'text', '', h`required autocapitalize="none" autocomplete="username" spellcheck="false"`)}<label for="pw">Password</label><div class="passrow"><input id="pw" name="password" type="password" required autocomplete="current-password"><button type="button" class="btn line" data-act="showPass" aria-pressed="false">Show</button></div><label class="tick"><input type="checkbox" name="keep" checked>Keep me signed in on this device</label><p class="err" role="alert"></p><button class="btn">Sign in</button>
    ${api.demo ? h`<div class="demologin"><p><strong>This is the demo.</strong> The shifts and figures are made up. Logins you create here work on this device only, so don’t use a real password.</p><div class="acts"><button type="button" class="btn line" data-act="demoLogin" data-name="owner" data-pass="${api.pass}">Fill in the owner</button><button type="button" class="btn line" data-act="demoLogin" data-name="yusuf" data-pass="${api.pass}">Fill in Yusuf</button></div><p class="small">To see both side by side, open the <a href="staff/">staff page</a> and the <a href="admin/">admin page</a>. No sign-in needed.</p></div>` : h`<p class="soft" style="margin-top:16px">Forgotten your password? Ask the owner to set you a new one.</p>`}</form>`);
}
function firstPassword() { $('#app').innerHTML = signInPage(passwordForm('', true)); }

/* ---------- events ---------- */
// Stop alerts coming to this device.
async function dropDevice() {
  const sub = !api.demo && own() && await mySubscription(); if (!sub) return;
  await api.post('removeDevice', { endpoint: sub.endpoint }); await sub.unsubscribe();
}
const ACTIONS = {
  makePass() { const i = $('#sheet [name=password]'); i.value = newPass(); i.focus(); },
  async copyLogin() { await navigator.clipboard.writeText($('#sheet form').login).catch(() => { throw new Error('Your browser blocked copying.'); }); toast('Copied'); },
  shareLogin: () => navigator.share({ text: $('#sheet form').login }).catch(() => {}),
  showPass(d, b) { const i = b.parentNode.querySelector('input'), show = i.type === 'password'; i.type = show ? 'text' : 'password'; b.textContent = show ? 'Hide' : 'Show'; b.setAttribute('aria-pressed', show); },
  demoLogin(d) { const f = $('.front form').elements; f.username.value = d.name; f.password.value = d.pass; },
  step(d, b) { const i = b.parentNode.querySelector('input'); i.value = Math.min(+i.max, Math.max(+i.min, (+i.value || 0) + +d.by)); },
  scanMode(d) { scanMode = d.mode; FORMS.scanned($('#sheet form').product); },
  light: () => camera?.light?.(),
  async hotWeek() { api.hotWeek(); await load(); },
  async calendarLink() { const r = await api.post('calendarLink'); await load(); FORMS.calendar({ link: `${location.origin}/calendar/${r.extra.token}.ics` }); },
  async copyLink(d) { await navigator.clipboard.writeText(d.link).catch(() => { throw new Error('Your browser blocked copying.'); }); toast('Link copied'); },
  calendarFile() { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([api.calendarFile()], { type: 'text/calendar' })); a.download = 'bierley-shifts.ics'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5e3); },
  async quick(d) { await api.post('quickPlan', { kind: d.kind }); await load(); showEnd(); },
  say(d, b) { typed = b.textContent; render(); const t = $('.composer textarea'); t.focus(); t.setSelectionRange(t.value.length, t.value.length); },
  async forgetKey() { api.setKey(null); await load(); toast('Key removed'); },
  async alertsOn() {
    if (await Notification.requestPermission() !== 'granted') { device = await checkDevice(); return render(); }
    await navigator.serviceWorker.register('/sw.js');
    const reg = await navigator.serviceWorker.ready;
    await (await reg.pushManager.getSubscription())?.unsubscribe();
    const key = Uint8Array.from(atob(S.push.key.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }).catch(() => { throw new Error('This device wouldn’t turn alerts on. Check your connection and try again.'); });
    const ua = navigator.userAgent, label = /iPhone/.test(ua) ? 'iPhone' : isPhone ? 'iPad' : /Android/.test(ua) ? 'Android phone' : /Mac/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows laptop' : 'Laptop';
    await act('addDevice', { ...sub.toJSON(), label }); device = 'on'; render();
  },
  async alertsOff() { await dropDevice(); device = 'off'; await load(); toast('Alerts are off for this device'); },
  async removeDevice(d) { await act('removeDevice', { id: +d.id }); device = await checkDevice(); render(); },
  async startShift(d) { await api.post('startShift', { id: +d.id }); await shutter(load); },
  close: closeSheet, back() { page = null; render(); scrollTo(0, 0); }, csv, mine(d) { mineOnly = !!d.on; render(); },
  expand(d) { hoursView = hoursView === +d.id ? null : +d.id; render(); },
  async signout() { if (api.page) { location.href = '../'; return; } await dropDevice().catch(() => {}); await api.post('logout'); page = null; tab = 'today'; week = picked = null; await load(); },
  async reset() { api.reset(); toast('Sample data put back'); await load(); },
  publish: () => act('publishWeek', { week: S.week, on: !S.published.includes(S.week) }), copyWeek: () => act('copyWeek', { week: S.week }),
  clearFind() { found = null; query = ''; render(); },
  approveHours: d => act('approveHours', { user_id: +d.user, week: S.week }),
};
document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) { if (e.target.id === 'sheet') closeSheet(); return; }
  const d = b.dataset;
  if (d.tab) {
    $('#banner').innerHTML = ''; if (d.sub) moneyTab = d.sub;
    tab = d.tab; page = boardDay = null; scrollTo(0, 0);
    // Each section starts on the current week.
    if (S.week !== mondayOf(S.now.date)) { week = picked = null; return load(); }
    return render();
  }
  if (d.board) { boardDay = addDays(boardDay ?? S.now.date, +d.board); return render(); }
  if (d.money) { moneyTab = d.money; return render(); }
  if (d.page) { tab = 'more'; page = d.page; if (page === 'alerts') { device = null; checkDevice().then(x => { device = x; if (page === 'alerts') render(); }); } render(); return scrollTo(0, 0); }
  if (d.day) { picked = d.day; return render(); }
  if (d.week) { const next = addDays(S.week, +d.week); picked = null; week = next; return load(); }
  if (d.form) { if (d.form === 'invoice') scan = null; return FORMS[d.form](d); }
  if (!d.act) return;
  if (d.sure && !d.armed) { d.armed = 1; b.textContent = d.sure; b.classList.add('red'); b.classList.remove('line'); return; }
  b.disabled = true;
  try {
    if (ACTIONS[d.act]) await ACTIONS[d.act](d, b);
    else await act(d.act, { id: d.id ? +d.id : undefined, shift_id: d.shift ? +d.shift : undefined, ok: !!d.ok, on: !!d.on, date: d.date }, d.act === 'tickJob');
  } catch (x) { const er = $('#sheet[open] .err'); er ? er.textContent = x.message : toast(x.message); if (x.status === 401) load(); }
  b.disabled = false;
});
document.addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target, name = f.dataset.formAct, b = Object.fromEntries(new FormData(f)), btn = f.querySelector('.btn:not([type=button])'), err = f.querySelector('.err');
  if (!name) return;
  if (f.dataset.id) b.id = +f.dataset.id;
  for (const c of f.querySelectorAll('input[type=checkbox]')) b[c.name] = c.checked;
  err.textContent = ''; btn.disabled = true;
  try {
    if (name === 'ask') { sendAsk(b.text); return; }
    if (name === 'setKey') { api.setKey(b.key.trim()); await load(); toast('The AI is on'); $('.composer textarea')?.focus(); return; }
    if (name === 'holiday' || name === 'sick') {
      const nice = d => fmt(d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), person = b.who ? who(+b.who) : '';
      if (S.ai.on && name === 'holiday') { closeSheet(); sendAsk(`I’m going away from ${nice(b.from)} to ${nice(b.to)}.${person ? ` ${person} is in charge.` : ''}${b.note ? ` ${b.note}` : ''} Plan everything for me.`); return; }
      await api.post('quickPlan', { ...b, kind: name }); closeSheet(); await load(); showEnd(); return;
    }
    if (name === 'applyPlan') { b.keep = Object.keys(b).filter(k => /^k\d+$/.test(k) && b[k]).map(k => +k.slice(1)); await act(name, b); showEnd(); return; }
    if (name === 'lookup') { await lookup(b.code); return; }
    if (name === 'saveScan') { const r = await api.post(scanMode === 'waste' ? 'logWaste' : 'addDate', b); await load(); FORMS.stock({ said: r.message, again: true }); return; }
    if (name === 'findInvoices') { query = b.q; found = (await api.post(name, b)).extra; render(); btn.disabled = false; return; }
    if (name === 'saveShift') {
      b.private = b.visible === 'private'; delete b.visible; delete b.day;
      if (!b.id) { const picks = [...f.querySelectorAll('[name=day]')]; if (picks.length) b.dates = picks.filter(x => x.checked).map(x => x.value); else b.dates = [b.date]; await act('addShifts', b); btn.disabled = false; return; }
    }
    if (name === 'saveInvoice' && scan) Object.assign(b, { file: scan.file, text: scan.text });
    if (name === 'endShift') { const x = await api.post(name, b); closeSheet(); tab = 'today'; await shutter(load); toast(x.message); return; }
    if (name === 'approveOff') await act('decideTimeOff', { ...b, ok: true });
    else if (name === 'saveSpecial') await act(name, { date: b.date, label: b.label, ...Object.fromEntries(Object.keys(AREAS).map(a => [a, b[a + '_a'] || b[a + '_b'] ? [b[a + '_a'], b[a + '_b']] : null])) });
    else if (name === 'saveHours') await act(name, { leave_start: b.leave_start, hours: Object.fromEntries(Object.keys(AREAS).map(a => [a, DAYS.map((_, i) => b[a + i + 'a'] || b[a + i + 'b'] ? [b[a + i + 'a'], b[a + i + 'b']] : null)])) });
    else await act(name, b, name === 'login');
    if (name === 'saveInvoice') { scan = null; if (found) { found = (await api.post('findInvoices', { q: query })).extra; render(); } }
    if (name === 'saveJob') { tab = 'board'; boardDay = b.date; render(); }
    if (name === 'requestTimeOff') { tab = 'requests'; render(); }
  } catch (x) { err.textContent = x.message; }
  btn.disabled = false;
});
document.addEventListener('input', e => {
  if (e.target.closest('.composer')) typed = e.target.value;
  const plan = e.target.closest('.plan'); if (plan) { const n = plan.querySelectorAll('input:checked').length, b = plan.querySelector('.btn'); b.textContent = n === 1 ? 'Do this one' : `Do these ${n}`; b.disabled = !n; }
  if (e.target.closest('#sheet')) { tillSum(); free(); rostered(); } });
// Pick up other people's changes, but never while someone is part way through a form.
const refresh = () => { if (!document.hidden && S && !pending && tab !== 'ask' && !$('#sheet').open && !document.activeElement?.matches('input,select,textarea')) load(); };
document.addEventListener('visibilitychange', refresh);
$('#sheet').addEventListener('close', () => { if ($('#sheet').open) return; stopCamera(); $('#sheet').innerHTML = ''; });
document.addEventListener('visibilitychange', () => { if (document.hidden && camera) closeSheet(); }); // never leave the camera on in the background
setInterval(refresh, 30_000);
// Tapping an alert opens the Jobs tab.
const openJobs = () => { tab = 'board'; page = boardDay = null; if (S) render(); };
navigator.serviceWorker?.addEventListener('message', e => { if (e.data === 'jobs' && S && own()) openJobs(); });
if (location.hash === '#jobs') { tab = 'board'; history.replaceState(null, '', location.pathname); }
load();

// Enter sends a message. Shift and Enter starts a new line.
document.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.target.closest('.composer') && matchMedia('(min-width:800px)').matches) { e.preventDefault(); e.target.form.requestSubmit(); } });
