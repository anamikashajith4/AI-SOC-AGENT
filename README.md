# ThreatMind

A multi-agent security operations assistant. It scores network connection records with an
Isolation Forest, groups flagged events into incidents, explains them with SHAP and a
rule-based forensics engine, optionally writes a plain-English explanation with a language
model, and proposes response actions that a person must approve. Actions run in a sandbox only.

The system runs on **simulated traffic**: records replayed from the NSL-KDD dataset. It has
not been validated on a live network.

## What is inside

| Part | Technology |
|---|---|
| Backend API | FastAPI, SQLAlchemy, Alembic (MVC layers: models, schemas, controllers, services, core) |
| Database and queue | PostgreSQL and Redis, started with Docker Compose |
| Detection | scikit-learn Isolation Forest, SHAP |
| Dashboard | React, Vite, Framer Motion |
| Access control | JWT login, analyst and admin roles, login lockout, audit log |

## Requirements

Docker Desktop, Python 3.13, Node 24 and Git.

## Setup

1. **Clone and switch branch**

   ```
   git clone https://github.com/anamikashajith4/AI-SOC-AGENT.git
   cd AI-SOC-AGENT
   git checkout v2-upgrade
   ```

2. **Settings.** Copy `.env.example` to `.env` and fill it in. Generate the secret with
   `python -c "import secrets; print(secrets.token_hex(32))"`.

3. **Python packages**

   ```
   python -m venv venv
   .\venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   ```

4. **Database and queue**

   ```
   docker compose up -d
   docker compose ps
   ```

   Both containers should show healthy.

5. **Tables, roles and the first admin** (from the `backend` folder)

   ```
   cd backend
   alembic upgrade head
   python seed.py
   python create_admin.py
   ```

## Run

Use two terminals.

Backend (from `backend`, with the virtual environment active):

```
uvicorn app.main:app --port 8000
```

Dashboard (from `frontend`):

```
npm install
npm run dev
```

Open http://localhost:5173 and sign in. Use `localhost`, not `127.0.0.1`.
API documentation is at http://127.0.0.1:8000/docs.

## Tests

From the `backend` folder:

```
python -m pytest -q
```

The unit tests also run on every push through GitHub Actions.

## Evaluation

The scripts in `backend/tests` reproduce the reported results on NSL-KDD:
`evaluate_detectors.py`, `tune_isolation_forest.py`, `time_detectors.py` and
`grade_forensics.py`. Output is written to `backend/results`.

## Start a demo from a clean state

Stop the backend, then from `backend`:

```
python reset_demo_data.py
```

Type `RESET` to confirm. This deletes events, incidents, reports, actions and audit entries,
and keeps user accounts.

## Response policy

`backend/policy.yaml` decides which action is proposed for each severity, and whether it needs
approval. Internal addresses are isolated and never blocked.

## Limitations

- All data is simulated from NSL-KDD, a dataset from the 1990s.
- Response actions are recorded in a sandbox. No real firewall or host is changed.
- The optional AI explanation needs an API key and an internet connection. Without it, the
  rule-based report is still shown.



  Step 4: Run the reset when you're ready

You don't have to do this now. It deletes your test incidents and audit entries, so the Overview starts empty and fills over a few minutes. A good time is just before a showing.

Stop the backend (Ctrl+C).
From backend, with (venv) showing: python reset_demo_data.py, then type RESET.
Start the backend again and open the Overview.

Because every audit entry is cleared, the login lockout counts also restart, which is fine for a fresh start.