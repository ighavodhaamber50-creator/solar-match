# Solar Match

*Making reliable solar energy easier to access.*

Solar Match is a web platform for Nigeria that connects customers with verified solar installation
companies. Customers describe their needs, compare quotations from installers they choose, and leave
reviews. Installers apply for verification, receive requests and quote on them. Administrators verify
installers, moderate reviews and handle reports.

## Repository layout

| Folder | Contents |
|---|---|
| `backend/` | Django REST Framework API (PostgreSQL) |
| `frontend/` | React app (to be added) |
| `docs/API.md` | API reference: every endpoint, request and response |

## Backend setup (Windows, PowerShell)

Prerequisites: Python 3.13, PostgreSQL 17, Git.

**1. Create the database and a limited user** (you will be asked for the `postgres` password):

```powershell
psql -U postgres -h localhost
```

Then, inside `psql`:

```sql
CREATE USER solarmatch_user CREATEDB;
\password solarmatch_user
CREATE DATABASE solarmatch OWNER solarmatch_user ENCODING 'UTF8';
\q
```

**2. Install the project:**

```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
```

Keep the project outside OneDrive. Creating the virtual environment inside a synced folder can hang.

**3. Configure the environment.** Copy the example file and edit the copy:

```powershell
Copy-Item .env.example .env
python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"
```

Put the generated key in `DJANGO_SECRET_KEY` and the `solarmatch_user` password in `DB_PASSWORD`.
Never commit `.env`; it is already ignored by Git.

| Variable | Purpose |
|---|---|
| `DJANGO_SECRET_KEY` | Django's signing key (keep secret) |
| `DJANGO_DEBUG` | `True` for development only |
| `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT` | PostgreSQL connection |
| `DJANGO_ALLOWED_HOSTS` | Comma-separated hosts the API may serve |
| `CORS_ALLOWED_ORIGINS` | Comma-separated frontend origins (default `http://localhost:5173`) |
| `GOOGLE_CLIENT_ID` | Google OAuth Web client ID, shared with the frontend (not a secret) |

**4. Create tables, an admin account, and run the server:**

```powershell
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```

The API is then at `http://127.0.0.1:8000/api/`.

**5. Run the tests:**

```powershell
python manage.py test accounts installers quotations reviews assessments reports adminpanel
```

## API reference

See [`docs/API.md`](docs/API.md) for every endpoint, the roles that may call it, and notes for the
frontend (token refresh, CORS, Google sign-in, rate limits).
