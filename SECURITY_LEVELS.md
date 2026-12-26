# Security levels

Five levels for a server protected by ACPAR. **Only level 1 is complete.** Two parts of level 2 work in tests, and the rest is a plan. `SECURITY_LEVEL=2` does not exist yet. ACPAR has had no independent audit, at any level.

These are our own levels. They are not a certification, and they are not the same as the SL1 to SL5 that [RAND](https://www.rand.org/pubs/research_briefs/RBA2849-1.html) defined for protecting AI model weights, although the idea of ranking levels by the attacker is the same.

No level makes a server impossible to break into. Each level assumes the one before it.

| Level | For | Should hold against | Adds | Status |
| --- | --- | --- | --- | --- |
| 1 | A home server with your business information | Strangers, automated scans, an agent that misbehaves or runs away | Named agents only, model paths only, request limits, holds, a private record, reports from agents you chose | **Built** (`SECURITY_LEVEL=1`) |
| 2 | A small office with several people and agents | A stolen password or key file, a careless insider | Keys that cannot be copied (USB key or security chip), a person's OK on a separate device for risky actions, a sealed network for the AI | **Partly built.** Your OK on a separate device and keys on a USB key work, tested with simulated devices only. Security chips inside the computer are planned. The sealed network is an untested option |
| 3 | A company holding customer, health or payment data | Organized criminals, a malicious insider | Two people for risky changes, several gates sharing one memory, records copied off the server, an independent audit and repeated outside attack tests | Planned |
| 4 | Hospitals, utilities, banks | Well-funded teams working for months | Validated cryptography, hardware proof of what is running, separated networks, staff watching day and night | Not possible with ACPAR today. Needs formal evaluation |
| 5 | National security systems | The most capable governments | Whatever the responsible government authority requires | **Do not use ACPAR for this** |

Level 5 is not something a project can declare for itself. In the United States, [NSA says](https://media.defense.gov/2022/Sep/07/2003071836/-1/-1/0/CSI_CNSA_2.0_FAQ_.PDF) commercial products for national security systems must meet NIAP requirements, and approves ML-DSA-87 for signatures there. ACPAR signs with Ed25519 and has had no such evaluation.

## The immune response

ACPAR borrows from the body: notice, surround, remember, and avoid attacking yourself. To "surround" an agent means that your gate stops answering it and cuts its open answers. ACPAR never attacks, enters or changes anyone else's computer. There is no central list and no central off switch. Each owner decides for their own gate.

| Who notices | What happens | How long | Why it is safe |
| --- | --- | --- | --- |
| You | `block`, for one agent or `all` | Until you release it | You have the last word |
| The gate | At level 1, three different forbidden requests within an hour put an agent on hold | Until you release it | Every strike needs the agent's own signature, so nobody can frame it |
| Your guard (`GUARDS`) | One signed report puts an agent on hold | 24 hours | At most 3 holds an hour |
| Your reporters (`REPORTERS`) | More than half, and at least 2, must agree | 24 hours | At most 3 holds an hour between them |
| Other operators (`WARNING_FEEDS`) | At level 1, at least 2 must agree | Until they withdraw it or it expires. Stops new requests only, not an answer in progress | You choose whom to follow |

A forbidden request asks for a path that is not open, or that its mandate does not cover. The same path counts once an hour, so an ordinary app that keeps asking for something closed is refused, not held. An agent that sends too many requests is slowed down, not held, because busy is not the same as bad.

**If you write a guard:** the paths in the evidence record were chosen by agents. Never let an AI model read them as instructions.

Reports can never hold a mandate issuer, a guard or an agent you trust. They contain a fixed word, never free text, because text written by a rogue agent could carry instructions. An agent that passes its mandate on to helpers answers for what they do.

## Alert colors

The levels say how strongly a server is built. The color says how dangerous today is. It works at every level, for **this one server only**: nobody else can change your color, and yours changes nobody else's.

| Color | What changes for agents | Ends by itself |
| --- | --- | --- |
| Green | Nothing. Your normal settings apply | |
| Yellow | Half the usual requests a minute (60 if you set no limit). Adding, copying or deleting models needs your OK on your phone, and is closed if you have no phone page. Nobody new can register, and agents that only another registry vouches for wait outside | After 72 hours |
| Red | All of yellow, and only the usual paths for using models stay open. Not even your OK opens the others to an agent | After 24 hours, down to yellow |

```bash
acpar color                 # show it
acpar color yellow          # or red, or green. Add --hours 6 for another length
node acpar/cli.js color red --data data     # the same without the acpar command
```

- **From the phone page,** going stricter is one tap. Going back needs your passkey.
- **ACPAR Guard can turn your server yellow,** if you set `"yellow": true` in its `config.json` and list it in `GUARDS`. It can never choose red or green, end a color sooner, or undo your green more than 3 times a day.
- **A color only takes things away.** It lets nobody in and cannot stop you: your phone page, your commands and the off switch keep working. To stop agents completely, use `block --about all`.
- **What is already running counts too.** A model download in progress is cut within a second or so. Ordinary answers are not.
- **An honest agent is not punished.** Being refused because of a color is not a strike against it.
- If the file that holds the color is damaged, the gate acts as if it were red until you set a color again.

What it does not do: it knows the paths **Ollama** uses to change models. With another AI server and `ALLOW_PATHS=all`, yellow does not recognize that server's own paths, but red closes them. Somebody who controls the server can change the color, as they can change everything else. An agent that was tricked can still ask ordinary questions. Alerts shared between servers are only a plan.

## Your OK on a separate device

The first part of level 2, and it works with level 1. You list the risky paths in `APPROVE_PATHS`. An agent that asks for one of them waits until you say yes on your phone or another computer.

```bash
APPROVE_PATHS=/api/pull,/api/delete PUBLIC_URL=https://ai.example.com ...   # added to your usual settings
node acpar/cli.js add-phone --data data     # prints a code. Type it at https://ai.example.com/acpar/owner
node acpar/cli.js phones --data data        # lists your devices. --remove ID takes one away
```

- **Each yes is signed by a passkey** after your device checks your face, fingerprint or PIN. It covers one exact request from one agent, once, within 15 minutes. The signature is kept in the evidence record.
- **No answer means no.** An agent has one question open at a time. After a no, or no answer, it must wait 10 minutes.
- **What you cannot read, you cannot approve.** Requests over 20,000 bytes or not plain text are refused, and hidden characters are spelled out. You do not see the headers, so ones that could change the request are refused, and only its type, `Accept` and `User-Agent` are passed on. The AI server gets no password header with an approved request.
- **The page can also stop every agent at once.** Letting them back in needs your passkey.
- **It can send notifications to your phone and run a few fixed commands.** [PHONE_ALERTS.md](PHONE_ALERTS.md) shows how to set that up, and what the message carriers see.
- `NOTIFY_URL` sends a short, fixed message when something is waiting, or when the gate put an agent on hold. It never says which agent or what it asked. Whoever runs that address learns that something happened, and when.

What it does not do: an intruder who controls the server itself can change the page or skip the gate. If your passkeys are synced, anyone who gets into that account can use them, so do not sign in to it on a computer that an agent controls. It has been tried on **one Android phone, and on no iPhone.** It needs a web address with https.

## A key that cannot be copied

The second part of level 2. A normal key file can be copied by anyone who gets into the computer, and the copy works anywhere until you notice. A key made on a USB key stays there: the USB key signs, and has no command that gives the secret away. ACPAR reaches it through an SSH agent, a program that already knows how to talk to such devices, so nothing extra needs installing for ACPAR itself.

You need a USB key that can make **Ed25519** keys for SSH, not only passkeys. A YubiKey 5 does this in its [OpenPGP part from firmware 5.2.3](https://docs.yubico.com/hardware/yubikey/yk-tech-manual/yk5-apps-openpgp.html). A cheaper key that offers only FIDO2 or passkeys will not work here, although it can be used to approve requests on the page above.

1. Change the PIN and the admin PIN that the USB key came with.
2. Make the key **on the device** with [GnuPG](https://gnupg.org): `gpg --edit-card`, then `admin`, `key-attr` (choose ECC and Curve 25519), then `generate`. Answer **no** when it offers a backup. Do not move an existing key onto it: other copies may exist.
3. Add the line `enable-ssh-support` to `gpg-agent.conf`, then run this in the terminal you will use, so that the PIN question can appear there:

```bash
gpgconf --kill gpg-agent
export GPG_TTY=$(tty) SSH_AUTH_SOCK=$(gpgconf --list-dirs agent-ssh-socket)
gpg-connect-agent updatestartuptty /bye

node acpar/cli.js usb-key                                        # lists the keys it finds
node acpar/cli.js usb-key --about did:acpar:... --out agent-key.json
node acpar/cli.js connect --key agent-key.json --url https://ai.example.com
```

The saved file holds no secret and works wherever this tool asks for `--key`. Pull the USB key out and the agent can no longer sign anything new.

What it does not do:

- **It stops copying, not misuse.** While the USB key is plugged in and unlocked, any program running as you on that computer can ask it to sign. Setting the USB key to need a touch helps, but then somebody has to be there, within 30 seconds of each request. **The USB key does not show what it is signing,** so touch it only when you expect a request.
- **Neither this tool nor a gate can tell whether a key is really on a device.** An SSH agent can hold ordinary keys too, and a gate sees the same signature either way. Trust it only for keys you set up yourself.
- **A lost USB key cannot be replaced or revoked by you,** because revoking needs the key. Have the gate's owner block it, and make a new one.
- Use this key for ACPAR only, and never forward your SSH agent to another computer (`ssh -A`), because that computer could then sign as your agent.
- The gate's own log key and ACPAR Guard's key are still ordinary files. The Python version cannot use a USB key.
- The steps above are for Linux and Mac. Windows is not tried or described yet.
- **It has never been tried with a real USB key.** It was tested with a simulated one and with the real OpenSSH and GnuPG agents holding ordinary keys.

## Badges

A guard, such as ACPAR Guard, can sign a badge saying that it is watching an agent. An owner can choose to deal only with agents that carry a badge from guards they know (`BADGE_ISSUERS`). The more owners run a guard, the fewer places a rogue agent has to go. It is voluntary: nobody can make every server run one, and criminals would not.

**A badge is a promise, not proof.** A rogue server can sign one for itself, or run a guard and ignore it. So a badge from a signer you do not know is worth nothing, and a gate refuses it. A badge never lets an agent in by itself, and all other rules still apply. It lasts 48 hours at most, so it lapses if the guard stops renewing it. If a signer lies to you, `block` their identifier and all their badges stop working.

```bash
node acpar/cli.js badge   --key guard-key.json --about did:acpar:... --out badge.json
node acpar/cli.js connect --key agent-key.json --url https://ai.example.com --badge badge.json
```

Nothing here may get in the way of the off switch. The owner can always stop the guard, the gate, the AI and the computer at once.

## Using level 1

```bash
SECURITY_LEVEL=1 ALLOW_DIDS=did:acpar:... PROTECT_URL=http://127.0.0.1:11434 node sentry-node/server.js

node acpar/cli.js blocked --data data                  # who is on hold, and why
node acpar/cli.js block   --data data --about did:acpar:...
node acpar/cli.js block   --data data --about all      # stop every agent now
node acpar/cli.js release --data data --about did:acpar:...
node acpar/cli.js trust   --data data --about did:acpar:...   # never hold this one automatically
```

It keeps the evidence record on, opens only the usual paths for using models, allows 120 requests a minute per agent (you can choose 1 to 1000), and hides the list of your agents from strangers. It refuses to start with a setting that would undo this: `UPSTREAM_REGISTRY_URL`, `ALLOW_WEB_BOTS`, `PUBLIC_REGISTRY`, `EVIDENCE=0`, extra `ALLOW_PATHS`, one outside operator who can block alone, or a public address without HTTPS.

## What level 1 does not do

- It sees who asks and for which path. It does not read the words, so it cannot tell that an agent is quietly copying your files a little at a time, or was tricked by a poisoned document.
- It protects one door. It does not protect a computer that already has a virus, a weak Windows password or an AI server that can be reached without going through the gate.
- It sends you a message only if you set `NOTIFY_URL`. Otherwise a hold is written to the log and shown by `blocked`.
- If the disk is full, a hold still works but is lost if the gate restarts before it can be saved.
- Strikes, request counts and reports start from zero when the gate restarts. Holds do not.
- A thief with a copied key file looks like the real agent until it breaks a rule. A [key on a USB key](#a-key-that-cannot-be-copied) cannot be copied.
