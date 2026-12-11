# OLIVE Academy — website prototype

The online home of OLIVE TS Training Services: a booking and lead-generation portal. Its positioning line is "Trained by people who run plants".

This is a **working front-end prototype**. Every public page and admin screen in the requirements is clickable with demo data, so OLIVE TS can review the flows before the production build.

## How to open it

Double-click `index.html`. No server or install is needed: it runs in any modern browser, including on a phone.
For phone testing on the same Wi-Fi, serve the folder (for example `npx serve .`) and open the address it prints.

**Staff login:** footer → *Staff login*, or `index.html#/admin`

| User | Password | 2FA code | Sees |
|---|---|---|---|
| admin | Olive@2027 | 123456 | everything |
| coordinator | Olive@2027 | 123456 | courses, sessions, trainers, certificates, bookings |
| bd | Olive@2027 | 123456 | leads (CRM), bookings, reports |

**Sample certificates to verify:** `OTS-2026-004512` (valid), `OTS-2025-002981` (expired).
**Pay-later clients:** type "FFC" or "Descon" as the company in a corporate booking.

## What is real and what is simulated

| Area | In this prototype | In production |
|---|---|---|
| Data (courses, sessions, bookings, leads) | Stored in the browser (localStorage); each browser has its own copy | Database on the server |
| CRM | Leads appear in *Admin → Leads (CRM)*, matched to existing accounts and key POC | Pushed to the OLIVE TS CRM by API or webhook |
| Payments | JazzCash, Easypaisa and card show a "simulate payment" step; bank transfer takes a receipt upload | Hosted gateway pages with server callbacks (no card data on our server) |
| Email and WhatsApp | Logged in *Admin → Notifications* | Sending service from training@, and the WhatsApp Business API |
| Admin login and 2FA | Demo check in the browser | Server-side: hashed passwords, TOTP 2FA, roles |
| reCAPTCHA | Placeholder plus a honeypot field | reCAPTCHA v3 checked on the server |
| Analytics | Events pushed to `window.dataLayer`: `generate_lead`, `purchase`, `whatsapp_click`, `verify_certificate`, `file_download` | GA4 and Meta Pixel tags read those events |
| PDFs (outline, calendar, catalogue, invoice) | Printable pages: *Print → Save as PDF* | Generated on the server, or kept as print pages |
| Certificate QR | Generated live in *Admin → Certificates* (loads a small QR library from jsDelivr) | Printed on every certificate |
| Corporate brochure | Link to `files/olive-academy-brochure.pdf`, which is not supplied yet | The file supplied by OLIVE TS |

## Requirement coverage (Phase 1: M and S)

| ID | Where |
|---|---|
| FR-01 Home | `#/` hero, FFC backing, the 3 CTAs, upcoming strip, client logos, accreditation |
| FR-02 Catalogue | `#/courses` search plus filters for category, format, city, duration and level, and sorting |
| FR-03 Course detail | `#/course/<slug>` with an outline PDF at `#/course/<slug>/outline` |
| FR-04 Calendar | `#/calendar` month and list views, filters, Export PDF |
| FR-05 Seat booking | `#/book/<session>`: multiple seats, participant details, seats update automatically, email and WhatsApp confirmation |
| FR-06 Payment | Card, JazzCash, Easypaisa, bank transfer with receipt; NTN/STRN invoice at `#/invoice/<ref>` |
| FR-07 Corporate booking | "Company" option: several nominees on one invoice or PO; pay-later for approved accounts |
| FR-08 In-house | `#/in-house`: creates a CRM lead and alerts BD (existing clients go to their key POC) |
| FR-09 Quotation | `#/quote`: lead tracked through New, Contacted, Proposal sent, Won or Lost |
| FR-10 GCC track | `#/gcc`: bundle, eligibility, documents checklist, CV registration sent to Manpower Services |
| FR-11 Verification | `#/verify?c=<no>` (the URL each QR code encodes) |
| FR-12 Trainers | `#/trainers` |
| FR-13 Credibility | `#/about`: Bureau Veritas IMS, NAVTTC, TEVTA, clients, case studies, gallery |
| FR-14 Downloads | `#/downloads` with optional email capture |
| FR-15 WhatsApp and contact | Floating button on every page, mobile CTA bar, `#/contact` |
| FR-16 Notifications | Confirmations, 3-day reminders, certificate-expiry reminders (*Admin → Certificates*) |
| FR-21 Admin | Courses, sessions, trainers, certificates, bookings, settings and banner; CSV import; roles |
| FR-22 Reports | Dashboard KPIs, leads by source and type, seat fill per session, course popularity; export to Excel (CSV) |
| FR-23 Blog | `#/blog` with LinkedIn and Facebook sharing |
| FR-17 Newsletter (C) | Sign-up form in the footer |

