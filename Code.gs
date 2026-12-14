/**
 * Lift log: Google Sheets backend.
 * Paste this whole file into Extensions > Apps Script of your Lift log spreadsheet,
 * change SECRET below, then Deploy > New deployment > Web app
 * (Execute as: Me, Who has access: Anyone). Copy the Web app URL into Lift log.
 */
const SECRET = 'CHANGE-ME-to-a-long-random-phrase';

const LOG = 'Log', RUNS = 'Runs', SETTINGS = 'Settings';
const LOG_HEAD = ['Date', 'Workout', 'Week', 'Exercise', 'Set', 'Weight (kg)', 'Reps', 'Session', 'Entry ID', 'Slot', 'Saved at'];
const RUN_HEAD = ['Date', 'Hours', 'Km', 'Pace (min/km)', 'Entry ID', 'Saved at'];
const LOG_ID_COL = 9, RUN_ID_COL = 5;

function doGet(e) {
  if ((e.parameter.key || '') !== SECRET) return out_({ ok: false, error: 'bad key' });
  return out_(Object.assign({ ok: true }, readAll_()));
}

function doPost(e) {
  let b;
  try { b = JSON.parse(e.postData.contents); } catch (x) { return out_({ ok: false, error: 'bad json' }); }
  if (b.key !== SECRET) return out_({ ok: false, error: 'bad key' });
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    switch (b.action) {
      case 'put': removeIds_([b.entry.id]); writeEntries_([b.entry]); break;
      case 'putMany': removeIds_(b.entries.map(x => x.id)); writeEntries_(b.entries); break;
      case 'del': removeIds_(b.ids || []); break;
      case 'cfg': sheet_(SETTINGS, ['Used by the Lift log app. Please do not edit.']).getRange('A2').setValue(JSON.stringify({ cfg: b.cfg || {}, alts: b.alts || {} })); break;
      case 'delBefore': removeBefore_(b.date); break;
      default: return out_({ ok: false, error: 'unknown action' });
    }
    SpreadsheetApp.flush();
    return out_({ ok: true });
  } finally {
    lock.releaseLock();
  }
}

function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function sheet_(name, head) {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

const TZ = () => Session.getScriptTimeZone();
function toDate_(s) { const p = String(s).split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }
// Dates read from a Sheet don't always pass "instanceof Date" in Apps Script, so check for date methods instead.
function isDate_(v) { return v != null && typeof v === 'object' && typeof v.getTime === 'function' && !isNaN(v.getTime()); }
function fromDate_(v) {
  if (isDate_(v)) return Utilities.formatDate(v, TZ(), 'yyyy-MM-dd');
  const s = String(v);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const d = new Date(s);
  return isNaN(d.getTime()) ? s : Utilities.formatDate(d, TZ(), 'yyyy-MM-dd');
}
function time_(v) { return isDate_(v) ? v.getTime() : (Number(v) || Date.now()); }
function num_(v) { return v === '' || v === null ? undefined : Number(v); }

function writeEntries_(list) {
  const g = [], r = [], now = new Date();
  list.forEach(x => {
    const saved = new Date(x.ts || now);
    if (x.kind === 'run') {
      r.push([toDate_(x.date), x.hrs, x.km || '', x.km ? Math.round(x.hrs * 60 / x.km * 10) / 10 : '', x.id, saved]);
    } else {
      (x.sets || []).forEach((s, i) => g.push([toDate_(x.date), x.wo || '', x.wk || '', x.ex, i + 1, s.w, s.r, x.wid || '', x.id,
        (x.ei === 0 || x.ei) ? x.ei : '', saved]));
    }
  });
  if (g.length) { const sh = sheet_(LOG, LOG_HEAD); const at = sh.getLastRow() + 1; sh.getRange(at, 1, g.length, LOG_HEAD.length).setValues(g); sh.getRange(at, 1, g.length, 1).setNumberFormat('dd mmm yyyy'); }
  if (r.length) { const sh = sheet_(RUNS, RUN_HEAD); const at = sh.getLastRow() + 1; sh.getRange(at, 1, r.length, RUN_HEAD.length).setValues(r); sh.getRange(at, 1, r.length, 1).setNumberFormat('dd mmm yyyy'); }
}

function deleteRows_(sh, test) {
  const n = sh.getLastRow() - 1;
  if (n < 1) return;
  const vals = sh.getRange(2, 1, n, sh.getLastColumn()).getValues();
  for (let i = vals.length - 1; i >= 0; i--) {
    if (!test(vals[i])) continue;
    let j = i;
    while (j - 1 >= 0 && test(vals[j - 1])) j--;
    sh.deleteRows(j + 2, i - j + 1);
    i = j;
  }
}

function removeIds_(ids) {
  const set = new Set(ids.map(String));
  deleteRows_(sheet_(LOG, LOG_HEAD), row => set.has(String(row[LOG_ID_COL - 1])));
  deleteRows_(sheet_(RUNS, RUN_HEAD), row => set.has(String(row[RUN_ID_COL - 1])));
}

function removeBefore_(date) {
  const before = row => fromDate_(row[0]) < date;
  deleteRows_(sheet_(LOG, LOG_HEAD), before);
  deleteRows_(sheet_(RUNS, RUN_HEAD), before);
}

function readAll_() {
  const byId = {};
  const log = sheet_(LOG, LOG_HEAD), runs = sheet_(RUNS, RUN_HEAD);
  if (log.getLastRow() > 1) {
    log.getRange(2, 1, log.getLastRow() - 1, LOG_HEAD.length).getValues().forEach(v => {
      const id = String(v[8]); if (!id) return;
      const e = byId[id] || (byId[id] = { id: id, date: fromDate_(v[0]), ex: String(v[3]), sets: [], _n: [],
        wo: v[1] ? String(v[1]) : undefined, wk: num_(v[2]), wid: v[7] ? String(v[7]) : undefined, ei: num_(v[9]),
        ts: time_(v[10]) });
      e._n.push([Number(v[4]) || 0, { w: Number(v[5]) || 0, r: Number(v[6]) || 0 }]);
    });
  }
  const entries = Object.values(byId).map(e => {
    e.sets = e._n.sort((a, b) => a[0] - b[0]).map(x => x[1]).filter(s => s.r > 0);
    delete e._n;
    return e;
  });
  if (runs.getLastRow() > 1) {
    runs.getRange(2, 1, runs.getLastRow() - 1, RUN_HEAD.length).getValues().forEach(v => {
      if (!v[4] || !(Number(v[1]) > 0)) return;
      const e = { id: String(v[4]), kind: 'run', ex: 'Running', sets: [], date: fromDate_(v[0]), hrs: Number(v[1]),
        ts: time_(v[5]) };
      if (Number(v[2]) > 0) e.km = Number(v[2]);
      entries.push(e);
    });
  }
  let cfg = null;
  const st = SpreadsheetApp.getActive().getSheetByName(SETTINGS);
  if (st) { try { cfg = JSON.parse(st.getRange('A2').getValue() || 'null'); } catch (x) { cfg = null; } }
  return { entries: entries, settings: cfg };
}
