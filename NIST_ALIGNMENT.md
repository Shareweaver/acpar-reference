# How ACPAR lines up with NIST's work on agent identity

NIST has not reviewed, tested or endorsed ACPAR. This is our own comparison, last checked December 25, 2026.

**Where NIST is.** Its cybersecurity center (NCCoE) published a [concept paper](https://www.nccoe.nist.gov/sites/default/files/2026-02/accelerating-the-adoption-of-software-and-ai-agent-identity-and-authorization-concept-paper.pdf) in February 2026, a [summary of the 600+ comments](https://pages.nist.gov/nccoe-ai-identity/summary-of-comments.html), and ten [design tenets](https://www.nist.gov/blogs/cybersecurity-insights/design-tenets-agent-identity-management-systems) in October 2026. The next step is a draft project description. There is no finished standard and no government software to plug into yet, so nobody can be "NIST compliant" here.

| NIST design tenet (our summary) | ACPAR | What exists, and what is missing |
| --- | --- | --- |
| 1. Each agent has its own provable identity | Partly | Every agent has its own key. The model and settings behind the key are self-declared, not proven |
| 2. Agents are linked to who started them, and passed-on authority only narrows | Yes, with mandates | Each step is signed, and the gate refuses anything wider than the step before |
| 3. No more access than needed, and none while idle | Partly | Mandates limit server, paths and time. They do not limit which data or model is used |
| 4. Short-lived access that can be withdrawn | Yes, with mandates | Seven days at most, cancelled by adding one line to a file |
| 5. People are asked when stakes are high | Partly | The owner lists risky paths, and a request for one waits for [their OK on a separate device](SECURITY_LEVELS.md#your-ok-on-a-separate-device). Tested only with a simulated passkey, not yet with a real phone. The gate does not judge risk by itself |
| 6. Signed mandates state the goal and the limits | Partly | Limits are enforced. The purpose is recorded, but software cannot judge whether the agent stuck to it |
| 7. What an agent may do is decided apart from the AI's own reasoning | Yes | The gate is a separate program. Talking the AI into something does not change the gate's rules |
| 8. Access decisions follow fixed rules | Yes | No AI takes part in a decision |
| 9. Behavior is monitored continuously | Partly | [ACPAR Guard](guard/README.md) checks the record once a minute against fixed rules, and the gate can put an agent on hold. Neither reads what agents say, so slow copying of data through allowed requests goes unnoticed |
| 10. A tamper-evident record the agent cannot alter | Yes, with evidence on | The gate keeps it, and Bitcoin timestamps can show it was not rewritten later |

Only the self-hosted gate supports these features. Mandates, approvals and the guard are off until you turn them on. Evidence is too, except at [security level 1](SECURITY_LEVELS.md), where it is always on: see [sentry-node/README.md](sentry-node/README.md).

**Different choices.** NIST's documents lean on systems companies already run, such as OAuth, OpenID Connect and SPIFFE. ACPAR has no connector for those. It uses HTTP Message Signatures through Web Bot Auth, which is related to one of the drafts NIST lists. Its mandate and evidence formats are its own, not SCITT or a W3C credential.

## What goes to Bitcoin

Only a fingerprint: one 32-byte hash. The record stays on your computer.

Putting the record itself on Bitcoin would publish who used your AI, and when, to everyone, with no way to delete it. NIST's commenters raised the same concern about privacy. A fingerprint gives the same proof of date and of no later changes, because changing one letter of the record changes the fingerprint.
