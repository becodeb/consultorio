/* Consultorio — data model v2 + views. Plain script, no build step. */

const KEY = 'consultorio.v1';
const DAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const DAY_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const money = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 });
const PALETTE = ['#4C8DF6', '#E8729A', '#F59E3B', '#3DB39E', '#9B6BDF', '#E5534B', '#2FA7C9', '#8FB33A'];
const DEFAULT_SESSION_MINUTES = 45;

const PREV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
const NEXT = PREV.replace('M15 5l-7 7 7 7', 'M9 5l7 7-7 7');
const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5"/></svg>';
const XICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const GEAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>';
const KEBAB = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>';

/* ============================================================
   Pure data-model helpers (T1). No DOM access below this block.
   ============================================================ */

function moneyFmt(n) { return '$' + money.format(Math.round(n || 0)); }

function startOfDay(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
function firstOfMonth(d) { return new Date(d.getFullYear(), d.getMonth(), 1); }
function addDays(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
function mondayOf(d) {
  const day = d.getDay(); // 0=Sun..6=Sat
  return addDays(startOfDay(d), day === 0 ? -6 : 1 - day);
}
function iso(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function dateFromIso(s) { return new Date(s + 'T00:00:00'); }
function weekdayOf(isoDate) { return dateFromIso(isoDate).getDay(); }
function pad2(n) { return String(n).padStart(2, '0'); }
function nowHM(d) { return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`; }
function timeToMinutes(t) { const [h, m] = t.split(':').map(Number); return h * 60 + (m || 0); }
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function byName(a, b) { return a.name.localeCompare(b.name, 'es'); }
function slotOrder(a, b) {
  const da = (a.day + 6) % 7, dbb = (b.day + 6) % 7; // Monday first
  return da - dbb || a.time.localeCompare(b.time);
}
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const HHMM_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/* ---------- shared 24h time picker (two <select>s, never the locale's AM/PM input) --- */
const TIME_PICKER_DEFAULT_HOURS = (() => {
  const out = [];
  for (let h = 6; h <= 23; h++) out.push(String(h).padStart(2, '0'));
  return out;
})();
const TIME_PICKER_DEFAULT_MINUTES = (() => {
  const out = [];
  for (let m = 0; m < 60; m += 5) out.push(String(m).padStart(2, '0'));
  return out;
})();

/** Renders a compact "HH : MM" 24h picker (two native <select>s, so it stays keyboard
 *  and screen-reader friendly) into `container`, replacing its content. Hour options
 *  cover 06-23 by default, extended to include the initial value if it falls outside that
 *  (e.g. an existing very early/late session); minutes step every 5 (:00, :05, ... :55)
 *  plus the initial value's minute if it's off-grid. Returns a live { value } accessor. */
function mountTimePicker(container, initial) {
  const [ih, im] = (initial && HHMM_RE.test(initial) ? initial : '16:00').split(':');
  const hours = TIME_PICKER_DEFAULT_HOURS.includes(ih)
    ? TIME_PICKER_DEFAULT_HOURS
    : [...TIME_PICKER_DEFAULT_HOURS, ih].sort();
  const minutes = TIME_PICKER_DEFAULT_MINUTES.includes(im)
    ? TIME_PICKER_DEFAULT_MINUTES
    : [...TIME_PICKER_DEFAULT_MINUTES, im].sort();

  container.classList.add('time-picker');
  container.innerHTML = `
    <select class="time-picker-hour" aria-label="Hora">${hours.map(h => `<option value="${h}" ${h === ih ? 'selected' : ''}>${h}</option>`).join('')}</select>
    <span class="time-picker-sep" aria-hidden="true">:</span>
    <select class="time-picker-min" aria-label="Minutos">${minutes.map(m => `<option value="${m}" ${m === im ? 'selected' : ''}>${m}</option>`).join('')}</select>`;

  const hourEl = container.querySelector('.time-picker-hour');
  const minEl = container.querySelector('.time-picker-min');
  return {
    get value() { return `${hourEl.value}:${minEl.value}`; },
    set value(v) {
      if (!HHMM_RE.test(v)) return;
      const [h, m] = v.split(':');
      if (!hourEl.querySelector(`option[value="${h}"]`)) hourEl.add(new Option(h, h));
      if (!minEl.querySelector(`option[value="${m}"]`)) minEl.add(new Option(m, m));
      hourEl.value = h; minEl.value = m;
    },
  };
}

function emptyDb() {
  return { version: 3, patients: [], changes: [], attendance: [], payments: [], settings: { sessionMinutes: DEFAULT_SESSION_MINUTES, name: '', profession: '' } };
}

/**
 * Migrates any older payload (v1 `{patients,sessions}`, v2 `{schedule,price}` per patient)
 * up to v3 (`schedules`/`prices` dated-history arrays per patient). Idempotent: re-running
 * it on an already-v3 doc just re-sorts each patient's history arrays and returns it as is.
 */
function migrate(raw) {
  let db;
  if (raw && (raw.version === 2 || raw.version === 3)) {
    db = raw;
    if (!db.changes) db.changes = [];
    if (!db.attendance) db.attendance = [];
    if (!db.payments) db.payments = [];
    if (!db.settings) db.settings = { sessionMinutes: DEFAULT_SESSION_MINUTES };
    if (!db.settings.sessionMinutes) db.settings.sessionMinutes = DEFAULT_SESSION_MINUTES;
  } else {
    const legacy = (raw && Array.isArray(raw.patients) && Array.isArray(raw.sessions)) ? raw : { patients: [], sessions: [] };
    const today = iso(new Date());
    const patients = legacy.patients.map((p, i) => {
      const own = legacy.sessions.filter(s => s.patientId === p.id).map(s => s.date).sort();
      return {
        id: p.id,
        name: p.name,
        price: p.price,
        schedule: p.schedule || [],
        active: p.active !== false,
        color: PALETTE[i % PALETTE.length],
        since: own[0] || today,
      };
    });
    const attendance = legacy.sessions.map(s => {
      const p = patients.find(x => x.id === s.patientId);
      const wd = weekdayOf(s.date);
      const slot = p ? p.schedule.find(sl => sl.day === wd) : null;
      return { id: s.id, patientId: s.patientId, date: s.date, time: slot ? slot.time : '', status: 'present', price: s.price };
    });
    db = { version: 2, patients, changes: [], attendance, payments: [], settings: { sessionMinutes: DEFAULT_SESSION_MINUTES } };
  }

  // Optional profile settings (added after v3 shipped): default to empty strings.
  if (typeof db.settings.name !== 'string') db.settings.name = '';
  if (typeof db.settings.profession !== 'string') db.settings.profession = '';

  // v2 -> v3 per patient: one dated history entry from `since`. Skipped for a patient that
  // already has schedules/prices (so re-migrating a v3 doc is a safe no-op for it).
  for (const p of db.patients) {
    if (!Array.isArray(p.schedules) || !p.schedules.length) {
      p.schedules = [{ from: p.since || iso(new Date()), slots: p.schedule || [] }];
    }
    if (!Array.isArray(p.prices) || !p.prices.length) {
      p.prices = [{ from: p.since || iso(new Date()), amount: p.price || 0 }];
    }
    p.schedules.sort((a, b) => a.from.localeCompare(b.from));
    p.prices.sort((a, b) => a.from.localeCompare(b.from));
    delete p.schedule;
    delete p.price;
  }
  db.version = 3;
  return db;
}

/** The slots effective on `isoDate`: the latest `schedules[]` entry with `from <= isoDate`.
 *  Empty before the patient's first entry (should not normally happen — `since` is always
 *  that first `from`). Past days keep the old slots; `isoDate` on/after a later entry's
 *  `from` sees the new ones — this is the only thing `appointmentsOn` needs to know. */
function scheduleOn(patient, isoDate) {
  let best = null;
  for (const e of patient.schedules || []) {
    if (e.from <= isoDate && (!best || e.from > best.from)) best = e;
  }
  return best ? best.slots : [];
}

/** Whether `isoDate` falls inside one of the patient's vacation periods (inclusive;
 *  `to` is always a date). Only the weekly schedule is suppressed — one-off extras stay. */
function onVacation(patient, isoDate) {
  return (patient.vacations || []).some(v => v.from <= isoDate && isoDate <= v.to);
}

/** The vacation period covering `isoDate` (or null). */
function vacationOn(patient, isoDate) {
  return (patient.vacations || []).find(v => v.from <= isoDate && isoDate <= v.to) || null;
}

function addVacation(patient, from, to) {
  (patient.vacations = patient.vacations || []).push({ id: uid(), from, to });
}

/** Ends the vacation covering `isoDate` the day before it (so the patient is back that
 *  day); removes the period outright if it has not started before `isoDate`. */
function endVacationOn(patient, isoDate) {
  const v = vacationOn(patient, isoDate);
  if (!v) return false;
  const prev = iso(addDays(dateFromIso(isoDate), -1));
  if (v.from > prev) patient.vacations = patient.vacations.filter(x => x !== v);
  else v.to = prev;
  return true;
}

/** Vacation periods still relevant on `todayIso` (current or future), soonest first. */
function activeVacations(patient, todayIso) {
  return (patient.vacations || []).filter(v => v.to >= todayIso)
    .sort((a, b) => a.from.localeCompare(b.from));
}

/** The price effective on `isoDate` — same "latest entry not after this date" rule as
 *  `scheduleOn`. Attendance freezes this at marking time, so a past session always charges
 *  what was valid that day even after a later price change. */
function priceOn(patient, isoDate) {
  let best = null;
  for (const e of patient.prices || []) {
    if (e.from <= isoDate && (!best || e.from > best.from)) best = e;
  }
  return best ? best.amount : 0;
}

/** Future-dated (`from > todayIso`) schedule/price entries, oldest first — what the editor
 *  and Pacientes show as "upcoming changes". */
function upcomingChanges(patient, todayIso) {
  const byFrom = (a, b) => a.from.localeCompare(b.from);
  return {
    schedules: (patient.schedules || []).filter(e => e.from > todayIso).sort(byFrom),
    prices: (patient.prices || []).filter(e => e.from > todayIso).sort(byFrom),
  };
}

function scheduleEntriesEqual(a, b) {
  const norm = slots => JSON.stringify([...slots].sort(slotOrder));
  return norm(a.slots) === norm(b.slots);
}

/** Inserts/replaces the `schedules[]` entry for exactly `from` (never touches any other
 *  entry, so past history is never implicitly rewritten), then drops it again if it turns
 *  out identical to the entry immediately before it (no redundant history noise). `from`
 *  is the caller's choice: today for "change it now", a future date to schedule a change. */
function setScheduleFrom(patient, from, slots) {
  let entries = (patient.schedules || []).filter(e => e.from !== from);
  entries.push({ from, slots });
  entries.sort((a, b) => a.from.localeCompare(b.from));
  const idx = entries.findIndex(e => e.from === from);
  if (idx > 0 && scheduleEntriesEqual(entries[idx - 1], entries[idx])) entries.splice(idx, 1);
  patient.schedules = entries;
}

/** Same insert/replace/dedupe rule as `setScheduleFrom`, for `prices[]`. */
function setPriceFrom(patient, from, amount) {
  const rounded = Math.round(amount);
  let entries = (patient.prices || []).filter(e => e.from !== from);
  entries.push({ from, amount: rounded });
  entries.sort((a, b) => a.from.localeCompare(b.from));
  const idx = entries.findIndex(e => e.from === from);
  if (idx > 0 && entries[idx - 1].amount === entries[idx].amount) entries.splice(idx, 1);
  patient.prices = entries;
}

/** Removes one scheduled (future) history entry. Refuses silently on a today-or-past
 *  `from` — deleting history is never offered, only undoing a not-yet-effective change. */
function deleteDatedEntry(entries, from, todayIso) {
  if (!(from > todayIso)) return entries;
  return entries.filter(e => e.from !== from);
}

/** Sorts a prospective `prices[]` (or `schedules[]`-shaped) list by `from`, keeps one entry
 *  per date (last write wins for a repeated date), and drops a later entry whose `amount`
 *  equals its immediate predecessor's — no redundant history noise. Used by the full price
 *  history editor, where several rows can be added/edited/removed before one save, and by
 *  voice's price_change (appending one entry to the patient's current history). */
function normalizePriceEntries(entries) {
  const byFrom = new Map();
  for (const e of entries) byFrom.set(e.from, { from: e.from, amount: Math.round(Number(e.amount)) });
  const sorted = [...byFrom.values()].sort((a, b) => a.from.localeCompare(b.from));
  const out = [];
  for (const e of sorted) {
    if (out.length && out[out.length - 1].amount === e.amount) continue;
    out.push(e);
  }
  return out;
}

/** Which of this patient's already-marked `present` attendance records would charge a
 *  different price under `newPrices` (a prospective full `prices[]` replacement) — the
 *  re-pricing impact of editing past price history. Pure: reads `db`, mutates nothing. */
function affectedAttendanceForRepricing(db, patientId, newPrices) {
  const candidate = { prices: newPrices };
  return db.attendance
    .filter(a => a.patientId === patientId && a.status === 'present')
    .map(a => ({ record: a, oldPrice: a.price, newPrice: priceOn(candidate, a.date) }))
    .filter(x => x.newPrice !== x.oldPrice);
}

/** Commits a full price-history replacement and rewrites the given already-affected
 *  attendance records' frozen price to match. `affected` must come from
 *  `affectedAttendanceForRepricing` against the same `newPrices`. Payments are untouched. */
function applyPriceHistory(db, patientId, newPrices, affected) {
  const p = findPatient(db, patientId);
  if (!p) return;
  p.prices = newPrices;
  for (const { record, newPrice } of affected) record.price = newPrice;
}

/** Groups re-pricing-affected records by "YYYY-MM" with before/after totals, for the price
 *  history editor's confirmation step. */
function repricingMonthlyBreakdown(affected) {
  const byMonth = new Map();
  for (const { record, oldPrice, newPrice } of affected) {
    const month = record.date.slice(0, 7);
    if (!byMonth.has(month)) byMonth.set(month, { month, before: 0, after: 0 });
    const m = byMonth.get(month);
    m.before += oldPrice;
    m.after += newPrice;
  }
  return [...byMonth.values()].sort((a, b) => a.month.localeCompare(b.month));
}

function findPatient(db, id) { return db.patients.find(p => p.id === id); }

/** Positive = the patient owes this amount; negative = they have a credit ("a favor"). */
function balanceOf(db, patientId) {
  const owed = db.attendance
    .filter(a => a.patientId === patientId && a.status === 'present')
    .reduce((t, a) => t + a.price, 0);
  const paid = db.payments
    .filter(p => p.patientId === patientId)
    .reduce((t, p) => t + p.amount, 0);
  return owed - paid;
}

function recordPayment(db, patientId, date, amount, note) {
  const payment = { id: uid(), patientId, date, amount: Math.round(amount) };
  if (note) payment.note = note;
  db.payments.push(payment);
  return payment;
}

function deletePayment(db, paymentId) {
  db.payments = db.payments.filter(p => p.id !== paymentId);
}

/** Monday (as "YYYY-MM-DD") of the week containing `isoDate`, computed with UTC date
 *  math on the string alone so it never depends on the runtime's local timezone/DST. */
function mondayOfIsoUtc(isoDate) {
  const d = new Date(isoDate + 'T00:00:00Z');
  const day = d.getUTCDay();
  d.setUTCDate(d.getUTCDate() + (day === 0 ? -6 : 1 - day));
  return d.toISOString().slice(0, 10);
}

/** Whole weeks between the Mondays of two ISO dates (negative when `isoB` is earlier). */
function weeksBetweenIsoUtc(isoA, isoB) {
  const a = Date.parse(mondayOfIsoUtc(isoA) + 'T00:00:00Z');
  const b = Date.parse(mondayOfIsoUtc(isoB) + 'T00:00:00Z');
  return Math.round((b - a) / (7 * 24 * 60 * 60 * 1000));
}

/** Whether a weekly/biweekly schedule slot produces an occurrence on `isoDate`.
 *  every=1 (or missing): every matching weekday. every=2: only weeks whose Monday is an
 *  even number of weeks away from anchor's Monday — works for dates before anchor too,
 *  since JS's `%` on a negative even number is still `0`/`-0`. */
function slotOccursOn(slot, isoDate) {
  if (slot.day !== weekdayOf(isoDate)) return false;
  const every = slot.every || 1;
  if (every === 1) return true;
  if (!slot.anchor) return true; // biweekly with no recorded anchor: fail open to weekly
  return weeksBetweenIsoUtc(slot.anchor, isoDate) % 2 === 0;
}

/**
 * Computes the sorted list of appointments that fall on `isoDate`, combining the
 * patient's weekly schedule with one-off changes (move / cancel / extra), and
 * attaches attendance status. This is the single source of truth for Hoy, Semana
 * and Mes — they must never scan `schedule`/`attendance` directly.
 * Returns: { patientId, date, time, moved: {fromDate,fromTime}|null, extra, status }[]
 */
function appointmentsOn(db, isoDate) {
  const out = [];
  const todayIso = iso(new Date());

  for (const p of db.patients) {
    if (p.since && isoDate < p.since) continue;
    // "Dar de baja" (active:false) stops everything scheduled from today on; days before
    // today keep being computed so already-marked history still shows on its day.
    if (p.active === false && isoDate >= todayIso) continue;
    const slots = onVacation(p, isoDate) ? [] : scheduleOn(p, isoDate).filter(sl => slotOccursOn(sl, isoDate));
    for (const slot of slots) {
      const removed = db.changes.some(c =>
        (c.kind === 'move' || c.kind === 'cancel') &&
        c.patientId === p.id && c.date === isoDate && c.time === slot.time);
      if (removed) continue;
      out.push({ patientId: p.id, date: isoDate, time: slot.time, moved: null, extra: false });
    }
    for (const c of db.changes) {
      if (c.kind === 'move' && c.patientId === p.id && c.toDate === isoDate) {
        out.push({ patientId: p.id, date: isoDate, time: c.toTime, moved: { fromDate: c.date, fromTime: c.time }, extra: false });
      } else if (c.kind === 'extra' && c.patientId === p.id && c.date === isoDate) {
        out.push({ patientId: p.id, date: isoDate, time: c.time, moved: null, extra: true });
      }
    }
  }

  const withStatus = out.map(a => {
    const att = db.attendance.find(x => x.patientId === a.patientId && x.date === a.date && x.time === a.time);
    return Object.assign({}, a, { status: att ? att.status : null });
  });

  // Legacy / unmatched attendance records still must show up on their day.
  for (const att of db.attendance.filter(x => x.date === isoDate)) {
    const already = withStatus.some(a => a.patientId === att.patientId && a.time === att.time);
    if (!already) {
      withStatus.push({ patientId: att.patientId, date: isoDate, time: att.time || '', moved: null, extra: false, status: att.status, legacy: true });
    }
  }

  withStatus.sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'));
  return withStatus;
}

/** Appointments for a list of ISO dates, flattened and still date-sorted. */
function appointmentsInRange(db, isoDates) {
  return isoDates.flatMap(d => appointmentsOn(db, d));
}

function findOccurrence(db, patientId, isoDate) {
  return appointmentsOn(db, isoDate).find(a => a.patientId === patientId) || null;
}

/**
 * This patient's occurrences over the next `days` days (today inclusive), for the patient
 * editor's "Próximas sesiones" list. Unlike `appointmentsOn` — which simply omits a
 * cancelled regular slot, since it's not meant to happen — a cancelled slot is INCLUDED
 * here (marked `kind:'cancelled'`) so it can be shown and undone. A moved slot is listed
 * once, at its new date (`kind:'moved'`), not at the original one.
 */
function upcomingOccurrences(db, patientId, todayIso, days = 21) {
  const p = findPatient(db, patientId);
  if (!p || p.active === false) return [];
  const today = dateFromIso(todayIso);
  const endIso = iso(addDays(today, days));
  const out = [];
  for (let i = 0; i < days; i++) {
    const dISO = iso(addDays(today, i));
    if (p.since && dISO < p.since) continue;
    const slots = onVacation(p, dISO) ? [] : scheduleOn(p, dISO).filter(sl => slotOccursOn(sl, dISO));
    for (const slot of slots) {
      const moved = db.changes.find(c => c.kind === 'move' && c.patientId === patientId && c.date === dISO && c.time === slot.time);
      if (moved) continue; // represented once, at its toDate, below
      const cancelled = db.changes.find(c => c.kind === 'cancel' && c.patientId === patientId && c.date === dISO && c.time === slot.time);
      out.push({ date: dISO, time: slot.time, kind: cancelled ? 'cancelled' : 'regular', changeId: cancelled ? cancelled.id : null });
    }
  }
  for (const c of db.changes) {
    if (c.patientId !== patientId) continue;
    if (c.kind === 'move' && c.toDate >= todayIso && c.toDate < endIso) {
      out.push({ date: c.toDate, time: c.toTime, kind: 'moved', fromDate: c.date, fromTime: c.time, changeId: c.id });
    } else if (c.kind === 'extra' && c.date >= todayIso && c.date < endIso) {
      out.push({ date: c.date, time: c.time, kind: 'extra', changeId: c.id });
    }
  }
  out.sort((a, b) => (a.date + (a.time || '99:99')).localeCompare(b.date + (b.time || '99:99')));
  return out;
}

/** Builds the JSON context sent to /api/voice alongside the spoken/typed text. */
/** "Martina López" -> "Martina L." — patients are children, so only a first name + surname
 *  initial goes to the (partly third-party, free-tier) LLM, never a full name. */
function shortName(name) {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return parts[0] || '';
  return `${parts[0]} ${parts[parts.length - 1][0]}.`;
}

/** Replaces any short names (as sent to the LLM) found in its reply with the matching
 *  patient's full name, so what she reads always uses the name she actually typed in. */
function deanonymizeReply(db, reply) {
  let out = String(reply || '');
  for (const p of db.patients) {
    const short = shortName(p.name);
    if (short) out = out.split(short).join(p.name);
  }
  return out;
}

function buildVoiceContext(db) {
  const today = new Date();
  const todayIso = iso(today);
  const next14Days = [];
  for (let i = 0; i < 14; i++) { const d = addDays(today, i); next14Days.push(`${iso(d)} ${DAYS[d.getDay()]}`); }
  const prev7Days = [];
  for (let i = 1; i <= 7; i++) { const d = addDays(today, -i); prev7Days.push(`${iso(d)} ${DAYS[d.getDay()]}`); }

  const patients = db.patients.map(p => ({
    id: p.id, name: shortName(p.name), active: p.active, balance: balanceOf(db, p.id),
    price: priceOn(p, todayIso), schedule: scheduleOn(p, todayIso),
    priceHistory: p.prices.map(e => ({ from: e.from, amount: e.amount })),
    scheduledSchedule: upcomingChanges(p, todayIso).schedules.map(e => ({ from: e.from, slots: e.slots })),
    vacations: activeVacations(p, todayIso).map(v => ({ from: v.from, to: v.to })),
  }));

  const weekStart = mondayOf(today);
  const rangeDates = [];
  for (let i = 0; i < 14; i++) rangeDates.push(iso(addDays(weekStart, i)));
  const appointments = rangeDates.flatMap(d =>
    appointmentsOn(db, d).filter(a => findPatient(db, a.patientId)).map(a => ({
      patientId: a.patientId, date: a.date, time: a.time, status: a.status,
      moved: !!a.moved, extra: !!a.extra,
    })));

  const prefix = todayIso.slice(0, 7);
  const present = db.attendance.filter(a => a.date.startsWith(prefix) && a.status === 'present');
  const monthTotals = { month: prefix, total: present.reduce((t, s) => t + s.price, 0), sessions: present.length };

  // Only the profession (free text, no personal data) goes to the model — never the
  // user's name, contact data or notes.
  return {
    profession: (db.settings && db.settings.profession) || '',
    today: todayIso, todayWeekday: DAYS[today.getDay()], now: nowHM(today),
    next14Days, prev7Days, patients, appointments, monthTotals,
  };
}

function describeDate(isoStr) {
  const d = dateFromIso(isoStr);
  return `${DAY_SHORT[d.getDay()]} ${d.getDate()}/${d.getMonth() + 1}`;
}

/** Returns an error string if the action is invalid, or null if it may be applied. */
function validateVoiceAction(db, a) {
  if (!a || typeof a !== 'object' || typeof a.type !== 'string') return 'acción inválida';
  const scheduleOk = s => Array.isArray(s) && s.every(sl => sl && Number.isInteger(sl.day) && sl.day >= 0 && sl.day <= 6 && HHMM_RE.test(sl.time) &&
    (sl.every === undefined || sl.every === 1 || sl.every === 2) &&
    (sl.every !== 2 || (typeof sl.anchor === 'string' && ISO_DATE_RE.test(sl.anchor))));
  switch (a.type) {
    case 'mark_attendance':
      if (!findPatient(db, a.patientId)) return 'paciente inexistente';
      if (!ISO_DATE_RE.test(a.date)) return 'fecha inválida';
      if (a.status !== 'present' && a.status !== 'absent') return 'estado inválido';
      return null;
    case 'reschedule_once':
      if (!findPatient(db, a.patientId)) return 'paciente inexistente';
      if (!ISO_DATE_RE.test(a.fromDate) || !ISO_DATE_RE.test(a.toDate)) return 'fecha inválida';
      if (!HHMM_RE.test(a.toTime)) return 'hora inválida';
      if (!findOccurrence(db, a.patientId, a.fromDate)) return 'no hay sesión en esa fecha';
      return null;
    case 'cancel_once':
      if (!findPatient(db, a.patientId)) return 'paciente inexistente';
      if (!ISO_DATE_RE.test(a.date)) return 'fecha inválida';
      if (!findOccurrence(db, a.patientId, a.date)) return 'no hay sesión en esa fecha';
      return null;
    case 'add_once':
      if (!findPatient(db, a.patientId)) return 'paciente inexistente';
      if (!ISO_DATE_RE.test(a.date)) return 'fecha inválida';
      if (!HHMM_RE.test(a.time)) return 'hora inválida';
      return null;
    case 'add_patient':
      if (typeof a.name !== 'string' || !a.name.trim()) return 'falta el nombre';
      if (!(Number(a.price) >= 0)) return 'precio inválido';
      if (a.schedule !== undefined && !scheduleOk(a.schedule)) return 'horario inválido';
      return null;
    case 'update_patient':
      if (!findPatient(db, a.patientId)) return 'paciente inexistente';
      if (a.price !== undefined && !(Number(a.price) >= 0)) return 'precio inválido';
      if (a.schedule !== undefined && !scheduleOk(a.schedule)) return 'horario inválido';
      if (a.name !== undefined && (typeof a.name !== 'string' || !a.name.trim())) return 'nombre inválido';
      return null;
    case 'schedule_change':
      if (!findPatient(db, a.patientId)) return 'paciente inexistente';
      if (typeof a.from !== 'string' || !ISO_DATE_RE.test(a.from)) return 'fecha inválida';
      if (!scheduleOk(a.schedule)) return 'horario inválido';
      return null;
    case 'price_change':
      if (!findPatient(db, a.patientId)) return 'paciente inexistente';
      if (typeof a.from !== 'string' || !ISO_DATE_RE.test(a.from)) return 'fecha inválida';
      if (!(Number(a.amount) > 0)) return 'precio inválido';
      return null;
    case 'deactivate_patient':
      if (!findPatient(db, a.patientId)) return 'paciente inexistente';
      return null;
    case 'set_vacation':
      if (!findPatient(db, a.patientId)) return 'paciente inexistente';
      if (typeof a.from !== 'string' || !ISO_DATE_RE.test(a.from)) return 'fecha inválida';
      if (typeof a.to !== 'string' || !ISO_DATE_RE.test(a.to) || a.to < a.from) return 'falta la fecha de vuelta';
      return null;
    case 'end_vacation':
      if (!findPatient(db, a.patientId)) return 'paciente inexistente';
      if (typeof a.date !== 'string' || !ISO_DATE_RE.test(a.date)) return 'fecha inválida';
      if (!vacationOn(findPatient(db, a.patientId), a.date)) return 'no está de vacaciones en esa fecha';
      return null;
    case 'record_payment': {
      if (!findPatient(db, a.patientId)) return 'paciente inexistente';
      if (!ISO_DATE_RE.test(a.date)) return 'fecha inválida';
      if (a.amount !== null && a.amount !== undefined && !(Number(a.amount) > 0)) return 'monto inválido';
      if (a.amount === null || a.amount === undefined) {
        if (!(balanceOf(db, a.patientId) > 0)) return 'no debe nada';
      }
      return null;
    }
    default:
      return 'tipo de acción desconocido';
  }
}

function describeVoiceAction(db, a) {
  const p = findPatient(db, a.patientId);
  const name = p ? p.name : '';
  switch (a.type) {
    case 'mark_attendance':
      return `${name}: ${a.status === 'present' ? 'vino' : 'no vino'} el ${describeDate(a.date)}`;
    case 'reschedule_once':
      return `${name}: pasa del ${describeDate(a.fromDate)} al ${describeDate(a.toDate)} ${a.toTime} (solo esta vez)`;
    case 'cancel_once':
      return `${name}: sesión del ${describeDate(a.date)} cancelada`;
    case 'add_once':
      return `${name}: sesión extra el ${describeDate(a.date)} a las ${a.time}`;
    case 'add_patient':
      return `Paciente agregado: ${a.name}`;
    case 'update_patient':
      return `${name}: datos actualizados`;
    case 'schedule_change':
      return `${name}: desde el ${describeDateShort(a.from)} viene ${slotsText(a.schedule)}`;
    case 'price_change': {
      const base = `${name}: ${moneyFmt(Number(a.amount))} desde el ${describeDateShort(a.from)}`;
      if (!p) return base;
      const normalized = normalizePriceEntries([...p.prices, { from: a.from, amount: Number(a.amount) }]);
      const affected = affectedAttendanceForRepricing(db, a.patientId, normalized);
      return affected.length
        ? `${base}, se actualizaron ${affected.length} ${affected.length === 1 ? 'sesión' : 'sesiones'}`
        : base;
    }
    case 'deactivate_patient':
      return `${name}: dado de baja`;
    case 'set_vacation':
      return `${name}: vacaciones del ${describeDateShort(a.from)} al ${describeDateShort(a.to)}`;
    case 'end_vacation':
      return `${name}: vuelve de vacaciones el ${describeDateShort(a.date)}`;
    case 'record_payment': {
      const amount = (a.amount === null || a.amount === undefined) ? balanceOf(db, a.patientId) : Number(a.amount);
      return `${name}: pagó ${moneyFmt(amount)}`;
    }
    default:
      return '';
  }
}

/** Applies one already-validated voice action to `db` in place. */
function applyVoiceAction(db, a) {
  switch (a.type) {
    case 'mark_attendance': {
      const appt = findOccurrence(db, a.patientId, a.date);
      markAttendance(db, a.patientId, a.date, appt ? appt.time : '', a.status);
      return;
    }
    case 'reschedule_once':
      rescheduleOccurrence(db, a.patientId, a.fromDate, a.toDate, a.toTime);
      return;
    case 'cancel_once':
      cancelOccurrence(db, a.patientId, a.date);
      return;
    case 'add_once':
      addExtraOccurrence(db, a.patientId, a.date, a.time);
      return;
    case 'add_patient': {
      const since = iso(new Date());
      db.patients.push({
        id: uid(), name: a.name.trim(), active: true, color: nextColor(db), since,
        schedules: [{ from: since, slots: a.schedule || [] }],
        prices: [{ from: since, amount: Math.round(Number(a.price)) }],
      });
      return;
    }
    case 'update_patient': {
      const p = findPatient(db, a.patientId);
      const todayIso = iso(new Date());
      if (a.name !== undefined) p.name = a.name.trim();
      if (a.price !== undefined) setPriceFrom(p, todayIso, Number(a.price));
      if (a.schedule !== undefined) setScheduleFrom(p, todayIso, a.schedule);
      return;
    }
    case 'schedule_change':
      setScheduleFrom(findPatient(db, a.patientId), a.from, a.schedule);
      return;
    case 'price_change': {
      const p = findPatient(db, a.patientId);
      const normalized = normalizePriceEntries([...p.prices, { from: a.from, amount: Number(a.amount) }]);
      const affected = affectedAttendanceForRepricing(db, a.patientId, normalized);
      applyPriceHistory(db, a.patientId, normalized, affected);
      return;
    }
    case 'deactivate_patient':
      findPatient(db, a.patientId).active = false;
      return;
    case 'set_vacation':
      addVacation(findPatient(db, a.patientId), a.from, a.to);
      return;
    case 'end_vacation':
      endVacationOn(findPatient(db, a.patientId), a.date);
      return;
    case 'record_payment': {
      const amount = (a.amount === null || a.amount === undefined) ? balanceOf(db, a.patientId) : Math.round(Number(a.amount));
      recordPayment(db, a.patientId, a.date, amount);
      return;
    }
  }
}

/** Moves one occurrence to another date/time. Fixed weekly schedule is never touched. */
function rescheduleOccurrence(db, patientId, fromDate, toDate, toTime) {
  const appt = findOccurrence(db, patientId, fromDate);
  if (!appt) return false;
  if (appt.extra) {
    const c = db.changes.find(c => c.kind === 'extra' && c.patientId === patientId && c.date === fromDate && c.time === appt.time);
    if (c) { c.date = toDate; c.time = toTime; return true; }
  }
  if (appt.moved) {
    const c = db.changes.find(c => c.kind === 'move' && c.patientId === patientId && c.toDate === fromDate && c.toTime === appt.time);
    if (c) { c.toDate = toDate; c.toTime = toTime; return true; }
  }
  db.changes.push({ id: uid(), patientId, kind: 'move', date: fromDate, time: appt.time, toDate, toTime });
  return true;
}

/** Cancels one occurrence (does not touch the fixed weekly schedule). */
function cancelOccurrence(db, patientId, date) {
  const appt = findOccurrence(db, patientId, date);
  if (!appt) return false;
  if (appt.extra) {
    db.changes = db.changes.filter(c => !(c.kind === 'extra' && c.patientId === patientId && c.date === date && c.time === appt.time));
    return true;
  }
  if (appt.moved) {
    db.changes = db.changes.filter(c => !(c.kind === 'move' && c.patientId === patientId && c.toDate === date && c.toTime === appt.time));
    return true;
  }
  db.changes.push({ id: uid(), patientId, kind: 'cancel', date, time: appt.time });
  return true;
}

/** Adds an extra (one-off) session for a patient on a date/time outside their usual schedule. */
function addExtraOccurrence(db, patientId, date, time) {
  db.changes.push({ id: uid(), patientId, kind: 'extra', date, time });
}

/** Removes one one-off change (move/cancel/extra) by id — the "Deshacer" for a single
 *  occurrence in the patient editor's "Próximas sesiones" list. Restores the regular
 *  occurrence (or simply removes an extra one); the fixed schedule is never touched. */
function removeChange(db, changeId) {
  db.changes = db.changes.filter(c => c.id !== changeId);
}

/** Marks/updates attendance for one occurrence. Price is frozen at the patient's current price. */
function markAttendance(db, patientId, date, time, status) {
  const prev = db.attendance.find(a => a.patientId === patientId && a.date === date && a.time === time);
  db.attendance = db.attendance.filter(a => a !== prev);
  const p = findPatient(db, patientId);
  const price = status === 'present' ? (p ? priceOn(p, date) : 0) : 0;
  const rec = { id: uid(), patientId, date, time: time || '', status, price };
  if (status === 'present' && prev && prev.note) rec.note = prev.note; // a session note survives a re-mark
  db.attendance.push(rec);
}

function findAttendance(db, patientId, date, time) {
  return db.attendance.find(a => a.patientId === patientId && a.date === date && a.time === (time || ''));
}

function unmarkAttendance(db, patientId, date, time) {
  db.attendance = db.attendance.filter(a => !(a.patientId === patientId && a.date === date && a.time === time));
}

/* ---------- patient file, WhatsApp, statements, CSV (pure; no DOM) ---------- */

const NOTE_MAX = 2000;

/** Lowercase, accent-free key for the Pacientes search. */
function searchKey(s) {
  return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

/** Digits for a wa.me link from a free-typed Argentine phone, or '' when unusable.
 *  "0351 15 555-1234" -> 5493515551234 · "+54 9 11 2345-6789" -> 5491123456789 ·
 *  "11 2345 6789" -> 5491123456789 · "+54 11 2345 6789" -> 5491123456789 (WhatsApp needs
 *  the mobile 9). Any other number that already starts with 54 is kept as typed. */
function normalizeWaPhone(raw) {
  let d = String(raw || '').replace(/\D/g, '');
  if (d.startsWith('0')) d = d.slice(1); // trunk prefix
  if (d.length < 8) return '';
  if (d.startsWith('54') && !d.startsWith('549') && d.length === 12) return '549' + d.slice(2);
  if (d.startsWith('54')) return d;
  if (d.length === 12) {
    // Old mobile format: area code (2-4 digits) + "15" + subscriber number = 10 digits without the 15.
    for (const i of [2, 3, 4]) {
      if (d.slice(i, i + 2) === '15') { d = d.slice(0, i) + d.slice(i + 2); break; }
    }
  }
  return '549' + d;
}

function waLink(phone, text) {
  const digits = normalizeWaPhone(phone);
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

function firstWord(s) { return String(s || '').trim().split(/\s+/)[0] || ''; }

/** The reminder message for one appointment. `occ` is { date, time }. */
function reminderText(db, patient, occ) {
  const guardian = firstWord(patient.contact && patient.contact.guardian);
  const d = dateFromIso(occ.date);
  const profile = (db.settings && db.settings.name) || '';
  return `Hola${guardian ? ' ' + guardian : ''}! Te recuerdo el turno de ${firstWord(patient.name)} el ${DAYS[d.getDay()].toLowerCase()} ${d.getDate()}/${d.getMonth() + 1} a las ${occ.time}.${profile ? ' — ' + profile : ''}`;
}

/** The patient's next non-cancelled occurrence from `now` on (within 4 weeks), or null. */
function nextReminderOccurrence(db, patientId, now) {
  const todayIso = iso(now), hm = nowHM(now);
  return upcomingOccurrences(db, patientId, todayIso, 28)
    .find(o => o.kind !== 'cancelled' && o.time && (o.date > todayIso || o.time >= hm)) || null;
}

/** Plain-text monthly statement for one patient. `prefix` is "YYYY-MM". Absences carry no
 *  price (markAttendance freezes 0), so only present sessions are listed and charged. */
function buildStatement(db, patientId, prefix) {
  const p = findPatient(db, patientId);
  if (!p) return '';
  const [y, m] = prefix.split('-').map(Number);
  const sessions = db.attendance
    .filter(a => a.patientId === patientId && a.status === 'present' && a.date.startsWith(prefix))
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || ''));
  const total = sessions.reduce((t, a) => t + a.price, 0);
  const paid = db.payments
    .filter(x => x.patientId === patientId && x.date.startsWith(prefix))
    .reduce((t, x) => t + x.amount, 0);
  const balance = balanceOf(db, patientId);
  const days = sessions.map(a => describeDateShort(a.date)).join(', ');
  const lines = [
    `Resumen de ${MONTHS[m - 1]} ${y} — ${p.name}`,
    `Sesiones: ${sessions.length}${days ? ` (${days})` : ''}`,
    `Total: ${moneyFmt(total)}`,
    `Pagos del mes: ${moneyFmt(paid)}`,
    balance < 0 ? `Saldo a favor: ${moneyFmt(-balance)}` : `Saldo pendiente: ${moneyFmt(balance)}`,
  ];
  const who = [db.settings && db.settings.name, db.settings && db.settings.profession].filter(Boolean).join(' — ');
  if (who) lines.push(who);
  return lines.join('\n');
}

/** One CSV cell: quoted when needed, and neutralized against spreadsheet formula injection. */
function csvCell(v) {
  let t = String(v == null ? '' : v);
  if (/^[=+\-@\t\r]/.test(t)) t = "'" + t;
  return /[;"\r\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
}

/** Month export for the accountant: semicolon-separated, UTF-8 BOM, one row per session,
 *  absence and payment. Only payment notes are included — never clinical session notes. */
function buildMonthCsv(db, prefix) {
  const name = id => { const p = findPatient(db, id); return p ? p.name : ''; };
  const rows = [];
  for (const a of db.attendance) {
    if (!a.date.startsWith(prefix)) continue;
    const present = a.status === 'present';
    rows.push({ date: a.date, sort: a.time || '', cells: [a.date, name(a.patientId), present ? 'Sesión' : 'Ausencia', present ? Math.round(a.price) : 0, ''] });
  }
  for (const x of db.payments) {
    if (!x.date.startsWith(prefix)) continue;
    rows.push({ date: x.date, sort: '99:99', cells: [x.date, name(x.patientId), 'Pago', Math.round(x.amount), x.note || ''] });
  }
  rows.sort((a, b) => a.date.localeCompare(b.date) || a.sort.localeCompare(b.sort));
  const lines = [['fecha', 'paciente', 'tipo', 'importe', 'nota'].join(';')]
    .concat(rows.map(r => r.cells.map(csvCell).join(';')));
  return { count: rows.length, text: '\uFEFF' + lines.join('\r\n') + '\r\n' };
}

function nextColor(db) { return PALETTE[db.patients.length % PALETTE.length]; }

/* ============================================================
   App state, storage, rendering
   ============================================================ */

const app = document.getElementById('app');
const state = {
  view: 'hoy',
  day: startOfDay(new Date()),
  week: mondayOf(new Date()),
  month: firstOfMonth(new Date()),
  editing: null,
  patientSearch: '',
};
let db = null;
let userId = null;
let userEmail = null;
let docVersion = 0;
let dirty = false;
let pushInFlight = false;
let pushQueued = false;
let saveDebounceTimer = null;

function cacheKeyFor(id) { return `consultorio.cache.${id}`; }
function persistCache(id, dbObj, version) {
  try { localStorage.setItem(cacheKeyFor(id), JSON.stringify({ db: dbObj, version })); } catch {}
}
function readCache(id) {
  try {
    const raw = localStorage.getItem(cacheKeyFor(id));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.db) return parsed;
  } catch {}
  return null;
}

function setSyncIndicator(show) {
  const el = document.getElementById('sync-indicator');
  if (el) el.hidden = !show;
}

/** Local mutations call this. Persists an instant local cache, then debounces a PUT to
 *  the server so rapid successive edits (e.g. several voice actions) coalesce into one. */
function save() {
  if (!userId) return;
  persistCache(cacheKeyFor(userId), db, docVersion);
  dirty = true;
  clearTimeout(saveDebounceTimer);
  saveDebounceTimer = setTimeout(pushToServer, 500);
}

async function pushToServer() {
  if (!userId) return;
  if (pushInFlight) { pushQueued = true; return; }
  pushInFlight = true;
  try {
    const res = await fetch('/api/data', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ data: db, baseVersion: docVersion }),
    });
    if (res.status === 409) {
      const body = await res.json();
      db = body.data ? migrate(body.data) : emptyDb();
      docVersion = body.version;
      dirty = false;
      persistCache(cacheKeyFor(userId), db, docVersion);
      render();
      toast('Se actualizó desde otro dispositivo');
      setSyncIndicator(false);
    } else if (res.ok) {
      const body = await res.json();
      docVersion = body.version;
      persistCache(cacheKeyFor(userId), db, docVersion);
      dirty = false;
      setSyncIndicator(false);
    } else {
      setSyncIndicator(true);
    }
  } catch {
    setSyncIndicator(true); // offline or unreachable: stays dirty, retried below
  } finally {
    pushInFlight = false;
    if (pushQueued) { pushQueued = false; pushToServer(); }
  }
}

window.addEventListener('online', () => { if (dirty) pushToServer(); });
setInterval(() => { if (dirty) pushToServer(); }, 15000);

/* ---------- auth + boot ---------- */
const authView = document.getElementById('auth-view');
const authForm = document.getElementById('auth-form');
const authError = document.getElementById('auth-error');
const authSubmit = document.getElementById('auth-submit');
const authToggle = document.getElementById('auth-toggle');
let authMode = 'login';
const settingsBtn = document.getElementById('settings-btn');
settingsBtn.innerHTML = GEAR;

function showAuthView() {
  authView.hidden = false;
  document.querySelector('nav.tabs').hidden = true;
  document.getElementById('mic-fab').hidden = true;
  settingsBtn.hidden = true;
  app.hidden = true;
}
function hideAuthView() {
  authView.hidden = true;
  document.querySelector('nav.tabs').hidden = false;
  document.getElementById('mic-fab').hidden = false;
  settingsBtn.hidden = false;
  app.hidden = false;
}
const authHeading = document.getElementById('auth-heading');
const authEmailLabel = document.getElementById('auth-email-label');
const authPwLabel = document.getElementById('auth-pw-label');
const authForgot = document.getElementById('auth-forgot');
const authInfo = document.getElementById('auth-info');
let resetToken = '';
/** authMode: 'login' | 'signup' | 'forgot' (ask for the reset mail) | 'reset' (new password). */
function updateAuthUi() {
  const m = authMode;
  const recovery = m === 'forgot' || m === 'reset';
  authSubmit.textContent = { login: 'Entrar', signup: 'Crear cuenta gratis', forgot: 'Mandarme el enlace', reset: 'Guardar contraseña' }[m];
  authSubmit.hidden = false;
  authView.classList.toggle('signup', m === 'signup');
  authView.classList.toggle('recovery', recovery);
  authToggle.textContent = { login: '¿No tenés cuenta? Creá una', signup: '¿Ya tenés cuenta? Entrá', forgot: 'Volver', reset: 'Pedir un enlace nuevo' }[m];
  authHeading.hidden = !recovery;
  authHeading.textContent = m === 'forgot' ? 'Recuperar contraseña' : 'Nueva contraseña';
  authEmailLabel.hidden = m === 'reset';
  authPwLabel.hidden = m === 'forgot';
  authForgot.hidden = m !== 'login';
  authError.hidden = true;
  authInfo.hidden = true;
  authForm.elements.password.autocomplete = m === 'login' ? 'current-password' : 'new-password';
}
const pwToggle = document.getElementById('pw-toggle');
pwToggle.addEventListener('click', () => {
  const input = authForm.elements.password;
  const show = input.type === 'password';
  input.type = show ? 'text' : 'password';
  pwToggle.setAttribute('aria-pressed', String(show));
  pwToggle.setAttribute('aria-label', show ? 'Ocultar contraseña' : 'Mostrar contraseña');
  pwToggle.querySelector('.eye-on').hidden = show;
  pwToggle.querySelector('.eye-off').hidden = !show;
});
authToggle.addEventListener('click', () => {
  authMode = { login: 'signup', signup: 'login', forgot: 'login', reset: 'forgot' }[authMode];
  updateAuthUi();
});
authForgot.addEventListener('click', () => { authMode = 'forgot'; updateAuthUi(); });
authForm.addEventListener('submit', async e => {
  e.preventDefault();
  const email = authForm.elements.email.value.trim();
  const password = authForm.elements.password.value;
  authError.hidden = true;
  authSubmit.disabled = true;
  try {
    if (authMode === 'forgot') {
      const res = await fetch('/api/password/forgot', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email }),
      });
      if (res.ok) { authInfo.hidden = false; authSubmit.hidden = true; return; }
      const body = await res.json().catch(() => ({}));
      authError.textContent = body.error || 'No se pudo completar la acción';
      authError.hidden = false;
      return;
    }
    if (authMode === 'reset') {
      const res = await fetch('/api/password/reset', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: resetToken, password }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        authError.textContent = body.error || 'No se pudo completar la acción';
        authError.hidden = false;
        return;
      }
      resetToken = '';
      history.replaceState(null, '', location.pathname + location.search);
      authMode = 'login';
      updateAuthUi();
      authForm.elements.password.value = '';
      await afterLogin(body);
      return;
    }
    const res = await fetch(authMode === 'login' ? '/api/login' : '/api/signup', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      authError.textContent = res.status === 409 ? 'Ya existe una cuenta con ese mail'
        : res.status === 401 ? 'Mail o contraseña incorrectos'
        : (body.error || 'No se pudo completar la acción');
      authError.hidden = false;
      return;
    }
    await afterLogin(body);
  } catch {
    authError.textContent = 'No se pudo conectar con el servidor';
    authError.hidden = false;
  } finally {
    authSubmit.disabled = false;
  }
});

/** Runs once, right after a successful login/signup or a boot-time GET /api/me hit. Loads
 *  the account's server doc (importing pre-existing local v1/v2 data on a first login with
 *  an empty server doc), falls back to the per-user local cache when offline. */
async function afterLogin({ id, email }) {
  userId = id;
  userEmail = email;

  let serverDoc = null;
  try {
    const res = await fetch('/api/data');
    if (res.ok) serverDoc = await res.json();
  } catch { /* offline: handled below */ }

  if (serverDoc && serverDoc.data) {
    db = migrate(serverDoc.data);
    docVersion = serverDoc.version;
    persistCache(cacheKeyFor(userId), db, docVersion);
  } else if (serverDoc && serverDoc.data === null) {
    const legacyRaw = localStorage.getItem(KEY);
    if (legacyRaw) {
      try { db = migrate(JSON.parse(legacyRaw)); } catch { db = emptyDb(); }
    } else {
      db = emptyDb();
    }
    docVersion = 0;
    persistCache(cacheKeyFor(userId), db, docVersion);
    save(); // push the imported/empty doc so the server has a version 1 to build on
  } else {
    const cached = readCache(cacheKeyFor(userId));
    if (cached) {
      db = migrate(cached.db);
      docVersion = cached.version || 0;
    } else {
      const legacyRaw = localStorage.getItem(KEY);
      db = legacyRaw ? migrate(JSON.parse(legacyRaw)) : emptyDb();
      docVersion = 0;
    }
    setSyncIndicator(true);
  }

  hideAuthView();
  render();
  maybeShowWelcome();
}

async function boot() {
  // A reset link opens the "new password" form, even if this browser is already logged in.
  if (location.hash.startsWith('#reset=')) {
    resetToken = decodeURIComponent(location.hash.slice('#reset='.length));
    authMode = 'reset';
    updateAuthUi();
    showAuthView();
    return;
  }
  try {
    const res = await fetch('/api/me');
    if (res.ok) { await afterLogin(await res.json()); return; }
  } catch { /* fall through to auth view */ }
  updateAuthUi();
  showAuthView();
  try {
    if (sessionStorage.getItem('consultorio.deleted')) { sessionStorage.removeItem('consultorio.deleted'); toast('Tu cuenta fue eliminada.'); }
  } catch {}
}

let toastTimer;
/** Plain toast by default. With `opts.actionLabel`/`opts.onAction`, shows an inline action
 *  button (e.g. "Deshacer") and stays up longer so there's time to tap it. */
function toast(msg, opts = {}) {
  const t = document.getElementById('toast');
  if (opts.actionLabel && opts.onAction) {
    t.innerHTML = `<span>${esc(msg)}</span><button type="button" class="toast-action">${esc(opts.actionLabel)}</button>`;
    t.querySelector('.toast-action').onclick = () => {
      clearTimeout(toastTimer); t.classList.remove('show'); opts.onAction();
    };
  } else {
    t.textContent = msg;
  }
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), opts.actionLabel ? 6000 : 2200);
}

function slotsText(slots) {
  if (!slots.length) return 'Sin horario';
  return [...slots].sort(slotOrder)
    .map(s => `${DAY_SHORT[s.day]} ${s.time}${(s.every || 1) === 2 ? ' c/2 sem' : ''}`)
    .join(', ');
}

function scheduleText(p) {
  return slotsText(scheduleOn(p, iso(new Date())));
}

/** Compact "1/11" day/month label, used for scheduled-change markers. */
function describeDateShort(isoStr) {
  const d = dateFromIso(isoStr);
  return `${d.getDate()}/${d.getMonth() + 1}`;
}

/* ---------- views ---------- */
function render() {
  document.querySelectorAll('nav.tabs button').forEach(b =>
    b.setAttribute('aria-selected', String(b.dataset.view === state.view)));
  ({ hoy: renderHoy, semana: renderSemana, mes: renderMes, pacientes: renderPacientes, cuentas: renderCuentas })[state.view]();
  if (settingsSheet.open) fillSettings(); // e.g. after a 409 replaced the local data
}

/** Ongoing session (within [start, start+sessionMinutes)), or one still unmarked up to
 *  15 minutes after it ended, or otherwise the next appointment still to come today. */
function currentOrNextAppointment(db, isoDate, now) {
  const appts = appointmentsOn(db, isoDate).filter(a => findPatient(db, a.patientId) && a.time);
  const mins = (db.settings && db.settings.sessionMinutes) || DEFAULT_SESSION_MINUTES;
  const nowMin = now.getHours() * 60 + now.getMinutes();
  for (const a of appts) {
    const start = timeToMinutes(a.time);
    const end = start + mins;
    if (nowMin >= start && nowMin < end) return Object.assign({}, a, { phase: 'ongoing' });
    if (nowMin >= end && nowMin < end + 15 && !a.status) return Object.assign({}, a, { phase: 'grace' });
  }
  const upcoming = appts
    .filter(a => timeToMinutes(a.time) > nowMin)
    .sort((a, b) => timeToMinutes(a.time) - timeToMinutes(b.time));
  return upcoming.length ? Object.assign({}, upcoming[0], { phase: 'next' }) : null;
}

function nowCardHtml() {
  if (iso(state.day) !== iso(new Date())) return '';
  const info = currentOrNextAppointment(db, iso(state.day), new Date());
  if (!info) return '';
  const p = findPatient(db, info.patientId);
  if (!p) return '';
  if (info.phase === 'next') {
    return `<div class="next-line">Próximo: ${esc(p.name)} ${info.time}</div>`;
  }
  return `<div class="now-card">
    <div class="now-eyebrow">${info.phase === 'grace' ? 'Todavía sin marcar' : 'Ahora'}</div>
    <div class="now-head">
      <span class="dot" style="background:${p.color}"></span>
      <span class="now-name">${esc(p.name)}</span>
      <span class="now-time">${info.time}</span>
    </div>
    <div class="now-actions">
      <button class="btn-mark big vino" data-act="mark" data-status="present" data-id="${p.id}" data-time="${info.time}">${CHECK}Vino</button>
      <button class="btn-mark big novino" data-act="mark" data-status="absent" data-id="${p.id}" data-time="${info.time}">${XICON}No vino</button>
    </div>
    <button class="now-reprogramar" data-act="reprogramar" data-id="${p.id}" data-time="${info.time}">Reprogramar</button>
  </div>`;
}

function apptRowHtml(a) {
  const p = findPatient(db, a.patientId);
  if (!p) return '';
  const status = a.status;
  const rowClass = status === 'present' ? 'present' : status === 'absent' ? 'absent' : '';
  const movedBadge = a.moved
    ? `<div class="moved-badge"><span class="moved-pill">Reprogramado</span> antes ${DAY_SHORT[weekdayOf(a.moved.fromDate)]} ${a.moved.fromTime}</div>`
    : '';
  let payHtml = '';
  let noteHtml = '';
  if (status === 'present') {
    const attRec = db.attendance.find(x => x.patientId === a.patientId && x.date === a.date && x.time === a.time);
    noteHtml = `<button type="button" class="link-btn" data-act="note" data-id="${p.id}" data-time="${a.time}" aria-label="Nota de la sesión de ${esc(p.name)}">${attRec && attRec.note ? 'Nota ✓' : 'Nota'}</button>`;
    const sessionPrice = attRec ? attRec.price : priceOn(p, a.date);
    const paidToday = db.payments.some(x => x.patientId === a.patientId && x.date === a.date);
    payHtml = paidToday
      ? `<span class="paid-tag">Pagado</span>`
      : `<button class="btn ghost small" data-act="quick-pay" data-id="${p.id}" data-date="${a.date}" data-amount="${sessionPrice}">Pagó</button>`;
  }
  const actionsHtml = !status
    ? `<button class="btn-mark vino" data-act="mark" data-status="present" data-id="${p.id}" data-time="${a.time}">${CHECK}Vino</button>
       <button class="btn-mark novino" data-act="mark" data-status="absent" data-id="${p.id}" data-time="${a.time}">${XICON}No vino</button>
       <button type="button" class="link-btn vacation-link" data-act="vacation" data-id="${p.id}" aria-label="Vacaciones de ${esc(p.name)}">Vacaciones</button>`
    : `<span class="chip ${status}">${status === 'present' ? 'Vino' : 'No vino'}</span>
       <button class="btn ghost small" data-act="undo" data-id="${p.id}" data-time="${a.time}">Deshacer</button>
       ${noteHtml}${payHtml}`;
  return `<li class="row appt ${rowClass} ${a.moved ? 'moved' : ''}">
    <div class="row-main">
      <span class="dot" style="background:${p.color}"></span>
      <span class="time">${a.time || '—'}</span>
      <span class="who"><span class="name">${esc(p.name)}</span>
        <div class="sub">${moneyFmt(priceOn(p, a.date))}</div>${movedBadge}</span>
      <button class="icon-btn" data-act="reprogramar" data-id="${p.id}" data-time="${a.time}" aria-label="Reprogramar a ${esc(p.name)}">${KEBAB}</button>
    </div>
    <div class="row-actions">${actionsHtml}</div>
  </li>`;
}

function renderHoy() {
  const d = state.day, date = iso(d), wd = d.getDay();
  const isToday = date === iso(new Date());
  const active = db.patients.filter(p => p.active);

  const appts = appointmentsOn(db, date).filter(a => findPatient(db, a.patientId));
  const seen = new Set(appts.map(a => a.patientId));
  const daySessions = db.attendance.filter(a => a.date === date && a.status === 'present');
  const dayTotal = daySessions.reduce((t, s) => t + s.price, 0);
  const others = active.filter(p => !seen.has(p.id)).sort(byName);

  let html = `
    <div class="period">
      <button class="arrow" data-act="day" data-step="-1" aria-label="Día anterior">${PREV}</button>
      <h1>${DAYS[wd]} ${d.getDate()}<small>${MONTHS[d.getMonth()]} ${d.getFullYear()}</small></h1>
      <button class="arrow" data-act="day" data-step="1" aria-label="Día siguiente">${NEXT}</button>
    </div>
    ${isToday ? '' : '<button class="today-link" data-act="today">Volver a hoy</button>'}
    ${isToday ? `<div id="now-card-slot">${nowCardHtml()}</div>` : ''}`;

  if (!db.patients.length) {
    html += `<div class="guide">
      <h2>Para empezar</h2>
      <ol>
        <li>Agregá tus pacientes con su horario y precio.</li>
        <li>Cada día marcá quién vino.</li>
        <li>Llevá las cuentas solo.</li>
      </ol>
      <p class="guide-tip">Tip: tocá el micrófono y decí “agregá a Lucía, 15 mil, los lunes a las 17”.</p>
      <button class="btn primary" data-act="new">Agregar paciente</button>
    </div>`;
  } else {
    if (appts.length) {
      html += '<ul class="list">' + appts.map(apptRowHtml).join('') + '</ul>';
    } else {
      html += '<div class="empty">Nadie tiene turno este día.</div>';
    }

    const onVac = active.filter(p => vacationOn(p, date)).sort(byName);
    if (onVac.length) {
      html += `<div class="vacation-line">De vacaciones: ${onVac.map(p => {
        const v = vacationOn(p, date);
        return `<button type="button" class="link-btn" data-act="vacation-edit" data-id="${p.id}" data-vac="${v.id}">${esc(p.name.split(' ')[0])} (hasta ${describeDateShort(v.to)})</button>`;
      }).join(', ')}</div>`;
    }

    html += `<div class="day-total"><span>Atendidos ${daySessions.length} de ${appts.length}</span>
      <strong>${moneyFmt(dayTotal)}</strong></div>`;

    if (others.length) {
      html += `<div class="extra">
        <select id="extra-patient" aria-label="Paciente fuera de horario">
          <option value="">Otro paciente…</option>
          ${others.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}
        </select>
        <button class="btn" data-act="extra">Sumar</button>
      </div>`;
    }
  }
  app.innerHTML = html;
}

setInterval(() => {
  if (!db || state.view !== 'hoy') return;
  const slot = document.getElementById('now-card-slot');
  if (slot) slot.innerHTML = nowCardHtml();
}, 30000);

/** Assigns a side-by-side lane to each appointment so overlapping ones never cover each
 *  other: mutually-overlapping appointments are grouped, then packed greedily into the
 *  fewest lanes (Google-Calendar-style), and every item in a group shares that group's
 *  lane count for its column width. */
function layoutDayColumn(appts, durationMin) {
  const items = appts
    .map(a => ({ a, start: timeToMinutes(a.time), end: timeToMinutes(a.time) + durationMin }))
    .sort((x, y) => x.start - y.start || x.end - y.end);

  const groups = [];
  let current = [];
  let currentEnd = -Infinity;
  for (const it of items) {
    if (current.length && it.start >= currentEnd) {
      groups.push(current);
      current = [];
      currentEnd = -Infinity;
    }
    current.push(it);
    currentEnd = Math.max(currentEnd, it.end);
  }
  if (current.length) groups.push(current);

  const results = [];
  for (const group of groups) {
    const laneEnds = []; // laneEnds[i] = end time of the last item placed in lane i
    for (const it of group) {
      let lane = laneEnds.findIndex(end => it.start >= end);
      if (lane === -1) { lane = laneEnds.length; laneEnds.push(it.end); }
      else laneEnds[lane] = it.end;
      it.lane = lane;
    }
    const laneCount = laneEnds.length;
    for (const it of group) results.push(Object.assign(it, { laneCount }));
  }
  return results;
}

function renderSemana() {
  const monday = state.week;
  const days = [0, 1, 2, 3, 4, 5].map(i => addDays(monday, i));
  const sunday = addDays(monday, 6);
  const sundayHasAppts = appointmentsOn(db, iso(sunday)).some(a => findPatient(db, a.patientId));
  if (sundayHasAppts) days.push(sunday);

  const todayIso = iso(new Date());
  const perDay = days.map(d => appointmentsOn(db, iso(d)).filter(a => findPatient(db, a.patientId)));
  const sessionMin = (db.settings && db.settings.sessionMinutes) || DEFAULT_SESSION_MINUTES;

  let minMin = 8 * 60, maxMin = 20 * 60;
  perDay.flat().forEach(a => {
    const start = timeToMinutes(a.time);
    minMin = Math.min(minMin, start);
    maxMin = Math.max(maxMin, start + sessionMin);
  });
  minMin = Math.floor(minMin / 60) * 60;
  maxMin = Math.ceil(maxMin / 60) * 60;
  const totalMin = maxMin - minMin;
  const hours = [];
  for (let m = minMin; m <= maxMin; m += 60) hours.push(m);

  const isCurrentWeek = iso(monday) === iso(mondayOf(new Date()));

  let html = `
    <div class="period">
      <button class="arrow" data-act="week" data-step="-1" aria-label="Semana anterior">${PREV}</button>
      <h1>Semana<small>${monday.getDate()} ${MONTHS[monday.getMonth()]} – ${days[days.length - 1].getDate()} ${MONTHS[days[days.length - 1].getMonth()]}</small></h1>
      <button class="arrow" data-act="week" data-step="1" aria-label="Semana siguiente">${NEXT}</button>
    </div>
    ${isCurrentWeek ? '' : '<button class="today-link" data-act="thisweek">Esta semana</button>'}`;

  html += `<div class="week-grid" style="grid-template-columns:34px repeat(${days.length},1fr)">
    <div class="week-corner"></div>
    ${days.map(d => `<div class="week-daylabel ${iso(d) === todayIso ? 'is-today' : ''}">${DAY_SHORT[d.getDay()]}<br>${d.getDate()}</div>`).join('')}
    <div class="week-axis" style="height:${totalMin}px">
      ${hours.map(m => `<div class="hour-label" style="top:${m - minMin}px">${String(Math.floor(m / 60)).padStart(2, '0')}</div>`).join('')}
    </div>
    ${days.map((d, i) => `<div class="week-col" style="height:${totalMin}px">
      ${hours.map(m => `<div class="hour-line" style="top:${m - minMin}px"></div>`).join('')}
      ${layoutDayColumn(perDay[i], sessionMin).map(({ a, lane, laneCount }) => {
        const p = findPatient(db, a.patientId);
        const top = timeToMinutes(a.time) - minMin;
        const cls = a.status === 'present' ? 'present' : a.status === 'absent' ? 'absent' : '';
        const widthPct = 100 / laneCount;
        const leftPct = lane * widthPct;
        return `<button class="week-block ${cls} ${a.moved ? 'moved' : ''}" data-act="openday" data-date="${iso(d)}"
          style="top:${top}px;height:${sessionMin - 2}px;left:calc(${leftPct}% + 1px);width:calc(${widthPct}% - 2px);background:color-mix(in srgb, ${p.color} 22%, var(--surface));border-color:${p.color}"
          aria-label="${esc(p.name)} ${a.time}">${esc(p.name.split(' ')[0])}</button>`;
      }).join('')}
    </div>`).join('')}
  </div>`;

  app.innerHTML = html;
}

function renderMes() {
  const m = state.month;
  const first = firstOfMonth(m);
  const lastOfMonth = new Date(m.getFullYear(), m.getMonth() + 1, 0);
  const startGrid = mondayOf(first);
  const endGrid = addDays(mondayOf(lastOfMonth), 6);
  const days = [];
  for (let c = startGrid; c <= endGrid; c = addDays(c, 1)) days.push(c);

  const todayIso = iso(new Date());
  const isCurrentMonth = m.getFullYear() === new Date().getFullYear() && m.getMonth() === new Date().getMonth();

  let html = `
    <div class="period">
      <button class="arrow" data-act="month" data-step="-1" aria-label="Mes anterior">${PREV}</button>
      <h1 style="text-transform:capitalize">${MONTHS[m.getMonth()]}<small>${m.getFullYear()}</small></h1>
      <button class="arrow" data-act="month" data-step="1" aria-label="Mes siguiente">${NEXT}</button>
    </div>
    ${isCurrentMonth ? '' : '<button class="today-link" data-act="thismonth">Este mes</button>'}
    <div class="month-weekdays">${DAY_SHORT.slice(1).concat(DAY_SHORT[0]).map(l => `<div>${l[0]}</div>`).join('')}</div>
    <div class="month-grid">`;

  html += days.map(d => {
    const dISO = iso(d);
    const appts = appointmentsOn(db, dISO).filter(a => findPatient(db, a.patientId));
    const dots = appts.slice(0, 4);
    const extra = appts.length > 4 ? appts.length - 4 : 0;
    const allDone = appts.length > 0 && appts.every(a => a.status);
    const cls = [
      d.getMonth() !== m.getMonth() ? 'dim' : '',
      dISO === todayIso ? 'is-today' : '',
      allDone ? 'all-done' : '',
    ].filter(Boolean).join(' ');
    return `<button class="month-cell ${cls}" data-act="openday" data-date="${dISO}">
      <span class="month-daynum">${d.getDate()}</span>
      ${appts.length ? `<span class="month-dots">${dots.map(a => `<span class="dot" style="background:${findPatient(db, a.patientId).color}"></span>`).join('')}${extra ? `<span class="month-more">+${extra}</span>` : ''}</span>` : ''}
    </button>`;
  }).join('');

  html += '</div>';
  app.innerHTML = html;
}

/** Small "$20.000 desde 1/11" / "Jue 17:00 desde 1/11" markers for the Pacientes list,
 *  one per upcoming price/schedule change (soonest only, to keep the row compact). */
function upcomingMarkerHtml(p, todayIso) {
  const up = upcomingChanges(p, todayIso);
  let html = '';
  const vac = vacationOn(p, todayIso);
  if (vac) html += `<div class="sub upcoming">De vacaciones hasta ${describeDateShort(vac.to)}</div>`;
  if (up.prices.length) html += `<div class="sub upcoming">${moneyFmt(up.prices[0].amount)} desde ${describeDateShort(up.prices[0].from)}</div>`;
  if (up.schedules.length) html += `<div class="sub upcoming">${slotsText(up.schedules[0].slots)} desde ${describeDateShort(up.schedules[0].from)}</div>`;
  return html;
}

function patientRowsHtml(list, todayIso) {
  return list.map(p => `<li>
      <button class="row" data-act="edit" data-id="${p.id}">
        <span class="who"><span class="name">${esc(p.name)}</span>
          <div class="sub">${scheduleText(p)}</div>${upcomingMarkerHtml(p, todayIso)}</span>
        <span class="amount">${moneyFmt(priceOn(p, todayIso))}</span>
      </button></li>`).join('');
}

/** Rows of the Pacientes list for the current search (empty search = everyone). */
function patientListHtml(active, query) {
  const q = searchKey(query);
  const list = q ? active.filter(p => searchKey(p.name).includes(q)) : active;
  return list.length
    ? patientRowsHtml(list, iso(new Date()))
    : '<li class="empty">Ningún paciente coincide.</li>';
}

function renderPacientes() {
  const active = db.patients.filter(p => p.active).sort(byName);
  const archived = db.patients.filter(p => !p.active).sort(byName);
  const showSearch = active.length > 6;
  if (!showSearch) state.patientSearch = '';

  let html = `<div class="period" style="justify-content:center"><h1>Pacientes</h1></div>
    <button class="btn primary wide" data-act="new">Agregar paciente</button>
    <div style="height:16px"></div>`;

  if (active.length) {
    if (showSearch) {
      html += `<div class="search-field"><input type="search" id="patient-search" placeholder="Buscar paciente" aria-label="Buscar paciente" autocomplete="off" value="${esc(state.patientSearch || '')}"></div>`;
    }
    html += '<ul class="list" id="patients-list">' + patientListHtml(active, state.patientSearch) + '</ul>';
  } else {
    html += '<div class="empty">Todavía no hay pacientes.</div>';
  }

  if (archived.length) {
    html += `<details class="archived"><summary>Dados de baja (${archived.length})</summary>
      <ul class="list">${archived.map(p => `<li class="row">
        <span class="who"><span class="name">${esc(p.name)}</span></span>
        <button class="btn" data-act="restore" data-id="${p.id}">Reactivar</button>
      </li>`).join('')}</ul></details>`;
  }

  app.innerHTML = html;
}

// Live filter: only the list is rebuilt, so the input keeps focus and caret.
app.addEventListener('input', e => {
  if (e.target.id !== 'patient-search') return;
  state.patientSearch = e.target.value;
  document.getElementById('patients-list').innerHTML =
    patientListHtml(db.patients.filter(p => p.active).sort(byName), state.patientSearch);
});

function balanceChip(balance) {
  if (balance > 0) return { cls: 'debe', text: `Debe ${moneyFmt(balance)}` };
  if (balance < 0) return { cls: 'favor', text: `A favor ${moneyFmt(-balance)}` };
  return { cls: 'aldia', text: 'Al día' };
}

function renderCuentas() {
  const m = state.month;
  const prefix = iso(m).slice(0, 7);
  const present = db.attendance.filter(a => a.date.startsWith(prefix) && a.status === 'present');
  const atendido = present.reduce((t, s) => t + s.price, 0);
  const paymentsThisMonth = db.payments.filter(p => p.date.startsWith(prefix));
  const cobrado = paymentsThisMonth.reduce((t, p) => t + p.amount, 0);
  const totalOwed = db.patients.reduce((t, p) => t + Math.max(0, balanceOf(db, p.id)), 0);

  const perPatient = new Map();
  for (const s of present) {
    const e = perPatient.get(s.patientId) || { days: [], total: 0 };
    e.days.push(Number(s.date.slice(8)));
    e.total += s.price;
    perPatient.set(s.patientId, e);
  }
  const involvedIds = new Set([...perPatient.keys(), ...db.patients.filter(p => p.active).map(p => p.id)]);
  const rows = [...involvedIds]
    .map(id => findPatient(db, id))
    .filter(Boolean)
    .map(p => ({ p, ...(perPatient.get(p.id) || { days: [], total: 0 }), balance: balanceOf(db, p.id) }))
    .sort((a, b) => byName(a.p, b.p));

  let html = `
    <div class="period">
      <button class="arrow" data-act="month" data-step="-1" aria-label="Mes anterior">${PREV}</button>
      <h1 style="text-transform:capitalize">${MONTHS[m.getMonth()]}<small>${m.getFullYear()}</small></h1>
      <button class="arrow" data-act="month" data-step="1" aria-label="Mes siguiente">${NEXT}</button>
    </div>
    <div class="cuentas-figures">
      <div class="figure"><div class="figure-num">${moneyFmt(atendido)}</div><div class="figure-label">Atendido</div></div>
      <div class="figure"><div class="figure-num">${moneyFmt(cobrado)}</div><div class="figure-label">Cobrado</div></div>
    </div>
    <div class="owed-total">Te deben <strong>${moneyFmt(totalOwed)}</strong></div>`;

  if (rows.length) {
    html += '<ul class="list">' + rows.map(r => {
      const chip = balanceChip(r.balance);
      return `<li><button class="row" data-act="patient-accounts" data-id="${r.p.id}">
        <span class="dot" style="background:${r.p.color}"></span>
        <span class="who"><span class="name">${esc(r.p.name)}</span>
          <div class="sub">${r.days.length} ${r.days.length === 1 ? 'sesión' : 'sesiones'}${r.total ? ' este mes: ' + moneyFmt(r.total) : ' este mes'}</div></span>
        <span class="balance-chip ${chip.cls}">${chip.text}</span>
      </button></li>`;
    }).join('') + '</ul>';
  } else {
    html += '<div class="empty">No hay pacientes.</div>';
  }
  html += '<div class="backup"><button type="button" class="btn ghost small" data-act="export-csv">Exportar mes (CSV)</button></div>';
  app.innerHTML = html;
}

/* ---------- editor ---------- */
const editor = document.getElementById('editor');
const form = document.getElementById('editor-form');
const slotsEl = document.getElementById('slots');

/** The next `count` dates (today or later) that fall on weekday `day` (0=Sun..6=Sat). */
function nextWeekdayDates(day, count) {
  let d = startOfDay(new Date());
  while (d.getDay() !== day) d = addDays(d, 1);
  const out = [];
  for (let i = 0; i < count; i++) { out.push(iso(d)); d = addDays(d, 7); }
  return out;
}

function anchorMatchesParity(anchor, candidateIso) {
  return weeksBetweenIsoUtc(anchor, candidateIso) % 2 === 0;
}

/** Repopulates a biweekly slot row's "Próxima vez" options for its currently selected
 *  weekday, preselecting whichever of the two offered dates matches the slot's existing
 *  anchor (any past anchor with the same parity describes the same occurrence pattern). */
function updateSlotAnchorOptions(div) {
  const day = Number(div.querySelector('.slot-day').value);
  const dates = nextWeekdayDates(day, 2);
  const currentAnchor = div.dataset.anchor || '';
  const preselect = (currentAnchor && dates.find(d => anchorMatchesParity(currentAnchor, d))) || dates[0];
  div.querySelector('.slot-anchor-select').innerHTML = dates
    .map(d => `<option value="${d}" ${d === preselect ? 'selected' : ''}>${describeDate(d)}</option>`).join('');
}

function setSlotFrequency(div, every) {
  div.querySelectorAll('.seg-btn').forEach(b => b.classList.toggle('active', Number(b.dataset.every) === every));
  div.querySelector('.slot-anchor').hidden = every !== 2;
  if (every === 2) updateSlotAnchorOptions(div);
}

function slotRow(slot = { day: 1, time: '16:00' }) {
  const div = document.createElement('div');
  div.className = 'slot';
  div.dataset.anchor = slot.anchor || '';
  div.innerHTML = `
    <div class="slot-row">
      <select class="slot-day" aria-label="Día">${[1, 2, 3, 4, 5, 6, 0].map(d =>
        `<option value="${d}" ${d === slot.day ? 'selected' : ''}>${DAY_SHORT[d]}</option>`).join('')}</select>
      <div class="slot-time"></div>
      <button type="button" class="x" aria-label="Quitar horario">×</button>
    </div>
    <div class="slot-freq">
      <div class="segmented" role="group" aria-label="Frecuencia">
        <button type="button" class="seg-btn" data-every="1">Cada semana</button>
        <button type="button" class="seg-btn" data-every="2">Cada 2 semanas</button>
      </div>
      <label class="slot-anchor" hidden>Próxima vez
        <select class="slot-anchor-select" aria-label="Próxima vez"></select>
      </label>
    </div>`;
  const timeEl = div.querySelector('.slot-time');
  timeEl._picker = mountTimePicker(timeEl, slot.time);
  div.querySelector('.x').onclick = () => div.remove();
  div.querySelectorAll('.seg-btn').forEach(btn =>
    btn.addEventListener('click', () => setSlotFrequency(div, Number(btn.dataset.every))));
  div.querySelector('.slot-day').addEventListener('change', () => {
    if (Number(div.querySelector('.seg-btn.active')?.dataset.every) === 2) updateSlotAnchorOptions(div);
  });
  slotsEl.append(div);
  setSlotFrequency(div, slot.every === 2 ? 2 : 1);
}

const priceFromField = document.getElementById('price-from-field');
const scheduleFromField = document.getElementById('schedule-from-field');

/** Upcoming (future-dated) price entries for the patient being edited, with a delete (×)
 *  per row — deleting is only ever offered for a not-yet-effective scheduled change. */
function renderPriceUpcoming(p) {
  const el = document.getElementById('price-upcoming');
  if (!p) { el.innerHTML = ''; return; }
  const todayIso = iso(new Date());
  el.innerHTML = upcomingChanges(p, todayIso).prices.map(e => `<div class="upcoming-item">
    <span>Desde el ${describeDateShort(e.from)}: ${moneyFmt(e.amount)}</span>
    <button type="button" class="x" data-del-price="${e.from}" aria-label="Quitar cambio programado">×</button>
  </div>`).join('');
}

function renderScheduleUpcoming(p) {
  const el = document.getElementById('schedule-upcoming');
  if (!p) { el.innerHTML = ''; return; }
  const todayIso = iso(new Date());
  el.innerHTML = upcomingChanges(p, todayIso).schedules.map(e => `<div class="upcoming-item">
    <span>Desde el ${describeDateShort(e.from)}: ${slotsText(e.slots)}</span>
    <button type="button" class="x" data-del-schedule="${e.from}" aria-label="Quitar cambio programado">×</button>
  </div>`).join('');
}

document.getElementById('price-upcoming').addEventListener('click', e => {
  const btn = e.target.closest('[data-del-price]');
  if (!btn) return;
  const p = findPatient(db, state.editing);
  if (!p) return;
  p.prices = deleteDatedEntry(p.prices, btn.dataset.delPrice, iso(new Date()));
  save(); renderPriceUpcoming(p); render();
});
document.getElementById('schedule-upcoming').addEventListener('click', e => {
  const btn = e.target.closest('[data-del-schedule]');
  if (!btn) return;
  const p = findPatient(db, state.editing);
  if (!p) return;
  p.schedules = deleteDatedEntry(p.schedules, btn.dataset.delSchedule, iso(new Date()));
  save(); renderScheduleUpcoming(p); render();
});

// Price changes may start in the past: a past "A partir de" re-prices the sessions already
// marked from that day on, through the price history editor's confirmation step.
function updatePriceFromHint() {
  const value = form.elements.priceFrom.value;
  document.getElementById('price-from-hint').hidden =
    !(ISO_DATE_RE.test(value) && value < iso(new Date()) && state.editing);
}
form.elements.priceFrom.addEventListener('input', updatePriceFromHint);
form.elements.priceFrom.addEventListener('change', updatePriceFromHint);
document.getElementById('price-change-toggle').onclick = () => {
  priceFromField.hidden = !priceFromField.hidden;
  if (!priceFromField.hidden) {
    if (!form.elements.priceFrom.value) form.elements.priceFrom.value = iso(addDays(new Date(), 1));
  }
  updatePriceFromHint();
};
document.getElementById('schedule-change-toggle').onclick = () => {
  scheduleFromField.hidden = !scheduleFromField.hidden;
  if (!scheduleFromField.hidden) {
    const todayIso = iso(new Date());
    form.elements.scheduleFrom.min = todayIso;
    if (!form.elements.scheduleFrom.value) form.elements.scheduleFrom.value = iso(addDays(new Date(), 1));
  }
};

function sessionRowHtml(o) {
  const changed = o.kind !== 'regular';
  let subLine = '';
  if (o.kind === 'moved') subLine = `movida, antes ${describeDate(o.fromDate)} ${o.fromTime}`;
  else if (o.kind === 'extra') subLine = 'sesión extra';
  else if (o.kind === 'cancelled') subLine = 'no viene';
  const actionsHtml = changed
    ? `<button type="button" class="btn ghost small" data-act="session-undo" data-change-id="${o.changeId}">Deshacer</button>`
    : `<button type="button" class="btn ghost small" data-act="session-move" data-date="${o.date}" data-time="${o.time}">Mover</button>
       <button type="button" class="btn ghost small" data-act="session-skip" data-date="${o.date}" data-time="${o.time}">No viene</button>`;
  return `<li class="row session-row ${o.kind === 'cancelled' ? 'cancelled' : ''}">
    <span class="who"><span class="name">${describeDate(o.date)} ${o.time}</span>${subLine ? `<div class="sub">${subLine}</div>` : ''}</span>
    ${actionsHtml}
  </li>`;
}

/** Next 3 weeks of this patient's occurrences, for the editor's "Próximas sesiones". */
function renderUpcomingSessions(patientId) {
  const el = document.getElementById('sessions-list');
  if (!patientId) { el.innerHTML = ''; return; }
  const occurrences = upcomingOccurrences(db, patientId, iso(new Date()), 21);
  el.innerHTML = occurrences.length
    ? `<ul class="list small-list">${occurrences.map(sessionRowHtml).join('')}</ul>`
    : '<div class="empty small">Sin sesiones próximas</div>';
}

function openEditor(p) {
  state.editing = p ? p.id : null;
  document.getElementById('editor-title').textContent = p ? 'Editar paciente' : 'Nuevo paciente';
  form.elements.patientName.value = p ? p.name : '';
  const todayIso = iso(new Date());
  form.elements.price.value = p ? priceOn(p, todayIso) : '';
  form.elements.priceFrom.value = '';
  priceFromField.hidden = true;
  document.getElementById('price-from-hint').hidden = true;
  form.elements.scheduleFrom.value = '';
  scheduleFromField.hidden = true;
  slotsEl.innerHTML = '';
  (p ? scheduleOn(p, todayIso) : [undefined]).forEach(s => slotRow(s));
  renderPriceUpcoming(p);
  renderScheduleUpcoming(p);
  document.getElementById('remove').hidden = !p;
  document.getElementById('price-history-open').hidden = !p;
  document.getElementById('sessions-toggle').hidden = !p;
  document.getElementById('sessions-section').hidden = true;
  document.getElementById('sessions-add-fields').hidden = true;
  const contact = (p && p.contact) || {};
  form.elements.guardian.value = contact.guardian || '';
  form.elements.phone.value = contact.phone || '';
  form.elements.notes.value = (p && p.notes) || '';
  setContactOpen(!!(contact.guardian || contact.phone || (p && p.notes)));
  renderUpcomingSessions(p ? p.id : null);
  document.getElementById('vacations-section').hidden = !p;
  renderVacationsList(p ? p.id : null);
  editor.showModal();
  if (!p) form.elements.patientName.focus();
}

function setContactOpen(open) {
  document.getElementById('contact-section').hidden = !open;
  document.getElementById('contact-toggle').setAttribute('aria-expanded', String(open));
}
document.getElementById('contact-toggle').onclick = () =>
  setContactOpen(document.getElementById('contact-section').hidden);
document.getElementById('add-slot').onclick = () => slotRow();
document.getElementById('cancel').onclick = () => editor.close();
document.getElementById('sessions-toggle').onclick = () => {
  const section = document.getElementById('sessions-section');
  section.hidden = !section.hidden;
};
const sessionsAddPicker = mountTimePicker(document.getElementById('sessions-add-picker'), '16:00');
document.getElementById('sessions-add-toggle').onclick = () => {
  const field = document.getElementById('sessions-add-fields');
  field.hidden = !field.hidden;
  if (!field.hidden) {
    const todayIso = iso(new Date());
    const dateInput = document.getElementById('extra-date');
    dateInput.min = todayIso;
    if (!dateInput.value) dateInput.value = todayIso;
  }
};
document.getElementById('sessions-add-confirm').onclick = () => {
  const patientId = state.editing;
  if (!patientId) return;
  const date = document.getElementById('extra-date').value;
  const time = sessionsAddPicker.value;
  if (!ISO_DATE_RE.test(date) || !HHMM_RE.test(time)) { toast('Fecha u hora inválida'); return; }
  addExtraOccurrence(db, patientId, date, time);
  save(); renderUpcomingSessions(patientId); render();
  document.getElementById('sessions-add-fields').hidden = true;
  toast('Sesión agregada');
};
document.getElementById('sessions-list').addEventListener('click', e => {
  const patientId = state.editing;
  if (!patientId) return;
  const moveBtn = e.target.closest('[data-act="session-move"]');
  const skipBtn = e.target.closest('[data-act="session-skip"]');
  const undoBtn = e.target.closest('[data-act="session-undo"]');
  if (moveBtn) {
    openReschedule(patientId, moveBtn.dataset.date, moveBtn.dataset.time, { fromEditor: true, directOnce: true });
  } else if (skipBtn) {
    cancelOccurrence(db, patientId, skipBtn.dataset.date);
    save(); renderUpcomingSessions(patientId); render();
    toast('Marcada como no viene');
  } else if (undoBtn) {
    removeChange(db, undoBtn.dataset.changeId);
    save(); renderUpcomingSessions(patientId); render();
    toast('Deshecho');
  }
});
document.getElementById('remove').onclick = () => {
  const p = findPatient(db, state.editing);
  if (!p) return;
  if (!confirm(`¿Dar de baja a ${p.name}? Sus sesiones quedan en las cuentas.`)) return;
  p.active = false; save(); editor.close(); render(); toast('Dado de baja');
};

form.addEventListener('submit', e => {
  e.preventDefault();
  const name = form.elements.patientName.value.trim();
  const price = Math.round(Number(form.elements.price.value));
  if (!name || !(price >= 0)) return;
  const schedule = [...slotsEl.querySelectorAll('.slot')]
    .map(r => {
      const day = Number(r.querySelector('.slot-day').value);
      const time = r.querySelector('.slot-time')._picker.value;
      const every = Number(r.querySelector('.seg-btn.active')?.dataset.every) === 2 ? 2 : 1;
      const slot = { day, time };
      if (every === 2) { slot.every = 2; slot.anchor = r.querySelector('.slot-anchor-select').value; }
      return slot;
    })
    .filter(s => s.time);

  const todayIso = iso(new Date());
  const priceFrom = (!priceFromField.hidden && form.elements.priceFrom.value) ? form.elements.priceFrom.value : todayIso;
  const scheduleFrom = (!scheduleFromField.hidden && form.elements.scheduleFrom.value) ? form.elements.scheduleFrom.value : todayIso;
  if (!ISO_DATE_RE.test(priceFrom)) { toast('Fecha inválida'); return; }
  if (scheduleFrom < todayIso) { toast('La fecha del horario tiene que ser hoy o futura'); return; }

  const existing = findPatient(db, state.editing);
  let patient = existing;
  if (!patient) {
    patient = { id: uid(), name, active: true, color: nextColor(db), since: todayIso, schedules: [], prices: [] };
    db.patients.push(patient);
  } else {
    patient.name = name;
  }
  // Optional patient file; blank values are omitted, never stored as empty strings.
  const guardian = cleanText(form.elements.guardian.value, 80);
  const phone = cleanText(form.elements.phone.value, 30);
  const notes = form.elements.notes.value.replace(/\r\n/g, '\n').trim().slice(0, NOTE_MAX);
  if (guardian || phone) {
    patient.contact = {};
    if (guardian) patient.contact.guardian = guardian;
    if (phone) patient.contact.phone = phone;
  } else {
    delete patient.contact;
  }
  if (notes) patient.notes = notes; else delete patient.notes;
  setScheduleFrom(patient, scheduleFrom, schedule);
  if (existing && priceFrom < todayIso) {
    // Retroactive price: same path as the price history editor, so already-marked
    // sessions in the range are re-priced only after an explicit confirmation.
    save(); editor.close(); render();
    applyRetroactivePrice(patient.id, priceFrom, price);
    return;
  }
  setPriceFrom(patient, priceFrom, price);
  save(); editor.close(); render();
  toast(existing ? 'Cambios guardados' : 'Paciente agregado');
});

function applyRetroactivePrice(patientId, from, amount) {
  const p = findPatient(db, patientId);
  if (!p) return;
  const normalized = normalizePriceEntries([...p.prices, { from, amount }]);
  const affected = affectedAttendanceForRepricing(db, patientId, normalized);
  if (!affected.length) {
    commitPriceHistory(patientId, normalized, []);
    return;
  }
  openPriceHistory(patientId);
  priceHistoryCtx.draft = normalized.map(e => ({ ...e, _key: uid() }));
  renderPriceHistoryTimeline();
  showPriceHistoryConfirm(normalized, affected);
}

/* ---------- actions ---------- */
app.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act, id = el.dataset.id;
  const date = iso(state.day);

  if (act === 'mark') {
    markAttendance(db, id, date, el.dataset.time || '', el.dataset.status);
    save(); render();
  } else if (act === 'undo') {
    const rec = findAttendance(db, id, date, el.dataset.time);
    if (rec && rec.note && !confirm('Esta sesión tiene una nota. ¿Deshacer igual?')) return;
    unmarkAttendance(db, id, date, el.dataset.time || '');
    save(); render();
  } else if (act === 'note') {
    const rec = findAttendance(db, id, date, el.dataset.time);
    if (rec) openNoteSheet(rec);
  } else if (act === 'export-csv') {
    exportMonthCsv();
  } else if (act === 'reprogramar') {
    openReschedule(id, date, el.dataset.time || '');
  } else if (act === 'vacation') {
    openVacationSheet(id, { date });
  } else if (act === 'vacation-edit') {
    openVacationSheet(id, { vacId: el.dataset.vac });
  } else if (act === 'quick-pay') {
    const amount = Number(el.dataset.amount) || 0;
    if (amount > 0) { recordPayment(db, id, el.dataset.date, amount); save(); render(); }
  } else if (act === 'patient-accounts') {
    openAccountsSheet(id);
  } else if (act === 'extra') {
    const pid = document.getElementById('extra-patient').value;
    if (!pid) return;
    const time = nowHM(new Date());
    addExtraOccurrence(db, pid, date, time);
    markAttendance(db, pid, date, time, 'present');
    save(); render();
  } else if (act === 'day') {
    state.day = addDays(state.day, Number(el.dataset.step));
    render();
  } else if (act === 'today') {
    state.day = startOfDay(new Date()); render();
  } else if (act === 'week') {
    state.week = addDays(state.week, 7 * Number(el.dataset.step));
    render();
  } else if (act === 'thisweek') {
    state.week = mondayOf(new Date()); render();
  } else if (act === 'month') {
    state.month = new Date(state.month.getFullYear(), state.month.getMonth() + Number(el.dataset.step), 1);
    render();
  } else if (act === 'thismonth') {
    state.month = firstOfMonth(new Date()); render();
  } else if (act === 'openday') {
    state.day = dateFromIso(el.dataset.date);
    state.view = 'hoy';
    render();
  } else if (act === 'new') {
    openEditor(null);
  } else if (act === 'edit') {
    openEditor(findPatient(db, id));
  } else if (act === 'restore') {
    findPatient(db, id).active = true; save(); render(); toast('Paciente reactivado');
  }
});

document.getElementById('import-file').addEventListener('change', async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    const migrated = migrate(data);
    if (!Array.isArray(migrated.patients)) throw new Error();
    if (!confirm('Esto reemplaza todos los datos actuales por los de la copia. ¿Seguir?')) return;
    db = migrated; save(); render(); toast('Copia cargada');
  } catch {
    toast('Ese archivo no es una copia válida');
  }
});

document.querySelector('nav.tabs').addEventListener('click', e => {
  const b = e.target.closest('button[data-view]');
  if (!b) return;
  state.view = b.dataset.view; render();
});

/* ---------- settings sheet + first-run welcome ---------- */
const settingsSheet = document.getElementById('settings-sheet');
const setName = document.getElementById('set-name');
const setProfession = document.getElementById('set-profession');
const setMinutes = document.getElementById('session-minutes');

function cleanText(v, max) { return String(v || '').replace(/\s+/g, ' ').trim().slice(0, max); }

/** Fills the sheet from db, leaving the field being typed in alone. */
function fillSettings() {
  const put = (el, v) => { if (document.activeElement !== el) el.value = v; };
  put(setName, db.settings.name || '');
  put(setProfession, db.settings.profession || '');
  put(setMinutes, db.settings.sessionMinutes);
  document.getElementById('settings-email').textContent = userEmail || '';
}

function openSettings() {
  fillSettings();
  settingsSheet.showModal();
}
settingsBtn.addEventListener('click', openSettings);

/** Writes the sheet's fields back into db.settings; saves only when something changed. */
function commitSettings() {
  if (!db) return;
  const next = {
    name: cleanText(setName.value, 80),
    profession: cleanText(setProfession.value, 60),
    sessionMinutes: Math.max(5, Math.round(Number(setMinutes.value)) || DEFAULT_SESSION_MINUTES),
  };
  let changed = false;
  for (const k of Object.keys(next)) {
    if (db.settings[k] !== next[k]) { db.settings[k] = next[k]; changed = true; }
  }
  if (changed) save();
}

settingsSheet.addEventListener('change', commitSettings);
settingsSheet.addEventListener('close', commitSettings);
document.getElementById('settings-close').onclick = () => settingsSheet.close();
settingsSheet.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  if (el.dataset.act === 'export') {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `consultorio-${iso(new Date())}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  } else if (el.dataset.act === 'import') {
    document.getElementById('import-file').click();
  } else if (el.dataset.act === 'logout') {
    if (!confirm('¿Cerrar sesión?')) return;
    fetch('/api/logout', { method: 'POST' }).finally(() => { window.location.reload(); });
  }
});

/* ---------- account deletion (bottom of Ajustes) ---------- */
const deleteForm = document.getElementById('delete-form');
const deleteOpen = document.getElementById('delete-open');
const deleteError = document.getElementById('delete-error');
function setDeletePanel(open) {
  deleteForm.hidden = !open;
  deleteOpen.hidden = open;
  deleteError.hidden = true;
  deleteForm.reset();
  if (open) deleteForm.elements.password.focus();
}
deleteOpen.addEventListener('click', () => setDeletePanel(true));
document.getElementById('delete-cancel').addEventListener('click', () => setDeletePanel(false));
settingsSheet.addEventListener('close', () => setDeletePanel(false));
deleteForm.addEventListener('submit', async e => {
  e.preventDefault();
  const btn = deleteForm.querySelector('button[type="submit"]');
  btn.disabled = true;
  deleteError.hidden = true;
  try {
    const res = await fetch('/api/account', {
      method: 'DELETE', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ password: deleteForm.elements.password.value }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      deleteError.textContent = body.error || 'No se pudo eliminar la cuenta';
      deleteError.hidden = false;
      return;
    }
    // Stop any pending sync, wipe the local copies, then reload into the login screen.
    const id = userId;
    userId = null;
    dirty = false;
    clearTimeout(saveDebounceTimer);
    try {
      for (const k of [`consultorio.cache.${id}`, cacheKeyFor(cacheKeyFor(id)), `consultorio.voice.${id}`]) localStorage.removeItem(k);
      sessionStorage.setItem('consultorio.deleted', '1');
    } catch {}
    window.location.reload();
  } catch {
    deleteError.textContent = 'No se pudo conectar con el servidor';
    deleteError.hidden = false;
  } finally {
    btn.disabled = false;
  }
});

/* ---------- feedback ("Sugerir una mejora") ---------- */
const feedbackSheet = document.getElementById('feedback-sheet');
const feedbackForm = document.getElementById('feedback-form');
document.getElementById('open-feedback').onclick = () => {
  settingsSheet.close();
  feedbackForm.reset();
  feedbackSheet.showModal();
};
document.getElementById('feedback-cancel').onclick = () => feedbackSheet.close();
feedbackForm.addEventListener('submit', async e => {
  e.preventDefault();
  const text = feedbackForm.elements.text.value.trim();
  if (text.length < 3) { toast('Escribí unas palabras más.'); return; }
  const btn = feedbackForm.querySelector('button[type="submit"]');
  btn.disabled = true;
  try {
    const res = await fetch('/api/feedback', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text, view: state.view }),
    });
    if (!res.ok) throw new Error(String(res.status));
    feedbackSheet.close();
    toast('¡Gracias! La vamos a leer.');
  } catch {
    toast('No pudimos enviarlo. Probá de nuevo.');
  } finally {
    btn.disabled = false;
  }
});

