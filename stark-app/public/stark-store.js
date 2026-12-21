/*
 * Stark data store
 *
 * The app keeps all its records in one object (`db`). This file decides where
 * that object lives:
 *
 *   - Local mode (default): the browser's localStorage, exactly like the
 *     Claude Design prototype. Used when no Supabase settings are present.
 *
 *   - Supabase mode: switched on when /config.js (served by src/worker.js from
 *     the SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY variables) provides both
 *     values. Staff sign in, the records load from the tables created by
 *     supabase/migrations, and every change is written back: only the rows
 *     that changed are upserted, and removed rows are deleted.
 *
 * API used by index.html:
 *   StarkStore.remote          true in Supabase mode
 *   StarkStore.loadCached()    db from localStorage (local mode), else null
 *   StarkStore.init()          Promise<{ db } | { empty: true } | null>
 *   StarkStore.save(db)        persist the whole db object
 *   StarkStore.reset()         Promise<db | null>: local wipes, remote reloads
 */
(function () {
  'use strict';

  var LOCAL_KEY = 'stark-proto-db-v1';
  var cfg = window.STARK_CONFIG || {};
  var remote = !!(cfg.supabaseUrl && cfg.supabaseKey);

  // ------------------------------------------------------------ table mapping
  // [app key, column, kind]. Kinds:
  //   text / date  '' <-> null        ref   '' <-> null (a foreign key)
  //   json         any value, null ok arr   array, [] when missing
  //   bool, num
  // Keys the app uses that are not listed go into the row's `extra` column.
  // order: 'back' for lists the app appends to, 'front' for lists it prepends to.
  var TABLES = [
    { key: 'customers', table: 'customers', order: 'back', cols: [
      ['id', 'id', 'text'], ['name', 'name', 'text'], ['first', 'first_name', 'text'], ['last', 'last_name', 'text'],
      ['email', 'email', 'text'], ['phone', 'phone', 'text'], ['type', 'customer_type', 'text'],
      ['pref', 'contact_pref', 'text'], ['notify', 'notify', 'json']] },
    { key: 'properties', table: 'properties', order: 'back', cols: [
      ['id', 'id', 'text'], ['cid', 'customer_id', 'ref'], ['nick', 'nickname', 'text'], ['addr', 'address', 'text'],
      ['town', 'town', 'text'], ['pc', 'postcode', 'text'], ['ptype', 'property_type', 'text'],
      ['rel', 'relationship', 'text'], ['access', 'access_notes', 'text']] },
    { key: 'appliances', table: 'appliances', order: 'back', cols: [
      ['id', 'id', 'text'], ['pid', 'property_id', 'ref'], ['type', 'appliance_type', 'text'], ['make', 'make', 'text'],
      ['model', 'model', 'text'], ['serial', 'serial', 'text'], ['installed', 'installed_on', 'date'],
      ['warranty', 'warranty_until', 'date'], ['last', 'last_service', 'date'], ['next', 'next_service', 'date'],
      ['verified', 'verified', 'bool']] },
    { key: 'jobs', table: 'jobs', order: 'back', cols: [
      ['id', 'id', 'text'], ['ref', 'ref', 'text'], ['cid', 'customer_id', 'ref'], ['pid', 'property_id', 'ref'],
      ['aid', 'appliance_id', 'ref'], ['svc', 'service', 'text'], ['status', 'status', 'text'],
      ['appt', 'appointment', 'json'], ['eng', 'engineer', 'text'], ['desc', 'description', 'text'],
      ['fault', 'fault_code', 'text'], ['heating', 'heating', 'text'], ['hot', 'hot_water', 'text'],
      ['pref', 'preference', 'text'], ['access', 'access_notes', 'text'], ['reschedPref', 'reschedule_pref', 'text'],
      ['files', 'files', 'json'], ['quote', 'quote_id', 'ref'], ['record', 'record', 'json'],
      ['notes', 'notes', 'arr'], ['hist', 'history', 'arr'], ['created', 'created_on', 'date']] },
    { key: 'quotes', table: 'quotes', order: 'back', cols: [
      ['id', 'id', 'text'], ['ref', 'ref', 'text'], ['jid', 'job_id', 'ref'], ['cid', 'customer_id', 'ref'],
      ['ver', 'version', 'num'], ['status', 'status', 'text'], ['issued', 'issued_on', 'date'],
      ['expires', 'expires_on', 'date'], ['vat', 'vat_rate', 'num'], ['lines', 'lines', 'arr'],
      ['excl', 'exclusions', 'arr'], ['decision', 'decision', 'json']] },
    { key: 'invoices', table: 'invoices', order: 'back', cols: [
      ['id', 'id', 'text'], ['ref', 'ref', 'text'], ['cid', 'customer_id', 'ref'], ['jid', 'job_id', 'ref'],
      ['date', 'invoice_date', 'date'], ['due', 'due_date', 'date'], ['lines', 'lines', 'arr'],
      ['vat', 'vat_rate', 'num'], ['paid', 'paid_pence', 'num'], ['status', 'status', 'text'],
      ['payments', 'payments', 'arr']] },
    { key: 'docs', table: 'documents', order: 'back', cols: [
      ['id', 'id', 'text'], ['cid', 'customer_id', 'ref'], ['pid', 'property_id', 'ref'], ['type', 'doc_type', 'text'],
      ['title', 'title', 'text'], ['date', 'doc_date', 'date'], ['jid', 'job_id', 'ref'], ['qid', 'quote_id', 'ref'],
      ['iid', 'invoice_id', 'ref']] },
    // These three have no id in the app, so the store gives each item an `_id`.
    { key: 'notifs', table: 'notifications', order: 'front', cols: [
      ['_id', 'id', 'text'], ['cid', 'customer_id', 'ref'], ['at', 'at_label', 'text'], ['t', 'body', 'text'],
      ['go', 'go', 'text'], ['p', 'target', 'text']] },
    { key: 'feed', table: 'activity_feed', order: 'front', cols: [
      ['_id', 'id', 'text'], ['at', 'at_label', 'text'], ['t', 'body', 'text'], ['jid', 'job_id', 'text']] },
    { key: 'reminders', table: 'reminders', order: 'back', cols: [
      ['_id', 'id', 'text'], ['aid', 'appliance_id', 'ref'], ['due', 'due_on', 'date'], ['at', 'at_label', 'text'],
      ['log', 'log', 'text']] }
  ];

  function uid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2);
  }

  function toRow(obj, spec) {
    var row = {}, known = {};
    spec.cols.forEach(function (c) {
      var v = obj[c[0]], kind = c[2];
      known[c[0]] = true;
      if (kind === 'text' || kind === 'date' || kind === 'ref') v = (v === '' || v == null) ? null : String(v);
      else if (kind === 'arr') v = Array.isArray(v) ? v : [];
      else if (kind === 'json') v = v === undefined ? null : v;
      else if (kind === 'bool') v = !!v;
      else if (kind === 'num') v = (v === '' || v == null) ? 0 : Number(v);
      row[c[1]] = v;
    });
    var extra = {};
    Object.keys(obj).forEach(function (k) { if (!known[k] && k[0] !== '_') extra[k] = obj[k]; });
    row.extra = extra;
    row.sort_order = obj._ord || 0;
    return row;
  }

  function fromRow(row, spec) {
    var obj = {};
    spec.cols.forEach(function (c) {
      var v = row[c[1]], kind = c[2];
      if (kind === 'text' || kind === 'ref') v = v == null ? '' : String(v);
      else if (kind === 'date') v = v == null ? '' : String(v).slice(0, 10);   // the app expects YYYY-MM-DD
      else if (kind === 'arr') v = Array.isArray(v) ? v : [];
      else if (kind === 'bool') v = !!v;
      else if (kind === 'num') v = Number(v);
      obj[c[0]] = v;
    });
    Object.assign(obj, row.extra || {});
    obj._ord = Number(row.sort_order) || 0;
    return obj;
  }

  // Give every item a stable id (where the app has none) and a sort position,
  // so the order the app shows survives a round trip through the database.
  function stamp(list, spec) {
    var max = 0;
    list.forEach(function (o) { if (o._ord > max) max = o._ord; });
    var idx = list.map(function (_, i) { return i; });
    if (spec.order === 'front') idx.reverse();
    idx.forEach(function (i) {
      var o = list[i];
      if (!o._ord) o._ord = ++max;
      if (spec.cols[0][0] === '_id' && !o._id) o._id = uid();
    });
  }

  function settingsRow(db) {
    var s = Object.assign({}, db.settings || {});
    var row = { id: 1, job_seq: db.seq | 0, quote_seq: db.qseq | 0, reminder_days: s.reminderDays | 0, categories: s.cats || {} };
    delete s.reminderDays; delete s.cats;
    row.extra = s;
    return row;
  }

  // ------------------------------------------------------------ local mode

  function loadLocal() {
    try { return JSON.parse(localStorage.getItem(LOCAL_KEY)); } catch (e) { return null; }
  }
  function saveLocal(db) {
    try { localStorage.setItem(LOCAL_KEY, JSON.stringify(db)); } catch (e) {}
  }

  // ------------------------------------------------------------ remote mode

  var client = null;
  var snapshot = {};      // table -> { id: JSON of last row written or read }
  var inFlight = null;    // promise of the save in progress
  var queued = null;      // newest db waiting to be saved
  var timer = null;

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src; s.onload = resolve; s.onerror = function () { reject(new Error('Could not load ' + src)); };
      document.head.appendChild(s);
    });
  }

  function check(res) {
    if (res.error) throw new Error(res.error.message || String(res.error));
    return res.data;
  }

  function fetchAll() {
    var jobs = [client.from('app_settings').select('*').eq('id', 1).maybeSingle()]
      .concat(TABLES.map(function (t) { return client.from(t.table).select('*'); }));
    return Promise.all(jobs).then(function (results) {
      var settings = check(results[0]);
      snapshot = {};
      if (!settings) return { empty: true };
      var db = {
        seq: settings.job_seq, qseq: settings.quote_seq,
        settings: Object.assign({}, settings.extra || {}, { reminderDays: settings.reminder_days, cats: settings.categories || {} })
      };
      snapshot.app_settings = { 1: JSON.stringify(settingsRow(db)) };
      TABLES.forEach(function (t, i) {
        var rows = check(results[i + 1]) || [];
        rows.sort(function (a, b) { return t.order === 'front' ? b.sort_order - a.sort_order : a.sort_order - b.sort_order; });
        var snap = snapshot[t.table] = {};
        db[t.key] = rows.map(function (r) {
          var obj = fromRow(r, t);
          snap[r.id] = JSON.stringify(toRow(obj, t));
          return obj;
        });
      });
      return { db: db };
    });
  }

  function writeDb(db) {
    var plan = [];   // [table, changedRows, removedIds, newSnap]
    var srow = settingsRow(db);
    var sjson = JSON.stringify(srow);
    var oldS = snapshot.app_settings || {};
    plan.push(['app_settings', oldS[1] === sjson ? [] : [srow], [], { 1: sjson }]);
    TABLES.forEach(function (t) {
      var list = db[t.key] || [];
      stamp(list, t);
      var old = snapshot[t.table] || {}, next = {}, changed = [];
      list.forEach(function (o) {
        var row = toRow(o, t), json = JSON.stringify(row);
        next[row.id] = json;
        if (old[row.id] !== json) changed.push(row);
      });
      var removed = Object.keys(old).filter(function (id) { return !(id in next); });
      plan.push([t.table, changed, removed, next]);
    });

    // Upserts parent-first, deletes child-first, so foreign keys always hold.
    var p = Promise.resolve();
    plan.forEach(function (step) {
      if (step[1].length) p = p.then(function () { return client.from(step[0]).upsert(step[1], { onConflict: 'id' }).then(check); });
    });
    plan.slice().reverse().forEach(function (step) {
      if (step[2].length) p = p.then(function () { return client.from(step[0]).delete().in('id', step[2]).then(check); });
    });
    return p.then(function () {
      plan.forEach(function (step) { snapshot[step[0]] = step[3]; });
    });
  }

  function flush() {
    if (inFlight || !queued) return;
    var db = queued; queued = null;
    status('Saving…');
    inFlight = writeDb(db).then(function () {
      status('Saved');
    }, function (err) {
      console.error('[StarkStore] save failed', err);
      status('Not saved: ' + err.message, true);
    }).then(function () {
      inFlight = null;
      if (queued) flush();
    });
  }

  // ------------------------------------------------------------ remote UI

  var CSS = '#stark-gate{position:fixed;inset:0;z-index:2147483000;background:#efefef;display:flex;align-items:center;justify-content:center;font-family:Montserrat,Inter,system-ui,sans-serif;color:#333}' +
    '#stark-gate form{background:#fff;border-radius:12px;padding:32px;width:min(360px,calc(100vw - 48px));box-shadow:0 8px 32px rgba(0,0,0,.08);display:flex;flex-direction:column;gap:14px}' +
    '#stark-gate img{width:150px}#stark-gate h1{margin:4px 0 0;font-size:20px;font-weight:600}#stark-gate p{margin:0;font-size:14px;line-height:21px;color:#555}' +
    '#stark-gate label{display:flex;flex-direction:column;gap:6px;font-size:13px;font-weight:600}' +
    '#stark-gate input{font:inherit;font-weight:400;font-size:15px;padding:11px 12px;border:1px solid #ccc;border-radius:8px}' +
    '#stark-gate button{font:inherit;font-weight:600;font-size:15px;padding:13px;border:0;border-radius:8px;background:#bd122e;color:#fff;cursor:pointer}' +
    '#stark-gate button[disabled]{opacity:.6;cursor:default}#stark-gate .err{color:#bd122e;font-weight:600}' +
    '#stark-status{position:fixed;left:16px;bottom:16px;z-index:2147482000;background:#fff;border-radius:999px;padding:8px 14px;font:13px Montserrat,Inter,system-ui,sans-serif;color:#333;box-shadow:0 2px 12px rgba(0,0,0,.12);display:flex;gap:10px;align-items:center}' +
    '#stark-status.bad{color:#bd122e}#stark-status a{color:#0257bd;cursor:pointer}';

  var gate = null, pill = null, pillText = null, who = '';

  function ensureCss() {
    if (document.getElementById('stark-store-css')) return;
    var st = document.createElement('style'); st.id = 'stark-store-css'; st.textContent = CSS;
    document.head.appendChild(st);
  }

  function showGate(html) {
    ensureCss();
    if (!gate) { gate = document.createElement('div'); gate.id = 'stark-gate'; document.body.appendChild(gate); }
    gate.innerHTML = html;
    return gate;
  }
  function hideGate() { if (gate) { gate.remove(); gate = null; } }

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function signInForm(message) {
    return new Promise(function (resolve) {
      var el = showGate('<form novalidate><img src="assets/logo.svg" alt="Stark Heating &amp; Gas">' +
        '<h1>Staff sign in</h1><p>Sign in to open the live customer and owner apps.</p>' +
        '<label>Email<input name="email" type="email" autocomplete="username" required></label>' +
        '<label>Password<input name="pw" type="password" autocomplete="current-password" required></label>' +
        '<p class="err" role="alert">' + (message ? esc(message) : '') + '</p>' +
        '<button type="submit">Sign In</button></form>');
      var form = el.querySelector('form'), err = el.querySelector('.err'), btn = el.querySelector('button');
      form.email.focus();
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        btn.disabled = true; err.textContent = '';
        client.auth.signInWithPassword({ email: form.email.value.trim(), password: form.pw.value }).then(function (res) {
          btn.disabled = false;
          if (res.error) { err.textContent = res.error.message; return; }
          resolve(res.data.session);
        });
      });
    });
  }

  function message(title, body, action) {
    showGate('<form><img src="assets/logo.svg" alt="Stark Heating &amp; Gas"><h1>' + esc(title) + '</h1><p>' + esc(body) + '</p>' +
      (action ? '<button type="button">' + esc(action.label) + '</button>' : '') + '</form>');
    if (action) gate.querySelector('button').addEventListener('click', action.run);
  }

  function status(text, bad) {
    if (!pill) {
      ensureCss();
      pill = document.createElement('div'); pill.id = 'stark-status';
      pillText = document.createElement('span');
      var out = document.createElement('a'); out.textContent = 'Sign out';
      out.addEventListener('click', function () { client.auth.signOut().then(function () { location.reload(); }); });
      pill.appendChild(pillText); pill.appendChild(out);
      document.body.appendChild(pill);
    }
    pill.className = bad ? 'bad' : '';
    pillText.textContent = (who ? who + ' · ' : '') + text;
  }

  // ------------------------------------------------------------ init

  function initRemote() {
    showGate('<form><img src="assets/logo.svg" alt="Stark Heating &amp; Gas"><p>Connecting…</p></form>');
    return loadScript('vendor/supabase.js').then(function () {
      client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey);
      return client.auth.getSession();
    }).then(function (res) {
      return (res.data && res.data.session) || signInForm('');
    }).then(function (session) {
      who = session.user.email || '';
      return client.from('staff').select('user_id').eq('user_id', session.user.id).maybeSingle().then(check);
    }).then(function (staff) {
      if (!staff) {
        message('No staff access', 'This account is signed in but is not set up as staff. Add it to the staff table in Supabase (see the README), then sign in again.',
          { label: 'Sign Out', run: function () { client.auth.signOut().then(function () { location.reload(); }); } });
        return new Promise(function () {});   // stay on this screen
      }
      showGate('<form><img src="assets/logo.svg" alt="Stark Heating &amp; Gas"><p>Loading records…</p></form>');
      return fetchAll();
    }).then(function (result) {
      hideGate();
      status(result.empty ? 'Database empty: uploading demo records' : 'Connected');
      return result;
    }).catch(function (err) {
      console.error('[StarkStore]', err);
      message('Could not connect', err.message + '. Check the Supabase settings and that the migration has been run.',
        { label: 'Try Again', run: function () { location.reload(); } });
      return new Promise(function () {});
    });
  }

  window.StarkStore = {
    remote: remote,
    loadCached: function () { return remote ? null : loadLocal(); },
    init: function () { return remote ? initRemote() : Promise.resolve(null); },
    save: function (db) {
      if (!remote) return saveLocal(db);
      if (!client) return;
      queued = db;
      clearTimeout(timer);
      timer = setTimeout(flush, 300);
    },
    reset: function () {
      if (!remote) { try { localStorage.removeItem(LOCAL_KEY); } catch (e) {} return Promise.resolve(null); }
      // Never wipe the live database from the page: reload what's stored instead.
      status('Reloading…');
      return fetchAll().then(function (r) { status('Reloaded'); return r.db || null; });
    }
  };
})();
