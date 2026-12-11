/* OLIVE Academy — seed data.
   In production this comes from the course master list (100 courses) and the
   Annual Training Calendar (145 sessions) supplied by OLIVE TS. Everything here
   is demo content generated so every page and flow can be tested. */
(function () {
  'use strict';

  // Deterministic random numbers so the demo data is identical on every load.
  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  var r = rng(2027);
  function pick(a) { return a[Math.floor(r() * a.length)]; }
  function slugify(s) { return s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }

  var CITIES = ['Lahore', 'Karachi', 'Islamabad', 'Multan', 'Sadiqabad', 'Rawalpindi'];

  var CATEGORIES = [
    { id: 'hse', name: 'HSE & Workplace Safety', cert: 'OLIVE TS / NAVTTC', online: true,
      audience: 'HSE officers, supervisors, technicians and contractors working on operating sites',
      modules: ['Legal duties and company standards', 'Hazard recognition on live plants', 'Controls hierarchy and safe systems of work', 'Case studies from fertilizer and oil & gas sites', 'Practical exercise and site walk-through', 'Documentation, audits and records', 'Assessment and feedback'],
      titles: ['Permit to Work Systems', 'Job Safety Analysis & Risk Assessment', 'Confined Space Entry & Rescue', 'Working at Height', 'Hazard Identification for Supervisors', 'Incident Investigation & Root Cause Analysis', 'Lockout / Tagout (LOTO)', 'H2S & Toxic Gas Awareness', 'Behaviour-Based Safety', 'Occupational Health & Safety for Managers'] },
    { id: 'psm', name: 'Process Safety', cert: 'OLIVE TS', online: true,
      audience: 'Process, operations and maintenance engineers; HSE and technical-safety staff',
      modules: ['Major accident hazards and lessons from industry', 'Process safety information and PHA methods', 'Barriers, safeguards and layers of protection', 'Facilitated worked example on an ammonia unit', 'Recording, follow-up and close-out of actions', 'Integration with management systems', 'Assessment and feedback'],
      titles: ['Process Safety Management Fundamentals', 'HAZOP Leadership & Facilitation', 'Layers of Protection Analysis (LOPA)', 'Management of Change', 'Pre-Startup Safety Review', 'Ammonia Safety & Handling', 'Relief & Blowdown Systems', 'Safety Integrity Levels (SIL) Basics', 'Bow-Tie Risk Analysis', 'Process Hazard Analysis Refresher'] },
    { id: 'ops', name: 'Process Operations', cert: 'OLIVE TS / TEVTA', online: false,
      audience: 'Control room and field operators, shift supervisors and fresh process engineers',
      modules: ['Process overview and key equipment', 'Operating envelope and critical parameters', 'Normal operation, monitoring and log keeping', 'Start-up, shutdown and upset handling', 'Troubleshooting drills based on real plant events', 'Simulator / table-top exercises', 'Assessment and feedback'],
      titles: ['Ammonia Plant Operations', 'Urea Plant Operations', 'Steam Reforming & Reformer Operations', 'CO2 Removal Systems', 'Boiler Operation & Water Chemistry', 'Cooling Water Treatment', 'Plant Start-up & Shutdown Procedures', 'Distillation Operations & Troubleshooting', 'Control Room Operator Excellence', 'Heat Exchanger Operation & Fouling Control'] },
    { id: 'mech', name: 'Mechanical Maintenance', cert: 'OLIVE TS / TEVTA', online: false,
      audience: 'Mechanical technicians, fitters, maintenance supervisors and planners',
      modules: ['Equipment construction and failure modes', 'Inspection and measurement techniques', 'Dismantling, repair and reassembly practice', 'Tools, tolerances and quality checks', 'Hands-on workshop session', 'Maintenance records and reporting', 'Assessment and feedback'],
      titles: ['Centrifugal Pump Maintenance', 'Mechanical Seals', 'Valve Maintenance & Repair', 'Bolted Joint Integrity & Flange Management', 'Heat Exchanger Maintenance & Re-tubing', 'Piping Inspection & Repair', 'Turnaround Planning & Execution', 'Precision Laser Alignment', 'Lubrication Management', 'Pressure Vessel Inspection Basics'] },
    { id: 'rot', name: 'Rotating Equipment', cert: 'OLIVE TS', online: false,
      audience: 'Rotating-equipment engineers, machinists, reliability and condition-monitoring staff',
      modules: ['Machine design and operating principles', 'Performance curves and operating limits', 'Condition monitoring and diagnostics', 'Overhaul procedures and clearances', 'Hands-on practice on training rigs', 'Reliability improvement and case studies', 'Assessment and feedback'],
      titles: ['Compressor Operation & Maintenance', 'Steam Turbine Operation', 'Gas Turbine Fundamentals', 'Vibration Analysis Level I', 'Vibration Analysis Level II', 'Bearing Failure Analysis', 'Reciprocating Compressors', 'Gearbox Maintenance', 'Dynamic Balancing', 'Rotating Equipment Reliability'] },
    { id: 'ei', name: 'Electrical & Instrumentation', cert: 'OLIVE TS / NAVTTC', online: true,
      audience: 'Electrical and instrument technicians, E&I engineers and supervisors',
      modules: ['Principles and applicable standards', 'Safe isolation and test procedures', 'Installation, calibration and configuration', 'Fault finding on live-like panels', 'Hands-on lab practice', 'Documentation and loop records', 'Assessment and feedback'],
      titles: ['Industrial Electrical Safety & Arc Flash', 'HV/LV Switchgear Maintenance', 'Motor Maintenance & Troubleshooting', 'Hazardous Area (Ex) Equipment', 'Instrument Calibration', 'Control Valves', 'DCS Fundamentals', 'PLC Programming Basics', 'Process Analyzers', 'Variable Frequency Drives'] },
    { id: 'lift', name: 'Lifting & Rigging', cert: 'OLIVE TS (third-party assessed)', online: false,
      audience: 'Riggers, crane and equipment operators, banksmen and lift supervisors',
      modules: ['Regulations, roles and responsibilities', 'Equipment selection and pre-use inspection', 'Load calculations and lift planning', 'Practical operation in the training yard', 'Communication and signalling', 'Practical and written assessment', 'Certification and log book'],
      titles: ['Rigging & Slinging', 'Mobile Crane Operator', 'Overhead Crane Operation', 'Forklift Operator', 'Lift Planning for Supervisors', 'Signalman / Banksman', 'Scaffolding Inspection', 'Scaffolding Erection', 'Lifting Equipment Inspection', 'Telehandler & MEWP Operation'] },
    { id: 'fire', name: 'Fire & Emergency', cert: 'OLIVE TS / NAVTTC', online: false,
      audience: 'Emergency response teams, fire wardens, operators and all site personnel',
      modules: ['Fire chemistry and classes of fire', 'Detection, alarm and protection systems', 'Equipment use and live-fire practice', 'Emergency roles, drills and communication', 'Rescue, first response and casualty care', 'Post-incident reporting', 'Assessment and feedback'],
      titles: ['Basic Fire Fighting', 'Advanced Fire Fighting', 'Emergency Response Team Training', 'First Aid & CPR', 'Fire Warden', 'Breathing Apparatus (SCBA)', 'Chemical Spill Response', 'Emergency Response Planning', 'Fire Protection System Inspection', 'Evacuation Drill Management'] },
    { id: 'qms', name: 'Quality, Reliability & Management Systems', cert: 'OLIVE TS (IMS aligned)', online: true,
      audience: 'Engineers, auditors, reliability and management-system coordinators',
      modules: ['Requirements and key concepts', 'Tools and methods with worked examples', 'Data, KPIs and records', 'Group exercise on a plant case', 'Implementation road-map', 'Audit and continual improvement', 'Assessment and feedback'],
      titles: ['ISO 9001 Internal Auditor', 'ISO 14001 Awareness', 'ISO 45001 Internal Auditor', 'Integrated Management System (IMS) Lead', 'Reliability Centred Maintenance', 'Root Cause Failure Analysis', 'Maintenance Planning & Scheduling', 'Energy Management in Process Plants', 'Corrosion Control', 'Asset Integrity Management'] },
    { id: 'lead', name: 'Leadership & Professional Skills', cert: 'OLIVE TS', online: true,
      audience: 'Supervisors, team leads, fresh engineers and technical staff moving into leadership',
      modules: ['Self-assessment and role expectations', 'Core skills and models', 'Practice through plant-based scenarios', 'Feedback and coaching', 'Personal action plan', 'Follow-up and on-the-job application', 'Assessment and feedback'],
      titles: ['Supervisory Leadership for Plant Staff', 'Shift Handover & Communication', 'Train-the-Trainer', 'Technical Report Writing', 'Project Management for Engineers', 'Problem Solving & Decision Making', 'Safety Leadership for Managers', 'Fresh Engineer Induction Programme', 'Cost Awareness in Maintenance', 'Workplace English for Technicians'] }
  ];

  var TRAINERS = [
    { id: 't1', name: 'Engr. Tariq Mahmood', title: 'Lead Trainer, Process Operations', years: 32, cats: ['ops', 'psm'], quals: ['B.Sc. Chemical Engineering', 'Former Shift Superintendent, ammonia plant', 'Certified HAZOP Leader'] },
    { id: 't2', name: 'Engr. Ayesha Siddiqui', title: 'Process Safety Specialist', years: 18, cats: ['psm', 'qms'], quals: ['M.Sc. Process Safety', 'ISO 45001 Lead Auditor', 'TÜV FS Engineer (SIL)'] },
    { id: 't3', name: 'Muhammad Akram', title: 'Senior Trainer, Rotating Equipment', years: 28, cats: ['rot', 'mech'], quals: ['DAE Mechanical', 'Vibration Analyst Cat II', 'Compressor overhaul lead, 40+ turnarounds'] },
    { id: 't4', name: 'Engr. Faisal Qureshi', title: 'E&I Training Lead', years: 22, cats: ['ei'], quals: ['B.Sc. Electrical Engineering', 'CompEx certified', 'DCS migration project lead'] },
    { id: 't5', name: 'Imran Shah', title: 'HSE & Emergency Response Trainer', years: 20, cats: ['hse', 'fire'], quals: ['NEBOSH IGC', 'Fire & Rescue Instructor', 'Former Plant Fire Chief'] },
    { id: 't6', name: 'Khalid Hussain', title: 'Lifting & Rigging Assessor', years: 25, cats: ['lift'], quals: ['Third-party crane assessor', 'Rigging supervisor, 25 years site work'] },
    { id: 't7', name: 'Engr. Sana Javed', title: 'Reliability & Quality Trainer', years: 15, cats: ['qms', 'mech'], quals: ['B.Sc. Mechanical Engineering', 'CMRP', 'IMS Lead Auditor (ISO 9001/14001/45001)'] },
    { id: 't8', name: 'Brig. (R) Naveed Akhtar', title: 'Leadership & Professional Skills', years: 30, cats: ['lead'], quals: ['MBA', 'Certified Trainer & Coach', 'Former Head of Training, process industry'] }
  ];

  var LEVELS = ['Foundation', 'Intermediate', 'Advanced'];
  var courses = [];
  CATEGORIES.forEach(function (cat) {
    cat.titles.forEach(function (title, i) {
      var days = pick([1, 2, 2, 3, 3, 3, 4, 5]);
      var level = /Level II|Advanced|Leadership & Facilitation|Lead$|Managers/.test(title) ? 'Advanced' : (/Fundamentals|Basic|Awareness|Induction|Level I$/.test(title) ? 'Foundation' : pick(LEVELS));
      var fee = Math.round((14000 + days * 12500 + (level === 'Advanced' ? 12000 : level === 'Intermediate' ? 5000 : 0)) / 500) * 500;
      var formats = ['public', 'in-house'];
      if (cat.online && r() < 0.6) formats.push('online');
      var cities = CITIES.slice().sort(function () { return r() - 0.5; }).slice(0, 2 + Math.floor(r() * 3));
      if (cities.indexOf('Lahore') < 0) cities.unshift('Lahore');
      var trainer = TRAINERS.filter(function (t) { return t.cats.indexOf(cat.id) >= 0; });
      var mods = cat.modules.slice();
      courses.push({
        id: 'C' + String(courses.length + 1).padStart(3, '0'),
        code: cat.id.toUpperCase() + '-' + String(i + 1).padStart(2, '0'),
        slug: slugify(title),
        title: title,
        category: cat.id,
        level: level,
        days: days,
        fee: fee,
        formats: formats,
        cities: cities,
        cert: cat.cert,
        trainerId: pick(trainer).id,
        summary: title + ' delivered by trainers who have run and maintained operating plants. Practical, site-based and aligned with the standards used across fertilizer, oil & gas and power plants in Pakistan and the GCC.',
        objectives: [
          'Explain the principles and requirements behind ' + title.toLowerCase() + '.',
          'Apply the methods learned to real situations from operating plants.',
          'Recognise common errors and how experienced plant staff avoid them.',
          'Complete the documentation and checks expected by auditors and clients.'
        ],
        outline: ['Introduction: ' + title].concat(mods.slice(0, Math.min(mods.length, 3 + days))),
        audience: cat.audience,
        prerequisites: level === 'Foundation' ? 'None. Basic reading and writing in English or Urdu.' : (level === 'Intermediate' ? 'At least one year of site experience in a related role.' : 'Three or more years of relevant experience, or the Intermediate course.'),
        validityYears: (cat.id === 'lift' || cat.id === 'fire' || cat.id === 'hse') ? 2 : 0
      });
    });
  });

  // 145 public sessions across the 2027 Annual Training Calendar.
  var sessions = [];
  var publicCourses = courses.filter(function (c) { return c.formats.indexOf('public') >= 0; });
  for (var i = 0; i < 145; i++) {
    var c = publicCourses[(i * 37 + Math.floor(r() * 5)) % publicCourses.length];
    var month = Math.floor(i / 145 * 12);
    var d = new Date(2027, month, 1 + Math.floor(r() * 26));
    if (d.getDay() === 0) d.setDate(d.getDate() + 1); // no Sunday starts
    var seats = pick([12, 15, 16, 20, 20, 24]);
    var city = pick(c.cities);
    sessions.push({
      id: 'S' + String(i + 1).padStart(3, '0'),
      courseId: c.id,
      start: d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'),
      days: c.days,
      city: city,
      venue: 'OLIVE TS Training Centre, ' + city,
      seats: seats,
      booked: Math.floor(r() * seats * (month < 2 ? 0.95 : 0.6)),
      trainerId: c.trainerId,
      status: 'scheduled'
    });
  }
  sessions.sort(function (a, b) { return a.start < b.start ? -1 : 1; });

  var certificates = [
    { no: 'OTS-2026-004512', name: 'Muhammad Bilal', cnicLast4: '3417', course: 'Confined Space Entry & Rescue', date: '2026-03-14', expires: '2028-03-14', company: 'Sample Client Ltd.' },
    { no: 'OTS-2025-002981', name: 'Asad Ali', cnicLast4: '9021', course: 'Rigging & Slinging', date: '2024-11-02', expires: '2026-11-02', company: '' },
    { no: 'OTS-2026-005033', name: 'Hina Rauf', cnicLast4: '5520', course: 'ISO 45001 Internal Auditor', date: '2026-06-20', expires: '', company: 'Sample Client Ltd.' },
    { no: 'OTS-2026-005120', name: 'Usman Ghani', cnicLast4: '7732', course: 'Working at Height', date: '2026-08-09', expires: '2028-08-09', company: '' },
    { no: 'OTS-2026-005301', name: 'Zainab Iqbal', cnicLast4: '1180', course: 'HAZOP Leadership & Facilitation', date: '2026-10-05', expires: '', company: 'Sample Client Ltd.' }
  ];

  var clients = ['FFC', 'OGDCL', 'PPL', 'ENGRO', 'PARCO', 'Descon', 'HUBCO'];

  // CRM accounts used to match enquiries to an existing customer and key POC.
  var accounts = [
    { company: 'FFC', aliases: ['fauji fertilizer', 'ffc'], poc: 'Key Account Manager — Fertilizer', payLater: true },
    { company: 'Descon', aliases: ['descon'], poc: 'Key Account Manager — EPC', payLater: true },
    { company: 'OGDCL', aliases: ['ogdcl', 'oil and gas development'], poc: 'Key Account Manager — Oil & Gas', payLater: false },
    { company: 'ENGRO', aliases: ['engro'], poc: 'Key Account Manager — Fertilizer', payLater: false }
  ];

  var posts = [
    { slug: 'confined-space-lessons', title: 'Five confined-space lessons from 40 years of plant turnarounds', date: '2026-11-20', tag: 'HSE',
      body: ['Most confined-space fatalities happen to the would-be rescuer, not the original entrant. That single fact shapes how we train.', 'In this article our trainers share five lessons from turnarounds on ammonia and urea plants: test the atmosphere continuously, not once; treat the permit as a conversation, not paperwork; rehearse the rescue before entry; control every energy source; and never let schedule pressure shorten the gas test.', 'Our Confined Space Entry & Rescue course runs monthly in Lahore and Sadiqabad and can be delivered at your site.'] },
    { slug: 'gcc-pre-deployment-checklist', title: 'Going to the Gulf? The pre-deployment checklist employers look for', date: '2026-10-28', tag: 'GCC',
      body: ['GCC contractors expect candidates to arrive with valid safety certificates, a clean medical and a passport with enough validity.', 'Our GCC Pre-Deployment track bundles the courses most requested by Gulf employers and passes successful candidates straight to OLIVE TS Manpower Services.', 'Read the documents checklist on the GCC track page and register with your CV.'] },
    { slug: 'hazop-that-works', title: 'Running a HAZOP that actually changes the plant', date: '2026-09-15', tag: 'Process Safety',
      body: ['A HAZOP is only as good as the actions that get closed out. We look at how to choose the team, set realistic nodes and track recommendations to completion.', 'Our HAZOP Leadership & Facilitation course uses a worked example from an ammonia synthesis loop.'] }
  ];

  window.OTA_DATA = {
    categories: CATEGORIES.map(function (c) { return { id: c.id, name: c.name }; }),
    courses: courses, sessions: sessions, trainers: TRAINERS, certificates: certificates,
    clients: clients, accounts: accounts, posts: posts, cities: CITIES
  };
})();