const welcomeSheet = document.getElementById('welcome-sheet');
const welcomeForm = document.getElementById('welcome-form');

/** Shown once, right after login, to an account that has no patients and was never welcomed. */
function maybeShowWelcome() {
  if (!db || db.patients.length || db.settings.welcomed) return;
  welcomeForm.elements.name.value = db.settings.name || '';
  welcomeForm.elements.profession.value = db.settings.profession || '';
  welcomeSheet.showModal();
}

welcomeForm.addEventListener('submit', e => {
  e.preventDefault();
  db.settings.name = cleanText(welcomeForm.elements.name.value, 80);
  db.settings.profession = cleanText(welcomeForm.elements.profession.value, 60);
  welcomeSheet.close();
});
document.getElementById('welcome-skip').onclick = () => welcomeSheet.close();
// Any way of closing (Empezar, Ahora no, Esc) counts as seen, so it never shows twice.
welcomeSheet.addEventListener('close', () => {
  if (!db) return;
  db.settings.welcomed = true;
  save();
});

/* ---------- reschedule sheet ---------- */
const reschedule = document.getElementById('reschedule');
const rescheduleForm = document.getElementById('reschedule-form');
const rescheduleTimePicker = mountTimePicker(document.getElementById('reschedule-time-picker'), '16:00');
let rescheduleCtx = null; // { patientId, date, time }

