# ACPAR Guard

**The free anti-rogue agent for your AI server.** It watches one server, yours, and tells you in plain words when something looks wrong. It makes it harder for a rogue agent or an intruder to go unnoticed. It does not make that impossible.

It runs on the server it protects. It needs Node.js 20 or newer, installs nothing else, and used about 55 MB of memory in our test. **It is early and has had no independent audit.**

## Start

```bash
node guard/cli.js setup      # makes its key and settings, and remembers how things are now
node guard/cli.js watch      # keeps looking, until you press Ctrl+C
```

When it finds something, it gives it a number and says what to do:

```
[HIGH] 2. A model name looks like one left by an intruder: zzvitals-beacon:latest
    If you did not add it, treat this computer as broken into: ...
```

If it was you, say so with `node guard/cli.js ok 2`. `alerts` lists what is still open.

**Set it up on a clean computer.** The guard compares later changes with what it saw on the first day. It cannot know that something was already wrong, unless a fixed rule recognizes it.

## Watch your agents too

Run the [gate](../sentry-node/README.md) with `SECURITY_LEVEL=1`, and tell the guard where the gate keeps its data:

```bash
node guard/cli.js setup --gate-data ./data
```

To let the guard stop an agent, put its identifier in the gate's `GUARDS` setting and set `"hold": true` in `guard-data/config.json`. **Until you do, it only watches.** A hold lasts 24 hours unless you decide otherwise.

To let the guard turn your server to **yellow alert** when it finds a strong sign of an attack, put its identifier in `GUARDS` and set `"yellow": true`. Yellow slows agents down, needs your OK for changes to models and lets nobody new in. It ends after 72 hours, and you can go back to green at any time. See [Alert colors](../SECURITY_LEVELS.md#alert-colors). These findings count: a planted-looking model, many new models at once, a changed sensitive file, a rewritten record, and an agent that floods the server, asks for passwords or changes models without your OK. An update of your system can change such a file too, so expect a false alarm now and then.

## Get its alerts on your phone

Set up the [phone page](../PHONE_ALERTS.md), put the guard's identifier in the gate's `GUARDS` setting, and set `"phone": true` in `guard-data/config.json`. The guard gives each new alert to your own gate, which sends a notification. Small things are only listed on the page. If the gate is down, the guard keeps trying for a day.

## What it looks for

| It notices | How | Can it lead to a hold? |
| --- | --- | --- |
| Ollama open to your network | asks this computer's own addresses, nobody else's | |
| Ollama with a known security hole | compares the version | |
| A new, changed, missing or planted-looking model | compares names and fingerprints | |
| A model that sends your words to someone else's computer | cloud models | |
| Changes to files intruders use to get back in | fingerprints, never the contents | |
| The gate's record being cut or rewritten | compares with what it read before | |
| An agent asking for passwords or keys | its own signed requests | yes |
| An agent adding, copying or deleting models without your approval | its own signed requests | yes |
| An agent asking again and again for things you refused | its own signed requests | |
| An agent asking for something unusual or unreadable | its own signed requests | |
| An agent flooding the server, or carrying on after being told to slow down | its own signed requests | yes |
| An agent far busier than its own habit | compares with its busiest normal hour, after 24 active hours | |
| Strangers scanning you, or many refused requests | the gate's record | |

The names of planted models come from [Rapid7's study of exposed Ollama servers](https://www.rapid7.com/blog/post/tr-self-hosted-ai-renting-compute-exposed-servers/) in November 2026.

## What it does not catch

- **It is not a virus scanner.** Keep your normal antivirus and updates.
- **A clever name.** An intruder who gives a planted model an ordinary name shows up only as "a model appeared".
- **What agents say.** It does not read questions or answers, so it cannot tell that an agent was tricked, or is slowly copying your files through allowed requests.
- **What agents do elsewhere.** It sees only what reaches your gate.
- **An intruder who controls the computer.** They can stop the guard or change its files. Its silence is not proof that all is well.
- **Slow habits.** An agent that gets busier little by little teaches the guard that this is normal.
- **Whether the internet can reach you.** It tests your own network addresses only.
- **Anything between two looks.** It looks once a minute.

It lists whatever it could not check. Tested on Linux with a real Ollama. On Windows 10 it runs and passes its own tests, but has not been tried with a real Ollama there. Mac is untested, and it does not run in Docker yet.

## How it avoids becoming the problem

- **You can always stop it.** Ctrl+C ends it at once. It does not restart itself, and does not resist or delay being closed.
- **It never touches anyone else's computer.** It refuses to start with an address that is not on this one.
- **Fixed rules decide.** No AI model can cause, change or cancel a hold.
- **It cannot do much even if fooled.** At most 3 holds an hour, never an agent you listed in `neverHold`, and it cannot let anyone in.
- **Strangers cannot frame an agent.** Only requests whose signature the gate checked count against it. The guard trusts the gate's record for this, so someone who can already change files on your server could.
- **Nothing leaves your computer by itself.** There are no reports to us and no automatic updates. If you allow holds, it sends the agent's identifier and one fixed word to your own gate. If you allow yellow alert, it sends a fixed code. If you turn on phone alerts, it also gives the gate a fixed code and what the alert is about. It fetches rules only from an address you type.

## A second opinion from your own AI (optional)

Set `"opinionFrom"` to a model you have, such as `gemma3:4b`. When a model appears or changes, your AI can add one fixed sentence saying that the name looks suspicious too. That is all it can do, because a stranger chose the name and could write it to fool an AI.

In our small test with 22 made-up names, results depended on the model. Gemma 3 4B flagged 8 of 10 bad names that the fixed rules missed, and none of 10 ordinary ones. SmolLM2 360M flagged nothing, and two other 3B models also flagged ordinary names. Two names written to sound "approved" fooled Gemma, which is why the guard ignores reassurance.

## Keeping up with new threats

New tricks need new rules. Updates are signed lists of words and limits. They contain no code. They cannot switch on holds, change who you trust, or make a hold easier to trigger: new words only lead to alerts. **No updates have been published yet.** When they are, put the publisher's identifier in `"rulesFrom"`:

```bash
node guard/cli.js rules show rules-2.json            # what would change, and what gets less strict
node guard/cli.js rules install rules-2.json --yes
node guard/cli.js rules undo
```

## Badges (optional)

List your own agents in `"badgeFor"`, and the guard keeps a badge for each in `guard-data/badges`. Other servers can choose to deal only with agents that carry one. The guard takes a badge away when a high alert is open, when there is an open alert about that agent, or when it cannot check everything. If the guard stops, badges run out within 24 hours.

A badge is a promise by whoever signed it, not proof. See [SECURITY_LEVELS.md](../SECURITY_LEVELS.md#badges).

## Settings in `config.json`

| Setting | Meaning |
| --- | --- |
| `ollama`, `gate` | where they listen on this computer |
| `gateAddress` | the gate's `PUBLIC_URL`, if it has one |
| `gateData` | the gate's data folder |
| `hold` | `true` lets the guard ask the gate for holds |
| `yellow` | `true` lets the guard turn the gate to yellow alert |
| `phone` | `true` sends new alerts to your phone, through the gate |
| `neverHold` | agents it must never report |
| `adminAgents` | agents that may add, change and delete models |
| `watchFiles` | more files to watch |
| `badgeFor`, `opinionFrom`, `rulesFrom` | see above |
