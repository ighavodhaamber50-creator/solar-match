# Solar Match: master project prompt (backend + frontend + Google sign-in)

## 0. How to use this file (instructions for the AI)
You are Claude, helping me with the project "Solar Match". Read this whole file before answering. Then ask me which part I am working on:
(a) backend, (b) frontend, (c) Google sign-in, (d) deployment and operations, or (e) the final presentation.

Rules you must follow:
1. This file is the source of truth. Never invent endpoints, fields, settings, commands or results. If you are not sure, say so and ask me to paste
   the relevant file or terminal output.
2. Items marked VERIFIED were proven by tests or live checks. Items marked UNCONFIRMED or NOT DONE are not. Never treat them as done.
3. Explain the concept and the reason BEFORE showing code. Do not hand me large amounts of code without explaining the architecture.
4. I work on Windows 11 with PowerShell, inside VS Code's integrated terminal. All commands must work there. Give me one stage at a time, with a
   clear check at the end, and ask me to paste the output.
5. Never ask me to paste secrets (passwords, secret keys, API keys, database connection strings, Google client secret). If a secret is needed,
   use a method where I enter it hidden or copy it from the clipboard.
6. Keep changes small and tested. Do not add features nobody asked for. Keep frontend and backend responsibilities separate. Any change to an API
   response must also be written into docs/API.md.
7. When you give me code that writes many files, also explain in plain language what each file does, so I can explain it to my teacher.

## 1. The project
Solar Match is a web platform for Nigeria that connects customers with verified solar installation companies. Tagline: "Making reliable solar energy
easier to access." It is a two-person university project that will be presented on the frontend developer's laptop. The teacher asked for a fully
functional website: Google sign-in and every feature working properly, not a mock-up.

People: the **backend developer** (Django, PostgreSQL, APIs, security, deployment) and the **frontend developer** (React). The frontend developer has
confirmed that the Google sign-in button is required.

Users of the platform:
- **Customers**: browse and filter verified installers, run a solar needs assessment, request quotations from up to 5 chosen installers, compare
  quotations, accept one, review the installer, read learning guides, report accounts.
- **Installers**: register, create a business profile (admin approval required), list their services, receive quotation requests, send quotations.
  Planned: upload verification documents.
- **Admins**: approve or reject installers, moderate reviews, resolve reports, manage users (search, deactivate, verify email), publish learning
  guides, see platform statistics. Planned: an activity feed.

## 2. Architecture and environments
Browser (React app, Vite dev server, http://localhost:5173 on the frontend developer's laptop)
  -> HTTPS JSON requests with a JWT
  -> Django REST API on Render (free web service, Frankfurt): https://solar-match.onrender.com/api
  -> PostgreSQL on Neon (free plan, Frankfurt, direct connection).
Also: GitHub (private repository, auto-deploys to Render on push to main), Google Identity Services (sign-in), Brevo (planned, email over HTTPS).
Local development: Django on the backend developer's laptop with a local PostgreSQL 17 database, project folder C:\Dev\SolarMatch (never inside OneDrive,
which breaks virtual environments).

Repository layout:
- backend/   Django project: config/ (settings, urls, dburl.py), apps accounts, installers, quotations, reviews, assessments, reports, adminpanel, learning;
             scripts/walkthrough.ps1 (local end-to-end test), scripts/live_check.ps1 (production smoke test), requirements.txt, manage.py
- docs/      API.md (endpoint reference, checked against the real routes), this prompt
- README.md  setup instructions
- frontend/  the React app (built by the frontend developer; location may differ)

## 3. Backend: what is built (all code is tested)
Stack: Python 3.13, Django 6.1, Django REST Framework, simplejwt (JWT with token blacklist), PostgreSQL, psycopg 3, WhiteNoise, gunicorn, google-auth.
- **accounts**: custom email-based User with role (customer, installer, admin). Register (customer or installer only), login, refresh, logout, me,
  Google sign-in, email verification, resend verification, password reset request and confirm.
- **installers**: installer profile with verification status (pending, approved, rejected). Admin verify endpoint. Public directory (approved only)
  with filters state, city, q, service, plus average rating, review count and services. Installer services (add, edit, delete, max 20, unique names).
