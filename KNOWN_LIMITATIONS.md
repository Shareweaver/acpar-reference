# Known limitations

Please read this before relying on ACPAR. It has had **no independent security audit**. The code was written largely with AI tools.

## What it does not do

- **It identifies a key, not a person, company or model.** Anyone can type any operator or model name. The model fingerprint is a claim. It does not prove which model is running.
- **It does not judge behavior.** A malicious agent can hold a valid key. Use an allow list for anything sensitive.
- **It does not encrypt.** Use HTTPS. Without it, others can read your traffic.
- **It does not enforce `scope`.** Your server has to decide what each agent may do.
- **It cannot recover or replace a lost key.** If a key is stolen, revoke it and tell servers that use allow lists, because they do not check a registry.
- **It does not limit traffic.** A gate reads a whole request before checking it. Put a normal reverse proxy in front if strangers can reach it.

## Weak points

- **We can still delay or refuse a registration** on our own registry, or show different logs to different people. We cannot forge a registration or revocation. Comparing audits between people is what exposes a split log, and no independent witnesses run yet.
- **Whoever holds the log key can rewrite the log.** An audit detects that only if you saved an earlier tree head.
- **A new OpenTimestamps file is a calendar's promise.** It is confirmed in Bitcoin hours later, and you need to run `ots upgrade` and `ots verify` to check that.
- **Gates that use a registry remember an "active" answer for up to a minute,** so a revocation can take that long to apply.
- **Replay memory covers one process.** If you run several copies of a gate, give them shared storage through `claimNonce`. The Python version does not support this yet.
- **Shared warnings are opinions.** An operator can be wrong or malicious, and an agent can make a new key to escape a warning. Follow people you trust, require several to agree, and use an allow list for anything sensitive.
- **A gate cannot tell when a warning file is being held back.** If a feed stops loading, the last good copy is used until it expires. After a restart, warnings from a feed that is down are missing.
- **The Python version does not follow shared warnings yet.**
- **Registry entries are public and permanent.** Do not put personal information in them.
- **Large logs will be slow.** Inclusion proofs and audits read every entry, and the self-hosted node rewrites its whole file on each registration.

## Planned, not built

Hardware-backed keys and attestation, post-quantum signatures, independent witnesses, key rotation, and compatibility with HTTP Message Signatures (RFC 9421).

## What was wrong before the first public release

The website briefly ran an earlier version, starting on December 24, 2026. A review before release found that:

- The gate allowed any registered identifier **without checking a signature**. Anyone who knew a public identifier could use it, and anyone could register one with a made-up key.
- The website created a key and then discarded the private half, so nobody could have used it.
- The "Signed Tree Head" was not signed, and revocation was described but did not exist.
- The timestamp files lacked their header, so OpenTimestamps tools rejected them.
- Pages described hardware attestation, post-quantum keys and "sentinel" agents as if they existed.

The public registry listed no agents when this was found. All of these are fixed or now labelled as planned, and tests cover the security fixes.
