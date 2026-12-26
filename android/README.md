# The Android app (draft)

A small companion for the [phone page](../PHONE_ALERTS.md) of your own server. **It is a draft: not in any store, and with no independent audit.** It has been tried on one Android phone. There the warning came about 31 minutes after the server was switched off.

- **Opens your server's page in Chrome.** You type the address once. Sign-in, questions, alerts and buttons stay on that page.
- **Tells you when your server stops answering.** A server without power or internet cannot warn you itself. The phone looks about every 15 minutes, and warns you after two misses. Android may look less often to save power, and Tailscale must be on.
- **Has a demo,** so you can look around without a server.

- **Lets you report harmful AI content or a problem** without leaving the app. Google Play asks for this.

It talks only to the address you type, over https. The one exception is a report that you write and send yourself: it goes to openweightsource.com. The app has no account, no ads and no trackers. The address stays on the phone. The app uses no libraries beyond Android itself.

## What it asks Android for

| Permission | Why |
| --- | --- |
| Internet, and seeing whether there is a connection | to ask your server's sign-in page whether it answers |
| Notifications | only if you switch on the warning |
| Starting after a restart | so that the warning keeps working |

## Build it

You need JDK 17 or newer, Gradle 8.13 or newer and the Android SDK (platform 36).

```bash
cd android
gradle assembleDebug testDebugUnitTest
```
