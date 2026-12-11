/* OLIVE Academy — public site: router, shared components and pages. */
var App = (function () {
  'use strict';
  const D = window.OTA_DATA;
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  // ---------- helpers ----------
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])); }
  function money(n) { return 'PKR ' + Number(n || 0).toLocaleString('en-US'); }
  function parseD(iso) { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); }
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function fmtDate(s) { if (!s) return ''; const d = parseD(s); return d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear(); }
  function endDate(s) { const d = parseD(s.start); d.setDate(d.getDate() + Math.max(0, s.days - 1)); return iso(d); }
  function dateRange(s) { return s.days > 1 ? fmtDate(s.start) + ' – ' + fmtDate(endDate(s)) : fmtDate(s.start); }
  function catName(id) { const c = D.categories.find(x => x.id === id); return c ? c.name : id; }
  function fmtLabel(f) { return { public: 'Public', 'in-house': 'In-house', online: 'Online' }[f] || f; }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
  function initials(n) { return n.replace(/^(Engr\.|Brig\. \(R\))\s*/, '').split(' ').map(w => w[0]).slice(0, 2).join(''); }
  function waLink(text) { return 'https://wa.me/' + Store.db.settings.whatsapp + '?text=' + encodeURIComponent(text || 'Hi OLIVE Academy, I would like to know more about your training courses.'); }
  function settings() { return Store.db.settings; }

  function setMeta(title, desc) {
    document.title = title ? title + ' | OLIVE Academy' : 'OLIVE Academy — Trained by people who run plants';
    if (desc) $('meta[name=description]').setAttribute('content', desc);
  }
  function setLd(obj) {
    let el = document.getElementById('ld-page');
    if (!el) { el = document.createElement('script'); el.type = 'application/ld+json'; el.id = 'ld-page'; document.head.appendChild(el); }
    el.textContent = obj ? JSON.stringify(obj) : '';
  }
  function pageHead(title, sub, crumbs) {
    const cr = crumbs ? '<div class="crumbs">' + [['Home', '#/']].concat(crumbs).map(c => c[1] ? `<a href="${c[1]}">${esc(c[0])}</a>` : esc(c[0])).join(' › ') + '</div>' : '';
    return `<div class="page-head"><div class="wrap">${cr}<h1>${esc(title)}</h1>${sub ? '<p>' + sub + '</p>' : ''}</div></div>`;
  }

  // Consent, privacy and spam protection shared by every public form.
  function formBits(consentText) {
    return `<input class="hp" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
      <label class="check" style="margin-bottom:12px"><input type="checkbox" name="consent" value="yes" required>
        <span>${consentText || 'I agree that OLIVE TS may store and use these details to respond to my request and for training records, as set out in the'} <a href="#/policies/privacy">privacy policy</a>.</span></label>
      <div class="captcha" aria-label="Spam protection"><span aria-hidden="true">🛡️</span><span>Protected by reCAPTCHA v3 on the live site.</span></div>`;
  }
  function bindForm(form, onSubmit) {
    form.addEventListener('submit', e => {
      e.preventDefault();
      if (form.website && form.website.value) return; // honeypot: silently drop bots
      if (!form.checkValidity()) { form.reportValidity(); return; }
      const fd = new FormData(form);
      const data = {};
      fd.forEach((v, k) => { if (k in data) { data[k] = [].concat(data[k], v); } else data[k] = v; });
      onSubmit(data, form, fd);
    });
  }
  function modal(html) {
    const m = document.createElement('div');
    m.className = 'modal'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
    m.innerHTML = '<div class="box">' + html + '</div>';
    document.body.appendChild(m);
    const onKey = e => { if (e.key === 'Escape') close(); };
    function close() { m.remove(); document.removeEventListener('keydown', onKey); }
    m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-close]')) close(); });
    document.addEventListener('keydown', onKey);
    const f = m.querySelector('input, button, a'); if (f) f.focus();
    return { el: m, close: close };
  }
  function successBox(title, html) {
    return `<div class="notice ok" role="status" tabindex="-1" id="success"><h3 style="margin-top:0">✓ ${esc(title)}</h3>${html}</div>`;
  }

  // ---------- shared components ----------
  function seatsBadge(s) {
    const l = Store.seatsLeft(s);
    if (!l) return '<span class="seats low">Fully booked</span>';
    return `<span class="seats ${l <= 3 ? 'low' : 'ok'}">${plural(l, 'seat')} left</span>`;
  }
  function dateBadge(s) { const d = parseD(s); return `<span class="date-badge" aria-hidden="true"><b>${d.getDate()}</b><span>${MONTHS[d.getMonth()]}</span></span>`; }
  function bookBtn(s, c, cls) {
    return Store.seatsLeft(s)
      ? `<a class="btn ${cls || 'sm'}" href="#/book/${s.id}">Reserve a seat</a>`
      : `<a class="btn ghost ${cls || 'sm'}" href="#/quote?course=${c.slug}&waitlist=1">Join waitlist</a>`;
  }
  function courseCard(c) {
    const next = Store.sessionsFor(c.id, true)[0];
    return `<article class="card course-card">
      <div class="meta"><span class="tag">${esc(catName(c.category))}</span><span class="tag gold">${esc(c.level)}</span></div>
      <h3><a href="#/course/${c.slug}">${esc(c.title)}</a></h3>
      <p class="small muted" style="margin:0">${plural(c.days, 'day')} · ${c.formats.map(fmtLabel).join(' / ')} · ${esc(c.cert)}</p>
      <p class="small" style="margin:0">${next ? 'Next: <b>' + fmtDate(next.start) + '</b>, ' + esc(next.city) : 'In-house on request'}</p>
      <div class="foot"><span class="price">${money(c.fee)}</span><a class="btn sm" href="#/course/${c.slug}" aria-label="View ${esc(c.title)}">View course</a></div>
    </article>`;
  }
  function sessionCard(s) {
    const c = Store.course(s.courseId);
    return `<article class="card session">${dateBadge(s.start)}<div style="flex:1;min-width:0">
      <h3 style="font-size:1rem;margin-bottom:4px"><a href="#/course/${c.slug}">${esc(c.title)}</a></h3>
      <div class="small muted">${esc(s.city)} · ${plural(s.days, 'day')} · ${money(c.fee)}</div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;gap:8px">${seatsBadge(s)}${bookBtn(s, c)}</div>
    </div></article>`;
  }
  function sessionsTable(list, showCourse) {
    if (!list.length) return '<p class="muted">No scheduled public sessions match. <a href="#/in-house">Request this as in-house training</a> or <a href="#/quote">ask for a quotation</a>.</p>';
    return `<div class="table-wrap"><table>
      <thead><tr><th>Dates</th>${showCourse ? '<th>Course</th>' : ''}<th>City / venue</th><th>Seats</th><th>Fee</th><th class="no-print"><span class="sr">Action</span></th></tr></thead>
      <tbody>${list.map(s => {
        const c = Store.course(s.courseId);
        return `<tr><td style="white-space:nowrap">${dateRange(s)}</td>
          ${showCourse ? `<td><a href="#/course/${c.slug}">${esc(c.title)}</a><div class="small muted">${esc(catName(c.category))}</div></td>` : ''}
          <td>${esc(s.city)}<div class="small muted">${esc(s.venue)}</div></td>
          <td>${seatsBadge(s)}</td><td style="white-space:nowrap">${money(c.fee)}</td>
          <td class="no-print">${bookBtn(s, c)}</td></tr>`;
      }).join('')}</tbody></table></div>`;
  }
  function trainerCard(t, full) {
    const taught = Store.courses().filter(c => c.trainerId === t.id);
    return `<article class="card"><div style="display:flex;gap:14px;align-items:center;margin-bottom:12px">
        ${t.photo ? `<img class="avatar" src="${esc(t.photo)}" alt="Photo of ${esc(t.name)}" style="object-fit:cover">` : `<div class="avatar" role="img" aria-label="Photo of ${esc(t.name)} (placeholder)">${esc(initials(t.name))}</div>`}
        <div><h3 style="margin:0">${esc(t.name)}</h3><div class="small muted">${esc(t.title)}</div>
        <span class="tag gold">${t.years} years plant experience</span></div></div>
      ${full ? `<ul class="ticks small">${t.quals.map(q => '<li>' + esc(q) + '</li>').join('')}</ul>
        <p class="small"><b>Courses taught:</b> ${taught.slice(0, 6).map(c => `<a href="#/course/${c.slug}">${esc(c.title)}</a>`).join(', ')}${taught.length > 6 ? ' and ' + (taught.length - 6) + ' more' : ''}</p>` : `<p class="small muted" style="margin:0">${esc(t.quals.join(' · '))}</p>`}
    </article>`;
  }
  function clientLogos() {
    const list = Store.db.clients;
    const missing = list.some(c => !c.logo);
    return `<div class="logos">${list.map(c => c.logo
      ? `<div class="logo"><img src="${esc(c.logo)}" alt="${esc(c.name)} logo" style="max-width:80%;max-height:52px;object-fit:contain"></div>`
      : `<div class="logo" role="img" aria-label="${esc(c.name)} logo">${esc(c.name)}</div>`).join('')}</div>
      <p class="small muted center" style="margin-top:10px">Client logos shown with each client's permission.${missing ? ' Text placeholders until logo files are uploaded.' : ''}</p>`;
  }
  function accreditations() {
    return `<div class="badges">
      <div class="card badge"><div class="seal">BUREAU<br>VERITAS<br>ISO 9001</div><div><b>Bureau Veritas certified IMS</b><div class="small muted">Integrated Management System covering training design, delivery and records.</div></div></div>
      <div class="card badge"><div class="seal">NAVTTC</div><div><b>NAVTTC accredited</b><div class="small muted">National Vocational &amp; Technical Training Commission.</div></div></div>
      <div class="card badge"><div class="seal">TEVTA</div><div><b>TEVTA accredited</b><div class="small muted">Technical Education &amp; Vocational Training Authority.</div></div></div>
    </div>`;
  }
  function ctaBand() {
    return `<section class="block dark"><div class="wrap" style="display:flex;justify-content:space-between;gap:20px;align-items:center;flex-wrap:wrap">
      <div><h2 style="margin-bottom:6px">Training for your whole team?</h2><p style="margin:0">We deliver any course at your plant, on your dates, tailored to your equipment and procedures.</p></div>
      <div class="btn-row"><a class="btn gold" href="#/in-house">Request in-house training</a><a class="btn light" href="#/quote">Get a quotation</a>
      <a class="btn wa" href="${waLink()}" target="_blank" rel="noopener" data-wa>Talk on WhatsApp</a></div></div></section>`;
  }

  // ---------- router ----------
  const routes = [];
  function route(pattern, fn) {
    const keys = [];
    const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '/?$');
    routes.push({ re: re, keys: keys, fn: fn });
  }
  function parseHash() {
    const h = location.hash.slice(1) || '/';
    const qi = h.indexOf('?');
    return { path: (qi >= 0 ? h.slice(0, qi) : h) || '/', query: new URLSearchParams(qi >= 0 ? h.slice(qi + 1) : '') };
  }
  let firstRender = true;
  function render() {
    const r = parseHash();
    const main = $('#main');
    setLd(null);
    let matched = false;
    for (const rt of routes) {
      const m = r.path.match(rt.re);
      if (m) {
        const params = {};
        rt.keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); });
        rt.fn(main, params, r.query);
        matched = true; break;
      }
    }
    if (!matched) notFound(main);
    $('#nav').classList.remove('open'); $('#menu-btn').setAttribute('aria-expanded', 'false');
    $$('nav.main a').forEach(a => a.classList.toggle('active', r.path !== '/' && r.path.indexOf(a.getAttribute('href').slice(1)) === 0));
    $$('[data-wa]').forEach(a => a.addEventListener('click', () => Store.track('whatsapp_click', { page: r.path })));
    if (!firstRender) { window.scrollTo(0, 0); main.focus({ preventScroll: true }); }
    firstRender = false;
    Store.track('page_view', { page_path: r.path });
  }
  function notFound(main) {
    setMeta('Page not found');
    main.innerHTML = pageHead('Page not found', 'The page you are looking for has moved or does not exist.') +
      `<section class="block"><div class="wrap btn-row"><a class="btn" href="#/">Home</a><a class="btn ghost" href="#/courses">Browse courses</a></div></section>`;
  }

  // ---------- HOME (FR-01) ----------
  route('/', main => {
    setMeta(null, 'OLIVE Academy: industrial HSE, operations and maintenance training backed by FFC. Reserve a seat, request in-house training or talk on WhatsApp.');
    const up = Store.upcoming(8);
    const counts = {}; Store.courses().forEach(c => { counts[c.category] = (counts[c.category] || 0) + 1; });
    main.innerHTML = `
    <section class="hero"><div class="wrap">
      <div class="grid">
        <div>
          <div class="backing"><span aria-hidden="true">🏭</span> Backed by FFC — 40+ years of ammonia plant operations &amp; maintenance</div>
          <span class="eyebrow">OLIVE TS Training Services</span>
          <h1>Trained by people who run plants</h1>
          <p class="lead">Practical HSE, process operations and maintenance training for Pakistan's process industry and GCC-bound professionals — delivered by trainers with decades of plant experience.</p>
          <div class="btn-row" style="margin-top:22px">
            <a class="btn gold" href="#/calendar">Reserve a seat</a>
            <a class="btn light" href="#/in-house">Request in-house training</a>
            <a class="btn wa" href="${waLink()}" target="_blank" rel="noopener" data-wa>Talk on WhatsApp</a>
          </div>
        </div>
        <form class="hero-card" id="hero-search" role="search">
          <h3>Find a course</h3>
          <div class="field"><label for="hs-q">Course or topic</label><input id="hs-q" name="q" placeholder="e.g. confined space, HAZOP, compressor"></div>
          <div class="field"><label for="hs-cat">Category</label><select id="hs-cat" name="cat"><option value="">All categories</option>${D.categories.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></div>
          <button class="btn gold" type="submit" style="width:100%">Search 100 courses</button>
        </form>
      </div>
      <div class="stats">
        <div class="stat"><b>100</b><span>courses across 10 disciplines</span></div>
        <div class="stat"><b>145</b><span>public sessions in 2027</span></div>
        <div class="stat"><b>40+</b><span>years of plant operations behind our trainers</span></div>
        <div class="stat"><b>${D.cities.length}</b><span>training cities + at your site</span></div>
      </div>
    </div></section>

    <section class="block"><div class="wrap">
      <div class="section-head"><div><h2>Upcoming courses</h2><p class="muted">Seats update live. Book online in under five minutes.</p></div><a class="btn ghost" href="#/calendar">Full calendar</a></div>
      <div class="strip">${up.map(sessionCard).join('')}</div>
    </div></section>

    <section class="block alt"><div class="wrap">
      <div class="section-head"><div><h2>Training disciplines</h2><p class="muted">Public, in-house and online formats.</p></div><a class="btn ghost" href="#/courses">All courses</a></div>
      <div class="grid-4">${D.categories.map(c => `<a class="card cat-tile" href="#/courses?cat=${c.id}"><span class="icon-dot">${esc(c.id.toUpperCase().slice(0, 3))}</span><b>${esc(c.name)}</b><span class="small muted">${counts[c.id] || 0} courses</span></a>`).join('')}
        <a class="card cat-tile" href="#/gcc" style="border-color:var(--gold)"><span class="icon-dot" style="background:var(--gold-soft)">GCC</span><b>GCC Pre-Deployment track</b><span class="small muted">Train, certify and get placed</span></a>
        <a class="card cat-tile" href="#/in-house"><span class="icon-dot">+</span><b>Custom programme</b><span class="small muted">Built around your plant</span></a></div>
    </div></section>

    <section class="block"><div class="wrap grid-3">
      <div><span class="eyebrow" style="color:var(--olive-600)">Why OLIVE Academy</span><h2>Plant experience, not just slides</h2><p class="muted">Our trainers have started up reformers, overhauled compressors and led emergency response on live ammonia plants. They teach what actually happens on site.</p></div>
      <div class="card"><h3>For HSE, HR &amp; L&amp;D heads</h3><ul class="ticks small"><li>In-house delivery at your plant, on your shift pattern</li><li>Formal quotation within one working day</li><li>One invoice or PO for all nominees, NTN/STRN invoices</li><li>Training records aligned with ISO 9001 IMS</li></ul><a href="#/quote">Request a quotation →</a></div>
      <div class="card"><h3>For technicians &amp; engineers</h3><ul class="ticks small"><li>Clear dates, fees and seats on every course</li><li>Pay by JazzCash, Easypaisa, card or bank transfer</li><li>Certificates with a QR code employers can verify</li><li>GCC pre-deployment track with job placement</li></ul><a href="#/calendar">See dates →</a></div>
    </div></section>

    <section class="block alt"><div class="wrap">
      <div class="section-head"><h2>Trusted by Pakistan's process industry</h2></div>
      ${clientLogos()}
      <div style="margin-top:28px">${accreditations()}</div>
    </div></section>

    <section class="block"><div class="wrap grid-2" style="align-items:center">
      <div class="card" style="background:var(--gold-soft);border-color:#ecd79d">
        <span class="eyebrow" style="color:#6d5000">GCC Pre-Deployment</span>
        <h2>Heading to the Gulf?</h2>
        <p>Complete the safety courses GCC employers ask for, get certified, and register with OLIVE TS Manpower Services for placement.</p>
        <a class="btn" href="#/gcc">Explore the GCC track</a>
      </div>
      <div class="card">
        <h2>Verify a certificate</h2>
        <p class="muted">Employers: check any OLIVE Academy certificate instantly by number or QR code.</p>
        <form id="home-verify" class="row-2" style="align-items:end"><div class="field" style="margin:0"><label for="hv">Certificate number</label><input id="hv" name="c" placeholder="OTS-2026-004512" required></div><button class="btn" type="submit">Verify</button></form>
      </div>
    </div></section>

    <section class="block alt"><div class="wrap">
      <div class="section-head"><h2>Meet some of our trainers</h2><a class="btn ghost" href="#/trainers">All trainers</a></div>
      <div class="grid-3">${Store.db.trainers.slice(0, 3).map(t => trainerCard(t)).join('')}</div>
    </div></section>

    <section class="block"><div class="wrap">
      <div class="section-head"><h2>News &amp; articles</h2><a class="btn ghost" href="#/blog">All articles</a></div>
      <div class="grid-3">${Store.db.posts.map(postCard).join('')}</div>
    </div></section>
    ${ctaBand()}`;
    $('#hero-search').addEventListener('submit', e => {
      e.preventDefault();
      const q = new URLSearchParams(); const f = e.target;
      if (f.q.value) q.set('q', f.q.value); if (f.cat.value) q.set('cat', f.cat.value);
      location.hash = '#/courses?' + q;
    });
    $('#home-verify').addEventListener('submit', e => { e.preventDefault(); location.hash = '#/verify?c=' + encodeURIComponent(e.target.c.value.trim()); });
  });

  // ---------- CATALOGUE (FR-02) ----------
  route('/courses', (main, p, q) => {
    setMeta('Course catalogue', 'Search all 100 OLIVE Academy courses by category, format, city, duration and level.');
    const f = { q: q.get('q') || '', cat: q.get('cat') || '', format: q.get('format') || '', city: q.get('city') || '', dur: q.get('dur') || '', level: q.get('level') || '', sort: q.get('sort') || '' };
    const opt = (v, label, cur) => `<option value="${v}"${v === cur ? ' selected' : ''}>${esc(label)}</option>`;
    main.innerHTML = pageHead('Course catalogue', '100 courses in HSE, process safety, operations, maintenance, E&amp;I, lifting, emergency response, management systems and leadership.', [['Courses']]) + `
    <section class="block"><div class="wrap">
      <form class="filters" id="filters" role="search" aria-label="Filter courses">
        <div class="search"><label class="sr" for="f-q">Search</label><input id="f-q" name="q" type="search" placeholder="Search courses…" value="${esc(f.q)}"></div>
        <div><label class="sr" for="f-cat">Category</label><select id="f-cat" name="cat">${opt('', 'All categories', f.cat)}${D.categories.map(c => opt(c.id, c.name, f.cat)).join('')}</select></div>
        <div><label class="sr" for="f-format">Format</label><select id="f-format" name="format">${opt('', 'Any format', f.format)}${opt('public', 'Public', f.format)}${opt('in-house', 'In-house', f.format)}${opt('online', 'Online', f.format)}</select></div>
        <div><label class="sr" for="f-city">City</label><select id="f-city" name="city">${opt('', 'Any city', f.city)}${D.cities.map(c => opt(c, c, f.city)).join('')}</select></div>
        <div><label class="sr" for="f-dur">Duration</label><select id="f-dur" name="dur">${opt('', 'Any duration', f.dur)}${opt('1', '1 day', f.dur)}${opt('2-3', '2–3 days', f.dur)}${opt('4-5', '4–5 days', f.dur)}</select></div>
        <div><label class="sr" for="f-level">Level</label><select id="f-level" name="level">${opt('', 'Any level', f.level)}${['Foundation', 'Intermediate', 'Advanced'].map(l => opt(l, l, f.level)).join('')}</select></div>
      </form>
      <div class="toolbar"><p id="count" class="muted" role="status" style="margin:0"></p>
        <div style="display:flex;gap:8px;align-items:center"><label for="f-sort" class="small">Sort</label><select id="f-sort" style="width:auto">${opt('', 'By discipline', f.sort)}${opt('az', 'Title A–Z', f.sort)}${opt('fee', 'Fee: low to high', f.sort)}${opt('next', 'Next date', f.sort)}</select>
        <a class="btn ghost sm" href="#/catalogue-print">PDF</a></div></div>
      <div class="grid-3" id="results"></div>
    </div></section>${ctaBand()}`;
    const form = $('#filters');
    function apply() {
      const v = { q: form.q.value.trim().toLowerCase(), cat: form.cat.value, format: form.format.value, city: form.city.value, dur: form.dur.value, level: form.level.value, sort: $('#f-sort').value };
      let list = Store.courses().filter(c => {
        if (v.q && (c.title + ' ' + catName(c.category) + ' ' + c.code + ' ' + c.summary).toLowerCase().indexOf(v.q) < 0) return false;
        if (v.cat && c.category !== v.cat) return false;
        if (v.format && c.formats.indexOf(v.format) < 0) return false;
        if (v.city && c.cities.indexOf(v.city) < 0) return false;
        if (v.level && c.level !== v.level) return false;
        if (v.dur === '1' && c.days !== 1) return false;
        if (v.dur === '2-3' && (c.days < 2 || c.days > 3)) return false;
        if (v.dur === '4-5' && (c.days < 4 || c.days > 5)) return false;
        return true;
      });
      const nextOf = c => { const s = Store.sessionsFor(c.id, true)[0]; return s ? s.start : '9999'; };
      if (v.sort === 'az') list.sort((a, b) => a.title.localeCompare(b.title));
      if (v.sort === 'fee') list.sort((a, b) => a.fee - b.fee);
      if (v.sort === 'next') list.sort((a, b) => nextOf(a) < nextOf(b) ? -1 : 1);
      $('#count').textContent = list.length + ' of ' + Store.courses().length + ' courses';
      $('#results').innerHTML = list.length ? list.map(courseCard).join('') : '<p>No courses match these filters. <a href="#/in-house">Tell us what you need</a> and we will build it.</p>';
      const qs = new URLSearchParams(); Object.keys(v).forEach(k => { if (v[k]) qs.set(k, k === 'q' ? form.q.value.trim() : v[k]); });
      history.replaceState(null, '', '#/courses' + (qs.toString() ? '?' + qs : ''));
    }
    form.addEventListener('input', apply); form.addEventListener('submit', e => { e.preventDefault(); apply(); });
    $('#f-sort').addEventListener('change', apply);
    apply();
  });

  route('/catalogue-print', main => {
    setMeta('Course catalogue (PDF)');
    main.innerHTML = `<section class="block"><div class="wrap"><div class="doc">
      <div class="doc-head"><div><h1 style="font-size:1.6rem">OLIVE Academy — Course catalogue 2027</h1><div class="muted">Trained by people who run plants · ${Store.courses().length} courses</div></div>
      <button class="btn no-print" onclick="window.print()">Print / Save as PDF</button></div>
      ${D.categories.map(cat => `<h2 style="font-size:1.15rem;margin-top:18px">${esc(cat.name)}</h2><table><thead><tr><th>Code</th><th>Course</th><th>Days</th><th>Level</th><th>Fee / person</th><th>Certification</th></tr></thead><tbody>
        ${Store.courses().filter(c => c.category === cat.id).map(c => `<tr><td>${esc(c.code)}</td><td>${esc(c.title)}</td><td>${c.days}</td><td>${esc(c.level)}</td><td>${money(c.fee)}</td><td>${esc(c.cert)}</td></tr>`).join('')}</tbody></table>`).join('')}
      <p class="small muted" style="margin-top:20px">Fees exclude sales tax on services. All courses available in-house. ${esc(settings().phone)} · ${esc(settings().email)}</p>
    </div></div></section>`;
    Store.track('file_download', { file: 'catalogue' });
  });

  // ---------- COURSE DETAIL (FR-03) ----------
  route('/course/:slug', (main, p) => {
    const c = Store.course(p.slug);
    if (!c) return notFound(main);
    const t = Store.trainer(c.trainerId);
    const sess = Store.sessionsFor(c.id, true);
    const next = sess.find(s => Store.seatsLeft(s) > 0);
    setMeta(c.title + ' training course', c.title + ' (' + plural(c.days, 'day') + ', ' + c.level + '). ' + catName(c.category) + ' training by OLIVE Academy. Fee ' + money(c.fee) + '. Public, in-house and online options.');
    setLd({
      '@context': 'https://schema.org', '@type': 'Course', name: c.title, description: c.summary, courseCode: c.code,
      provider: { '@type': 'Organization', name: 'OLIVE TS Training Services', sameAs: 'https://academy.olivets.com.pk' },
      offers: { '@type': 'Offer', price: c.fee, priceCurrency: 'PKR', category: 'Paid' },
      hasCourseInstance: sess.slice(0, 5).map(s => ({ '@type': 'CourseInstance', courseMode: 'Onsite', startDate: s.start, endDate: endDate(s), location: { '@type': 'Place', name: s.venue, address: s.city + ', Pakistan' } }))
    });
    main.innerHTML = pageHead(c.title, `${esc(catName(c.category))} · ${esc(c.code)} · ${plural(c.days, 'day')} · ${esc(c.level)}`, [['Courses', '#/courses'], [catName(c.category), '#/courses?cat=' + c.category], [c.title]]) + `
    <section class="block"><div class="wrap layout-side">
      <div>
        <p style="font-size:1.08rem">${esc(c.summary)}</p>
        <h2>Objectives</h2><ul class="ticks">${c.objectives.map(o => '<li>' + esc(o) + '</li>').join('')}</ul>
        <h2>Course outline</h2><ol>${c.outline.map(o => '<li style="margin-bottom:6px">' + esc(o) + '</li>').join('')}</ol>
        <div class="grid-2" style="margin:24px 0">
          <div class="card"><h3>Who should attend</h3><p class="small" style="margin:0">${esc(c.audience)}</p></div>
          <div class="card"><h3>Prerequisites</h3><p class="small" style="margin:0">${esc(c.prerequisites)}</p></div>
        </div>
        <h2 id="dates">Upcoming dates</h2>
        ${sessionsTable(sess, false)}
        ${t ? `<h2 style="margin-top:32px">Your trainer</h2>${trainerCard(t, true)}` : ''}
      </div>
      <aside class="card sticky">
        <div class="price" style="font-size:1.6rem">${money(c.fee)}</div><p class="small muted">per participant, excluding sales tax</p>
        <dl class="facts small" style="margin-bottom:16px">
          <dt>Duration</dt><dd>${plural(c.days, 'day')}</dd>
          <dt>Level</dt><dd>${esc(c.level)}</dd>
          <dt>Formats</dt><dd>${c.formats.map(fmtLabel).join(', ')}</dd>
          <dt>Cities</dt><dd>${c.cities.map(esc).join(', ')}</dd>
          <dt>Certification</dt><dd>${esc(c.cert)}${c.validityYears ? ' · valid ' + c.validityYears + ' years' : ''}</dd>
          <dt>Next date</dt><dd>${next ? fmtDate(next.start) + ', ' + esc(next.city) : 'On request'}</dd>
        </dl>
        <div style="display:grid;gap:8px">
          ${next ? `<a class="btn gold" href="#/book/${next.id}">Reserve a seat</a>` : `<a class="btn gold" href="#/quote?course=${c.slug}&waitlist=1">Register interest</a>`}
          <a class="btn" href="#/in-house?course=${c.slug}">Request in-house training</a>
          <a class="btn ghost" href="#/quote?course=${c.slug}">Request a quotation</a>
          <a class="btn ghost" href="#/course/${c.slug}/outline">Download outline (PDF)</a>
          <a class="btn wa" href="${waLink('Hi OLIVE Academy, I am interested in ' + c.title + ' (' + c.code + ').')}" target="_blank" rel="noopener" data-wa>Talk on WhatsApp</a>
        </div>
        <p class="small muted" style="margin:14px 0 0">Share: <a href="https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(location.href)}" target="_blank" rel="noopener">LinkedIn</a> · <a href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(location.href)}" target="_blank" rel="noopener">Facebook</a></p>
      </aside>
    </div></section>${ctaBand()}`;
  });

  route('/course/:slug/outline', (main, p) => {
    const c = Store.course(p.slug);
    if (!c) return notFound(main);
    const t = Store.trainer(c.trainerId);
    setMeta(c.title + ' — course outline');
    main.innerHTML = `<section class="block"><div class="wrap"><div class="doc">
      <div class="doc-head"><div><div class="eyebrow" style="color:var(--olive-600)">OLIVE Academy · Course outline</div><h1 style="font-size:1.7rem">${esc(c.title)}</h1><div class="muted">${esc(c.code)} · ${esc(catName(c.category))}</div></div>
        <div class="btn-row no-print"><button class="btn" onclick="window.print()">Print / Save as PDF</button><a class="btn ghost" href="#/course/${c.slug}">Back to course</a></div></div>
      <dl class="facts"><dt>Duration</dt><dd>${plural(c.days, 'day')}</dd><dt>Level</dt><dd>${esc(c.level)}</dd><dt>Fee</dt><dd>${money(c.fee)} per participant (excl. tax)</dd><dt>Formats</dt><dd>${c.formats.map(fmtLabel).join(', ')}</dd><dt>Certification</dt><dd>${esc(c.cert)}</dd>${t ? `<dt>Trainer</dt><dd>${esc(t.name)}, ${t.years} years plant experience</dd>` : ''}</dl>
      <h2 style="font-size:1.2rem;margin-top:20px">Overview</h2><p>${esc(c.summary)}</p>
      <h2 style="font-size:1.2rem">Objectives</h2><ul>${c.objectives.map(o => '<li>' + esc(o) + '</li>').join('')}</ul>
      <h2 style="font-size:1.2rem">Outline</h2><ol>${c.outline.map(o => '<li>' + esc(o) + '</li>').join('')}</ol>
      <h2 style="font-size:1.2rem">Who should attend</h2><p>${esc(c.audience)}</p>
      <h2 style="font-size:1.2rem">Prerequisites</h2><p>${esc(c.prerequisites)}</p>
      <p class="small muted" style="border-top:1px solid var(--line);padding-top:12px">Book online at academy.olivets.com.pk · ${esc(settings().phone)} · ${esc(settings().email)}</p>
    </div></div></section>`;
    Store.track('file_download', { file: 'outline', course: c.code });
  });

  // ---------- CALENDAR (FR-04) ----------
  route('/calendar', (main, p, q) => {
    setMeta('Training calendar 2027', 'Annual Training Calendar: all scheduled public sessions with seats remaining. Filter by month, city and category; export to PDF.');
    const all = Store.db.sessions.filter(s => s.status !== 'cancelled');
    const months = Array.from(new Set(all.map(s => s.start.slice(0, 7)))).sort();
    const firstUp = Store.upcoming(1)[0];
    const st = { view: q.get('view') || (window.innerWidth < 760 ? 'list' : 'month'), month: q.get('month') || '', city: q.get('city') || '', cat: q.get('cat') || '' };
    const monthName = m => { const [y, mm] = m.split('-').map(Number); return MONTHS_LONG[mm - 1] + ' ' + y; };
    main.innerHTML = pageHead('Training calendar 2027', `${all.length} scheduled public sessions. Seats remaining update in real time.`, [['Calendar']]) + `
    <section class="block"><div class="wrap">
      <div class="toolbar no-print">
        <div class="seg" role="group" aria-label="View"><button type="button" data-v="month">Month</button><button type="button" data-v="list">List</button></div>
        <div class="btn-row" style="align-items:center">
          <label class="sr" for="c-month">Month</label><select id="c-month" style="width:auto"><option value="">All months</option>${months.map(m => `<option value="${m}">${monthName(m)}</option>`).join('')}</select>
          <label class="sr" for="c-city">City</label><select id="c-city" style="width:auto"><option value="">All cities</option>${D.cities.map(c => `<option>${esc(c)}</option>`).join('')}</select>
          <label class="sr" for="c-cat">Category</label><select id="c-cat" style="width:auto"><option value="">All categories</option>${D.categories.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select>
          <button class="btn ghost sm" id="c-pdf" type="button">Export PDF</button>
        </div>
      </div>
      <div id="cal-out"></div>
    </div></section>`;
    const sel = { month: $('#c-month'), city: $('#c-city'), cat: $('#c-cat') };
    sel.month.value = st.month; sel.city.value = st.city; sel.cat.value = st.cat;
    function filtered(monthOnly) {
      return all.filter(s => (!st.city || s.city === st.city) && (!st.cat || Store.course(s.courseId).category === st.cat) && (!monthOnly || s.start.slice(0, 7) === monthOnly))
        .sort((a, b) => a.start < b.start ? -1 : 1);
    }
    function draw() {
      $$('.seg button').forEach(b => b.classList.toggle('on', b.dataset.v === st.view));
      const out = $('#cal-out');
      if (st.view === 'month') {
        const m = st.month || (firstUp ? firstUp.start.slice(0, 7) : months[0]);
        const [y, mm] = m.split('-').map(Number);
        const first = new Date(y, mm - 1, 1);
        const offset = (first.getDay() + 6) % 7; // weeks start Monday
        const daysIn = new Date(y, mm, 0).getDate();
        const list = filtered(m);
        const byDay = {}; list.forEach(s => { (byDay[s.start] = byDay[s.start] || []).push(s); });
        let cells = '';
        const total = Math.ceil((offset + daysIn) / 7) * 7;
        for (let i = 0; i < total; i++) {
          const d = new Date(y, mm - 1, 1 - offset + i);
          const k = iso(d); const inM = d.getMonth() === mm - 1;
          cells += `<div class="day${inM ? '' : ' out'}"><span class="num">${d.getDate()}</span>${inM ? (byDay[k] || []).map(s => { const c = Store.course(s.courseId); const l = Store.seatsLeft(s); return `<a class="ev${l ? '' : ' full'}" href="${l ? '#/book/' + s.id : '#/course/' + c.slug}" title="${esc(c.title)} — ${esc(s.city)}, ${l} seats left">${esc(c.title)}<br><span class="muted">${esc(s.city)} · ${l ? l + ' left' : 'Full'}</span></a>`; }).join('') : ''}</div>`;
        }
        const idx = months.indexOf(m);
        out.innerHTML = `<div class="toolbar"><button class="btn ghost sm" id="prev" ${idx <= 0 ? 'disabled' : ''}>‹ Previous</button><h2 style="margin:0">${monthName(m)}</h2><button class="btn ghost sm" id="next" ${idx >= months.length - 1 ? 'disabled' : ''}>Next ›</button></div>
          <div class="cal cal-month" role="grid" aria-label="${monthName(m)}">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => `<div class="dow">${d}</div>`).join('')}${cells}</div>
          <div class="cal-mobile-note" style="display:none">${sessionsTable(list, true)}</div>
          <p class="small muted" style="margin-top:10px">${plural(list.length, 'session')} in ${monthName(m)}.</p>`;
        $('#prev').onclick = () => { st.month = months[idx - 1]; sel.month.value = st.month; draw(); };
        $('#next').onclick = () => { st.month = months[idx + 1]; sel.month.value = st.month; draw(); };
      } else {
        const list = filtered(st.month);
        const groups = {}; list.forEach(s => { (groups[s.start.slice(0, 7)] = groups[s.start.slice(0, 7)] || []).push(s); });
        out.innerHTML = `<p class="muted">${plural(list.length, 'session')}${st.city ? ' in ' + esc(st.city) : ''}${st.cat ? ' · ' + esc(catName(st.cat)) : ''}</p>` +
          (Object.keys(groups).sort().map(k => `<h2 style="margin-top:24px">${monthName(k)}</h2>${sessionsTable(groups[k], true)}`).join('') || sessionsTable([], true));
      }
      const qs = new URLSearchParams(); ['view', 'month', 'city', 'cat'].forEach(k => { if (st[k]) qs.set(k, st[k]); });
      history.replaceState(null, '', '#/calendar?' + qs);
    }
    $$('.seg button').forEach(b => b.addEventListener('click', () => { st.view = b.dataset.v; draw(); }));
    Object.keys(sel).forEach(k => sel[k].addEventListener('change', () => { st[k] = sel[k].value; draw(); }));
    $('#c-pdf').addEventListener('click', () => { st.view = 'list'; draw(); Store.track('file_download', { file: 'calendar' }); setTimeout(() => window.print(), 100); });
    draw();
    if (q.get('print')) { st.view = 'list'; draw(); setTimeout(() => window.print(), 400); }
  });

  // ---------- BOOKING (FR-05, FR-06, FR-07) ----------
  route('/book/:id', (main, p) => {
    const s = Store.session(p.id);
    if (!s) return notFound(main);
    const c = Store.course(s.courseId);
    const left = Store.seatsLeft(s);
    const crumbs = [['Calendar', '#/calendar'], [c.title, '#/course/' + c.slug], ['Book']];
    setMeta('Reserve a seat: ' + c.title);
    if (!left) {
      main.innerHTML = pageHead('This session is full', esc(c.title) + ' · ' + dateRange(s) + ' · ' + esc(s.city), crumbs) +
        `<section class="block"><div class="wrap"><div class="notice">All seats are taken. <a href="#/quote?course=${c.slug}&waitlist=1">Join the waitlist</a>, pick <a href="#/course/${c.slug}">another date</a> or <a href="#/in-house?course=${c.slug}">request it in-house</a>.</div></div></section>`;
      return;
    }
    const field = (name, label, attrs, req, hint) => `<div class="field"><label for="${name}"${req ? ' class="req"' : ''}>${label}</label><input id="${name}" name="${name}" ${attrs || ''}${req ? ' required' : ''}>${hint ? '<span class="hint">' + hint + '</span>' : ''}</div>`;
    main.innerHTML = pageHead('Reserve your seat', `${esc(c.title)} · ${dateRange(s)} · ${esc(s.venue)}`, crumbs) + `
    <section class="block"><div class="wrap layout-side">
      <form id="bk" novalidate>
        <fieldset><legend>Who is booking?</legend>
          <div class="choice-grid">
            <label class="choice"><input type="radio" name="type" value="individual" checked><span>Individual<small>I am booking for myself</small></span></label>
            <label class="choice"><input type="radio" name="type" value="corporate"><span>Company<small>Several nominees, one invoice or PO</small></span></label>
          </div>
          <div class="field" style="margin:14px 0 0;max-width:220px"><label for="seats" class="req">Number of seats</label><input id="seats" name="seats" type="number" inputmode="numeric" min="1" max="${left}" value="1" required><span class="hint">${plural(left, 'seat')} available on this session</span></div>
        </fieldset>
        <fieldset id="fs-company" class="hidden" disabled><legend>Company &amp; invoice details</legend>
          <div class="row-2">
            ${field('company', 'Company name', 'autocomplete="organization"', true)}
            ${field('po', 'Purchase order no.', '', false, 'Required for pay-later')}
            ${field('ntn', 'NTN', 'placeholder="1234567-8"', false)}
            ${field('strn', 'STRN', '', false)}
          </div>
          ${field('address', 'Billing address', 'autocomplete="street-address"', false)}
          <p id="acct-msg" class="small" role="status"></p>
        </fieldset>
        <fieldset><legend>Booking contact</legend><p class="hint" style="margin-top:0">Receives the confirmation, invoice and reminders by email and WhatsApp.</p>
          <div class="row-3">
            ${field('cname', 'Full name', 'autocomplete="name"', true)}
            ${field('cemail', 'Email', 'type="email" autocomplete="email"', true)}
            ${field('cphone', 'Mobile / WhatsApp', 'type="tel" autocomplete="tel" placeholder="03XX XXXXXXX" pattern="[+0-9 \\-]{10,16}"', true)}
          </div>
        </fieldset>
        <fieldset><legend>Participant details</legend><div id="participants"></div></fieldset>
        <fieldset><legend>Payment</legend>
          <div class="choice-grid">
            <label class="choice"><input type="radio" name="method" value="card" required><span>Debit / credit card<small>Visa, Mastercard, UnionPay</small></span></label>
            <label class="choice"><input type="radio" name="method" value="jazzcash"><span>JazzCash<small>Mobile wallet</small></span></label>
            <label class="choice"><input type="radio" name="method" value="easypaisa"><span>Easypaisa<small>Mobile wallet</small></span></label>
            <label class="choice"><input type="radio" name="method" value="bank"><span>Bank transfer<small>Upload your receipt</small></span></label>
            <label class="choice hidden" id="pl-choice"><input type="radio" name="method" value="paylater" disabled><span>Pay later<small>Approved corporate clients</small></span></label>
          </div>
          <div id="pay-detail" style="margin-top:14px"></div>
        </fieldset>
        ${formBits('I accept the <a href="#/policies/terms">booking terms</a> and <a href="#/policies/refunds">refund &amp; cancellation policy</a>, and agree that OLIVE TS may use these details for this booking and training records, as set out in the')}
        <button class="btn gold" type="submit" style="min-width:220px">Confirm booking</button>
        <p id="bk-err" class="error-msg" role="alert"></p>
      </form>
      <aside class="card sticky" id="summary" aria-live="polite"></aside>
    </div></section>`;

    const form = $('#bk');
    let acct = null;
    function corporate() { return form.querySelector('input[name=type]:checked').value === 'corporate'; }
    function seats() { return Math.max(1, Math.min(left, parseInt(form.seats.value, 10) || 1)); }
    function drawParticipants() {
      const box = $('#participants');
      const prev = $$('[data-p]', box).map(row => $$('input', row).map(i => i.value));
      const n = seats();
      let h = '';
      for (let i = 0; i < n; i++) {
        const v = prev[i] || [];
        h += `<div data-p="${i}" style="${i ? 'border-top:1px dashed var(--line);padding-top:12px;' : ''}">
          <p style="margin:0 0 8px;font-weight:700">Participant ${i + 1}</p>
          <div class="row-2">
            <div class="field"><label class="req" for="pn${i}">Full name (as on CNIC)</label><input id="pn${i}" required value="${esc(v[0] || '')}"></div>
            <div class="field"><label class="req" for="pc${i}">CNIC</label><input id="pc${i}" required inputmode="numeric" placeholder="12345-1234567-1" pattern="\\d{5}-?\\d{7}-?\\d" value="${esc(v[1] || '')}"><span class="hint">Printed on the certificate record. Stored securely.</span></div>
            <div class="field"><label for="pp${i}">Mobile</label><input id="pp${i}" type="tel" value="${esc(v[2] || '')}"></div>
            <div class="field"><label for="pd${i}">Designation</label><input id="pd${i}" value="${esc(v[3] || '')}"></div>
          </div></div>`;
      }
      box.innerHTML = h;
    }
    function drawSummary() {
      const n = seats(); const sub = c.fee * n; const tax = Math.round(sub * settings().taxRate / 100);
      $('#summary').innerHTML = `<h3>Booking summary</h3>
        <p style="margin-bottom:10px"><b>${esc(c.title)}</b><br><span class="small muted">${dateRange(s)}<br>${esc(s.venue)}</span></p>
        <dl class="facts small"><dt>Fee per seat</dt><dd>${money(c.fee)}</dd><dt>Seats</dt><dd>${n}</dd><dt>Subtotal</dt><dd>${money(sub)}</dd>
        <dt>Sales tax (${settings().taxRate}%)</dt><dd>${money(tax)}</dd><dt style="color:var(--ink)">Total</dt><dd><b class="price">${money(sub + tax)}</b></dd></dl>
        <p class="small muted" style="margin:12px 0 0">${seatsBadge(s)} · invoice with NTN/STRN issued automatically.</p>`;
    }
    function drawPay() {
      const m = (form.querySelector('input[name=method]:checked') || {}).value;
      const d = $('#pay-detail');
      if (m === 'card') d.innerHTML = '<div class="notice">You will be taken to the bank\'s secure, PCI-DSS compliant payment page. OLIVE Academy never sees or stores your card details.</div>';
      else if (m === 'jazzcash' || m === 'easypaisa') d.innerHTML = `<div class="field" style="max-width:280px"><label class="req" for="wallet">${m === 'jazzcash' ? 'JazzCash' : 'Easypaisa'} account number</label><input id="wallet" name="wallet" type="tel" required placeholder="03XX XXXXXXX" pattern="[0-9 ]{11,13}"><span class="hint">You will approve the payment on your phone.</span></div>`;
      else if (m === 'bank') d.innerHTML = `<div class="notice">${esc(settings().bank)}<br>Use your booking reference as the payment description. Your seat is held for 48 hours while we verify the transfer.</div>
        <div class="field"><label class="req" for="receipt">Upload transfer receipt</label><input id="receipt" name="receipt" type="file" accept="image/*,.pdf" required><span class="hint">JPG, PNG or PDF, up to 5 MB.</span></div>`;
      else if (m === 'paylater') d.innerHTML = '<div class="notice ok">Approved account: we will invoice against your purchase order on standard payment terms. Please enter your PO number above.</div>';
      else d.innerHTML = '';
    }
    function checkAccount() {
      acct = corporate() ? Store.matchAccount(form.company.value) : null;
      const pl = $('#pl-choice'); const plInput = pl.querySelector('input');
      pl.classList.toggle('hidden', !corporate());
      plInput.disabled = !(acct && acct.payLater);
      if (plInput.disabled && plInput.checked) { plInput.checked = false; drawPay(); }
      $('#acct-msg').innerHTML = acct ? `Existing customer recognised: <b>${esc(acct.company)}</b>. Your key contact (${esc(acct.poc)}) will be copied.${acct.payLater ? ' Pay-later is available.' : ''}` : (corporate() ? 'Pay-later on PO is available to approved corporate clients. <a href="#/contact">Ask us</a> about opening an account.' : '');
    }
    form.addEventListener('change', e => {
      if (e.target.name === 'type') { const fs = $('#fs-company'); fs.classList.toggle('hidden', !corporate()); fs.disabled = !corporate(); checkAccount(); }
      if (e.target.name === 'method') drawPay();
    });
    form.seats.addEventListener('input', () => { drawParticipants(); drawSummary(); });
    form.company.addEventListener('input', checkAccount);
    drawParticipants(); drawSummary(); checkAccount();

    bindForm(form, data => {
      const err = $('#bk-err'); err.textContent = '';
      const n = parseInt(data.seats, 10);
      if (!(n >= 1 && n <= left)) { err.textContent = 'Please choose between 1 and ' + left + ' seats.'; return; }
      if (data.method === 'paylater' && !data.po) { err.textContent = 'Please enter your purchase order number for pay-later.'; form.po.focus(); return; }
      const participants = $$('[data-p]').map((row, i) => ({ name: $('#pn' + i).value.trim(), cnic: $('#pc' + i).value.trim(), phone: $('#pp' + i).value.trim(), designation: $('#pd' + i).value.trim() }));
      const b = {
        sessionId: s.id, type: data.type, seats: n, method: data.method, wallet: data.wallet || '',
        receipt: data.receipt && data.receipt.name ? data.receipt.name : '',
        contact: { name: data.cname, email: data.cemail, phone: data.cphone },
        company: data.type === 'corporate' ? { name: data.company, ntn: data.ntn || '', strn: data.strn || '', po: data.po || '', address: data.address || '', account: acct ? acct.company : '' } : null,
        participants: participants
      };
      const go = () => { try { const bk = Store.createBooking(b); location.hash = '#/booking/' + bk.ref; } catch (e) { err.textContent = e.message; } };
      if (['card', 'jazzcash', 'easypaisa'].indexOf(data.method) >= 0) {
        const total = c.fee * n + Math.round(c.fee * n * settings().taxRate / 100);
        const label = { card: 'card payment gateway', jazzcash: 'JazzCash', easypaisa: 'Easypaisa' }[data.method];
        const m = modal(`<h3>Secure payment — ${esc(label)}</h3><p>Amount: <b>${money(total)}</b></p>
          <div class="notice">Prototype: on the live site the customer completes payment on the ${esc(label)} hosted page and the gateway calls back to confirm.</div>
          <div class="btn-row"><button class="btn gold" id="pay-ok">Simulate successful payment</button><button class="btn ghost" data-close>Cancel</button></div>`);
        $('#pay-ok', m.el).onclick = () => { m.close(); go(); };
      } else go();
    });
  });

  route('/booking/:ref', (main, p) => {
    const b = Store.booking(p.ref);
    if (!b) return notFound(main);
    const s = Store.session(b.sessionId);
    setMeta('Booking ' + b.ref + ' confirmed');
    const gcal = 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(b.courseTitle + ' — OLIVE Academy') +
      '&dates=' + b.start.replace(/-/g, '') + '/' + (() => { const d = parseD(endDate(s)); d.setDate(d.getDate() + 1); return iso(d).replace(/-/g, ''); })() +
      '&location=' + encodeURIComponent(b.venue) + '&details=' + encodeURIComponent('Booking ' + b.ref);
    const paid = b.paymentStatus === 'Paid';
    main.innerHTML = pageHead('Booking confirmed', 'Reference <b>' + esc(b.ref) + '</b>', [['Booking']]) + `
    <section class="block"><div class="wrap layout-side">
      <div>
        ${successBox('Your seat' + (b.seats > 1 ? 's are' : ' is') + ' reserved', `<p>We have sent the confirmation and invoice to <b>${esc(b.contact.email)}</b> and a WhatsApp message to <b>${esc(b.contact.phone)}</b>. You will get a reminder 3 days before the course.</p>`)}
        ${!paid ? `<div class="notice">Payment status: <b>${esc(b.paymentStatus)}</b>. ${b.method === 'bank' ? 'We will confirm by email once the transfer is verified (usually within one working day).' : 'Invoice issued against PO ' + esc(b.company && b.company.po) + '.'}</div>` : ''}
        <h2>Participants</h2>
        <div class="table-wrap"><table><thead><tr><th>#</th><th>Name</th><th>CNIC</th><th>Designation</th></tr></thead><tbody>
          ${b.participants.map((x, i) => `<tr><td>${i + 1}</td><td>${esc(x.name)}</td><td>${esc(x.cnic.replace(/^(\d{5}).*(\d)$/, '$1-*******-$2'))}</td><td>${esc(x.designation)}</td></tr>`).join('')}</tbody></table></div>
        <h2 style="margin-top:24px">Before the course</h2>
        <ul class="ticks"><li>Bring your original CNIC and safety shoes (for practical courses).</li><li>Arrive 30 minutes early on day one for registration.</li><li>Your certificate will carry a QR code that employers can verify online.</li></ul>
      </div>
      <aside class="card sticky">
        <h3>${esc(b.courseTitle)}</h3>
        <dl class="facts small"><dt>Dates</dt><dd>${dateRange(s)}</dd><dt>Venue</dt><dd>${esc(b.venue)}</dd><dt>Seats</dt><dd>${b.seats}</dd><dt>Total</dt><dd><b>${money(b.total)}</b></dd><dt>Payment</dt><dd>${esc(b.paymentStatus)}</dd><dt>Invoice</dt><dd>${esc(b.invoiceNo)}</dd></dl>
        <div style="display:grid;gap:8px;margin-top:14px">
          <a class="btn" href="#/invoice/${b.ref}">View / print invoice</a>
          <a class="btn ghost" href="${gcal}" target="_blank" rel="noopener">Add to Google Calendar</a>
          <a class="btn wa" href="${waLink('Hi OLIVE Academy, my booking reference is ' + b.ref + '.')}" target="_blank" rel="noopener" data-wa>Questions? WhatsApp us</a>
        </div>
      </aside>
    </div></section>`;
  });

  route('/invoice/:ref', (main, p) => {
    const b = Store.booking(p.ref);
    if (!b) return notFound(main);
    const st = settings();
    const buyer = b.company ? b.company : { name: b.contact.name };
    setMeta('Invoice ' + b.invoiceNo);
    main.innerHTML = `<section class="block"><div class="wrap"><div class="doc">
      <div class="doc-head"><div><h1 style="font-size:1.6rem;margin:0">Sales tax invoice</h1><div class="muted">${esc(b.invoiceNo)} · ${fmtDate(b.createdAt.slice(0, 10))}</div></div>
        <div style="text-align:right"><b>OLIVE TS Training Services</b><div class="small muted">${esc(st.address)}<br>NTN: [OLIVE TS NTN] · STRN: [OLIVE TS STRN]<br>${esc(st.email)}</div></div></div>
      <div class="grid-2" style="margin-bottom:18px">
        <div><div class="small muted">Bill to</div><b>${esc(buyer.name)}</b><div class="small">${esc(buyer.address || '')}${buyer.ntn ? '<br>NTN: ' + esc(buyer.ntn) : ''}${buyer.strn ? '<br>STRN: ' + esc(buyer.strn) : ''}${buyer.po ? '<br>PO: ' + esc(buyer.po) : ''}<br>Attn: ${esc(b.contact.name)} · ${esc(b.contact.email)}</div></div>
        <div><div class="small muted">Booking</div><b>${esc(b.ref)}</b><div class="small">Payment: ${esc(b.paymentStatus)} (${esc(b.method)})</div></div>
      </div>
      <table><thead><tr><th>Description</th><th>Qty</th><th>Unit fee</th><th style="text-align:right">Amount</th></tr></thead><tbody>
        <tr><td>${esc(b.courseTitle)}<div class="small muted">${fmtDate(b.start)}, ${esc(b.venue)}<br>${b.participants.map(x => esc(x.name)).join(', ')}</div></td><td>${b.seats}</td><td>${money(b.unitFee)}</td><td style="text-align:right">${money(b.subtotal)}</td></tr>
        <tr><td colspan="3" style="text-align:right">Sales tax on services (${b.taxRate}%)</td><td style="text-align:right">${money(b.tax)}</td></tr>
        <tr><td colspan="3" style="text-align:right"><b>Total payable</b></td><td style="text-align:right"><b>${money(b.total)}</b></td></tr>
      </tbody></table>
      <p class="small muted" style="margin-top:18px">${esc(st.bank)}</p>
      <div class="btn-row no-print" style="margin-top:16px"><button class="btn" onclick="window.print()">Print / Save as PDF</button><a class="btn ghost" href="#/booking/${b.ref}">Back to booking</a></div>
    </div></div></section>`;
  });

  // ---------- IN-HOUSE (FR-08) ----------
  route('/in-house', (main, p, q) => {
    setMeta('In-house training', 'Request any OLIVE Academy course at your plant, on your dates, tailored to your equipment and procedures.');
    const pre = Store.course(q.get('course') || '');
    main.innerHTML = pageHead('Request in-house training', 'We bring the course to your site, tailored to your plant, procedures and shift pattern. Our BD team responds within one working day.', [['In-house training']]) + `
    <section class="block"><div class="wrap layout-side">
      <div id="ih-wrap"><form id="ih" novalidate>
        <fieldset><legend>Your company</legend>
          <div class="row-2">
            <div class="field"><label class="req" for="company">Company</label><input id="company" name="company" required autocomplete="organization"></div>
            <div class="field"><label class="req" for="name">Contact person</label><input id="name" name="name" required autocomplete="name"></div>
            <div class="field"><label for="designation">Designation</label><input id="designation" name="designation" placeholder="e.g. HSE Manager"></div>
            <div class="field"><label class="req" for="email">Work email</label><input id="email" name="email" type="email" required autocomplete="email"></div>
            <div class="field"><label class="req" for="phone">Phone / WhatsApp</label><input id="phone" name="phone" type="tel" required autocomplete="tel"></div>
          </div>
        </fieldset>
        <fieldset><legend>Training needed</legend>
          <div class="field"><label class="req" for="course">Course(s) or topic(s)</label><input id="course" name="course" list="course-list" required value="${pre ? esc(pre.title) : ''}" placeholder="Start typing a course name, or describe the topic"><datalist id="course-list">${Store.courses().map(c => `<option value="${esc(c.title)}">`).join('')}</datalist></div>
          <p style="margin:0 0 8px;font-weight:600;font-size:.9rem">Disciplines (optional)</p>
          <div class="choice-grid" style="margin-bottom:14px">${D.categories.map(c => `<label class="check"><input type="checkbox" name="areas" value="${esc(c.name)}"${pre && pre.category === c.id ? ' checked' : ''}> ${esc(c.name)}</label>`).join('')}</div>
          <div class="row-3">
            <div class="field"><label class="req" for="headcount">Number of participants</label><input id="headcount" name="headcount" type="number" min="1" required inputmode="numeric"></div>
            <div class="field"><label class="req" for="site">Site / city</label><input id="site" name="site" required placeholder="e.g. Mirpur Mathelo"></div>
            <div class="field"><label for="format">Delivery</label><select id="format" name="format"><option>At our site</option><option>At an OLIVE TS centre</option><option>Online / blended</option></select></div>
            <div class="field"><label for="from">Preferred start</label><input id="from" name="from" type="date"></div>
            <div class="field"><label for="to">Preferred end</label><input id="to" name="to" type="date"></div>
          </div>
          <div class="field"><label for="notes">Notes</label><textarea id="notes" name="notes" placeholder="Equipment, procedures, shift pattern, language, certification needs…"></textarea></div>
        </fieldset>
        ${formBits()}
        <button class="btn gold" type="submit">Send request</button>
      </form></div>
      <aside class="card sticky">
        <h3>How in-house training works</h3>
        <ol class="small" style="padding-left:18px"><li>We call you within one working day to understand your needs.</li><li>We send a formal proposal and quotation.</li><li>Our trainer visits or reviews your procedures to tailor the content.</li><li>We deliver at your site, on your dates.</li><li>Your team receives verifiable certificates and an attendance report.</li></ol>
        <p class="small muted">Existing clients are routed directly to their key account contact.</p>
        <a class="btn wa" style="width:100%" href="${waLink('Hi OLIVE Academy, I would like to discuss in-house training for my team.')}" target="_blank" rel="noopener" data-wa>Prefer to talk? WhatsApp us</a>
      </aside>
    </div></section>`;
    bindForm($('#ih'), data => {
      data.areas = [].concat(data.areas || []);
      delete data.website; delete data.consent;
      const lead = Store.createLead('in-house', data);
      $('#ih-wrap').innerHTML = successBox('Request received — reference ' + lead.ref, `<p>Thank you, ${esc(data.name)}. ${lead.account ? 'As an existing client, your request has gone straight to your key account contact.' : 'Our business development team has been alerted'} and will contact you within one working day with a proposal for ${esc(data.headcount)} participants at ${esc(data.site)}.</p><p class="btn-row"><a class="btn" href="#/courses">Browse courses</a><a class="btn ghost" href="#/">Home</a></p>`);
      $('#success').focus();
    });
  });

  // ---------- QUOTATION (FR-09) ----------
  route('/quote', (main, p, q) => {
    setMeta('Request a quotation', 'Request a formal quotation for any OLIVE Academy course.');
    const pre = Store.course(q.get('course') || '');
    const waitlist = q.get('waitlist');
    main.innerHTML = pageHead(waitlist ? 'Join the waitlist / register interest' : 'Request a quotation', waitlist ? 'We will contact you as soon as a seat or a new date opens.' : 'Get a formal quotation for public seats, a closed group or in-house delivery. We reply within one working day.', [['Quotation']]) + `
    <section class="block"><div class="wrap" style="max-width:820px"><div id="q-wrap"><form id="qf" novalidate>
      <fieldset><legend>Course</legend>
        <div class="field"><label class="req" for="course">Course</label><select id="course" name="course" required><option value="">Select a course…</option>
          ${D.categories.map(cat => `<optgroup label="${esc(cat.name)}">${Store.courses().filter(c => c.category === cat.id).map(c => `<option value="${esc(c.title)}"${pre && pre.id === c.id ? ' selected' : ''}>${esc(c.title)} (${esc(c.code)})</option>`).join('')}</optgroup>`).join('')}
        </select></div>
        <div class="row-3">
          <div class="field"><label class="req" for="participants">Participants</label><input id="participants" name="participants" type="number" min="1" value="1" required></div>
          <div class="field"><label for="format">Format</label><select id="format" name="format"><option>Public course seats</option><option>In-house at our site</option><option>Closed group at OLIVE TS centre</option><option>Online</option></select></div>
          <div class="field"><label for="when">Preferred month</label><input id="when" name="when" type="month"></div>
        </div>
      </fieldset>
      <fieldset><legend>Your details</legend>
        <div class="row-2">
          <div class="field"><label for="company">Company</label><input id="company" name="company" autocomplete="organization"></div>
          <div class="field"><label class="req" for="name">Name</label><input id="name" name="name" required autocomplete="name"></div>
          <div class="field"><label class="req" for="email">Email</label><input id="email" name="email" type="email" required autocomplete="email"></div>
          <div class="field"><label class="req" for="phone">Phone / WhatsApp</label><input id="phone" name="phone" type="tel" required autocomplete="tel"></div>
          <div class="field"><label for="ntn">Company NTN (for the quotation)</label><input id="ntn" name="ntn"></div>
        </div>
        <div class="field"><label for="notes">Notes</label><textarea id="notes" name="notes"></textarea></div>
      </fieldset>
      ${formBits()}
      <button class="btn gold" type="submit">${waitlist ? 'Join waitlist' : 'Request quotation'}</button>
    </form></div></div></section>`;
    bindForm($('#qf'), data => {
      delete data.website; delete data.consent;
      const lead = Store.createLead(waitlist ? 'waitlist' : 'quotation', data);
      $('#q-wrap').innerHTML = successBox('Thank you — reference ' + lead.ref, `<p>${waitlist ? 'You are on the waitlist for' : 'Your quotation request for'} <b>${esc(data.course)}</b> has been logged and our team has been notified. We will reply to ${esc(data.email)} within one working day.</p><p><a class="btn" href="#/courses">Continue browsing</a></p>`);
      $('#success').focus();
    });
  });

  // ---------- GCC TRACK (FR-10) ----------
  route('/gcc', main => {
    setMeta('GCC Pre-Deployment track', 'Complete the safety courses Gulf employers require, get certified and register with OLIVE TS Manpower Services for placement.');
    const titles = ['Working at Height', 'Confined Space Entry & Rescue', 'Rigging & Slinging', 'H2S & Toxic Gas Awareness', 'Basic Fire Fighting', 'First Aid & CPR', 'Workplace English for Technicians'];
    const bundle = titles.map(t => Store.courses().find(c => c.title === t)).filter(Boolean);
    const totalFee = bundle.reduce((a, c) => a + c.fee, 0);
    const bundleFee = Math.round(totalFee * 0.75 / 500) * 500;
    const totalDays = bundle.reduce((a, c) => a + c.days, 0);
    const docs = ['Valid passport (at least 12 months validity)', 'CNIC copy', 'Educational certificates (Matric / DAE / degree)', 'Experience letters', 'Recent passport-size photographs (white background)', 'Updated CV', 'Police character certificate', 'GAMCA medical (arranged after selection)'];
    main.innerHTML = `<section class="hero" style="padding:48px 0"><div class="wrap">
      <span class="eyebrow">GCC Pre-Deployment track</span>
      <h1 style="max-width:20ch">Get Gulf-ready. Get certified. Get placed.</h1>
      <p class="lead">The safety and technical courses GCC employers ask for, in one bundle — followed by placement support through OLIVE TS Manpower Services.</p>
      <div class="btn-row" style="margin-top:18px"><a class="btn gold" href="#gcc-register" id="go-reg">Register with your CV</a><a class="btn wa" href="${waLink('Hi OLIVE Academy, I want to know about the GCC Pre-Deployment track.')}" target="_blank" rel="noopener" data-wa>Ask on WhatsApp</a></div>
    </div></section>
    <section class="block"><div class="wrap">
      <ol class="steps"><li><b>Register</b><div class="small muted">Upload your CV and documents</div></li><li><b>Train</b><div class="small muted">${totalDays}-day course bundle</div></li><li><b>Certify</b><div class="small muted">QR-verifiable certificates</div></li><li><b>Match</b><div class="small muted">Manpower Services shortlists you</div></li><li><b>Deploy</b><div class="small muted">Interview, visa and mobilisation</div></li></ol>
    </div></section>
    <section class="block alt"><div class="wrap layout-side">
      <div>
        <h2>Course bundle</h2>
        <div class="table-wrap"><table><thead><tr><th>Course</th><th>Days</th><th>Certification</th><th>Single fee</th></tr></thead><tbody>
          ${bundle.map(c => `<tr><td><a href="#/course/${c.slug}">${esc(c.title)}</a></td><td>${c.days}</td><td>${esc(c.cert)}</td><td>${money(c.fee)}</td></tr>`).join('')}
          <tr><td><b>Bundle total</b></td><td><b>${totalDays}</b></td><td></td><td><s class="muted">${money(totalFee)}</s> <b class="price">${money(bundleFee)}</b></td></tr></tbody></table></div>
        <h2 style="margin-top:28px">Who is eligible</h2>
        <ul class="ticks"><li>Age 20–45, physically fit for site work</li><li>Matric, DAE or B.Sc./B.E. in a relevant trade</li><li>At least 2 years of industrial experience preferred (fresh DAE holders considered)</li><li>Valid passport, or able to obtain one before deployment</li></ul>
      </div>
      <aside class="card sticky"><h3>Documents checklist</h3><p class="small muted">Tick what you already have.</p>
        <div id="docs">${docs.map((d, i) => `<label class="check" style="margin-bottom:8px"><input type="checkbox" data-doc="${i}"> ${esc(d)}</label>`).join('')}</div>
        <p class="small" id="docs-count" role="status"></p></aside>
    </div></section>
    <section class="block" id="gcc-register"><div class="wrap" style="max-width:820px">
      <h2>Register for the GCC track</h2>
      <p class="muted">Your registration and CV go directly to OLIVE TS Manpower Services' recruitment database.</p>
      <div id="g-wrap"><form id="gf" novalidate>
        <div class="row-2">
          <div class="field"><label class="req" for="name">Full name</label><input id="name" name="name" required autocomplete="name"></div>
          <div class="field"><label class="req" for="cnic">CNIC</label><input id="cnic" name="cnic" required placeholder="12345-1234567-1" pattern="\\d{5}-?\\d{7}-?\\d"></div>
          <div class="field"><label class="req" for="phone">Mobile / WhatsApp</label><input id="phone" name="phone" type="tel" required></div>
          <div class="field"><label for="email">Email</label><input id="email" name="email" type="email"></div>
          <div class="field"><label class="req" for="trade">Trade</label><select id="trade" name="trade" required><option value="">Select…</option><option>Rigger</option><option>Scaffolder</option><option>Mechanical fitter / technician</option><option>Electrician</option><option>Instrument technician</option><option>Process operator</option><option>HSE officer</option><option>Welder / fabricator</option><option>Engineer</option><option>Other</option></select></div>
          <div class="field"><label class="req" for="exp">Years of experience</label><input id="exp" name="experience" type="number" min="0" max="45" required></div>
          <div class="field"><label for="passport">Passport</label><select id="passport" name="passport"><option>Valid passport</option><option>Applied / renewing</option><option>No passport yet</option></select></div>
          <div class="field"><label for="city">City</label><input id="city" name="city"></div>
        </div>
        <div class="field"><label class="req" for="cv">Upload CV</label><input id="cv" name="cv" type="file" required accept=".pdf,.doc,.docx"><span class="hint">PDF or Word, up to 5 MB.</span></div>
        ${formBits('I agree that OLIVE TS Training and Manpower Services may store my details and CV and share them with prospective employers for placement, as set out in the')}
        <button class="btn gold" type="submit">Submit registration</button>
      </form></div>
    </div></section>`;
    $('#go-reg').addEventListener('click', e => { e.preventDefault(); $('#gcc-register').scrollIntoView(); });
    const upd = () => { const n = $$('#docs input:checked').length; $('#docs-count').textContent = n + ' of ' + docs.length + ' ready' + (n === docs.length ? ' — you are ready to register!' : ''); };
    $('#docs').addEventListener('change', upd); upd();
    bindForm($('#gf'), data => {
      const cv = data.cv && data.cv.name;
      if (data.cv && data.cv.size > 5 * 1024 * 1024) { modal('<p>Your CV must be 5 MB or smaller.</p><button class="btn" data-close>OK</button>'); return; }
      delete data.website; delete data.consent; data.cv = cv;
      data.course = 'GCC Pre-Deployment bundle';
      const lead = Store.createLead('gcc', data);
      $('#g-wrap').innerHTML = successBox('Registration received — reference ' + lead.ref, `<p>Thank you, ${esc(data.name)}. Your CV has been passed to OLIVE TS Manpower Services. Our counsellor will call you on ${esc(data.phone)} about the next bundle start date.</p><p><a class="btn" href="#/calendar">See course dates</a></p>`);
      $('#success').focus();
    });
  });

  // ---------- CERTIFICATE VERIFICATION (FR-11) ----------
  route('/verify', (main, p, q) => {
    setMeta('Verify a certificate', 'Instantly verify an OLIVE Academy certificate by certificate number or QR code.');
    const pre = q.get('c') || '';
    main.innerHTML = pageHead('Verify a certificate', 'Enter the certificate number printed on the certificate, or scan its QR code with your phone camera.', [['Verify certificate']]) + `
    <section class="block"><div class="wrap" style="max-width:720px">
      <form id="vf" class="card" style="margin-bottom:20px">
        <div class="field"><label for="cno" class="req">Certificate number</label><input id="cno" name="c" required placeholder="e.g. OTS-2026-004512" value="${esc(pre)}" autocapitalize="characters"></div>
        <button class="btn gold" type="submit">Verify</button>
        <p class="small muted" style="margin:12px 0 0">Try the samples: OTS-2026-004512 (valid), OTS-2025-002981 (expired).</p>
      </form>
      <div id="vr" aria-live="polite"></div>
      <div class="card" style="margin-top:20px"><h3>About verification</h3><p class="small muted" style="margin:0">Every OLIVE Academy certificate carries a unique number and a QR code linking to this page. Only the holder's name, course, dates and validity are shown. For bulk verification, email ${esc(settings().email)}.</p></div>
    </div></section>`;
    function show(no) {
      const c = Store.verify(no);
      Store.track('verify_certificate', { found: !!c });
      const out = $('#vr');
      if (!c) { out.innerHTML = `<div class="result invalid"><h3>✕ No certificate found</h3><p style="margin:0">No certificate matches <b>${esc(no)}</b>. Check the number and try again, or contact us on ${esc(settings().phone)}.</p></div>`; return; }
      const expired = c.expires && c.expires < Store.today();
      out.innerHTML = `<div class="result ${expired ? 'expired' : 'valid'}"><h3>${expired ? '⚠ Certificate expired' : '✓ Valid certificate'}</h3>
        <dl class="facts"><dt>Certificate no.</dt><dd>${esc(c.no)}</dd><dt>Name</dt><dd>${esc(c.name)}</dd><dt>Course</dt><dd>${esc(c.course)}</dd><dt>Date issued</dt><dd>${fmtDate(c.date)}</dd><dt>Valid until</dt><dd>${c.expires ? fmtDate(c.expires) : 'No expiry'}</dd>${c.cnicLast4 ? `<dt>CNIC ending</dt><dd>${esc(c.cnicLast4)}</dd>` : ''}</dl>
        ${expired ? `<p style="margin:12px 0 0">A refresher course is required. <a href="#/courses?q=${encodeURIComponent(c.course)}">Find the refresher</a>.</p>` : ''}</div>`;
    }
    $('#vf').addEventListener('submit', e => { e.preventDefault(); const v = $('#cno').value.trim(); if (!v) return; history.replaceState(null, '', '#/verify?c=' + encodeURIComponent(v)); show(v); });
    if (pre) show(pre);
  });

  // ---------- TRAINERS (FR-12) ----------
  route('/trainers', main => {
    setMeta('Our trainers', 'OLIVE Academy trainers: engineers and technicians with decades of plant operations and maintenance experience.');
    main.innerHTML = pageHead('Our trainers', 'Engineers and technicians who have run, maintained and protected operating plants.', [['Trainers']]) +
      `<section class="block"><div class="wrap"><div class="grid-2">${Store.db.trainers.map(t => trainerCard(t, true)).join('')}</div>
      <p class="small muted" style="margin-top:16px">Sample profiles — to be replaced with approved trainer profiles and photos supplied by OLIVE TS.</p></div></section>${ctaBand()}`;
  });

  // ---------- ABOUT / CREDIBILITY (FR-13) ----------
  route('/about', main => {
    setMeta('About OLIVE Academy', 'OLIVE Academy is the training arm of OLIVE TS, backed by FFC\'s 40+ years of ammonia plant operations and maintenance. Bureau Veritas IMS, NAVTTC and TEVTA accredited.');
    const cases = [
      ['Fertilizer complex, Punjab', '240 operators and technicians trained in confined space, LOTO and permit to work over one turnaround window, delivered on-site across three shifts.', 'Zero permit-related incidents during the turnaround.'],
      ['Oil & gas producer, Sindh', 'HAZOP leadership and process safety programme for 36 engineers, using the client\'s own P&IDs as worked examples.', '84 HAZOP actions closed within six months.'],
      ['EPC contractor, GCC project', '120 riggers, scaffolders and fitters put through the GCC Pre-Deployment bundle before mobilisation.', '96% passed first time; all deployed on schedule.']
    ];
    main.innerHTML = pageHead('About OLIVE Academy', 'The training arm of OLIVE TS — trained by people who run plants.', [['About']]) + `
    <section class="block"><div class="wrap grid-2" style="align-items:center">
      <div><h2>Backed by FFC's plant experience</h2>
        <p>OLIVE Academy draws on FFC's 40+ years of operating and maintaining ammonia and urea plants. Our trainers are the engineers, operators and technicians who have started up reformers, overhauled compressors and led emergency response on live plants.</p>
        <p>We train operators, technicians and engineers for Pakistan's fertilizer, oil &amp; gas, refining, power and EPC sectors, and prepare skilled workers for deployment in the GCC.</p>
        <p class="small muted">FFC backing statement and logo use to be confirmed as approved by FFC.</p></div>
      <div class="ph" style="min-height:280px">Training photo — supplied by OLIVE TS<br>(WebP, compressed)</div>
    </div></section>
    <section class="block alt"><div class="wrap"><h2>Accreditation &amp; certification</h2>${accreditations()}</div></section>
    <section class="block"><div class="wrap"><h2>Our clients</h2>${clientLogos()}</div></section>
    <section class="block alt"><div class="wrap"><h2>Case studies</h2><div class="grid-3">${cases.map(c => `<article class="card"><span class="tag">${esc(c[0])}</span><p style="margin-top:10px">${esc(c[1])}</p><p class="small" style="margin:0"><b>Result:</b> ${esc(c[2])}</p></article>`).join('')}</div>
      <p class="small muted" style="margin-top:12px">Illustrative case studies — replace with approved client case studies.</p></div></section>
    <section class="block"><div class="wrap"><h2>Gallery</h2><div class="grid-3">${Store.db.gallery.length
      ? Store.db.gallery.map(g => `<figure class="gallery-item"><img src="${esc(g.src)}" alt="${esc(g.caption)}" loading="lazy"><figcaption class="small muted">${esc(g.caption)}</figcaption></figure>`).join('')
      : ['Confined space rescue drill', 'Compressor overhaul workshop', 'Live fire training', 'Control room simulator', 'Rigging practical', 'Certificate ceremony'].map(t => `<div class="ph" role="img" aria-label="${t} (photo placeholder)">${t}</div>`).join('')}</div></div></section>
    ${ctaBand()}`;
  });

  // ---------- DOWNLOADS (FR-14) ----------
  route('/downloads', main => {
    setMeta('Downloads', 'Download the OLIVE Academy brochure, Annual Training Calendar and course outlines.');
    const items = [
      ['Annual Training Calendar 2027', 'All 145 public sessions with dates, cities and fees.', '#/calendar?view=list&print=1', 'calendar'],
      ['Course catalogue', 'All 100 courses with duration, level, fee and certification.', '#/catalogue-print', 'catalogue'],
      ['Corporate brochure', 'OLIVE Academy capabilities, accreditation and clients.', 'files/olive-academy-brochure.pdf', 'brochure'],
      ['Course outlines', 'Detailed outline for each course — open any course and choose "Download outline".', '#/courses', 'outlines']
    ];
    main.innerHTML = pageHead('Downloads', 'Brochure, annual calendar and course outlines as PDFs.', [['Downloads']]) +
      `<section class="block"><div class="wrap"><div class="grid-2">${items.map((it, i) => `<article class="card"><h3>${esc(it[0])}</h3><p class="muted small">${esc(it[1])}</p><button class="btn" data-dl="${i}">Download</button></article>`).join('')}</div></div></section>`;
    $$('[data-dl]').forEach(b => b.addEventListener('click', () => {
      const it = items[+b.dataset.dl];
      const m = modal(`<h3>Download: ${esc(it[0])}</h3><p class="small muted">Leave your email to receive course updates (optional).</p>
        <form id="dl-f"><div class="field"><label for="dl-email">Email (optional)</label><input id="dl-email" type="email" autocomplete="email"></div>
        <label class="check small" style="margin-bottom:12px"><input type="checkbox" id="dl-ok"> Send me monthly course announcements.</label>
        <div class="btn-row"><button class="btn gold" type="submit">Download</button><button class="btn ghost" type="button" id="dl-skip">Skip and download</button></div></form>`);
      const go = () => { m.close(); Store.track('file_download', { file: it[3] }); if (it[2].indexOf('#') === 0) location.hash = it[2]; else window.open(it[2], '_blank'); };
      $('#dl-f', m.el).addEventListener('submit', e => {
        e.preventDefault();
        const email = $('#dl-email', m.el).value.trim();
        if (email) { if (!$('#dl-email', m.el).checkValidity()) { $('#dl-email', m.el).reportValidity(); return; } Store.db.downloads.unshift({ email: email, file: it[0], optIn: $('#dl-ok', m.el).checked, at: new Date().toISOString() }); Store.createLead('download', { email: email, course: it[0], optIn: $('#dl-ok', m.el).checked }); }
        go();
      });
      $('#dl-skip', m.el).addEventListener('click', go);
    }));
  });

  // ---------- CONTACT (FR-15) ----------
  route('/contact', main => {
    const st = settings();
    setMeta('Contact OLIVE Academy', 'Call, email or WhatsApp OLIVE Academy, or send an enquiry.');
    main.innerHTML = pageHead('Contact us', 'Talk to our training coordinators about courses, bookings, in-house programmes or certificates.', [['Contact']]) + `
    <section class="block"><div class="wrap layout-side">
      <div id="ct-wrap"><form id="ct" novalidate class="card">
        <h2>Send an enquiry</h2>
        <div class="row-2">
          <div class="field"><label class="req" for="name">Name</label><input id="name" name="name" required autocomplete="name"></div>
          <div class="field"><label for="company">Company</label><input id="company" name="company" autocomplete="organization"></div>
          <div class="field"><label class="req" for="email">Email</label><input id="email" name="email" type="email" required autocomplete="email"></div>
          <div class="field"><label class="req" for="phone">Phone / WhatsApp</label><input id="phone" name="phone" type="tel" required autocomplete="tel"></div>
        </div>
        <div class="field"><label for="topic">Topic</label><select id="topic" name="topic"><option>Course information</option><option>Booking or payment</option><option>In-house training</option><option>Certificate</option><option>GCC track / placement</option><option>Other</option></select></div>
        <div class="field"><label class="req" for="message">Message</label><textarea id="message" name="message" required></textarea></div>
        ${formBits()}
        <button class="btn gold" type="submit">Send enquiry</button>
      </form></div>
      <aside>
        <div class="card" style="margin-bottom:16px"><h3>OLIVE TS Training Services</h3>
          <dl class="facts small"><dt>Address</dt><dd>${esc(st.address)}</dd><dt>Phone</dt><dd><a href="tel:${esc(st.phone.replace(/\s/g, ''))}">${esc(st.phone)}</a></dd><dt>Email</dt><dd><a href="mailto:${esc(st.email)}">${esc(st.email)}</a></dd><dt>Hours</dt><dd>Mon–Sat, 9:00–17:30</dd></dl>
          <a class="btn wa" style="width:100%;margin-top:14px" href="${waLink()}" target="_blank" rel="noopener" data-wa>Talk on WhatsApp</a></div>
        <div class="ph" style="min-height:220px">Map — Google Maps embed loads on the live site<br><a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(st.address)}" target="_blank" rel="noopener">Open in Google Maps</a></div>
      </aside>
    </div></section>`;
    bindForm($('#ct'), data => {
      delete data.website; delete data.consent;
      const lead = Store.createLead('contact', data);
      $('#ct-wrap').innerHTML = successBox('Message sent — reference ' + lead.ref, '<p>Thank you. A training coordinator will reply within one working day.</p>');
      $('#success').focus();
    });
  });

  // ---------- BLOG (FR-23) ----------
  function postCard(pst) {
    return `<article class="card"><span class="tag">${esc(pst.tag)}</span><h3 style="margin-top:10px"><a href="#/blog/${pst.slug}">${esc(pst.title)}</a></h3><p class="small muted" style="margin:0">${fmtDate(pst.date)}</p></article>`;
  }
  route('/blog', main => {
    setMeta('News & articles', 'HSE articles, training news and announcements from OLIVE Academy.');
    main.innerHTML = pageHead('News & articles', 'HSE insights, training photos and announcements.', [['News']]) + `<section class="block"><div class="wrap grid-3">${Store.db.posts.map(postCard).join('')}</div></section>`;
  });
  route('/blog/:slug', (main, p) => {
    const pst = Store.db.posts.find(x => x.slug === p.slug);
    if (!pst) return notFound(main);
    setMeta(pst.title, pst.body[0]);
    setLd({ '@context': 'https://schema.org', '@type': 'Article', headline: pst.title, datePublished: pst.date, publisher: { '@type': 'Organization', name: 'OLIVE TS Training Services' } });
    main.innerHTML = pageHead(pst.title, fmtDate(pst.date) + ' · ' + esc(pst.tag), [['News', '#/blog'], [pst.tag]]) + `<section class="block"><div class="wrap" style="max-width:760px">
      ${pst.body.map(b => '<p>' + esc(b) + '</p>').join('')}
      <p class="small">Share: <a href="https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(location.href)}" target="_blank" rel="noopener">LinkedIn</a> · <a href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(location.href)}" target="_blank" rel="noopener">Facebook</a></p>
      <p><a class="btn" href="#/courses">Browse courses</a></p></div></section>`;
  });

  // ---------- POLICIES ----------
  const POLICIES = {
    privacy: ['Privacy policy', ['We collect personal data (name, CNIC, phone, email, CV) only to deliver training, issue and verify certificates, and — for GCC track candidates who consent — for job placement through OLIVE TS Manpower Services.', 'Data is stored on secured servers over HTTPS, accessible only to authorised staff, and retained as required by the OLIVE TS IMS (ISO 9001) for training records.', 'Card payments are processed by the payment gateway; we never store card details.', 'Certificate verification shows only name, course, dates and validity.', 'To access, correct or delete your data, email ' + 'training@olivets.com.pk.']],
    refunds: ['Refund & cancellation policy', ['Cancellations 10 or more working days before the course start: full refund less bank charges.', 'Cancellations 5–9 working days before: 50% refund or free transfer to a later session.', 'Less than 5 working days or no-show: no refund; a substitute participant may attend at no cost.', 'If OLIVE TS cancels or reschedules a session, you may transfer or receive a full refund.']],
    terms: ['Booking terms', ['A seat is confirmed once payment is received, or for approved corporate clients, on receipt of a purchase order.', 'Fees exclude applicable sales tax on services. Invoices show OLIVE TS NTN/STRN and, where provided, the client\'s NTN/STRN.', 'Participants must bring original CNIC and required PPE. Certificates are issued subject to attendance and assessment.', 'Bank transfer bookings are held for 48 hours pending verification.']]
  };
  route('/policies/:p', (main, p) => {
    const pol = POLICIES[p.p];
    if (!pol) return notFound(main);
    setMeta(pol[0]);
    main.innerHTML = pageHead(pol[0], 'Draft — to be replaced with the policy approved by OLIVE TS.', [[pol[0]]]) + `<section class="block"><div class="wrap" style="max-width:760px"><ul class="ticks">${pol[1].map(x => '<li>' + esc(x) + '</li>').join('')}</ul></div></section>`;
  });

  // ---------- layout wiring ----------
  function chrome() {
    const st = settings();
    $('#banner').textContent = st.banner || '';
    $('#banner').classList.toggle('hidden', !st.banner);
    $('#top-contacts').innerHTML = `<a href="tel:${esc(st.phone.replace(/\s/g, ''))}">${esc(st.phone)}</a><a href="mailto:${esc(st.email)}">${esc(st.email)}</a>`;
    ['#wa-float', '#wa-bar'].forEach(s => { $(s).href = waLink(); });
    $('#year').textContent = new Date().getFullYear();
  }
  function start() {
    chrome();
    Store.source();
    $('#menu-btn').addEventListener('click', () => { const n = $('#nav'); const o = n.classList.toggle('open'); $('#menu-btn').setAttribute('aria-expanded', String(o)); });
    $('.skip').addEventListener('click', e => { e.preventDefault(); $('#main').focus(); });
    ['#wa-float', '#wa-bar'].forEach(s => $(s).addEventListener('click', () => Store.track('whatsapp_click', { page: parseHash().path, placement: s })));
    const nl = $('#newsletter');
    nl.addEventListener('submit', e => {
      e.preventDefault();
      if (!nl.checkValidity()) { nl.reportValidity(); return; }
      Store.createLead('newsletter', { email: $('#nl-email').value.trim() });
      $('#nl-msg').textContent = 'Subscribed. Thank you!'; nl.reset();
    });
    window.addEventListener('hashchange', render);
    render();
  }
  document.addEventListener('DOMContentLoaded', start);

  return { route, render, chrome, esc, money, fmtDate, dateRange, catName, fmtLabel, plural, pageHead, modal, $, $$, parseD, iso, D };
})();
