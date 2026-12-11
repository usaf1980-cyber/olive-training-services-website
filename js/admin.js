/* OLIVE Academy — admin panel (FR-21) and reports (FR-22).
   Prototype only: login, roles and 2FA are simulated in the browser. In production
   they are enforced server-side (hashed passwords, TOTP 2FA, role-based access). */
(function () {
  'use strict';
  const { esc, money, fmtDate, catName, plural, modal, $, $$, D } = App;
  const AUTH_KEY = 'ota_admin';
  const DEMO_PASSWORD = 'Olive@2027';
  const DEMO_2FA = '123456';
  const USERS = {
    admin: { name: 'Administrator', role: 'admin' },
    coordinator: { name: 'Training Coordinator', role: 'coordinator' },
    bd: { name: 'BD Team', role: 'bd' }
  };
  const TABS = [
    { id: 'dashboard', label: 'Dashboard & reports', roles: ['admin', 'coordinator', 'bd'] },
    { id: 'uploads', label: 'Upload documents', roles: ['admin', 'coordinator'] },
    { id: 'bookings', label: 'Bookings', roles: ['admin', 'coordinator', 'bd'] },
    { id: 'leads', label: 'Leads (CRM)', roles: ['admin', 'bd'] },
    { id: 'courses', label: 'Courses', roles: ['admin', 'coordinator'] },
    { id: 'sessions', label: 'Sessions / calendar', roles: ['admin', 'coordinator'] },
    { id: 'trainers', label: 'Trainers', roles: ['admin', 'coordinator'] },
    { id: 'certificates', label: 'Certificates', roles: ['admin', 'coordinator'] },
    { id: 'outbox', label: 'Notifications', roles: ['admin', 'coordinator', 'bd'] },
    { id: 'settings', label: 'Site settings', roles: ['admin'] }
  ];
  const LEAD_STATUSES = ['New', 'Contacted', 'Proposal sent', 'Won', 'Lost'];
  const PAY_STATUSES = ['Paid', 'Awaiting verification', 'Invoiced (pay later)', 'Cancelled'];
  const db = () => Store.db;

  let memAuth = null; // fallback when sessionStorage is blocked
  function user() { try { return JSON.parse(sessionStorage.getItem(AUTH_KEY)) || memAuth; } catch (e) { return memAuth; } }
  function setUser(u) { memAuth = u; try { if (u) sessionStorage.setItem(AUTH_KEY, JSON.stringify(u)); else sessionStorage.removeItem(AUTH_KEY); } catch (e) { /* storage blocked */ } }
  // In-page dialogs (browser alert/confirm are blocked in sandboxed frames).
  function say(msg) { modal(`<p>${esc(msg)}</p><button class="btn" data-close>OK</button>`); }
  function ask(msg, yes) {
    const m = modal(`<p>${esc(msg)}</p><div class="btn-row"><button class="btn danger" id="ask-yes">Yes</button><button class="btn ghost" data-close>Cancel</button></div>`);
    $('#ask-yes', m.el).onclick = () => { m.close(); yes(); };
  }

  // ---------- helpers ----------
  function table(cols, rows) {
    return `<div class="table-wrap"><table><thead><tr>${cols.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${rows.join('') || `<tr><td colspan="${cols.length}" class="muted">Nothing here yet.</td></tr>`}</tbody></table></div>`;
  }
  function bars(obj, fmt, limit) {
    const entries = Object.entries(obj).sort((a, b) => b[1] - a[1]).slice(0, limit || 50);
    if (!entries.length) return '<p class="muted small">No data yet.</p>';
    const max = Math.max(1, ...entries.map(e => e[1]));
    return entries.map(([k, v]) => `<div class="bar" title="${esc(k)}: ${esc(fmt ? fmt(v) : v)}"><span class="name">${esc(k)}</span><span class="track"><span class="fill" style="width:${(v / max * 100).toFixed(1)}%"></span></span><span>${esc(fmt ? fmt(v) : v)}</span></div>`).join('');
  }
  function countBy(list, fn) { const o = {}; list.forEach(x => { const k = fn(x); o[k] = (o[k] || 0) + 1; }); return o; }
  function downloadCSV(name, cols, rows) {
    const cell = v => { v = v == null ? '' : String(v); return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    const lines = [cols.map(c => c[0])].concat(rows.map(r => cols.map(c => c[1](r))));
    const csv = '\ufeff' + lines.map(r => r.map(cell).join(',')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
  }
  function wide(m) { m.el.querySelector('.box').style.width = 'min(780px, 100%)'; return m; }
  function lines(s) { return String(s || '').split('\n').map(x => x.trim()).filter(Boolean); }
  function slugify(s) { return s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
  function uniqueSlug(title, exceptId) {
    let base = slugify(title), s = base, n = 2;
    while (db().courses.some(c => c.slug === s && c.id !== exceptId)) s = base + '-' + n++;
    return s;
  }
  function verifyUrl(no) { return location.href.split('#')[0] + '#/verify?c=' + encodeURIComponent(no); }
  function withQR(cb) {
    if (window.qrcode) return cb(true);
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js';
    s.onload = () => cb(true); s.onerror = () => cb(false);
    document.head.appendChild(s);
  }

  // ---------- login with 2FA ----------
  function loginView(main) {
    App.pageHead && (document.title = 'Staff login | OLIVE Academy');
    main.innerHTML = App.pageHead('Staff login', 'OLIVE Academy admin panel') + `
    <section class="block"><div class="wrap" style="max-width:440px">
      <form id="lg" class="card" novalidate>
        <div id="step1">
          <div class="field"><label for="u" class="req">Username</label><input id="u" required autocomplete="username"></div>
          <div class="field"><label for="pw" class="req">Password</label><input id="pw" type="password" required autocomplete="current-password"></div>
        </div>
        <div id="step2" class="hidden">
          <div class="notice">Enter the 6-digit code from your authenticator app.</div>
          <div class="field"><label for="otp" class="req">Verification code</label><input id="otp" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="\\d{6}"></div>
        </div>
        <button class="btn" type="submit" style="width:100%">Continue</button>
        <p id="lg-err" class="error-msg" role="alert"></p>
        <p class="small muted" style="margin:0">Demo users: <b>admin</b>, <b>coordinator</b>, <b>bd</b> · password <b>${DEMO_PASSWORD}</b> · code <b>${DEMO_2FA}</b></p>
      </form>
    </div></section>`;
    let pending = null;
    $('#lg').addEventListener('submit', e => {
      e.preventDefault();
      const err = $('#lg-err'); err.textContent = '';
      if (!pending) {
        const u = $('#u').value.trim().toLowerCase();
        if (!USERS[u] || $('#pw').value !== DEMO_PASSWORD) { err.textContent = 'Incorrect username or password.'; return; }
        pending = Object.assign({ username: u }, USERS[u]);
        $('#step1').classList.add('hidden'); $('#step2').classList.remove('hidden'); $('#otp').focus();
      } else {
        if ($('#otp').value.trim() !== DEMO_2FA) { err.textContent = 'Invalid verification code.'; return; }
        setUser(pending);
        App.render();
      }
    });
  }

  // ---------- shell ----------
  function adminView(main, tab) {
    const u = user();
    if (!u) return loginView(main);
    document.title = 'Admin | OLIVE Academy';
    const allowed = TABS.filter(t => t.roles.indexOf(u.role) >= 0);
    if (!allowed.some(t => t.id === tab)) tab = allowed[0].id;
    main.innerHTML = `<div class="admin-shell">
      <nav class="admin-nav" aria-label="Admin sections">${allowed.map(t => `<a href="#/admin/${t.id}" class="${t.id === tab ? 'on' : ''}">${t.label}</a>`).join('')}
        <a href="#/">View website</a><a href="#/admin" id="logout">Sign out — ${esc(u.name)}</a></nav>
      <div class="admin-main" id="am"></div></div>`;
    $('#logout').addEventListener('click', e => { e.preventDefault(); setUser(null); App.render(); });
    const am = $('#am');
    const redraw = () => VIEWS[tab](am, redraw, u);
    redraw();
  }
  App.route('/admin', main => adminView(main, 'dashboard'));
  App.route('/admin/:tab', (main, p) => adminView(main, p.tab));

  // ---------- views ----------
  const VIEWS = {};

  VIEWS.dashboard = function (am) {
    const B = db().bookings.filter(b => b.paymentStatus !== 'Cancelled');
    const L = db().leads;
    const today = Store.today();
    const up = db().sessions.filter(s => s.start >= today && s.status !== 'cancelled');
    const seatsOffered = up.reduce((a, s) => a + s.seats, 0), seatsBooked = up.reduce((a, s) => a + s.booked, 0);
    const paid = B.filter(b => b.paymentStatus === 'Paid').reduce((a, b) => a + b.total, 0);
    const pipeline = B.filter(b => b.paymentStatus !== 'Paid').reduce((a, b) => a + b.total, 0);
    const corp = L.filter(l => l.type === 'in-house' || l.type === 'quotation' || l.type === 'corporate-booking');
    const won = L.filter(l => l.status === 'Won').length;
    const pop = {}; db().sessions.forEach(s => { const c = Store.course(s.courseId); if (c) pop[c.title] = (pop[c.title] || 0) + s.booked; });
    const revByCourse = {}; B.forEach(b => { revByCourse[b.courseTitle] = (revByCourse[b.courseTitle] || 0) + b.total; });
    am.innerHTML = `<div class="toolbar"><h1 style="margin:0;font-size:1.6rem">Dashboard &amp; reports</h1>
      <div class="btn-row"><button class="btn ghost sm" id="x-b">Bookings → Excel</button><button class="btn ghost sm" id="x-l">Leads → Excel</button><button class="btn ghost sm" id="x-f">Seat fill → Excel</button></div></div>
      <div class="kpis">
        <div class="card kpi"><b>${B.length}</b><span>online bookings (${B.reduce((a, b) => a + b.seats, 0)} seats)</span></div>
        <div class="card kpi"><b>${money(paid)}</b><span>revenue received · ${money(pipeline)} pending</span></div>
        <div class="card kpi"><b>${corp.length}</b><span>corporate leads · ${L.length} total leads</span></div>
        <div class="card kpi"><b>${seatsOffered ? Math.round(seatsBooked / seatsOffered * 100) : 0}%</b><span>seat fill rate, upcoming sessions</span></div>
      </div>
      <div class="kpis">
        <div class="card kpi"><b>${L.length ? Math.round(won / L.length * 100) : 0}%</b><span>lead-to-order conversion (${won} won)</span></div>
        <div class="card kpi"><b>${L.filter(l => l.type === 'gcc').length}</b><span>GCC track registrations</span></div>
        <div class="card kpi"><b>${(window.dataLayer || []).filter(e => e.event === 'verify_certificate').length}</b><span>certificate verifications (this browser session)</span></div>
        <div class="card kpi"><b>${up.length}</b><span>upcoming sessions</span></div>
      </div>
      <div class="grid-2">
        <div class="card"><h3>Leads by source</h3>${bars(countBy(L, l => l.source))}</div>
        <div class="card"><h3>Leads by type</h3>${bars(countBy(L, l => l.type))}</div>
        <div class="card"><h3>Course popularity (seats booked, all sessions)</h3>${bars(pop, null, 10)}</div>
        <div class="card"><h3>Online revenue by course</h3>${bars(revByCourse, money, 10)}</div>
      </div>
      <h2 style="margin-top:24px;font-size:1.3rem">Seat fill rate — next 15 sessions</h2>
      ${table(['Date', 'Course', 'City', 'Booked / seats', 'Fill'], up.slice().sort((a, b) => a.start < b.start ? -1 : 1).slice(0, 15).map(s => { const c = Store.course(s.courseId); const pct = Math.round(s.booked / s.seats * 100); return `<tr><td>${fmtDate(s.start)}</td><td>${esc(c ? c.title : s.courseId)}</td><td>${esc(s.city)}</td><td>${s.booked} / ${s.seats}</td><td><span class="tag ${pct >= 80 ? 'green' : pct < 40 ? 'red' : 'gold'}">${pct}%</span></td></tr>`; }))}`;
    $('#x-b').onclick = () => exportBookings();
    $('#x-l').onclick = () => exportLeads();
    $('#x-f').onclick = () => downloadCSV('seat-fill.csv', [['Session', s => s.id], ['Start', s => s.start], ['Course', s => (Store.course(s.courseId) || {}).title], ['City', s => s.city], ['Seats', s => s.seats], ['Booked', s => s.booked], ['Fill %', s => Math.round(s.booked / s.seats * 100)]], db().sessions);
  };
  function exportBookings() {
    downloadCSV('bookings.csv', [['Ref', b => b.ref], ['Created', b => b.createdAt], ['Invoice', b => b.invoiceNo], ['Course', b => b.courseTitle], ['Start', b => b.start], ['City', b => b.city], ['Type', b => b.type], ['Company', b => b.company ? b.company.name : ''], ['NTN', b => b.company ? b.company.ntn : ''], ['PO', b => b.company ? b.company.po : ''], ['Contact', b => b.contact.name], ['Email', b => b.contact.email], ['Phone', b => b.contact.phone], ['Seats', b => b.seats], ['Total PKR', b => b.total], ['Method', b => b.method], ['Payment status', b => b.paymentStatus], ['Source', b => b.source], ['Participants', b => b.participants.map(p => p.name).join('; ')]], db().bookings);
  }
  function exportLeads() {
    downloadCSV('leads.csv', [['Ref', l => l.ref], ['Created', l => l.createdAt], ['Type', l => l.type], ['Status', l => l.status], ['Source', l => l.source], ['Company', l => l.company], ['Contact', l => l.contact], ['Email', l => l.email], ['Phone', l => l.phone], ['Course', l => l.course], ['Account', l => l.account], ['Owner', l => l.owner]], db().leads);
  }

  VIEWS.bookings = function (am, redraw) {
    am.innerHTML = `<div class="toolbar"><h1 style="margin:0;font-size:1.6rem">Bookings</h1><button class="btn ghost sm" id="xb">Export to Excel</button></div>
      ${table(['Ref', 'Booked', 'Course / session', 'Booked by', 'Seats', 'Total', 'Payment', ''], db().bookings.map(b => `<tr>
        <td><b>${esc(b.ref)}</b><div class="small muted">${esc(b.invoiceNo)}</div></td><td class="small">${fmtDate(b.createdAt.slice(0, 10))}</td>
        <td>${esc(b.courseTitle)}<div class="small muted">${fmtDate(b.start)} · ${esc(b.city)}</div></td>
        <td>${esc(b.company ? b.company.name : b.contact.name)}<div class="small muted">${esc(b.type)}${b.company && b.company.po ? ' · PO ' + esc(b.company.po) : ''}</div></td>
        <td>${b.seats}</td><td>${money(b.total)}</td>
        <td><select data-pay="${esc(b.ref)}" aria-label="Payment status for ${esc(b.ref)}">${PAY_STATUSES.map(s => `<option${s === b.paymentStatus ? ' selected' : ''}>${s}</option>`).join('')}</select><div class="small muted">${esc(b.method)}${b.receipt ? ' · receipt: ' + esc(b.receipt) : ''}</div></td>
        <td><a class="btn ghost sm" href="#/invoice/${esc(b.ref)}">Invoice</a></td></tr>`))}`;
    $('#xb').onclick = exportBookings;
    $$('[data-pay]', am).forEach(sel => sel.addEventListener('change', () => {
      const b = Store.booking(sel.dataset.pay); const s = Store.session(b.sessionId);
      const was = b.paymentStatus, now = sel.value;
      if (now === 'Cancelled' && was !== 'Cancelled' && s) s.booked = Math.max(0, s.booked - b.seats);
      if (was === 'Cancelled' && now !== 'Cancelled' && s) s.booked += b.seats;
      b.paymentStatus = now;
      if (now === 'Paid' && was !== 'Paid') Store.notify('email', b.contact.email, 'Payment received — ' + b.ref, 'Your payment for ' + b.courseTitle + ' has been verified.');
      Store.save(); redraw();
    }));
  };

  VIEWS.leads = function (am, redraw) {
    const f = am._f || (am._f = { type: '', status: '' });
    const list = db().leads.filter(l => (!f.type || l.type === f.type) && (!f.status || l.status === f.status));
    const types = Array.from(new Set(db().leads.map(l => l.type)));
    am.innerHTML = `<div class="toolbar"><h1 style="margin:0;font-size:1.6rem">Leads (CRM)</h1>
      <div class="btn-row"><select id="lf-t" style="width:auto"><option value="">All types</option>${types.map(t => `<option${t === f.type ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>
      <select id="lf-s" style="width:auto"><option value="">All statuses</option>${LEAD_STATUSES.map(t => `<option${t === f.status ? ' selected' : ''}>${t}</option>`).join('')}</select>
      <button class="btn ghost sm" id="xl">Export to Excel</button></div></div>
      <div class="notice small">Every website enquiry, quotation, in-house request, corporate booking and GCC registration lands here. In production this list is the OLIVE TS CRM (pushed via API/webhook); existing customers are matched to their account and key POC.</div>
      ${table(['Ref', 'Created', 'Type', 'Company / contact', 'Course', 'Source', 'Owner', 'Status', ''], list.map(l => `<tr>
        <td><b>${esc(l.ref)}</b></td><td class="small">${fmtDate(l.createdAt.slice(0, 10))}</td><td><span class="tag">${esc(l.type)}</span></td>
        <td>${esc(l.company || '—')}<div class="small muted">${esc(l.contact)} ${esc(l.phone)}</div></td><td class="small">${esc(l.course)}</td>
        <td class="small">${esc(l.source)}</td><td class="small">${esc(l.owner)}</td>
        <td><select data-ls="${esc(l.ref)}" aria-label="Status for ${esc(l.ref)}">${LEAD_STATUSES.map(s => `<option${s === l.status ? ' selected' : ''}>${s}</option>`).join('')}</select></td>
        <td><button class="btn ghost sm" data-lv="${esc(l.ref)}">Details</button></td></tr>`))}`;
    $('#lf-t').onchange = e => { f.type = e.target.value; redraw(); };
    $('#lf-s').onchange = e => { f.status = e.target.value; redraw(); };
    $('#xl').onclick = exportLeads;
    $$('[data-ls]', am).forEach(sel => sel.addEventListener('change', () => {
      const l = db().leads.find(x => x.ref === sel.dataset.ls);
      l.history.push({ at: new Date().toISOString(), note: 'Status: ' + l.status + ' → ' + sel.value });
      l.status = sel.value; Store.save();
    }));
    $$('[data-lv]', am).forEach(btn => btn.addEventListener('click', () => {
      const l = db().leads.find(x => x.ref === btn.dataset.lv);
      wide(modal(`<h3>${esc(l.ref)} — ${esc(l.type)}</h3>
        <dl class="facts small">${Object.keys(l.data).filter(k => l.data[k] !== '' && l.data[k] != null).map(k => `<dt>${esc(k)}</dt><dd>${esc(Array.isArray(l.data[k]) ? l.data[k].join(', ') : l.data[k])}</dd>`).join('')}</dl>
        <h4 style="margin-top:16px">History</h4><ul class="small">${l.history.map(h => `<li>${esc(h.at.replace('T', ' ').slice(0, 16))} — ${esc(h.note)}</li>`).join('')}</ul>
        <button class="btn" data-close>Close</button>`));
    }));
  };

  VIEWS.courses = function (am, redraw) {
    const f = am._cf || (am._cf = { q: '' });
    const list = db().courses.filter(c => !f.q || (c.title + c.code).toLowerCase().indexOf(f.q.toLowerCase()) >= 0);
    am.innerHTML = `<div class="toolbar"><h1 style="margin:0;font-size:1.6rem">Courses (${db().courses.length})</h1>
      <div class="btn-row"><input id="cq" type="search" placeholder="Search…" value="${esc(f.q)}" style="width:200px"><button class="btn sm" id="c-add">+ Add course</button>
      <a class="btn ghost sm" href="#/admin/uploads">Upload Excel / CSV</a>
      <button class="btn ghost sm" id="c-x">Export</button></div></div>
      ${table(['Code', 'Title', 'Category', 'Days', 'Fee', 'Sessions', ''], list.map(c => `<tr><td>${esc(c.code)}</td><td><a href="#/course/${esc(c.slug)}">${esc(c.title)}</a></td><td class="small">${esc(catName(c.category))}</td><td>${c.days}</td><td>${money(c.fee)}</td><td>${Store.sessionsFor(c.id).length}</td>
        <td style="white-space:nowrap"><button class="btn ghost sm" data-ce="${c.id}">Edit</button> <button class="btn ghost sm" data-cd="${c.id}">Delete</button></td></tr>`))}`;
    $('#cq').addEventListener('input', e => { f.q = e.target.value; const pos = e.target.selectionStart; redraw(); const n = $('#cq'); n.focus(); n.setSelectionRange(pos, pos); });
    $('#c-add').onclick = () => courseForm(null, redraw);
    $$('[data-ce]', am).forEach(b => b.onclick = () => courseForm(Store.course(b.dataset.ce), redraw));
    $$('[data-cd]', am).forEach(b => b.onclick = () => {
      const c = Store.course(b.dataset.cd); const n = Store.sessionsFor(c.id).length;
      if (n) { say('This course has ' + n + ' session(s). Cancel or delete them first.'); return; }
      ask('Delete "' + c.title + '"?', () => { Store.remove('courses', 'id', c.id); redraw(); });
    });
    $('#c-x').onclick = () => downloadCSV('courses.csv', [['code', c => c.code], ['title', c => c.title], ['category', c => c.category], ['level', c => c.level], ['days', c => c.days], ['fee', c => c.fee], ['formats', c => c.formats.join(';')], ['cities', c => c.cities.join(';')], ['cert', c => c.cert]], db().courses);
  };
  function courseForm(c, redraw) {
    const v = c || { code: '', title: '', category: 'hse', level: 'Foundation', days: 1, fee: 0, formats: ['public', 'in-house'], cities: ['Lahore'], cert: 'OLIVE TS', trainerId: db().trainers[0].id, summary: '', objectives: [], outline: [], audience: '', prerequisites: '', validityYears: 0 };
    const m = wide(modal(`<h3>${c ? 'Edit course' : 'Add course'}</h3><form id="cf" novalidate>
      <div class="row-2">
        <div class="field"><label class="req" for="f-title">Title</label><input id="f-title" name="title" required value="${esc(v.title)}"></div>
        <div class="field"><label class="req" for="f-code">Code</label><input id="f-code" name="code" required value="${esc(v.code)}"></div>
        <div class="field"><label for="f-cat">Category</label><select id="f-cat" name="category">${D.categories.map(x => `<option value="${x.id}"${x.id === v.category ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div>
        <div class="field"><label for="f-level">Level</label><select id="f-level" name="level">${['Foundation', 'Intermediate', 'Advanced'].map(x => `<option${x === v.level ? ' selected' : ''}>${x}</option>`).join('')}</select></div>
        <div class="field"><label class="req" for="f-days">Duration (days)</label><input id="f-days" name="days" type="number" min="1" required value="${v.days}"></div>
        <div class="field"><label class="req" for="f-fee">Fee per participant (PKR)</label><input id="f-fee" name="fee" type="number" min="0" step="500" required value="${v.fee}"></div>
        <div class="field"><label for="f-cert">Certification body</label><input id="f-cert" name="cert" value="${esc(v.cert)}"></div>
        <div class="field"><label for="f-tr">Trainer</label><select id="f-tr" name="trainerId">${db().trainers.map(t => `<option value="${t.id}"${t.id === v.trainerId ? ' selected' : ''}>${esc(t.name)}</option>`).join('')}</select></div>
        <div class="field"><label for="f-cities">Cities (comma separated)</label><input id="f-cities" name="cities" value="${esc(v.cities.join(', '))}"></div>
        <div class="field"><label for="f-val">Certificate validity (years, 0 = none)</label><input id="f-val" name="validityYears" type="number" min="0" value="${v.validityYears || 0}"></div>
      </div>
      <p style="margin:0 0 6px;font-weight:600;font-size:.9rem">Formats</p>
      <div class="btn-row" style="margin-bottom:14px">${['public', 'in-house', 'online'].map(x => `<label class="check"><input type="checkbox" name="formats" value="${x}"${v.formats.indexOf(x) >= 0 ? ' checked' : ''}> ${App.fmtLabel(x)}</label>`).join('')}</div>
      <div class="field"><label for="f-sum">Summary (also used as meta description)</label><textarea id="f-sum" name="summary">${esc(v.summary)}</textarea></div>
      <div class="field"><label for="f-obj">Objectives (one per line)</label><textarea id="f-obj" name="objectives">${esc(v.objectives.join('\n'))}</textarea></div>
      <div class="field"><label for="f-out">Outline (one module per line)</label><textarea id="f-out" name="outline">${esc(v.outline.join('\n'))}</textarea></div>
      <div class="row-2"><div class="field"><label for="f-aud">Target audience</label><textarea id="f-aud" name="audience">${esc(v.audience)}</textarea></div>
      <div class="field"><label for="f-pre">Prerequisites</label><textarea id="f-pre" name="prerequisites">${esc(v.prerequisites)}</textarea></div></div>
      <div class="btn-row"><button class="btn" type="submit">Save course</button><button class="btn ghost" type="button" data-close>Cancel</button></div>
    </form>`));
    const form = $('#cf', m.el);
    form.addEventListener('submit', e => {
      e.preventDefault();
      if (!form.checkValidity()) { form.reportValidity(); return; }
      const g = n => form.elements[n].value.trim();
      if (db().courses.some(x => x.code === g('code') && (!c || x.id !== c.id))) { say('Another course already uses code ' + g('code')); return; }
      const id = c ? c.id : Store.nextId('C', 'courses');
      Store.upsert('courses', 'id', Object.assign({}, c || {}, {
        id: id, title: g('title'), code: g('code'), slug: c ? c.slug : uniqueSlug(g('title'), id), category: g('category'), level: g('level'),
        days: +g('days'), fee: +g('fee'), cert: g('cert'), trainerId: g('trainerId'), validityYears: +g('validityYears') || 0,
        cities: g('cities').split(',').map(x => x.trim()).filter(Boolean),
        formats: $$('input[name=formats]:checked', form).map(x => x.value),
        summary: g('summary'), objectives: lines(form.elements.objectives.value), outline: lines(form.elements.outline.value),
        audience: g('audience'), prerequisites: g('prerequisites')
      }));
      db().sessions.forEach(s => { if (s.courseId === id) s.days = +g('days'); }); Store.save();
      m.close(); redraw();
    });
  }

  VIEWS.sessions = function (am, redraw) {
    const f = am._sf || (am._sf = { month: Store.today().slice(0, 7) < '2027-01' ? '2027-01' : Store.today().slice(0, 7) });
    const months = Array.from(new Set(db().sessions.map(s => s.start.slice(0, 7)))).sort();
    const list = db().sessions.filter(s => !f.month || s.start.slice(0, 7) === f.month).sort((a, b) => a.start < b.start ? -1 : 1);
    am.innerHTML = `<div class="toolbar"><h1 style="margin:0;font-size:1.6rem">Sessions (${db().sessions.length})</h1>
      <div class="btn-row"><select id="sm" style="width:auto"><option value="">All months</option>${months.map(m => `<option${m === f.month ? ' selected' : ''}>${m}</option>`).join('')}</select>
      <button class="btn sm" id="s-add">+ Add session</button><a class="btn ghost sm" href="#/admin/uploads">Upload training calendar</a></div></div>
      ${table(['ID', 'Start', 'Course', 'City', 'Seats', 'Status', ''], list.map(s => { const c = Store.course(s.courseId); return `<tr><td>${esc(s.id)}</td><td>${fmtDate(s.start)}</td><td>${esc(c ? c.title : s.courseId)}</td><td>${esc(s.city)}</td><td>${s.booked} / ${s.seats}</td><td><span class="tag ${s.status === 'cancelled' ? 'red' : 'green'}">${esc(s.status)}</span></td><td><button class="btn ghost sm" data-se="${s.id}">Edit</button></td></tr>`; }))}`;
    $('#sm').onchange = e => { f.month = e.target.value; redraw(); };
    $('#s-add').onclick = () => sessionForm(null, redraw);
    $$('[data-se]', am).forEach(b => b.onclick = () => sessionForm(Store.session(b.dataset.se), redraw));
  };
  function sessionForm(s, redraw) {
    const v = s || { courseId: db().courses[0].id, start: '', city: 'Lahore', venue: '', seats: 20, booked: 0, status: 'scheduled' };
    const m = wide(modal(`<h3>${s ? 'Edit session ' + esc(s.id) : 'Add session'}</h3><form id="sf" novalidate>
      <div class="field"><label class="req" for="s-course">Course</label><select id="s-course" name="courseId" required>${db().courses.map(c => `<option value="${c.id}"${c.id === v.courseId ? ' selected' : ''}>${esc(c.code)} — ${esc(c.title)}</option>`).join('')}</select></div>
      <div class="row-3">
        <div class="field"><label class="req" for="s-start">Start date</label><input id="s-start" name="start" type="date" required value="${esc(v.start)}"></div>
        <div class="field"><label class="req" for="s-city">City</label><input id="s-city" name="city" required list="s-cities" value="${esc(v.city)}"><datalist id="s-cities">${Store.cities().map(c => `<option value="${esc(c)}">`).join('')}</datalist></div>
        <div class="field"><label class="req" for="s-seats">Seats offered</label><input id="s-seats" name="seats" type="number" min="${v.booked || 1}" required value="${v.seats}"><span class="hint">${v.booked} already booked</span></div>
      </div>
      <div class="field"><label for="s-venue">Venue</label><input id="s-venue" name="venue" value="${esc(v.venue)}" placeholder="OLIVE TS Training Centre, city"></div>
      <div class="field"><label for="s-status">Status</label><select id="s-status" name="status"><option value="scheduled"${v.status === 'scheduled' ? ' selected' : ''}>Scheduled</option><option value="cancelled"${v.status === 'cancelled' ? ' selected' : ''}>Cancelled</option></select></div>
      <div class="btn-row"><button class="btn" type="submit">Save session</button><button class="btn ghost" type="button" data-close>Cancel</button></div></form>`));
    const form = $('#sf', m.el);
    form.addEventListener('submit', e => {
      e.preventDefault();
      if (!form.checkValidity()) { form.reportValidity(); return; }
      const g = n => form.elements[n].value.trim();
      const c = Store.course(g('courseId'));
      Store.upsert('sessions', 'id', Object.assign({}, s || { booked: 0 }, {
        id: s ? s.id : Store.nextId('S', 'sessions'), courseId: c.id, start: g('start'), days: c.days, city: g('city'),
        venue: g('venue') || 'OLIVE TS Training Centre, ' + g('city'), seats: +g('seats'), trainerId: c.trainerId, status: g('status')
      }));
      m.close(); redraw();
    });
  }

  VIEWS.trainers = function (am, redraw) {
    am.innerHTML = `<div class="toolbar"><h1 style="margin:0;font-size:1.6rem">Trainers</h1><button class="btn sm" id="t-add">+ Add trainer</button></div>
      ${table(['Name', 'Title', 'Years', 'Disciplines', 'Courses', ''], db().trainers.map(t => `<tr><td>${esc(t.name)}</td><td class="small">${esc(t.title)}</td><td>${t.years}</td><td class="small">${t.cats.map(catName).map(esc).join(', ')}</td><td>${db().courses.filter(c => c.trainerId === t.id).length}</td><td><button class="btn ghost sm" data-te="${t.id}">Edit</button></td></tr>`))}`;
    const form = t => {
      const v = t || { name: '', title: '', years: 10, cats: [], quals: [] };
      const m = wide(modal(`<h3>${t ? 'Edit trainer' : 'Add trainer'}</h3><form id="tf" novalidate><div class="row-2">
        <div class="field"><label class="req" for="t-name">Name</label><input id="t-name" name="name" required value="${esc(v.name)}"></div>
        <div class="field"><label for="t-title">Title</label><input id="t-title" name="title" value="${esc(v.title)}"></div>
        <div class="field"><label class="req" for="t-years">Years of plant experience</label><input id="t-years" name="years" type="number" min="0" required value="${v.years}"></div></div>
        <div class="choice-grid" style="margin-bottom:14px">${D.categories.map(c => `<label class="check"><input type="checkbox" name="cats" value="${c.id}"${v.cats.indexOf(c.id) >= 0 ? ' checked' : ''}> ${esc(c.name)}</label>`).join('')}</div>
        <div class="field"><label for="t-q">Qualifications (one per line)</label><textarea id="t-q" name="quals">${esc(v.quals.join('\n'))}</textarea></div>
        <p class="small muted">Photo upload connects to media storage on the live site.</p>
        <div class="btn-row"><button class="btn" type="submit">Save</button><button class="btn ghost" type="button" data-close>Cancel</button></div></form>`));
      const f = $('#tf', m.el);
      f.addEventListener('submit', e => {
        e.preventDefault(); if (!f.checkValidity()) { f.reportValidity(); return; }
        Store.upsert('trainers', 'id', Object.assign({}, t || {}, { id: t ? t.id : 't' + Date.now(), name: f.elements.name.value.trim(), title: f.elements.title.value.trim(), years: +f.elements.years.value, cats: $$('input[name=cats]:checked', f).map(x => x.value), quals: lines(f.elements.quals.value) }));
        m.close(); redraw();
      });
    };
    $('#t-add').onclick = () => form(null);
    $$('[data-te]', am).forEach(b => b.onclick = () => form(Store.trainer(b.dataset.te)));
  };

  VIEWS.certificates = function (am, redraw) {
    const today = Store.today();
    const soon = new Date(); soon.setDate(soon.getDate() + 90);
    const soonIso = App.iso(soon);
    am.innerHTML = `<div class="toolbar"><h1 style="margin:0;font-size:1.6rem">Certificates (${db().certificates.length})</h1>
      <div class="btn-row"><button class="btn sm" id="ct-add">+ Issue certificate</button><button class="btn ghost sm" id="ct-rem">Send expiry reminders</button></div></div>
      ${table(['Number', 'Name', 'Course', 'Issued', 'Valid until', ''], db().certificates.map(c => {
        const st = c.expires && c.expires < today ? '<span class="tag red">Expired</span>' : (c.expires && c.expires <= soonIso ? '<span class="tag gold">Expiring</span>' : '<span class="tag green">Valid</span>');
        return `<tr><td><b>${esc(c.no)}</b></td><td>${esc(c.name)}</td><td class="small">${esc(c.course)}</td><td>${fmtDate(c.date)}</td><td>${c.expires ? fmtDate(c.expires) : '—'} ${st}</td><td><button class="btn ghost sm" data-cv="${esc(c.no)}">Certificate &amp; QR</button></td></tr>`;
      }))}`;
    $('#ct-rem').onclick = () => {
      const due = db().certificates.filter(c => c.expires && c.expires >= today && c.expires <= soonIso);
      due.forEach(c => Store.notify('whatsapp', c.name, 'Refresher reminder', 'Your certificate ' + c.no + ' for ' + c.course + ' expires on ' + c.expires + '. Book a refresher at OLIVE Academy.'));
      Store.save(); say(plural(due.length, 'reminder') + ' queued (certificates expiring within 90 days).');
    };
    $('#ct-add').onclick = () => {
      const m = wide(modal(`<h3>Issue certificate</h3><form id="cif" novalidate><div class="row-2">
        <div class="field"><label class="req" for="ci-name">Participant name</label><input id="ci-name" name="name" required></div>
        <div class="field"><label for="ci-cnic">CNIC last 4 digits</label><input id="ci-cnic" name="cnic" maxlength="4" pattern="\\d{4}" inputmode="numeric"></div>
        <div class="field"><label class="req" for="ci-course">Course</label><input id="ci-course" name="course" required list="ci-list"><datalist id="ci-list">${db().courses.map(c => `<option value="${esc(c.title)}">`).join('')}</datalist></div>
        <div class="field"><label for="ci-company">Company</label><input id="ci-company" name="company"></div>
        <div class="field"><label class="req" for="ci-date">Issue date</label><input id="ci-date" name="date" type="date" required value="${today}"></div>
        <div class="field"><label for="ci-exp">Valid until (blank = no expiry)</label><input id="ci-exp" name="expires" type="date"><span class="hint">Filled automatically from the course validity.</span></div></div>
        <div class="btn-row"><button class="btn" type="submit">Issue</button><button class="btn ghost" type="button" data-close>Cancel</button></div></form>`));
      const f = $('#cif', m.el);
      const autoExp = () => { const c = db().courses.find(x => x.title === f.elements.course.value); if (c && c.validityYears && f.elements.date.value) { const d = App.parseD(f.elements.date.value); d.setFullYear(d.getFullYear() + c.validityYears); f.elements.expires.value = App.iso(d); } };
      f.elements.course.addEventListener('change', autoExp); f.elements.date.addEventListener('change', autoExp);
      f.addEventListener('submit', e => {
        e.preventDefault(); if (!f.checkValidity()) { f.reportValidity(); return; }
        const cert = { no: Store.nextCertNo(), name: f.elements.name.value.trim(), cnicLast4: f.elements.cnic.value.trim(), course: f.elements.course.value.trim(), date: f.elements.date.value, expires: f.elements.expires.value, company: f.elements.company.value.trim() };
        db().certificates.unshift(cert); Store.save(); m.close(); redraw(); showCert(cert);
      });
    };
    $$('[data-cv]', am).forEach(b => b.onclick = () => showCert(Store.verify(b.dataset.cv)));
  };
  function showCert(c) {
    const url = verifyUrl(c.no);
    const m = wide(modal(`<div id="cert-print" style="border:6px double var(--olive-700);padding:28px;text-align:center;border-radius:8px">
        <div class="eyebrow" style="color:var(--olive-600)">OLIVE Academy · OLIVE TS Training Services</div>
        <h2 style="margin:6px 0">Certificate of Completion</h2><p class="muted" style="margin:0">This is to certify that</p>
        <h2 style="font-size:1.8rem;margin:8px 0">${esc(c.name)}</h2><p style="margin:0">has successfully completed</p><h3 style="margin:8px 0 14px">${esc(c.course)}</h3>
        <div style="display:flex;justify-content:space-between;align-items:end;gap:16px;text-align:left">
          <div class="small">Certificate no. <b>${esc(c.no)}</b><br>Issued ${fmtDate(c.date)}${c.expires ? '<br>Valid until ' + fmtDate(c.expires) : ''}</div>
          <div id="qr" style="width:110px;height:110px;display:grid;place-items:center" class="small muted">Loading QR…</div></div>
        <p class="small muted" style="margin:10px 0 0">Verify at ${esc(url)}</p></div>
      <div class="btn-row" style="margin-top:14px"><a class="btn" href="${esc('#/verify?c=' + encodeURIComponent(c.no))}" data-close>Test verification</a><button class="btn ghost" data-close>Close</button></div>`));
    withQR(ok => {
      const box = $('#qr', m.el); if (!box) return;
      if (!ok) { box.textContent = 'QR library offline — QR encodes the verify URL'; return; }
      const qr = window.qrcode(0, 'M'); qr.addData(url); qr.make();
      box.innerHTML = qr.createSvgTag({ cellSize: 3, margin: 0, scalable: true });
      const svg = box.querySelector('svg'); if (svg) { svg.setAttribute('width', '110'); svg.setAttribute('height', '110'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'QR code linking to verification page'); }
    });
  }

  VIEWS.uploads = (am, redraw, u) => window.AdminUploads(am, redraw, u, { table, downloadCSV, say, ask, wide, modal });

  VIEWS.outbox = function (am) {
    am.innerHTML = `<h1 style="font-size:1.6rem">Notifications</h1>
      <div class="notice small">Emails (from training@ via the sending service) and WhatsApp Business API messages: confirmations, BD/Manpower alerts, course reminders and certificate-expiry reminders. Shown here because this prototype has no live sending service.</div>
      ${table(['Time', 'Channel', 'To', 'Subject', 'Message'], db().outbox.slice(0, 200).map(o => `<tr><td class="small" style="white-space:nowrap">${esc(o.at.replace('T', ' ').slice(0, 16))}</td><td><span class="tag ${o.channel === 'whatsapp' ? 'green' : ''}">${esc(o.channel)}</span></td><td class="small">${esc(o.to)}</td><td>${esc(o.subject)}</td><td class="small">${esc(o.body)}</td></tr>`))}`;
  };

  VIEWS.settings = function (am, redraw) {
    const s = db().settings;
    const f = (k, label, type) => `<div class="field"><label for="st-${k}">${label}</label><input id="st-${k}" name="${k}" type="${type || 'text'}" value="${esc(s[k])}"></div>`;
    am.innerHTML = `<h1 style="font-size:1.6rem">Site settings</h1>
      <form id="stf" class="card" style="margin-bottom:20px">
        ${f('banner', 'Announcement banner (leave blank to hide)')}
        <div class="row-2">${f('whatsapp', 'WhatsApp number (international, digits only)')}${f('phone', 'Phone')}${f('email', 'Email', 'email')}${f('taxRate', 'Sales tax on services (%)', 'number')}</div>
        ${f('address', 'Address')}${f('bank', 'Bank transfer details')}
        <button class="btn" type="submit">Save settings</button> <span id="st-msg" class="small" role="status"></span>
      </form>
      <div class="card" style="margin-bottom:20px"><h3>Users &amp; roles</h3>
        ${table(['Role', 'Access'], [['Administrator', 'Everything, including settings and users'], ['Training coordinator', 'Courses, sessions, trainers, certificates, bookings'], ['BD team', 'Leads (CRM), bookings, reports']].map(r => `<tr><td>${r[0]}</td><td class="small">${r[1]}</td></tr>`))}
        <p class="small muted" style="margin:10px 0 0">All staff sign in with a strong password and two-factor authentication.</p></div>
      <div class="card"><h3>Demo data</h3><p class="small muted">Restore the 100 courses, 145 sessions and sample records; clears bookings, leads and notifications in this browser.</p><button class="btn danger sm" id="reset">Reset demo data</button></div>`;
    $('#stf').addEventListener('submit', e => {
      e.preventDefault();
      const fm = e.target;
      ['banner', 'whatsapp', 'phone', 'email', 'address', 'bank'].forEach(k => { s[k] = fm.elements[k].value.trim(); });
      s.whatsapp = s.whatsapp.replace(/\D/g, '');
      s.taxRate = +fm.elements.taxRate.value || 0;
      Store.save(); App.chrome(); $('#st-msg').textContent = 'Saved.';
    });
    $('#reset').onclick = () => ask('Reset all demo data in this browser?', () => { Store.reset(); App.chrome(); redraw(); });
  };
})();
