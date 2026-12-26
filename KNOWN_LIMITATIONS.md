# Known limitations

Please read this before relying on ACPAR. It has had **no independent security audit**. The code was written largely with AI tools.

The design of the signed request check has a [machine-checked proof](formal/README.md). That proves the design as modelled, not that the code has no mistakes.

## What it does not do

- **It is not ready for health, payment or legal case records,** or for clinics, banks and utilities. Only level 1 of our five [security levels](SECURITY_LEVELS.md) is complete.
- **It identifies a key, not a person, company or model.** Anyone can type any operator or model name. The model fingerprint is a claim. It does not prove which model is running.
- **It does not judge behavior.** A malicious agent can hold a valid key. Use an allow list, so that only agents you named get in.
- **It does not encrypt.** Use HTTPS. Without it, others can read your traffic.
- **It does not enforce `scope`.** Your server has to decide what each agent may do.
- **It cannot recover or replace a lost key.** If a key is stolen, revoke it and tell servers that use allow lists, because they do not check a registry.
- **It does not limit strangers' traffic.** `MAX_PER_MINUTE` limits agents you let in, but a gate reads a whole request before checking it. Put a normal reverse proxy in front if strangers can reach it.

## Weak points

- **We can still delay or refuse a registration** on our own registry, or show different logs to different people. We cannot forge a registration or revocation. Comparing with independent witnesses exposes a split log. The witness software exists, but **nobody independent is running a witness yet**. Until someone does, this protection is only potential.
- **Whoever holds the log key can rewrite the log.** An audit detects that only if you saved an earlier tree head.
- **A new OpenTimestamps file is a calendar's promise.** It is confirmed in Bitcoin hours later, and you need to run `ots upgrade` and `ots verify` to check that.
- **A gate that asks a registry reuses an "active" answer for 10 seconds,** so a revocation can take that long to apply. Set `cacheSeconds: 0` to ask every time. Allow lists change only when you edit them.
- **Agents with a fast clock wait.** A gate using in-memory replay protection holds a request dated ahead for up to 30 seconds. Keep clocks synchronized.
- **Replay memory covers one process.** If you run several copies of a gate, give them shared storage: `claimNonce` in JavaScript, or `SqliteNonces` or your own `claim_nonce` in Python. The self-hosted node must run as a single process.
- **Shared warnings are opinions.** An operator can be wrong or malicious, and an agent can make a new key to escape a warning. Follow people you trust, require several to agree, and use an allow list where you can.
- **A gate cannot tell when a warning file is being held back.** If a feed stops loading, the last good copy is used until it expires. After a restart, warnings from a feed that is down are missing, and an older list that has not expired would be accepted.
- **Holds, limits and reports work only in the self-hosted gate.** See [SECURITY_LEVELS.md](SECURITY_LEVELS.md) for what level 1 does not do. Level 2 is only partly built, and levels 3 to 5 are not.
- **A guard or reporter can be fooled.** Its holds end after 24 hours and are capped at 3 an hour, and you can release or trust an agent at any time.
- **Alert colors cover one server, and are new.** They were tested by script, never in a real attack or on a real phone. Yellow recognizes only the paths Ollama uses to change models. See [SECURITY_LEVELS.md](SECURITY_LEVELS.md#alert-colors).
- **The phone page has been tried on one Android phone only,** where signing in, saying yes and saying no worked. Chrome on Android first hid its notifications as possible spam, until the owner allowed them, so do that step in [PHONE_ALERTS.md](PHONE_ALERTS.md). Its command buttons have been tried only in a browser on a computer, and no iPhone has been tried. Sending through Apple, Mozilla or Microsoft, and running the phone page in Docker, are untested. It protects against agents, not against an intruder who controls the server.
- **Silence on your phone is not proof that all is well.** A server that lost power or internet, or that an intruder controls, sends nothing. See [PHONE_ALERTS.md](PHONE_ALERTS.md).
- **A badge is a promise, not proof.** It shows that a guard you chose signed it, not that the guard works or that the agent is honest.
- **Older copies of the self-hosted gate were too open.** In copies that have no `SECURITY_LEVELS.md`, a gate without `ALLOW_PATHS` let an agent you had permitted delete your models, and strangers could read its list of registered agents. Both are now closed by default. Update your copy.
- **Web Bot Auth is an unfinished standard.** We follow draft 01 and test against Cloudflare's library. We have not tested with a live agent from any AI company.
- **Some Web Bot Auth agents will be refused.** This gate does not accept a request that can change something or run a model unless the whole request is signed. The draft lets agents sign less.
- **Listing a Web Bot Auth address trusts everyone it lists.** It lets in every agent and customer of that company that signs with those keys, not one person. Shared warnings do not apply to these agents.
- **A Web Bot Auth `GET` without a nonce can be repeated** until it expires, by anyone who manages to copy it.
- **Mandates and evidence work only in the self-hosted gate,** and only for requests signed the ACPAR way. Web Bot Auth agents cannot send a mandate.
- **A mandate limits paths, not meaning.** The gate cannot tell whether an agent stuck to the stated purpose, and does not limit which model or data it uses.
- **A mandate can be cancelled only at the gate.** The person who signed it cannot withdraw it alone, except by revoking their own key where the gate checks that. Keep mandates short.
- **The owner of a gate can leave things out of the evidence.** They cannot forge an agent's signature, but could rewrite entries made since the last timestamp. After it, a rewrite shows, if someone kept the head or its `.ots` file elsewhere.
- **Evidence covers what the gate saw.** It holds hashes of questions and answers, not the text, and says nothing about what an agent did elsewhere.
- **No evidence timestamp has been followed all the way into Bitcoin yet.** A public OpenTimestamps calendar accepted a test one on December 25, 2026, and its file reads correctly.
- **The installer trusts GitHub.** It fetches the newest version of this repository over HTTPS. The download is not signed, so whoever controls the repository controls what you install. If you download Node.js through it, its checksum comes from the same site.
- **The installer is new.** `install.sh` was tested on Ubuntu, Alpine Linux and macOS 15 and 26, and `install.ps1` on one Windows 10 PC, Windows 11 and Windows Server 2025, all with a real Ollama. The Macs and Windows 11 were [GitHub's test computers](.github/workflows/try-installer.yml), run by a script, and that Windows 11 had an ARM chip. **No person has tried it on their own Mac or Windows 11 PC yet.**
- **The lock does not stop programs on its own computer.** They can talk to the AI server directly, or use the connection that `acpar start` opens for your apps.
- **ACPAR Guard misses things.** It uses fixed rules and does not scan for viruses, read what agents say, or see what they do elsewhere. Anyone who controls the computer can switch it off or change its files. See [guard/README.md](guard/README.md#what-it-does-not-catch).
- **Keys on a USB key are untested with a real one.** The code was tested with a simulated device. It stops copying, not misuse while the USB key is plugged in, and a gate cannot tell such a key from an ordinary one. See [SECURITY_LEVELS.md](SECURITY_LEVELS.md#a-key-that-cannot-be-copied).
- **We are not certified by NIST or anyone else.** See [NIST_ALIGNMENT.md](NIST_ALIGNMENT.md).
- **The Python version does not follow shared warnings or accept Web Bot Auth yet,** and it ignores mandates.
- **Registry entries are public and permanent.** Do not put personal information in them.
- **Large logs will be slow.** Audits, inclusion proofs and starting the self-hosted node all read every entry. The evidence record grows with every request.

## Planned, not built

Keys in a security chip inside the computer, proof that a key is on a device (attestation), post-quantum signatures and key rotation and recovery.

## What was wrong before the first public release

The website briefly ran an earlier version, starting on December 24, 2026. A review before release found that:

- The gate allowed any registered identifier **without checking a signature**. Anyone who knew a public identifier could use it, and anyone could register one with a made-up key.
- The website created a key and then discarded the private half, so nobody could have used it.
- The "Signed Tree Head" was not signed, and revocation was described but did not exist.
- The timestamp files lacked their header, so OpenTimestamps tools rejected them.
- Pages described hardware attestation, post-quantum keys and "sentinel" agents as if they existed.

The public registry listed no agents when this was found. All of these are fixed or now labelled as planned, and tests cover the security fixes.