function openReschedule(patientId, date, time, opts = {}) {
  rescheduleCtx = { patientId, date, time, fromEditor: !!opts.fromEditor };
  const p = findPatient(db, patientId);
  document.getElementById('reschedule-who').textContent =
    `${p ? p.name : ''} (${DAY_SHORT[weekdayOf(date)]} ${time || ''})`;
  const directOnce = !!opts.directOnce;
  document.getElementById('reschedule-choices').hidden = directOnce;
  document.getElementById('reschedule-once-fields').hidden = !directOnce;
  document.getElementById('reschedule-confirm').hidden = !directOnce;
  // Reminder only for a not-yet-marked session of a patient with a usable phone.
  document.querySelector('#reschedule-choices [data-choice="remind"]').hidden =
    directOnce || !time || !p || !normalizeWaPhone(p.contact && p.contact.phone) || !!findAttendance(db, patientId, date, time);
  rescheduleForm.elements.toDate.value = date;
  rescheduleTimePicker.value = time || '16:00';
  reschedule.showModal();
}

/** After a reschedule-sheet mutation, also refresh the editor's own "Próximas sesiones"
 *  list when the sheet was opened from there (it stays open behind the sheet). */
function refreshAfterRescheduleMutation() {
  if (rescheduleCtx && rescheduleCtx.fromEditor) renderUpcomingSessions(rescheduleCtx.patientId);
}

