def test_health(api):
    assert api.client.get("/health").json() == {"status": "ok"}


def test_login_success(api):
    r = api.client.post("/auth/login", json={"username": "test_admin",
                                             "password": api.passwords["test_admin"]})
    assert r.status_code == 200
    assert r.json()["role"] == "admin"
    assert r.json()["access_token"]


def test_wrong_password_and_unknown_user_get_the_same_answer(api):
    wrong = api.client.post("/auth/login", json={"username": "test_admin", "password": "nope-nope"})
    unknown = api.client.post("/auth/login", json={"username": "nobody_here", "password": "nope-nope"})
    assert wrong.status_code == unknown.status_code == 401
    assert wrong.json()["detail"] == unknown.json()["detail"] == "Invalid username or password"


def test_protected_routes_need_a_token(api):
    for path in ("/auth/me", "/incidents", "/stats", "/events", "/actions", "/audit", "/reports"):
        assert api.client.get(path).status_code in (401, 403), path


def test_lockout_after_repeated_failures(api):
    for _ in range(5):
        r = api.client.post("/auth/login", json={"username": "test_locked", "password": "wrong-pass"})
        assert r.status_code == 401
    r = api.client.post("/auth/login", json={"username": "test_locked",
                                             "password": api.passwords["test_locked"]})
    assert r.status_code == 429
    assert "Too many" in r.json()["detail"]
    assert "retry-after" in r.headers


def test_analyst_cannot_manage_users(api):
    h = api.login("test_analyst")
    assert api.client.get("/users", headers=h).status_code == 403
    body = {"username": "sneaky", "password": "Sneaky@1234", "role": "admin"}
    assert api.client.post("/users", headers=h, json=body).status_code == 403


def test_admin_can_list_users(api):
    h = api.login("test_admin")
    r = api.client.get("/users", headers=h)
    assert r.status_code == 200
    assert {"test_admin", "test_analyst"} <= {u["username"] for u in r.json()}


def test_admin_creates_disables_and_deletes_a_user(api):
    h = api.login("test_admin")
    body = {"username": "temp_user", "password": "Temp@12345", "role": "analyst"}
    r = api.client.post("/users", headers=h, json=body)
    assert r.status_code == 201
    uid = r.json()["id"]
    assert api.client.post("/users", headers=h, json=body).status_code == 409

    login = api.client.post("/auth/login", json={"username": "temp_user", "password": "Temp@12345"})
    th = {"Authorization": f"Bearer {login.json()['access_token']}"}
    assert api.client.get("/auth/me", headers=th).status_code == 200

    assert api.client.patch(f"/users/{uid}", headers=h, json={"is_active": False}).status_code == 200
    assert api.client.get("/auth/me", headers=th).status_code == 401  # old token stops working at once
    assert api.client.post("/auth/login", json={"username": "temp_user",
                                                "password": "Temp@12345"}).status_code == 401

    assert api.client.delete(f"/users/{uid}", headers=h).status_code == 200


def test_admin_cannot_disable_or_delete_themselves(api):
    h = api.login("test_admin")
    me = next(u for u in api.client.get("/users", headers=h).json() if u["username"] == "test_admin")
    assert api.client.patch(f"/users/{me['id']}", headers=h, json={"is_active": False}).status_code == 409
    assert api.client.delete(f"/users/{me['id']}", headers=h).status_code == 409


def test_incident_list_and_detail(api):
    h = api.login("test_analyst")
    listed = api.client.get("/incidents", headers=h)
    assert listed.status_code == 200
    assert api.ids["inc_a"] in {i["id"] for i in listed.json()}
    detail = api.client.get(f"/incidents/{api.ids['inc_a']}", headers=h).json()
    assert len(detail["events"]) == 4
    assert api.client.get("/incidents/999999", headers=h).status_code == 404


def test_response_workflow_from_investigation_to_rollback(api):
    h = api.login("test_analyst")
    inc = api.ids["inc_a"]

    assert api.client.post(f"/incidents/{inc}/propose-action", headers=h).status_code == 409

    r = api.client.post(f"/incidents/{inc}/investigate", headers=h)
    assert r.status_code == 200
    report = r.json()
    assert report["attack_type"] == "syn_flood"
    assert report["writer"] == "template"
    assert report["top_features"][0]["feature"] == "serror_rate"

    r = api.client.post(f"/incidents/{inc}/propose-action", headers=h)
    assert r.status_code == 200
    action = r.json()
    assert action["action_type"] == "block_ip"
    assert action["status"] == "proposed" and action["requires_approval"] is True
    aid = action["id"]

    again = api.client.post(f"/incidents/{inc}/propose-action", headers=h)
    assert again.json()["id"] == aid  # no duplicate

    assert api.client.post(f"/actions/{aid}/execute", headers=h).status_code == 409  # not approved yet
    approved = api.client.post(f"/actions/{aid}/approve", headers=h, json={"note": "checked"})
    assert approved.status_code == 200 and approved.json()["status"] == "approved"
    assert api.client.post(f"/actions/{aid}/approve", headers=h).status_code == 409

    executed = api.client.post(f"/actions/{aid}/execute", headers=h)
    assert executed.status_code == 200 and executed.json()["status"] == "executed"
    blocked = api.client.get("/sandbox/blocked", headers=h).json()
    assert aid in {b["action_id"] for b in blocked}

    rolled = api.client.post(f"/actions/{aid}/rollback", headers=h)
    assert rolled.status_code == 200 and rolled.json()["status"] == "rolled_back"
    assert aid not in {b["action_id"] for b in api.client.get("/sandbox/blocked", headers=h).json()}

    events = {e["event_type"] for e in api.client.get("/audit?limit=100", headers=h).json()}
    assert {"report_generated", "action_proposed", "action_approved",
            "action_executed", "action_rolled_back"} <= events


def test_rejecting_an_action_returns_the_incident_to_investigation(api):
    h = api.login("test_analyst")
    inc = api.ids["inc_b"]
    assert api.client.post(f"/incidents/{inc}/investigate", headers=h).status_code == 200
    action = api.client.post(f"/incidents/{inc}/propose-action", headers=h).json()
    rejected = api.client.post(f"/actions/{action['id']}/reject", headers=h)
    assert rejected.status_code == 200 and rejected.json()["status"] == "rejected"
    assert api.client.get(f"/incidents/{inc}", headers=h).json()["status"] == "investigating"


def test_analyst_can_resolve_an_incident(api):
    h = api.login("test_analyst")
    inc = api.ids["inc_c"]
    bad = api.client.post(f"/incidents/{inc}/resolve", headers=h, json={"resolution": "bogus"})
    assert bad.status_code == 422
    r = api.client.post(f"/incidents/{inc}/resolve", headers=h,
                        json={"resolution": "threat_handled", "note": "contained"})
    assert r.status_code == 200
    assert r.json()["status"] == "resolved"
    assert r.json()["resolved_by"] == "test_analyst"


def test_ai_explanation_degrades_gracefully_without_a_key(api):
    h = api.login("test_analyst")
    assert api.client.post(f"/incidents/{api.ids['inc_c']}/explain-ai", headers=h).status_code == 409
    r = api.client.post(f"/incidents/{api.ids['inc_a']}/explain-ai", headers=h)
    assert r.status_code == 503
    assert "not configured" in r.json()["detail"]
    assert api.client.get(f"/incidents/{api.ids['inc_a']}/report", headers=h).status_code == 200