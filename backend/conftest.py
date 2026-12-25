import os

# Set before anything imports the app: tests never touch the real database or the real AI service.
os.environ["POSTGRES_DB"] = "threatmind_test"
os.environ["LLM_API_KEY"] = ""

from datetime import datetime, timezone
from types import SimpleNamespace

import pytest

PASSWORDS = {
    "test_admin": "Admin@1234",
    "test_analyst": "Analyst@1234",
    "test_locked": "Locked@1234",
}


def _ensure_database(settings):
    import psycopg

    with psycopg.connect(
        host=settings.POSTGRES_HOST, port=settings.POSTGRES_PORT, user=settings.POSTGRES_USER,
        password=settings.POSTGRES_PASSWORD, dbname="postgres", autocommit=True, connect_timeout=3,
    ) as conn:
        found = conn.execute(
            "select 1 from pg_database where datname = %s", (settings.POSTGRES_DB,)
        ).fetchone()
        if not found:
            conn.execute(f'create database "{settings.POSTGRES_DB}"')


def _seed(SessionLocal, m):
    from app.core.security import hash_password

    now = datetime.now(timezone.utc)
    ids = {}
    with SessionLocal() as db:
        roles = {name: m.Role(name=name) for name in ("analyst", "admin")}
        db.add_all(roles.values())
        db.flush()
        for name, role in (("test_admin", "admin"), ("test_analyst", "analyst"), ("test_locked", "analyst")):
            db.add(m.User(username=name, password_hash=hash_password(PASSWORDS[name]),
                          role_id=roles[role].id))

        for key, ip in (("inc_a", "203.0.113.50"), ("inc_b", "203.0.113.60"), ("inc_c", "203.0.113.70")):
            inc = m.Incident(title=f"Suspicious activity from {ip}", src_ip=ip, severity="critical",
                             status="new", alert_count=4, worst_score=-0.2308,
                             first_seen=now, last_seen=now)
            db.add(inc)
            db.flush()
            for _ in range(4):
                ev = m.Event(src_ip=ip, protocol="tcp", service="private", flag="S0", src_bytes=0,
                             dst_bytes=0, num_failed_logins=0, serror_rate=1.0, features={},
                             sim_label="neptune")
                db.add(ev)
                db.flush()
                db.add(m.Detection(
                    event_id=ev.id, model_name="isolation_forest", model_version="test",
                    anomaly_score=-0.2308, is_malicious=True, severity="critical",
                    shap_values={"features": [
                        {"feature": "serror_rate", "shap": -6.39, "value": 1.0},
                        {"feature": "flag", "shap": -2.44, "value": "S0"},
                    ]},
                ))
                db.add(m.IncidentEvent(incident_id=inc.id, event_id=ev.id))
            ids[key] = inc.id
        db.commit()
    return ids


@pytest.fixture(scope="session")
def api():
    from app.core.config import settings

    assert settings.POSTGRES_DB == "threatmind_test", "refusing to run against a real database"
    try:
        _ensure_database(settings)
        from fastapi.testclient import TestClient

        from app import models as _models
        from app.core.database import Base, SessionLocal, engine
        from app.main import app as fastapi_app
    except Exception as exc:  # no database, or heavy packages missing (for example in CI)
        pytest.skip(f"integration environment not available: {exc}")

    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    ids = _seed(SessionLocal, _models)
    client = TestClient(fastapi_app)  # not used as a context manager, so the live stream never starts

    def login(username):
        r = client.post("/auth/login", json={"username": username, "password": PASSWORDS[username]})
        assert r.status_code == 200, r.text
        return {"Authorization": f"Bearer {r.json()['access_token']}"}

    return SimpleNamespace(client=client, ids=ids, passwords=PASSWORDS, login=login)