import json
import urllib.error
import urllib.request
from pathlib import Path

from dotenv import dotenv_values

env = dotenv_values(Path(__file__).resolve().parents[2] / ".env")
key = env.get("LLM_API_KEY")
base = env.get("LLM_BASE_URL")
model = env.get("LLM_MODEL")
if not (key and base and model):
    raise SystemExit("LLM_API_KEY, LLM_BASE_URL and LLM_MODEL must all be set in .env")

body = {
    "model": model,
    "messages": [{"role": "user", "content": "In one sentence, what is a SYN flood attack?"}],
    "max_tokens": 600,
}
req = urllib.request.Request(
    base.rstrip("/") + "/chat/completions",
    data=json.dumps(body).encode(),
    headers={
        "Authorization": f"Bearer {key}",
        "Content-Type": "application/json",
        "User-Agent": "threatmind-test/1.0",
    },
)
try:
    with urllib.request.urlopen(req, timeout=30) as resp:
        data = json.load(resp)
    print("Model:", data.get("model"))
    print("Answer:", data["choices"][0]["message"].get("content"))
    print("Tokens used:", data.get("usage"))
except urllib.error.HTTPError as e:
    print("HTTP error", e.code)
    print(e.read().decode()[:400])