- **quotations**: customer request to 1 to 5 approved installers; installer inbox; one quotation per installer per request; accept (closes request,
  rejects others, reveals the customer's contact details to the winner only); my quotations.
- **reviews**: one review per accepted quotation by that customer; admin moderation (hide with note, restore); public list with rating summary.
- **assessments**: server-side solar sizing calculator (daily energy, peak load, inverter, battery, panels) with stored assumptions and a mandatory disclaimer.
- **reports**: any user can report another; duplicates blocked; admin resolve with a note.
- **adminpanel**: user list and filters, deactivate or reactivate (blocks login and kills tokens at once), manual email verification, platform statistics.
- **learning**: educational articles with categories, search, drafts and publishing, admin management.
- Plumbing: /healthz/ health check, DATABASE_URL support, JSON-only responses in production, pagination everywhere.

Security (VERIFIED by tests): hashed passwords with validators; role checks on every endpoint; private data hidden (contact details, emails, drafts);
JWT access 30 minutes, refresh 7 days with rotation and blacklist on logout; rate limits (login, register, Google, logout, verify: 10 per minute per IP;
resend verification and password reset request: 5 per hour; anonymous 120 per minute; logged in 300 per minute); email verification required before
login; password reset links last 1 hour and work once; a password reset revokes all refresh tokens; HTTPS redirect, secure cookies and HSTS in production;
Google sign-in cancels any unverified pre-registration of the same email (anti account pre-hijacking).

Quality: 136 automated tests pass locally (python manage.py test accounts installers quotations reviews assessments reports adminpanel config learning);
the API reference matches all 41 API routes.

## 4. Google sign-in (end to end)
How it works: the browser shows Google's button. The user signs in on Google's own pop-up (our app never sees the Google password). Google gives the
browser a signed ID token ("credential"). The browser POSTs it to POST /api/auth/google/. Django verifies it with Google's public keys (signature,
expiry, audience equals our Client ID, issuer), requires Google's email_verified flag, then finds or creates the user and returns our own JWTs.
Backend facts (VERIFIED by tests with Google mocked; NEVER yet tested with a real Google token):
- Request: { "credential": "<Google ID token>", "role": "customer" | "installer" } (role optional, used only when a new account is created; admin is rejected).
- Response: 201 for a new account, 200 for an existing one: { access, refresh, created, user }.
- An existing account keeps its role (a customer cannot become an installer by sending role). New Google accounts get an unusable password and a verified
  email. An unverified pre-registered account with the same email loses its password and old tokens. Disabled accounts get 403. Bad or unverified
  Google credentials get 401. The endpoint is rate limited.
- Backend setting: the environment variable GOOGLE_CLIENT_ID must equal the Client ID the frontend uses. It is not secret. The client secret is not used.
Google Cloud setup (NOT DONE yet; the backend developer does this in the browser, about 10 minutes):
1. console.cloud.google.com -> create a project named Solar Match -> open Google Auth Platform -> Get started: app name Solar Match, support email,
   audience External, contact email.
2. Audience page: keep the app in Testing. Add as test users every Google account that will sign in during development and the presentation
   (both developers, the teacher, test accounts). In Testing mode ONLY these accounts can sign in.
3. Clients -> Create client -> Web application. Authorized JavaScript origins (scheme + host + port only, no path, no wildcard):
   http://localhost:5173 and http://localhost, plus the exact address of the deployed frontend later. Leave redirect URIs empty.
4. Copy the Client ID (ends in .apps.googleusercontent.com). Give it to the frontend developer and add it in Render -> the service -> Environment as
   GOOGLE_CLIENT_ID (Render redeploys).
