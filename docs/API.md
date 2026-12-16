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

### GET /api/installers/me/documents/ (installer)
The installer's uploaded verification documents (newest first). Each: `{"id", "doc_type", "original_name", "content_type", "file_size", "uploaded_at"}`.

### POST /api/installers/me/documents/ (installer)
Multipart form-data upload: `doc_type` (`cac_certificate`, `certification`, `tax_clearance`, or `other`) and `file` (PDF, JPEG, or PNG verified by file signature, max 2 MB, max 5 documents per installer). Response `201`: the document metadata.

### DELETE /api/installers/me/documents/<id>/ (installer)
Deletes one of the installer's own documents. Response `204`.

### GET /api/installers/admin/<id>/documents/ (admin)
Lists all verification documents uploaded by installer `<id>`.

### GET /api/installers/admin/documents/<doc_id>/download/ (admin)
Downloads the raw file (`Content-Disposition: attachment`). Never public.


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

### POST /api/quotations/requests/<id>/cancel/ (customer)
Cancels an `open` quotation request owned by the customer, marks any `submitted` quotations as `rejected`, and sets request status to `cancelled`. Response `200`: updated request object.

### POST /api/quotations/<id>/withdraw/ (approved installer)
Withdraws and deletes the installer's own `submitted` quotation while the parent request is still `open`. Response `204`.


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


## 6. Notifications (login required)

### GET /api/notifications/
Paginated list of the current user's notifications (newest first). Optional query: `?unread=true`. Each: `{"id", "event_type", "title", "message", "is_read", "created_at"}`.

### GET /api/notifications/unread-count/
Response `200`: `{"unread_count": <int>}`.

### POST /api/notifications/<id>/read/
Marks one of the user's notifications as read. Response `200`: updated notification object.

### POST /api/notifications/read-all/
Marks all unread notifications for the user as read. Response `200`: `{"marked_read": <int>}`.

## 7. Admin activity feed (admin)

### GET /api/admin-panel/activity/
Paginated chronological feed of key platform events (newest first). Optional query: `?event_type=<type>`. Each: `{"id", "event_type", "summary", "actor_email", "created_at"}`.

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
