# A math proof of the request check

[`request.pv`](request.pv) describes how a gate checks a signed request ([SPEC.md](../SPEC.md), "Requests"). [ProVerif](https://bblanche.gitlabpages.inria.fr/proverif/), a free proof tool, then searches every way an attacker could fool that check, with no limit on how many messages are sent.

In the model the attacker owns the network. It can read, change, repeat and invent messages, run its own servers, and get an agent to sign requests to them. It does not have the agent's private key.

## What it proves

Every request a gate accepts from an agent was signed by that agent, for that server, with that method, path and body, and each signature is accepted once.

[`check.js`](check.js) also takes each protection away in turn (the memory of used numbers, the server address, the kind of statement, the method, the path, the body) and confirms that ProVerif then finds an attack. This shows the proof could have failed.

## What it does not prove

- **That the code matches the model.** The model was written by AI from the specification and the code. No independent expert has checked it.
- That signatures and hashes are unbreakable. It assumes they are.
- Anything about time: expiry, clocks, or a gate that restarts.
- A server that runs several gate processes which do not share their memory of used numbers.
- Permission lists, revocation, mandates, badges, Web Bot Auth, phone approval or the public log.
- Anything about an agent whose private key was stolen, or an intruder who controls the server.

## Run it yourself

```bash
opam install proverif      # ProVerif 2.05
node formal/check.js
```

GitHub runs the same command whenever the model, the specification or the checking code changes.
