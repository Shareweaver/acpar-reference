# Self-hosted gate

This runs a gate and a private registry on your own computer. It has no npm packages and makes no outbound connections unless you turn on a setting below that needs one.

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
| `SECURITY_LEVEL` | none | `1` turns on every protection for a home server. See [SECURITY_LEVELS.md](../SECURITY_LEVELS.md) |
| `ALLOW_DIDS` | none | agents you permit without registering them, separated by commas |
| `ALLOW_PATHS` | usual model paths | the only paths agents may use, separated by commas. `all` opens every path, including those that delete models |
| `APPROVE_PATHS` | none | paths that need [your OK on a separate device](../SECURITY_LEVELS.md#your-ok-on-a-separate-device) every time |
| `OWNER_URL` | none | another address where [your own phone page](../PHONE_ALERTS.md) opens. Agents keep using `PUBLIC_URL` |
| `AGENT_NAMES` | none | your own names for agents on that page: `my-laptop=did:acpar:...`, separated by commas |
| `NOTIFY_URL` | none | where to send a short, fixed message when something waits for you or an agent was put on hold |
| `PUBLIC_REGISTRY` | off | `1` lets anyone read this gate's list of registered agents. Without it, that needs the registration token. Other gates that use this one as their registry need it |
| `MAX_PER_MINUTE` | no limit; `120` at level 1 | signed requests one agent may make per minute |
| `GUARDS` | none | your own watcher agents. One report from a guard holds an agent for 24 hours |
| `REPORTERS` | none | agents whose reports about other agents count together |
| `REPORTS_NEEDED` | more than half | how many reporters must agree, never fewer than 2 |
| `BADGE_ISSUERS` | none | guards whose [badges](../SECURITY_LEVELS.md#badges) you believe. Every request then also needs one |
| `UPSTREAM_REGISTRY_URL` | none | also accept every agent that registry lists as active |
| `ALLOW_WEB_BOTS` | none | agents that sign with Web Bot Auth, by the address that publishes their keys, such as `https://chatgpt.com`, separated by commas |
| `WARNING_FEEDS` | none | operators whose warnings you follow: `did:acpar:...=https://...`, separated by commas |
| `WARNING_THRESHOLD` | more than half | how many of them must agree before an agent is blocked |
| `WARNING_IGNORE` | none | identifiers you trust despite any warning |
| `MANDATE_ISSUERS` | none | people or organizations whose [mandates](#mandates) you accept, separated by commas. Every request then needs one |
| `EVIDENCE` | off | `1` keeps an [evidence record](#evidence) |
| `BITCOIN_STAMP_HOURS` | never | how often to timestamp that record in Bitcoin, such as `24` |
| `OTS_CALENDARS` | public ones | other OpenTimestamps servers to use, separated by commas |
| `MAX_BODY_MB` | `10` | largest request body |

**Think before setting `UPSTREAM_REGISTRY_URL`.** Anyone can join a public registry, so this lets in any agent with a valid key.

**Registering an agent** needs the token in `DATA_DIR/registration-token`. With Docker: `docker compose exec sentry cat /data/registration-token`.

**Shutting out an agent** works at once, with or without a security level, and cuts any answer in progress. Use `--about all` to stop every agent. With Docker: `docker compose exec sentry node acpar/cli.js block --data /data --about all`.

```bash
node acpar/cli.js block --data data --about did:acpar:...
node acpar/cli.js release --data data --about did:acpar:...
```

**Shared warnings** let operators tell each other about bad agents without a central list. To publish your own, make an operator key and host the resulting file anywhere:

```bash
node acpar/cli.js keygen --out operator-key.json
node acpar/cli.js warn --key operator-key.json --feed warnings.json --about did:acpar:... --reason spam
```

Lists expire after 30 days unless you run `refresh`, so old mistakes fade. You choose whom to follow, and you can overrule any warning.

## Mandates

A mandate is a permission slip signed by a person or organization. Make a key for yourself, and start the gate with your identifier in `MANDATE_ISSUERS`. From then on, being registered is not enough: every request needs a mandate you signed. `ALLOW_DIDS` and `ALLOW_WEB_BOTS` cannot be used at the same time.

```bash
node acpar/cli.js keygen --out my-key.json
node acpar/cli.js mandate --key my-key.json --to did:acpar:... --url https://ai.example.com \
  --paths /api/chat,/api/tags --purpose "Weekly sales summary" --hours 24 --out mandate.json

# The agent sends it with each request. `connect` takes --mandate too.
node acpar/cli.js request --key agent-key.json --mandate mandate.json --url https://ai.example.com/api/tags
```

A mandate lasts seven days at most. With `--delegate 1`, the agent may pass part of it to one more agent using `--parent mandate.json`, but can never add paths or time.

To cancel a mandate and everything passed on from it, add the id that the command printed as a line in `DATA_DIR/cancelled-mandates.txt`. It works at once.

## Evidence

With `EVIDENCE=1`, the gate writes each decision to `DATA_DIR/evidence` before passing the request on. If it cannot write, it refuses the request. An entry holds the time, the agent, the path, the agent's signed proof, the mandate, and hashes of the question and the answer. The question and answer themselves are not kept.

With `BITCOIN_STAMP_HOURS=24`, it also sends the record's fingerprint to a public OpenTimestamps server once a day. That is one 32-byte hash. It reveals nothing about your agents, costs nothing and needs no wallet.

```bash
node acpar/cli.js evidence --data data/evidence                              # recheck everything
node acpar/cli.js evidence --data data/evidence --entry 5 --out entry.json   # pack one entry for an auditor
node acpar/cli.js evidence --check entry.json --log-key <log key>            # what the auditor runs
```

An auditor who gets `entry.json` learns nothing about your other entries. The log key is printed when the gate starts.

The files are readable by the gate's user only. They show who used your AI and when, so decide how long to keep them. Entries cannot be deleted one by one. To start over, stop the gate and move the whole `evidence` folder.

## Going online

**Before opening it to other computers,** put HTTPS in front with Caddy, nginx or Cloudflare Tunnel, set `PUBLIC_URL`, and block direct access to the AI server's own port. The proxy must keep the path and query unchanged.

The server behind the gate receives the agent's identifier in `X-ACPAR-DID`. The gate removes any copy sent by the caller.
