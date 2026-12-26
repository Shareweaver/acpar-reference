# Release notes

What changed in each version, in plain words. Versions follow [Semantic Versioning](https://semver.org). The Android app has its own version number.

## 1.0.0

The first numbered release. It has had no independent audit. Read [KNOWN_LIMITATIONS.md](KNOWN_LIMITATIONS.md) first.

**What is in it**

- A gate for your own AI server that lets in only the agents you chose, for JavaScript and Python
- A one-command installer for Linux, Mac and Windows
- Security level 1: agents that break the rules are put on hold, and one command stops everything
- Your OK on a separate device for risky requests, alerts on your phone, and green, yellow and red alert colors
- ACPAR Guard, which watches your server for planted models, open ports and agents that behave badly
- Mandates, a private evidence record, shared warnings and support for Web Bot Auth
- Test vectors, and a machine-checked proof of the design of the signed request check

**Should you update?**

Yes, if your copy has no `SECURITY_LEVELS.md` file. In those early copies, a gate without `ALLOW_PATHS` let an agent you had permitted delete your models, and strangers could read its list of registered agents. Both are now closed by default.

To update, stop ACPAR, run the install command again and start it. Your keys and settings stay. If an agent needs a path that is now closed, add it to `ALLOW_PATHS`.
