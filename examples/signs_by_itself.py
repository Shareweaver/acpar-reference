"""An agent that signs its own requests, so its computer needs no ACPAR connection running.

pip install openai cryptography     and copy acpar/acpar.py next to this file

ACPAR_URL is the address of the lock, and ACPAR_KEY the key file from "acpar add my-agent".
"""

import os

import acpar
import httpx
from openai import OpenAI

url = os.environ.get("ACPAR_URL", "http://127.0.0.1:8788")
signing = httpx.Client(auth=acpar.httpx_auth(os.environ.get("ACPAR_KEY", "my-agent.json")), timeout=300)

client = OpenAI(base_url=f"{url}/v1", api_key="unused", http_client=signing)
answer = client.chat.completions.create(
    model=os.environ.get("MODEL", "llama3.2"),
    messages=[{"role": "user", "content": "Say hello in five words."}],
)
print(answer.choices[0].message.content)
