# Self-hosted gate

This runs a gate and a private registry on your own computer. It has no npm packages and makes no outbound connections unless you set one of the two addresses below.

```bash
node sentry-node/server.js                  # Node.js 20+
cd sentry-node && docker compose up --build   # or Docker
```

| Setting | Default | Meaning |
| --- | --- | --- |
| `PROTECT_URL` | none | forward permitted requests here, such as `http://127.0.0.1:11434` |
| `PUBLIC_URL` | `http://127.0.0.1:8788` | the address agents use, such as `https://ai.example.com`. Agents sign for this exact address |
| `HOST`, `PORT` | `127.0.0.1`, `8788` | where to listen |
| `DATA_DIR` | `./data` | ledger, log key and registration token |
| `UPSTREAM_REGISTRY_URL` | none | also accept every agent that registry lists as active |
| `ALLOW_WEB_BOTS` | none | agents that sign with Web Bot Auth, by the address that publishes their keys, such as `https://chatgpt.com`, separated by commas |
| `WARNING_FEEDS` | none | operators whose warnings you follow: `did:acpar:...=https://...`, separated by commas |
| `WARNING_THRESHOLD` | more than half | how many of them must agree before an agent is blocked |
| `WARNING_IGNORE` | none | identifiers you trust despite any warning |
| `MAX_BODY_MB` | `10` | largest request body |

**Think before setting `UPSTREAM_REGISTRY_URL`.** Anyone can join a public registry, so this lets in any agent with a valid key.

**Registering an agent** needs the token in `DATA_DIR/registration-token`. With Docker: `docker compose exec sentry cat /data/registration-token`.

**Shared warnings** let operators tell each other about bad agents without a central list. To publish your own, make an operator key and host the resulting file anywhere:

```bash
node acpar/cli.js keygen --out operator-key.json
node acpar/cli.js warn --key operator-key.json --feed warnings.json --about did:acpar:... --reason spam
```

Lists expire after 30 days unless you run `refresh`, so old mistakes fade. You choose whom to follow, and you can overrule any warning.

**Before opening it to other computers,** put HTTPS in front with Caddy, nginx or Cloudflare Tunnel, set `PUBLIC_URL`, and block direct access to the AI server's own port. The proxy must keep the path and query unchanged.

The server behind the gate receives the agent's identifier in `X-ACPAR-DID`. The gate removes any copy sent by the caller.
