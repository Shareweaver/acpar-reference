# ACPAR: identity for AI agents, without a gatekeeper

[![OpenSSF Best Practices](https://www.bestpractices.dev/projects/18726/badge)](https://www.bestpractices.dev/projects/18726)

ACPAR lets you put a lock on your own AI server and decide which outside agents may use it. Each agent signs its requests with a key it made itself. Your server checks the signature on your own machine.

- **No permission needed.** Your public key is your identity. Nobody issues it, and nobody else can revoke it.
- **No central service.** Everything works offline. Using our registry is optional.
- **Shared warnings, no central blacklist.** Operators can warn each other about bad agents. You choose whom to listen to, and you have the last word.
- **Private AI stays private.** A model used only on your own network never needs any of this.
- **Nothing to install.** The gate has no npm packages. The Python version needs one package.

**Status:** early and not independently audited. Read [KNOWN_LIMITATIONS.md](KNOWN_LIMITATIONS.md) before relying on it.

**Who it is for today:** home and small-office servers with everyday business information, research labs, creators, and builders who want to keep their AI local. **Not for** clinics, banks, utilities, or anything that holds health, payment or legal case records. Those need [levels](SECURITY_LEVELS.md) that are not built.

## Install it with one command

You need an AI server that is already running, such as Ollama, LM Studio, vLLM or llama.cpp.

**Linux** (tested on Ubuntu and Alpine) **or Mac** (tested on macOS 15 and 26), in a terminal:

```bash
curl -fsSL https://raw.githubusercontent.com/shareweaver/acpar-reference/main/install.sh | sh
```

**Windows** (tested on Windows 10, 11 and Server 2025), in PowerShell:

```powershell
irm https://raw.githubusercontent.com/shareweaver/acpar-reference/main/install.ps1 | iex
```

It asks for no password. It puts everything in one folder, `.acpar`, in your home folder, plus the `acpar` command, and turns on every [level 1](SECURITY_LEVELS.md) protection. It finds your AI server by itself. You can [read the script](install.sh) first. If it says the full path of the command, such as `~/.local/bin/acpar`, use that instead of `acpar`.

```bash
acpar start      # runs the lock, until you press Ctrl+C
acpar check      # in a second terminal: is a stranger refused, and do you get through?
```

Now point your apps at `http://127.0.0.1:11435` instead of Ollama's own address. [examples/](examples/README.md) has copy-and-paste settings for Open WebUI, LangChain, LlamaIndex, CrewAI, Continue and others.

```bash
acpar add my-agent      # let in one more agent, with its own key
acpar remove my-agent   # shut it out, at once
acpar list
acpar autostart on      # start by itself with the computer (Linux only so far)
```

An agent that asks for three different closed things within an hour is put on hold until you release it. `acpar list` shows this, with the command that lets it back in. Your own apps on this computer are refused too, but never put on hold.

**What this does and does not protect.** The lock controls requests that go through it. On its own computer, any program can still talk to the AI server directly. It starts to matter when other computers or outside agents use your AI.

To update, stop ACPAR, run the install command again and start it. Your keys and settings stay. To remove it: `acpar autostart off` on Linux, then delete `~/.acpar` and `~/.local/bin/acpar`. That deletes your keys too.

### Let other computers in

You need a domain that points at the server, such as `ai.example.com`, ports 80 and 443 open, and [Caddy](https://caddyserver.com/docs/install), a free program that adds HTTPS:

```bash
acpar setup --address https://ai.example.com     # then stop and start ACPAR
sudo caddy reverse-proxy --from ai.example.com --to 127.0.0.1:8788
```

That runs until you close it. To keep it on, put this in `/etc/caddy/Caddyfile` and run `sudo systemctl reload caddy`:

```
ai.example.com {
	reverse_proxy 127.0.0.1:8788
}
```

On the other computer, install ACPAR too. It prints **"This computer's ID"**. No secret has to travel: give only that ID to the server.

```bash
acpar add my-laptop --id did:acpar:...           # on the server, then stop and start ACPAR
acpar connect --url https://ai.example.com       # on the laptop
```

Never open the AI server's own port, such as 11434, to the network. `acpar check` tells you if neighbors on your network can reach it. It cannot test from the internet.

**Prefer Docker?** [deploy/](deploy/README.md) runs HTTPS, the gate and Ollama together, on Linux, a VPS or a Mac.

## Do it by hand

You need Node.js 20 or newer. These commands also work with vLLM, llama.cpp, LM Studio or any HTTP server.

```bash
git clone https://github.com/shareweaver/acpar-reference.git
cd acpar-reference

# 1. Start the gate in front of Ollama
PROTECT_URL=http://127.0.0.1:11434 node sentry-node/server.js
```

On Windows PowerShell, use `$env:PROTECT_URL="http://127.0.0.1:11434"; node sentry-node/server.js`.

In a second terminal:

```bash
# 2. Make a key for your agent
node acpar/cli.js keygen --out agent-key.json

# 3. Without permission, the request is refused
node acpar/cli.js request --key agent-key.json --url http://127.0.0.1:8788/api/tags

# 4. Permit the agent, using the token only you can read
node acpar/cli.js register --key agent-key.json --registry http://127.0.0.1:8788 \
  --name my-agent --operator me --model llama3.1 \
  --weights sha256:0000000000000000000000000000000000000000000000000000000000000000 \
  --token "$(cat data/registration-token)"

# 5. Now it works
node acpar/cli.js request --key agent-key.json --url http://127.0.0.1:8788/api/tags
```

The zeros are a placeholder. `node acpar/cli.js weights <model file or folder>` gives you a real fingerprint.

Make sure outsiders can reach only the gate, not Ollama's own port. See [sentry-node/README.md](sentry-node/README.md) for Docker and other settings.

## Add it to your own code

JavaScript, on any server that uses the standard `Request` object:

```js
import { createGate } from './acpar/gate.js';

const gate = createGate({ audience: 'https://ai.example.com', allow: ['did:acpar:...'] });
const result = await gate(request);
if (!result.ok) return Response.json(result, { status: 403 });
```

Python (`pip install cryptography`, then copy `acpar/acpar.py`):

```python
import acpar

# As an agent
key = acpar.load_key("agent-key.json")
headers = {"X-ACPAR-Proof": acpar.sign_request(key, url, "POST", body)}
client = httpx.Client(auth=acpar.httpx_auth("agent-key.json"))  # or let httpx sign everything

# As a server
gate = acpar.Gate("https://ai.example.com", allow={"did:acpar:..."})
did = gate.check(header, method, path_with_query, body)  # raises AcparError if refused
```

## Works with Web Bot Auth

[Web Bot Auth](https://datatracker.ietf.org/doc/draft-ietf-webbotauth-httpsig-protocol/) is the draft internet standard that large AI companies are adopting for signed agents. Your gate understands it too, and you use the same key for both.

**Let in an agent that already signs this way.** List the address where its owner publishes its keys. Nobody else gets in.

```bash
ALLOW_WEB_BOTS=https://chatgpt.com PROTECT_URL=http://127.0.0.1:11434 node sentry-node/server.js
```

In your own code, use `createGate({ audience, allow: ['did:acpar:...'], webBots: ['https://chatgpt.com'] })`.

**Sign this way yourself,** for servers that expect it. Publish your public key list on your website, then name that website when you connect:

```bash
node acpar/cli.js directory --key agent-key.json > http-message-signatures-directory
# publish it at https://me.example.com/.well-known/http-message-signatures-directory
# with the type application/http-message-signatures-directory+json
node acpar/cli.js request --key agent-key.json --url https://site.example.com/ --web-bot-auth https://me.example.com
```

`connect` takes `--web-bot-auth` as well. An ACPAR gate that permits your identifier needs no website or key list: any address of yours will do.

Our tests check both directions against Cloudflare's `web-bot-auth` library. [SPEC.md](SPEC.md) explains where this gate is stricter than the draft.

## Permission slips and a record of what agents did

Two optional features of the self-hosted gate, modeled on [NIST's design tenets for agent identity](NIST_ALIGNMENT.md). NIST has not reviewed or endorsed them.

- **Mandates.** You sign what an agent may do, on which server and until when. The agent sends that with each request, and can pass on part of it only if you allow that.
- **Evidence.** The gate keeps a private record of every request it allows, including the agent's own signature. It can timestamp the record's fingerprint in Bitcoin, so anyone can check that it was not rewritten later. The record itself never leaves your computer.

[sentry-node/README.md](sentry-node/README.md#mandates) shows how to turn them on.

## Security levels and an immune response

`SECURITY_LEVEL=1` turns on every protection for a home server with private information: agents that keep breaking the rules are shut out, agents you chose can report others, and one command stops everything. [SECURITY_LEVELS.md](SECURITY_LEVELS.md) explains this, and what is still missing from levels 2 to 5.

## ACPAR Guard: the free anti-rogue agent for your AI server

The gate decides who gets in. [ACPAR Guard](guard/README.md) keeps watching afterwards. It looks for planted or swapped models, an Ollama that others can reach, changed system files, and agents that behave badly. It tells you in plain words, and can ask the gate to put an agent on hold. It is a watchdog, not a virus scanner, and its page says what it misses.

[Phone alerts](PHONE_ALERTS.md) send a notification to your phone when an agent needs your OK or something looks dangerous, and let you answer from there.

## Don't trust us

- **Run the tests:** `npm test`. They try forged, altered, copied and redirected proofs, and a rewritten log.
- **Audit our registry from your computer:** `npm run audit:log`. Run it again later, and it reports any rewritten history.
- **Have your own AI review the code.** There is a prompt at [openweightsource.com/transparency](https://openweightsource.com/transparency).
- **Write your own version** from [SPEC.md](SPEC.md).

### Every outbound connection

| Part | Connects to |
| --- | --- |
| Self-hosted gate | only `PROTECT_URL`, `UPSTREAM_REGISTRY_URL`, `WARNING_FEEDS`, `ALLOW_WEB_BOTS` and `NOTIFY_URL`, if you set them, and OpenTimestamps calendars if you set `BITCOIN_STAMP_HOURS` |
| ACPAR Guard | only this computer, and an address you type after `rules show` or `rules install` |
| `gate.js` | only the `registry`, `webBots` and warning feeds you choose, if any |
| `acpar.py` | nothing |
| Command-line tool | only the address you give it |
| `install.sh`, `install.ps1` | GitHub, and nodejs.org if you have no Node.js 20 or newer |
| `acpar setup`, `start`, `check` | only this computer, and your `--address` if you set one |
| Cloudflare version and `scripts/anchor-sth.js` | OpenTimestamps calendars, plus the registry being checked |

## Host your own public registry on Cloudflare

```bash
npm install
cp wrangler.jsonc.example wrangler.jsonc
npx wrangler d1 create my-acpar-registry      # put the database_id in wrangler.jsonc
npx wrangler d1 execute my-acpar-registry --remote --file=schema.sql
node acpar/cli.js keygen --out log-key.json   # signs your public log: back it up
npx wrangler secret put LOG_KEY < log-key.json
npm run deploy
```

This also deploys the openweightsource.com website in `src/`, so change its content first.

### Be a witness

A registry could show different logs to different people. Witnesses catch that. You check the log with your own key and publish what you saw:

```bash
node acpar/cli.js keygen --out witness-key.json
node acpar/cli.js witness --key witness-key.json --registry https://openweightsource.com \
  --state audit.json --out witness.json
```

Host `witness.json` anywhere and run the command daily. Anyone can then compare: `node acpar/cli.js audit --registry https://openweightsource.com --witness did:acpar:...=https://you.example/witness.json`. On GitHub, a fork can do this for you: see `.github/workflows/witness.yml`.

## Help wanted

The most useful things right now are attempts to break the gate, independent witnesses, and versions in other languages. Please open an issue. [CONTRIBUTING.md](CONTRIBUTING.md) explains how to send a change, and [CHANGELOG.md](CHANGELOG.md) lists what changed in each version. Report security problems privately, as described in [SECURITY.md](SECURITY.md).

## License

Free for everyone, including commercial use. The code is under the [MIT License](LICENSE). ACPAR is patent pending, and the [patent license](PATENT_NOTICE.md) is free for everyone too.