reschedule.addEventListener('click', e => {
  const choice = e.target.closest('[data-choice]');
  if (!choice || !rescheduleCtx) return;
  if (choice.dataset.choice === 'once') {
    document.getElementById('reschedule-once-fields').hidden = false;
    document.getElementById('reschedule-confirm').hidden = false;
  } else if (choice.dataset.choice === 'cancel') {
    if (!confirm('¿Cancelar esta sesión?')) return;
    cancelOccurrence(db, rescheduleCtx.patientId, rescheduleCtx.date);
    save(); reschedule.close(); refreshAfterRescheduleMutation(); render(); toast('Sesión cancelada');
  } else if (choice.dataset.choice === 'remind') {
    const p = findPatient(db, rescheduleCtx.patientId);
    if (!p) return;
    openWhatsApp(waLink(p.contact && p.contact.phone, reminderText(db, p, rescheduleCtx)));
    reschedule.close();
  } else if (choice.dataset.choice === 'vacation') {
    const ctx = rescheduleCtx;
    reschedule.close();
    openVacationSheet(ctx.patientId, { date: ctx.date });
  } else if (choice.dataset.choice === 'fixed') {
    const p = findPatient(db, rescheduleCtx.patientId);
    reschedule.close();
    openEditor(p);
  }
});
document.getElementById('reschedule-cancel').onclick = () => reschedule.close();
rescheduleForm.addEventListener('submit', e => {
  e.preventDefault();
  if (!rescheduleCtx) return;
  const toDate = rescheduleForm.elements.toDate.value;
  const toTime = rescheduleTimePicker.value;
  if (!ISO_DATE_RE.test(toDate) || !HHMM_RE.test(toTime)) { toast('Fecha u hora inválida'); return; }
  rescheduleOccurrence(db, rescheduleCtx.patientId, rescheduleCtx.date, toDate, toTime);
  save(); reschedule.close(); refreshAfterRescheduleMutation(); render(); toast('Sesión reprogramada');
});

