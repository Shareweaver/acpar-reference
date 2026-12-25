"""An ordinary OpenAI-style app. Only base_url is special.

pip install openai
"""

import os

from openai import OpenAI

client = OpenAI(base_url="http://127.0.0.1:11435/v1", api_key="unused")
answer = client.chat.completions.create(
    model=os.environ.get("MODEL", "llama3.2"),
    messages=[{"role": "user", "content": "Say hello in five words."}],
)
print(answer.choices[0].message.content)
