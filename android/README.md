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

- **Start:** it opens the live page. Without a connection, or when the site answers with an error, the page's service worker answers with the page it has kept, as in a browser. Where none is kept yet, the copy inside the app is shown (`assets/index.html`, the page as it was when the app was made): at a very first start without a connection, or when the page has not arrived within 20 seconds.
- **The whole screen,** also around the camera's cutout; the page ends above the keyboard.
- **Back** goes one step back in the game (`Main.goBack`) and leaves the app from the main menu. From Android 12 on one swipe is enough in the menus, although the phone's bars are hidden (`whole()`); before, the first one shows them and the second goes back; bars that a swipe brings go by themselves, and the page does not move for them. During a run the edges of the screen belong to the finger that steers (on Android 11 only their lower 200 dp: the system gives a game no more).
- **Share, pictures, files:** the phone's own sheet, the photos, the Downloads folder. No permission is needed for any of them.
- **The save** is kept twice: in the page's storage, which a web view writes some seconds late, and in a file of the app, which is there before the page goes on. That file (`files/kept/`) is all of the app that is in the player's own Android backup.
- **Links:** a link to another page opens in the browser. `prismdescent://bring?d=…` brings the progress made in the browser; the page asks before it replaces anything, and once only: a window that Android makes anew comes with the same link again, which the app leaves alone.
- Nothing else: no statistics, no other sites, no advertising. Google's statistics of its web view are switched off.

## The page and the app

The page sees the app by the end of the user agent, `PrismDescentApp/1`, and by the object `PrismApp`:

| Call | |
|---|---|
| `ready()` | the game runs: the app takes its start picture away, once the page is drawn (or after 15 seconds), and forgets what the page before it had said by `play` and `awake` |
| `share(name, type, base64, text)` | the phone's sheet; false when the picture could not be handed over |
| `save(name, type, base64)` | puts a file on the phone and says where: `Download`, `Pictures/Prism Descent`, `ask` (Android 8 and 9: the phone asks for a place), or nothing if it failed |
| `play(on)` | the edges of the screen belong to the finger on the page: during a run, in photo mode and in a replay |
| `awake(on)` | the screen stays on (a replay) |
| `keep(name, text)`, `kept(name)` | the app's own copy. Names that begin with `here-` stay out of the backup |
| `incoming()` | what another app handed over, once |
| `textSize()` | the phone's text size, 1 is normal |

The page offers `PrismBack()` (one step back; false at the menu) and `PrismIncoming()` (there is something to ask for).

What to keep in mind when either side changes:

- **Every version of the page has to work with every version of the app.** The app has one number: `android:versionCode`, `BRIDGE` in `MainActivity.java` (the page sees it at the end of the user agent) and `App.BRIDGE` in `src/app.js`. A new file raises it in all three places, also when it only repairs something, and comes in the same commit: from then on an older app offers the update on its menu.
- **The page inside an installed app stays as old as the app,** and it can meet a save that a later version of the game has written. It leaves in what it does not know (`App.carry`), but it does not understand it: what is new in the save needs a name of its own. A field that is there keeps its meaning.
- **The address is fixed in every installed app, and the app trusts whatever page is there.** So the GitHub account must not be renamed or given up while there are installed apps: whoever got its name could show them a page of their own. If the game moves to another address, the old one has to go on serving the game, or a page that offers a new app; an app does not follow a redirect to another site.
- **It does not call itself a game** (`android:appCategory`). From Android 15 on the system holds games at 60 pictures a second unless they ask for more ([Android's page about it](https://developer.android.com/games/optimize/display-refresh-rate-change)), and a page in a web view cannot ask. Like this it is treated as a browser is; Settings → Graphics has a limit for players who want one.
- **No frame of another site inside the app:** `PrismApp` can be seen from every frame of the page. `App.start` therefore keeps ads out of it.
- In Android's emulator, with a system built for development, the app takes another address of the page (`--es site …`) and lets DevTools in: that is how the tests work. On a phone it is always the live game.

## Making the file

Needs the Android SDK (`ANDROID_HOME`) with `platforms;android-36` and `build-tools;36.0.0`, a JDK and Node. No Gradle, nothing is downloaded.

```
node tools/android.js build out/unsigned.apk
ANDROID_KEY=../key/key.p12 ANDROID_KEY_PASS=../key/password.txt node tools/android.js sign out/unsigned.apk app/PrismDescent.apk
node tools/android.js same app/PrismDescent.apk out/unsigned.apk
```

GitHub builds it from the source on every push to `main` or a branch `wip/android…` that touches it or the page (`.github/workflows/android.yml`), compares the published file with it, checks its signature with Android's own tool, and tries it in Android's emulator. The same source gives the same files, byte for byte; only `assets/index.html` is the page of the day.

**The key is not in this repository and not on GitHub.** The owner has it, with its password. Whoever has both can publish updates in the owner's name; without it no update of the app is possible, and players would have to remove the app and install another one. If a new file is made: raise its number (see above) and `versionName`, sign it with the same key, and correct `App.SIZE` if the size changed (tests/deploy.js checks all of that). The two files of the key stay outside of this folder.

## Installing it, today and from 2027

The app does not come from the Play Store. So the browser warns of the file, Android asks whether the browser may install apps, and Google Play Protect looks at an app it has not seen before: either it recommends a scan ("Scan app", then "This app looks safe" and "Install": Android 17 on 2026-12-27, with the published file, ten minutes after its release), or it stops the app until the player chooses "More details" and "Install anyway" (with the test file, whose key it does not know). The steps on the page name these buttons ("Scan app" from 2.5.0 on); `tests/android/install.js` goes the same way in Chrome and compares the words.

Google is about to register all developers of Android apps ([developer verification](https://developer.android.com/developer-verification), [questions and answers](https://developer.android.com/developer-verification/guides/faq)). Its pages say (read in December 2026): apps that players load from a website are not concerned yet; the rule becomes worldwide in 2027. From then on an app of somebody who is not registered can be installed only by a longer way with a waiting time of a day. Registration is the owner's decision: free of charge for up to 50 devices ([limited distribution](https://developer.android.com/developer-verification/guides/limited-distribution)), or for everybody for 25 US dollars once and with an identity document. The app itself would stay the same, with the same key.

## Tests

| | |
|---|---|
| `node tests/android/app.js <apk>` | the installed app with the page of this checkout: first start, steering from the edge, turning, Back, keyboard, pictures, sharing, files, links, the progress from the browser, the app ended by the system and opened again, swiped away after a save, offline, a site that fails, large letters, two apps side by side, a cutout, a newer file of the app that the browser takes, the backup on another phone |
| `node tests/android/install.js <apk> [address]` | a player's way in Chrome: the card, the steps, the download, the questions of Chrome, Android and Play Protect, the installed app, the progress sent over |
| `node tests/android/old.js <apk>` | Android 8 to 10 with a web view that was never updated: the page says that it is too old; everything the app lends to a page |
| `node tests/android/window.js` | without a phone or an emulator, in a few seconds (needs a JDK): `MainActivity.java` itself with stand-ins for Android's classes and a clock that is set by hand. Every way a start can go (a site that is slow, silent, fails twice, or has a wrong certificate; by a link; the copy inside missing), the bars and the screen after a run, the page's process that ends again and again |
| `node tests/browser.js`, `node tests/layout.js`, `node tests/deploy.js` | the card and the page; what the page does inside the app, with a stand-in for `PrismApp`; the published file |

The first three need a running emulator (`tests/android/emulator.sh <API> google_apis x86_64` starts one on Linux). GitHub runs them on Android 8 to 17. After a new page or file is live, the way from the live site to the installed app is tried with the workflow "Android", started by hand with `live` (2.4.0: Android 11, 13, 15, 16 and 17, all passed). **No physical phone was used so far.**
