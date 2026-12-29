# Solar Match (frontend)

*Making reliable solar energy easier to access.*

The React website for Solar Match, a platform that connects customers in Nigeria with verified solar
installers. It talks to the Solar Match REST API (Django) and follows `docs/API.md` from the backend
repository.

## What it does

| Role | Features |
|---|---|
| Visitor | Home page, installer directory (search by name, state, city, service), installer profiles with services and reviews, learning guides |
| Customer | Solar needs assessment, request quotations from up to 5 installers, compare quotations (cheapest first), accept one, review the installer, report a user, edit profile |
| Installer | Business profile with approval status, services manager, inbox of customer requests, quote form, list of sent quotations |
| Admin | Statistics, approve or reject installer applications, user management (search, deactivate, verify email), review moderation, reports queue, learning article manager |
| Everyone | Register, log in, Google sign-in, verify email, forgot and reset password |

## Requirements

- A current LTS release of [Node.js](https://nodejs.org) (includes npm)
- The Solar Match backend, either the live one or a local copy

## Setup

```powershell
git clone <this repository's address>
cd solar-match-frontend
npm install
Copy-Item .env.example .env      # on Mac or Linux: cp .env.example .env
```

Open `.env` and fill in the values (see below), then start the app:

```powershell
npm run dev
```

Open **http://localhost:5173**. Use `localhost`, not `127.0.0.1`, because the backend only allows that
origin (CORS).

## Environment variables

| Variable | Purpose |
|---|---|
| `VITE_API_URL` | The API address, ending in `/api`. Live: `https://solar-match.onrender.com/api`. Local backend: `http://127.0.0.1:8000/api` |
| `VITE_GOOGLE_CLIENT_ID` | Google OAuth Web client ID. Leave it empty and the Google buttons are hidden |

Vite reads `.env` only at startup, so restart `npm run dev` after changing it.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Starts the development server |
| `npm run build` | Makes the production build in `dist/` |
| `npm run preview` | Serves the production build locally |
| `npm run lint` | Checks the code with ESLint |

## Project structure

```
src/
  api/          one file per area of the API (auth, installers, customer, installer, admin ...)
                client.js adds the token and refreshes it once on a 401
  components/   shared pieces; ui/ holds buttons, inputs, badges, dialogs
  context/      AuthProvider (who is logged in) and InstallerProvider (installer profile)
  hooks/        useApi (loading, error and data for any API call), usePageTitle
  layouts/      PublicLayout, AuthLayout, DashboardLayout (role-based sidebar)
  pages/        public, auth, customer, installer, admin, shared
  routes/       AppRouter and ProtectedRoute (role guards)
  utils/        formatting helpers (naira, dates) and labels
```

## How it works

- **Tokens:** the access token (30 minutes) is kept in memory. The refresh token is kept in
  `sessionStorage`, so a page reload keeps you signed in and closing the tab signs you out. On a 401 the
  client refreshes once, saves both new tokens (they rotate) and retries the request.
- **Roles:** after login, `/api/auth/me/` gives the role. Route guards send each role to its own
  dashboard and keep it out of the others.
- **Money:** whole naira integers, formatted with `Intl.NumberFormat("en-NG")`.
- **Server numbers:** assessment results are never calculated in the browser.
- **Contact details:** shown to an installer only from the `customer_contact` field, which the API sends
  after a quotation is accepted.

## Notes for testing

- The backend's free hosting sleeps when idle, so the first request can take about a minute. Pages show
  loading states while they wait.
- Demo accounts come from the backend command `python manage.py seed_demo`.
- With a local backend, verification and password-reset emails print in the terminal running the
  server. Replace `=3D` with `=` and join any line that ends in `=` before opening a link.
- While the Google app is in testing mode, only Google accounts on its test-user list can sign in.
- The "Report this installer" link on an installer's profile appears only when the API includes
  `user_id` in the installer detail response.
- There are no automated tests yet. The app was tested by hand against a local copy of the backend.
