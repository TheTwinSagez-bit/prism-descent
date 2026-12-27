# Prism Descent for Android

A small app that shows the game's own page (https://thetwinsagez-bit.github.io/prism-descent/) in a window of its own. All of the game is that page, so a new version of the game is in the app as soon as it is published: a release of the game needs no new app. Players on Android find the file as the last card of the main menu, with a page that goes through the installation (`src/app.js`; `…/prism-descent/?android` opens it anywhere).

| | |
|---|---|
| File | `app/PrismDescent.apk`, served by GitHub Pages like the rest of the site |
| Package | `io.github.thetwinsagez_bit.prismdescent` (never changes, or it would be another app) |
| Runs on | Android 8 (API 26) and newer; made for Android 17 (API 37) |
| Asks for | nothing. In the manifest: the internet and vibration, which Android grants by itself |
| Signed by | CN=TheTwinSagez, SHA-256 of the certificate `c8dd7fad1df05c581c17c8c5774c937b824f8e6d71b98c576ef27cad869724f1` |

## What it does

- **Start:** it opens the live page. Without a connection the page's service worker answers, as in a browser; at a very first start without a connection the copy inside the app does (`assets/index.html`, the page as it was when the app was made).
- **The whole screen,** also around the camera's cutout; the page ends above the keyboard.
- **Back** goes one step back in the game (`Main.goBack`) and leaves the app from the main menu. From Android 11 on one swipe is enough in the menus, although the phone's bars are hidden (`whole()`); bars that a swipe brings go by themselves, and the page does not move for them. During a run the edges of the screen belong to the finger that steers.
- **Share, pictures, files:** the phone's own sheet, the photos, the Downloads folder. No permission is needed for any of them.
- **The save** is kept twice: in the page's storage, which a web view writes some seconds late, and at once in a file of the app. That file (`files/kept/`) is all of the app that is in the player's own Android backup.
- **Links:** a link to another page opens in the browser. `prismdescent://bring?d=…` brings the progress made in the browser; the page asks before it replaces anything.
- Nothing else: no statistics, no other sites, no advertising. Google's statistics of its web view are switched off.

## The page and the app

The page sees the app by the end of the user agent, `PrismDescentApp/1`, and by the object `PrismApp`:

| Call | |
|---|---|
| `ready()` | the game runs: the app takes its start picture away |
| `share(name, type, base64, text)` | the phone's sheet; true when it opened |
| `save(name, type, base64)` | puts a file on the phone and says where: `Download`, `Pictures/Prism Descent`, `ask` (Android 8 and 9: the phone asks for a place), or nothing if it failed |
| `play(on)` | a run is going on: the edges are for steering |
| `awake(on)` | the screen stays on (a replay) |
| `keep(name, text)`, `kept(name)` | the app's own copy. Names that begin with `here-` stay out of the backup |
| `incoming()` | what another app handed over, once |
| `textSize()` | the phone's text size, 1 is normal |

The page offers `PrismBack()` (one step back; false at the menu) and `PrismIncoming()` (there is something to ask for).

What to keep in mind when either side changes:

- **Every version of the page has to work with every version of the app.** The number in the user agent is that of the bridge (`BRIDGE` in `MainActivity.java`). A new call raises it, together with `android:versionCode`, and `App.BRIDGE` in `src/app.js` once the new file is published: from then on an older app offers the update on its menu.
- **No frame of another site inside the app:** `PrismApp` can be seen from every frame of the page. `App.start` therefore keeps ads out of it.
- In Android's emulator, with a system built for development, the app takes another address of the page (`--es site …`) and lets DevTools in: that is how the tests work. On a phone it is always the live game.

## Making the file

Needs the Android SDK (`ANDROID_HOME`) with `platforms;android-36` and `build-tools;36.0.0`, a JDK and Node. No Gradle, nothing is downloaded.

```
node tools/android.js build out/unsigned.apk
ANDROID_KEY=key.p12 ANDROID_KEY_PASS=password.txt node tools/android.js sign out/unsigned.apk app/PrismDescent.apk
node tools/android.js same app/PrismDescent.apk out/unsigned.apk
```

GitHub builds it from the source on every push that touches it (`.github/workflows/android.yml`), compares the published file with it, and tries it in Android's emulator. The same source gives the same files, byte for byte; only `assets/index.html` is the page of the day.

**The key is not in this repository and not on GitHub.** The owner has it, with its password. Whoever has both can publish updates in the owner's name; without it no update of the app is possible, and players would have to remove the app and install another one. If a new file is made: raise `android:versionCode` (and `versionName`), sign it with the same key, and correct `App.SIZE` if the size changed (tests/deploy.js checks both).

## Installing it, today and from 2027

The app does not come from the Play Store. So the browser warns of the file, Android asks whether the browser may install apps, and Google Play Protect stops an app it has not seen before until the player chooses "More details" and "Install anyway". The steps on the page name every one of these buttons; `tests/android/install.js` goes the same way in Chrome and compares the words.

Google is about to register all developers of Android apps ([developer verification](https://developer.android.com/developer-verification), [questions and answers](https://developer.android.com/developer-verification/guides/faq)). Its pages say (read in December 2026): apps that players load from a website are not concerned yet; the rule becomes worldwide in 2027. From then on an app of somebody who is not registered can be installed only by a longer way with a waiting time of a day. Registration is the owner's decision: free of charge for up to 50 devices ([limited distribution](https://developer.android.com/developer-verification/guides/limited-distribution)), or for everybody for 25 US dollars once and with an identity document. The app itself would stay the same, with the same key.

## Tests

| | |
|---|---|
| `node tests/android/app.js <apk>` | the installed app with the page of this checkout: first start, steering from the edge, turning, Back, keyboard, pictures, sharing, files, links, the progress from the browser, swiped away after a save, offline, a site that fails, large letters, a cutout, the backup on another phone |
| `node tests/android/install.js <apk> [address]` | a player's way in Chrome: the card, the steps, the download, the questions of Chrome, Android and Play Protect, the installed app, the progress sent over |
| `node tests/android/old.js <apk>` | Android 8 to 10 with a web view that was never updated: the page says that it is too old; everything the app lends to a page |
| `node tests/browser.js`, `node tests/layout.js`, `node tests/deploy.js` | the card and the page; what the page does inside the app, with a stand-in for `PrismApp`; the published file |

They need a running emulator (`tests/android/emulator.sh <API> google_apis x86_64` starts one on Linux). GitHub runs them on Android 8 to 17. **No physical phone was used so far.**
