# How to help with ACPAR

You do not need to be a programmer. Telling us where the guide confused you is useful too.

## Report a bug or suggest an idea

Open an [issue](https://github.com/Shareweaver/acpar-reference/issues). For a bug, say what you did, what you expected, what happened, and which system you use. English is best, but write in your own language if that is easier.

Do not open an issue for a security problem. [SECURITY.md](SECURITY.md) says how to report it privately.

## Send a change

1. For anything bigger than a small fix, open an issue first, so nobody does work that cannot be used.
2. Fork the repository, make your change on a branch, and open a pull request against `main`.
3. The automatic checks run on every pull request: the tests, the website build and a security scan. All must pass.
4. A maintainer reads it, and accepts it, asks for changes, or says why not.

## What a change needs

- **Tests.** Major new features must come with automated tests in `test/`. A bug fix should come with a test that fails without it.
- **`npm ci`, `npm test` and `npm run build` pass.** You need Node.js 20 or newer, and Python 3 with the `cryptography` package for the tests of the Python version. The build stops on any TypeScript error.
- **No new packages in the gate.** Code in `acpar/`, `sentry-node/` and `guard/` uses only what Node.js includes.
- **No home-made cryptography.** Use what Node.js, the browser or Python's `cryptography` package provides.
- **When in doubt, refuse.** If a check in the gate cannot finish, the request must be refused.
- **Honest words.** If a change adds a limit or a risk, add it to [KNOWN_LIMITATIONS.md](KNOWN_LIMITATIONS.md). If it changes a message format, update [SPEC.md](SPEC.md). If it opens a new outbound connection, add it to the table in the [README](README.md).
- **Release notes.** Add a line to [CHANGELOG.md](CHANGELOG.md) if users will notice the change.
- **Style.** Match the code around it. There is no separate style guide.

Your contribution is published under the [MIT License](LICENSE), like the rest of the code.
