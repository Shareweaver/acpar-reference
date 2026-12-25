# Test vectors

Sample keys, signed requests and the right answer for each. Use them to check your own version of ACPAR, or to look for mistakes in ours.

**The secret keys in this folder are public. Never use them for anything real.**

`v1.json` was made by a separate script that uses none of ACPAR's own code, and `npm test` runs it against our JavaScript and Python versions. That shows both agree with these cases. It does not show that ACPAR is secure, and it is not an independent audit.

| Part of `v1.json` | What to check |
| --- | --- |
| `keys` | The Ed25519 seed, public key and identifier belong together |
| `gate` | The settings to use for every case: the server's own address, the allowed agent, whose mandates count, and the time |
| `canonicalJson` | Each `input` gives exactly `output`. Every text under `refuse` must be refused |
| `signing` | The exact text that gets signed, its signature and the finished `X-ACPAR-Proof` header |
| `requests` | Your gate's answer matches `accept` |
| `mandates` | The same, for a gate that requires mandates (`X-ACPAR-Mandate`) |
| `log` | Leaf hashes, the root after 0 to 5 entries, and inclusion proofs |

Before you start:

- Set your gate's clock to `gate.now` (Unix seconds).
- Run `requests` in order in one gate that remembers used proofs. The second case sends the first one again.
- `body` is text in UTF-8. `path` includes the query.
- `why` explains the answer. Your own error text may differ.

The rules are in [SPEC.md](../SPEC.md). Web Bot Auth, warnings, reports, badges and evidence have no vectors here yet.

## Found a mistake?

A case where our gate gives a different answer from `accept`, or a request that should be refused but gets through, is what we most want to hear about. [SECURITY.md](../SECURITY.md) says how to tell us. Please read [KNOWN_LIMITATIONS.md](../KNOWN_LIMITATIONS.md) first, and test only against your own copy.
