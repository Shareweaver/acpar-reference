# Use your protected AI from apps and agents

First [install ACPAR](../README.md#install-it-with-one-command) and run `acpar start`. Then most apps need one changed setting: their address.

| Your app asks for | Give it |
| --- | --- |
| an Ollama address | `http://127.0.0.1:11435` |
| an OpenAI-style "base URL" | `http://127.0.0.1:11435/v1` |
| an API key | any word, such as `unused` |

That is port 1143**5**. Ollama itself uses 1143**4**, and an app that still points there goes around the lock.

Every program on your computer that uses this address counts as you. To tell your agents apart, stop them one by one, or limit each, give each its own key: see [An agent with its own key](#an-agent-with-its-own-key).

In these examples, change `llama3.2` to a model you have. `acpar check` lists them.

## Open WebUI

Without Docker:

```bash
pip install open-webui
OLLAMA_BASE_URL=http://127.0.0.1:11435 open-webui serve
```

With Docker on Linux, then open http://localhost:8080:

```bash
docker run -d --network=host -v open-webui:/app/backend/data \
  -e OLLAMA_BASE_URL=http://127.0.0.1:11435 --name open-webui ghcr.io/open-webui/open-webui:main
```

With Docker Desktop on Windows or Mac, first let apps inside Docker in with `acpar setup --docker on`, and stop and start ACPAR. Every container on that computer can then use your AI. Then run this and open http://localhost:3000:

```bash
docker run -d -p 3000:8080 -v open-webui:/app/backend/data -e OLLAMA_BASE_URL=http://host.docker.internal:11435 --name open-webui ghcr.io/open-webui/open-webui:main
```

- **Already have Open WebUI?** Change the address under Admin Settings, Connections. Once saved there, it wins over `OLLAMA_BASE_URL`.
- **"Exceeds the available context size"?** Open WebUI sends long instructions with each question. Give Ollama more room by starting it with `OLLAMA_CONTEXT_LENGTH=16384`. This needs more memory.
- **Downloading and deleting models** from Open WebUI is refused, because the lock lets apps use models, not change them. Use `ollama pull` instead.
- Leave its "Direct Connections" off. Those come from your web browser, and the lock refuses web pages.

## LangChain

```python
from langchain_openai import ChatOpenAI

model = ChatOpenAI(model="llama3.2", base_url="http://127.0.0.1:11435/v1", api_key="unused")
```

[langchain_agent.py](langchain_agent.py) is a whole agent with a tool.

## LlamaIndex

```python
from llama_index.llms.ollama import Ollama

llm = Ollama(model="llama3.2", base_url="http://127.0.0.1:11435", request_timeout=300)
```

Whole file: [llamaindex_app.py](llamaindex_app.py)

## CrewAI

```python
from crewai import LLM

llm = LLM(model="openai/llama3.2", base_url="http://127.0.0.1:11435/v1", api_key="unused")
```

Whole file: [crewai_agent.py](crewai_agent.py)

## Continue

In Continue's `config.yaml`:

```yaml
name: My own AI
version: 0.0.1
schema: v1
models:
  - name: My own AI
    provider: ollama
    model: llama3.2
    apiBase: http://127.0.0.1:11435
```

## Anything that speaks to OpenAI

[openai_app.py](openai_app.py) and [openai_app.mjs](openai_app.mjs) use OpenAI's own libraries. Many other tools read these two settings:

```bash
export OPENAI_BASE_URL=http://127.0.0.1:11435/v1 OPENAI_API_KEY=unused
```

## An agent with its own key

```bash
acpar add my-agent       # makes a key and prints where it is. Then stop and start ACPAR
```

In Python, one line signs everything the agent sends, and nothing else has to run beside it:

```python
signing = httpx.Client(auth=acpar.httpx_auth("my-agent.json"))
client = OpenAI(base_url="http://127.0.0.1:8788/v1", api_key="unused", http_client=signing)
```

LangChain's `ChatOpenAI` takes `http_client=signing` too. Its asynchronous calls need `http_async_client=httpx.AsyncClient(auth=...)` as well. Whole file: [signs_by_itself.py](signs_by_itself.py)

`acpar remove my-agent` shuts it out at once.

## From another computer

The AI server needs a web address with HTTPS first: see [Let other computers in](../README.md#let-other-computers-in). Then, on the computer with the app, install ACPAR and run:

```bash
acpar connect --url https://ai.example.com
```

The examples above now work there, unchanged, except Open WebUI in Docker Desktop.

## What was tested

On December 25, 2026, on Linux with a real Ollama 0.40 and small models: every Python and JavaScript file here, Continue's command-line version with the settings above, and a chat in Open WebUI without Docker. **Not tested:** the two Docker commands for Open WebUI, Continue inside an editor, and these apps on Windows or a Mac.
