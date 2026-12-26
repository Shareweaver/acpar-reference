# Your AI server on your phone

A small app for your phone that comes from your own server. It sends a notification when an agent needs your OK or something looks dangerous, and it lets you act from wherever you are.

There is no app store, no account with us, and no server of ours in between. **It is a first version, with no independent audit.** It has been tried on one Android phone, where signing in, saying yes and saying no worked. Its notifications beeped once silent mode was off and Chrome's spam warning was answered. The command buttons have been tried only in a browser on a computer, not on a real phone. It has not been tried on an iPhone.

## What you can do from the phone

- **Say yes or no** when an agent asks for something risky, such as downloading or deleting a model.
- **See how the server is doing:** whether the AI answers, free disk space, your models, your agents and the latest alerts.
- **Shut out an agent, or let it back in.** One red button stops them all.
- **Change the alert color.** Yellow or red makes the server stricter with one tap. Going back asks for your face, fingerprint or PIN. See [Alert colors](SECURITY_LEVELS.md#alert-colors).
- **Delete a model** you do not trust.
- **Press buttons you made yourself,** such as "Restart Ollama".

**You cannot type commands on the phone, on purpose.** If you could, so could anyone who found a flaw or stole your phone, and they would have your whole server. You choose the commands on the server, and the phone can only press their buttons. Each one shows exactly what it will do and then asks for your face, fingerprint or PIN. Only the red stop button and going to a stricter color skip that, because protecting yourself should be quick.

## Set it up

You need ACPAR running on your server and an iPhone or iPad with iOS 16.4 or newer, or a phone with Android 10 or newer and an up-to-date Chrome.

**1. Make a private road to your server.** Phones allow alerts only from an `https` address, and your server should not be open to the whole internet. [Tailscale](https://tailscale.com) solves both: only your own devices can use the address.

- Install it on the server and on the phone, and sign in to the same account on both.
- On the server, run `tailscale serve --bg 8788`. The first time, it gives you a link to switch on HTTPS. Then it prints an address like `https://my-pc.tail1234.ts.net`.
- **That computer's name becomes public** in the worldwide list of web certificates. Nobody can open the address, but rename the computer in Tailscale first if its name says something private.
- **It is free for personal, non-commercial use** (checked in December 2026). Tailscale charges for business use. The other choice is your own web address with Caddy, as in [deploy/](deploy/README.md). Then strangers can load the sign-in page, but cannot get past it.

**2. Tell ACPAR.** On the server:

```bash
acpar phone --address https://my-pc.tail1234.ts.net --ask /api/pull,/api/delete
```

`--ask` lists what agents may do only with your yes. Leave it out to keep those things closed completely. Then stop ACPAR and start it again.

**3. Open the page on the phone.** The command printed its address and a code that works for 10 minutes.

- **iPhone or iPad:** open the address in Safari, tap **Share**, then **Add to Home Screen**, and open it from there. Alerts work only that way.
- **Android:** open the address in Chrome itself. A link tapped in another app opens inside that app. There, tap the three dots and choose **Open in Chrome** first. In Chrome, the question about notifications can be small and near the web address, and its button may say **Subscribe** instead of **Allow**. It costs nothing. In its menu, choose **Add to Home screen**.

Type the code, sign in, and tap **Turn on notifications**. Then tap **Send me a test**.

**Use a normal tab.** Private and incognito tabs always block notifications. If they are still blocked on Android, open Chrome's three dots, then **Settings**, **Site settings**, **Notifications**, and allow the page there. The setting called "Pop-ups and redirects" is something else.

**On Android, tell Chrome to trust your server.** Chrome reads each notification on the phone and hides the ones it takes for spam behind a warning. This happened to ours in our own test, and it could hide a real danger. Tap **Send me a test** and swipe down from the top. If you see a warning about possible spam:

- Tap **Show notification**, then **Always allow** (some versions say **Always show**). If Chrome also asks, mark it as safe.
- Do not tap **Unsubscribe**. That turns the alerts off.

If no warning comes now, one can still come later, so do the same then. Chrome may also take the permission away from pages you rarely open. It tells you when it does. Open your server page now and then, and check that notifications still say **On**.

**Check that you would notice an alert.** Tap **Send one in 20 seconds**, lock the phone, and see what happens. **This page cannot override your phone's own settings.** If you keep the phone silent and dark for notifications, a danger alert is silent and dark too, and you find it only when you look. Names differ by brand, so search your phone's settings for these words:

- **Sound or vibration:** in the phone's notification settings for Chrome, make sure alerts from your server are not set to **Silent**. This matters most, because you hear it without looking.
- **Waking the screen:** search for "wake screen" or "always on display". Without one of them, you see the alert only after you press the power button.
- **Lock screen:** make sure notifications may show there. Some phones shrink them to small icons. Swipe down from the top to see the full list.
- **Do Not Disturb** also hides or silences alerts.

**4. Let the guard warn you too (recommended).** Without [ACPAR Guard](guard/README.md) you hear about agents that ask and agents that were shut out. With it you also hear about planted models, changed system files and an AI server left open. See [Get its alerts on your phone](guard/README.md#get-its-alerts-on-your-phone). With the `acpar` command, `GUARDS` goes into the `"gate"` part of `settings.json`.

**5. Add your own buttons, if you want.** On the server:

```bash
acpar button "Restart Ollama" systemctl --user restart ollama
acpar button "Restart Ollama" off        # takes it away
```

A button runs one program with exactly those words, as the same user as ACPAR, inside its data folder, for up to 60 seconds. ACPAR refuses the list of buttons if another user could have changed it. Test the command on the server first. In Docker it runs inside the gate's container, so it cannot restart things outside it.

**Without the `acpar` command,** set `OWNER_URL` and `APPROVE_PATHS` for the gate, and run `node acpar/cli.js add-phone --data data`. Buttons are in `DATA_DIR/phone-buttons.json`: `{"Restart Ollama": ["systemctl", "restart", "ollama"]}`.

## Use an old phone for this

You do not need this on your main phone. An old one in a drawer can watch the server from a shelf or the kitchen counter. You can also set up both, each with its own code.

- **It must be new enough:** Android 10 or newer, or iOS 16.4 or newer, which means an iPhone 8 or later. It needs no SIM card, only Wi-Fi.
- **Erase it first,** with a factory reset. Then nothing else on it can get in the way or leak.
- **Set a screen lock.** Whoever can unlock this phone can act on your server.
- **Install all updates it still gets.** A phone that gets no more security updates is easier to break into. Use it for this only, not for browsing or email.
- **Keep it plugged in and turn off battery saving for Chrome and Tailscale.** Old phones often delay alerts to save power. Unplug it and stop using it if the battery swells.
- **At home it is only useful when you are near it.** To hear about dangers while you are away, take it along or add your main phone too.

## Who sees what

Notifications travel through the company that made the phone's browser: Apple, Google, Mozilla or Microsoft. This is what each party learns:

| Who | Sees | Does not see |
| --- | --- | --- |
| Apple, Google, Mozilla or Microsoft | that your server's internet address sent your phone a message, when, how long to keep trying, and that ACPAR sent it | what it says. It is encrypted for your phone, and always the same length |
| Tailscale | your account, your devices, and when they connect | what passes between them |
| Us | nothing | |
| Someone looking at your locked phone | a short fixed sentence, such as "Important alert from your AI server" | names, or what was asked. Those appear only after you sign in |

Alerts work even when Tailscale is off on the phone. Opening the page needs it on.

## What it does not do

- **Silence is not proof that all is well.** If the server loses power or internet, or an intruder takes it over, nothing arrives. Open the page now and then.
- **Delivery is not guaranteed.** A phone without signal gets alerts later. A question from an agent expires after 15 minutes, and then the answer is no.
- **It cannot protect a server that an intruder already controls.** They could change the page itself.
- **Whoever can unlock your phone** with your PIN can do everything on this page. If you lose it, run `acpar phones` on the server, then `acpar phones --remove` with its id. It stops working at once.

`acpar phone off` closes the page.