Frontend steps (NOT DONE yet): install @react-oauth/google; wrap the app in GoogleOAuthProvider with clientId from VITE_GOOGLE_CLIENT_ID; render the
GoogleLogin component; in onSuccess send credentialResponse.credential to /auth/google/; store tokens exactly like a normal login; on the Register page
ask customer or installer first and send it as role; on the Login page send no role; if created is true show a welcome and, for installers, send them to
create a business profile. For development over http on localhost, make the Vite dev server send the header Referrer-Policy: no-referrer-when-downgrade
(vite.config, server.headers). Google accounts have no password; they can use "forgot password" to set one.
Testing checklist: (1) sign in with a test-user Google account, expect 201 and created true; (2) sign out and in again, expect 200 and created false;
(3) as admin, GET /admin-panel/users/ shows the account with email_verified true; (4) removing the origin from Google's client makes the button fail
(proof the setting matters); (5) a wrong GOOGLE_CLIENT_ID on Render makes the backend return 401 "Invalid Google credential".
Troubleshooting: 401 invalid credential = Client ID mismatch between frontend and Render, or an expired token; button error about origin = the exact page
address is missing from Authorized JavaScript origins; "access blocked" or "not verified" = the account is not a test user; browser CORS error = the app
address is missing from CORS_ALLOWED_ORIGINS on Render; 403 = the account was deactivated by an admin.

## 5. Authentication flow for the frontend (summary; details in the API reference)
Register -> (email must be verified; unverified login returns 403 with code email_not_verified) -> login -> GET /auth/me/ for role -> role dashboard.
Access token in memory; refresh token rotates on every refresh (save the NEW one); on 401 refresh once and retry; logout posts the refresh token.
Email links open the frontend at /verify-email?token=... and /reset-password?uid=...&token=... (both pages must exist).

## 6. Deployment and operations
- Render web service: Root Directory backend; Build Command: pip install -r requirements.txt && python manage.py collectstatic --noinput && python manage.py migrate --noinput;
  Start Command: gunicorn config.wsgi:application --bind 0.0.0.0:$PORT; Health Check Path /healthz/; instance type Free; auto-deploy on commit to main.
- Render environment variables: PYTHON_VERSION (3.13.5), DJANGO_SECRET_KEY (a production-only key), DJANGO_DEBUG=False, DATABASE_URL (Neon DIRECT connection
  string, not the pooled one), CORS_ALLOWED_ORIGINS, FRONTEND_URL, GOOGLE_CLIENT_ID (when ready). The service's own hostname is allowed automatically.