Phase 2 is not built: learner portal, corporate dashboard, LMS and Urdu pages.

## Updating the website by uploading documents

*Admin → Upload documents* (administrator and training coordinator) keeps the site up to date without a developer:

| Upload | File | Updates on the website |
|---|---|---|
| Training calendar | Excel (.xlsx/.xls) or CSV, one row per session | Calendar, course dates, seats, home page "Upcoming courses" |
| Course master list | Excel or CSV, one row per course | Catalogue, course pages, outlines, fees, categories |
| Trainers | Excel or CSV, one row per trainer | Trainers page, the trainer shown on each course |
| Certificates | Excel or CSV, one row per certificate | Certificate verification |
| Trainer photos | JPG/PNG, named after the trainer | Trainer cards |
| Client logos | JPG/PNG, named after the client | Client logos on the home and About pages |
| Gallery photos | JPG/PNG | About page gallery |

- **Templates and current data:** each spreadsheet card has *Template* and *Current data* downloads, plus *Copy for Excel*. The usual way to edit the site is to download the current data, edit it in Excel and upload it again.
- **Your existing sheets work too:** column names are matched flexibly ("Course Title", "Venue", "Capacity", "Start Date" and so on), and the header row can be anywhere in the first 20 rows. Dates can be typed like `05/01/2027`, `5 Jan 2027`, `5-7 Jan 2027` or entered as Excel dates.
- **Preview before anything changes:** every upload shows a row-by-row preview (new, update, remove, error) first. Nothing changes until *Apply*.
- **Two modes:** "Add and update", or "Replace all" for the calendar and certificates. Calendar sessions that already have online bookings are never removed.
- **Upload history:** every upload is logged with who made it, the file and the result.
- **Excel needs the internet:** reading .xlsx files loads SheetJS from cdnjs. Offline, save the sheet as CSV first.
- **PDF and Word files** can't be read into the site automatically. Copy their content into the Excel template.

In this prototype, uploads change the data in **your browser only**. In production the same screen saves to the server, so every visitor sees the update.

## Recommended production stack

A **custom build** (Next.js with PostgreSQL, hosted on managed cloud with a CDN) rather than WordPress. The deciding requirement is the CRM: every lead, quotation and corporate booking must reach it automatically, matched to the locked account and POC. The Phase 2 corporate dashboard and learner portal need the same data model. Both are much cleaner in code than in a plugin stack.

This prototype maps directly onto that build:

- Each function in `js/store.js` becomes one API endpoint.
- Each route in `js/app.js` becomes a page with a real, search-friendly URL, such as `/courses/confined-space-entry-and-rescue` instead of `#/course/...`.
- Server rendering gives the SEO meta tags, schema markup (already generated per course) and XML sitemap.

## Content to replace before launch

- All courses, fees and sessions are **generated demo data**. Replace them by uploading the course master list and the Annual Training Calendar in *Admin → Upload documents*.
- Trainer profiles, case studies and certificate holders are **samples**.
- Client logos are text placeholders. Use real logos only with each client's permission.
- The FFC backing statement and logo use must be approved by FFC.
- Policies are drafts. Fill in OLIVE TS NTN/STRN, bank details, address and phone in *Admin → Site settings*.
- Apply the brand colours and fonts from the OLIVE TS brand guidelines (`css/styles.css`, `:root` tokens).

## Files

```
index.html        page shell: header, footer, WhatsApp button, mobile CTA bar
css/styles.css    brand tokens, responsive layout, print styles
js/data.js        seed data (100 courses, 145 sessions, trainers, sample certificates)
js/store.js       data layer: bookings, CRM leads, notifications, verification
js/app.js         router and all public pages
js/admin.js       admin panel and reports
js/uploads.js     Admin → Upload documents (Excel/CSV and photo uploads)
```
