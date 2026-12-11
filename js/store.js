/* OLIVE Academy — data layer.
   In this prototype all data lives in the browser (localStorage) so the site
   runs without a server. Every function here maps to one backend endpoint in
   production (see README.md): swap the bodies for fetch() calls and the pages
   keep working unchanged. */
var Store = (function () {
  'use strict';
  var KEY = 'ota_db_v1';
  var db;
  // Original seed lists, kept so "Reset demo data" can restore them.
  var SEED = JSON.parse(JSON.stringify({ categories: window.OTA_DATA.categories, clients: window.OTA_DATA.clients }));

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function seed() {
    var D = window.OTA_DATA;
    return {
      courses: clone(D.courses), sessions: clone(D.sessions), trainers: clone(D.trainers),
      certificates: clone(D.certificates), accounts: clone(D.accounts), posts: clone(D.posts),
      bookings: [], leads: [], outbox: [], downloads: [],
      categories: clone(SEED.categories), clients: SEED.clients.map(function (n) { return { name: n, logo: '' }; }),
      gallery: [], uploads: [],
      settings: {
        whatsapp: '923000000000', phone: '+92 300 0000000', email: 'training@olivets.com.pk',
        address: 'OLIVE TS Training Services, Lahore, Pakistan (address to be supplied)',
        taxRate: 16, banner: 'Annual Training Calendar 2027 is live — 145 sessions, 100 courses.',
        bank: 'Bank: [to be supplied] · Account title: OLIVE TS Training Services · IBAN: PK00 XXXX 0000 0000 0000 0000'
      },
      seq: { booking: 1000, lead: 5000, invoice: 300, cert: 5400 }
    };
  }
  // Returns false when the browser refuses to store the data (blocked, or storage full).
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(db)); return true; }
    catch (e) { console.warn('Could not save', e); return false; }
  }
  function load() {
    try { db = JSON.parse(localStorage.getItem(KEY)); } catch (e) { db = null; }
    if (!db || !db.courses) { db = seed(); save(); }
    // Bring data saved by earlier versions up to date.
    if (!db.categories) db.categories = clone(SEED.categories);
    if (!db.clients) db.clients = SEED.clients.map(function (n) { return { name: n, logo: '' }; });
    if (!db.gallery) db.gallery = [];
    if (!db.uploads) db.uploads = [];
  }
  function restore(json) { db = JSON.parse(json); }
  function storageUsed() { try { return JSON.stringify(db).length; } catch (e) { return 0; } }
  function cities() {
    var set = {};
    db.sessions.forEach(function (s) { if (s.city) set[s.city] = 1; });
    db.courses.forEach(function (c) { (c.cities || []).forEach(function (x) { if (x) set[x] = 1; }); });
    return Object.keys(set).sort();
  }
  function reset() { db = seed(); save(); }
  function now() { return new Date().toISOString(); }

  // ---- Lead source attribution (Google, LinkedIn, WhatsApp, Facebook, direct) ----
  var srcCache = null;
  function source() {
    var s = srcCache;
    try { s = s || sessionStorage.getItem('ota_src'); } catch (e) { /* storage blocked */ }
    if (s) return (srcCache = s);
    var q = new URLSearchParams(location.search);
    var utm = (q.get('utm_source') || '').toLowerCase();
    var ref = (document.referrer || '').toLowerCase();
    var map = ['google', 'linkedin', 'whatsapp', 'facebook', 'instagram', 'bing'];
    s = 'direct';
    for (var i = 0; i < map.length; i++) if (utm.indexOf(map[i]) >= 0 || ref.indexOf(map[i]) >= 0) { s = map[i]; break; }
    if (s === 'direct' && utm) s = utm;
    try { sessionStorage.setItem('ota_src', s); } catch (e) { /* storage blocked */ }
    return (srcCache = s);
  }

  // ---- Analytics hook: GA4 / Meta Pixel read from dataLayer in production ----
  function track(event, params) {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push(Object.assign({ event: event }, params || {}));
    if (window.gtag) window.gtag('event', event, params || {});
    if (window.fbq) window.fbq('trackCustom', event, params || {});
  }

  // ---- Reads ----
  function courses() { return db.courses; }
  function course(key) { return db.courses.find(function (c) { return c.id === key || c.slug === key; }); }
  function session(id) { return db.sessions.find(function (s) { return s.id === id; }); }
  function sessionsFor(courseId, fromToday) {
    var t = today();
    return db.sessions.filter(function (s) { return s.courseId === courseId && (!fromToday || s.start >= t) && s.status !== 'cancelled'; })
      .sort(function (a, b) { return a.start < b.start ? -1 : 1; });
  }
  function upcoming(n) {
    var t = today();
    return db.sessions.filter(function (s) { return s.start >= t && s.status !== 'cancelled'; })
      .sort(function (a, b) { return a.start < b.start ? -1 : 1; }).slice(0, n || 1e9);
  }
  function trainer(id) { return db.trainers.find(function (t) { return t.id === id; }); }
  function seatsLeft(s) { return Math.max(0, s.seats - s.booked); }
  function today() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

  function matchAccount(company) {
    if (!company) return null;
    var c = company.toLowerCase();
    return db.accounts.find(function (a) {
      return a.company.toLowerCase() === c || a.aliases.some(function (al) { return c.indexOf(al) >= 0; });
    }) || null;
  }

  // ---- Notifications (email via sending service, WhatsApp Business API) ----
  function notify(channel, to, subject, body) {
    db.outbox.unshift({ id: 'M' + Date.now() + Math.floor(Math.random() * 1000), channel: channel, to: to, subject: subject, body: body, at: now() });
  }

  // ---- CRM: every enquiry becomes a lead ----
  function createLead(type, data) {
    var acct = matchAccount(data.company);
    var lead = {
      ref: 'L-' + (++db.seq.lead), type: type, status: 'New', source: source(),
      company: data.company || '', contact: data.name || '', email: data.email || '', phone: data.phone || '',
      course: data.course || '', data: data, account: acct ? acct.company : null,
      owner: acct ? acct.poc : 'BD team (unassigned)', createdAt: now(), history: [{ at: now(), note: 'Lead created from website (' + type + ')' }]
    };
    db.leads.unshift(lead);
    var team = type === 'gcc' ? 'manpower@olivets.com.pk (Manpower Services)' : 'bd@olivets.com.pk (BD team)';
    notify('email', team, 'New website lead ' + lead.ref + ' — ' + type,
      [lead.company, lead.contact, lead.phone, lead.course].filter(Boolean).join(' · ') + (acct ? ' · Existing account → ' + acct.poc : ''));
    if (lead.email) notify('email', lead.email, 'We have received your request (' + lead.ref + ')', 'Thank you. Our team will contact you within one working day.');
    save();
    track('generate_lead', { lead_type: type, source: lead.source });
    return lead;
  }

  // ---- Bookings ----
  function createBooking(b) {
    var s = session(b.sessionId);
    if (!s) throw new Error('Session not found');
    if (seatsLeft(s) < b.seats) throw new Error('Only ' + seatsLeft(s) + ' seat(s) left on this session.');
    var c = course(s.courseId);
    var sub = c.fee * b.seats;
    var tax = Math.round(sub * db.settings.taxRate / 100);
    var statusByMethod = { card: 'Paid', jazzcash: 'Paid', easypaisa: 'Paid', bank: 'Awaiting verification', paylater: 'Invoiced (pay later)' };
    var booking = Object.assign({}, b, {
      ref: 'B-' + (++db.seq.booking), invoiceNo: 'INV-2027-' + String(++db.seq.invoice).padStart(5, '0'),
      courseId: c.id, courseTitle: c.title, start: s.start, city: s.city, venue: s.venue,
      unitFee: c.fee, subtotal: sub, taxRate: db.settings.taxRate, tax: tax, total: sub + tax,
      paymentStatus: statusByMethod[b.method] || 'Pending', source: source(), createdAt: now()
    });
    s.booked += b.seats;
    db.bookings.unshift(booking);
    var to = b.contact.email;
    notify('email', to, 'Booking confirmed ' + booking.ref + ': ' + c.title, b.seats + ' seat(s), ' + s.start + ', ' + s.venue + '. Invoice ' + booking.invoiceNo + ' attached.');
    notify('whatsapp', b.contact.phone, 'Booking confirmation', 'OLIVE Academy: ' + booking.ref + ' confirmed for ' + c.title + ' on ' + s.start + ' in ' + s.city + '.');
    notify('whatsapp', b.contact.phone, 'Reminder scheduled (3 days before)', 'Reminder queued for ' + s.start);
    if (b.type === 'corporate') createLead('corporate-booking', { company: b.company.name, name: b.contact.name, email: b.contact.email, phone: b.contact.phone, course: c.title, seats: b.seats, booking: booking.ref, po: b.company.po });
    save();
    track('purchase', { transaction_id: booking.ref, value: booking.total, currency: 'PKR', items: [{ item_id: c.code, item_name: c.title, quantity: b.seats }] });
    return booking;
  }
  function booking(ref) { return db.bookings.find(function (b) { return b.ref === ref; }); }

  function verify(no) {
    no = (no || '').trim().toUpperCase();
    return db.certificates.find(function (c) { return c.no.toUpperCase() === no; }) || null;
  }

  // ---- Admin writes ----
  function upsert(list, key, item) {
    var arr = db[list];
    var i = arr.findIndex(function (x) { return x[key] === item[key]; });
    if (i >= 0) arr[i] = item; else arr.unshift(item);
    save();
  }
  function remove(list, key, val) { db[list] = db[list].filter(function (x) { return x[key] !== val; }); save(); }
  function nextId(prefix, list) {
    var max = 0;
    db[list].forEach(function (x) { var n = parseInt(String(x.id).replace(/\D/g, ''), 10); if (n > max) max = n; });
    return prefix + String(max + 1).padStart(3, '0');
  }
  function nextCertNo() { return 'OTS-' + new Date().getFullYear() + '-' + String(++db.seq.cert).padStart(6, '0'); }

  load();
  // Pages read categories and cities from OTA_DATA; point those at the live data
  // so uploads (new categories, new cities) show on the website straight away.
  Object.defineProperty(window.OTA_DATA, 'categories', { get: function () { return db.categories; }, configurable: true });
  Object.defineProperty(window.OTA_DATA, 'cities', { get: cities, configurable: true });
  return {
    get db() { return db; }, save: save, reset: reset, restore: restore, storageUsed: storageUsed, cities: cities, track: track, source: source,
    courses: courses, course: course, session: session, sessionsFor: sessionsFor, upcoming: upcoming,
    trainer: trainer, seatsLeft: seatsLeft, today: today, matchAccount: matchAccount,
    createLead: createLead, createBooking: createBooking, booking: booking, verify: verify, notify: notify,
    upsert: upsert, remove: remove, nextId: nextId, nextCertNo: nextCertNo
  };
})();