- Other backend settings supported: DJANGO_ALLOWED_HOSTS, DEFAULT_FROM_EMAIL, BREVO_API_KEY + EMAIL_SENDER_ADDRESS + EMAIL_SENDER_NAME (email over HTTPS),
  EMAIL_HOST and related (SMTP; blocked on Render's free tier), THROTTLE_AUTH and THROTTLE_EMAIL (override rate limits).
- Free-tier behaviour: the server sleeps after about 15 idle minutes (first request up to about a minute); logins take 4 to 5 seconds; Neon's compute also
  suspends when idle. Warm both up before presenting. Neon's free plan keeps only about 6 hours of history, so there are no real backups.
- Secrets handling: never commit .env; never paste secrets in chat. To run commands against the production database the backend developer copies the Neon direct
  connection string to the clipboard and a script reads it from there into DATABASE_URL for that command only, then clears it.
- Local commands (from C:\Dev\SolarMatch\backend after .\venv\Scripts\Activate.ps1): python manage.py runserver; python manage.py test <apps>; .\scripts\walkthrough.ps1
  (43 checks, starts its own server, cleans up); .\scripts\live_check.ps1 (production smoke test, 19 checks, cleans up its own data).
- Django 6.1 notes: email is configured with the new MAILERS setting (not EMAIL_BACKEND); custom mail backends must not accept positional arguments.
- PowerShell notes: red "NativeCommandError" text after a python command is only stderr noise; files written with -Encoding utf8 get a BOM, so read them with
  utf-8-sig; LF to CRLF warnings from Git are harmless.

## 7. STATUS SNAPSHOT (check dates; verify before relying on it)
VERIFIED: everything in section 3 locally (136 tests). Production smoke test passed 19 of 19 against an earlier deploy (before the email backend, admin email
verification, learning articles and installer services). Admin login on production works. Neon holds the production tables.
UNCONFIRMED: whether Render has deployed the newest commits (email backend, admin verify-email endpoint, learning articles, installer services). At the last
check, GET /api/learning/categories/ on the live site returned 404, so the live server was still running older code. First action: in Render open Events, check
Auto-Deploy is On commit, click Manual Deploy -> Deploy latest commit, and read the build log. The build now also runs migrate against Neon.
NOT DONE: Google Client ID creation and configuration; real email delivery; demo data on the live site; installer verification documents; notifications;
admin activity feed; cancel request; withdraw quotation; frontend (in progress by the frontend developer); GitHub Actions; the rehearsal.
OPEN DECISIONS: whether the team owns a domain (Brevo will not send as a gmail.com address; without a domain it sends from its own address and may land in
spam); the exact address of the frontend (CORS and Google origins must match it exactly, localhost and 127.0.0.1 are different origins).

## 8. REMAINING WORK: backend (in this order)
Stage 0 (blocking): get the latest code live on Render and confirm with the live endpoints /api/learning/categories/ (expects 5 categories).
Stage B, installer verification documents: model InstallerDocument (installer, type such as cac_certificate, certification, tax_clearance, other; the file stored in
  the database because Render's free disk is not persistent; content type; size; original name; uploaded_at). Limits: PDF, JPEG or PNG only, checked by file
  signature, max 2 MB each, max 5 per installer. Endpoints: installer uploads, lists and deletes own documents; admin lists an installer's documents and
  downloads them; nobody else, never public. Tests for every rule. Update docs/API.md.
Stage C: in-app notifications created by Django signals (installer: new request, quotation accepted or rejected, profile approved or rejected, new review;
  customer: new quotation; admin: new report, new application) with endpoints for list, unread count, mark read, mark all read; an admin activity feed of key
  events; customers can cancel an open request; installers can withdraw a submitted quotation while the request is open. Tests and docs.
Stage D: a management command seed_demo that is safe to rerun: at least 6 solid learning articles written for Nigerian homeowners, 6 approved installers with
  services and reviews, 3 demo logins (customer, installer, admin) with pre-verified emails and random passwords printed once and never committed, sample requests
  and quotations; real email through Brevo if a sender is available; GOOGLE_CLIENT_ID in Render; the frontend's address in CORS_ALLOWED_ORIGINS; a warm-up script;
  an updated live check; a rehearsal on the frontend developer's laptop; a screen recording as a backup.
Extras if time allows: GitHub Actions that run the tests on every push; error logging; a README deployment section; a Postman collection; the paid Render plan
  (about five times faster logins; needs a dollar card).

## 9. REMAINING WORK: frontend (the frontend developer builds; keep in this order)
Environment: VITE_API_URL=https://solar-match.onrender.com/api and VITE_GOOGLE_CLIENT_ID. Stack: ______ (fill in).
1. Setup, API client with token handling (auth header, refresh once on 401 then retry, save the rotated refresh token).
2. Auth context and route guards by role.
3. Auth pages: register, login, check-your-email, verify-email page, forgot and reset password, Google button (section 4).
4. Public pages: home, installer directory (search, filters state, city and service, ratings, services, pagination), installer profile with reviews,
   learning hub (list, category filter, search, article page).
5. Customer: assessment form (repeating appliance rows; always show the disclaimer), request quotations (choose 1 to 5 installers), my requests, request detail
   with the comparison table (cheapest first) and Accept, review form, report a user, profile.
6. Installer: business profile with status banner (pending, approved, rejected with reason), services manager, inbox, quote form, my quotations, contact details
   after acceptance, a clear "waiting for approval" screen (the inbox returns 403 until approved).
7. Admin: statistics, installer applications (approve, reject with reason), users (search, filter, deactivate, verify email), review moderation, reports queue,
   learning content manager.
8. Later, when the backend ships them: document upload, notifications bell, admin activity feed, cancel request, withdraw quotation.
9. Polish: loading states (the server can be slow), friendly error messages for 400, 401, 403, 404 and 429, empty states, mobile layout, accessibility.
Acceptance: every screen works against the LIVE API with the demo logins; any mismatch with docs/API.md is reported to the backend developer immediately.

## 10. Presentation plan
- One week before: Google Client ID done, CORS has the real frontend address, live site up to date, demo data loaded.
- Three days before: the full customer, installer and admin journey runs in the browser on the frontend developer's laptop.
- One day before: run scripts\live_check.ps1, do a full rehearsal, record a backup video.
- On the day, 15 minutes before: wake the API and the database by opening the site and logging in once; confirm internet access; have the demo logins, the test-user Google
  accounts and the backup video ready. Expect logins to pause for 4 to 5 seconds.

## 11. Working agreements with the backend developer (my preferences)
Explain concepts first. Step by step, one stage at a time, with checkpoints. Verify instead of assuming; never say a step is done until I confirm it. Use small tested
changes. Offer a short code tour of any part I have not written myself, because I must be able to explain this code to my teacher.

---

# API reference (generated from the real code and checked against every route)
# Solar Match API reference

Backend: Django REST Framework. This document is the contract between backend and frontend.
Base URL in development: `http://127.0.0.1:8000`. All endpoints live under `/api/`.

## Conventions

- **Format:** JSON requests and responses (`Content-Type: application/json`).
- **Authentication:** send `Authorization: Bearer <access token>` on every endpoint marked "login required".
  Access tokens last 30 minutes. Refresh tokens last 7 days and **rotate** (see Refresh).
- **Pagination:** list endpoints return `{"count", "next", "previous", "results": [...]}` with 20 items per page.
  Use `?page=2` for the next page.
- **Money:** whole naira as integers (for example `2400000` means 2,400,000 naira). Format with the naira sign and separators in the UI.
- **Dates:** `valid_until` is `YYYY-MM-DD`. Timestamps are ISO 8601 in UTC.
- **Errors:**
  - `400` validation error: `{"field_name": ["message"]}` or `{"detail": "message"}`
  - `401` not logged in, token expired, or account deactivated
  - `403` logged in but the wrong role (or an installer whose profile is not yet approved)
  - `404` not found, or not yours (other people's records return 404, never their data)
  - `429` too many attempts. Login, register, Google sign-in and logout allow 10 per minute per IP. Resend-verification and password-reset requests allow 5 per hour per IP.
- **Roles:** `customer`, `installer`, `admin`. Admins cannot be created through the API.

## Access at a glance

| Area | Who can call it |
|---|---|
| Register, login, Google, refresh, logout | Anyone |
| `/api/auth/me/` | Any logged-in user |
| Installer directory and detail, installer reviews | Anyone (approved installers only) |
| Installer profile (`/me/`) | Installer |
| Quotation requests, accepting a quotation, reviews, assessments | Customer |
| Inbox, submitting quotations, my quotations | Approved installer |
| Reporting a user | Any logged-in user |
| Verification, review moderation, report resolution, user management, stats | Admin |

## 1. Authentication

### POST /api/auth/register/
Body: `email` (required, unique), `password` (required, at least 8 characters, not too common), `first_name`, `last_name`, `phone_number` (all optional), `role` (`customer` or `installer`, default `customer`).
Response `201`: `{"id", "email", "first_name", "last_name", "phone_number", "role"}`. The password is never returned.
`role: "admin"` is rejected with `400`.
A verification email is sent, and the account cannot log in until the link in it has been used.

### POST /api/auth/login/
Body: `{"email", "password"}`. Response `200`: `{"access", "refresh"}`. `401` for wrong credentials or a deactivated account.
`403` with `{"detail": "...", "code": "email_not_verified"}` when the password is correct but the email has not been verified yet. Show a "check your inbox" message with a resend button.
After login, call `/api/auth/me/` to learn the user's role and decide which screens to show.

### POST /api/auth/google/
Body: `{"credential": "<Google ID token>", "role": "customer" | "installer"}` (`role` is only used the first time an account is created).
Response: `201` for a new account or `200` for an existing one, with
`{"access", "refresh", "created": true|false, "user": {...}}`.
`401` for an invalid or unverified Google credential. An existing account keeps its role.
Requires `GOOGLE_CLIENT_ID` in the backend `.env`, the same Client ID the frontend uses for the Google button.

### POST /api/auth/refresh/
Body: `{"refresh"}`. Response `200`: `{"access", "refresh"}`.
**The response contains a NEW refresh token. Save it and discard the old one: the old one stops working immediately.**
`401` if the token is expired, already used, or revoked.

### POST /api/auth/logout/
Body: `{"refresh"}`. Response `204`. Revokes the refresh token. Call it when the user logs out. `400` if the token is missing or invalid.

### POST /api/auth/verify-email/
Body: `{"token"}`, taken from the link in the verification email. Response `200`: `{"detail": "..."}`. `400` if the link is invalid or expired (links last 3 days). Safe to call twice.

### POST /api/auth/resend-verification/
Body: `{"email"}`. Always responds `200` with the same message, whether or not the account exists or still needs verification, so it cannot be used to discover registered emails. Limited to 5 requests per hour per IP.

### POST /api/auth/password-reset/
Body: `{"email"}`. Always responds `200` with the same message. If the account exists, an email with a reset link (valid for 1 hour) is sent. Limited to 5 requests per hour per IP.

### POST /api/auth/password-reset/confirm/
Body: `{"uid", "token", "password"}`, taken from the link in the email. Response `200`. `400` for an invalid, expired or already used link, or a weak password. A successful reset also marks the email as verified and revokes every refresh token, so the user is logged out everywhere (an access token stays valid until it expires, at most 30 minutes).

### GET /api/auth/me/ (login required)
Response: `{"id", "email", "first_name", "last_name", "phone_number", "role", "email_verified"}`.
`PATCH` the same URL to update `first_name`, `last_name` or `phone_number`. `id`, `email` and `role` are read-only.

## 2. Installers

Installer profile object: `{"id", "company_name", "description", "state", "city", "years_in_business", "website", "verification_status", "rejection_reason", "verified_at", "created_at", "services"}`.
`verification_status` is `pending`, `approved` or `rejected`. Installers cannot change it.

### GET /api/installers/
Public directory. Only approved installers appear. Query parameters: `state`, `city` (case-insensitive exact match), `q` (company name contains), `service` (a service category such as `maintenance`), `page`.
Each item: `{"id", "company_name", "description", "state", "city", "years_in_business", "website", "average_rating", "review_count", "services"}`.
`average_rating` is a number rounded to one decimal, or `null` if there are no reviews yet.

### GET /api/installers/<id>/
Public detail, same fields as a directory item. `404` if the installer is not approved.

### GET /api/installers/me/ (installer)
The installer's own profile. `404` if they have not created one yet.

### POST /api/installers/me/ (installer)
Body: `company_name`, `state`, `city` (required); `description`, `years_in_business`, `website` (optional).
Response `201`: the profile with `verification_status: "pending"`. `400` if the installer already has a profile.

### PATCH /api/installers/me/ (installer)
Partial update of the profile fields. If the profile was `rejected`, editing it returns it to `pending` for a new review.

### GET /api/installers/admin/ (admin)
Applications list. Query: `status` (`pending`, `approved`, `rejected`), `page`. Each item is the profile plus `user_email`.

### POST /api/installers/admin/<id>/verify/ (admin)
Body: `{"status": "approved" | "rejected", "reason": "..."}`. `reason` is required when rejecting.
Response `200`: the profile (with `user_email`).

### GET /api/installers/me/services/ (installer)
The installer's own services, alphabetical. Each: `{"id", "name", "category", "description", "starting_price"}`. `category` is `installation`, `battery_inverter`, `maintenance`, `repair` or `consultation`. `starting_price` is whole naira or `null`.

### POST /api/installers/me/services/ (installer)
Body: `name`, `category` (required); `description`, `starting_price` (optional). Response `201`: the service. `400` for a duplicate name (ignoring case), an invalid value, or more than 20 services. `404` if the installer has not created a profile yet.

### PATCH /api/installers/me/services/<id>/ (installer)
Partial update of the installer's own service. `404` for anyone else's service.

### DELETE /api/installers/me/services/<id>/ (installer)
Response `204`.

Services are public: they appear in the `services` list of each directory entry and of `GET /api/installers/<id>/` for approved installers.

## 3. Quotations

Quotation object: `{"id", "installer_id", "company_name", "amount", "system_description", "estimated_duration_days", "valid_until", "notes", "status", "created_at"}`.
`status` is `submitted`, `accepted` or `rejected`.

Quotation request object: `{"id", "property_type", "state", "city", "description", "budget_min", "budget_max", "status", "created_at", "installers": [{"id", "company_name"}], "quotations": [quotation, ...]}`.
`property_type` is `residential` or `commercial`. Request `status` is `open` or `accepted`. Quotations inside a request are sorted by amount, lowest first, so a comparison screen can show them in order.

### POST /api/quotations/requests/ (customer)
Body: `property_type`, `state`, `city`, `description` (required); `budget_min`, `budget_max` (optional, min must not exceed max); `installer_ids`: a list of 1 to 5 approved installer ids from the directory.
Response `201`: the request object. `400` if any installer is not approved or there are more than five.

### GET /api/quotations/requests/ (customer)
The customer's own requests, paginated, newest first.

### GET /api/quotations/requests/<id>/ (customer)
One of the customer's own requests, including all quotations received. Use this for the comparison screen.

### POST /api/quotations/<id>/accept/ (customer)
No body. `<id>` is the **quotation** id. Accepts that quotation, rejects the others, and closes the request. Response `200`: the request object.
`400` if the request was already decided or the quotation has expired.

### GET /api/quotations/inbox/ (approved installer)
Requests sent to this installer, paginated. Query: `status` (`open`, `accepted`).
Each item: `{"id", "property_type", "state", "city", "description", "budget_min", "budget_max", "status", "created_at", "customer_first_name", "my_quotation", "customer_contact"}`.
`my_quotation` is the installer's own quotation or `null`. `customer_contact` is `null` until **this installer's** quotation is accepted, and then it is `{"email", "phone_number"}`. Never show contact details before then.

### POST /api/quotations/inbox/<id>/quote/ (approved installer)
`<id>` is the **request** id. Body: `amount` (whole naira, at least 1), `system_description`, `estimated_duration_days` (at least 1), `valid_until` (not in the past) (required); `notes` (optional).
Response `201`: the quotation. `400` if the request is no longer open or the installer already quoted. `404` if the request was not sent to this installer.

### GET /api/quotations/mine/ (approved installer)
The installer's own quotations, paginated, newest first.

## 4. Reviews

### POST /api/reviews/ (customer)
Body: `{"quotation_id", "rating": 1-5, "comment"}` (`comment` optional).
Only the customer who **accepted** that quotation can review it, once. Response `201`: `{"id", "rating", "comment", "reviewer_name", "created_at"}`.
`reviewer_name` looks like "Chidi O." (first name and last initial). Emails are never public.

### GET /api/reviews/installers/<id>/
Public. `<id>` is the installer profile id. Paginated visible reviews plus a summary:
`{"count", "next", "previous", "results": [review, ...], "average_rating", "review_count"}`. `404` if the installer is not approved.

### GET /api/reviews/admin/ (admin)
Query: `status` (`visible`, `hidden`), `page`. Items: `{"id", "rating", "comment", "status", "moderation_note", "customer_email", "installer_id", "company_name", "created_at"}`.

### POST /api/reviews/admin/<id>/moderate/ (admin)
Body: `{"status": "visible" | "hidden", "note": "..."}`. `note` is required when hiding. Hidden reviews disappear from public lists and from the averages.

## 5. Solar needs assessment (customer)

### POST /api/assessments/
Body:

```json
{
  "property_type": "residential",
  "objective": "backup_power",
  "state": "Oyo",
  "city": "Ibadan",
  "budget": 3000000,
  "appliances": [
    {"name": "Refrigerator", "watts": 150, "quantity": 1, "hours_per_day": 8}
  ]
}
```

`objective` is `backup_power`, `reduce_bills` or `off_grid`. `budget` is optional. `appliances` has 1 to 50 items; `watts` is 1 to 50000, `quantity` 1 to 500, `hours_per_day` 0.1 to 24.
Response `201`: the submitted values plus the **server-calculated** results:
`daily_energy_wh`, `peak_load_w`, `recommended_inverter_va`, `recommended_battery_wh`, `recommended_array_wp`, `recommended_panels`, `assumptions` (the numbers used, such as peak sun hours), `disclaimer`, `id`, `created_at`.
The client cannot supply its own results. **Always show the `disclaimer` text next to the estimate.**

### GET /api/assessments/
The customer's own assessments, paginated. `GET /api/assessments/<id>/` returns one.

## 6. Reports

### POST /api/reports/ (login required)
Body: `{"reported_user_id", "reason": "spam" | "fraud" | "abuse" | "poor_work" | "other", "details"}` (`details` optional).
Response `201`: `{"id", "reported_user_id", "reason", "details", "status", "created_at"}`.
`400` if reporting yourself, a user that does not exist, or someone you already have an open report about.
`GET /api/reports/` lists the reports you made.

### GET /api/reports/admin/ (admin)
Query: `status` (`open`, `actioned`, `dismissed`), `page`. Items include `reporter_email`, `reported_user_id`, `reported_user_email`, `resolution_note`, `resolved_at`.

### POST /api/reports/admin/<id>/resolve/ (admin)
Body: `{"status": "actioned" | "dismissed", "note": "..."}`. `note` is required. A report can be resolved once.

## 7. Admin panel (admin)

### GET /api/admin-panel/users/
Query: `role`, `is_active` (`true` or `false`), `q` (searches email and names), `page`.
Items: `{"id", "email", "first_name", "last_name", "phone_number", "role", "email_verified", "is_active", "date_joined", "last_login"}`.

### POST /api/admin-panel/users/<id>/active/
Body: `{"is_active": true | false}`. A deactivated user cannot log in and their existing tokens stop working immediately.
`400` when trying to change your own account or another administrator.

### POST /api/admin-panel/users/<id>/verify-email/
No body. Marks the account's email address as verified, so the person can log in without using an email link. Use it when a verification email did not arrive. Response `200`: the user object (with `"email_verified": true`).

### GET /api/admin-panel/stats/
Response:

```json
{
  "users": {"total": 4, "active": 4, "by_role": {"customer": 1, "installer": 1, "admin": 2}},
  "installers": {"pending": 0, "approved": 1, "rejected": 0},
  "quotation_requests": {"open": 0, "accepted": 1},
  "quotations": {"submitted": 0, "accepted": 1, "rejected": 0},
  "reviews": {"visible": 1, "hidden": 0},
  "reports": {"open": 0},
  "assessments": {"total": 1}
}
```

## 8. Learning resources

Short guides about solar energy for customers (how a system works, sizing, costs, choosing an installer, maintenance). Written and published by admins.

### GET /api/learning/
Public. Published articles only. Query: `category`, `q` (searches title, summary and text), `page` (12 per page). Items: `{"id", "title", "slug", "category", "category_label", "summary", "published_at"}`.

### GET /api/learning/categories/
Public. The categories for a filter menu: `[{"value": "basics", "label": "Solar basics"}, ...]`.

### GET /api/learning/<slug>/
Public. One published article with its full `body` (plain text with simple Markdown). `404` for drafts and unknown slugs.

### GET /api/learning/admin/ (admin)
All articles including drafts. Query: `published` (`true` or `false`), `page`. Items also include `author_email`.

### POST /api/learning/admin/ (admin)
Body: `title`, `category`, `summary` (up to 300 characters), `body` (required); `slug` (optional, generated from the title when omitted), `published` (default false). `400` for a reserved or duplicate slug.

### GET /api/learning/admin/<id>/ (admin)
One article. `PATCH` edits it (publishing sets `published_at` the first time) and `DELETE` removes it.

## Notes for the frontend

1. **Tokens:** keep the access token in memory. On a `401`, call refresh once, save **both** new tokens, and retry the request. If refresh fails, send the user to login.
2. **Routing by role:** after login or Google sign-in, call `/api/auth/me/` and use `role` to choose the dashboard (customer, installer or admin).
3. **Installers awaiting approval** can create and edit their profile but get `403` on the inbox and quoting endpoints. Show them "pending review" or the `rejection_reason`.
4. **CORS:** the backend only accepts requests from origins listed in `CORS_ALLOWED_ORIGINS` in its `.env`. Tell the backend developer the dev server URL (default `http://localhost:5173`).
5. **Google button:** use Google Identity Services with the shared Client ID, then send the returned `credential` to `/api/auth/google/`.
6. **Contact details** appear only in `customer_contact`, and only after acceptance. Do not try to build them from other fields.
7. **Rate limits:** on `429`, show "Too many attempts, please try again in a minute."
8. **Email links:** emails point to `<frontend>/verify-email?token=...` and `<frontend>/reset-password?uid=...&token=...`. The frontend must provide those two pages, read the values from the URL, and send them to the matching endpoint.
9. **Unverified accounts:** after registering, show "check your email" instead of logging the user in. Offer a resend button that calls `/api/auth/resend-verification/`.

---
Generated on 2026-12-16 19:25
