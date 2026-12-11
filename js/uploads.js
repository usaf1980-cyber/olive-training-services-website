/* OLIVE Academy — Admin → Upload documents.
   Staff upload Excel (.xlsx/.xls) or CSV files and photos; the website updates as soon as
   they click Apply. Each upload is previewed row by row first, and nothing changes until
   Apply. Column names are matched flexibly, so the existing Annual Training Calendar and
   course master list sheets can be uploaded with little or no reformatting. */
window.AdminUploads = (function () {
  'use strict';
  const { esc, fmtDate, $, $$ } = App;
  const db = () => Store.db;

  // ---------- small helpers ----------
  const pad = n => String(n).padStart(2, '0');
  const pad3 = n => String(n).padStart(3, '0');
  const norm = s => String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]/g, '');
  const str = v => (v == null ? '' : String(v).trim());
  const has = v => str(v) !== '';
  function num(v) { if (typeof v === 'number') return v; const s = str(v).replace(/[^0-9.]/g, ''); return s ? +s : NaN; }
  function list(v, commas) { return has(v) ? str(v).split(commas ? /[;,\n|•]+/ : /[;\n|•]+/).map(x => x.trim()).filter(Boolean) : []; }
  function maxNum(arr) { let m = 0; arr.forEach(x => { const n = parseInt(String(x.id).replace(/\D/g, ''), 10); if (n > m) m = n; }); return m; }
  function slugify(s) { return s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
  function uniqueSlug(title, taken) { const base = slugify(title) || 'course'; let s = base, n = 2; while (taken.has(s)) s = base + '-' + n++; taken.add(s); return s; }
  function level(v) { const s = norm(v); if (/^(f|b|intro|entry)/.test(s)) return 'Foundation'; if (/^i/.test(s)) return 'Intermediate'; if (/^(a|e|senior)/.test(s)) return 'Advanced'; return ''; }
  function formats(v) {
    const out = [];
    list(v, true).forEach(x => { const s = norm(x); if (/public|open/.test(s)) out.push('public'); else if (/inhouse|onsite|site|closed|corporate/.test(s)) out.push('in-house'); else if (/online|virtual|elearn|blended/.test(s)) out.push('online'); });
    return Array.from(new Set(out));
  }
  const item = (row, status, label, detail, msg) => ({ row: row, status: status, label: label, detail: detail || '', msg: msg || '' });

  // ---------- dates: Excel serials, 2027-01-05, 05/01/2027 (day first), 5 Jan 2027, Jan 5 2027, 5-7 Jan 2027 ----------
  const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  function mk(y, m, d) { if (!(y > 1900 && y < 2200 && m >= 1 && m <= 12 && d >= 1 && d <= 31)) return ''; const dt = new Date(y, m - 1, d); return dt.getMonth() === m - 1 ? y + '-' + pad(m) + '-' + pad(d) : ''; }
  const yr = s => { const y = +s; return y < 100 ? 2000 + y : y; };
  const mon = s => MON[String(s).slice(0, 3).toLowerCase()] || 0;
  function toDate(v) {
    if (v == null || v === '') return '';
    if (v instanceof Date && !isNaN(v)) return mk(v.getFullYear(), v.getMonth() + 1, v.getDate());
    if (typeof v === 'number') { if (v > 20000 && v < 80000) { const d = new Date(Math.round((v - 25569) * 864e5)); return mk(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()); } return ''; }
    const s = str(v).replace(/^(mon|tue|wed|thu|fri|sat|sun)[a-z]*,?\s+/i, '').replace(/(\d)(st|nd|rd|th)\b/gi, '$1');
    let m;
    if (/^\d{5}(\.\d+)?$/.test(s)) return toDate(+s);
    if ((m = s.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/))) return mk(+m[1], +m[2], +m[3]);
    if ((m = s.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2,4})$/))) return mk(yr(m[3]), +m[2], +m[1]);
    if ((m = s.match(/^(\d{1,2})[\s\-\/.]*([A-Za-z]{3,})[\s\-\/.,]*(\d{2,4})$/))) return mk(yr(m[3]), mon(m[2]), +m[1]);
    if ((m = s.match(/^([A-Za-z]{3,})[\s\-.]*(\d{1,2}),?[\s\-]*(\d{2,4})$/))) return mk(yr(m[3]), mon(m[1]), +m[2]);
    return '';
  }
  function dateRange(v) {
    if (typeof v === 'number' || v instanceof Date) return { start: toDate(v), end: '' };
    const s = str(v).replace(/(\d)(st|nd|rd|th)\b/gi, '$1');
    if (!s) return { start: '', end: '' };
    let m = s.match(/^(\d{1,2})\s*(?:-|–|to)\s*(\d{1,2})[\s\-\/.]*([A-Za-z]{3,})[\s\-\/.,]*(\d{2,4})$/i);
    if (m) return { start: mk(yr(m[4]), mon(m[3]), +m[1]), end: mk(yr(m[4]), mon(m[3]), +m[2]) };
    const parts = s.split(/\s+(?:-|–|to)\s+|\s*–\s*/i);
    if (parts.length === 2) return { start: toDate(parts[0]), end: toDate(parts[1]) };
    return { start: toDate(s), end: '' };
  }
  function diffDays(a, b) { const p = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); }; return Math.round((p(b) - p(a)) / 864e5); }
  function addDays(iso, n) { const [y, m, d] = iso.split('-').map(Number); const dt = new Date(y, m - 1, d + n); return mk(dt.getFullYear(), dt.getMonth() + 1, dt.getDate()); }
  function addYears(iso, n) { const [y, m, d] = iso.split('-').map(Number); return mk(y + n, m, d) || mk(y + n, m, d - 1); }

  // ---------- reading files ----------
  function parseCSV(text) {
    text = text.replace(/^﻿/, '');
    const first = text.split(/\r?\n/)[0] || '';
    const delim = (first.split(';').length > first.split(',').length) ? ';' : (first.split('\t').length > first.split(',').length ? '\t' : ',');
    const rows = []; let row = [], f = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += ch; }
      else if (ch === '"') q = true;
      else if (ch === delim) { row.push(f); f = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
      else f += ch;
    }
    if (f || row.length) { row.push(f); rows.push(row); }
    return rows;
  }
  function loadXLSX() {
    return new Promise((res, rej) => {
      if (window.XLSX) return res(window.XLSX);
      const s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
      s.onload = () => res(window.XLSX);
      s.onerror = () => rej(new Error('Could not load the Excel reader (no internet connection?). Save the sheet as CSV in Excel (File → Save As → CSV) and upload that instead.'));
      document.head.appendChild(s);
    });
  }
  async function readSheets(file) {
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    if (ext === 'csv' || ext === 'txt') return [{ name: file.name, rows: parseCSV(await file.text()) }];
    if (['xlsx', 'xls', 'xlsm', 'ods'].indexOf(ext) >= 0) {
      const X = await loadXLSX();
      const wb = X.read(await file.arrayBuffer(), { type: 'array' });
      return wb.SheetNames.map(n => ({ name: n, rows: X.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: '', raw: true, blankrows: false }) }));
    }
    throw new Error('".' + ext + '" files cannot be read. Upload an Excel file (.xlsx or .xls) or a CSV file. PDF and Word documents need to be copied into the Excel template first.');
  }
  // Finds the header row (it does not have to be row 1) and maps columns to fields by name.
  function toObjects(rows, spec) {
    const alias = {};
    Object.keys(spec.fields).forEach(k => spec.fields[k].forEach(a => { if (!alias[norm(a)]) alias[norm(a)] = k; }));
    let hi = -1, best = 0;
    for (let i = 0; i < Math.min(rows.length, 20); i++) {
      const hits = new Set(rows[i].map(c => alias[norm(c)]).filter(Boolean)).size;
      if (hits > best) { best = hits; hi = i; }
    }
    if (best < 2) return { error: 'No header row found. The sheet needs a row of column names such as: ' + spec.columns.join(', ') + '.' };
    const keys = []; const used = new Set();
    rows[hi].forEach(c => { const k = alias[norm(c)]; if (k && !used.has(k)) { keys.push(k); used.add(k); } else keys.push(null); });
    const out = [];
    for (let i = hi + 1; i < rows.length; i++) {
      const r = rows[i];
      if (!r.some(c => str(c))) continue;
      const o = { _row: i + 1 };
      keys.forEach((k, j) => { if (k) o[k] = typeof r[j] === 'string' ? r[j].trim() : r[j]; });
      out.push(o);
    }
    return {
      rows: out, headerRow: hi + 1,
      mapped: rows[hi].map((c, j) => keys[j] ? str(c) : null).filter(Boolean),
      ignored: rows[hi].filter((c, j) => str(c) && !keys[j]).map(str)
    };
  }

  // ---------- lookups ----------
  function findCourse(code, title, extra) {
    const pool = db().courses.concat(extra || []);
    if (has(code)) { const c = pool.find(x => norm(x.code) === norm(code)); if (c) return c; }
    if (has(title)) {
      const t = norm(title);
      const c = pool.find(x => norm(x.title) === t); if (c) return c;
      if (t.length > 8) { const cands = pool.filter(x => norm(x.title).indexOf(t) >= 0 || t.indexOf(norm(x.title)) >= 0); if (cands.length === 1) return cands[0]; }
    }
    return null;
  }
  function cleanName(s) { return norm(String(s).replace(/\(.*?\)/g, '').replace(/^\s*(engr|dr|mr|mrs|ms|brig|prof|capt|col|maj)\.?\s+/i, '')); }
  function findTrainer(name) {
    if (!has(name)) return null;
    const n = cleanName(name); if (!n) return null;
    return db().trainers.find(t => cleanName(t.name) === n) || db().trainers.find(t => n.length > 4 && cleanName(t.name).indexOf(n) >= 0) || null;
  }
  function catResolver() {
    const pending = [];
    return {
      pending: pending,
      find(v, create) {
        if (!has(v)) return null;
        const n = norm(v); const pool = db().categories.concat(pending);
        let c = pool.find(x => norm(x.id) === n || norm(x.name) === n) || pool.find(x => n.length > 2 && (norm(x.name).indexOf(n) >= 0 || n.indexOf(norm(x.name)) >= 0));
        if (c) return { cat: c, created: false };
        if (!create) return null;
        let id = slugify(str(v)).split('-').map(w => w[0]).join('').slice(0, 6) || 'cat';
        const base = id; let k = 2; while (pool.some(x => x.id === id)) id = base + k++;
        c = { id: id, name: str(v) }; pending.push(c);
        return { cat: c, created: true };
      }
    };
  }
  const trainerName = id => { const t = Store.trainer(id); return t ? t.name : ''; };

  // ---------- the uploadable documents ----------
  const SPECS = {
    sessions: {
      label: 'Training calendar', link: '#/calendar', file: 'training-calendar',
      desc: 'Annual Training Calendar: one row per public session. Updates the calendar, course dates, seats and the "Upcoming courses" strip on the home page.',
      required: 'course code or course title, start date',
      columns: ['course_code', 'course_title', 'start_date', 'end_date', 'days', 'city', 'venue', 'seats', 'trainer', 'status', 'fee'],
      fields: {
        code: ['course_code', 'code', 'coursecode', 'courseref', 'ref'], course: ['course_title', 'course', 'title', 'coursename', 'training', 'programme', 'program', 'trainingtitle'],
        start: ['start_date', 'start', 'date', 'dates', 'from', 'fromdate', 'commencement', 'sessiondate'], end: ['end_date', 'end', 'to', 'todate'],
        days: ['days', 'duration', 'durationdays', 'noofdays'], city: ['city', 'location', 'place'], venue: ['venue', 'address', 'trainingvenue'],
        seats: ['seats', 'capacity', 'totalseats', 'noofseats', 'maxparticipants', 'seatsoffered'], booked: ['booked', 'seatsbooked', 'enrolled', 'registered'],
        trainer: ['trainer', 'instructor', 'faculty', 'facilitator', 'trainername'], status: ['status'], fee: ['fee', 'fees', 'price', 'feepkr', 'feeperparticipant', 'cost'],
        category: ['category', 'discipline']
      },
      sample: [['HSE-03', 'Confined Space Entry & Rescue', '2027-02-08', '2027-02-10', 3, 'Lahore', 'OLIVE TS Training Centre, Lahore', 20, 'Imran Shah', 'scheduled', ''],
        ['', 'Basic Fire Fighting', '15/03/2027', '', 2, 'Sadiqabad', '', 16, '', 'scheduled', '']],
      modes: ['merge', 'replace'],
      current: () => db().sessions.slice().sort((a, b) => a.start < b.start ? -1 : 1).map(s => { const c = Store.course(s.courseId) || {}; return [c.code, c.title, s.start, addDays(s.start, Math.max(0, s.days - 1)), s.days, s.city, s.venue, s.seats, trainerName(s.trainerId), s.status, c.fee]; }),
      plan: planSessions
    },
    courses: {
      label: 'Course master list', link: '#/courses', file: 'course-master-list',
      desc: 'All courses with category, duration, fee, certification and outline. Updates the catalogue, course pages, outlines and fees. Existing courses are matched by code (or exact title); blank cells keep the current value.',
      required: 'title',
      columns: ['code', 'title', 'category', 'level', 'days', 'fee', 'formats', 'cities', 'certification', 'trainer', 'summary', 'objectives', 'outline', 'audience', 'prerequisites', 'validity_years'],
      fields: {
        code: ['code', 'coursecode', 'ref'], title: ['title', 'course', 'coursetitle', 'coursename', 'name', 'training'],
        category: ['category', 'discipline', 'department', 'area', 'stream'], level: ['level'], days: ['days', 'duration', 'durationdays', 'noofdays'],
        fee: ['fee', 'fees', 'price', 'feepkr', 'feeperparticipant', 'cost'], formats: ['formats', 'format', 'mode', 'delivery', 'deliverymode'],
        cities: ['cities', 'city', 'locations', 'location'], cert: ['certification', 'cert', 'certificationbody', 'certifiedby', 'accreditation', 'awardingbody'],
        trainer: ['trainer', 'instructor', 'faculty', 'leadtrainer'], summary: ['summary', 'description', 'overview', 'about'],
        objectives: ['objectives', 'learningobjectives', 'outcomes', 'learningoutcomes'], outline: ['outline', 'contents', 'modules', 'coursecontents', 'coursecontent', 'topics'],
        audience: ['audience', 'targetaudience', 'whoshouldattend', 'participants'], prerequisites: ['prerequisites', 'prerequisite', 'requirements', 'entryrequirements'],
        validity: ['validity_years', 'validityyears', 'validity', 'certificatevalidity']
      },
      sample: [['HSE-11', 'Defensive Driving', 'HSE & Workplace Safety', 'Foundation', 1, 25000, 'public; in-house', 'Lahore; Karachi', 'OLIVE TS / NAVTTC', 'Imran Shah', 'Practical defensive driving for site drivers.', 'Recognise road hazards; Apply defensive driving techniques', 'Introduction; Vehicle checks; Hazard perception; Practical drive', 'Drivers and transport supervisors', 'Valid driving licence', 2]],
      modes: ['merge'],
      current: () => db().courses.map(c => [c.code, c.title, App.catName(c.category), c.level, c.days, c.fee, c.formats.join('; '), c.cities.join('; '), c.cert, trainerName(c.trainerId), c.summary, c.objectives.join('; '), c.outline.join('; '), c.audience, c.prerequisites, c.validityYears || 0]),
      plan: planCourses
    },
    trainers: {
      label: 'Trainers', link: '#/trainers', file: 'trainers',
      desc: 'Trainer profiles: designation, years of plant experience, disciplines, qualifications and the courses each one teaches. Updates the trainers page and the trainer shown on each course.',
      required: 'name',
      columns: ['name', 'title', 'years_experience', 'disciplines', 'qualifications', 'courses_taught'],
      fields: {
        name: ['name', 'trainername', 'fullname', 'trainer'], title: ['title', 'designation', 'position', 'role', 'jobtitle'],
        years: ['years_experience', 'yearsexperience', 'years', 'experience', 'yearsofexperience', 'plantexperience', 'experienceyears'],
        disciplines: ['disciplines', 'discipline', 'categories', 'category', 'areas', 'expertise', 'specialisation', 'specialization', 'areasofexpertise'],
        quals: ['qualifications', 'qualification', 'certifications', 'credentials', 'education', 'profile'], courses: ['courses_taught', 'coursestaught', 'courses', 'coursecodes']
      },
      sample: [['Engr. Hamid Raza', 'Senior Trainer, Instrumentation', 21, 'Electrical & Instrumentation', 'B.Sc. Electrical Engineering; CompEx certified; DCS commissioning lead', 'EI-05; EI-07']],
      modes: ['merge'],
      current: () => db().trainers.map(t => [t.name, t.title, t.years, t.cats.map(App.catName).join('; '), t.quals.join('; '), db().courses.filter(c => c.trainerId === t.id).map(c => c.code).join('; ')]),
      plan: planTrainers
    },
    certificates: {
      label: 'Certificates (verification database)', link: '#/verify', file: 'certificates',
      desc: 'Past and new certificates. Updates the public certificate verification page. Blank certificate numbers are generated automatically; blank expiry dates are filled from the course validity.',
      required: 'name, course, date issued',
      columns: ['certificate_no', 'name', 'cnic_last4', 'course', 'date_issued', 'valid_until', 'company'],
      fields: {
        no: ['certificate_no', 'certificateno', 'certificatenumber', 'certno', 'certificate', 'serialno', 'serial', 'number', 'no', 'certificateid'],
        name: ['name', 'participant', 'participantname', 'fullname', 'traineename', 'candidate', 'candidatename'], cnic: ['cnic_last4', 'cniclast4', 'cnic', 'cnicno', 'idcard', 'nic'],
        course: ['course', 'coursetitle', 'coursename', 'training'], date: ['date_issued', 'dateissued', 'issuedate', 'date', 'issued', 'issuedon', 'completiondate', 'completedon'],
        expires: ['valid_until', 'validuntil', 'expires', 'expiry', 'expirydate', 'validtill', 'validupto'], company: ['company', 'organization', 'organisation', 'employer']
      },
      sample: [['OTS-2027-000101', 'Ali Raza', '4521', 'Working at Height', '2027-01-20', '2029-01-20', 'Sample Client Ltd.'], ['', 'Sara Khan', '8812', 'First Aid & CPR', '20/01/2027', '', '']],
      modes: ['merge', 'replace'],
      current: () => db().certificates.map(c => [c.no, c.name, c.cnicLast4, c.course, c.date, c.expires, c.company]),
      plan: planCertificates
    }
  };
  const MODE_TEXT = {
    merge: ['Add and update', 'Adds new rows and updates matching ones. Everything not in the file stays as it is.'],
    replace: ['Replace all', 'Makes the website match this file exactly: items not in the file are removed.']
  };

  function planSessions(rows, mode) {
    const items = [], out = [], newCourses = [], feeChanges = new Map(), cats = catResolver(), seen = new Set();
    const taken = new Set(db().courses.map(c => c.slug));
    let nextS = maxNum(db().sessions), nextC = maxNum(db().courses);
    rows.forEach(r => {
      const warn = [];
      let c = findCourse(r.code, r.course, newCourses);
      if (!c) {
        if (!has(r.course)) { items.push(item(r._row, 'error', str(r.code) || '(blank)', '', has(r.code) ? 'Course code "' + str(r.code) + '" not found, and no course title given' : 'No course code or title')); return; }
        const cr = cats.find(r.category, true); const cat = cr ? cr.cat : db().categories[0];
        nextC++;
        c = { id: 'C' + pad3(nextC), code: str(r.code) || cat.id.toUpperCase() + '-' + pad3(nextC), title: str(r.course), slug: uniqueSlug(str(r.course), taken), category: cat.id, level: 'Foundation', days: 1, fee: 0, formats: ['public', 'in-house'], cities: [], cert: 'OLIVE TS', trainerId: '', summary: str(r.course) + ' — practical training by OLIVE Academy.', objectives: [], outline: [], audience: '', prerequisites: '', validityYears: 0, _new: true };
        newCourses.push(c); warn.push('New course will be created: add its outline and details under Courses');
      }
      const rg = dateRange(r.start);
      const start = rg.start, end = rg.end || toDate(r.end);
      if (!start) { items.push(item(r._row, 'error', c.title, '', has(r.start) ? 'Start date not recognised: "' + str(r.start) + '"' : 'Start date missing')); return; }
      let days = num(r.days);
      if (!(days > 0)) days = end && end >= start ? diffDays(start, end) + 1 : c.days;
      days = Math.round(days);
      if (c._new && c.days < days) c.days = days;
      const city = has(r.city) ? str(r.city) : (c.cities[0] || 'Lahore');
      if (!has(r.city)) warn.push('No city: ' + city + ' used');
      const key = c.id + '|' + start + '|' + norm(city);
      if (seen.has(key)) { items.push(item(r._row, 'skip', c.title, fmtDate(start) + ' · ' + city, 'Same session appears twice in the file')); return; }
      seen.add(key);
      const ex = c._new ? null : db().sessions.find(s => s.courseId === c.id && s.start === start && norm(s.city) === norm(city));
      let seats = num(r.seats);
      if (!(seats > 0)) { seats = ex ? ex.seats : 20; warn.push('No seat count: ' + seats + ' used'); }
      const booked = has(r.booked) && num(r.booked) >= 0 ? num(r.booked) : (ex ? ex.booked : 0);
      if (seats < booked) { warn.push(booked + ' seats already booked, so capacity kept at ' + booked); seats = booked; }
      let trainerId = ex ? ex.trainerId : c.trainerId;
      if (has(r.trainer)) { const t = findTrainer(r.trainer); if (t) { trainerId = t.id; if (c._new && !c.trainerId) c.trainerId = t.id; } else warn.push('Trainer "' + str(r.trainer) + '" not found'); }
      const status = /cancel|postpon/i.test(str(r.status)) ? 'cancelled' : 'scheduled';
      const fee = num(r.fee);
      if (fee > 0) {
        if (c._new) c.fee = fee;
        else if (fee !== c.fee && !feeChanges.has(c.id)) { feeChanges.set(c.id, fee); warn.push('Course fee changes from ' + c.fee.toLocaleString() + ' to ' + fee.toLocaleString()); }
      }
      if (c._new && c.cities.indexOf(city) < 0) c.cities.push(city);
      out.push(Object.assign({}, ex || {}, {
        id: ex ? ex.id : 'S' + pad3(++nextS), courseId: c.id, start: start, days: days, city: city,
        venue: has(r.venue) ? str(r.venue) : (ex ? ex.venue : 'OLIVE TS Training Centre, ' + city),
        seats: seats, booked: booked, trainerId: trainerId, status: status
      }));
      items.push(item(r._row, ex ? 'update' : 'new', c.title, fmtDate(start) + ' · ' + city + ' · ' + seats + ' seats' + (status === 'cancelled' ? ' · cancelled' : ''), warn.join('; ')));
    });
    const keep = [];
    if (mode === 'replace') {
      const ids = new Set(out.map(s => s.id));
      db().sessions.forEach(s => {
        if (ids.has(s.id)) return;
        const c = Store.course(s.courseId);
        const booked = db().bookings.some(b => b.sessionId === s.id && b.paymentStatus !== 'Cancelled');
        if (booked) keep.push(s);
        items.push(item('—', booked ? 'keep' : 'remove', c ? c.title : s.courseId, fmtDate(s.start) + ' · ' + s.city, booked ? 'Not in the file but has online bookings, so it is kept' : 'Not in the file, so it will be removed'));
      });
    }
    return {
      items: items,
      commit() {
        cats.pending.forEach(c => db().categories.push(c));
        newCourses.forEach(c => { delete c._new; if (!c.trainerId) c.trainerId = (db().trainers[0] || {}).id || ''; db().courses.push(c); });
        feeChanges.forEach((fee, id) => { const c = Store.course(id); if (c) c.fee = fee; });
        if (mode === 'replace') db().sessions = keep.concat(out);
        else { const idx = new Map(db().sessions.map((s, i) => [s.id, i])); out.forEach(s => { if (idx.has(s.id)) db().sessions[idx.get(s.id)] = s; else db().sessions.push(s); }); }
        db().sessions.sort((a, b) => a.start < b.start ? -1 : 1);
      }
    };
  }

  function planCourses(rows) {
    const items = [], out = [], cats = catResolver(), seen = new Set();
    const taken = new Set(db().courses.map(c => c.slug));
    let nextC = maxNum(db().courses);
    rows.forEach(r => {
      const warn = [];
      if (!has(r.title)) { items.push(item(r._row, 'error', str(r.code) || '(blank)', '', 'Course title missing')); return; }
      const ex = (has(r.code) && db().courses.find(c => norm(c.code) === norm(r.code))) || db().courses.find(c => norm(c.title) === norm(r.title)) || null;
      const key = ex ? ex.id : (norm(r.code) || norm(r.title));
      if (seen.has(key)) { items.push(item(r._row, 'skip', str(r.title), '', 'Same course appears twice in the file')); return; }
      seen.add(key);
      let category = ex ? ex.category : '';
      if (has(r.category)) { const cr = cats.find(r.category, true); category = cr.cat.id; if (cr.created) warn.push('New category "' + cr.cat.name + '" will be added'); }
      if (!category) { category = db().categories[0].id; warn.push('No category: set to ' + db().categories[0].name); }
      let code = has(r.code) ? str(r.code) : (ex ? ex.code : '');
      if (!code) { code = category.toUpperCase() + '-' + pad3(nextC + 1); warn.push('No code: ' + code + ' assigned'); }
      if (db().courses.some(c => c !== ex && norm(c.code) === norm(code)) || out.some(o => norm(o.code) === norm(code))) { items.push(item(r._row, 'error', str(r.title), '', 'Code ' + code + ' is already used by another course')); return; }
      const base = ex || { id: 'C' + pad3(++nextC), slug: uniqueSlug(str(r.title), taken), level: 'Foundation', days: 1, fee: 0, formats: ['public', 'in-house'], cities: ['Lahore'], cert: 'OLIVE TS', trainerId: (db().trainers[0] || {}).id || '', summary: '', objectives: [], outline: [], audience: '', prerequisites: '', validityYears: 0 };
      const c = Object.assign({}, base, { code: code, title: str(r.title), category: category });
      if (has(r.level)) { const l = level(r.level); if (l) c.level = l; else warn.push('Level "' + str(r.level) + '" not recognised'); }
      if (has(r.days)) { const d = num(r.days); if (d > 0) c.days = Math.round(d); else warn.push('Days is not a number'); }
      if (has(r.fee)) { const f = num(r.fee); if (f >= 0) c.fee = Math.round(f); else warn.push('Fee is not a number'); }
      if (has(r.formats)) { const f = formats(r.formats); if (f.length) c.formats = f; else warn.push('Formats not recognised (use public, in-house, online)'); }
      if (has(r.cities)) c.cities = list(r.cities, true);
      if (has(r.cert)) c.cert = str(r.cert);
      if (has(r.trainer)) { const t = findTrainer(r.trainer); if (t) c.trainerId = t.id; else warn.push('Trainer "' + str(r.trainer) + '" not found'); }
      if (has(r.summary)) c.summary = str(r.summary); else if (!c.summary) c.summary = c.title + ' — practical training by OLIVE Academy.';
      if (has(r.objectives)) c.objectives = list(r.objectives);
      if (has(r.outline)) c.outline = list(r.outline);
      if (has(r.audience)) c.audience = str(r.audience);
      if (has(r.prerequisites)) c.prerequisites = str(r.prerequisites);
      if (has(r.validity)) { const v = num(r.validity); c.validityYears = v > 0 ? Math.round(v) : 0; }
      out.push(c);
      items.push(item(r._row, ex ? 'update' : 'new', c.title, c.code + ' · ' + App.plural(c.days, 'day') + ' · PKR ' + c.fee.toLocaleString(), warn.join('; ')));
    });
    return {
      items: items,
      commit() {
        cats.pending.forEach(c => db().categories.push(c));
        const idx = new Map(db().courses.map((c, i) => [c.id, i]));
        out.forEach(c => { if (idx.has(c.id)) db().courses[idx.get(c.id)] = c; else db().courses.push(c); });
        const byId = new Map(out.map(c => [c.id, c]));
        db().sessions.forEach(s => { const c = byId.get(s.courseId); if (c) s.days = c.days; });
      }
    };
  }

  function planTrainers(rows) {
    const items = [], out = [], cats = catResolver(), seen = new Set();
    rows.forEach((r, i) => {
      const warn = [];
      if (!has(r.name)) { items.push(item(r._row, 'error', '(blank)', '', 'Trainer name missing')); return; }
      const ex = findTrainer(r.name);
      const key = ex ? ex.id : cleanName(r.name);
      if (seen.has(key)) { items.push(item(r._row, 'skip', str(r.name), '', 'Same trainer appears twice in the file')); return; }
      seen.add(key);
      const t = Object.assign({}, ex || { id: 't' + Date.now().toString(36) + i, title: '', years: 0, cats: [], quals: [] }, { name: str(r.name) });
      if (has(r.title)) t.title = str(r.title);
      if (has(r.years)) { const y = num(r.years); if (y >= 0) t.years = Math.round(y); else warn.push('Years of experience is not a number'); }
      if (has(r.disciplines)) {
        const ids = [];
        list(r.disciplines).forEach(p => {
          const cr = cats.find(p, false);
          if (cr) ids.push(cr.cat.id);
          else if (p.indexOf(',') >= 0) p.split(',').forEach(q => { const c2 = cats.find(q.trim(), false); if (c2) ids.push(c2.cat.id); else warn.push('Discipline "' + q.trim() + '" not found'); });
          else warn.push('Discipline "' + p + '" not found');
        });
        if (ids.length) t.cats = Array.from(new Set(ids));
      }
      if (has(r.quals)) t.quals = list(r.quals);
      const assign = [];
      if (has(r.courses)) list(r.courses, true).forEach(x => { const c = findCourse(x, x); if (c) assign.push(c.id); else warn.push('Course "' + x + '" not found'); });
      out.push({ t: t, assign: assign });
      items.push(item(r._row, ex ? 'update' : 'new', t.name, [t.title, t.years ? t.years + ' years' : '', assign.length ? assign.length + ' course(s)' : ''].filter(Boolean).join(' · '), warn.join('; ')));
    });
    return {
      items: items,
      commit() {
        out.forEach(o => {
          const i = db().trainers.findIndex(x => x.id === o.t.id);
          if (i >= 0) db().trainers[i] = o.t; else db().trainers.push(o.t);
          o.assign.forEach(id => { const c = Store.course(id); if (c) c.trainerId = o.t.id; });
        });
      }
    };
  }

  function planCertificates(rows, mode) {
    const items = [], out = [], seen = new Set();
    rows.forEach(r => {
      const warn = [];
      if (!has(r.name) || !has(r.course)) { items.push(item(r._row, 'error', str(r.name) || '(blank)', str(r.course), 'Name and course are both required')); return; }
      const date = toDate(r.date);
      if (!date) { items.push(item(r._row, 'error', str(r.name), str(r.course), has(r.date) ? 'Issue date not recognised: "' + str(r.date) + '"' : 'Issue date missing')); return; }
      const no = str(r.no).toUpperCase();
      if (no && seen.has(no)) { items.push(item(r._row, 'skip', str(r.name), no, 'Certificate number appears twice in the file')); return; }
      if (no) seen.add(no);
      const ex = no ? db().certificates.find(c => c.no.toUpperCase() === no) : null;
      const cnic = str(r.cnic).replace(/\D/g, '').slice(-4);
      if (has(r.cnic) && cnic.length < 4) warn.push('CNIC needs at least 4 digits');
      const course = findCourse('', r.course);
      if (!course) warn.push('Course name not in the catalogue (the certificate still verifies)');
      let expires = '';
      if (has(r.expires)) { expires = toDate(r.expires); if (!expires && !/none|n\/?a|life|no expiry/i.test(str(r.expires))) warn.push('Expiry date not recognised, so left blank'); }
      else if (course && course.validityYears) { expires = addYears(date, course.validityYears); warn.push('Expiry set from course validity (' + course.validityYears + ' years)'); }
      if (!no) warn.push('Certificate number will be generated');
      out.push({ no: no, name: str(r.name), cnicLast4: cnic, course: str(r.course), date: date, expires: expires, company: str(r.company) });
      items.push(item(r._row, ex ? 'update' : 'new', str(r.name), (no || 'new number') + ' · ' + str(r.course) + ' · ' + fmtDate(date), warn.join('; ')));
    });
    if (mode === 'replace') {
      const nos = new Set(out.map(c => c.no).filter(Boolean));
      db().certificates.forEach(c => { if (!nos.has(c.no.toUpperCase())) items.push(item('—', 'remove', c.name, c.no + ' · ' + c.course, 'Not in the file, so it will be removed')); });
    }
    return {
      items: items,
      commit() {
        out.forEach(c => { if (!c.no) c.no = Store.nextCertNo(); });
        if (mode === 'replace') { db().certificates = out; return; }
        out.forEach(c => { const i = db().certificates.findIndex(x => x.no.toUpperCase() === c.no); if (i >= 0) db().certificates[i] = c; else db().certificates.unshift(c); });
      }
    };
  }

  // ---------- photos ----------
  const IMAGES = {
    trainers: { label: 'Trainer photos', max: 320, link: '#/trainers', desc: 'Name each file after the trainer (for example tariq-mahmood.jpg) and it is matched automatically. You can change the match before applying.' },
    clients: { label: 'Client logos', max: 320, link: '#/about', desc: 'Name each file after the client (for example ffc.png). A matching client gets the logo; a new name adds a client. Display logos only with the client\'s permission.' },
    gallery: { label: 'Gallery photos', max: 1100, link: '#/about', desc: 'Photos from past training sessions for the About page gallery. The file name becomes the caption, which you can edit.' }
  };
  function resize(file, max) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file); const img = new Image();
      img.onload = () => {
        const sc = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.max(1, Math.round(img.naturalWidth * sc)), h = Math.max(1, Math.round(img.naturalHeight * sc));
        const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
        const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, w, h); cx.drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        let d = cv.toDataURL('image/webp', 0.8);
        if (d.indexOf('data:image/webp') !== 0) d = cv.toDataURL('image/jpeg', 0.82);
        res(d);
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Not a readable image')); };
      img.src = url;
    });
  }
  function prettyName(fname) { return fname.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').replace(/\b(logo|photo|pic|img|image|final|copy)\b/gi, '').replace(/\s+/g, ' ').trim(); }
  function guessTrainer(fname) {
    const f = norm(fname); let best = null, score = 0, tie = false;
    db().trainers.forEach(t => {
      const toks = t.name.replace(/\(.*?\)/g, '').split(/[\s.]+/).map(norm).filter(x => x.length > 2 && ['engr', 'brig', 'prof'].indexOf(x) < 0);
      const s = toks.filter(x => f.indexOf(x) >= 0).length;
      if (s > score) { score = s; best = t; tie = false; } else if (s === score && s > 0) tie = true;
    });
    return score > 0 && !tie ? best.id : '';
  }
  function matchClient(name) { const n = norm(name); return db().clients.find(c => norm(c.name) === n) || (n.length > 2 ? db().clients.find(c => norm(c.name).indexOf(n) >= 0 || n.indexOf(norm(c.name)) >= 0) : null); }

  // ---------- view ----------
  let ctx = null;        // { am, redraw, user, H }
  let state = null;      // spreadsheet preview
  let imgState = null;   // photo preview
  let flash = '';        // success message shown after a redraw

  function tag(status) {
    const m = { new: ['green', 'New'], update: ['gold', 'Update'], remove: ['red', 'Remove'], keep: ['', 'Kept'], skip: ['', 'Skipped'], error: ['red', 'Error'] }[status];
    return `<span class="tag ${m[0]}">${m[1]}</span>`;
  }
  function counts(items) { const c = { new: 0, update: 0, remove: 0, keep: 0, skip: 0, error: 0 }; items.forEach(i => { c[i.status]++; }); return c; }
  function summary(c) { return [c.new && c.new + ' new', c.update && c.update + ' updated', c.remove && c.remove + ' removed', c.keep && c.keep + ' kept', c.skip && c.skip + ' skipped', c.error && c.error + ' with errors'].filter(Boolean).join(', ') || 'no changes'; }
  function preview() { return $('#up-preview', ctx.am); }
  function show(html) { const p = preview(); p.innerHTML = html; p.scrollIntoView({ behavior: 'smooth', block: 'start' }); }

  function cardHtml(id) {
    const s = SPECS[id];
    return `<article class="card up-card">
      <h3 style="margin:0">${esc(s.label)}</h3>
      <p class="small" style="margin:0">${esc(s.desc)} <a href="${s.link}">View on website</a></p>
      <p class="small muted" style="margin:0">Columns: ${s.columns.map(c => '<code>' + esc(c) + '</code>').join(' ')}<br>Required: ${esc(s.required)}. Other column names are recognised too, and the header can be on any of the first 20 rows.</p>
      <div class="btn-row">
        <label class="btn sm" for="up-${id}" style="cursor:pointer">Upload Excel / CSV</label><input type="file" id="up-${id}" class="sr" accept=".xlsx,.xls,.xlsm,.ods,.csv" data-spec="${id}">
        <button class="btn ghost sm" type="button" data-tpl="${id}">Template</button>
        <button class="btn ghost sm" type="button" data-cur="${id}">Current data</button>
        <button class="btn ghost sm" type="button" data-copy="${id}">Copy for Excel</button>
      </div></article>`;
  }
  function imgCardHtml(id) {
    const s = IMAGES[id];
    return `<article class="card up-card"><h3 style="margin:0">${esc(s.label)}</h3>
      <p class="small" style="margin:0">${esc(s.desc)} <a href="${s.link}">View on website</a></p>
      <p class="small muted" style="margin:0">JPG, PNG or WebP. Photos are resized and compressed automatically.</p>
      <div class="btn-row"><label class="btn sm" for="img-${id}" style="cursor:pointer">Upload photos</label><input type="file" id="img-${id}" class="sr" accept="image/*" multiple data-img="${id}"></div></article>`;
  }

  function render(am, redraw, user, H) {
    ctx = { am: am, redraw: redraw, user: user, H: H };
    const used = Math.round(Store.storageUsed() / 1024);
    am.innerHTML = `<div class="toolbar"><h1 style="margin:0;font-size:1.6rem">Upload documents</h1></div>
      <div class="notice"><b>How it works:</b> 1. Download the template, or the current data to edit. 2. Fill it in Excel; your existing sheets work too, because column names are matched flexibly. 3. Upload the file. 4. Check the preview: nothing changes until you click <b>Apply</b>. 5. The website updates straight away.</div>
      <p class="small ${used > 4300 ? 'msg-err' : 'muted'}">Storage used in this browser: ${used.toLocaleString()} KB of about 5,000 KB${used > 4300 ? '. Nearly full: remove some gallery photos before uploading more.' : '.'}</p>
      <div id="up-preview" style="scroll-margin-top:90px"></div>
      <h2 style="font-size:1.25rem;margin-top:8px">Spreadsheets</h2>
      <div class="grid-2">${Object.keys(SPECS).map(cardHtml).join('')}</div>
      <h2 style="font-size:1.25rem;margin-top:28px">Photos and logos</h2>
      <div class="grid-3">${Object.keys(IMAGES).map(imgCardHtml).join('')}</div>
      <div class="grid-2" style="margin-top:28px">
        <div class="card"><h3>Clients on the website</h3>
          <div class="thumbs">${db().clients.map((c, i) => `<figure>${c.logo ? `<img src="${esc(c.logo)}" alt="${esc(c.name)} logo">` : '<div class="ph" style="min-height:0;aspect-ratio:1;margin-bottom:6px">No logo</div>'}<figcaption class="small"><b>${esc(c.name)}</b> <button class="btn ghost sm" type="button" data-rmclient="${i}">Remove</button></figcaption></figure>`).join('')}</div>
          <form id="add-client" class="btn-row" style="margin-top:12px"><label class="sr" for="new-client">Client name</label><input id="new-client" placeholder="Add a client name" style="flex:1;width:auto" required><button class="btn sm" type="submit">Add</button></form></div>
        <div class="card"><h3>Gallery (${db().gallery.length})</h3>
          ${db().gallery.length ? `<div class="thumbs">${db().gallery.map((g, i) => `<figure><img src="${esc(g.src)}" alt="${esc(g.caption)}" style="object-fit:cover"><input data-cap="${i}" value="${esc(g.caption)}" aria-label="Caption"><button class="btn ghost sm" type="button" data-rmgal="${i}" style="margin-top:6px">Remove</button></figure>`).join('')}</div>` : '<p class="muted small">No photos yet. The About page shows placeholders until you upload some.</p>'}</div>
      </div>
      <h2 style="font-size:1.25rem;margin-top:28px">Upload history</h2>
      ${H.table(['When', 'By', 'Document', 'File', 'Result'], db().uploads.slice(0, 30).map(u => `<tr><td class="small" style="white-space:nowrap">${esc(u.at.replace('T', ' ').slice(0, 16))}</td><td class="small">${esc(u.by)}</td><td>${esc(u.dataset)}</td><td class="small">${esc(u.file)}</td><td class="small">${esc(u.summary)}</td></tr>`))}`;

    if (flash) { preview().innerHTML = flash; flash = ''; }
    else if (state) drawPreview();
    else if (imgState) drawImgPreview();

    $$('[data-spec]', am).forEach(inp => inp.addEventListener('change', () => { const f = inp.files[0]; inp.value = ''; if (f) onFile(inp.dataset.spec, f); }));
    $$('[data-img]', am).forEach(inp => inp.addEventListener('change', () => { const fs = Array.from(inp.files); inp.value = ''; if (fs.length) onImages(inp.dataset.img, fs); }));
    const cols = s => s.columns.map((h, i) => [h, r => r[i]]);
    $$('[data-tpl]', am).forEach(b => b.addEventListener('click', () => { const s = SPECS[b.dataset.tpl]; H.downloadCSV(s.file + '-template.csv', cols(s), s.sample); }));
    $$('[data-cur]', am).forEach(b => b.addEventListener('click', () => { const s = SPECS[b.dataset.cur]; H.downloadCSV(s.file + '.csv', cols(s), s.current()); }));
    $$('[data-copy]', am).forEach(b => b.addEventListener('click', () => {
      const s = SPECS[b.dataset.copy]; const rows = s.current();
      const tsv = [s.columns].concat(rows).map(r => r.map(v => String(v == null ? '' : v).replace(/[\t\r\n]+/g, ' ')).join('\t')).join('\n');
      const ok = () => H.say('Copied ' + rows.length + ' rows with headings. Open Excel, click cell A1 and paste. Edit, save, then upload the file here.');
      const fail = () => H.say('The browser blocked copying. Use "Current data" to download the file instead.');
      try { navigator.clipboard.writeText(tsv).then(ok, fail); } catch (e) { fail(); }
    }));
    $$('[data-rmclient]', am).forEach(b => b.addEventListener('click', () => {
      const c = db().clients[+b.dataset.rmclient];
      H.ask('Remove ' + c.name + ' from the client list on the website?', () => { db().clients.splice(+b.dataset.rmclient, 1); Store.save(); redraw(); });
    }));
    $('#add-client', am).addEventListener('submit', e => {
      e.preventDefault(); const n = $('#new-client', am).value.trim(); if (!n) return;
      if (matchClient(n) && norm(matchClient(n).name) === norm(n)) { H.say(n + ' is already in the list.'); return; }
      db().clients.push({ name: n, logo: '' }); Store.save(); redraw();
    });
    $$('[data-rmgal]', am).forEach(b => b.addEventListener('click', () => H.ask('Remove this photo from the gallery?', () => { db().gallery.splice(+b.dataset.rmgal, 1); Store.save(); redraw(); })));
    $$('[data-cap]', am).forEach(inp => inp.addEventListener('change', () => { db().gallery[+inp.dataset.cap].caption = inp.value.trim(); Store.save(); }));
  }

  async function onFile(specId, file) {
    imgState = null;
    show(`<div class="card">Reading <b>${esc(file.name)}</b>…</div>`);
    try {
      const sheets = await readSheets(file);
      const spec = SPECS[specId];
      let best = 0, bestHits = -1;
      sheets.forEach((sh, i) => { const r = toObjects(sh.rows, spec); const hits = r.error ? -1 : r.mapped.length; if (hits > bestHits) { bestHits = hits; best = i; } });
      state = { specId: specId, file: file.name, sheets: sheets, sheet: best, mode: spec.modes[0], onlyIssues: false };
      drawPreview();
    } catch (e) {
      state = null;
      show(`<div class="notice err"><b>Could not read ${esc(file.name)}.</b> ${esc(e.message)}</div>`);
    }
  }

  function drawPreview() {
    const spec = SPECS[state.specId];
    const sheetSel = state.sheets.length > 1 ? `<div class="field" style="max-width:320px"><label for="up-sheet">Sheet</label><select id="up-sheet">${state.sheets.map((s, i) => `<option value="${i}"${i === state.sheet ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</select></div>` : '';
    const parsed = toObjects(state.sheets[state.sheet].rows, spec);
    const head = `<h2 style="font-size:1.25rem">Preview: ${esc(state.file)} → ${esc(spec.label)}</h2>${sheetSel}`;
    if (parsed.error) {
      show(`<div class="card" style="margin-bottom:20px">${head}<div class="notice err">${esc(parsed.error)}</div><button class="btn ghost sm" type="button" id="up-cancel">Close</button></div>`);
      bindPreview(); return;
    }
    const plan = spec.plan(parsed.rows, state.mode);
    state.plan = plan;
    const c = counts(plan.items);
    const actionable = c.new + c.update + c.remove;
    const shown = plan.items.filter(i => !state.onlyIssues || i.status === 'error' || i.msg);
    show(`<div class="card" style="margin-bottom:20px">${head}
      ${spec.modes.length > 1 ? `<div class="choice-grid" style="margin-bottom:12px">${spec.modes.map(m => `<label class="choice"><input type="radio" name="up-mode" value="${m}"${m === state.mode ? ' checked' : ''}><span>${MODE_TEXT[m][0]}<small>${MODE_TEXT[m][1]}${m === 'replace' && state.specId === 'sessions' ? ' Sessions with online bookings are always kept.' : ''}</small></span></label>`).join('')}</div>` : ''}
      <p class="small" style="margin:0">Header found on row ${parsed.headerRow}. Columns used: ${parsed.mapped.map(x => '<code>' + esc(x) + '</code>').join(' ')}${parsed.ignored.length ? '<br><span class="muted">Ignored columns: ' + parsed.ignored.map(esc).join(', ') + '</span>' : ''}</p>
      <div class="chips">${['new', 'update', 'remove', 'keep', 'skip', 'error'].filter(k => c[k]).map(k => tag(k) + ' <b>' + c[k] + '</b>').join(' &nbsp; ') || '<span class="muted">No rows found below the header.</span>'}</div>
      <label class="check small" style="margin-bottom:10px"><input type="checkbox" id="up-issues"${state.onlyIssues ? ' checked' : ''}> Show only rows with errors or notes</label>
      ${ctx.H.table(['Row', 'Action', 'Item', 'Details', 'Notes'], shown.slice(0, 400).map(i => `<tr class="${i.status === 'error' ? 'row-err' : ''}"><td>${esc(i.row)}</td><td>${tag(i.status)}</td><td>${esc(i.label)}</td><td class="small">${esc(i.detail)}</td><td class="small ${i.status === 'error' ? 'msg-err' : 'msg-warn'}">${esc(i.msg)}</td></tr>`))}
      ${shown.length > 400 ? `<p class="small muted">Showing the first 400 of ${shown.length} rows.</p>` : ''}
      ${c.error ? `<p class="small msg-err">${c.error} row(s) with errors will be skipped. Fix them in the file and upload again, or apply the rest now.</p>` : ''}
      <div class="btn-row" style="margin-top:14px"><button class="btn gold" type="button" id="up-apply"${actionable ? '' : ' disabled'}>Apply ${actionable} change${actionable === 1 ? '' : 's'} to the website</button><button class="btn ghost" type="button" id="up-cancel">Cancel</button></div>
    </div>`);
    bindPreview();
  }
  function bindPreview() {
    const p = preview();
    const sh = $('#up-sheet', p); if (sh) sh.addEventListener('change', () => { state.sheet = +sh.value; drawPreview(); });
    $$('input[name=up-mode]', p).forEach(r => r.addEventListener('change', () => { state.mode = r.value; drawPreview(); }));
    const iss = $('#up-issues', p); if (iss) iss.addEventListener('change', () => { state.onlyIssues = iss.checked; drawPreview(); });
    $('#up-cancel', p).addEventListener('click', () => { state = null; p.innerHTML = ''; });
    const ap = $('#up-apply', p); if (ap) ap.addEventListener('click', applyPlan);
  }
  function commitAndSave(work, dataset, file, result) {
    const snap = JSON.stringify(Store.db);
    try { work(); } catch (e) { Store.restore(snap); ctx.H.say('Nothing was changed: ' + e.message); return false; }
    db().uploads.unshift({ at: new Date().toISOString(), by: ctx.user.name, dataset: dataset, file: file, summary: result });
    if (!Store.save()) { Store.restore(snap); ctx.H.say('Nothing was changed: this browser\'s storage is full or blocked. Remove some gallery photos and try again.'); return false; }
    App.chrome();
    return true;
  }
  function applyPlan() {
    const spec = SPECS[state.specId];
    const c = counts(state.plan.items);
    const result = summary(c) + (state.mode === 'replace' ? ' (replace all)' : '');
    if (!commitAndSave(() => state.plan.commit(), spec.label, state.file, result)) return;
    flash = `<div class="notice ok" style="margin-bottom:20px"><b>Website updated from ${esc(state.file)}:</b> ${esc(result)}. <a href="${spec.link}">See ${esc(spec.label.toLowerCase())} on the website</a></div>`;
    state = null;
    ctx.redraw();
  }

  async function onImages(kind, files) {
    state = null;
    show(`<div class="card">Processing ${files.length} photo(s)…</div>`);
    const items = [];
    for (const f of files) {
      try {
        const src = await resize(f, IMAGES[kind].max);
        const name = prettyName(f.name);
        const ex = kind === 'clients' ? matchClient(name) : null;
        items.push({ file: f.name, src: src, trainer: kind === 'trainers' ? guessTrainer(f.name) : '', name: ex ? ex.name : name.replace(/\b\w/g, ch => ch.toUpperCase()), caption: name ? name.charAt(0).toUpperCase() + name.slice(1) : '' });
      } catch (e) { items.push({ file: f.name, error: e.message }); }
    }
    imgState = { kind: kind, items: items };
    drawImgPreview();
  }
  function drawImgPreview() {
    const k = imgState.kind, s = IMAGES[k];
    const ctl = (it, i) => {
      if (it.error) return `<p class="small msg-err">${esc(it.error)}</p>`;
      if (k === 'trainers') return `<label class="sr" for="ia-${i}">Trainer</label><select id="ia-${i}" data-i="${i}"><option value="">Don't use</option>${db().trainers.map(t => `<option value="${t.id}"${t.id === it.trainer ? ' selected' : ''}>${esc(t.name)}</option>`).join('')}</select>${it.trainer ? '' : '<p class="small msg-warn" style="margin:4px 0 0">No match: choose a trainer</p>'}`;
      if (k === 'clients') { const ex = matchClient(it.name); return `<label class="sr" for="ia-${i}">Client name</label><input id="ia-${i}" data-i="${i}" value="${esc(it.name)}"><p class="small muted" style="margin:4px 0 0">${ex ? 'Replaces logo for ' + esc(ex.name) : 'New client'}</p>`; }
      return `<label class="sr" for="ia-${i}">Caption</label><input id="ia-${i}" data-i="${i}" value="${esc(it.caption)}">`;
    };
    show(`<div class="card" style="margin-bottom:20px"><h2 style="font-size:1.25rem">Preview: ${esc(s.label)}</h2>
      <div class="thumbs">${imgState.items.map((it, i) => `<figure>${it.src ? `<img src="${esc(it.src)}" alt="">` : ''}<figcaption class="small muted" style="word-break:break-all;margin-bottom:6px">${esc(it.file)}</figcaption>${ctl(it, i)}</figure>`).join('')}</div>
      <div class="btn-row" style="margin-top:14px"><button class="btn gold" type="button" id="img-apply">Apply to the website</button><button class="btn ghost" type="button" id="img-cancel">Cancel</button></div></div>`);
    const p = preview();
    $('#img-cancel', p).addEventListener('click', () => { imgState = null; p.innerHTML = ''; });
    $('#img-apply', p).addEventListener('click', () => {
      $$('[data-i]', p).forEach(el => { const it = imgState.items[+el.dataset.i]; if (k === 'trainers') it.trainer = el.value; else if (k === 'clients') it.name = el.value.trim(); else it.caption = el.value.trim(); });
      const good = imgState.items.filter(it => it.src && (k !== 'trainers' || it.trainer) && (k !== 'clients' || it.name));
      if (!good.length) { ctx.H.say('Nothing to apply: choose a trainer or name for at least one photo.'); return; }
      const files = good.map(it => it.file).join(', ');
      const ok = commitAndSave(() => {
        good.forEach((it, i) => {
          if (k === 'trainers') { const t = Store.trainer(it.trainer); if (t) t.photo = it.src; }
          else if (k === 'clients') { const ex = matchClient(it.name); if (ex) ex.logo = it.src; else db().clients.push({ name: it.name, logo: it.src }); }
          else db().gallery.push({ id: 'g' + Date.now().toString(36) + i, src: it.src, caption: it.caption || 'Training photo' });
        });
      }, s.label, files.length > 120 ? files.slice(0, 117) + '…' : files, good.length + ' photo(s) applied');
      if (!ok) return;
      flash = `<div class="notice ok" style="margin-bottom:20px"><b>Website updated:</b> ${good.length} ${esc(s.label.toLowerCase())} applied. <a href="${s.link}">See them on the website</a></div>`;
      imgState = null;
      ctx.redraw();
    });
  }

  return render;
})();
