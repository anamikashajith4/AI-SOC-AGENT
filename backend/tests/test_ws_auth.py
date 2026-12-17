import asyncio
import json
import urllib.request
from getpass import getpass

import websockets

BASE = "127.0.0.1:8000"


def login(username: str, password: str) -> str:
    req = urllib.request.Request(
        f"http://{BASE}/auth/login",
        data=json.dumps({"username": username, "password": password}).encode(),
        headers={"Content-Type": "application/json"},
    )
    return json.load(urllib.request.urlopen(req))["access_token"]


async def main():
    try:
        async with websockets.connect(f"ws://{BASE}/ws/events") as ws:
            await asyncio.wait_for(ws.recv(), timeout=5)
            print("NO TOKEN: connected (BAD)")
    except Exception as e:
        print("NO TOKEN: rejected (good) ->", type(e).__name__)

    token = login(input("Username: "), getpass("Password: "))
    async with websockets.connect(f"ws://{BASE}/ws/events?token={token}") as ws:
        msg = json.loads(await asyncio.wait_for(ws.recv(), timeout=10))
        print("WITH TOKEN: received event", msg["event_id"])


asyncio.run(main())