/* ---------- vacation sheet ---------- */
const vacationSheet = document.getElementById('vacation-sheet');
const vacationForm = document.getElementById('vacation-form');
let vacationCtx = null; // { patientId, vacId|null }

function openVacationSheet(patientId, opts = {}) {
  const p = findPatient(db, patientId);
  if (!p) return;
  const v = opts.vacId ? (p.vacations || []).find(x => x.id === opts.vacId) : null;
  vacationCtx = { patientId, vacId: v ? v.id : null };
  document.getElementById('vacation-title').textContent = `Vacaciones de ${p.name}`;
  vacationForm.elements.from.value = v ? v.from : (opts.date || iso(new Date()));
  vacationForm.elements.to.value = v ? v.to : '';
  document.getElementById('vacation-edit-actions').hidden = !v;
  vacationSheet.showModal();
}

function afterVacationChange(patientId) {
  save(); render();
  if (editor.open && state.editing === patientId) renderVacationsList(patientId);
}

document.getElementById('vacation-cancel').onclick = () => vacationSheet.close();
vacationForm.addEventListener('submit', e => {
  e.preventDefault();
  if (!vacationCtx) return;
  const p = findPatient(db, vacationCtx.patientId);
  const from = vacationForm.elements.from.value, to = vacationForm.elements.to.value;
  if (!p || !ISO_DATE_RE.test(from) || !ISO_DATE_RE.test(to)) { toast('Completá las dos fechas'); return; }
  if (to < from) { toast('La vuelta tiene que ser igual o posterior al inicio'); return; }
  const v = vacationCtx.vacId ? (p.vacations || []).find(x => x.id === vacationCtx.vacId) : null;
  if (v) { v.from = from; v.to = to; } else addVacation(p, from, to);
  vacationSheet.close();
  afterVacationChange(p.id);
  toast(`${p.name.split(' ')[0]} está de vacaciones hasta el ${describeDateShort(to)}`);
});
document.getElementById('vacation-end').onclick = () => {
  const p = vacationCtx && findPatient(db, vacationCtx.patientId);
  const v = p && (p.vacations || []).find(x => x.id === vacationCtx.vacId);
  if (!v) return;
  const todayIso = iso(new Date());
  const yesterday = iso(addDays(new Date(), -1));
  if (v.from > yesterday) p.vacations = p.vacations.filter(x => x !== v); // not started yet
  else if (v.to >= todayIso) v.to = yesterday;
  vacationSheet.close();
  afterVacationChange(p.id);
  toast(`${p.name.split(' ')[0]} vuelve a sus sesiones`);
};
document.getElementById('vacation-delete').onclick = () => {
  const p = vacationCtx && findPatient(db, vacationCtx.patientId);
  if (!p) return;
  p.vacations = (p.vacations || []).filter(x => x.id !== vacationCtx.vacId);
  vacationSheet.close();
  afterVacationChange(p.id);
  toast('Vacaciones borradas');
};

