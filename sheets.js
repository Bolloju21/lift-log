// Lift log <-> Google Sheet sync. Changes are saved on the phone first (works offline),
// queued, and sent to your Apps Script web app when there's a connection.
(function () {
  const LS = 'liftlog.sheet', LC = 'liftlog.cache', LO = 'liftlog.outbox';
  const get = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch { return d; } };
  const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  let conf = get(LS, null), cache = get(LC, { entries: {}, settings: null }), box = get(LO, []);
  const authCbs = [], watchers = [];
  let flushing = false, retry = null;
  const persist = () => { put(LC, cache); put(LO, box); };
  const me = () => conf ? { uid: 'sheet', email: conf.url } : null;
  // Accept '2026-12-15' or any date text the Sheet sends back, and store it as 'YYYY-MM-DD'.
  const isoDate = (v) => { const s = String(v || ''); if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s; const d = new Date(s); return isNaN(d) ? s : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const err = (msg) => Object.assign(new Error(msg), { code: msg === 'bad key' ? 'bad-key' : 'sheet-error' });

  function emit(fromCache) {
    const list = Object.values(cache.entries);
    for (const w of watchers) { w.e(list, { fromCache, pending: box.length > 0 }); w.c(cache.settings, fromCache); }
  }
  function apply(op) {
    if (op.action === 'put') cache.entries[op.entry.id] = op.entry;
    else if (op.action === 'putMany') op.entries.forEach(e => { cache.entries[e.id] = e; });
    else if (op.action === 'del') op.ids.forEach(id => { delete cache.entries[id]; });
    else if (op.action === 'cfg') cache.settings = { cfg: op.cfg, alts: op.alts };
    else if (op.action === 'delBefore') for (const [id, e] of Object.entries(cache.entries)) if (e.date < op.date) delete cache.entries[id];
  }
  async function post(body) {
    const r = await fetch(conf.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ key: conf.key }, body)) });
    const j = await r.json();
    if (!j.ok) throw err(j.error || 'sheet error');
    return j;
  }
  async function pull(c) {
    c = c || conf;
    const r = await fetch(c.url + (c.url.includes('?') ? '&' : '?') + 'key=' + encodeURIComponent(c.key) + '&t=' + Date.now());
    const j = await r.json();
    if (!j.ok) throw err(j.error || 'sheet error');
    return j;
  }
  function fail(e) {
    clearTimeout(retry); retry = setTimeout(refresh, 30000);
    for (const w of watchers) if (w.err) w.err(e);
  }
  async function flush() {
    if (flushing || !conf) return;
    flushing = true;
    try {
      while (box.length) { await post(box[0]); box.shift(); persist(); }
    } catch (e) { flushing = false; fail(e); return false; }
    flushing = false;
    return true;
  }
  async function refresh() {
    if (!conf) return;
    const ok = await flush();
    if (ok === false || box.length) { emit(true); return; }
    try {
      const j = await pull();
      cache = { entries: {}, settings: j.settings || null };
      for (const e of j.entries || []) { e.date = isoDate(e.date); cache.entries[e.id] = e; }
      for (const op of box) apply(op);
      persist(); emit(false);
    } catch (e) { emit(true); fail(e); }
  }
  function enqueue(op) {
    if (op.action === 'cfg') box = box.filter(o => o.action !== 'cfg');
    box.push(op); apply(op); persist(); emit(true);
    flush().then(ok => { if (ok && !box.length) emit(false); });
    return Promise.resolve();
  }

  window.FB = {
    ready: true, sheet: true,
    onAuth(cb) { authCbs.push(cb); setTimeout(() => cb(me()), 0); return () => {}; },
    async connect(url, key) {
      url = String(url || '').trim(); key = String(key || '').trim();
      if (!/^https:\/\/script\.google(usercontent)?\.com\//.test(url)) throw err('bad url');
      if (!key) throw err('no key');
      await pull({ url, key });
      conf = { url, key }; put(LS, conf);
      cache = { entries: {}, settings: null }; box = []; persist();
      authCbs.forEach(cb => cb(me()));
    },
    async signOut() {
      conf = null; try { localStorage.removeItem(LS); } catch {}
      cache = { entries: {}, settings: null }; box = []; persist();
      authCbs.forEach(cb => cb(null));
    },
    pending: () => box.length,
    refresh,
    watch(uid, e, c, onErr) {
      const w = { e, c, err: onErr }; watchers.push(w);
      setTimeout(() => { emit(true); refresh(); }, 0);
      return () => { const i = watchers.indexOf(w); if (i >= 0) watchers.splice(i, 1); };
    },
    put: (u, e) => enqueue({ action: 'put', entry: e }),
    del: (u, id) => enqueue({ action: 'del', ids: [id] }),
    putCfg: (u, d) => enqueue({ action: 'cfg', cfg: d.cfg, alts: d.alts }),
    putMany: (u, list) => enqueue({ action: 'putMany', entries: list }),
    delMany: (u, ids) => enqueue({ action: 'del', ids }),
    delBefore: (u, date) => enqueue({ action: 'delBefore', date })
  };
  addEventListener('online', refresh);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refresh(); });
})();
