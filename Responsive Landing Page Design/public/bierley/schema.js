// One description of the data, used by the SQLite store and the in-memory store.
export const SCHEMA = {
  users: { name: 'TEXT', username: 'TEXT', role: 'TEXT', po_trained: 'INTEGER', phone: 'TEXT', rate_pence: 'INTEGER', holiday_days: 'REAL', active: 'INTEGER', pw: 'TEXT', must_change: 'INTEGER', last_in: 'TEXT' },
  shifts: { user_id: 'INTEGER', date: 'TEXT', area: 'TEXT', start: 'TEXT', end: 'TEXT', break_min: 'INTEGER', note: 'TEXT', absent: 'INTEGER', started: 'TEXT', ended: 'TEXT', end_note: 'TEXT', private: 'INTEGER' },
  published: { week: 'TEXT' },
  signoffs: { user_id: 'INTEGER', week: 'TEXT', mins: 'INTEGER', rate_pence: 'INTEGER' },
  timeoff: { user_id: 'INTEGER', from_date: 'TEXT', to_date: 'TEXT', kind: 'TEXT', reason: 'TEXT', days: 'REAL', status: 'TEXT' },
  swaps: { shift_id: 'INTEGER', from_user: 'INTEGER', to_user: 'INTEGER', status: 'TEXT' },
  notices: { title: 'TEXT', body: 'TEXT', date: 'TEXT' },
  jobs: { title: 'TEXT', details: 'TEXT', area: 'TEXT', user_id: 'INTEGER', date: 'TEXT', due: 'TEXT', repeat: 'TEXT', until: 'TEXT', alert: 'INTEGER', skip: 'TEXT' },
  ticks: { job_id: 'INTEGER', date: 'TEXT', time: 'TEXT', user_id: 'INTEGER', late: 'INTEGER' },
  records: { user_id: 'INTEGER', title: 'TEXT', kind: 'TEXT', done_date: 'TEXT', expiry_date: 'TEXT', note: 'TEXT' },
  takings: { date: 'TEXT', sales: 'INTEGER', lottery: 'INTEGER', scratch: 'INTEGER', paypoint: 'INTEGER', card: 'INTEGER', prizes: 'INTEGER', paid_out: 'INTEGER', float_cash: 'INTEGER', counted: 'INTEGER', note: 'TEXT' },
  invoices: { supplier: 'TEXT', number: 'TEXT', date: 'TEXT', due_date: 'TEXT', total: 'INTEGER', vat: 'INTEGER', paid: 'INTEGER', note: 'TEXT', file: 'TEXT', text: 'TEXT' },
  settings: { key: 'TEXT', value: 'TEXT' },
  alerts: { key: 'TEXT', date: 'TEXT', time: 'TEXT', title: 'TEXT', body: 'TEXT' },
  devices: { user_id: 'INTEGER', endpoint: 'TEXT', p256dh: 'TEXT', auth: 'TEXT', label: 'TEXT', date: 'TEXT' },
  ai_chat: { user_id: 'INTEGER', date: 'TEXT', time: 'TEXT', role: 'TEXT', text: 'TEXT', plan_id: 'INTEGER' },
  ai_plans: { user_id: 'INTEGER', items: 'TEXT', status: 'TEXT', result: 'TEXT' },
  products: { barcode: 'TEXT', name: 'TEXT', cost_pence: 'INTEGER' },
  dates: { barcode: 'TEXT', name: 'TEXT', qty: 'INTEGER', date: 'TEXT', kind: 'TEXT', user_id: 'INTEGER', status: 'TEXT' },
  waste: { date: 'TEXT', time: 'TEXT', barcode: 'TEXT', name: 'TEXT', qty: 'INTEGER', reason: 'TEXT', cost_pence: 'INTEGER', user_id: 'INTEGER' },
  recalls: { ref: 'TEXT', title: 'TEXT', kind: 'TEXT', created: 'TEXT', why: 'TEXT', products: 'TEXT', url: 'TEXT', match: 'TEXT', status: 'TEXT', job_id: 'INTEGER' },
  calendars: { user_id: 'INTEGER', token: 'TEXT', date: 'TEXT' },
  audit: { at: 'TEXT', user_id: 'INTEGER', what: 'TEXT' },
};
// Shop hours as given by the shop. Post Office hours are from its public branch listing.
export const DEFAULT_HOURS = {
  shop: [...Array(6).fill(['06:30', '20:00']), ['08:00', '20:00']],
  po: [...Array(5).fill(['09:00', '17:00']), ['09:00', '12:00'], null],
};

export function memoryStore(saved) {
  const t = saved?.t ?? {}, seq = saved?.seq ?? {};
  for (const k in SCHEMA) { t[k] ??= []; seq[k] ??= 0; }
  const hit = (r, w) => Object.entries(w).every(([k, v]) => r[k] === v);
  return {
    dump: () => ({ t, seq }),
    all: (k, w = {}) => t[k].filter(r => hit(r, w)).map(r => ({ ...r })),
    get: (k, w) => { const r = t[k].find(r => hit(r, w)); return r && { ...r }; },
    insert: (k, o) => {
      const r = { id: ++seq[k] };
      for (const c in SCHEMA[k]) r[c] = o[c] ?? null;
      t[k].push(r); return r.id;
    },
    update: (k, id, o) => { Object.assign(t[k].find(r => r.id === id) || {}, o); },
    remove: (k, id) => { t[k] = t[k].filter(r => r.id !== id); },
  };
}
