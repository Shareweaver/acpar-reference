# Put the gate in front of Ollama

```
agent or app -> HTTPS (Caddy) -> gate (checks the signature) -> Ollama
```

Only ports 80 and 443 are open. Ollama has no open port, so nothing can go around the gate.
The same folder works on a plain Linux computer, a cheap VPS, a Linux box with an NVIDIA card,
and a Mac.

## 1. Start it

You need Docker with Compose 2, and Node.js 20 or newer for the command-line tool.

```sh
node acpar/cli.js keygen --out agent-key.json    # prints your did:acpar:... identifier
cd deploy
cp .env.example .env                             # put that identifier in ALLOW_DIDS
docker compose up -d --build
docker compose exec ollama ollama pull llama3.2:1b
```

`agent-key.json` belongs on the computer that *uses* the AI. If that is not the server, make the
key there and copy only the identifier to the server.

`DOMAIN=localhost` is for trying it on one computer. For a server that others reach, point a domain
at it and set `DOMAIN=ai.example.com`. Caddy then gets a normal HTTPS certificate by itself; ports
80 and 443 must be reachable from the internet.

## 2. Use it from ordinary apps

Most apps cannot sign requests. Run the connector on the computer where the app runs:

```sh
node acpar/cli.js connect --key agent-key.json --url https://ai.example.com
```

Then point the app at `http://127.0.0.1:11435` (Ollama apps) or `http://127.0.0.1:11435/v1`
(OpenAI-style apps, with any API key). The connector signs each request. It listens on that computer
only and refuses web pages, but any program running on that computer can use it while it is on.

With `DOMAIN=localhost`, first tell Node.js to trust the local certificate:

```sh
docker compose cp https:/data/caddy/pki/authorities/local/root.crt caddy-root.crt
export NODE_EXTRA_CA_CERTS=$PWD/caddy-root.crt     # PowerShell: $env:NODE_EXTRA_CA_CERTS="$PWD\caddy-root.crt"
```

## 3. Move it to your own hardware

**Linux with an NVIDIA card.** Install the NVIDIA driver and the
[NVIDIA Container Toolkit](https://docs.ollama.com/docker), then uncomment the `compose.nvidia.yml`
line in `.env` and run `docker compose up -d`. `docker compose exec ollama ollama ps` should show
the model on the GPU.

**Mac.** Docker on a Mac cannot use the graphics chip, so install the normal Ollama app and Docker
Desktop. Uncomment the `compose.mac.yml` line in `.env` and run `docker compose up -d`. Leave
Ollama's "expose to the network" setting off, or others on your network can go around the gate.

Copy `.env` to the new computer and point the domain at it. Agents keep their keys, and nothing
changes for them. Download your models again there.

## What agents can and cannot do

- Permitted agents can chat, generate, make embeddings and list models. They cannot download, delete
  or replace models. The list is `ALLOW_PATHS` in `compose.yml`.
- To remove an agent, delete it from `ALLOW_DIDS` and run `docker compose up -d`.
- To accept agents that registered themselves with a registry you trust, add
  `UPSTREAM_REGISTRY_URL` to the gate in `compose.yml`. Anyone can register there, so this
  proves who is calling, not that they are welcome.
- There is no limit on how much a permitted agent may use the model.
- The gate proves which key signed a request. It cannot prove which model or person is behind it.