/** Editor section: current/future periods first, then at most the last 3 past ones. */
function renderVacationsList(patientId) {
  const p = findPatient(db, patientId);
  const el = document.getElementById('vacations-list');
  if (!p) { el.innerHTML = ''; return; }
  const todayIso = iso(new Date());
  const act = activeVacations(p, todayIso);
  const past = (p.vacations || []).filter(v => v.to < todayIso).sort((a, b) => b.from.localeCompare(a.from)).slice(0, 3);
  const row = (v, cls) => `<div class="row ${cls}"><span class="who"><span class="name">${describeDateShort(v.from)} al ${describeDateShort(v.to)}</span></span>
    <button type="button" class="link-btn" data-act="vacation-edit-row" data-vac="${v.id}">Editar</button>
    <button type="button" class="link-btn" data-act="vacation-delete-row" data-vac="${v.id}">Borrar</button></div>`;
  el.innerHTML = act.map(v => row(v, '')).join('') + past.map(v => row(v, 'past')).join('');
}
document.getElementById('vacations-list').addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  const pid = state.editing;
  if (!b || !pid) return;
  if (b.dataset.act === 'vacation-edit-row') openVacationSheet(pid, { vacId: b.dataset.vac });
  else if (b.dataset.act === 'vacation-delete-row') {
    const p = findPatient(db, pid);
    p.vacations = (p.vacations || []).filter(x => x.id !== b.dataset.vac);
    afterVacationChange(pid);
    toast('Vacaciones borradas');
  }
});
document.getElementById('vacation-add').onclick = () => {
  if (state.editing) openVacationSheet(state.editing, { date: iso(new Date()) });
};

