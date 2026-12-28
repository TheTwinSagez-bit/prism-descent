# A short video of a run: the plan (2026-12-28, nothing of it is in the game yet)

What was tried, outside the game: `node tools/clip/demo.js index.html out.mp4 7` plays the last seven seconds of a run again and writes them as a video, picture by picture, with the score over it and a card at the end. 312 pictures of 720×1280 took 19 s on a machine without a graphics card, with two more beside it.

## For the player
- **Results → "Share a clip"** (beside *Watch replay*, *Share results* and *Challenge a friend*). A screen of its own shows the pictures as they are made, with a bar and *Cancel*; then *Share*, *Save* and *Back*. Two steps are needed: a browser opens its share sheet only right after a tap, and making the clip takes longer than that counts.
- **What is in it:** the last seven seconds before the end, the crash, then a card: score, mode, distance, time, "Can you beat it?", the address. The text that goes with it is the challenge's (`Race`), so whoever gets the clip can race the ghost. Upright, 720×1280, 30 pictures a second, no sound at first.
- Later: from a place chosen with the replay's slider; the sound.

## How
- `src/clip.js`: `Clip.can()` (does this browser have a `VideoEncoder` for H.264; asked once), `Clip.make(run, sum, onPicture)` → a `Blob`, `mp4()` (the writer). The loop of the game stands still meanwhile: `Replay.open`, `W.to`, then `Main.update(1 / 30)` for each picture, as in `demo.js`. The size of the drawing is set to 720×1280 and put back, also when it is cancelled, fails, or the page is hidden in between.
- Without `VideoEncoder` (Safari before 16.4, Chrome before 94, Firefox to be found out): `MediaRecorder` on the same canvas in real time, or no button at all. One way first, the other only if enough browsers need it.
- `UI.give` hands pictures to the player already (share sheet, download, the Android app); it needs a file type beside PNG.
- **Android app:** its bridge takes pictures only. Until there is a new file of the app (`BRIDGE` 2), the button does not show inside the app.
- **Offline edition** (Astra's build): its content policy has no `media-src`, so the finished clip is shown on the canvas, not in a `<video>`.
- No game logic, nothing booked or sent; the clip is made on the device and leaves it only through the player's own share sheet. That sentence belongs to the privacy page as well.

## To find out first
1. `VideoEncoder` in Safari (the simulator has it; do its pictures and the writer's file play there, and does the share sheet offer "Save Video"?), in Firefox, in Android's web view.
2. Does the text with the challenge's link survive beside a file in Messages and WhatsApp? If not: the link stands in the clip's card as well, short.
3. Time and heat on a weak phone: at most as long as the clip lasts, else 540×960.

## Tests
The writer (sizes, tables, a file cut short), a clip made and decoded again in Chromium 131 and 158, everything as before afterwards (screen, camera, size of the drawing, wallet, records, the replay), *Cancel* in the middle, twice in a row, a lost graphics context, the new screen in all sizes and three typefaces, WebKit and Firefox, the simulator.
