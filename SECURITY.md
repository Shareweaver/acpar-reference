# Security

Please try to break this. It has had no independent audit. The [test vectors](test-vectors/README.md) give you sample keys, signed requests and the right answers to start from.

## Reporting a problem

Email `mybrief@openweightsource.com` with the subject `[SECURITY] ACPAR`. Please do not open a public issue for something that could be used against people. We aim to reply within 48 hours, and we will publish confirmed problems and fixes in this repository.

## What should hold

1. Nobody passes a gate as an agent without that agent's private key.
2. A proof works once, for one server, method, path and body, for about two minutes.
3. Private keys never leave the device they were made on.
4. A registry operator cannot forge a registration or revocation.
5. Anyone who saved an earlier tree head can detect a rewritten log.
6. There are no outbound connections beyond those listed in the README.

A way to break any of these is a security bug. [KNOWN_LIMITATIONS.md](KNOWN_LIMITATIONS.md) lists what we already know.

## Please do not

Overload the public website, or try to reach messages other people sent through the contact form. Testing your own copy is always fine.