/* ---------- patient accounts sheet ---------- */
const accountsSheet = document.getElementById('accounts-sheet');
const paymentForm = document.getElementById('payment-form');
let accountsPatientId = null;

function renderAccountsHistory(patientId) {
  const sessions = db.attendance
    .filter(a => a.patientId === patientId && a.status === 'present')
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 10);
  const payments = db.payments
    .filter(p => p.patientId === patientId)
    .sort((a, b) => b.date.localeCompare(a.date));

  let html = '<div class="field-title">Sesiones recientes</div>';
  html += sessions.length
    ? '<ul class="list small-list">' + sessions.map(a => `<li class="row">
        <span class="who"><span class="name">${describeDate(a.date)}</span></span>
        <span class="amount">${moneyFmt(a.price)}</span>
      </li>`).join('') + '</ul>'
    : '<div class="empty small">Sin sesiones</div>';

  html += '<div class="field-title">Pagos</div>';
  html += payments.length
    ? '<ul class="list small-list">' + payments.map(p => `<li class="row">
        <span class="who"><span class="name">${describeDate(p.date)}</span>${p.note ? `<div class="sub">${esc(p.note)}</div>` : ''}</span>
        <span class="amount">${moneyFmt(p.amount)}</span>
        <button class="icon-btn" data-act="delete-payment" data-id="${p.id}" aria-label="Eliminar pago">${XICON}</button>
      </li>`).join('') + '</ul>'
    : '<div class="empty small">Sin pagos</div>';

  document.getElementById('accounts-history').innerHTML = html;
}

function priceDiffText(curr, prev) {
  const diff = curr - prev;
  if (diff === 0) return '';
  const pct = prev ? Math.round((diff / prev) * 100) : 0;
  const sign = diff > 0 ? '+' : '';
  return `${sign}${moneyFmt(diff)} (${sign}${pct}%)`;
}

/** Same diff as `priceDiffText`, split as separate amount/percent strings (e.g. for two
 *  spans) rather than one "+$3.000 (+20%)" string — avoids a middle-dot-style separator. */
function priceDiffParts(curr, prev) {
  const diff = curr - prev;
  if (diff === 0) return null;
  const pct = prev ? Math.round((diff / prev) * 100) : 0;
  const sign = diff > 0 ? '+' : '';
  return { amt: `${sign}${moneyFmt(diff)}`, pct: `${sign}${pct}%` };
}

/** Price history, newest first: date, amount, diff vs the previous entry; a future
 *  (not-yet-effective) entry is marked "Programado". */
function renderPriceHistory(patientId) {
  const p = findPatient(db, patientId);
  const el = document.getElementById('accounts-price-history');
  if (!p) { el.innerHTML = ''; return; }
  const todayIso = iso(new Date());
  const asc = [...p.prices].sort((a, b) => a.from.localeCompare(b.from));
  const rowsAsc = asc.map((e, i) => {
    const prev = i > 0 ? asc[i - 1] : null;
    const diff = prev ? priceDiffText(e.amount, prev.amount) : '';
    const programado = e.from > todayIso ? '<span class="moved-pill">Programado</span>' : '';
    return `<li class="row">
      <span class="who"><span class="name">${describeDateShort(e.from)}</span>${diff ? `<div class="diff">${diff}</div>` : ''}</span>
      ${programado}
      <span class="amount">${moneyFmt(e.amount)}</span>
    </li>`;
  });
  let html = `<div class="field-title" style="display:flex;justify-content:space-between;align-items:center">Precios
    <button type="button" class="link-btn" style="margin:0" data-act="edit-price-history" data-id="${patientId}">Editar</button>
  </div>`;
  html += rowsAsc.length
    ? `<ul class="list small-list">${rowsAsc.slice().reverse().join('')}</ul>`
    : '<div class="empty small">Sin historial</div>';
  el.innerHTML = html;
}

/** Compact schedule history: since date -> slots, newest first. */
function renderScheduleHistory(patientId) {
  const p = findPatient(db, patientId);
  const el = document.getElementById('accounts-schedule-history');
  if (!p) { el.innerHTML = ''; return; }
  const todayIso = iso(new Date());
  const desc = [...p.schedules].sort((a, b) => b.from.localeCompare(a.from));
  const rows = desc.map(e => {
    const programado = e.from > todayIso ? '<span class="moved-pill">Programado</span>' : '';
    return `<li class="row">
      <span class="who"><span class="name">Desde el ${describeDateShort(e.from)}</span>
        <div class="sub">${slotsText(e.slots)}</div></span>
      ${programado}
    </li>`;
  });
  let html = '<div class="field-title">Horarios</div>';
  html += rows.length
    ? `<ul class="list small-list">${rows.join('')}</ul>`
    : '<div class="empty small">Sin historial</div>';
  el.innerHTML = html;
}

function openAccountsSheet(patientId) {
  const p = findPatient(db, patientId);
  if (!p) return;
  accountsPatientId = patientId;
  document.getElementById('accounts-title').textContent = p.name;

  const balance = balanceOf(db, patientId);
  const chip = balanceChip(balance);
  const balEl = document.getElementById('accounts-balance');
  balEl.textContent = chip.text;
  balEl.className = 'accounts-balance ' + chip.cls;

  paymentForm.elements.amount.value = balance > 0 ? balance : '';
  paymentForm.elements.date.value = iso(new Date());
  paymentForm.elements.note.value = '';

  const lastSession = db.attendance
    .filter(a => a.patientId === patientId && a.status === 'present')
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  let quickHtml = '';
  if (balance > 0) quickHtml += `<button type="button" class="btn small" data-quick="${balance}">Todo lo que debe</button>`;
  if (lastSession && lastSession.price !== balance) {
    quickHtml += `<button type="button" class="btn small" data-quick="${lastSession.price}">Última sesión (${moneyFmt(lastSession.price)})</button>`;
  }
  document.getElementById('quick-amounts').innerHTML = quickHtml;

  const contact = p.contact || {};
  const contactEl = document.getElementById('accounts-contact');
  const parts = [];
  if (contact.guardian) parts.push(`Responsable: ${esc(contact.guardian)}`);
  if (contact.phone) parts.push(`<span class="nowrap">Tel.: ${esc(contact.phone)}</span>`);
  contactEl.innerHTML = parts.join(' · ');
  contactEl.hidden = !parts.length;
  document.getElementById('accounts-remind').hidden = !normalizeWaPhone(contact.phone);
  document.getElementById('statement-panel').hidden = true;
  sessionsLogLimit = SESSIONS_LOG_PAGE;
  setSessionsLogOpen(false);

  renderAccountsHistory(patientId);
  renderSessionsLog(patientId);
  renderPriceHistory(patientId);
  renderScheduleHistory(patientId);
  accountsSheet.showModal();
}

/* ---------- WhatsApp, statement, sessions log, note sheet, CSV ---------- */
function openWhatsApp(url) { window.open(url, '_blank', 'noopener'); }

document.getElementById('accounts-remind').onclick = () => {
  const p = findPatient(db, accountsPatientId);
  if (!p) return;
  const occ = nextReminderOccurrence(db, p.id, new Date());
  if (!occ) { toast('No hay un turno próximo para recordar'); return; }
  openWhatsApp(waLink(p.contact && p.contact.phone, reminderText(db, p, occ)));
};

const statementText = document.getElementById('statement-text');
document.getElementById('accounts-statement').onclick = () => {
  const panel = document.getElementById('statement-panel');
  if (!panel.hidden) { panel.hidden = true; return; }
  statementText.value = buildStatement(db, accountsPatientId, iso(state.month).slice(0, 7));
  panel.hidden = false;
};
document.getElementById('statement-wa').onclick = () => {
  const p = findPatient(db, accountsPatientId);
  openWhatsApp(waLink(p && p.contact && p.contact.phone, statementText.value));
};
document.getElementById('statement-copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(statementText.value);
  } catch {
    statementText.select();
    try { document.execCommand('copy'); } catch { toast('No pude copiar. Seleccioná el texto y copialo.'); return; }
  }
  toast('Resumen copiado');
};

const SESSIONS_LOG_PAGE = 30;
let sessionsLogLimit = SESSIONS_LOG_PAGE;
function setSessionsLogOpen(open) {
  document.getElementById('sessions-log').hidden = !open;
  document.getElementById('sessions-log-toggle').setAttribute('aria-expanded', String(open));
}
document.getElementById('sessions-log-toggle').onclick = () =>
  setSessionsLogOpen(document.getElementById('sessions-log').hidden);

/** The patient's present/absent sessions, newest first, with their notes. */
function renderSessionsLog(patientId) {
  const p = findPatient(db, patientId);
  const el = document.getElementById('sessions-log');
  if (!p) { el.innerHTML = ''; return; }
  const all = db.attendance
    .filter(a => a.patientId === patientId)
    .sort((a, b) => b.date.localeCompare(a.date) || (b.time || '').localeCompare(a.time || ''));
  const shown = all.slice(0, sessionsLogLimit);
  let html = p.notes ? `<div class="log-general-notes">${esc(p.notes)}</div>` : '';
  html += shown.length
    ? '<ul class="list small-list">' + shown.map(a => {
      const present = a.status === 'present';
      return `<li class="row">
        <span class="who"><span class="name">${describeDate(a.date)}${a.time ? ' ' + a.time : ''}</span>
          <span class="log-status ${a.status}">${present ? 'Vino' : 'No vino'}</span>
          ${a.note ? `<div class="log-note">${esc(a.note)}</div>` : ''}
          ${present ? `<button type="button" class="link-btn" data-act="edit-note" data-att="${a.id}">${a.note ? 'Editar nota' : 'Agregar nota'}</button>` : ''}</span>
        ${present ? `<span class="amount">${moneyFmt(a.price)}</span>` : ''}
      </li>`;
    }).join('') + '</ul>'
    : '<div class="empty small">Sin sesiones</div>';
  if (all.length > shown.length) html += '<button type="button" class="link-btn" data-act="log-more">Ver más</button>';
  el.innerHTML = html;
}

document.getElementById('sessions-log').addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (!b || !accountsPatientId) return;
  if (b.dataset.act === 'log-more') {
    sessionsLogLimit += SESSIONS_LOG_PAGE;
    renderSessionsLog(accountsPatientId);
  } else if (b.dataset.act === 'edit-note') {
    const rec = db.attendance.find(a => a.id === b.dataset.att);
    if (rec) openNoteSheet(rec);
  }
});

const noteSheet = document.getElementById('note-sheet');
const noteForm = document.getElementById('note-form');
let noteAttId = null;
function openNoteSheet(att) {
  const p = findPatient(db, att.patientId);
  noteAttId = att.id;
  document.getElementById('note-who').textContent =
    `${p ? p.name : ''} · ${describeDate(att.date)}${att.time ? ' ' + att.time : ''}`;
  noteForm.elements.note.value = att.note || '';
  noteSheet.showModal();
  noteForm.elements.note.focus();
}
document.getElementById('note-cancel').onclick = () => noteSheet.close();
noteForm.addEventListener('submit', e => {
  e.preventDefault();
  const rec = db.attendance.find(a => a.id === noteAttId);
  if (!rec) { noteSheet.close(); return; }
  const note = noteForm.elements.note.value.replace(/\r\n/g, '\n').trim().slice(0, NOTE_MAX);
  if (note) rec.note = note; else delete rec.note;
  save();
  noteSheet.close();
  if (accountsSheet.open) renderSessionsLog(rec.patientId);
  render();
  toast(note ? 'Nota guardada' : 'Nota borrada');
});

