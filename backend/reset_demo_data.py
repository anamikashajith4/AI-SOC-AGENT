from sqlalchemy import text

from app.core.database import engine

if input("This deletes all events, incidents, reports, actions and audit entries.\n"
         "Accounts are kept. Type RESET to continue: ").strip() != "RESET":
    raise SystemExit("Cancelled.")

with engine.begin() as conn:
    conn.execute(text(
        "TRUNCATE TABLE approvals, response_actions, forensic_reports, incident_events, "
        "incidents, detections, events, audit_log RESTART IDENTITY CASCADE"
    ))
print("Demo data cleared. New events will start arriving from the stream.")