function exportMonthCsv() {
  const prefix = iso(state.month).slice(0, 7);
  const { count, text } = buildMonthCsv(db, prefix);
  if (!count) { toast('No hay movimientos este mes'); return; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  a.download = `consultorio-${prefix}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

document.getElementById('quick-amounts').addEventListener('click', e => {
  const b = e.target.closest('[data-quick]');
  if (!b) return;
  paymentForm.elements.amount.value = b.dataset.quick;
});

document.getElementById('accounts-close').onclick = () => accountsSheet.close();

paymentForm.addEventListener('submit', e => {
  e.preventDefault();
  if (!accountsPatientId) return;
  const amount = Math.round(Number(paymentForm.elements.amount.value));
  const date = paymentForm.elements.date.value;
  const note = paymentForm.elements.note.value.trim();
  if (!(amount > 0) || !ISO_DATE_RE.test(date)) { toast('Datos inválidos'); return; }
  recordPayment(db, accountsPatientId, date, amount, note || undefined);
  save();
  openAccountsSheet(accountsPatientId);
  render();
  toast('Pago registrado');
});

document.getElementById('accounts-history').addEventListener('click', e => {
  const b = e.target.closest('[data-act="delete-payment"]');
  if (!b || !accountsPatientId) return;
  if (!confirm('¿Eliminar este pago?')) return;
  deletePayment(db, b.dataset.id);
  save();
  openAccountsSheet(accountsPatientId);
  render();
  toast('Pago eliminado');
});

document.getElementById('accounts-price-history').addEventListener('click', e => {
  const b = e.target.closest('[data-act="edit-price-history"]');
  if (!b) return;
  openPriceHistory(b.dataset.id);
});

/* ---------- price history editor (full timeline, re-pricing) ---------- */
const priceHistoryDialog = document.getElementById('price-history');
let priceHistoryCtx = null; // { patientId, draft: [{from,amount,_key}], pendingNormalized, pendingAffected }
let priceHistoryUndoSnapshot = null;

function priceHistoryShowStep(step) {
  document.getElementById('price-history-timeline').hidden = step !== 'edit';
  document.getElementById('price-history-add').hidden = step !== 'edit';
  document.getElementById('price-history-actions').hidden = step !== 'edit';
  document.getElementById('price-history-confirm').hidden = step !== 'confirm';
}

function priceHistoryShowError(msg) {
  const el = document.getElementById('price-history-error');
  el.textContent = msg;
  el.hidden = false;
}
function priceHistoryHideError() {
  document.getElementById('price-history-error').hidden = true;
}

function openPriceHistory(patientId) {
  const p = findPatient(db, patientId);
  if (!p) return;
  priceHistoryCtx = {
    patientId,
    draft: p.prices.map(e => ({ from: e.from, amount: e.amount, _key: uid() })),
    pendingNormalized: null, pendingAffected: null,
  };
  document.getElementById('price-history-title').textContent = `Precios de ${p.name}`;
  priceHistoryHideError();
  priceHistoryShowStep('edit');
  renderPriceHistoryTimeline();
  priceHistoryDialog.showModal();
}

function priceHistoryRowHtml(e, meta) {
  return `<div class="price-edit-row ${meta.isCurrent ? 'current' : ''}" data-key="${e._key}">
    <div class="price-edit-fields">
      <input type="date" class="ph-date" value="${e.from}" aria-label="Desde">
      <input type="number" class="ph-amount" inputmode="numeric" min="1" step="1" value="${e.amount}" aria-label="Precio">
      <button type="button" class="x" data-act="ph-delete" aria-label="Quitar este precio">×</button>
    </div>
    <div class="sub">
      <span>${meta.rangeLabel}</span>
      ${meta.diffAmt ? `<span class="diff-amt">${meta.diffAmt}</span><span class="diff-pct">${meta.diffPct}</span>` : ''}
    </div>
  </div>`;
}

function renderPriceHistoryTimeline() {
  const ctx = priceHistoryCtx;
  const el = document.getElementById('price-history-timeline');
  if (!ctx) { el.innerHTML = ''; return; }
  const todayIso = iso(new Date());
  const asc = [...ctx.draft].sort((a, b) => a.from.localeCompare(b.from));
  let currentIdx = -1;
  for (let i = 0; i < asc.length; i++) if (asc[i].from <= todayIso) currentIdx = i;

  const rows = asc.map((e, i) => {
    const next = asc[i + 1];
    const prev = asc[i - 1];
    const isFuture = e.from > todayIso;
    let rangeLabel;
    if (next) {
      const endIso = iso(addDays(dateFromIso(next.from), -1));
      rangeLabel = `${describeDateShort(e.from)} → ${describeDateShort(endIso)}: ${moneyFmt(e.amount)}`;
    } else {
      rangeLabel = `Desde ${describeDateShort(e.from)}: ${moneyFmt(e.amount)}${isFuture ? ' (programado)' : ' (actual)'}`;
    }
    const diff = prev ? priceDiffParts(e.amount, prev.amount) : null;
    return priceHistoryRowHtml(e, {
      isCurrent: i === currentIdx,
      rangeLabel,
      diffAmt: diff ? diff.amt : '',
      diffPct: diff ? diff.pct : '',
    });
  }).reverse(); // newest first

  el.innerHTML = rows.join('') || '<div class="empty small">Sin precios</div>';
}

document.getElementById('price-history-open').onclick = () => {
  if (state.editing) openPriceHistory(state.editing);
};

document.getElementById('price-history-add').onclick = () => {
  const ctx = priceHistoryCtx;
  if (!ctx) return;
  const todayIso = iso(new Date());
  const current = priceOn({ prices: ctx.draft }, todayIso);
  ctx.draft.push({ from: todayIso, amount: current || 0, _key: uid() });
  priceHistoryHideError();
  renderPriceHistoryTimeline();
};

document.getElementById('price-history-timeline').addEventListener('click', e => {
  const btn = e.target.closest('[data-act="ph-delete"]');
  if (!btn || !priceHistoryCtx) return;
  const ctx = priceHistoryCtx;
  if (ctx.draft.length <= 1) { priceHistoryShowError('Tiene que quedar al menos un precio.'); return; }
  const key = btn.closest('[data-key]').dataset.key;
  ctx.draft = ctx.draft.filter(x => x._key !== key);
  priceHistoryHideError();
  renderPriceHistoryTimeline();
});

document.getElementById('price-history-timeline').addEventListener('change', e => {
  const row = e.target.closest('[data-key]');
  if (!row || !priceHistoryCtx) return;
  const entry = priceHistoryCtx.draft.find(x => x._key === row.dataset.key);
  if (!entry) return;
  if (e.target.classList.contains('ph-date')) entry.from = e.target.value;
  else if (e.target.classList.contains('ph-amount')) entry.amount = Number(e.target.value);
  priceHistoryHideError();
  renderPriceHistoryTimeline();
});

function validatePriceDraft(draft) {
  if (!draft.length) return 'Tiene que haber al menos un precio.';
  for (const e of draft) {
    if (!ISO_DATE_RE.test(e.from)) return 'Hay una fecha inválida.';
    if (!(Number(e.amount) > 0) || !Number.isFinite(Number(e.amount))) return 'Hay un precio inválido.';
  }
  return null;
}

function priceHistoryMonthLabel(month) {
  const [y, m] = month.split('-');
  return `${MONTHS[Number(m) - 1]} ${y}`;
}

function showPriceHistoryConfirm(normalized, affected) {
  const ctx = priceHistoryCtx;
  ctx.pendingNormalized = normalized;
  ctx.pendingAffected = affected;
  const totalDiff = affected.reduce((t, x) => t + (x.newPrice - x.oldPrice), 0);
  const sign = totalDiff > 0 ? '+' : totalDiff < 0 ? '−' : '';
  document.getElementById('price-history-confirm-summary').textContent =
    `Esto actualiza ${affected.length} ${affected.length === 1 ? 'sesión ya marcada' : 'sesiones ya marcadas'} (${sign}${moneyFmt(Math.abs(totalDiff))}).`;
  const months = repricingMonthlyBreakdown(affected);
  document.getElementById('price-history-confirm-months').innerHTML = months.length
    ? `<ul class="list small-list">${months.map(m => `<li class="row">
        <span class="who"><span class="name" style="text-transform:capitalize">${priceHistoryMonthLabel(m.month)}</span></span>
        <span class="amount">${moneyFmt(m.before)} → ${moneyFmt(m.after)}</span>
      </li>`).join('')}</ul>`
    : '';
  priceHistoryShowStep('confirm');
}

document.getElementById('price-history-save').onclick = () => {
  const ctx = priceHistoryCtx;
  if (!ctx) return;
  const err = validatePriceDraft(ctx.draft);
  if (err) { priceHistoryShowError(err); return; }
  priceHistoryHideError();
  const normalized = normalizePriceEntries(ctx.draft);
  const affected = affectedAttendanceForRepricing(db, ctx.patientId, normalized);
  if (affected.length) showPriceHistoryConfirm(normalized, affected);
  else commitPriceHistory(ctx.patientId, normalized, []);
};

document.getElementById('price-history-confirm-back').onclick = () => {
  priceHistoryShowStep('edit');
};
document.getElementById('price-history-confirm-apply').onclick = () => {
  const ctx = priceHistoryCtx;
  if (!ctx) return;
  commitPriceHistory(ctx.patientId, ctx.pendingNormalized, ctx.pendingAffected);
};
document.getElementById('price-history-close').onclick = () => priceHistoryDialog.close();

/** Refreshes whichever open view(s) show this patient's price/balance after a price
 *  history save — the editor (if it's the one open) and the Cuentas patient sheet. */
function refreshAfterPriceHistoryChange(patientId) {
  const p = findPatient(db, patientId);
  if (!p) return;
  if (state.editing === patientId) {
    form.elements.price.value = priceOn(p, iso(new Date()));
    renderPriceUpcoming(p);
  }
  if (accountsPatientId === patientId) {
    const balance = balanceOf(db, patientId);
    const chip = balanceChip(balance);
    const balEl = document.getElementById('accounts-balance');
    balEl.textContent = chip.text;
    balEl.className = 'accounts-balance ' + chip.cls;
    renderAccountsHistory(patientId);
    renderPriceHistory(patientId);
    renderScheduleHistory(patientId);
  }
}

function commitPriceHistory(patientId, normalized, affected) {
  const snapshot = JSON.parse(JSON.stringify(db));
  applyPriceHistory(db, patientId, normalized, affected);
  save();
  priceHistoryDialog.close();
  refreshAfterPriceHistoryChange(patientId);
  render();
  if (affected.length) {
    priceHistoryUndoSnapshot = snapshot;
    toast(`${affected.length} ${affected.length === 1 ? 'sesión actualizada' : 'sesiones actualizadas'}`, {
      actionLabel: 'Deshacer',
      onAction: () => {
        if (!priceHistoryUndoSnapshot) return;
        db = priceHistoryUndoSnapshot; priceHistoryUndoSnapshot = null;
        save(); refreshAfterPriceHistoryChange(patientId); render();
        toast('Deshecho');
      },
    });
  } else {
    toast('Precios actualizados');
  }
}

/* ---------- voice sheet ---------- */
const voiceSheet = document.getElementById('voice-sheet');
const voiceMicBtn = document.getElementById('voice-mic-btn');
const voiceStatusEl = document.getElementById('voice-status');
const voiceTranscriptEl = document.getElementById('voice-transcript');
const voiceTextForm = document.getElementById('voice-text-form');
const voiceTextInput = document.getElementById('voice-text-input');
const voiceChatEl = document.getElementById('voice-chat');
const voiceUndoSlot = document.getElementById('voice-undo-slot');

let recognition = null;
let recognizing = false;
let undoSnapshot = null;
let voiceHistory = []; // {role:'user',text} | {role:'assistant',reply,done}[], newest last

const VOICE_HISTORY_MAX_TURNS = 8;
const VOICE_HISTORY_IDLE_MS = 20 * 60 * 1000;

function voiceHistoryKey() { return `consultorio.voice.${userId}`; }

function loadVoiceHistory() {
  if (!userId) return [];
  try {
    const raw = localStorage.getItem(voiceHistoryKey());
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.turns) || typeof parsed.updatedAt !== 'string') return [];
    const age = Date.now() - new Date(parsed.updatedAt).getTime();
    if (!(age >= 0) || age > VOICE_HISTORY_IDLE_MS) return [];
    return parsed.turns;
  } catch { return []; }
}
function saveVoiceHistory() {
  if (!userId) return;
  try {
    localStorage.setItem(voiceHistoryKey(), JSON.stringify({
      turns: voiceHistory.slice(-VOICE_HISTORY_MAX_TURNS),
      updatedAt: new Date().toISOString(),
    }));
  } catch {}
}
function clearVoiceHistory() {
  voiceHistory = [];
  undoSnapshot = null;
  if (userId) { try { localStorage.removeItem(voiceHistoryKey()); } catch {} }
}

/** Renders the full turn history as compact chat bubbles, newest at the bottom, and keeps
 *  the log scrolled there. `pending`, when given, is an optimistic user bubble + a
 *  "Pensando…" placeholder for the request currently in flight — never persisted. */
function renderVoiceChat(pending) {
  const turns = pending ? voiceHistory.concat([{ role: 'user', text: pending }]) : voiceHistory;
  if (!turns.length) {
    voiceChatEl.innerHTML = '<p class="voice-chat-empty muted">Decime qué querés hacer.</p>';
  } else {
    voiceChatEl.innerHTML = turns.map(turn => {
      if (turn.role === 'user') return `<div class="chat-bubble user"><p>${esc(turn.text)}</p></div>`;
      const doneHtml = turn.done && turn.done.length
        ? '<ul class="chat-done">' + turn.done.map(d => `<li>${esc(d)}</li>`).join('') + '</ul>' : '';
      return `<div class="chat-bubble assistant">${turn.reply ? `<p>${esc(turn.reply)}</p>` : ''}${doneHtml}</div>`;
    }).join('') + (pending ? '<div class="chat-bubble assistant thinking">Pensando…</div>' : '');
  }
  voiceChatEl.scrollTop = voiceChatEl.scrollHeight;
}

function renderVoiceUndoSlot(show) {
  voiceUndoSlot.innerHTML = show ? '<button type="button" class="btn wide" id="voice-undo">Deshacer</button>' : '';
}

function speechSupported() {
  return !!(window.isSecureContext && (window.SpeechRecognition || window.webkitSpeechRecognition));
}

function stopListening() {
  if (recognition && recognizing) { try { recognition.stop(); } catch {} }
}

function startListening() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  recognition = new SR();
  recognition.lang = 'es-AR';
  recognition.interimResults = true;
  recognition.continuous = false;
  recognizing = true;
  voiceMicBtn.classList.add('listening');
  voiceStatusEl.textContent = 'Escuchando…';
  recognition.onresult = e => {
    let text = '';
    for (let i = 0; i < e.results.length; i++) text += e.results[i][0].transcript;
    voiceTranscriptEl.textContent = text;
  };
  recognition.onerror = () => {
    voiceStatusEl.textContent = 'No se entendió. Probá de nuevo o escribí abajo.';
  };
  recognition.onend = () => {
    recognizing = false;
    voiceMicBtn.classList.remove('listening');
    voiceStatusEl.textContent = '';
    const text = voiceTranscriptEl.textContent.trim();
    if (text) submitVoiceText(text);
  };
  try { recognition.start(); }
  catch { recognizing = false; voiceMicBtn.classList.remove('listening'); voiceStatusEl.textContent = 'No se pudo iniciar el micrófono.'; }
}

function openVoiceSheet() {
  voiceHistory = loadVoiceHistory();
  renderVoiceChat();
  renderVoiceUndoSlot(false);
  voiceTranscriptEl.textContent = '';
  voiceTextInput.value = '';
  voiceStatusEl.textContent = '';
  voiceSheet.showModal();
  if (speechSupported()) startListening();
  else voiceStatusEl.textContent = 'Sin reconocimiento de voz en este navegador: escribí abajo.';
}

async function submitVoiceText(text) {
  stopListening();
  voiceTranscriptEl.textContent = '';
  renderVoiceChat(text);
  const context = buildVoiceContext(db);
  const history = voiceHistory.slice(-VOICE_HISTORY_MAX_TURNS);
  let data;
  try {
    const res = await fetch('/api/voice', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text, context, history }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      voiceHistory.push({ role: 'user', text });
      voiceHistory.push({ role: 'assistant', reply: body.error || 'No se pudo conectar con el asistente.', done: [] });
      saveVoiceHistory();
      renderVoiceChat();
      return;
    }
    data = body;
  } catch {
    voiceHistory.push({ role: 'user', text });
    voiceHistory.push({ role: 'assistant', reply: 'No se pudo conectar con el asistente.', done: [] });
    saveVoiceHistory();
    renderVoiceChat();
    return;
  }
  voiceHistory.push({ role: 'user', text });
  applyVoiceResult(data);
}

function applyVoiceResult(data) {
  const actions = Array.isArray(data.actions) ? data.actions : [];
  const reply = deanonymizeReply(db, typeof data.reply === 'string' ? data.reply : '');
  const done = [];
  const failed = [];
  const snapshot = JSON.parse(JSON.stringify(db));
  for (const a of actions) {
    const err = validateVoiceAction(db, a);
    if (err) { failed.push(err); continue; }
    done.push(describeVoiceAction(db, a));
    applyVoiceAction(db, a);
  }
  const appliedAny = done.length > 0;
  if (appliedAny) { undoSnapshot = snapshot; save(); render(); }
  else { undoSnapshot = null; }

  const outcomes = done.concat(failed.map(e => `No hecho: ${e}`));
  voiceHistory.push({ role: 'assistant', reply, done: outcomes });
  voiceHistory = voiceHistory.slice(-VOICE_HISTORY_MAX_TURNS);
  saveVoiceHistory();
  renderVoiceChat();
  renderVoiceUndoSlot(appliedAny);
}

document.getElementById('mic-fab').addEventListener('click', openVoiceSheet);
document.getElementById('voice-close').addEventListener('click', () => { stopListening(); voiceSheet.close(); });
document.getElementById('voice-new-chat').addEventListener('click', () => {
  clearVoiceHistory();
  renderVoiceChat();
  renderVoiceUndoSlot(false);
});
voiceUndoSlot.addEventListener('click', e => {
  if (!e.target.closest('#voice-undo') || !undoSnapshot) return;
  db = undoSnapshot; undoSnapshot = null; save(); render();
  renderVoiceUndoSlot(false);
  toast('Deshecho');
});
voiceSheet.addEventListener('close', stopListening);
voiceMicBtn.addEventListener('click', () => {
  if (recognizing) stopListening();
  else if (speechSupported()) startListening();
});
voiceTextForm.addEventListener('submit', e => {
  e.preventDefault();
  const text = voiceTextInput.value.trim();
  if (!text) return;
  voiceTextInput.value = '';
  submitVoiceText(text);
});

boot();
