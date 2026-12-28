# Changelog

All notable changes. Versions follow semver; the in-game version is `VERSION` in `src/util.js`.

## [2.5.2] — UNRELEASED — The Daily card, and small repairs

No game logic, no scoring, no server change (`SIM_REV` stays that of 2.1.10).

### Fixed
- **Daily challenge in the menu:** the badge of a streak stands beside the number, in one piece. With larger text it broke in two, and on a phone held sideways it pushed Play daily below the edge of the screen; so did the note on Unranked. On phones that note stands below the button now, and the button stays where it is when the switch above it is tapped.
- **A long notice on a computer** ("Challenge not loaded …") stands for about six seconds. It faded after four, like a short one, and when the page has just been opened the first two of them pass behind the loading screen.
- **The shadow of your sphere** is as dark beside it as before 2.5.1, where the sphere's own light lay over it.
- **Two fingers in a menu zoom the page,** and a run, a replay or photo mode that was started then stayed zoomed in, with no way back, since every finger belongs to the game there. They begin at the page's own size now. That was so in every version up to now.
- **A challenge link with a word processor's line break in it** keeps its ghost.
- **A link that was cut right behind the word race** says so ("Challenge not loaded …") also on a device that has 2.5.0's offline copy: that one opens a link once more in its own way, and the friend saw only "Shared seed".
- If the browser's own storage never answers, the page that is kept for offline play no longer holds the next visit up. (No browser is known to do this; it was provoked in a review.)

## [2.5.1] — 2026-12-27 — Challenge a friend, polished

No game logic, no scoring, no server change (`SIM_REV` stays that of 2.1.10). Links that were sent before stay as good as they were.

### Fixed: Challenge a friend
- **The challenge of a long run arrives whole in Apple's Messages.** What makes the links there does not take a very long row of letters and digits for a part of an address, and a challenge was one row of up to 840. From a run of more than about a minute and a half the link ended in the middle: the friend got the course, but no score, no name and no ghost, and nobody was told. A link has hyphens now, which mean nothing. One that arrives cut like that says so and asks for it to be sent again; those of 2.5.0 that arrive whole open as before.
- **In a race your own sphere keeps its colours.** Wherever the friend's ghost rolled on the same line, as it does in the first seconds of most races, it was drawn over the sphere you steer, which took on its colour in 41 of the 50 themes. The ghost now passes behind it, and its name no longer stands on your sphere while it is right behind you.
- **The ring around a ghost is whole,** also that of your own best: its lower part was cut off by the track.
- **Results:** Restart, or Race again, is the widest of the three buttons on every screen, and Main menu comes last. On larger phones Challenge a friend was wider, after a race Main menu, and on a phone held sideways Main menu lay where Restart had ended before.
- **Challenge back** says your name only while you are signed in. It also did after signing out, after deleting the account, and when somebody else had signed in since the race.
- **A challenge from a newer version of the game** gets that version by itself, once it is there; it took a tap on "Update".
- A link that has lost its first part says that it is broken. It asked for a newer version of the game, or, rarely, opened some other run. One that ends within the name of the course no longer offers to play "its course": it was another one.
- Where a browser takes the phone's share sheet for open that is long gone, Challenge a friend and Share results did nothing any more. Now the link is copied, and the picture is shown.
- A challenge that is a week old is deleted from the device, not only from the menu.

### For somebody new
- **How to jump** stands below the buttons of the results, after the first runs that end in a crash, for whoever has never jumped.
- **How to play on a phone** shows the gestures one by one, each with its sign. They stood in the smallest and palest text of the page.
- Signing in with a name that does not exist says where an account is made.

### Fixed
- **Offline play:** a filter on a school's or an office's computers, or the sign-in page of a hotel, can answer at the game's address with a page of its own. That page took the place of the kept copy of the game, until the next good connection. It no longer does, nor does a page that broke off on its way.
- **Phones held sideways with larger text:** the shard counter hung over the edge of the menu, from 110 % text on beside a notch. It stands below the Ranked / Unranked switch where the two have no room side by side, and a notice no longer covers it there. The cards under it are tighter as the text grows, and the note on Unranked is shorter: Play daily was below the edge at 150 %.
- In How to play the price of a revive stays in one piece, and in Customise the field for a colour's code is as wide as the square below it.
- The privacy page also says what a challenge leaves on the device of whoever opens it, and that a link tells how many revives were used and whether the run was ranked.

## [2.5.0] — 2026-12-27 — Challenge a friend

No game logic, no scoring, no server change (`SIM_REV` stays that of 2.1.10).

### Added: Challenge a friend
- **Challenge a friend**, with the results of Classic, Hardcore, Time Trial, Rooftop, No-Jump and Precision runs, ranked and unranked. It makes a link and opens the phone's share sheet; on a computer the link is copied. A friend who opens it races the ghost of that run on the same course, in the browser, without an account or a download.
- **The first screen of a friend** asks one question ("Can you beat Admin?", with the score) and has one big button, Race. Somebody who has never played finds on it how to steer and to jump, instead of the introduction.
- **In the race** the display says what there is to beat and where the other one is ("Beat 4,509", "16 m behind Admin"). The ghost has a colour of its own with a dark rim and, near the player, its name. Overtaking it, passing its score and the end of its run are called out, each once. The own best ghost stays away.
- **The results** say who has won, with both scores ("You beat Admin!", "So close!", "It’s a draw!"). **Challenge back** sends the best own try with its ghost, as a challenge in return. Race again starts the same race.
- In the Rooftop Challenge the first screen says that the points are on the roofs, not on the ground.
- The last challenge stands in the main menu under Play until it is beaten, for a week at most.
- The whole run is in the link: the course, the score and the path of the ghost, in 940 characters at most. No server is behind it. What a link says is shown and nothing more: it is never recorded or sent anywhere, whatever score it claims. The player's own run in a race counts on this device as any other does (records, level, shards), but not for the online leaderboards.
- A link that lost its end on the way still brings the course and the score to beat; one that lost more says so. Once the game has been opened on a device, a challenge opens there without a connection, too.
- The name in it is the one of your account for the leaderboards. Signed out, or with a name the game has given, it says "your friend".
- The link shows its own preview in messages ("Race my ghost"). It leads to a page of 1 KB (`race/`), which goes on to the game.
- How to play has a section about it, and the privacy page says what a link carries. The offline version for children has none of this.

### Fixed
- **The large score** (results, revive offer) can be read in the light themes: in eight of the ten it stood in a pale colour on a pale panel (Citrus Pop 1.7:1), and with a low Interface opacity in two more themes.
- **Android tablets held sideways:** with larger text the card of the Daily Challenge lay under the shard counter and the Ranked / Unranked switch, since the card of the app stands below it (2.4.0).
- The page of the Android app says what to do when Google Play Protect wants to look at the app first ("Scan app"), as it does on Android 17.
- The badge in the notice of an achievement keeps its size at large text; it was squeezed until the words touched it.
- A screen reader no longer finds "Loading 100%" in the running game, and on the results it says at once how the run went.
- The preview that messages show for a link to the game speaks of a friend's ghost, too.

## [2.4.0] — 2026-12-27 — An app for Android

No game logic, no scoring, no server change (`SIM_REV` stays that of 2.1.10).

### Added
- **An app for Android phones and tablets,** as a file to install (0.5 MB, Android 8 or newer). Players on Android find it as the last card of the main menu, with a page that goes through the installation step by step and names the buttons that Chrome, Android and Play Protect show. The app is a window of its own around this very game: its own icon, the whole screen, the phone's own sheet for Share, pictures among the photos, and Back goes one step back. New versions of the game arrive in it by themselves, and it starts without a connection, the first time too. It asks for no permissions (android/README.md).
- **The progress comes along:** a button on that page sends what was reached in the browser to the app, which asks once, before it replaces its own. Inside the app every save is kept a second time at once, in a file that is part of the player's own Android backup.
- The address of the game with `?android` at the end opens the page with the steps.

### Fixed
- **Play is on the first screen of the menu** on phones held sideways, in the browser and from the Home Screen, and on small phones held upright, at every text size. It was cut or below the edge there.
- In **Customise** the sliders and the colour field keep clear of the edges of the screen, where a phone's own Back begins: a colour drawn to its end could leave the screen instead.
- When the site answers with an error of any kind, the copy of the game that the browser has kept is shown, as without a connection. That was so for errors of the server only.
- A save made by hand can no longer stop Statistics or hold up every start of the game (a mode with an endless name, a theme that names a colour half a million times).
- **Download standalone HTML** in Settings → Data looks like the other buttons; its words were underlined.
- **Phones that tell the browser of a mouse they do not have** (Samsung's, in browsers older than Chrome 149): the game took them for computers. They saw the names of keys and the buttons for Jump and Fast fall, and Back during a run left the game. On Android a mouse counts now once it has moved and as long as it is there, also in newer browsers, for which a finger comes first there even with a mouse in use. Back pauses the run there in any case.
- A laptop with a touchscreen that is folded into a tablet during a run: the buttons on the screen go at once and come back with the keyboard. They stayed until the next pause.
- With a touchscreen and a keyboard, Space or Enter goes on from the first explanation, where they did nothing.
- The card of the Daily Challenge keeps its distance from the Ranked / Unranked switch at every text size.
- **Older browsers:** one that is too old for the game says so, and what to update; it stood at "Loading …" for good. Browsers from before 2023 (an iPhone on iOS 15, an Android phone whose web view was never updated) cannot mix colours, and panels and buttons stood on the course without a ground. Those from before 2021 showed every screen as narrow as its longest word, or only black (seen with version 83, which an Android 11 that was never updated still has).

## [2.3.1] — 2026-12-27 — Every screen gone through again

No game logic, no scoring, no server change (`SIM_REV` stays that of 2.1.10). Two independent audits of 2.3.0, one of every screen and one of playing, found 44 things (no P0 or P1, three P2); two more reviewers tried to refute them and confirmed them all. Three others then went through the finished version: what they found is put right as well. What came of it is below; finding by finding it is in KNOWN_ISSUES.md.

### Added
- **Share results shows the run itself:** its card has a picture of the run, a moment before its end, where a drawn track stood, and can be read in every theme.
- **A link to the game has a preview** (a title, a line of text and a picture) in the apps that show one. Apple names 1 MB as the most a page may have for Messages, and the game is one page of 1.4 MB: on an iPhone the link may stay without a picture there (KNOWN_ISSUES.md).
- **After a pause a phone counts 3-2-1** before the run goes on, as a start and a revive do: the pause panel hides the track there. With keys it goes on at once, as before. The number stands above the sphere and the course, which it covered.
- On a phone the **rank of a best run** stands in the line under the score ("#2 online") as soon as the server has checked it, where that line has room. The ranking itself is further down there.

### Fixed: while playing
- The line about the ghost said the opposite of the picture: "Ghost: 12 m behind" while it rolled 12 m in front. It is now "12 m behind ghost" and "12 m ahead of ghost".
- **After a revive** the camera waits where it will ride: it stood closer, and a finger put on the sphere during the 3-2-1 was beside it at Go.
- Pop-ups keep clear of the sphere and of the track right in front of it: on a phone held sideways they lay over it in 15 % of the time, now in less than 1 %. A row of shards counts up on one line ("Shard ×4 +25") where it filled four, and a line no longer breaks in two on a phone.
- What stands over the sky keeps clear of the sky's colours in all 50 themes. Pop-ups, "Best …", the timer, the hint of the countdown and the 3-2-1 had the colour of the sky in some. The speed, the combo, the shard wallet and the last ten seconds of a Time Trial have a dark ground of their own.
- An unranked run is called that on the play screen (also in Daily and Weekly, and beside its best), in the pause, on the card and in the text of Share results, with the last run and in Statistics too; only the results said it. A Time Trial gives its length.

### Fixed: results
- **Copy seed link** answers on the button itself ("Link copied"). On a phone its answer was out of view, elsewhere it pushed all buttons down a row under the finger.
- **Screenshot** saves a picture of the run. After a fall it was an empty void with a few towers.
- The line under the score says nothing twice, and a first run with other Custom rules is called that.
- Notices stand at the lower edge there, no longer over the rank and the points to the next player.

### Fixed: on an iPhone
Seen in Safari itself, in Apple's iPhone simulator, where the game was gone through for the first time (KNOWN_ISSUES.md):
- Held sideways, Safari enlarged long lines of text by itself: the notes in Settings were 21 px high instead of 13, the Credits 24 instead of 16. They keep their size.
- **Undo** and **Redo** in Customisation were hair-thin hooks there. They are drawn now.
- The list for the tunnel style is as tall as a finger needs, the hint about the Home Screen no longer touches the button above it, and with large text "Ranked" keeps clear of the title of the revive offer, and "Online · verified" of the heading above it.

### Fixed: menus
- **Colours of your own are not lost any more.** Changing a second theme wrote over the changes to the first one, without a word. What is not saved yet stands under Your themes (Apply, Save, Discard), and becomes a theme of its own before another one is changed.
- **Create account** and **Save name** answer above the button. On a phone the answer came below the lower edge, and the button seemed to do nothing.
- **Game modes** follows the Ranked / Unranked switch: the tag, the record and what does not count are those of the run that Play starts. Race, with a record, starts the kind of run the record is of.
- **Back** of a phone or tablet leads from a screen to the main menu; it left the game. From the menu it still does.
- A choice in Themes and Game modes leaves the list where it is, with its open sections, also after a question (Rename, Delete, Save). It went back to the top each time.
- A finger that scrolls and begins on a slider leaves the setting as it was, and those that move with it. The slider for the text size stays under the finger that pulls it.
- **Themes** has two cards a row on a phone, and two buttons at its top lead to your own themes and to Import, which came 21 screens further down. An export of more than 50 themes can be imported whole.
- **Statistics** and **Records** fit on a phone: their tables were cut off at the right, buttons included. There are two tiles a row in Statistics on every phone.
- The button of the **introduction** is always in view; on a phone it was below the lower edge.
- The **main menu on a computer** has the Daily card, the last run and the personal best in view, also in a window of 1280 × 720. Notices stand beside the cards.
- In a small window, as when the game is part of a page on another site, the title is whole and Play is on the first screen.
- Held sideways, a phone shows Play for the first modes (from 360 px of height on) and the first players of an online board without scrolling. In WebKit, the engine of every browser on an iPhone, the modes stood on a line of their own below Ranked and Unranked, in Records too: they share one line there as well.
- **Customisation:** what is pressed stays under the finger: the list moved, and the next tap met another button. **Chase view** works from the main menu too, and on a phone nothing of a paused run lies over the preview. The colour square comes into view when a colour is chosen further down, another tab opens at its top, the tab that is open is the one lit, and the note on readability names what the contrast protection does not reach. The HEX and RGB fields follow the square while it is dragged. Labels stay readable with "Randomise everything", and in a theme whose colours cycle letters keep one colour for the whole turn.
- **Light themes:** the boxes in the panels are no longer dirty grey, and notes and errors can be read.
- **Keyboard and gamepad:** Enter on a link or on a section that opens starts no run, choices keep the focus, and Achievements can be scrolled with a gamepad.
- Smaller things: sections that open have their triangle on phones, Refresh on Online leaderboards answers "Updated" and asks once, Ranked and Unranked stay in place in Records, a new player name is on the board at once, hints and buttons name the keys you have set, an empty filter in Achievements says so, the wallet keeps clear of the menu on tablets with larger text, and a dozen texts are put right.

## [2.3.0] — 2026-12-25 — Watch your run again

No game logic, no scoring, no server change (`SIM_REV` stays that of 2.1.10).

### Added: Watch replay
- **Watch replay**, with the results of every mode that has an online board (ranked and unranked): the run once more, from the start to the crash, with its revives, its sounds and its score. It is the recording the leaderboard checks a run by, played step by step, so it is the run itself and not a film of it.
- Play and pause, half to four times the speed, and a slider to go to any moment, back as well. Space and P hold it on a keyboard, A and Start on a gamepad.
- **The camera is the player's:** a finger or the mouse turns it around the sphere while the run goes on, two fingers or the wheel move it nearer or away, as in photo mode. "Camera behind" takes it back to where it was in the run. The sphere stays in the middle of the free part of the screen, also at full speed, and the camera swings into curves and banks as smoothly as the one of the run. On a phone held sideways the score stands at the top left, out of its way.
- **Save picture** holds the moment and saves it as photo mode does; sparks and shards stand still with it, so a crash can be photographed from any side.
- Done, Esc and the back gesture lead back to the results, which are as they were. Nothing of a replay is counted, recorded or sent; no banner shows over it, and the phone does not vibrate. The screen of a phone stays on while it plays (where the browser allows it), and may go dark when it is held or over.
- Zen, Practice and Custom runs are not recorded, so they have no replay.

### Changed: more room on Online leaderboards on a phone (found on the size of the owner's iPhone)
- 2.1.11 had put the whole screen on an iPhone 390 px wide with **one** player on the board. Every further player pushed its last button 34 px off the lower edge, and the live Classic board has two. Now up to **four** players fit there (390 × 651 px), five at 430 × 740, two at 360 × 640. For a guest, whose screen has the box to sign in, it is three, five and two.
- The heading stands on one line, and "Play Daily" and "My records" stand side by side ("on this device" and "(unranked)" are left out on a phone: the tab above says which side is shown). A guest's screen goes without the introduction there too, as a signed-in player's has since 2.1.11.
- "Your verified best here" is shown when the player's own row is not on the first screen: further down, not on the board, or no connection. Above that marked row it only said the same again.

## [2.2.0] — 2026-12-25 — Photo mode

### Added: photo mode
- **Pause › Photo mode** shows the paused run without the score and the other displays. A finger or the mouse turns the camera around the sphere, two fingers or the wheel move it nearer or away; on a keyboard the arrow keys, + and − do the same. It begins where the camera of the run is, and Done or Esc leads back to the pause screen with its own picture.
- **Save picture** opens the phone's own sheet, where "Save Image" puts it among the photos. Where there is none (some apps' own browsers) the picture is shown: press and hold it to save it, or download it. On a computer it is downloaded.
- The picture is drawn at the full resolution of the screen (1170 × 1953 px on an iPhone 390 px wide, instead of 351 to 975 px across, as the quality setting has it), up to 3.2 million pixels, and looks the same otherwise.
- The run is paused all the time: nothing of it changes, ranked or not. While the camera is at rest nothing is drawn, so the phone stays cool.
- The camera can go right above the sphere and round to look back up the course. It does not come to rest under the track nor in a block, a pillar or a ramp, and a tunnel's roof and walls turn see-through while they stand between the camera and the sphere.

### Changed: Screenshot and Share results on a phone
- **Share results** opens the phone's own sheet with the results card and its text, to send to a friend or to keep. Until now it put a file into the downloads folder and the text on the clipboard.
- **Screenshot**, on the pause screen and with the results, saves its picture in the same way as photo mode, and at the full resolution of the screen, on computers too.
- Computers download the picture as before, also those with a touchscreen, whose sheet may have no place to save a file.

### Changed: the pause menu fits on a phone held sideways
- Its buttons stand in three or four columns there: with normal text nothing has to be scrolled any more on phones at least 568 px wide (178 px on the smallest iPhones before), and with the largest text only on the smallest phones (up to 83 px instead of 254). Practice, which has two buttons more, still needs a little: 28 px on the smallest iPhones, and with the largest text up to 197 px instead of 368.
- Upright, Settings and Customise share a line, and so do Screenshot and Photo mode: the menu is a line shorter than it was, with a button more. Phones up to 360 px wide with the largest text have no room for two on a line; there it is a line longer.
- "Restart from checkpoint" (Practice) stands on one line on a phone held sideways.

### Fixed: what the review of 2.1.11 left
- When the first of several notices ended, the next one could jump from below the heading to the top of the screen while it was being read (Account, Records on this device and other screens whose heading stands low). It moves up by the room of the one that ended, and no more.
- After a notice on another screen, a pop-up in the next run ("Perfect landing") could stand too low for a second.
- A notice stays clear of the heading while the text size is being changed under it.
- "Update to version …" on a computer, when another window of the game had saved in the meantime: the keyboard focus went to Play behind the question, so that Enter started a run. It is on Cancel, and stays on the button while the new version loads.

### Fixed: found on the way
- The walls of a tunnel lay in one plane with the sides of the floor under them and could flicker there, seen from outside.

## [2.1.11] — 2026-12-25 — Small things that stood in the way

The menu offers a newer version of the game, Online leaderboards fits on one phone screen, and what was left on the list of the reviews of 2.1.7. No game logic, no scoring, no server change (`SIM_REV` stays that of 2.1.10).

### Added: "Update to version …" in the menu
- A page that stays open keeps its version, for days in an app's browser on a phone, and nothing said so: a fix that was live looked as if it had not been made. While the menu is open the game now asks its own site which version is published (at most every ten minutes, and again when the player comes back to the page) and offers a newer one on the version line. Nothing in the menu moves when it comes, so Play stays under the finger.
- The page starts again only when the new version has arrived. Without a connection the game stays as it is and says so. Save, records and runs that wait to be sent are kept; where the browser could not store them (its storage is off or full), the button asks first.
- Nothing about the player is sent. The downloaded file and the offline version never ask; nor does a page during a run, without a connection, or with a shared seed waiting for Play.
- Pages of 2.1.10 and earlier that are still open cannot offer this yet: load them again once.

### Changed: Online leaderboards on a phone
- **Signed in, everything is on one screen** of an iPhone 390 px wide in an in-app browser (390 × 651 px for the game), with one player on the board: from the heading to "My records on this device", which was cut off at the lower edge by 33 px, and by 51 px on the unranked side. The introduction is for guests now; signed-in players know what the boards are.
- On the unranked side the heading no longer breaks into two lines; its tag says "Online · verified · unranked".

### Fixed: text size and names
- **Text size (Settings › Accessibility):** the captions in the tiles of the results, Statistics and the online account, the names of themes, materials and trails, and the warnings kept their 10 to 14 px when everything around them grew. They grow with it now.
- A value and its unit stay on one line in every tile. "54,321 m" was broken before the "m" at a large text size.
- **Play screen with a large display scale (up to 160 %) on a small phone:** no line under the score is cut short any more ("12,345 m · 12:3…", "Practice — not rec…", "Best 12,345,…"). Where the wallet has moved below the score, the lines use the whole row up to the pause button; one that still does not fit gets a little smaller, and a long text goes onto a second line.
- **Online account with large text:** a long verified score and its rank no longer lie over each other; the rank goes below the score. In Statistics a long mode name takes two lines instead of small letters.
- A player's name of 17 to 20 letters is whole beside the Account button. On phones 360 to 390 px wide it ended in "…", at 150 % text on more sizes. In a wide typeface it has the line to itself, and the button is below it.

### Fixed: notices and colours
- A notice that is still showing when another screen opens stands below its heading. It covered the heading and Back for up to four seconds, on phones on nearly every screen. This holds on the screens of the pause menu too, and when an online board arrives after its screen. Several notices at once on a small phone: the newest is always whole.
- High contrast with an accent that cycles through the colours (Rainbow): Play, the headings and the score turned white and back twice in each cycle. They keep one look.

## [2.1.10] — 2026-12-25 — Fairer revives, and no run lost

The findings of the regression review of 2.1.7 (nothing above P3) and what turned up while fixing them. The game logic changes (safe spots, a new `SIM_REV`); the courses do not (`COURSE_GEN` stays 1.9). Runs recorded on 2.1.0 to 2.1.9 that still wait on a device are accepted by the server.

### Changed: where a revive goes on (also a catch in Zen)
- **You are set back far less.** Only the middle 1.8 m of the 6.5 m wide track counted as a safe spot, so a player who rode beside it passed none for a long time; in simulations the way back was up to 579 m, and up to 1,186 m for riders who kept beside the middle. Now any firm, level place counts. In 2,349 simulated revives in four modes with the keyboard the way back was 64 m on average, nine in ten under about 116 m, the longest 231 m; in 361 with touch 78 m on average, the longest 302 m. Riders who keep beside the middle: at most 174 m in 581.
- **You have time to look before you must steer.** A safe spot needs 0.6 s of course ahead that asks for no steering, 0.4 s if the last one is more than a second and a half back; only after two and a half seconds without one does any firm place do. Before, a revive inside a zigzag left a quarter of a second.
- You are never set down beside the track. In a sharp zigzag that was up to 0.94 m off its edge, hanging over the void through the 3-2-1. Nor inside a block on the roof of a tunnel, or right in front of one.
- The offer says how far back you go ("57 m back"), and the distance and score on the display are those of that place already during the 3-2-1.
- A catch ends a boost completely: the speed bar went on showing it.

### Fixed: runs and progress that were lost
- **A crashed run while the phone is put away.** If the page was hidden at "Keep going?" and the phone then threw it away, the run was gone: points, shards, records, online score. (An iPhone stops the timers of a hidden page, so the 30-second rule never ended there.) The run is stored the moment the page is hidden. Back in time, the offer is still open and nothing counts twice, also with two tabs that both wait there, or when the game has been opened in a second tab meanwhile; after a restart the game says once that the last run is saved.
- **Two windows or tabs of the game**, or coming back with the browser's Back button: the older one wrote its old save over the newer one, and shards, records and levels were lost. A page takes over what another one saved, when you come back to it, before a run starts and before a run is booked.
- **Runs waiting for the online board after an update.** A release that changes the game logic answered every waiting run of the release before with "older version". The server checks such a run with the logic it was played on now.
- A guest's run is kept until they sign in, as the results say. It was dropped after a week. Only Daily and Weekly runs end with their day or week, and the text says so.
- A waiting run that can never be ranked is no longer dropped without a word: the game says why.
- After the device's clock had been wrong: a waiting run was not sent until that wrong time came; the best of the day or week and the day streak were lost. A theme or save file could not be chosen a second time after Cancel.

### Fixed: taps
- A double tap on "No thanks" pressed Restart, and one on "Main menu" in the results started a new run: the second tap landed on what the first one had brought up. A quick series of taps belongs to the screen on which it began.
- A finger still tapping when a run ends no longer buys a revive: "Keep going?" and the results after a crash take no tap in their first half second.
- On a slow device a tap made before the next screen could be seen pressed whatever came up under the finger. It presses nothing now.

### Fixed: light themes and other screens
- On the light themes a switched-off switch, an empty progress bar, the lines between settings and the hints in text boxes could hardly be seen; red buttons had near-black text on dark red.
- The cards on the main menu (Daily challenge, Last run, Tip) keep a panel behind their text.
- "Keep going?" on tablets and small windows: "No thanks — see results" stays on one line beside Restart.
- With large text on the smallest phones Back goes under a long title, instead of the title getting smaller than the text below it. The title of Customisation is whole there ("Customisa…").
- Online account: your rank stands beside each verified best. After a long name it dropped alone onto a second line ("· #2").
- Automatic quality showed one black frame when it changed the resolution.
- The sound: what you choose while an ad runs stays (Mute key, Settings, an imported save).
- If the browser takes the graphics away while an ad plays, the revived run waits on the pause screen.
- The offline copy of the game is fetched from the server after an update, not from the browser's own older copy.

### For developers
- `server/supabase/functions/_shared/older.ts` lists the earlier releases whose runs are still accepted; `withOlder` in `server/verify-core.js`. A run of an earlier release may be revived at most 1,500 m back (`MAX_BACK`): their safe spots could lie any distance back, and what is on the way counts again. The longest way back of an honest run in about 13,400 simulated crashes was 1,186 m.
- The golden recordings changed in two cases, the two Zen runs with catches (`REPLAY-zen-3`, `-4`).

## [2.1.9] — 2026-12-25 — Room on large phones and with large text

Two independent reviewers looked at 2.1.8 on phones, tablets and computers. The screen from the owner's picture was clear; these are the places where text or numbers were still squeezed. Looks only: no game logic, no scoring, no server change (`SIM_REV` stays `d0c39f4f92d3ebb0`).

### Fixed: text squeezed beside a button (also in 2.1.7 and earlier)
- **Guests on large phones** (421 to 560 px wide, for example 430 and 440): "Playing as a guest" shared its line with "Sign in / Create account" and was squeezed to a narrow column, 7 lines on the results at the normal text size; at 150 % text it was one word per line and ran under the button. The button goes under the text now wherever both do not fit.
- **Results:** a seven-digit number under Online ranking was broken over two lines ("+5,995,34 / 9" on a 402 px phone). It stays on one line and is brought down to its tile.
- **Boards with large text on phones:** in the results the score column was cut at the right edge ("9,876,54") on every phone up to 390 px wide at 150 % text, by 48 px at 320 px and by 27 px at 365 px, and on the smallest ones from 125 %; "(not verified)" was broken inside the words. Scores are whole now: the space between the columns gives way first, and on small phones the letters a little.

### Changed: Online leaderboards and the other phone screens
- The row of boards fades out at the side where more boards wait. At some widths the next one began exactly behind the edge, and nothing showed that there was more. It is centred on the chosen board again after the phone is turned.
- The heading, its "Online · verified" tag and Refresh share one line where there is room. In 2.1.8 Refresh always had a line of its own on phones, and long headings broke in narrow windows.
- The introduction is shorter. On a phone held sideways it is left out, so that the heading of the board is on the first screen.
- Buttons that share a row fill it on phones (Settings › Data, Account, results): no ragged edge.
- The field for the display name shows a name of 20 letters whole (2.1.8 had made it narrower).
- **Game modes:** the text of a card is close to its title again; 2.1.8 had moved it down on every card, and on a 1280×720 screen the second row of Play buttons was cut by 3 to 5 px.
- The ring around a button chosen with the keyboard is whole in the row of boards, at the right edge, and at the end of a screen that scrolls.

### Tests
- `tests/layout.js`: no text under a button and no note squeezed to single words, on every screen; boards whole at the side; a row of boards that goes on shows it; a name of 20 letters whole in its field; the numbers of the results in their tiles. New sizes for the online screens: 430×932, 360×640, 320×568 and 932×430, with Records and results as a guest and signed in at 100, 125 and 150 % text. A new view measures the boards at every width from 320 to 440 px, in steps of 5 and at four text sizes: the first version of this fix held at the sizes tested one by one and failed between them. Thirteen of the fourteen online views fail on 2.1.8 (not the computer one with the boards answering).
- Phones are emulated; how it looks on a real phone is for the owner to see.

## [2.1.8] — 2026-12-25 — Room on the phone screens

Owner, with a picture of Online leaderboards from the real iPhone: "This is too cramped." Rows of tabs, rows of buttons, tables and boxes had no margin of their own. On a phone, where all of it stands in one column, they stood directly on each other. Looks only: no game logic, no scoring, no server change (`SIM_REV` stays `d0c39f4f92d3ebb0`).

### Changed: Online leaderboards
- The account box, Ranked / Unranked, the row of boards, the heading, the table and the buttons are 14 to 20 px apart. In 2.1.7 the two rows of tabs touched (0 px), the heading stood 3 px under them, the line "Your verified best here" 1 px under its tag, and table, Refresh and Play touched.
- **Refresh** stands beside the "Online · verified" tag under the heading, not on a row of its own between the table and Play.
- Signed in, the short **Account** button stands beside the name where there is room, not on a line of its own. "Sign in / Create account" keeps its full line on narrow phones.
- **Play** and **My records on this device** fill the width on phones.

### Changed: the other screens, by the same rule
- **Records:** the text stood in a column five lines high beside "Online leaderboards →"; on phones it has the full width now and the button its own line. The rows of tabs and the table are apart.
- **Settings:** the tabs wrap with 8 px between their rows (4 px before) and keep their distance from what follows.
- **Account:** "Save name" fits beside the name at the normal text size; Sign out and Delete stand clear of it.
- **Game modes:** the text of the Daily and Weekly cards stood 1 px under their tags. **Results:** 8 px between the rows of small buttons (6 before). **Customisation:** "Clear" stood on the favourite colours, and the last buttons on the slider under them. **How to play** on a computer: the line under the table of keys.
- **Main menu on phones held sideways:** the Ranked / Unranked switch touched the Daily card at 150 % text (4 px under a notch at 100 %); it keeps 8 px at every text size.
- On phones held sideways the distances are a little smaller (10 to 14 px), as there is little height.
- The ring around a button chosen with the keyboard was cut off at the left edge of these screens (the row of boards that scrolls sideways still cut it: fixed in 2.1.9).

### Tests
- `tests/layout.js` 994 checks in each of two fonts. New on every screen: what stands under each other keeps its distance (8 px between two controls or boxes, 4 px between a text and a control; 3.5 px inside one group such as the menu's list). New: the online screens with the boards answering, as a guest and signed in, at the size of the owner's in-app browser (402×671), a small phone, a phone held sideways and a desktop, at 100 % and 150 % text. All eight online views fail on 2.1.7.
- Phones are emulated; how it looks on a real iPhone is for the owner to see.

## [2.1.7] — 2026-12-24 — A revive at a jump can be survived

Found by a fairness audit of 2.1.6 and confirmed in the released build through the game's own "Keep going?" screen: when a run crashed at a Large or Precision jump, the last safe spot could lie on the jump's launch ramp. The revive set the sphere down in the air above that spot, it passed the lip of the ramp without the launch, and it crashed again within a second whatever was pressed. The shards (or the ad) bought nothing. In Zen the same placement could catch the same fall again and again.

### Fixed: game logic (new `SIM_REV` `d0c39f4f92d3ebb0`; `submit-run` and `submit-daily` are redeployed with the release)
- **The last safe spot is never on a ramp's up-slope.** A revive, and a Zen catch, go back to the last flat or downhill spot before the ramp, so the jump is taken again with its launch.
- **A revive is never slower than the course ahead is built for.** Each revive took 15 % off the speed at the safe spot; after several in a row the speed was below what Large and Precision jumps are sized for. The speed after a catch is now at least 85 % of the lowest speed the course is built for at that distance.
- **A catch lands on the track, also inside a zigzag.** The sphere was set down in the middle of the track where it had been safe and fell onto it for 0.18 s. A zigzag moves sideways by up to its own width in that time, so a player who did not steer within about 0.2 s fell again. It is set down where the middle of the track will be when it lands. Measured on the safe spots of 5 runs of 70 s per mode, all kinds of track, with no steering after the catch for 0.25 s and the autopilot from then on: fell again on 4 of 806 (Classic), 6 of 795 (Hardcore) and 14 of 818 (Precision) with the old placement, on none with the new one; for 0.35 s 12 / 26 / 28 against 0 / 7 / 0. (Zen: none with either.)
- After a revive the key steering starts at rest: what was left of a key held into the crash still steered for the first 0.035 s after the countdown.
- Measured on every spot the game's own rule can pick (4 seeds of 90 s per mode), with the game's own revive and an autopilot for the next 6 s, at the speed of a first / second / third revive in a row. Crashed again within 6 s, 2.1.6 → this work:

  | Mode | 2.1.6 | 2.1.7 |
  |---|---|---|
  | Classic | 12 / 27 / 29 of 3,822 | 0 / 0 / 0 of 3,548 |
  | Hardcore | 53 / 71 / 208 of 4,740 | 0 / 0 / 0 of 4,345 |
  | Precision | 23 / 33 / 55 of 3,718 | 0 / 0 / 0 of 3,481 |
  | Rooftop | 44 / 70 / 196 of 3,960 | 0 / 0 / 0 of 3,628 |
  | No-jump | 23 / 39 / 43 of 3,931 | 0 / 0 / 0 of 3,625 |
  | Time Trial | 27 / 41 / 85 of 4,007 | 0 / 0 / 0 of 3,722 |
  | Daily | 28 / 41 / 58 of 4,135 | 0 / 0 / 0 of 3,807 |
  | Weekly | 22 / 38 / 61 of 4,233 | 0 / 0 / 0 of 3,837 |
  | Zen (caught again) | 1 / 2 / 3 of 2,202 | 0 / 0 / 0 of 2,047 |

- A safe spot no longer hangs on rounding. On a crest both ends of a tile are equally high on paper, and the last bit of the browser's sine decided whether the tile counted as rising (12 of 1,992 ramp tiles looked at; the difference is under 10⁻¹⁵ m). Another browser engine could have set the sphere down elsewhere than the server's re-play. A tile now rises only if it rises by more than a thousandth of a millimetre.
- The course itself is unchanged (`COURSE_GEN` stays): Daily and Weekly courses and saved ghosts are the same. Of the golden recordings only the two Zen stress cases changed (their catches differ) and were regenerated.
- A revive at a jump goes back to before the ramp: on five checked seeds 9–35.5 m before the crash, where 2.1.6 went back 1.4–4.7 m (and crashed).
- Saves edited by hand (`save.js` is part of the game logic, so these waited for a release that changes it): settings that are no object and a version that is no number made the save unreadable; a negative Daily best or attempt count was shown. Both are cleaned now.

### Fixed: large numbers
- **Main menu:** a large personal best, level or Daily best broke over two lines. At the normal text size 12,345 broke on a 320 px wide phone and 123,456 on 360 to 390 px ones; 2.1.6 has this too. The number now stays on one line and is brought down to its tile where it has to be. Found because the layout run on the CI machine draws in a wider font.
- **Statistics** and **Your verified bests:** a number wider than its tile (12,345,678 at 150 % text) ran into the next one and made the page scroll sideways on phones.

### Fixed: words broken inside
- **Achievements on phones:** the date and the XP stood beside the name and left it 25 to 120 px. They have a line of their own under the text now, and names and descriptions get the full width. At 150 % text on a 320 px phone a long name made the list scroll sideways (2.1.6). Checked on 144 cases (12 screens, 6 text sizes, two fonts, every achievement unlocked): no broken word, no sideways scrolling. At 320 px the list is a quarter shorter than in 2.1.6; at 390 px it is 5 % longer.
- **Headings** on narrow phones or with large text ("Achievement / s", "Statistic / s", "Record / s on this device") and the menu's "Persona / l best" at 150 % text: the text is brought down as far as its longest word needs, and wraps only between words.

### Fixed: high contrast (the first three also in 2.1.6)
- **On the ten light themes, notifications inside a panel were white on light grey** (1.2:1). On phones every notification on the menu, pause and results screens is inside the panel.
- On those themes the revive score and the logo word faded into a near-black on the black panel.
- With a dark accent (Whiteout, Snowfield, Mono Red, Arctic Ice, or a dark colour of the player's own) the final score, the headings and Play were dark on the black panel (1.3:1 on Whiteout). Such an accent is drawn white there; a bright accent stays. The knob of a switched-on switch is dark then, so that it shows.
- Buttons have a light edge; red, featured and hovered buttons keep their own.

### Fixed: "Keep going?" on short screens
- On a phone held sideways the buttons were 38 px high (44 is the least for a finger), and at 125 % text and more "No thanks" and Restart were below the first screen. They are 44 px high now and all on the first screen at every text size; the text grows there only as far as the height allows.
- With a browser's bars showing on a small phone held sideways (640×280) the text keeps its normal size and everything is still on the first screen.
- On small phones held upright they are all on the first screen at the normal text size, in a wider font too. At 150 % the screen still scrolls there (KNOWN_ISSUES).

### Fixed: from the independent review of 2.1.5 and 2.1.6 (two reviewers, no P0–P2)
- **The game did not start** when the save could not be written while it was being loaded (a full storage together with a wallet restored from its copy, or with an unreadable save). The notice that says so now comes with the menu: it came behind the loading screen, and on a slow device it was over before the menu showed. That an unreadable save was reset is told as well, and "a backup copy was kept" only when there is one.
- **Results on phones at a large text size:** the best goes under the score wherever the score would otherwise become the smaller number, and "New personal best!" has a row of its own. Checked on 378 cases (14 screen sizes, 3 text sizes, 9 scores) in the game's font and in a wider one: 0 failing (the 2.1.6 build: 193 failing by the same measure).
- Results tiles on wide phones held sideways: as many columns as fit; a value wider than its tile is brought down to it; the gain since a revive is no longer broken inside the number.
- On phone results "Personal " and "Final score" are clipped from sight instead of removed, so screen readers read "Personal best" and "Final score".
- The final score is fitted again when a notification takes room from it.
- A score equal to the best reads "Level with your best".
- Play screen: the wallet goes under the score instead of cutting the distance and time line short.
- "Keep going?": the wallet line says where the shards come from and how many are missing; on a phone held sideways both buttons are centred.
- Browsers without container units keep the earlier score size. A wallet stored as a list is read as absent.

### Fixed: page closed or hidden at the wrong moment
- The page closed while a rewarded ad plays: the run is ended and recorded, as on the offer. (No ad provider is connected.)
- From the review of this work: that close saved the game **muted** (the ad's temporary mute was written with the run). The held mute is now stored and exported as "not muted" by every write (`Save.heldMute`, set in `Ads.rewarded` beside the mute itself: two lines of `src/ads.js`, nothing else there changed).
- Progress reset while an ad that was cut off had not answered yet: the reset copied the ad's temporary mute, and the game stayed muted. (Needs an ad provider; none is connected.)
- One rewarded ad at a time: an earlier ad's late answer could unlock the offer under a second ad. While an earlier ad has not answered, the next offer has no ad button.
- A page closed in the second of the crash animation lost the run, its record and its shards (known since the review of 2.1.4). It is recorded now; so is a page hidden for 30 s in the animation, or hidden when an ad failed.

### Reviewed
- Three independent reviewers tried to break this work, each checked by a second one: no P0 or P1, one P2 (the high-contrast notifications, also in 2.1.6), fixed. A fourth reviewed the last changes: the first fix for the long achievement name broke most names inside a word on phones (P2), and on windows under 320 px high the revive offer's text had become smaller than in 2.1.6 (P3). Neither was published; both are fixed. It found no way to lose a save, shards or a record, and no false trigger of the 30 s timer. What stays open is in KNOWN_ISSUES ("From the reviews of 2.1.7").

### Tests
- `tests/unit.js` 94 (nine new); `tests/verify.js` 66 (a revive at a jump re-played by the server verifier); `tests/browser.js` 156 (15 new); `tests/layout.js` 990 checks (new: a long-time player's numbers and achievements, the revive offer on every screen shape, and on every screen that no word is broken inside), run a second time in a wider font (`FONT='"DejaVu Sans"'`, also CI job `layout-wide`); CI also runs `tests/publisher.js` and `tests/rewards.js`, in a job of their own. The layout suite refuses to measure a screen that is not visible yet: one new check had passed that way.
- The new tests were run against builds without the fix they guard, and fail there.
- Merged: `origin/main` up to `13e214a` (the "Offline version" rename, the guide's feedback link, the pinned Daily test). Those files are unchanged.

## [2.1.6] — 2026-12-22 — Personal best on one line

Owner, from a real phone: on the results the personal best was cut ("11,05 / 4") and its label ran out of the box.

### Fixed
- **Results on phones**: the personal best box keeps its own width and its number stays on one line; the big score shrinks to the room left beside it (by its number of characters) and never wraps. On phones the box's label reads "Best" (screen readers still get "Personal best"), so the box is only as wide as its number.

### Merged
- The other contributor's two commits on `main` (the local-only family edition, the player guides and the opt-in AdSense site verification; hidden account links kept out of form text) are merged unchanged. Their tests (`tests/publisher.js`, `tests/rewards.js`) pass on the merged tree. The owner likes those pages: they are not altered here.

### Unchanged
- Physics, scoring, recordings and the server: SIM_REV is `df9f91a9f18ef9eb`.

## [2.1.5] — 2026-12-22 — Shards count as you collect them

Owner, from a real phone: shards collected in a run were not credited until the results, so they could not pay for a revive in that run.

### Changed
- **A run's own shards can pay for its revive.** The "Keep going?" screen, the play-screen wallet and the check for the revive button all count the saved wallet plus the shards collected in the run so far. The screen says how many come from the run ("◆ 50 from this run").
- A revive is paid from the saved wallet first and from the run's shards for the rest. The run's shards are saved when the run ends (crash, fall, time up, No thanks, or Restart from the crash), less what a revive took from them.
- **A run that is left unfinished gives its shards up** (quit from pause), as before: nothing from it is saved. A revive it already bought from the saved wallet is not refunded (KNOWN_ISSUES, unchanged).
- Practice, Zen and developer-tool runs still add nothing to the wallet.

### Fixed (independent review of 2.1.4: game core no P0–P2; UI and layout one P2, a regression)
- **P2: the play-screen wallet ran into the score** on small phones at a HUD scale above 100 %. The wallet no longer grows with the HUD scale, is shortened from 100,000 (100K, 1.2M), and where the score still cannot fit beside it the wallet goes under the score block, at the left edge. Measured clear at 320, 360 and 390 px wide, HUD scale 100 / 130 / 160 %, wallets to a billion, scores to 9,999,999.
- A wallet restored after a corrupt save was lost again on a second load with nothing saved in between; it is now written back at once.
- "Keep going?" on a phone held sideways: tightened so every button is on the first screen at 100 % text (568×320, 667×375, 844×390). The score shrinks to fit long numbers; the tag drops under a title too wide for the row; the locked button, its price and the bar track use the theme's text colour (they vanished on light themes); a high-contrast override; the score is read out with "points".
- Results: "Since the revive" stays inside its tile on phones held sideways.
- Found outside the 2.1.4 changes (also in 2.1.3): text on the accent colour (Play, the chosen switch side, tags) was dark on dark on Whiteout, and the high-contrast setting on a light theme left panel text dark on black. Both readable now.

### Unchanged
- Costs (ranked 100; unranked 50 / 100 / 200), revive limits, physics, scoring, recordings and the server: SIM_REV is `df9f91a9f18ef9eb` and no function was redeployed.

### Tests
- Browser suite 140 (one new test: run shards buying a revive, the split between wallet and run, banking at the end, the unfinished run, Practice).

## [2.1.4] — 2026-12-22 — Revive screen look, wallet on the play screen

From the owner's play-through ("Make it look good") and "Show shard wallet in top left of the play screen".

### Added
- **Shard wallet on the play screen**, top left, above the timer and mode line. It shows the saved wallet plus the shards of the run in progress where the run counts (the wallet alone in Practice and Zen), so it reads what the results will show.
- **Results: "Since the revive"**, the points gained (or lost) after the first revive of the run. Display only: nothing recorded or sent.

### Changed
- **"Keep going?" screen**: the score is large with mode and distance beside it; a Ranked / Unranked tag; the revives left as dots; with too few shards the button is a dashed, clearly locked outline with the price in gold and a bar showing how far the wallet is toward it. The buy button and wallet line take the full width on wide screens. Same buttons, ids, order, keys and rules.
- **Phone menu**: the wallet and the Ranked / Unranked switch are a strip at the very top of the menu panel (wallet left, switch right) instead of under the logo. Unchanged on a phone held sideways and on wide screens.
- The wallet figure has a gold-edged pill wherever it shows.

### Unchanged
- Physics, track, scoring, recordings and the server: SIM_REV is `df9f91a9f18ef9eb` and no function was redeployed.

### Tests
- Browser suite 139 (one new test: wallet on the play screen and its position, the offer's score, dots, bar and locked button, "Since the revive").

## [2.1.3] — 2026-12-22 — Second revive review fixes

Fixes from the independent regression review of 2.1.2 (game core: no P0–P2; UI, online and server: no P0–P1, one borderline P2). `SIM_REV` and the server are unchanged.
- **Run kept when the page goes away (P2).** A run waiting on the "Keep going?" offer is now recorded when the page is closed or reloaded, or hidden for 30 s. Before, closing the tab on the offer lost the run.
- **Offer and keys (P3).** The offer itself has the focus, not a button: Space and Enter, pressed or held over from the crash, neither buy nor decline. Tab chooses a button, Esc is No thanks, R restarts (shown on the screen).
- **Space while crashing (P3).** It waits for the offer only when a revive can be paid for; with too few shards it restarts at once, as before 2.1.
- **Back on the offer (P3).** The results it leads to stay guarded, so the next back goes to the menu, not out of the game.
- **Switch notices (P3).** The Ranked / Unranked switch replaces its own earlier notice instead of stacking them in the menu panel.
- **Daily card (P3).** With the switch on Unranked the card says that runs do not count for today or the streak.
- **Replay seed (P3).** On the records screen it plays ranked or unranked as the tab shown, and says when that changes the switch.
- **Offer layout (P3).** The buttons come before the explanation, so the first button is on the first screen of small phones at 150 % text.
- **Offer text.** It no longer says re-ridden ground is "scored once" (landing and roof bonuses are earned again; see KNOWN_ISSUES).
- **Wallet copy (P4).** A corrupt save keeps the wallet from its own copy.
- **Accessibility (P4).** The offer is a modal dialog described by its wallet line; the shards button points to that line too.
- **Tools.** `tools/live-check.js` has a request time limit and says when a throwaway account may be left behind.

## [2.1.2] — 2026-12-22 — The revive offer always shows

- **Owner's request.** The "Keep going?" offer now appears after every crash while the run has a revive left (one on ranked runs, three on unranked ones; the limits are unchanged). Before, it was skipped when the wallet could not pay, so a player with few shards never saw it.
- With too few shards the shards button is off and the screen says how many are missing. "No thanks" keeps the focus and goes on to the results.
- The offer's title is now "Crashed! Keep going?" / "Fell! Keep going?".
- Unchanged: no offer in Zen, Practice or Custom, or with under 3 s of a Time Trial left. `SIM_REV` and the server are unchanged.

## [2.1.1] — 2026-12-21 — Revive review fixes

Fixes from the independent regression review of 2.1.0 (game core; UI, online and server). No P0 or P1 was found. The game logic the leaderboard re-plays (`SIM_REV`) is unchanged, so the server is unchanged.
- **Revive offer focus (P2).** The offer now focuses "No thanks", so Space, Enter or a gamepad A press carried over from the crash cannot buy a revive. Before, "Revive with shards" (or "Watch an ad") had the focus.
- **Space during the crash (P2).** Space or Enter pressed during the crash animation no longer restarts the run and throws away a revive it is about to offer. R still restarts.
- **Revive text (P3).** The offer says plainly that the run goes on from the last safe spot, so the ground covered since then is ridden again. It no longer says the score is kept.
- **Time Trial (P3).** No revive is offered with under 3 s left.
- **Wallet copy (P3).** The wallet is also kept under its own storage key. A 2.0 page left open across the update can no longer lose it, and the starting shards are no longer granted a second time.
- **Back on the revive offer (P4).** Back now works as No thanks.
- **Ranked/Unranked switch layout (P3).**
  - On wide but short screens (501–600 px tall) it no longer covers the Daily Challenge card.
  - On 561–760 px wide screens its notification is shown in the menu panel instead of over the switch.
- **Switch accessibility (P4).** The switch has a fixed accessible name, "Ranked play"; its state is given by `aria-checked` alone.
- **Online Play button (P4).** Play on an Unranked or Ranked tab now says when it changes the main menu switch.
- **Revive panel (P4).** The wallet line sits above the buttons.
- **Ads (only once an ad network is connected).** Banner slots keep clear of the iPhone notch and home indicator. A rewarded ad that never answers times out after 3 minutes instead of locking the offer.
- **Offline queue (P4).** One more queue lookup matches the board too: two runs queued in the same millisecond.
- **Tests.**
  - Browser tests for each fix above, and for the switch layout at the reported screen sizes.
  - `tools/live-check.js` now covers revived ranked and unranked runs (56 checks).

## [2.1.0] — 2026-12-21 — Revives, shard wallet and unranked play

Asked for by the owner: a Ranked / Unranked switch on the main menu with separate leaderboards, revives (up to three unranked, one ranked) paid with ads or shards, and room for ads at the top and bottom of the mobile screen.

### Added
- **Revives.** After a crash or fall in a mode with an online board (Classic, Hardcore, Time Trial, Rooftop, No-Jump, Precision, Daily, Weekly), the game offers a revive: the run goes on from just before it, score kept, after a 3-2-1 countdown and a moment of protection. **Ranked runs: one revive (◆ 100). Unranked runs: up to three (◆ 50, 100, 200).** No thanks, Esc or back go to the results; R restarts (the crashed run still counts). The offer only appears when it can be paid for.
- **Shard wallet.** Every shard collected in a counted run goes into a wallet shown at the top right of the main menu and on the results. A save from before 2.1 starts with the shards it had collected, up to 300.
- **Ranked / Unranked switch** at the top right of the main menu (in the menu panel's top row on phones). Unranked runs keep their own records, top 10 and ghost on this device and go on **separate online boards**; the Online leaderboards and Records screens have Ranked / Unranked tabs.
- **Server:** a revive is one mark (`!`) in the run's recording. The leaderboard re-plays it and allows one on a ranked board and three on an unranked one, only where the run had crashed. Unranked boards are named `u-` + the ranked board (`u-<day>` for the Daily Challenge). Migration `unranked_boards`.
- **Ads, ready but off.** `src/ads.js` is the game's side of an ad network with no network in it: nothing is loaded or shown, and the revive offer has no ad button, until a portal build passes in a provider (`Ads.use`). Then: a "Watch an ad to revive" button (sound off during the ad, revive only if it was watched to the end), and banners at the top and bottom of phone screens on the menus, pause and results only, never during a run; the screens move in by the banner's height. The offline download never shows ads.
- How to play explains revives and unranked play.

### Changed
- A sent run is taken off the queue by its board as well as its day and time (two runs queued in the same millisecond, found by the new tests).
- `SIM_REV` changed (new game logic): pages on 2.0.0 are asked to reload before their runs are sent.

### Known
- The shard wallet is stored on the device like the rest of the save, so it can be edited. It never changes what the server allows: one revive ranked, three unranked.
- Ranked boards now include runs with one revive; runs before 2.1 had none.
- There is no ad provider in this build. An ad network (CrazyGames or Poki, as discussed) needs the owner's account and a portal build.

## [2.0.0] — 2026-12-21 — Consolidation release

Every required feature, the verified cross-device leaderboard included, is implemented and tested, and two consecutive independent regression passes were clean (CW on 1.17.8, CX on 1.17.9; no P0–P2). The changes made after them (1.17.10) had their own review, also clean. See FINAL_REPORT.md. Game logic is unchanged (`SIM_REV` `34c1e894e6b8ee0b`): ranked scores and the live server carry over as they are.

### Fixed (from the 1.17.10 change review: no P0–P2, one P3, four P4s)
- **Applying a theme kept the list in place but focus still jumped to "Import code / JSON"** a moment later (P3): the applied card keeps the focus, so pressing Enter or A again no longer opens an empty import.
- The results board box is a keyboard stop only where it scrolls (P4).
- Deleting the account when only the session refresh failed no longer says "Signed out" (P4).
- Online boards on wide screens use the full panel width again (P4).

### Known (recorded in KNOWN_ISSUES)
- Automatic quality judges its probe without the slowest 8 % of frames, so load concentrated in fewer frames than that is not helped (model only; no game feature is known to cause it). After load ends, the climb back to full resolution can take up to about two minutes.

## [1.17.10] — 2026-12-21 — Steadier Automatic quality, one-line board rows

Fixes from regression pass CX on 1.17.9. Reviewer B (UI, online, server; every file in scope read in full): **clean**, three P3s and four P4s. Reviewer A (game core): reported clean with two P3s and three P4s; because that review was much shorter than earlier full reads, a second game-core review of the same commit was run: also clean, six P4s (a launch from a ramp foot with one-substep jump timing, hand-edited save edge cases), noted in KNOWN_ISSUES. **Pass CX is clean: two clean passes in a row (CW, CX).** Game logic is unchanged (`SIM_REV` `34c1e894e6b8ee0b`).

### Fixed
- **Online leaderboards on tablets and desktop: every row was two lines tall** (P3, a regression in 1.17.9): with the name taking the spare room, "12,345 m" broke before the "m". Cells beside the name stay on one line, and a board is at most 860 px wide so a name stays near its score.
- **"Your verified online bests" said "No verified runs…" after signing out and in again without reloading**, and a failed read was not retried (P3): signing in, out or deleting the account now forgets that the bests were read.
- **Applying a theme threw the list back to the top and moved keyboard focus away** (P3, since 0.9.0): the list keeps its place and the applied card the focus.
- **Automatic quality: stutters in two windows running could still pass for load** on a screen held at 30–45 fps (P3; reproduced only with injected long frames). Probes are judged on the mean without the slowest 8 % of frames.
- **Automatic quality: with load just past a refresh boundary the resolution climbed back across it every few seconds for good** (P3, as in every earlier version): the resolution that was too much is remembered and the climb stops short of it for a while, longer each time. In the reviewer's model the share of slow frames falls from 26–29 % to 4 %, and resolution changes from about 238 to about 30 in ten minutes.
- Automatic quality: load in bursts is probed when two of three windows are slow (P4); three refreshes a frame at 144 Hz count as slow (P4); a reset clears the partial window (P4).
- Results tiles: a very long number wraps instead of widening the panel (P4). With 6- and 7-digit scores the results panel no longer overflows at 375–430 px; left: at 320 px and 150 % text a 7-digit score makes the board scroll sideways by 17–18 px.
- Deleting the account after the server ended the session says "Signed out: sign in again" (P4).
- The results board box can be reached and scrolled by keyboard in every browser (P4).
- A frame drawn after the graphics context is lost but before the browser reports it is skipped (P4; it logged one caught error).

### Tests
- `tests/pacing.js`: stutters in two windows running; load just past a refresh boundary (slow frames under 12 %).
- `tests/browser.js`: five-column board cells on one line at three widths; applying a theme far down the list keeps place and focus. Both fail on 1.17.9.
- `tests/onlinerace.js`: signing out forgets that the bests were read (25 checks).

## [1.17.9] — 2026-12-21 — A stutter is not load

Regression pass CW on 1.17.8, reviewer A (game core; every file in scope read in full): **clean**, two P3s and five P4s, all in Automatic quality. Game logic is unchanged (`SIM_REV` `34c1e894e6b8ee0b`).

### Changed
- **Theme list order (owner's request):** Rainbow Rush is the third theme shown and Midnight Purple the fourth. Only the shown order changed; saved themes, the default theme and ranked verification are untouched.

### Fixed
- **Automatic quality: one stutter on a screen held at 30 or 45 fps could send the game to the lowest quality for the rest of the session** (P3, borderline P2; reproduced in the reviewer's model and with about ten 100 ms frames in the real loop, not from ordinary play). The slow window became the probe's baseline, so normal frames afterwards looked like an improvement. The probe is now judged against the better of two slow windows in a row, and a hold ends early only after two slower windows in a row. The reviewer's model cases 2, 3 and 5 now stay at full quality; the loaded cases (9, 10, 11, 15) behave as before, starting 2.5 s later.
- A stutter on a fast device no longer costs about 25 s at reduced resolution (P4): the same two-window rule.
- After a long spell at a capped rate, a return to full speed resets the probe back-off (P4).
- Script time measured while paused or on a fixed preset is not carried into the next window (P4).

Reviewer B (UI, online, server; every file in scope read in full): **clean**, three P3s and six P4s. Pass CW is the first clean pass; one more in a row is needed before 2.0.0.

- **Phone results board: the player's own row lost its name, and at 150 % text its tag printed over the score** (P3, a regression in 1.17.8). The name now keeps room beside its tag; where that would leave it under eight characters, the tag takes a second line.
- **Results and Online boards wider than their box above 600 px** at large text or with long names: the Score column was cut and needed a sideways scroll (P3, present since before 1.17.6). The name cell now takes what the other columns leave at every width, so a board never scrolls sideways; Distance and Time hide below 700 px.
- **A guest's waiting run that another tab signed in and sent stayed "waiting to send"** in the first tab for good (P3).
- Signing in after the server ended another account's session no longer shows that account's waiting run as this one's (P4).
- A session the server ended is reported as "Signed out: sign in again", not as another account signing in (P4).
- "Your verified online bests" retries a failed read a few times and then says it could not load, instead of "Loading…" for good (P4).
- Board tables: column headers carry their scope and the "⋮" row is hidden from screen readers (P4).
- Docs: stale board notes in KNOWN_ISSUES and a contradiction in the server README (P4).

### Kept as it is
- On a display-bound device the first probe (about 5 s at the lowest resolution) runs a few seconds after loading, on the menu (P3). The menu is the least harmful place for it; delaying it would put it in the first run.
- Load that the lowest resolution cannot move across a refresh boundary stays at full quality (P4, model only; measured script time is under 1 ms a frame).
- After unmuting, the menu pad returns at the next bar (P4).

### Tests
- `tests/pacing.js`: two stutter cases (after 100 s, and in the first window).
- `tests/browser.js`: board rows at five widths and three text sizes (score inside the box, own name not squeezed, tag not cut); it fails on 1.17.8.
- `tests/onlinerace.js`: the waiting run sent by another tab (24 checks).
- The reviewer's layout probe (19 viewports, three text sizes, long and short names, 5- and 6-digit scores) on the fixed build: no cut scores, squeezed names or cut tags. Left: the results panel is 2–24 px too wide in 8 of its cases with 6-digit scores at 150 % text on 375–390 px phones (as before).

## [1.17.8] — 2026-12-21 — Frame-rate-independent trail and colours

The remaining small items of pass CU. Game logic is unchanged (`SIM_REV` `34c1e894e6b8ee0b`). The owner's cross-device check is done (two devices, the same verified scores).

Regression pass CV, reviewer A (game core; every file in scope read in full) found two P2s in the Automatic-quality change made for 1.17.7, before it was published; the pass is not clean and the count starts again.

- **Automatic quality, redesigned (P2 ×2, pass CV a-F1, a-F2, and a-F3):** the 1.17.7 change judged each small step by itself. A device under real load with frames locked to the display's refresh showed no gain from one step, so it was never helped (mean frame 25.3 ms against 18.9 ms on 1.17.6 in the reviewer's run), and undoing a feature step rebuilt the graphics context again and again (8 one-second freezes in 150 s). Now, when frames are slow, the game makes one probe: straight to the lowest resolution for a few seconds. If frames get at least 8 % faster, or scripts alone fill half the frame, the load is the game's and quality steps down as it did in 1.17.6. If not, the cadence is the display's: the resolution is put back and quality holds, probing again after 30 s, then less and less often (at most every 12 minutes). A probe changes the resolution only, so it never rebuilds the graphics context.
  - Measured with the reviewer's script (software rendering, 2560×1440, real frame loop): mean frame 18.6 ms and one context rebuild, the same as 1.17.6.
  - `tests/pacing.js`: steady 30, 40 and 45 fps keep full quality for at least 80 % of two minutes with no context rebuild; a vsync-locked load reaches 60 fps; a heavy load drops features with at most one rebuild. Synthetic timestamps; no real device measured.

Regression pass CV, reviewer B (UI, online, server; every file in scope read in full): **no P0–P2**; four P3s (two introduced by 1.17.7, which was not published on its own) and seven P4s, fixed here.

### Fixed
- **A guest's waiting run lost its status line on sign-in (P3, from 1.17.7):** after creating an account from the results screen, the line "sending this run…" or "waiting to send this run" went blank, although the run was still queued and sent. A guest's waiting runs stay shown through the sign-in.
- **Short desktop windows (P3, from 1.17.7):** the one-row tab strip and the hidden Distance and Time columns applied to any window 500 px high or less, so an 800×500 embed hid tabs a mouse could not reach. The strip now applies to narrow screens and to short touch screens only; columns are hidden by width only.
- **"null" on the account screen (P3, since 1.17.1):** a signed-in player saw the word "null" beside their name on Online account.
- **Large text on phones (P3):** at 125–150 % text size the results board cut off the scores. The name now shortens instead, so the score always fits (checked at 320–430 px wide at 150 %).
- **Smaller items (P4):** choosing a quality preset keeps keyboard focus on the preset; no "⋮" between rank 10 and rank 11; the live check tests a default-name look-alike; docs brought up to date.
- **Trail length (pass CU a-P4-3):** the trail covers the same stretch of time at any frame rate. It was about 0.4 s long at 144 Hz and 1.9 s at 30 fps. `tests/pacing.js` checks 30, 60 and 144 Hz.
- **Rainbow themes (pass CU a-P4-4, CV a-F6):** the colours change every 50 ms at 60 fps and above (not faster on fast screens); below that, every third frame as before.
- **Smaller items (pass CU a-P4-7, 8, 9):** a screenshot during a lost graphics context reports a failure instead of saving a blank picture; the offline worker no longer logs an unhandled error when storage is unavailable; one debug check is consistent with the others.
- **Music off (pass CU a-P4-5, CV a-F4):** no music voices are created while music is off or at zero volume, or while everything is muted.

## [1.17.7] — 2026-12-21 — Account switches, stale ranks, Automatic quality (regression pass CU)

Regression pass CU on 1.17.6: reviewer A (game core) found one P2 and ten P4s; reviewer B (UI, online, server) found two P2s, three P3s and nine P4s. No P0 or P1. The pass is not clean, so the count starts again. Game logic is unchanged (`SIM_REV` `34c1e894e6b8ee0b`).

### Fixed
- **Another account's best shown as yours (P2, pass CU b-P2-1):** when another tab on the same device signed out, or signed in as someone else, this tab kept the previous account's verified answer. It showed that player's row as "(you)" and their best as "Your verified best", and a refresh did not cure it. Results, boards and verified bests are now dropped as soon as the sign-in changes in any tab, and the new account's are read at once. A signed-out tab shows no verified best. New two-tab test in `tests/onlinerace.js`.
- **Old rank after others passed you (P2, pass CU b-P2-2):** at an equal best, the rank from a run's answer (possibly an hour old) beat the rank read since. The tile could read "#1 Your global rank" beside "+11,001 to pass". The later read now wins, and the results line uses the same rank.
- **Landscape phones (P3):** the board tabs are one scrolling row on short screens too (568×320: the board started below the fold).
- **320 px results board (P3):** long names no longer cut off the last digit of the score.
- **Keyboard (P3):** choosing a tab keeps focus on the tab row. It went to Back, so a second Enter left Settings.
- **Automatic quality on 30–45 fps screens (P2, pass CU a-P2-1):** with no FPS limit, Automatic judged every frame against 60 fps. A device whose screen or browser holds frames at 30–45 per second (iOS Low Power Mode, energy savers, 40/45/48 Hz display modes) was stepped down to Ultra Low at 60 % resolution within about 30 s, for no gain, and never climbed back. Fixed in 1.17.8 (see there); 1.17.7 was not published on its own.
- **Error screen:** sporadic errors spread over a long session no longer add up to the fatal error screen; it needs 30 failed frames in a row (pass CU a-P4-1).
- **Screen readers:** the tab rows on Online leaderboards, Records, Achievements and the account screen, and the track segment picker, now have names (pass CT b-P4-11).
- **Standalone download offline:** the "Download standalone HTML" button says it needs a connection instead of starting a download that fails (pass CT a-F4).
- **Names and runs (P4):**
  - Look-alikes of the default names ("Player.ABCDEF12") are reserved, so they cannot stand beside a new account's default "Player-ABCDEF12" (migration `default_forms_folded`).
  - A dropped waiting run is now announced; other accounts' runs go first.
  - An earlier refused run no longer marks a later run on the same board as refused.
  - "Your verified best here" and the "(you)" row use the same source.
  - "to pass <long name>" wraps inside its tile.
  - `tools/public-check.js` deletes its throwaway account after a failure, and no longer writes a stray `undefined` folder.

### Known, not fixed (P4)
- Frame-rate-dependent trail length and rainbow colour cadence; music voices scheduled while muted; a doubled frame now and then on a 60.5 Hz screen capped at 60.
- The rank fallback can mark another player's row until the next sync when the best known here is out of date.
- Bloom alone allocates two unused buffers.

## [1.17.6] — 2026-12-20 — Frame limiter on coarse timers (regression pass CT)

Regression pass CT on 1.17.5: reviewer A (game core; every file in scope read in full) found one P2 and one P3, both in frame pacing, and five P4s. Reviewer B (UI, online, server; every file in scope read in full except README.md) found no P0–P2, two P3s and eleven P4s. The pass is not clean, so the count starts again. Game logic is unchanged (`SIM_REV` `34c1e894e6b8ee0b`).

### Fixed
- **Frame limiter dropped frames on coarse timers (P2, since 1.17.4):**
  - The limiter allowed a frame only 0.5 ms early. A browser that reports frame times in whole milliseconds, or with jitter, could miss that margin, and the game then skipped that refresh.
  - The margin is now a fifth of the frame interval, at most 2 ms.
  - `tests/pacing.js` now also runs with whole-millisecond and jittered timestamps (60 Hz at 60 FPS, 120 at 120, 144 at 60, 59.94 at 60) and checks that no frame is dropped. These are synthetic timestamps in Chromium; no real Safari or Firefox device was measured.
- **Automatic quality with a high FPS limit (P3):** with the limit above the screen's refresh rate (for example 120 on a 60 Hz screen), Automatic judged every frame as late and stepped the quality down to the lowest preset. It now judges against at most 60 FPS.
- **Phones 320–560 px wide:** the board tabs on Online leaderboards and Records are one row that scrolls sideways and opens at the chosen tab, instead of filling the first screen. A long screen title wraps beside Back instead of running under it (pass CS b-P4-8).
- **Waiting runs:** runs waiting to be sent keep under about 1.5 million characters of storage in total; the oldest waiting run is dropped first (pass CS b-P4-10).
- **Results screen after a new best (P3, since 1.17.4):** the player's verified bests could be read just before the server recorded a run. A lower run straight afterwards then showed the old best as "Your verified best", with a second row that was not on the board, for up to 30 s. The server's answer to the run is now kept as the best when it is higher, and a read that overlapped a verified run is repeated.
- **Rename undone on this device (P3, since 1.17.4):** a name re-read that was already under way when the player saved a new name could put the old name back on this device until the next refresh. The older answer is now ignored.
- **Names (P4):**
  - A name needs at least one letter or digit ("..." was accepted).
  - Saving a name always asks the server, so a name changed on another device is not reported as saved without a request.
  - Two players saving names that differ only by separators at the same moment can no longer both succeed.
  - A very long name is refused by the length check before the name patterns run.
  - A username refused by the database's own rules is answered "reserved" instead of a server error.
- **Refused runs (P4):** a run the server refused no longer gets a row, a gap to the next player or a "50+" place on the results screen. It says the run was not verified.
- **Smaller items (P4):**
  - The back gesture with a dialog open over the pause menu closes the dialog instead of resuming the run.
  - A non-finite steering value also resets the smoothed steering.
  - The error screen no longer writes the same error to the log on every frame.

### Known, not fixed
- If the verified best known on this device is out of date and another player holds that score at that rank, their row is marked "(you)" until the next refresh (P4).
- Several tab groups have no accessible name (P4).
- With bloom on and no other effect, two off-screen buffers are allocated and not used (P4).
- The "Download standalone HTML" link needs a connection: the offline cache holds the game page, not the separate download (P4).

## [1.17.5] — 2026-12-20 — Game-core fixes from pass CS

1.17.4 was published from the shared `main` together with another contributor's gameplay, audio, HUD and offline changes. This release adds the three game-core fixes from pass CS that were not in it. Game logic is unchanged (`SIM_REV` `34c1e894e6b8ee0b`).

### Fixed
- **Game core (reviewer A: no P0–P2, four P4s; 48 recorded runs and 1,248,272 steps re-played with no mismatch):**
  - A non-finite steering value is treated as straight ahead in every mode, not only recorded ones.
  - The error screen is shown once, so its buttons can be clicked with a mouse.
  - The back gesture on a screen opened from the pause menu returns to the pause menu.
  - Deferred to the next logic release: a hand-edited legacy save with a non-object `settings` (it is recovered, with a raw error text on import).

## [1.17.4] — 2026-12-19 — Account form on phones, own-row marking (regression pass CS)

Regression pass CS on 1.17.3: reviewer B (UI, online, server; every file in scope read in full) found one P2, four P3s and eleven P4s. Reviewer A (game core) found no P0–P2. The pass is not clean, so the count starts again. Game logic is unchanged (`SIM_REV` `34c1e894e6b8ee0b`).

### Frame pacing
- The HUD reuses the stage dimensions on score updates. In a Chromium test, 120 consecutive score updates caused zero synchronous layouts, down from 120.
- The frame limiter carries fractional deadlines across refreshes. With simulated 144 Hz timestamps and a 60 FPS limit, the game delivered 300 frames in five seconds instead of 240. Real-device performance still depends on rendering load.

### Fixed
- **Account form on phones (P2, since 1.17.0):**
  - At 430 px wide and below, the Username, Password and Repeat password labels were squeezed into a sliver beside their inputs, and their text was drawn over the boxes.
  - The form is now one column, label above input.
  - The layout test now checks that each label fits and sits clear of its input. It only checked that the inputs were visible.
- **"(you)" on the wrong row (P3):**
  - A row was marked as the player's by name alone, and the name was read from the server only at sign-in.
  - After a rename on another device, another player who took the old name was shown as "(you)", on the Online leaderboards screen and in one case on the results.
  - The player's row is now the one holding their verified best (under their name, or alone at their verified rank). A tie that cannot be told apart is left unmarked.
  - The name and the verified bests are read again when a board is shown, at most every 30 s.
- **Names too close to another player's (P3):** "Top Player", "Top_Player" and "TopPlayer." can no longer be taken next to "TopPlayer". Existing names are untouched (migration `names_folded_unique`).
- **Sign-in username shown (P3):** the account panel shows the username the account signs in with. It stays the same after a rename, and there is no password reset.
- **Minor (P4):**
  - A run the server refused is no longer said to "place".
  - Staff-like names are matched with and without a trailing number ("Suppor7").
  - Saving an unchanged name succeeds without a request.
  - A refused account request that is not about the password is a logged server error, not "bad password".
  - The results screen is shown even if the online send throws.
  - `tools/live-check.js` deletes its account if it crashes; `tools/public-check.js` runs without a proxy.

### Not changed (listed in KNOWN_ISSUES.md)
- A crash between creating an account and naming it can leave a username taken (P4, plausible).
- The 320 px layout: the Online leaderboards heading touches the Back button, and the eleven board tabs fill the first screen (P4).
- Waiting guest runs are not capped in total size (P4, plausible).

## [1.17.3] — 2026-12-19 — Sign-in for older accounts (regression pass CR)

Regression pass CR on 1.17.2 used two independent reviewers, who read every file in scope in full. Reviewer A (game core) found no P0–P2; live play and replay matched in 48/48 harness runs across all eight ranked modes. Reviewer B found one P2 that 1.17.2 itself introduced, so the pass is not clean and the count starts again. Game logic is unchanged (`SIM_REV` `34c1e894e6b8ee0b`).

### Fixed
- **Sign-in refused for accounts with a now-reserved name (P2, introduced in 1.17.2):**
  - The game applied the new account-creation rules at sign-in too.
  - An account made before 1.17.2 whose username is now reserved was told "That name could be mistaken for the game's staff", and no request was sent.
  - One real player was affected: they could not sign in on a new device or after signing out. Their account and scores were never changed.
  - Sign-in now checks only the form of the username and that a password was typed.
- **Server key refused (P3, latent):** if Supabase refused the function's own key, account creation answered "bad password". It now answers a server error and logs it, so the owner can see it.
- **`config.toml` (P3, latent):** it had e-mail confirmation off, the opposite of the live setting. A config push would have turned it off. It is now on.
- **`tools/live-check.js` (P3):** in `LIVE_EMAIL` mode it crashed before deleting its test account. Fixed.
- **Look-alike staff names (P4):** "Admin.", "A dmin", "Adm1n" and similar are now refused as well, by the game, the server and the database (migration `staff_names_folded`).
- **Own board row (P4):**
  - After a rename on another device, the player's row is found by its verified rank and score.
  - Another player's row under the old name is no longer marked "(you)".
  - A tie at that rank is left unmarked.
- **Minor (P4):**
  - A guest's "better run waiting" line stays shown after signing in.
  - Board names are cut at 20 characters again, not 18.
  - A non-finite steering value records as straight ahead instead of spoiling the recording.
  - The menu demo builds its track before its first steps.

### Verified
- Local on `24d7f8e`: unit 85, online 60, onlineclient 113, onlinerace 21, supabase 42 (Deno), supabase-sql 57. A full local run-all was not repeated for this release.
- CI on `24d7f8e` (branch `wip/v1.17.3`): logic, browser (heavy), browser (rest) and layout all passed.
- Live project: migration `staff_names_folded` applied, `create-account` version 8 deployed, `tools/live-check.js` 44/44, a look-alike username ("Adm1n_") answered 400, throwaway accounts deleted.

### Deferred
- **Daily best in a hand-edited save (P4, reviewer A F3):** `save.js` is part of the verified game logic, so the fix waits for the next logic release.

## [1.17.2] — 2026-12-19 — Fairer account limits, reserved names (regression pass CQ)

Regression pass CQ on 1.17.1 used two independent reviewers, who read every file in scope in full. It found no P0 or P1. Reviewer A (game core) found nothing above P4; a harness re-played 30/30 recorded runs across all eight ranked modes exactly. Reviewer B raised one P2, so the pass is not clean and the count of clean passes starts again. Game logic is unchanged (`SIM_REV` `34c1e894e6b8ee0b`).

### Fixed
- **Limits on new accounts (P2):**
  - **Shared networks:** a school or family behind one address could make only 5 accounts an hour, and each "username taken" answer used one of them. A caller may now make 10 new accounts an hour, and a taken name costs one of 30 hourly attempts instead.
  - **IPv6:** an IPv6 caller is now counted by its /64, so cycling addresses inside one connection's block no longer escapes the limit.
  - **Clear messages:** the game now says when the whole game's hourly limit is reached ("many new accounts were made in the last hour"), instead of blaming the player's network.
  - **Midnight UTC:** the per-caller limit no longer resets at midnight UTC.
  - New database functions `signup_attempt` and `signup_done` do this; `allow_signup` is kept until the new function is live.
- **Names that could pass for staff (P3):**
  - Usernames and display names such as Admin, Moderator, Official, Support, "Prism Descent" or the developer's name are now refused, by the database, the server and the game alike.
  - An account that already shows such a name keeps it.
- **Passwords the auth service refuses (P3):**
  - A password refused by Supabase Auth (a dashboard password rule, or one over bcrypt's 72 bytes) is now answered 400 with a clear message.
  - It used to be answered as an outage that the player would retry forever.
  - The game checks the 72-byte limit before sending.
- **Minor (P4):**
  - Signing in from the results kept the guest run's "waiting to send" line blank; it now stays shown.
  - With the account name not yet loaded, the player's own board row is still found and highlighted, instead of appearing twice.
  - The Online screen's offline branch no longer throws.
  - A failed undo of a half-made account is now logged.
  - A migration comment was corrected.
  - A back gesture from a screen over the results no longer leaves a stray history entry on the menu.

### Checked, no change needed
- **Public Auth sign-up (reported P3, P2 if confirmations were off):** the live project's Auth logs show public sign-ups requesting a confirmation e-mail, so e-mail confirmation is on, and an ordinary address cannot get a session without receiving that e-mail. The owner can confirm it under Authentication → Sign In / Providers → Email.

### Verified
- `bash tests/run-all.sh` on `1e518b8` (development clone, not a fresh clone): unit 85, touchsim 6, fingers 11, replay 56, score 57, verify 31, online 60, onlineclient 112, onlinerace 21, supabase 39 (42 with Deno), supabase-sql 55, browser 127, layout 734, deploy 12, tunnels 192/0, 1000 manual jumps with 0 deaths, stress 0: all passed.
- CI on `1e518b8` (branch `wip/v1.17.2`): logic, browser (heavy), browser (rest) and layout all passed.
- Live project:
  - Migration `signup_attempts_reserved_names` applied, and `create-account` version 7 deployed.
  - `tools/live-check.js` passed 43/43, including two new checks: a staff-like username and display name are refused.
  - The sign-up log shows the account as an account, and the attempt with the taken name as an attempt only.
  - The throwaway account was deleted, and the real player's account is untouched.
- The other three functions keep their 1.17.1 versions. Their submit and delete paths are unchanged, and game logic is unchanged, so their pinned `game.mjs` still verifies 1.17.2's runs.

## [1.17.1] — 2026-12-18 — Review fixes (regression pass CP)

Regression pass CP on 1.17.0 used two independent reviewers, who read every file in scope in full. It found no P0 or P1. Reviewer B raised three P2s, so the pass is not clean and the count of clean passes starts again. Game logic is unchanged (`SIM_REV` `34c1e894e6b8ee0b`).

### Fixed
- **Deploy config and runbook (P2, latent):**
  - `config.toml` and the server README listed only `submit-daily` and `delete-account`.
  - A CLI deploy would have given `create-account` the gateway's JWT check, so every guest's Create account would have been refused.
  - Following the release steps would never have redeployed `submit-run`, so every mode board would have answered "update" after the next logic change.
  - Both now list all four functions, with `create-account` deployed with the JWT check off.
- **Per-address limit on new accounts (reported P2; checked live, not exploitable):**
  - The function took the caller address from the first `X-Forwarded-For` entry.
  - A probe on the live project showed that the platform replaces a client-sent `X-Forwarded-For` and refuses a client-sent `cf-connecting-ip`.
  - It now prefers the platform's own headers (`cf-connecting-ip`, then `sb-forwarded-for`).
- **Usernames taken around create-account (reported P2; checked live, not exploitable):**
  - Supabase Auth's public sign-up and e-mail-link endpoints refuse the reserved `.invalid` addresses, and no row was created.
  - An e-mail change onto them was refused as well.
  - `tools/live-check.js` now checks all three on every run.
  - A database trigger was tried as a second guard, but Supabase's admin path writes `app_metadata` after the insert, so the trigger refused `create-account` itself. It was removed within minutes, after the live check caught it; account creation failed in that window.
- **Account screen opened from the results (P3, P4):**
  - Android's back gesture now returns to the results instead of the menu.
  - The C key no longer leaves for the studio.
  - The account screen no longer has an "Account" button of its own, which used to lose the way back.
  - Back with no way back now leaves the finished run properly, never a menu over it.
  - The Settings → Online sign-in button returns to Settings.
- **Account bar (P3):** it was rebuilt on every online event, which dropped the keyboard or gamepad focus and repeated screen-reader announcements. It now changes only when what it shows changes.
- **Password fields (P3):** now styled like the other inputs, with touch-sized height.
- **Minor (P4):**
  - The credits mentioned only a Daily leaderboard.
  - A migration comment called the sign-up address hash "salted".
  - `tools/public-check.js` asserts the Daily result itself and the "(you)" row.

### Verified
- **Test fix:** the Daily tamper check changed one steering step, which on 2026-12-19's course replayed to the same score (CI failed). That is not tampering, so the check now forces a third of the recording hard left.
- **Published site:** `tools/public-check.js` against the published 1.17.1 passed 13/13 (Chromium; phone size emulated). The check now takes the expected version from `src/util.js`.
- **Live:** all four functions were redeployed from the 1.17.1 commit, and `tools/live-check.js` passed 41/41 against them. The database was left empty.
- **Local suites:** unit 85, online 60, onlineclient 108, onlinerace 21, supabase 37 (Deno), supabase-sql 48, verify 31, replay 56.
- **Browser:** the 1.17 test, with new checks for every fix above.

## [1.17.0] — 2026-12-18 — Online for every ranked mode

The online features are now part of the main menu and the results screen, and every ranked mode has its own verified online board. Playing still needs no account, and the game still works offline; the standalone one-file copy stays offline. The game-logic revision changes (`SIM_REV` `34c1e894e6b8ee0b`) because ranked runs of every mode are now recorded. The course does not change (`COURSE_GEN` 1.9).

### Added
- **Main menu:** an account bar ("Playing as a guest" with **Sign in / Create account**, or the player's name with "Signed in · verified scores sync to any device"), a **Daily Challenge** button that starts today's run straight away, and an **Online leaderboards** button. The local board screen is renamed **Records** ("Records on this device"), and every online table carries an "Online · verified" tag.
- **Username accounts, with no e-mail needed:** Create account takes a username and a password. The new `create-account` Edge Function makes a confirmed account under a reserved, undeliverable address (`<name>@players.prism-descent.invalid`), and the game then signs in with Supabase's password sign-in. Limits: 5 new accounts per caller address per hour and 200 per hour in total. This removes the public sign-in restriction, because Supabase's built-in mailer only sends to the project team. Sign-in by e-mail link stays available under "Use an e-mail link instead".
- **Online boards for every ranked mode:** Classic, Hardcore, Rooftop, No-Jump, Precision, Time Trial (one board per duration), Weekly (one board per ISO week), plus the Daily as before. The new `submit-run` Edge Function re-plays each recording with the game's own logic and stores only its own score. Runs on a chosen seed (seed link, Same seed, Replay seed) are not sent. Guests can read every board; submitting needs an account.
- **Results screen redesigned (every mode):**
  - **Left:** final score, personal best on this device, **Restart** and **Main menu**.
  - **Right, for ranked modes:** the online panel. It shows the run's status, the global rank once verified, the top 10, the player's highlighted row with the players just above and below, and the points needed to pass the next player. Guests get a Sign in / Create account button, and the run stays queued until they sign in.
  - **Timing:** the panel loads in the background and refreshes itself after a verified submission. Restart never waits for it.
  - **Offline:** with no connection the panel says so plainly. Only rows the server returned are shown.
- **Cross-device sync:** the new `my_scores()` function returns the signed-in player's verified bests and ranks (every mode board, and the Daily for the last 14 days). They load on sign-in, at start-up and after a submission, and appear under Account.

### Fixed
- Space on the main menu (desktop) started a run before the account bar existed. With the bar, the browser focused the bar's button first, so Space opened the account screen. Play keeps the first focus again (found by CI's deploy test).

### Verified
- **Live project** (HTTPS from the development container): `tools/live-check.js` passed 39/39. It now creates its own throwaway username account through `create-account`. Covered:
  - Accounts: a duplicate name in another case is refused (409), and a bad name answers 400.
  - Submissions: Daily, Classic, Time Trial 60 s and this week's Weekly runs each verified at the local verifier's score and shown on the public board. Bad seeds and unranked modes are refused, and a missing token answers 401.
  - Security: players cannot write mode scores or read the score tables.
  - Sync and deletion: `my_scores` returned every board for the signed-in player (what a second device sees). Deleting the account removed its scores.
  - Clean-up: the database was left empty afterwards.
- **The published game itself** (https://thetwinsagez-bit.github.io/prism-descent/, v1.17.0 as served by GitHub Pages, opened in Chromium from the development container against the live project; `tools/public-check.js`): 13/13 passed.
  - **Menu (desktop):** shows Sign in / Create account, Daily Challenge and Online leaderboards; Play keeps the first focus.
  - **Guest:** read the live boards with no account (a tab for every ranked mode). A guest's Classic results showed the score, the personal best, Restart, Main menu and a sign-in offer.
  - **From the results:** an account created there came straight back to the results, and the server verified the run at the game's own score and ranked it #1. Restart started at once while the board reloaded (5 ms).
  - **Daily and menu:** a Daily run was verified and ranked, and the menu showed the name with "Signed in · verified scores sync to any device".
  - **Second device:** a fresh browser profile at phone size with touch showed the menu buttons, signed in by username and listed the same verified bests. Its results screen kept Restart on screen with the online panel.
  - **Clean-up:** the account was deleted through the game.
  - **Errors:** no page errors and no failed or CORS-refused requests. The database was empty afterwards.
- **Suites:** CI green on `987e81b` (logic, browser, layout, deploy). A local fresh-clone run passed every logic suite before the container restarted mid-browser-suite; the browser and layout suites passed in CI.
- **Not verified here:** real phones (no device in this environment; phone sizes were emulated in Chromium) and the owner's own cross-device check.

## [1.16.1] — 2026-12-18 — Online leaderboard switched on

The owner set the project's sign-in Site URL and redirect URL, so the online Daily leaderboard is now on in the published game (`ONLINE_CONFIG`: the project URL and its publishable key, both public by design). Settings → Online offers sign-in by e-mail link; Leaderboards → Daily shows the online board. Playing needs no account, and the game behaves as before when offline; the standalone one-file copy stays offline. Game logic unchanged (`SIM_REV` `77f4130726e60e29`, the server's).

### Verified
- **In a real browser against the live project** (Chromium, the built 1.16.1 page served on localhost, normal TLS through the container's proxy; a throwaway account signed in with a password outside the page, as the e-mail link cannot be opened here): the page turned online on and the server confirmed the account; a Daily run played in the page was sent by the page itself and verified by the server at the page's own score (585, rank 1, not flagged); the in-game online board showed it; a rename and the account deletion went through the page's own code; no CORS or request errors. 7/7. The database was left empty.
- **Not verified here:** the e-mail sign-in link itself (it needs a real inbox: the owner's first sign-in is the check), and phones (no real device here).

## [1.16.0] — 2026-12-18 — Live leaderboard backend

The owner created the free-plan Supabase project **Prism Descent** (`efcumtwepvqtwzhyepdy`, organisation Sagez Games) and connected the Supabase connector. The leaderboard backend is now live and verified end to end. The game's online features stay off on the published site until the owner sets the project's sign-in Site URL (one dashboard step the connector cannot make; `server/supabase/README.md`). Gameplay, offline play and the game logic (`SIM_REV` `79250fb0f0cfe5ec`) are unchanged.

### Live backend (Supabase, free plan; no paid feature, no secret in the repository)
- **Database:** the three migrations applied (tables, owner-rights board view, row-level security, the rate limit and score functions); a new migration removes the API's access to the two trigger functions (Supabase security advisor). 14 row-level-security checks were run on the live database inside a rolled-back transaction: all passed.
- **Edge Functions** `submit-daily` and `delete-account` deployed with JWT verification. The deployed `submit-daily` takes the game logic from this repository pinned to commit `84f9424` (byte-identical to the build, the logic of the live 1.15.6 page); `delete-account` now loads only the request handlers (new generated `_shared/handler.mjs`).
- **Live end-to-end checks** (HTTPS from the development container; throwaway accounts with `.invalid` addresses, deleted afterwards; the database was left empty): 22/22 passed — sign-in; a verified run (score equal to the local verifier); an inflated client claim stored at the server's score and flagged; a lower run keeping the best; a tampered recording refused (422); other game logic answered 409; a closed day refused; bad JSON 400; the public board with names and scores only; no reads of scores, no score inserts and no calls to the internal functions for players or the public key; renaming one's own profile; reserved names refused; account deletion through the game's own function, its scores gone from the board. A full 30-minute recording (215,993 inputs) verified live three times with the local verifier's score, 1.05–1.84 s per round trip; no CPU-limit error in the function logs (cold boot 31–35 ms).
- The project signs player tokens with ES256 (asymmetric keys); the functions' JWT check accepts them (verified live).

### Changed
- **Publishable keys (Supabase's legacy `anon` / `service_role` keys stop working at the end of 2026):** the client now sends the public key only in the `apikey` header and a player's own token as the bearer; a `sb_publishable_…` key is never sent as a bearer (Supabase refuses that). A legacy JWT key still works as before. The Edge Functions use the platform's new secret key (`SUPABASE_SECRET_KEYS`) when present, else the legacy service-role key.
- **Sign-in messages:** Supabase's built-in mailer sends only to the project team's addresses until the owner sets up an e-mail service; such a refusal now says "Online sign-in is not open to this address yet" (the board can still be viewed), and its project-wide e-mail limit says to try again in an hour.

### Changed: ranked-run determinism across browsers (regression pass CO, reviewer A note)
- The obstacle-distance checks in `physics.js` used `Math.hypot`, whose rounding differs between JavaScript engines (in V8 it differs from `Math.sqrt(a*a+b*b)` for about 37 % of inputs). Those distances decide crashes and near misses, so an iPhone (JavaScriptCore) run re-simulated on the server (V8) could flip a crash, not only nudge the score. They now use `Math.sqrt`, which every engine rounds the same way. `tests/verify.js` keeps `Math.hypot` out of the re-simulated files. The game-logic revision changes (`SIM_REV`), the course does not (`COURSE_GEN` 1.9); the server is redeployed with it. `Math.sin`/`Math.cos` remain engine-dependent; measuring them on a real iPhone is still the owner device check in ONLINE_LEADERBOARD.md.

### Fixed (regression pass CO, reviewer A: game core; no P0–P3)
- **Menu demo (P4):** the background ride took `round(frame time / step)` steps with no carry-over, so its speed depended on the refresh rate (1.2× at 144 Hz, 2× at 240 Hz) and it stood still above 240 Hz. It now steps from an accumulator like a run.
- **Save backup (P4):** a save that failed to load was backed up only to its first 200,000 characters, so a large save (ghosts, themes) left an unusable backup. The whole save is now kept when there is room.

### Fixed (regression pass CO, reviewer B: UI, online, server; no P0–P2)
- **Online, latent (P3):** a short platform outage gave up queued Daily runs: only the function's own `retry: true` answer was taken as an outage, so four gateway errors (502/503/504 pages, a function boot error during a redeploy) in about 3.5 minutes dropped a run with "the server could not check it". Now only the function's own error on the run (500 with its JSON error) or the platform's resource-limit answer (546) counts toward giving a run up; every other 5xx waits and retries.
- **Tests (P2 in CI):** the first 1.16.0 commit's new shipped-config check required a filled `ONLINE_CONFIG`, which `main` deliberately ships empty, so CI was red (and the later chained suites did not run there). It now accepts the empty state or a publishable key, and the configured-site checks use their own test configuration.
- **Checked live:** the browser's CORS preflight (OPTIONS) to both functions passes Supabase's gateway (204 with the functions' CORS headers), the one part the Node-driven checks could not show.

### Release and server
- Released to `main` as `e244067` (CI and the Pages deploy green). `submit-daily` was then redeployed pinned to that commit (new `SIM_REV` `77f4130726e60e29`) and the 22 live checks passed again; the database was left empty.
- `tools/live-check.js`: the live end-to-end check as a tool (a throwaway account's address and a password file in environment variables; `LIVE_DRY=1` only builds and checks the recordings, which `tests/supabase.js` runs).

### Tests
- `tests/onlineclient.js` 95 (+7): request headers with a publishable key, a legacy key and a signed-in player (fails on 1.15.6); the shipped configuration is empty or a publishable key (never a secret key); platform 5xx answers keep a run waiting, a 546 gives it up (fails on the first 1.16.0 commit); a configured published page talks to the configured project, the one-file copy stays offline; mailer refusals. The tests no longer depend on the shipped `ONLINE_CONFIG`.
- `tests/supabase.js` 29 with Deno (+3): `serverKey` prefers the new secret key; `handler.mjs` is current; `delete-account` does not import the game logic. `tests/supabase-sql.sh` 30 (+1): the trigger functions are not executable by anon or signed-in roles. CI also checks `handler.mjs` is in sync with the build.

## [1.15.6] — 2026-12-18 — Pass CN fixes (second consecutive clean pass)

Regression pass CN on v1.15.5: **no P0–P2 from either reviewer** (the game-core reviewer found nothing above P4). With pass CM this is the second consecutive clean pass, which meets the two-pass condition for v2.0.0; v2.0.0 still waits for the owner's live verification of the online leaderboard (ROADMAP.md).

### Fixed (regression pass CN, reviewer A: game core; no P0–P3)
- **Input (P4):** on a device with both keys and touch, a resting second finger's take-over of steering waited until keys were released (`Input.touchAim()` ran only without keys); it now runs every frame and its target is used only without keys.
- **Tests (P4):** the every-mode test now also requires each run to advance at least at its starting speed in game time, so the 1.15.5 wall-time allowance cannot hide a slowed simulation. The swipe-down test accepts a landing in its 50 ms window (a landing ends the fall since 1.15.5; CI on main for 1.15.5 saw such a short hop).

### Fixed (regression pass CN, reviewer B: UI, online, server; no P0–P2)
- **Studio (P3):** "Reset", "Reset category" or "Reset everything" on colours already at the base theme still turned a built-in theme into an "(edited)" working copy, overwriting the existing one, and added an undo step that did nothing. A reset or a loaded code that changes nothing is now no edit at all; choosing the material, pattern, trail or effect already chosen adds no undo step either (P4).
- **Online, latent (P3):** the 1.15.5 storage-full fix kept an unstored run only until another tab wrote (its storage event reloads the state); such runs are now kept through the reload and stored once there is room. The "could not be stored" notice is said again in a later spell of full storage, and only when a waiting run is what could not be stored (P4).
- **Online, latent (P3):** a run played before the account was known was still sent as the next player after the server refused the sign-in (the 1.15.5 rule covered only an explicit sign-out). Every sign-in that ends on the device is now remembered (the last 20), and such runs go with the account known at the end, or are given up — also when another tab queued them unseen.

## [1.15.5] — 2026-12-18 — Landscape studio and pass CM fixes

Regression pass CM on v1.15.4: **no P0–P2 from either reviewer** — the first clean pass of the two v2.0.0 needs (after CL found a P2). Each P3 is fixed with a test that fails on 1.15.4.

### Fixed (regression pass CM, reviewer B: UI, online, server; no P0–P2)
- **Customisation in phone landscape (P3):** below 760 px wide the studio stacked its preview above the editor, which left the editor about 110 px of height (117 px at 667×375, 107 px at 740×360, 80 px at 568×320): the colour square never fitted. In landscape the preview and the editor now stay side by side: 245, 230 and 142 px (emulated Chromium). `tests/layout.js` now fails on an editor shorter than min(140 px, 40 % of the screen).
- **Online, latent (P3):** a tab saving its account look-up could write the tokens of the same sign-in over another tab's newer, refreshed ones; the refresh token it wrote back was already used, so the next refresh signed the player out. The stored, newer tokens are now kept.
- **Online, latent (P3):** with browser storage full, a queued run that could not be stored was treated as removed by another tab at the next save and vanished while the results screen still said it was waiting. The tab now keeps it until it can be stored, and says once that it could not be stored.
- **Online, latent (P3):** a run played before the account was known was sent as the next player to sign in on the device even after an explicit sign-out (1.15.4's rule for runs left by a replaced sign-in). At sign-out such runs now stay with that account when it is known, and are otherwise given up.
- **CI flake:** "every mode starts and plays 4 s" judged 40 m within 4 s of wall time; on a slow runner Custom reached 39.75 m (CI on main for 1.15.4; the same commit passed on the wip branch). The distance may now take up to 12 s; a run that stalls, dies or leaves play still fails.
- **P4s:** Randomise with every colour locked added an undo step that did nothing; the submission log's comment said rows are kept for a day (an inactive player's last rows stay until their next submission); ONLINE_LEADERBOARD.md said queued runs are kept only for that day's board (the day before is kept too).

### Fixed (regression pass CM, reviewer A: game core; no P0–P2)
- **Touch (P3):** the 1.15.4 fix still let a swipe fast fall carry into the next flight when the sphere landed and left the ground within one physics step (a ramp's lip, a stair or island edge): the reviewer measured 36 of 27,407 swiped flights, 2 through ramp launches. The fall now ends on any landing during the step (the step's air time grows on every landing that is not a catch: 13,848 of 13,848 landings over 150 runs, 18 of them landing and leaving within the step). Browser test variant fails on 1.15.4.

## [1.15.4] — 2026-12-18 — Bloom readability and sign-in safety

Regression pass CL on v1.15.3: **not clean**. The UI/online reviewer found one more latent P2 (online leaderboard, still off); the game-core reviewer found no P0–P2. The count of consecutive clean passes starts again. Each P2 and P3 is fixed with a test that fails on 1.15.3.

### Changed
- **Bloom on High and Ultra keeps the track readable (refinement A2 assessment):** the glow pass took every pixel brighter than its threshold, pale track tiles included, and added it on top, so on High the near track washed out to plain white and lost its panels and edges (the "flat, bright track" of the owner's review, worst exactly where bloom is on). It now blooms coloured light (neon edges, shards, trail, streaks, the sky's glow) fully and pale, nearly white surfaces at a quarter, and adds the glow as a screen blend, which lifts dark and mid tones and never clips to white. Measured (seed BASELINE-1, Classic, 600 m, desktop 1280×720): near-track pixels clipped to white 35 % → 0 %; bloom still brightens the picture on average. Medium (the Automatic default, no bloom) is unchanged: its screenshots already show clear panels and edge glow, so A2's restrained glow for Medium is not added. Shader-only change at quarter resolution; frame cost not re-measured. A browser test covers both numbers and fails on 1.15.3.

### Fixed (regression pass CL, reviewer B: UI, online, server)
- **Online, latent (P2):** a tab that had not yet received the storage event of another tab's newer sign-in could save its own older sign-in over it — after a token refresh, an account look-up or "Delete online account" — so the newer account's runs were sent as the older one (or the newer sign-in was signed out). A save now keeps a newer sign-in another tab stored unless this tab itself just signed in.
- **Online, latent (P3):** a run queued while the account was not yet known (it carries only the sign-in it was played under) was never sent once the player signed in again. Such a run is now sent by the next sign-in whose account is known.
- **Studio (P3):** the Undo button stayed disabled after the first drag on the colour square (and other edits that did not rebuild the panel) although the edit could be undone; the Undo and Redo buttons now follow every edit.
- **Online (P4):** merging a run both tabs hold now keeps the newer retry counters (a stale copy could reset them); a Mac Safari "Add to Dock" web app is treated like the iPhone Home Screen app (sign-in links cannot finish there); the results screen and the Daily board no longer prompt to sign in where a link cannot finish.
- **Docs (P4):** ONLINE_LEADERBOARD.md and the Supabase README disagreed on the verification time (the 0.67 s figure included the bot steering that recorded the run); both now cite the Deno measurement. The free plan's pause of inactive projects is documented.

### Fixed (regression pass CL, reviewer A: game core; no P0–P2)
- **Touch (P3):** a swipe-down fast fall that began in one flight could carry into the next when the sphere landed and left the ground within one frame (15 of 393 flights at 60 fps in the reviewer's measurement); it now ends on the step of landing.
- **P4s:** removing fragments compacted their colours but not their positions, so a surviving fragment could jump for one frame; the ghost's ring faced the camera by `lookAt`, which tilted for a frame at each origin rebase.

### Tests
- `tests/onlinerace.js` 7 → 14 cases: the late-refresh, late-look-up and deletion variants of the sign-in race, the stranded run and the merge counters; all 7 new cases fail on 1.15.3. Browser: the fast fall ends on landing (fails on 1.15.3), Undo enables on the first square drag (fails on 1.15.3), sign-in contexts by user agent (fails on 1.15.3), bloom on High keeps the track readable (fails before the bloom change).
- CI flake: the two-thumb touch test's 30 ms timer fired late on a stalled runner (CI on the candidate), which made the stroke a slow one that rightly does not jump; the test now measures the gap it produced and repeats only a try whose gap was too long (up to three tries), so a genuine failure still fails.

## [1.15.3] — 2026-12-18 — Online sign-in safety

Regression pass CK on v1.15.2: **not clean**. The UI/online reviewer found two latent P2s (online leaderboard, still off); the game-core reviewer found no P0–P2. The count of consecutive clean passes starts again. Every P2 and P3 is fixed below with a test that fails on 1.15.2; the P4s are fixed or listed in KNOWN_ISSUES.md.

### Fixed (regression pass CK, reviewer B: UI, online, server)
- **Online, latent (P2):** a token refresh that answered after another tab had signed in to a second account wrote the first account's tokens over the second sign-in, so the second account's runs were sent as the first and the second sign-in was lost. A refresh's answer now belongs only to the sign-in it refreshed; if another sign-in has been stored meanwhile, the answer is dropped.
- **Online, latent (P2):** "Delete online account" while the account had not yet been named by the server could delete another tab's account: the request went out with whichever sign-in a token refresh found. Deletion now waits until the account is known, and any authenticated request is withheld if the stored sign-in changed (compared by its local sign-in id, not by account).
- **Online, latent (P3):** a tab that had not yet seen another tab's newly queued run erased it with its next save (the whole queue was written over). The queue is now merged on every save: runs another tab added stay, runs this tab removed go.
- **Online (P3):** sign-in by email link cannot finish in the iPhone/iPad Home Screen app (its own storage) or in a page embedded from another site (partitioned storage): the link opens in the browser. The Online panel now says so there instead of offering a sign-in that cannot work. (A typed one-time code would make sign-in work there; not done, as it changes the owner's Supabase setup.)
- **Studio (P3):** "Reset everything" and "Load a code" with fewer gradient stops left the picker on a stop that no longer existed (a HEX edit there changed nothing but added an undo step); the picker moves off it.
- **Online (P4):** after a server-behind answer for one run, other runs due now are still tried; a sent run is identified by its day and time played (another tab's account look-up could fill in its account meanwhile, and it was sent twice).
- **Accessibility (P4):** dialogs have accessible names; the results screen's online line is a live region; the hue slider has its range and a spoken value; Enter in the sign-in email field sends the link.
- **Owner docs (P4):** `db push` for a release with a new migration runs from the release commit before it reaches `main` (a push to `main` deploys Pages at once).

### Fixed (regression pass CK, reviewer A: game core; no P0–P2)
- **CI (P3):** with the browser suite in two shards, the final "no console errors" check ran only in one of them, so console errors during the long render tests went unchecked; it runs in both.
- **Far track edges (P4):** the glowing edges' relief from fog made each newly added row's border appear at about 40 % strength at the end of the drawn track; the relief now fades out over the last fifth of the drawn distance.
- **P4s:** `Render.applyGfx` re-applied a sky gradient that was never stored (harmless today: the caller re-applied the theme right after); `tools/shots.js` broke its own blur handling; the warning-diamond test left Whiteout selected for later tests; two no-op conditionals removed.

### Tests
- New `tests/onlinerace.js` (7 cases, in `run-all.sh` and CI): the refresh race, deletion with the account unknown and known, and the queue merge in both directions; 6 of the 7 fail on 1.15.2 (the remaining one, deletion with a known account, was already refused there for another reason). Browser: Reset everything with fewer stops (fails on 1.15.2); the shaders get the drawn distance. The high-density streak test failed once more on the CI runner (ratio 0.79) despite its fixed random sequence; it now steps the game once and draws that one frozen set of streaks at each pixel ratio (two runs: 0.93, 0.94; four times faster; with the fixed-width ribbons undone it measures 0.50 and fails).

## [1.15.2] — 2026-12-18 — Moving-platform cues

Regression pass CH on v1.15.1: no P0–P2 from either reviewer (the first clean pass of the two v2.0.0 needs). Regression pass CJ on this release's candidate (42c5ae4): no P0–P2 from either reviewer either. The P3s and P4s of both passes are fixed below, each with a test that fails without its fix.

### Changed
- **Moving platforms show which way they slide (refinement D1):** neon chevrons in the track's edge colour point along each platform's current direction, scroll with it and fade out as it slows to turn, so its motion reads at a glance before landing. Without them a moving platform looked like an ordinary tile in many themes (it is tinted only 35 % toward the theme's "moving" colour). They hold still with reduced motion. Presentation only: replay and score goldens pass unchanged. A browser test checks the direction against the platform's motion at many times and that the chevrons change what is drawn; how they look on a phone is not checked here.
- **Warning diamonds on light themes (D1):** on themes with a light sky and a dark warning colour (Whiteout, Snowfield, Arctic Ice, Cotton Candy and six others) every other facet of a warning diamond was a pale tone that faded into the sky; those facets are now a dark tone of the warning colour. Measured on screen (Whiteout, hurdles): median contrast against the surroundings 9.5–9.7:1, up from 7.1:1 (the flat colour: 7.7:1). Dark-sky themes are unchanged (Prism, Lavender Dusk measured the same). Found when the browser test, made deterministic, put Whiteout's two-tone diamonds at 0.85 of the flat colour.

### Fixed (regression pass CH, reviewer A: no P0–P2)
- **Ambient motes (P3, a regression of the 1.15.1 fix):** after the camera jumped (starting a run from the menu, Quit, a Practice checkpoint) the motes stayed where they had been and walked back 60 m a frame, so they were gone for several frames and then all appeared at once; they now wrap around the camera in one step, however far it moved.
- **Speed streaks (P4):** at low pixel ratios (a 1x screen on Low) the 1.15.1 ribbons were under one device pixel wide and fainter than the old lines; they are now at least 1.5 device pixels wide.
- **Leaderboard, latent (P4):** the code that records a ranked run's inputs moved into the game logic the leaderboard's `SIM_REV` covers (`RunRec.record`), so a change to it can never reach the server unnoticed.

### Fixed (regression pass CH, reviewer B: no P0–P2)
- **Online, latent (P3):** a lower run on a new game version no longer gives way to a waiting higher run from an older version, which an updated server would refuse (both were lost; since pass CJ both wait, see below); an older version's refused run says "played on an older version of the game" instead of asking for a reload that cannot help.
- **Studio (P3):** "+ Add stop" kept the picker's index, so it then edited the new stop with the old stop's colour; it stays on its stop. Undo or Redo of a sphere-only change turned a built-in theme into "(edited)" and overwrote another theme's working copy; the theme is applied only when the step changes it.
- **Owner docs (P3):** the per-release redeploy rule now covers every change under `server/supabase/` (server-only fixes leave `SIM_REV` unchanged) and says to deploy about 10 minutes after Pages; the submission fields, the version check and the board view's columns are described as they are.
- **Studio (P4):** the first edit after reopening Customisation always gets its own undo step.

### Fixed (regression pass CJ, reviewer A: no P0–P2)
- **Moving platforms (P3):** the chevrons pointed against the platform's motion (their tips trailed it). They point the way it slides now; a top-down browser test measures which way the tips lean against the platform's velocity and fails on the earlier build.

### Fixed (regression pass CJ, reviewer B: no P0–P2)
- **Online, latent (P3):** deleting the account removed the runs and sign-in of whichever account was signed in when the server answered; if another tab signed in to another account meanwhile, that account was signed out and its waiting runs were lost. The account is now the one signed in when the request is made, and another sign-in stays.
- **Online, latent (P3):** with the pass CH fix a lower run of this version replaced a better waiting run of an older version; if the server was still on the older logic, the better run was the one it would have ranked. One run waits per day, player and game logic now, so both are sent and the server keeps the best it accepts.
- **Studio (P3):** an Undo or Redo that took away the picked gradient stop left the picker on a stop that no longer existed (a later edit did nothing or edited a neighbour); it moves to the sphere's main colour.
- **Online (P4):** an older version's run refused by the server no longer replaces the result shown for another run of the day.
- **Studio (P4):** removing a gradient stop kept the picker on its stop only if that stop was the one removed, and otherwise moved it to the sky colour; it now leaves only the removed stop and follows the others to their new index. A sphere-gradient stop stays picked no longer than the sphere uses the gradient pattern.
- **Owner docs (P3/P4):** deploy the functions from `main` at the release commit; run `db push` before the release reaches Pages when a migration adds something the page needs; the known-issues row matches the README; a stale "Next: phase 3" removed.

### Tests
- **CI (pass CJ candidate):** the CI browser job on 42c5ae4 failed: the warning-diamond pixel test ran past 150 s on the runner (15 s here; 115 passed, no assertion failed), and the job took 55 of its 60 minutes. The browser suite now runs as two parallel CI jobs (`SHARD=heavy` / `SHARD=rest`), and every heavy test has the 600 s limit. Run alone, the diamond test then failed once here: it took its pictures after 600 ms of real time each, so where they fell depended on the machine's speed. It now steps the game itself with a fixed random sequence (its limits are unchanged). The layout suite's studio check gave the palette 80 ms to fill and failed once on the CI runner ("studio palette empty"); it now waits for it, up to 5 s.
- **CI:** v1.15.1's CI browser job failed: the long rendered tower tests ran past the 150 s per-test limit on the CI runner (they take 50–95 s in this container), and each timeout left its script running in the page so the next tests timed out behind it (4 timeouts, no failed assertion; logic and layout jobs passed). These tests now have a 600 s limit; nothing in them changed.
- Browser: Add stop and undo of a sphere edit (fail on 1.15.1); motes right after the camera jumps back to the menu; streak light at pixel ratio 0.6 vs 1 (and 2 vs 1). Online client: 2 cases for the older-version run (fail on 1.15.1). Server: the run recorder is in the hashed game logic. Browser: moving-platform chevrons (direction checked against the platform's motion at 40 times per tile, pixels changed on screen, still with reduced motion). Pass CJ: the chevrons' tips lean the way the platform moves (top-down, fails on the earlier build); online client: 4 cases (account deletion while another tab signs in, runs on different logic both wait and a lower run on the same logic is still kept out, a refused older run leaves another run's result), all failing on the earlier code; browser: picker after Undo removes its stop, stop removal, sphere pattern change (fails on the earlier code). The high-density streak test drew a different random set of streaks at each pixel ratio and failed once (ratio 0.71) in a fresh-clone run; it now uses one fixed random sequence for all three, so the pixel ratio is the only difference (two runs measured 0.94 and 0.97; the limits are unchanged).

## [1.15.1] — 2026-12-18 — Streaks and leaderboard version safety

Pass CG on v1.15.0 found no P0–P2 in the game core and one latent P2 in the online leaderboard (still off: nothing online is shown and no requests are made). Fixed below with tests that fail on 1.15.0.

### Changed
- **Speed streaks on high-density screens (backlog C2 🟡):** streaks were GL lines, which are one device pixel wide on every screen, so a 2x phone showed them half as thick and faint. They are now thin ribbons 1.4 CSS pixels wide with soft edges: about as bright as before on a normal screen and no fainter on a 2x one (a browser test measures their light per CSS pixel area at twice the pixel ratio: 0.5 of normal before, now within 0.85–1.6; software rendering, not checked on a phone).

### Fixed (regression pass CG, reviewer B: one latent P2)
- **Online, latent while the leaderboard is off (P2):** Pages deploys the game on every push, but the leaderboard's Edge Functions only when the owner deploys them, and nothing kept the two on the same game logic: after a release that changed the course, every Daily run would have been refused and deleted ("course version"), and a scoring change without a course change would have been verified with the old rules. The page now sends `SIM_REV`, a hash of the game logic the server re-simulates with (built into the page, the Edge Functions and the Node verifier; a test checks all three agree). A server on other logic answers 409 with its version: a server behind the page leaves the run waiting (tried every 30 minutes until the server is updated or the day closes; the results screen says so), a page behind the server is told to reload. The owner's per-release redeploy step is in `server/supabase/README.md`.
- **Online, latent (P3):** one board per course version: if the course changes during a day, a player's run on the new course replaces their old-course run and ranks count only runs of the same course (new migration `…_board_by_course.sql`; the game asks for its own course's board).
- **Studio (P3):** opening Customisation after switching themes, the picker started from the previous theme's colour, so the first brightness or hue change jumped to a wrong colour; it now starts from the current one. Dragging a gradient stop past its neighbour made the picker edit the neighbour; it follows its stop.
- **Studio (P4):** a sphere-gradient colour no longer turns a built-in theme into "(edited)"; "Save as new theme" from a custom theme keeps the separate working copy.
- **Online, latent (P4):** a better run queued while an earlier send was out gets the earlier send's retry wait (it had none, so it waited for a page load); a run below the verified best is not sent after a "below" answer either; deleting the online account keeps runs played signed out; "1 run waiting" instead of "1 run(s)".

### Fixed (regression pass CG, reviewer A: no P0–P2)
- **Towers (P4):** an instant start (Retry, R) showed no towers on its first frame, then faded them in about 30 m away over 0.6 s; the first frame of a run now checks and shows every tower in range at once.
- **Ambient motes (P4):** at every origin rebase (about every 400 m) all motes vanished for 4–5 frames; they now move with the rebase.

### Tests
- **CI:** v1.15.0's CI run was cancelled at the 45-minute job limit in the browser step (no test had failed). CI now runs the logic, browser and layout/deployment tests as three parallel jobs; no test was removed or changed.
- Online client: 6 new cases (CG b1 ×3, b7, b8, b9; all fail on 1.15.0's client). Online server: the revision agrees across page, Edge Functions and verifier; other logic or course answers 409 with the server version. SQL: a new-course run replaces the old-course one and ranks within its course (fails without the new migration). Browser: the studio picker after a theme change and a re-sorted stop, and sphere-gradient edits (fails on 1.15.0); towers on an instant start's first frame and motes through 3 rebases (both fail on 1.15.0); streak light at 2x pixel ratio (fails on 1.15.0: 0.5).

## [1.15.0] — 2026-12-18 — Mid-ground towers

Refinement item B2 (the review's "more detailed environments" and "stronger sense of speed"): the skyline is painted far away and travels with the camera, so nothing beside the track went past the player. Presentation only: courses, physics, scoring, replays and ranked verification are unchanged (replay and score goldens pass untouched).

### Added
- **Towers in the void beside the track:** dark monoliths with lit edges, anchored to the course, so they stream past at speed and give the world depth. They take the biome's shape (spires, slender monoliths…) and the theme's colours, and fade with the track's fog.
- **Fair by construction:** every tower stays at least 14 m clear of every part of the track within 340 m either way (the longest draw distance, Custom's 320 m, plus the 10 m drawn behind), and is drawn only once that whole stretch has been checked (the track is generated far enough ahead while towers are on), so a tower never vanishes in view. Its top stays below any track within 80 m of it, so it cannot stand between the camera and track seen across a curve; taller biomes extend towers downward. One the sphere or ghost comes near is hidden (compared in the world, banked rows included). Placed with their own hash mixed with the course seed, never the course's random numbers: a seed always shows the same towers, and different courses open differently.
- Off on Ultra Low; at most 24 / 44 / 64 on Low / Medium / High+ (about 10 are drawn at a time). One extra draw call.

### Fixed (regression pass CB)
- **Towers (P3, found in review before release):** a tower could vanish in view when track generated later turned toward it, and towers could hide distant track across a curve, mostly at Ultra's 300 m draw distance; every course opened with the same towers (P4). Fixed as above; a Node probe over 196 km (Classic, Hardcore, Precision, Rooftop, menu demo; 160 and 300 m draw distances) now finds 0 vanishing towers and 0 track samples hidden (before: up to 17 and 1,571).
- **Studio (P4):** a tap on the colour square or hue bar that changes nothing no longer counts as a colour edit (it could earn "Colour Theorist").
- **Online, latent while the leaderboard is off:** after a reload with a run waiting and the account not yet known, the account is looked up and the run sent (before: never, until the player did something; P2 when live); an account look-up's answer is applied only to the sign-in it was asked for; a tab that finds another tab sending looks again when that tab's lock ends; a rename is reported as saved only if the server returns the changed row; a run finished before the account was known stays with that sign-in; sign-out refreshes an expired token first so the server revokes it; coming back online clears only this account's network waits; the Edge Functions turn away callers without a signed-in token before reading a body; online names show up to 20 characters on wider screens.

### Fixed (regression pass CF, reviewer A: no P0–P2)
- **Towers (P4):** a tower still fading in when the game was paused finished its fade during the pause and popped to full strength on resume; the fade now runs on a render clock that stands still while the paused picture is frozen. In Customise the orbiting camera looks back past the drawn track, where towers vanished at once; they now fade over their last 40 m there (a probe still sees some of them change on screen as they leave, more faintly: mean pixel change ≈ 44–74 instead of ≈ 159–165).

### Fixed (regression pass CF, reviewer B: no P0–P2)
- **Studio (P3, a regression of the pass CE fix):** on a grey, white or black colour the hue arrow keys changed the hue without showing it, so the next tap on the square used a hidden hue; the hue dot and value move again.
- **Online, latent while the leaderboard is off:** PostgREST's own "cannot reach the database" errors (PGRST000–003) count as an outage, not as a run the server could not check (P3); a failed name look-up is asked again after 20 s, 1 min and 2 min and then left for the next page load (it repeated every 20 s for as long as it failed; P3); a run just sent is saved as sent at once, so another tab's write cannot bring it back for a second send in the same flush (P4).
- **Wording (P4):** `index.html` opened from disk no longer claims to be the standalone file; Credits say "No accounts" only while the online leaderboard is off; the server README says the free plan is expected (not yet checked) to be enough.
- **Test timing:** the iPhone-profile touch test timed its wait for the swipe lock from before the up swipe, so on a loaded runner the down swipe could fall inside the lock (failed once in the fresh-clone suite of 81e144d; under full CPU load the old timing failed 1 of 3 runs, the new one 0 of 6).

### Fixed (regression pass CE: no P0–P2)
- **Towers (P4):** a tower hidden for a while (a preset change to Ultra Low and back, the sphere near it, a Zen catch) came back at full strength; it now fades in again whenever it was not drawn on the frame before. A tower is checked against the track over a few frames instead of all at once (desktop Node: p99 tower cost per frame 0.51–0.78 ms → 0.25–0.32 ms; not measured on a phone).
- **Studio (P3):** after Undo, Redo or "Load a code into the editor" the picker kept the previous colour, so the next hue tap could turn white into green; it now follows the restored colour. Brightness, saturation and hue arrow keys add an undo step only when the colour changes, and arrow-key changes are committed (recents, edit count) when the key is let go (P4).
- **Online, latent while the leaderboard is off:** an answer for one account that arrives after another tab signed a different account in is no longer written into the new account's results (P3); only connection, resource, timeout and conflict database errors count as an outage (a permanent error answers 500, so a run is not retried all day); a run below the player's best reads "verified 244 · your best today 45,678, rank 1"; a failed name look-up is asked again 20 s later (P4).

### Fixed (regression pass CD)
- **Towers popping in on a quality change (P3, found in review before release):** when the Automatic preset stepped up from Ultra Low mid-run (or a preset was changed from the pause menu), every tower in range appeared at once, some only 24–80 m away and up to 82 % visible. Each tower now also fades in over half a second from the frame it is first drawn.
- **Tower window (P4):** Custom's 320 m draw distance reached 330 m, past the 320 m checked around each tower; the window is 340 m.
- **Studio (P4):** tapping the swatch of the current colour, entering the same hex again (in capitals) or tapping the hue bar on white no longer counts as an edit, adds an undo step, clears redo or turns a built-in theme into an "(edited)" draft.
- **Online, latent while the leaderboard is off (P3):** another account's verified result for the day no longer stops this account's run from being sent after an account switch in another tab (results belong to the sign-in); an auth-service or database outage answers 503 with `retry: true`, which never gives a run up (before: four answers in about 3.5 minutes did); signing out from a tab whose copy of the session is older still signs out, and when another tab has signed in afresh the panel says that sign-in was kept instead of "Signed out." Ranks are formatted like scores (P4).

### Fixed (regression pass CC)
- **Towers popping in (P3, found in review before release):** after a countdown, towers 90–120 m ahead appeared at "Go!" (the countdown generated no track); on curves a tower could appear only 50–85 % fogged at the far end of the drawn track. The tower window is generated when the run starts, and each tower fades in over the last stretch of the drawn track. The reviewer's probe on Classic, Rooftop and Custom (Medium and Ultra, 4.5–4.9 km each, plus two countdown starts): 25 visible pop-ins before, 0 after; still 0 hidden-track samples and 0 towers vanishing in view.
- **Settings → Data showed a stray "null" (P3, in 1.14.0 and 1.14.1):** under "Download standalone HTML" on every browser except iPhone/iPad Safari and an installed app. `tests/layout.js` now fails on any "null", "undefined" or "NaN" text on any screen.
- **Online, latent while the leaderboard is off:** signing out with an expired access token (the usual case in a tab open over an hour) now signs out (before: the refreshed session stayed, while the panel said "Signed out"; P2 when live); a storage event from another tab no longer cancels the "send when the other tab's lock ends" timer; an auth-service failure in the Edge Function answers 500 (the client keeps the session and retries) instead of 401 (which signed the player out); a look-up waiting to retry starts again when the network returns; a signed-out run and a run of a sign-in whose account is not known yet no longer replace each other; a session saved before 1.15 gets the same sign-in id in every tab (P3/P4).
- **Share card (P4):** a browser that can neither download nor copy the result now says so instead of showing an empty message. (The card already shows the run's own day: `run.day`, set when the run starts.)
- **Studio (P4):** a tap that changes nothing adds no undo step (and keeps redo); a drag the browser cancels keeps and commits what it changed.
- **Test server:** logging out revokes the sign-in's refresh token, as the real auth service does. ONLINE_LEADERBOARD.md: a run is flagged on any score difference, not only a wide one.

### Tests
- Online client: 10 new cases for the pass CC fixes (all fail on the 86b4977 client or test server) 4 for pass CD (all fail on 324bc74's) 3 for pass CE (fail on 6988cc8's) and 2 for pass CF (fail on 81e144d's). Browser: the pop-in test also pauses for 5 s while the first towers fade in (fails on ede48de: 68 %). Browser: the pop-in test also hides the towers for a second (Ultra Low) and shows them again (fails on 6988cc8: 71 %); Undo followed by a hue tap, and a brightness move and arrow key that change nothing (fails on 6988cc8). Browser: no-op studio taps are no edit (fails on 86b4977); the audio test waits for the gain to glide instead of reading it after a fixed 300 ms (it failed once right after the long tower tests). Browser: no tower becomes more than 15 % more visible from one frame to the next, from a countdown start on Medium and Ultra and through an Automatic quality climb from Ultra Low (fails on 86b4977: 26 %; without the time fade: 65 %). Layout: no "null", "undefined" or "NaN" text on any screen (fails on 86b4977's Settings → Data).
- Browser tests: seeded runs on Medium (Classic), High (Hardcore) and Ultra (Precision): no tower within 12 m of any tile edge, none near the track above it, none changing or vanishing after it was drawn; the same seed places the same towers, different seeds open differently, none on Ultra Low, and the course is identical with towers on and off (mutation-checked: fails with the clearance reduced or the tops raised).
- Online client: 7 new cases for the pass CB fixes (all fail on 1.14.1's client).
- Interleaved A/B (`tests/abbench.js`, software rendering) against 1.14.1: B/A 1.027 before the review fixes, 1.037 after (the track is generated 320 m further ahead while towers are on). A version with lit windows measured 1.055–1.062 and was not shipped.

## [1.14.1] — 2026-12-17 — Review fixes: warning colours, streaks, online robustness, touch targets

The findings of regression passes BY (two left open in 1.14.0), BZ and CA. No change to courses, physics, scoring or ranked verification.

### Fixed
- **BZ b-1 (latent P2, online only):** a run another account left waiting no longer wakes the tab every 250 ms; the retry timer counts only this account's runs, and only future waits.
- **BZ b-2/b-3/b-4/b-5/b-6 (P3, online only):** a token refresh adopts only the stored session (it no longer brings back runs this tab already sent); "too many requests" or a server error on refresh keeps the player signed in (only a refused token signs out) and the account look-up retries on 429; sign-out ends this device's session only (`scope=local`); a run is not sent if a refreshed session belongs to a different account; "run(s) waiting" counts only this account's runs.
- **BZ a-1 (P3):** speed streaks spawn above and beside the view, never over the track the player is reading.
- **CA a-1 (P2) / BZ a-2: warning diamonds are two-tone.** Every theme keeps its own warning colour; every other facet is a contrasting tone of it (dark for a light colour, pale for a dark one), so a diamond reads against the sky and the pale track alike. The 1.14.0–1.14.1 candidates swapped in a substitute colour instead, which pass CA measured as harder to see against the track on 5 presets including the default. Measured on screen (emulated phone, software rendering, best-contrast pixel near the diamond's centre vs the background beside it), 8 themes × 3 sections: diamonds under 1.5:1 fell from 39 (flat theme colour) to 13, the median rose in 19 of 24 cases. A browser test now measures this on screen (Prism, Lavender Dusk, Whiteout).
- **CA b-1/b-2/b-3 (P3, online only):** a request that makes the tab adopt another account's stored session is not sent with it (a run waits for its own account; a name change says another account is signed in), and the adopted account's name comes with it; a 401 after a refresh that only failed sets a retry wait instead of waiting for a reload, and the account look-up keeps retrying; a 403 from the auth service is handled like 401; a sign-in link no longer inherits the previous account's id until the server answers. The local test server answers renames of other players' rows as PostgREST does (204, nothing changed).
- **CA b (P4):** sliders no longer stick 2 px out of their rows; the local Daily table is headed "your top 10 Daily runs (all days)".
- **BZ a-3 (P3):** the default for reduced motion follows the device's "reduce motion" setting for new saves.
- **BZ a-4 (P3):** the shard chain window is timed on the run clock (pauses don't break or extend it).
- **BZ b-7 (P3):** range sliders and the Studio hue bar are 44 px tall on touch screens (they were 28 and 36 px).
- **BZ b-8/b-9 (P4):** the iPhone install hint starts "In Safari, …"; the local test server's default names are upper-case like the real one.
- **BY b-4 (P3): Studio colour targets were small on phones:** palette swatches (28 px) and gradient-stop chips (30 px) are 44 px on touch screens. `tests/layout.js` now holds these to 44 px in height *and* width (it allowed 28 px and never checked width; it fails on 1.14.0).
- **BY b-8 (P3):** Leaderboards → Daily: the local table under the online board is headed "On this device — your best Daily runs of every day" (it lists every day's runs, not only today's).

## [1.14.0] — 2026-12-17 — Depth & Feedback: lighting depth, readable hazards, pickup chains, speed streaks, earlier sectors, iPhone home screen

The first release of the owner's refinement directive, which follows a written review of the owner's iPhone play (graphics 6.5/10; suggestions: more lighting and detail, more variety with distance, more satisfying pickups, a stronger sense of speed, clearer hazards, a home-screen app). Everything here is presentation: courses, physics, scoring, replays, ranked verification and saves are unchanged (the replay and score goldens pass untouched). Baseline, acceptance criteria and evidence are in PRODUCT_BACKLOG.md.

### Added
- **Lighting depth (A1):** track tiles are shaded like slightly raised panels (darker toward their seams); the ball lights the track and obstacles around it in its own glow colour; glowing track edges carry further through the fog than the surface, so the track's outline reads further ahead; obstacles get a rim of hazard glow where they turn away from the camera. Off on Ultra Low, which keeps the plain look.
- **Pickup chains (C1):** shards taken within 1.5 s of each other form a chain: the chime climbs a pentatonic scale, the pop-up counts the chain ("Shard ×3 +25"), and a glow ring pulses out from the ball (smaller and shorter with reduced motion; none with particles off). Exactly one effect per shard (tested); cleared when a run starts.
- **Speed streaks (C2):** thin lines rush past the camera above about 170 km/h, more and longer with speed, kept away from the track in the middle of the view. Only during play (gone at once on results, pause and menus); off with reduced motion, on Ultra Low and with particles off.
- **iPhone / iPad home screen (E1):** the page declares itself a full-screen home-screen web app (dark translucent status bar; the layout already pads the notch and home indicator). On iPhone/iPad Safari, Settings → Data → Offline & install explains Share → "Add to Home Screen" and how to carry progress over (iOS gives the home-screen app its own storage). Installed, it says so instead. No fullscreen button is offered on iPhone, as before.

### Changed
- **Hazard visibility (D1):** warning diamonds are drawn in the theme's warning colour unless its second hazard colour or edge colour contrasts clearly better (≥ 1.25×, by luminance) against fog, skyline and track at once; that changes 22 of the 50 presets (dark skies, where navy or dark diamonds nearly vanished against the skyline) and never lowers contrast (unit test over every preset). Facets are shaded so the shape reads, and hazard outlines carry through fog. These apply on every preset, Ultra Low included (no extra cost). A custom theme's warning colour can be overridden the same way.
- **Biome sectors (B1):** the first change of scenery now comes at 0.7–0.95 km (was 1.5–2.5 km) and later ones every 1.1–1.8 km, so a typical 2 km run passes through two or three places. Still seeded per course and presentation only. "Sightseer" and "World Tour" (biomes discovered) come sooner as a result.

### Fixed before release (regression pass BY, game-core reviewer)
- **P2:** the first version of the diamond lift worked in the shader from the warning colour's darkness alone and made diamonds *harder* to see on the default and on light themes (reviewer's measurements: Whiteout 11.5:1 → 1.65:1 against fog); replaced by the contrast-based choice above.
- **P3:** streaks kept streaming behind the results of a run that ended alive, carried into the next run, and vanished for one frame at every origin shift (they were placed with the previous frame's camera); a practice checkpoint restore did not end a shard chain.

### Fixed before release (regression pass BY, UI / online reviewer; the online board is still off)
- **P2 (latent, online):** a Daily run left waiting after a failed send (no network, timeout, 429, 5xx) was only retried on a page load, another run or a tab event, so a player who left the results screen open could miss the day's window. The client now retries by itself when the wait ends (tested with real timers; fails without the fix).
- **P3:** the Add to Home Screen hint appeared in Chrome/Firefox on iOS, in in-app browsers, inside embeds and in the one-file copy; it now shows in Safari itself only. Element fullscreen in an ordinary tab no longer counts as "installed".
- **P3 (latent, online):** a tab that missed another tab's token refresh adopts the stored session instead of refreshing with a used token; the account look-up keeps retrying (every 2 min) after three quick tries; the default-name forms are refused in the game with a clear message, as the server does; the local mock's default names match the server's form.
- **P3:** "Swipe down in the air to fast-fall" in the touch hints. Docs: the online data model (scores table private since 1.13.3), the unverified free-plan CPU limit, the linter warning on the board view, and the shared `github.io` origin for tokens and saves.

### Measured (container, headless Chromium with SwiftShader software rendering; relative only, not a device frame rate)
- `tests/abbench.js` v1.13.3 → v1.14.0, three runs: B/A 1.089, 1.040, 1.040 (median +4 %; this bench includes software GPU time).
- `tools/shots.js` (new): seeded Classic run, Medium preset, phone 390×844 @2x and desktop 1280×720 at 0 / 600 / 2,000 / 5,000 m: JS per frame 0.3–1.0 ms median (baseline 0.3–0.6), draw calls 14–18 (24 at most for the 0.35 s of a pickup ring; baseline 13–16), heap 10–12 MB (11–13).

### Tests
- Unit (86, was 84): the first sector change comes before 1,000 m on 60 seeds; later stretches 1.1–1.8 km.
- Unit: every preset's diamond colour contrasts at least as well as its warning colour.
- Browser (102, was 99): the lighting switch per preset (off on Ultra Low), the ball light follows the ball; one effect, pop-up and sound per shard, rings cleared on restart, a checkpoint ends the chain; streaks only at speed, never with reduced motion or on Ultra Low, never behind results, not carried into a new run.
- Online client (40, was 37): a failed send is retried by itself after its wait (no network, 503, 429).
- Deploy (12, was 10): no hint in Chrome on iOS, an in-app browser, an embed or the one-file copy, and element fullscreen is not "installed"; iPhone Safari (emulated user agent in Chromium, not a real iPhone): home-screen meta, the Add to Home Screen hint, no fullscreen button, hint replaced once installed; progress survives the offline reload and the service worker never touches saved progress.
- Not verified: real iPhone / Android devices (frame rate, the home-screen app, the look on an OLED screen).

## [1.13.3] — 2026-12-17 — Pass BX fixes: no request loop between tabs, phone board, touch id reuse

Fixes from regression pass BX, the first with two reviewers who together read all of `src/` and `server/` in full. No defect of P2 or worse was found in the game as shipped; the online board is still off. Desktop controls, physics, scoring and ranked-run verification are unchanged.

### Fixed
- **BX a-1 (P3, touch): a finger that reused a lifted finger's identifier could get the steering back.** Browsers (notably Android) reuse touch ids. After a second thumb took the steering by a slide and jumped quickly, the steering went back to "the finger it took it from" by id, which could now be a new finger that had never steered. Each touch now carries its own serial number, and the steering goes back only to the very same touch.
- **BX b-1 (P2, latent): two open tabs sent requests endlessly while the server answered "too many" or the network was down.** Each tab's save set the other tab off, with no wait in between (34 requests in 10 s in the reviewer's test). A run that could not be sent now waits before the next try (30 s, doubling, up to 30 min), and a tab reacts to another tab's write only when it brings news (a sign-in, or a run it has not seen). When the network comes back, waiting runs are sent at once.
- **BX b-2 (P3, latent): on phones the online board hid the Score column off to the side.** Long names are cut short and distance and time are hidden below 560 px wide.
- **BX b-3 (P3, latent):** the one-tab send lease outlasts the longest possible send (five request timeouts).
- **BX b-5 (P3, latent):** the standalone one-file copy opened from disk leaves online play out (a sign-in link cannot return to a file).
- **BX b-6 (P3, latent):** "Save name" right after sign-in says to wait instead of failing.
- **BX b-7 (P3, latent, privacy):** the public board no longer shows account ids, and the scores table (review flags, input hashes, versions) and other players' profiles are no longer readable; the board view is the one public window and shows names, scores, distance, time and dates only. "(you)" is marked by your (unique) name.
- **BX b-8 (P3, latent):** a recording with no steps is refused.
- The Daily results' online line stays next to Retry, above notifications, on landscape phones.
- **BX b-4 (docs):** the Daily window (about 52 hours, so every time zone gets its whole day) and the fact that a future course can be rehearsed (its seed is public) are now stated in ONLINE_LEADERBOARD.md. The README names the key type that was tested.
- `tests/layout.js` measured notifications 60 ms into their 0.32 s slide-in, so whether one counted as off screen depended on machine load (failed once at 667×375 during this release's run; reproduced by freezing them mid-slide). Notifications are now measured where they settle.
- `tests/supabase-sql.sh` counted a check that came out NULL as neither passed nor failed; it now counts it as failed (one check, "rename own profile only", needed rewriting because players can no longer see each other's profiles).

### Tests
- `tests/fingers.js` (11, was 10): BX a-1 (fails on v1.13.2).
- `tests/onlineclient.js` (37, was 34): two tabs with real timers against a server answering 429, then with no network: one or two requests, then a wait (v1.13.2's client made 10 and 40 in 4 s).
- `tests/online.js` (35, was 33), `tests/supabase-sql.sh` (28, was 24): no account ids on the board, profiles and the scores table not public.
- `tests/verify.js` (30, was 29): an empty recording is refused.
- Browser: the online board at 375 px keeps the Score column in view with 20-character names (fails on v1.13.2).
- Not verified: a live Supabase project, real phones.

## [1.13.2] — 2026-12-17 — Pass BW fixes: sign-in link marker, one sending tab, rate limit under load

Fixes from regression pass BW (on v1.13.1). The online board is still off (empty `ONLINE_CONFIG`); every code fix below only matters once it is set up. Desktop controls, touch, physics, scoring and ranked-run verification are unchanged.

### Fixed (latent until the board is set up)
- **F1 (P3): the BV8 sign-in-link check was incomplete.** After a sign-in the "link asked for" marker was written back by the next save, so for a day any link, someone else's included, was accepted again. The marker now stays cleared once used, and sign-out clears it too.
- **F2 (P3): two open tabs sent the same queued run twice** (each costing a rate-limit slot and a server re-play). One tab at a time sends, under a short lease in localStorage.
- **F3 (P3): another tab's write during a send reset the run's server-error count**, so the BV6 give-up never came. The count is kept on the stored entry.
- **F4 (P3): a tab whose session refresh was refused, or that signed out, erased a newer session another tab had just stored.** It now adopts that session instead.
- **F5 (P3): a refresh that only failed (timeout, server error) signed the player out.** The session is now kept; only a refused refresh signs out.
- **F6 (P3): a modified client could avoid the review flag by leaving out its score claim.** A missing claim is now flagged (the score is still the server's own).
- **F7 (P3): parallel requests could pass the 30-an-hour limit together.** The limit check now takes a per-player lock; the SQL test shows 46 of 60 parallel requests passing without it and exactly 30 with it.
- **F8 (docs, owner step):** `server/supabase/README.md` now says to turn on CAPTCHA protection or custom SMTP before announcing the board: with the public key anyone can ask for sign-in e-mails and use up the project's mail limit.
- **F9 (docs):** the bot limit is now stated in the game (Settings → Online), as the design said; the sync description matches what is fetched.
- The Settings → Online panel now shows a name found after sign-in and the number of waiting runs without being reopened.
- Tests: `tests/onlineclient.js` and `tests/supabase.js` now fail if they stop before the end (an awaited request that never answered made Node exit quietly with code 0).

### Tests
- `tests/onlineclient.js` (34 checks, was 22): F1–F5, each confirmed to fail with its fix removed.
- `tests/supabase-sql.sh` (24 checks, was 23): the rate limit under 60 parallel requests (F7).
- `tests/verify.js`: a missing claim is flagged (F6).
- Not verified: a live Supabase project, real phones.

## [1.13.1] — 2026-12-17 — Pass BV fixes: online test switch local-only, sign-in kept across tabs

Fixes from regression pass BV, the first review to cover the online leaderboard. The board is still off (empty `ONLINE_CONFIG`), so most of these matter only once the owner sets it up. Desktop controls, touch, physics, scoring and ranked-run verification are unchanged.

### Fixed
- **BV1 (P2): `?online=local` turned the online features on in the published game.** The test switch pointed the page at a mock server on the player's own computer (`http://localhost:8787`), showed the Online tab and the board, and kept the run's inputs in localStorage, while the docs said nothing online happens until set up. It now works only on a page opened from a file or from localhost; on the published site the game stays fully offline.
- **BV2 (P2, latent): a second tab erased the sign-in.** The sign-in link usually opens a new tab; the older tab's next write (finishing a Daily run) stored "signed out" over it. Tabs now follow each other's sign-in and sign-out, and a tab's write keeps a session another tab stored since.
- **BV3 (P3, latent): a queued run was sent by whoever signed in next on the device**, and the last player's rank line stayed after sign-out. Each queued run keeps its account and is sent only by it (a run played signed out is sent by whoever signs in, as before); sign-out clears the results lines.
- **BV4 (P3, latent): a taken default name blocked a sign-up.** The default `Player-XXXXXXXX` falls back to a longer form on a clash, and players cannot rename themselves to either form.
- **BV5 (P3, latent): database grants.** Players had TRUNCATE (which ignores row-level security) and other unused rights on the profiles table and the board view, and sign-up times were public. The migration now grants exactly what the game uses.
- **BV6 (P3, latent): a run the server keeps failing on was retried for ever.** After four server errors it is given up and the results line says so. Verifier CPU time was measured under Deno (see `server/supabase/README.md`).
- **BV8 (P3, latent): any sign-in link was accepted, and error text from the address was shown.** Only a link this browser asked for in the last day is taken; errors show a fixed message.
- **BV9 (P3): pop-ups outlived their run** (a "Go!" from the last run over the next countdown). They are cleared when a run starts and when the HUD closes.
- **BV10, BV11 (P3, latent):** the Edge Function stops reading a request body as soon as it passes the size cap (also without a Content-Length); refused submissions no longer grow the rate-limit log.
- **BV7 (docs):** the online docs said the code loads lazily, inputs are compressed, the version is checked and sign-in is on the Daily card or results screen; they now describe what the game does.
- The CI-only failure of the keyboard jump check (v1.12.57–v1.13.0) was a test fault, fixed in the v1.13.0 commit series (see 1.13.0).

### Tests
- New `tests/onlineclient.js` (22 checks): the real online client in Node against the mock, with two tabs sharing one storage: BV1, BV2, BV3, BV6, BV8. It fails on v1.13.0's client.
- `tests/supabase-sql.sh` (23 checks, was 17): BV4 (reserved names, a natural default-name clash), BV5 (no TRUNCATE, private sign-up time, read-only board view), BV11.
- Browser: pop-ups cleared on quit and on a new run (BV9; fails on v1.13.0).
- Not verified: a live Supabase project, real phones.

## [1.13.0] — 2026-12-17 — Online Daily leaderboard, built in and off until set up

The optional online Daily Challenge leaderboard (ONLINE_LEADERBOARD.md, phases 3–4) is now part of the game. **It is off**: it stays hidden and makes no network request until the owner creates the free Supabase project and fills in its two public values (`server/supabase/README.md`). Nothing has been created, bought or activated. With it off, the game is exactly as before: no account, no server, fully offline.

### Added (inactive until the owner's setup)
- **Client** (`src/online.js`): sign-in by an e-mail link, a display name, submission of a finished ranked Daily run's recorded inputs, an offline queue in localStorage (that day's board only), the online board on the Leaderboards → Daily tab, a status line on the Daily results, an Online tab in Settings (sign out, delete account). Every failure falls back silently to offline. Playing never needs an account.
- **Server** (`server/`): the verifier re-plays each recording with the game's own code and keeps **its own** score; request handlers with a body-size cap and a rate limit (30 submissions an hour per account); a local mock backend (`server/mock.js`) with the same API for tests.
- **Supabase package** (`server/supabase/`): SQL migration (profiles, daily scores, submission log, public board view, row-level security: players can read boards and rename themselves, never write scores), Edge Functions `submit-daily` and `delete-account`, generated `game.mjs` (the game's logic, built from `src/` by `tools/build-server.js`), CLI config, and the owner's steps.

### Anti-cheat as implemented
- The server computes the score from the inputs; the client's claim is only compared (a mismatch is kept but flagged).
- The day must be open somewhere on Earth (UTC−12 … UTC+14, plus a 2-hour grace period); the course generation must match; the recording's size and format are bounded; a run still going when the recording filled up is refused.
- **Not implemented:** the "bot-perfect corridor" plausibility check from the design. Re-simulation stops forged scores; it cannot tell a perfect bot's inputs from a player's (stated in ONLINE_LEADERBOARD.md).

### Tests
- `tests/online.js` (33 checks): the client against the mock (sign-in link, name, submit, queue and flush, board, unreachable service, sign-out, account deletion).
- `tests/supabase.js` (26 (24 without Deno) checks): the packaged Edge Function logic (Node; Deno when available).
- `tests/supabase-sql.sh` (17 checks): the migration and its security rules against a local PostgreSQL 16.
- Browser: the online flow end to end against the mock (sign in, a Daily run submitted and ranked, offline queue).
- Not verified: a live Supabase project (none exists), its Edge Function CPU limit, its e-mail delivery, and real phones.

### Fixed (tests)
- The CI-only failure of the keyboard jump check (v1.12.57–v1.12.59): the check switched manual jumping off and on in the saved settings without applying them. On a slow runner the automatic quality step applies the settings in between, so the run kept jumping switched off. The check now applies each change, as the Settings screen does, and asserts that jumping is back on. A test-only fault: in the game, every settings change is applied at once. Reproduced locally by forcing that step, which gave CI's exact failure.

## [1.12.59] — 2026-12-17 — Long pop-ups wrap; pop-ups avoid the combo counter

Fixes found through CI (v1.12.58 and the v1.13.0 branch). Desktop controls, physics, scoring and ranked-run verification are unchanged.

### Fixed
- **(P3, mobile) A long pop-up ran off a narrow phone's screen with large text** (320×568, 150 % text: 346 px wide). Pop-ups now wrap within the screen.
- **(P3, mobile) Pop-ups could reach the combo counter** at 320×568 with a large HUD (CI's fonts; 138×17 px overlap). The combo counter is now among what pop-ups keep clear of, with the speedometer and notifications.

### Tests
- Layout (730 checks): longer pop-ups with a large HUD (v1.12.58 fails it at 320×568: two pop-ups off screen).
- Browser: the keyboard fast-fall check retries a flight that has not landed after 15 s of game time and logs diagnostics (distance moved, height, errors). It failed on the v1.13.0 branch's CI with the sphere airborne at h 1.99. Not reproduced: 9,238 headless jumps in invincible Classic runs with varied timing and fast fall all landed within 171 steps (1.4 s), so it is being watched rather than called fixed.
- Emulated in Chromium only; no real iPhone or Android device tested.

## [1.12.58] — 2026-12-17 — Results fit short landscape phones with large text

A layout fix found through a CI failure on the leaderboard branch (the same layout is on `main`). Desktop controls, physics, scoring and ranked-run verification are unchanged.

### Fixed
- **(P3, mobile) On a short landscape phone with large text, Retry could fall below the fold on the results screen, and a long score with a new-best tag scrolled sideways on portrait phones.** At 568×320 with 150 % text Retry ended 3 px from the bottom edge, so a wrapped line pushed it off (seen on CI); with an 8-digit score and the new-best tag the results were 590 px wide on a 375 px screen. The score now scales with the screen's width (and height in short views), and short views use a smaller title and a regular-size Retry. Worst case measured: Retry ends at 292 of 320 px.
- **(P3) On a tablet (and windows up to 900 px wide), a notification over the results or pause screen could cover part of a long score with large text:** there notifications now also go inside the panel, under Retry on results and at the top of pause, as on phones (the main menu keeps them floating above 560 px).

### Tests
- Layout (715 checks): results with 150 % text, an 8-digit new best and a long previous-best line: Retry on screen without scrolling, no sideways scrolling. v1.12.57's style.css fails it (Retry at 262–336 px at 568×320; 590 px wide at 375×667).
- Browser: the keyboard fast-fall check resumes the run before its jump press and presses once more if no jump was made (v1.12.57 CI failed it once; not reproduced locally, most likely a headless focus pause).
- Emulated in Chromium only; no real iPhone or Android device tested.

## [1.12.57] — 2026-12-17 — Two-thumb hand-back, pop-up placement, results notifications (pass BU, clean)

**Regression pass BU (on v1.12.56) was clean**: its fresh-clone suite passed in full and its independent review found no P0–P2. Clean-pass count: 1 of the 2 needed before v2.0.0 (on code without the leaderboard, which is still on its branch; v2.0.0 needs both passes on code that includes it). Its P3 findings are fixed here. Desktop controls, physics, scoring and ranked-run verification are unchanged.

### Fixed
- **BU1 (P3, touch): a quick jump by the older thumb could hand the steering to a newer thumb that never steered** (both thumbs down at "Go!", then an immediate jump pulled the sphere toward the resting thumb). A finger that jumps right after taking the steering now hands it back only to the finger it took it from, if that finger is still down.
- **BU2 (P3, mobile landscape): pop-ups were pushed below any notification, even one beside them, and could leave the screen or meet the speedometer** (measured before their scale-in). They now move only for notifications they would meet, are measured at their final size with their rise, try their place / below the speedometer / the usual place in turn, drop the oldest when needed, and never run off the screen. In a 320 px tall view with a large HUD and text, while a notification shows, there can be no room at all: the pop-up is then not shown (its points still count).
- **BU3 (P3, mobile): results notifications followed the player into the main menu and stayed there.** Notifications in a panel are kept only when the same screen is shown again.

### Known (design, not changed)
- **BU4:** a thumb that slides sideways right after its jump, without moving back down, takes the steering once its swipe's return has ended (after a 190 px slide in the reviewer's probe), not at once.

### Tests
- `tests/fingers.js`: 10 checks (was 6): the hand-back goes only to the previous steering finger (two and three fingers), lifting the steering finger hands over, swipe down only fast-falls in the air and ends on landing.
- Layout (700 checks): the checks' pop-ups now stay, frozen at full size, until measured (they faded and were removed after 1.15 s, so pop-up checks measured nothing); every pop-up on screen and clear of the speedometer; a busy run (a notification and four pop-ups); results notifications not carried into the menu.
- Mutation checks: v1.12.56 input.js fails 2 finger tests; v1.12.56 ui.js fails the results-to-menu check (3 notifications carried) and the 568×320 large-HUD check (a pop-up under the speedometer).
- Emulated in Chromium only; no real iPhone or Android device tested.

## [1.12.56] — 2026-12-17 — Phone menu notifications under Play, second-thumb steering after a jump (pass BT)

Fixes from independent regression pass BT (on v1.12.55). Desktop controls, physics, scoring and ranked-run verification are unchanged.

### Fixed
- **BT1 (P2, mobile; a v1.12.55 regression): on a phone's main menu notifications sat below the fold, and showing the menu again threw them away** ("Save recovered", "Storage off", "Shared course … press Play" from a shared link were lost). They now sit right under Play, seen without scrolling and never pushing Play down, and notifications in a panel move into the next screen's panel when it has one.
- **BT2 (P3, touch): a second thumb that took the steering and jumped within 0.32 s of touching down could not steer again while the first thumb stayed down.** It can take over again by a clear sideways slide, as other swiping fingers can (resting alone does not).
- **BT3 (P3): the HUD named the mode twice in a first Daily or Weekly run** (no best yet): the best line is empty there.
- **BT4 (P3): on a touchscreen laptop the tutorial showed only touch gestures:** devices with a keyboard or mouse get the keys, plus the gesture where there is a touchscreen.
- **BT6 (P2, mobile; found while chasing a flaky check): a reload just after leaving a run could switch the back guard off for the rest of the visit, or take the page away.** A back asked for before the reload could still arrive afterwards; the start-up release then added a second back (the page left), or a release whose back was dropped left the guard switched off (a later run's back gesture left the page). Reproduced in emulated Chromium under 6× CPU throttling; the start-up release now marks the entry without navigating, and a release whose back never happens is forgotten after three 1 s timer hops with the entry still current (event-loop progress, not wall time: a busy page delivers the popstate late, and a wall-clock expiry sent a second back that left the page — caught by the browser suite before release). Trade-off: after a reload mid-run the first back on the menu lands on that entry and the next leaves (was: the first leaves).
- **BT7 (P3): in a short landscape view with a large HUD, a wide pop-up could touch the speedometer** (seen on CI). Pop-ups now move below the speedometer when it is above them and they fit there; otherwise the oldest go.
- HUD pause button: also pauses on the lift of a touch, as a browser may make no click of a tap while another finger is down (reported by pass BT as unconfirmed; not reproduced: emulation cannot lift one finger alone).

### Tests
- New `tests/fingers.js` (6 checks): the gesture state machine of `src/input.js` on a fake clock — steering, swipes, diagonals and two-thumb hand-overs (BT2). In run-all and CI.
- Layout: on the phone menu, notifications are on screen without scrolling and Play stays on screen; notifications survive the menu being shown again; the audit's notification-count option now reaches the page (it was dropped, so a check could pass vacuously) (670 checks).
- Browser: after a reload mid-run the page stays, the entry is released, and the next run is guarded again (checked after any late back has arrived); a busy page (a 3 s synchronous frame) never sends a second back. Layout: wide pop-ups with a large HUD.
- Mutation checks: v1.12.55 input.js fails 2 finger tests; v1.12.55 ui.js fails both menu checks (notifications at 945–1266 px on 375×667; 0 of 3 left after a re-show).
- Emulated in Chromium only; no real iPhone or Android device tested.

## [1.12.55] — 2026-12-17 — Retry above the fold, notifications on the phone menu (pass BS)

Fixes from independent regression pass BS (on v1.12.54). Desktop controls, physics, scoring and ranked-run verification are unchanged.

### Fixed
- **BS1 (P2, mobile; a v1.12.54 regression): on landscape phones the notifications inside the results panel pushed Retry below the fold** (every first run adds two). On the results screen they now sit under Retry / Same seed / Menu.
- **BS2 (P3, mobile): a notification on the phone main menu covered the logo, Play and Game modes:** on a phone's main menu notifications go inside the menu panel, under Play and the stats.
- **BS3 (P3): a notification arriving after a pop-up could cover it:** pop-ups are placed again when a notification arrives.
- Test: the BR2 reload check waits for the history traversal instead of a fixed 500 ms (it failed under load in the pass BS fresh-clone suite).

### Known (design, not changed)
- **BS4:** in a run on a phone only the newest notification shows; notifications shown in the pause panel are not shown again after Resume; turning the phone while results or pause are open does not move notifications between the panel and the floating stack.

### Tests
- Layout: on the results screen Retry is on screen without scrolling (with three notifications); notifications on the main menu never cover the logo or a button (640 checks).
- Mutation check: v1.12.54 ui.js fails both (Retry at 515–589 px on 844×390, 682–755 px on 375×667; notifications over the logo and Play).
- Emulated in Chromium only; no real iPhone or Android device tested.

## [1.12.54] — 2026-12-17 — Back during a crash, notifications in phone panels (pass BR)

Fixes from independent regression pass BR (on v1.12.53). Desktop controls, physics, scoring and ranked-run verification are unchanged.

### Fixed
- **BR1 (P2, touch; a v1.12.53 regression): a back gesture during the crash animation threw the run away unrecorded** (record, ghost, XP, achievements and the Daily attempt). A back while the sphere's death plays now keeps the run guarded; it finishes and its results show as usual.
- **BR2 (P3): after a reload mid-run, one back press on the menu did nothing:** the run's history entry is taken back at start-up.
- **BR3 (P3, touch): when the steering finger lifted with two other fingers down, the older one took the steering from the newer one 0.16 s later:** the hand-over now settles older pending fingers.
- **BR4 (P3): on phones that report hover, keyboard labels and key tables still showed:** they are hidden on any device with a coarse pointer and no fine pointer, as touch-only detection already decided.
- **BR5 (P3, mobile): on phone results and pause screens, notifications at the bottom covered Same seed, Menu, Main menu and the stat tiles:** on those screens notifications now sit inside the panel, at its top, in the flow, and stay until the screen closes (also on 320 × 568, so BQ7-n is resolved).
- **BR6 (P3, mobile): in-run notifications covered "Go!" and bonus pop-ups:** in a run a phone shows only the newest notification, and pop-ups start below any notification showing.
- **BR7 (P3): the studio colour lock button was 36 px on touch screens:** 44 px.
- **The countdown overlapped the score lines on short landscape phones at large HUD scales** (BP3 was incomplete: the layout check had been passing because the countdown finished before it looked; pass BR's fresh-clone suite caught it): the digit and the hint are sized from the room between the top bar and the speedometer, and with no room at all (568 × 320 at 160 % HUD) the hint steps aside. The layout checks now hold the countdown while they look.

### Tests
- Browser: a back during the crash animation keeps the run (it counts and its results show); notifications inside the phone results panel; a reload mid-run releases the history entry; a lift with two pending fingers.
- Layout: three notifications plus pop-ups in a run at 160 % HUD and on the results screen; floating notifications never cover any button, headline, score, countdown or pop-up; lock buttons need 44 px (625 checks).
- Mutation checks: v1.12.53 main.js loses the crashed run on back (runs +0, menu shown); v1.12.53 input.js fails the two-pending-fingers lift.
- Emulated in Chromium only; no real iPhone or Android device tested.

## [1.12.53] — 2026-12-17 — Back gesture, multi-finger steering, notifications (pass BQ)

Fixes from independent regression pass BQ (on v1.12.52). Desktop controls, physics, scoring and ranked-run verification are unchanged.

### Fixed
- **BQ1 (P2, touch): after a back gesture on the pause screen, the next back in the resumed run left the page.** A back on the pause screen keeps the run paused and guarded, and Resume (or a checkpoint restore) guards the run again.
- **BQ2 (P3): one back press did nothing after a run.** On the results screen back now goes to the main menu (as the app's own back); leaving a run for the menu takes its history entry back, so the next back leaves the page at once.
- **BQ3 (P3, touch): with three fingers, an older resting finger took the steering from a newer one that slid.** A finger that takes the steering settles every finger that touched down before it.
- **BQ4 (P3, touch): a second thumb that had swiped could never steer while the first stayed down.** Once its swipe and return are over, a clear sideways slide (twice the takeover distance) takes the steering. A resting finger sends no events, so a rest now ends a swipe's return at the next move.
- **BQ5 (P3, touch): a pending finger whose last move was a slow drift never took over by resting:** a stroke is stale after 0.16 s without moves.
- **BQ7 (P3, mobile): notifications covered the score during runs and the headline on the results screen:** in a run they sit below the HUD's measured top bar; on the results and pause screens of a phone they sit at the bottom. Small studio buttons (undo / redo) are at least 44 px wide on touch screens.

### Known (not changed)
- **BQ6 (owner decision pending): a second finger that touches down while another steers takes the steering after 0.16 s (or at once when it slides),** not instantly: this is what keeps a jump swipe by the other thumb from pulling the sphere (BP1). One-finger retargeting is immediate.
- **BQ7-n:** on 320 × 568-class screens a notification on the results screen may sit over part of Retry for its 4 s (it takes no taps).

### Tests
- Browser: back on the pause screen, after Resume and on the results screen; three fingers, a swiped thumb sliding and a drift at rest; the two-thumb jump check no longer depends on CI frame timing (it failed on the v1.12.52 runners).
- Layout: notifications during a run at 160 % HUD and on the results screen, and every in-game notification, never cover the score, a headline, the countdown, the main button or the pause button (625 checks).
- Mutation checks: v1.12.52 input.js fails all three multi-finger checks; v1.12.52 main.js leaves the page in the back test; v1.12.52 ui.js / style.css fail the notification checks.
- Emulated in Chromium only; no real iPhone or Android device tested; Chrome's history-manipulation intervention on real Android is unverified.

## [1.12.52] — 2026-12-17 — Two-thumb jumps, back gesture, countdown layout (pass BP)

Fixes from independent regression pass BP (on v1.12.51). Desktop controls, physics, scoring and ranked-run verification are unchanged.

### Fixed
- **BP1 (P2, touch): a jump swipe with a second thumb pulled the sphere 1.8–3.4 m toward that thumb.** A finger that touches down while another finger steers is now *pending*: it takes the steering only once it slides sideways or rests for 0.16 s without a vertical stroke, and a pending finger that swipes stays a swipe finger. One thumb steers while the other swipes to jump, and the sphere stays on the steering thumb's line. One-finger play is unchanged (a new touch is a new target at once).
- **BP2 (P2 risk, touch): system back gestures could leave the page mid-run.** On touch-only devices a run adds one history entry (the URL is unchanged); a back gesture (Android gesture navigation, an iOS edge swipe) pauses the run instead of leaving. Not in embeds, not on computers. The iOS home gesture cannot be intercepted by a page (the run pauses when the page is hidden, as before).
- **BP3 (P3): the countdown and its touch hint overlapped the score lines on short landscape phones,** and at large HUD scales the pop-ups ("Go!", bonuses) overlapped the score block: the countdown now sits between the HUD's measured top bar and the speedometer, and pop-ups start below the top bar.
- **BP4 (P3): the mode line's ellipsis cut off the ghost gap** ("Ghost: 31 m ah…"): the gap comes first and never shrinks; the mode name after it is cut short instead, and where even the gap is wider than the line (320 px at 160 % HUD) it wraps.
- **BP5 (P3, touch): coming down from a high jump, the sphere could be steered into a raised lane's side face:** in the air the touch window judges a tile beside the sphere from the height the sphere will have when it gets there.
- **BP6 (P3): a phone or tablet reporting hover was treated as a computer** (buttons and the On-screen buttons option could appear): touch-only now also means a coarse pointer with no fine pointer at all; a tablet with a trackpad keeps the computer options.

### Tests
- Browser: two thumbs (B swipes up while A holds) jump with the aim never leaving thumb A; touch-only detection for four pointer profiles; a back gesture during a run pauses it and stays on the page. The steer-and-jump check (which failed on the v1.12.50/51 CI runners) now runs on a flat Practice straight, aims at the far side and allows for slow frames.
- Layout: the countdown is checked with the HUD filled in, plus Daily countdowns at default and 160 % HUD and pop-ups over a large Time Trial HUD; the ghost gap must be fully visible on every HUD view (595 checks).
- touchsim: terraces with hops at 55/80 u/s, 60/30 fps (v1.12.51 crashed 5 of 32 runs into side faces; now 0).
- Mutation checks: v1.12.51 input.js fails the two-thumb check (the aim left thumb A on 1–3 frames, 0.37–1.07 m sideways); v1.12.51 ui.js/style.css fail the ghost-gap and pop-up layout checks at several phone sizes; v1.12.51 render.js fails the new touchsim test.
- Emulated in Chromium only; no real iPhone or Android device tested.

### Known (not changed)
- BP7: on phones the speedometer and combo sit in the bottom corners, where a steering thumb may rest (design choice since the buttons were removed in 1.12.51).

## [1.12.51] — 2026-12-17 — Mobile controls: touch only, no on-screen buttons

Owner request: phones and tablets play by touch alone. Desktop keyboard, mouse arrows, gamepad, physics, scoring and ranked-run verification are unchanged.

### Changed
- **No on-screen gameplay buttons on touch-only devices (phones and tablets):** the ◀ ▶ steering arrows and the ▲ jump / ▼ fast-fall buttons never appear there, whatever was saved; the **On-screen buttons** setting is not offered there (the saved choice is kept and still applies on computers, including touchscreen laptops). Pause and the menus' buttons stay.
- **Touch only:** put a finger anywhere on the playfield and slide it — the sphere follows the finger's horizontal position; swipe up anywhere to jump while steering carries on (the steering target is held during the swipe, and a second finger can steer while another swipes); swipe down in the air to fast-fall. Browser scrolling, zooming and text selection stay blocked during play (as before).
- **Screen space:** with the buttons gone, the speedometer and combo return to the bottom corners on phones, so nothing sits under the score; on narrow screens the combo moves above the speedometer if they would meet, and on a very short screen at a large HUD scale the HUD steps down in size.
- **Instructions:** the tutorial, the countdown hint, Settings → Controls (Manual jump, Fast fall) and How to play describe finger-following and swipes only on touch-only devices.

### Fixed
- **The main menu could scroll sideways on a 320 px phone at 150 % text size** (the logo word was wider than its column with CI's fonts; v1.12.50's CI layout run failed on it): the phone logo is capped by the screen width, and the stat tiles and version line wrap.

### Tests
- Browser: on an emulated phone no gameplay button appears for any saved button choice or jump setting (also after a settings change while paused), the setting is not offered, the pause button stays at least 44 px, a tap where the jump button was does not jump; in all three phone profiles a swipe up by the steering finger jumps once while the sphere keeps travelling to the finger's target in the air.
- Layout: no gameplay buttons on touch-only devices in every HUD view.
- Mutation check: the v1.12.50 ui.js fails the new layout check (jump and fast-fall buttons shown in every phone HUD view).
- Emulated in Chromium (iPhone and Android profiles, portrait and landscape); no real iPhone or Android device tested.

## [1.12.50] — 2026-12-17 — Phone HUD layout, touch steering at speed and in the air (pass BO)

Fixes what regression pass BO (an independent full review of `src/` on v1.12.49) found: three P2s and two P3s. Keyboard, gamepad, the clickable ◀ ▶ arrows, jumping, fast fall, ground physics and ranked-run verification are unchanged.

### Fixed (pass BO)
- **The in-run HUD text overlapped the score on portrait phones (BO3, P2):** the Daily / Weekly / Practice / Time Trial line ("Daily challenge · Ghost: 23 m behind") ran under the centred score. The HUD is now laid out from measurements whenever its text lengths, the screen, the HUD scale or the text size change: the mode / ghost line (and the Time Trial timer) moves under the score when it would meet it, long lines end with an ellipsis, the score shrinks to fit beside the pause button (off-centre if that is the only room), the speedometer and combo sit below whatever is above them (beside the score in landscape, smaller if needed), and on a screen too short for the chosen HUD scale above the touch buttons (a small phone in landscape at 160 %) the HUD steps down in size.
- **A finger beside an elevated lane could still crash the sphere into its front face at 72 u/s and above (BO1, P2, completes BN1):** at those speeds the clamp's look-ahead is longer than the raised block, so the lane looked open beyond it. A raised block across the sphere's own line between the sphere and the look-ahead point now keeps the target to its nearer side. Lethal Practice on elevated / terrace courses at 25–90 u/s, 60 and 30 fps: no wall deaths.
- **Touch steering was slow in the air (BO2, P2, since 1.12.43):** a retarget during a hop covered only about 73 % before landing, so hops on zigzags fell (185 falls in 539 hops at 60–90 u/s). The air gain now drops with the square root of the weaker air control, with extra damping: within 5 % in 0.85 s (1.54 s before), overshoot under 4 %; the same zigzag runs: 0 falls.
- **Large HUD scale and text size (BO4, P3):** the speedometer and combo moved with the HUD scale's measurements (above); the pause button keeps a 44 px target at small HUD scales; menu buttons at 150 % text switch to one column in landscape instead of spilling out; the results buttons wrap their labels only when a whole row is too narrow.
- **Developer panel on phones (BO5, P3):** it has its own close button, stays inside the safe area, has 44 px controls on touch screens, and no longer mentions the ` key there; the audio note says "first tap" on touch-only devices.

### Tests
- Touch sim: elevated / terrace lanes now at 25–90 u/s and at 30 fps; a new zigzag-hop run; falls into a hole between split lanes are now told apart by the geometry where the sphere left the surface, and tunnel courses count them too.
- Unit: air response time (within 5 % in 0.9 s).
- Layout: the HUD in Daily, Weekly, Practice and Time Trial with a ghost, a six-digit score and a combo; at 160 % HUD and 150 % text; the menu and results at 150 % text; the developer panel on a phone; the wording scan also catches "key press" and the ` key.
- Mutation check: the v1.12.49 clamp fails the faster raised-lane runs (78 and 90 u/s), the v1.12.49 controller fails the zigzag-hop run (2–24 falls per run) and the air response-time unit test, and the v1.12.49 ui.js / style.css fail the new layout checks (HUD in four modes and at large scales, the developer panel).
- CI: the job timeout is 45 minutes (the suite now takes about 25).
- Browser: the diagonal-stroke check waits out the swipe window between its two strokes (within it, the corner-to-end line is a real down swipe; it failed once on a loaded machine).
- All touch and phone results are emulated in Chromium; no real phone tested.

## [1.12.49] — 2026-12-17 — Touch steering beside raised lanes, low-sensitivity response, touch wording (pass BN)

Fixes what regression pass BN (an independent full review of `src/` on v1.12.48) found: two P2s and three P3s. Keyboard, gamepad, the clickable ◀ ▶ arrows, jumping, fast fall, physics and ranked-run verification are unchanged.

### Fixed (pass BN)
- **A finger on the raised side of a terrace or elevated lane could drive the sphere into the step's side face (BN1, P2, lethal modes, older than 1.12.48):** the edge clamp looks a little ahead of the sphere, so a lane that is raised beside it now but reachable further on counted as open floor. Raised tiles between the sphere and the look-ahead point are now treated as walls: the target stops at the step until the sphere can climb onto it. Lethal Practice on terrace and elevated courses at 25–60 u/s: no wall deaths (132 before over 33 configurations).
- **Low touch sensitivities responded more slowly after 1.12.48 (BN2, P2, regression from BM2):** the stronger damping now applies from touch sensitivity 1 up and fades out below it; 0.5 and 0.75 settle about 15 % sooner again (time to within 5 %: ≤0.59 s and ≤0.52 s), and edge-to-edge moves at 1 and above keep the 1.12.48 damping.
- **A hop started at the edge while the finger was held beside the track could land off a narrowing (BN3, P3):** in the air the clamp now looks ahead as far as the landing (about 0.8 s of travel, up to 40 m). Hopping every 0.8 s with the finger switching sides: 2–5 falls in 30 one-minute runs (8 before).
- **Keyboard wording on touch-only devices (BN4, P3):** the Practice checkpoint hint, the Manual jump and Fast fall setting descriptions, the How-to fast-fall line and the Data tab no longer mention keys on a phone or tablet.
- **The results screen's buttons could wrap their labels at narrow widths (BN5, P3).**

### Tests
- New `tests/touchsim.js` (logic only, about 10 s, in `run-all.sh` and CI): a finger switching sides in four modes and eleven tunnel-only courses, raised lanes in lethal Practice, low touch sensitivities across split lanes, and hops from the edge.
- Unit: low-sensitivity response time.
- Browser: the touch-mapping part adds raised lanes at 40 u/s and low touch sensitivity.
- Layout: a scan for keyboard wording on touch-only devices, the Practice pause and results screens, and the confirm dialog; the audit now checks the topmost screen.
- Mutation check: the v1.12.47 and v1.12.48 clamps and a clamp without the air look-ahead each fail touchsim (raised lanes and/or edge hops: 8–11 falls against a limit of 6), the old clamp fails the browser raised-lane run (4 wall deaths), constant ×1.5 damping fails the new unit test, and the old ui.js fails the layout wording scan (5 failures).
- All touch results are emulated in Chromium; no real phone tested.

## [1.12.48] — 2026-12-17 — Touch steering beside tunnel ramps, smoother large moves (pass BM)

Fixes what regression pass BM (an independent full review of `src/` on v1.12.46) found: one P2 and two P3s. Keyboard, gamepad, the clickable ◀ ▶ arrows, jumping, fast fall, physics and ranked-run verification are unchanged.

### Fixed (pass BM)
- **A finger beside the track could steer the sphere under a tunnel's side ramp and into the void (BM1, P2, lethal modes):** the edge clamp counted every tile in a row whatever its height, so once a side ramp (or a roof strip beside a tube) had risen above the sphere's lane, a target on that side lay under it with no floor. The clamp now only counts tiles the sphere can roll onto: each row's tiles must start at most a step above what the sphere could reach in the row before, starting from its own height. If the sphere is already below the track (falling beside it), the window still points back over the track instead of to the side. Finger switching sides every 1.7–2.5 s, 96 one-minute runs (Classic, Rooftop, Hardcore, Precision; invincible so every fall counts): 0 falls (12 before); the reported seed: no fall (fell after 1.2 s).
- **Large touch retargets overshot (BM2, P3):** moving the finger edge to edge overshot by up to 14 % on the ground. Stronger velocity feedback in the aim controller damps it to ≈1 % at sensitivity 1 (6.8 % at 2.5, was 24 %) with the same time to reach the target.
- **The share card showed the day it was shared, not the run's day (BM3, P3).**

### Tests
- Browser: a new touch-mapping part — the finger switches sides every 1.7 s in Classic (the reported seed) and six tunnel-only Practice courses, portrait and landscape: no falls.
- Unit: the aim-controller test adds 5 m (edge-to-edge) moves and 90 u/s, with tighter limits (3 % overshoot at sensitivity 1, 8 % at 2.5).
- Browser: the share card carries the run's own day.
- Mutation check: 3 mutants caught (old clamp: 2 falls in the new side-switching test; old ×0.3 damping fails the extended unit test; share card with today's date fails the share check).
- All touch results are emulated in Chromium; no real phone tested.

## [1.12.47] — 2026-12-17 — Mobile layout: iPhone menus, safe areas, touch-only labels

Fixes the responsive layout reported from a physical iPhone (main menu title and Play button cut off under the browser bar, Daily Challenge and Tip cards overlapping the menu panel, keyboard labels on a phone), then audits every screen at phone sizes. Desktop layout, visuals, animations, customisation, gameplay and ranked-run verification are unchanged.

### Fixed
- **Main menu on phones:** the menu was centred inside a box shorter than itself, so its top (logo, version, Play) was pushed above the screen where it could not be scrolled to, and a later CSS rule overrode the phone rule that should have hidden the desktop side cards, which then overlapped the panel. The menu now grows with its content and the whole screen scrolls; on phones the Daily challenge, Last run and Tip cards sit in one centred column below the menu, in normal flow. Short landscape screens start at the top.
- **iOS viewport:** no layout depends on `100vh` any more (on iOS it is taller than the visible area, which hid the bottom of the landscape menu behind the toolbar); the studio's preview row uses `dvh`.
- **Safe areas:** the Customisation studio (which fills the screen edge to edge) keeps its panel and hint clear of the notch, rounded corners and home indicator; the jump button stays inside the safe area in landscape.
- **Touch-only devices** (no mouse or trackpad): keyboard shortcut labels on the menu, the "Press Space or R" line on the results screen, the keyboard table in How to play and the key-rebinding table in Settings → Controls are hidden; the menu tip about fast fall uses touch wording. They all stay on desktop.
- **Fullscreen buttons** are left out where the browser has no Fullscreen API (iPhone Safari), instead of showing a button that could only fail.
- **Touch targets:** menu and pause buttons, text fields and drop-downs are at least 44 px tall on touch screens.
- The touch hint above the countdown wraps instead of pushing the screen sideways on narrow phones.
- Landscape phones: a wider results panel keeps its stat columns readable; the studio title fits beside its buttons.
- Menus scroll vertically by touch without chaining into the page; double-tap zoom is off on buttons; gameplay still blocks page scrolling.

### Tests
- New `tests/layout.js` (in `run-all.sh` and CI): every screen, menu, settings tab, mode options, tutorial, studio, error, countdown, in-run HUD, pause and results at 375×667, 390×844, 393×852, 402×874, 430×932 and 320×568 in portrait and landscape with emulated iOS safe-area insets, plus desktop 1280×720 / 1920×1080 and an 820×1180 tablet; a browser toolbar height change, an orientation change and back without reload, an iframe embed on a phone page, and a browser without the Fullscreen API. Checks that every control can be scrolled fully into the safe area and is not covered, no overlaps, no sideways overflow, no text spilling out of buttons, touch-target sizes, no keyboard labels on touch-only devices (and that they remain on desktop). 384 passed.
- Mutation check: 4 mutants caught (old stylesheet: 24 failures at 2 sizes; keyboard labels shown on touch; studio safe-area padding removed; Fullscreen button without the API).
- All of this is browser emulation (Chromium with emulated touch and safe areas). It has not been re-checked on a physical iPhone; please confirm on yours.

## [1.12.46] — 2026-12-17 — Touch edge holds at low gravity (pass BL)

Fixes what regression pass BL (an independent full review of `src/` on v1.12.45) found: one P2 in touch steering, a regression from the 1.12.45 BK1 fix (KNOWN_ISSUES BL1), plus two of its notes. Keyboard, gamepad, the clickable ◀ ▶ arrows, jumping, fast fall, physics and ranked-run verification are unchanged.

### Fixed (pass BL)
- **With low gravity at high speed a finger held beside the track could steer the sphere off before big jumps (BL1, P2; Custom and Practice only):** the edge clamp looks at the track from 0.15 s ahead (1.12.45); across the long gap after a ramp at gravity 0.4–0.5 and ~90 u/s it could find no track at all from there and let the target go to the side. It now falls back to the rows from the sphere's own position. Practice at gravity 0.4 with the finger held beside the track: 0 falls (was 60 in 8 runs of 90 s); gravity 0.5–2: 0.
- The first touch of a run (or the first after the keys) is mapped through the touch camera it switches on, not the full follow camera (one frame, no visible effect before).
- A finger held through a Practice crash no longer steers the run restored at its checkpoint.

### Tests
- The edge-hold test adds Practice at gravity 0.4 and 0.5 with acceleration 3, 90 s, finger held beside the track (no falls, top speeds ≥ 75 u/s).
- Release note: the code commit (`1be655c`) reached main a moment before this version bump and these notes (a docs-script error); it is the same tested code, labelled 1.12.45 in the page until the follow-up commit.
- Mutation check: 1/1 (no fallback to the sphere's own rows) caught.

## [1.12.45] — 2026-12-17 — Touch edge holds at full speed, results-screen taps, Zen idle (pass BK)

Fixes what regression pass BK (an independent full review of `src/` on v1.12.44) found: one P1 and two P3s in touch play (KNOWN_ISSUES BK1–BK3), and v1.12.44's CI failure. Keyboard, gamepad, the clickable ◀ ▶ arrows, jumping, fast fall, physics and ranked-run verification are unchanged.

### Fixed (pass BK)
- **At full speed a finger held beside the track could throw the sphere off at zigzags (BK1, P1):** at 65–90 u/s the 12 m stretch the edge clamp looked at passed in less time than the touch controller needs to respond, so on a zigzag the sphere trailed the moving target off the edge (Hardcore with the finger held beside the track for 120 s: 15 of 20 runs fell at least once). The stretch is now looked at from where the sphere will be once the controller has responded (0.15 s ahead). The same probe: 0 falls in 34 runs (Hardcore portrait and landscape, Classic in Mirror World), top speeds 65–90 u/s.
- **A tap begun during the crash animation could press a results-screen button (BK2, P3):** the touch now starts no click, so the results screen stays up.
- **In Zen a finger held perfectly still never counted as idle (BK3, P3):** activity is measured on the finger's own screen position (its mapped target drifts with the track), so Zen pauses itself after 30 s like with a held key.

### Tests
- The edge-hold test adds 120 s Hardcore holds beside the track at full speed (no falls, counted with invincibility); Zen pauses with a still finger; a new test drives real (CDP) touch events across the crash-to-results change.
- CI: v1.12.44's CI run failed because the mapping tests that drew every frame with software WebGL ran past the 150 s per-test limit on the runner (no game defect; Pages deployed). Those tests now skip only the GPU draw call; the camera and all frame logic still run (about 4 s each instead of 30–47 s locally).
- Mutation checks: 3/3 BK mutants caught (no lead on the clamp window, no click suppression during the crash, Zen activity on the mapped target); the camera mutants re-run against the faster test are caught too.

## [1.12.44] — 2026-12-17 — Mirror World touch steering and camera fixes (pass BJ)

Fixes what regression pass BJ (an independent full review of `src/` on v1.12.43) found: one P2 and two P3s in touch steering (KNOWN_ISSUES BJ1–BJ3). Keyboard, gamepad, the clickable ◀ ▶ arrows, jumping, fast fall, physics and ranked-run verification are unchanged.

### Fixed (pass BJ)
- **Mirror World with touch could steer the sphere off the track (BJ1, P2):** the target was kept on the track first and mirrored afterwards, so on rows that are not centred (tunnels, zigzags) the mirrored target could lie beside the track. The finger's position is now mirrored first and then kept on the track.
- **The touch camera outlived the run (BJ2, P3):** after a run steered by touch, the menu background and the next run (even one played with the keys) kept the partial-follow camera. Every run and the menu now start with the full follow camera; a finger switches it on again (not the autopilot).
- **During play the sphere drifted from a held finger on curves and slopes (BJ3, P3):** the mapping modelled the camera's trailing as a straight line along the track. The camera's pose is now taken that far back along the track itself. Measured with the real renderer over 20 s of Classic with a held finger (emulated phones, ground frames over the track): median 0–4 px, 95th percentile 7–24 px (was 9–36 px in portrait).

### Tests
- The touch mapping browser test adds: Mirror World edge holds in lethal Classic and Precision (no falls); a left finger steers right in Mirror World; the touch camera is reset for the menu and the next run; during 20 s of play the drawn sphere stays near a held finger (median ≤ 6 px, 95th percentile ≤ 30 px, portrait and landscape).
- CI fixes (v1.12.43's CI run failed on the slower runner; Pages deployed, no game defect): the touch mapping test is split into three parts so each stays within the 150 s per-test limit; the iPhone swipe-down check now asserts the requirement itself (a down swipe never jumps or queues a jump, and fast-falls only in the air), since on a slow runner the sphere could leave the ground between the test's wait and the swipe; the soak's sanity bar on distance is 1000 m (it covered 1336 m in 60 s on that runner, ~1900 m normally).
- Mutation checks: 5/5 mutants caught (clamp before mirror, no camera reset at run start, no camera reset for the menu, no camera-lag model; plus BI's 7 re-run on the touch test).

## [1.12.43] — 2026-12-17 — The sphere under the finger (pass BI)

Fixes what regression pass BI (an independent full review of `src/` on v1.12.42, the first release with absolute touch steering) found: one P1 and one P2 in the new touch steering, and two P3s (KNOWN_ISSUES BI1–BI4). Keyboard, gamepad, the clickable ◀ ▶ arrows, jumping, fast fall, physics and ranked-run verification are unchanged.

### Fixed (pass BI)
- **The sphere was not drawn under the finger (BI1, P1):** the follow camera tracks the sphere fully sideways, so the sphere stayed near the middle of the screen wherever the finger was (about 25 px of drawn movement for 156 px of finger movement in portrait). While touch steers, the camera now follows the sphere only part of the way sideways (30 %, eased; inside a tunnel it stays within the sphere's tube), and the mapping solves for the track position at which the sphere, seen from that camera, sits under the finger. The model includes how far the eased camera trails a moving sphere at the current frame time, so the result holds at any frame rate. Measured with the real renderer (emulated phones): over the track the sphere settles within 3 px of the finger at 30, 60 and 144 fps in portrait and landscape; beyond the track it waits at the nearest edge. Using the keys, arrows or a gamepad brings back the full follow camera, so desktop play looks exactly as before.
- **A finger beside the track could steer the sphere off it at narrowings, ramps and moving platforms (BI2, P2):** targets were kept within the widest part of the next 12 m. They are now kept within the narrowest stretch ahead (nearest rows first), with moving tiles where they will be when the sphere gets there, and a larger margin for the sphere's overshoot; a nearest row narrower than the sphere's width holds the target at its middle.
- **In the air the touch controller overshot the finger by 13–35 % (BI3, P3):** its gain now follows the sphere's real lateral response (air control and the steering-sensitivity setting).
- **Touch times could mix two clocks (BI4, P3):** an event time stamp on a different time base (epoch milliseconds, as on some older mobile browsers) is replaced by `performance.now()`, so swipe and settle timing compare like with like.

### Tests
- New browser test (portrait and landscape, emulated, real renderer): the drawn sphere settles under the finger at 30 / 60 / 144 fps; beyond the track it waits at the nearest edge; key steering after touch restores the full follow camera; touch times use one clock; a finger held beyond either side for 20 s in lethal Classic, Precision, Rooftop and Hardcore (3 seeds each) never makes the sphere fall off.
- New unit test: the touch controller reaches its target without overshooting (≤ 5 % at the default touch sensitivity, ≤ 12 % at the highest), on the ground and in the air, at steering sensitivity 0.3 / 1 / 2.5.
- Probes (not in the suite): a finger held beyond either side for 30 s, 10 seeds × Classic / Precision / Rooftop / Hardcore plus Daily, portrait and landscape: 0 falls in 176 runs (all deaths were obstacle crashes); 24 lethal two-minute runs steered only by finger placement: all survived (7–10 km each).
- Mutation checks: 7/7 mutants caught (full camera follow, no camera-lag model, no moving-tile prediction, no narrow-row middle, keys not restoring the camera, mixed clocks, no air/sensitivity gain scaling).

## [1.12.42] — 2026-12-17 — Absolute touch steering (owner request; pass BH)

Touch steering is now absolute, as the owner asked: the sphere goes to the point of the track under your finger. This replaces the relative drag steering of 1.12.36–1.12.41. Also fixes what regression pass BH (an independent full review of `src/` on v1.12.41) found: one P2 in the touch gestures and one P3 (KNOWN_ISSUES BH1–BH2). Keyboard, gamepad, the clickable ◀ ▶ arrows, jumping, fast fall and the physics are unchanged. Touch results are from emulated touch in Chromium; no real phone was available.

### Changed — touch steering
- **Touch where you want to go:** touching the playfield sets the target to the point of the track under the finger. Dragging moves the target continuously; holding still keeps the sphere there; lifting the finger stops touch steering (the sphere rolls on as usual); touching somewhere else sets a new target at once.
- **No teleporting:** the sphere travels to the target through the normal momentum steering, every physics step, so curves, banks, collisions, edges and the lateral speed limit all still apply, and the same touch gives the same path at 30, 60 or 144 fps.
- **Perspective-correct mapping:** (superseded in 1.12.43, see BI1) the finger's screen position is projected onto the track at the sphere's depth through the follow camera (its settled pose with the sphere centred, because the camera follows the sphere sideways and a live mapping would run away from a held finger), using the current field of view, aspect ratio and orientation. Portrait screens span about the track's width; in landscape the track covers the middle of the screen, as drawn.
- **Never off the side on purpose:** a finger beside the track holds the sphere at the track's edge (targets stay within the pieces of the next stretch, moving tiles at either end of their travel).
- **Fingers:** the newest finger steers; when it lifts, a finger still down steers from where it is. A quick swipe by a finger that has just touched down while another one steers hands the steering straight back (two-thumb play: one steers, the other swipes).
- **Swipes unchanged:** swipe up to jump, swipe down in the air to fast-fall, with the same thumb or another. The aim holds still during a vertical swipe, so swiping does not pull the sphere sideways. Diagonal drags steer and neither jump nor fast-fall.
- **Touch sensitivity** now sets how firmly the sphere is pulled to the target.
- Hints: "Touch where to steer • Swipe up to jump • Swipe down to fast-fall."; the tutorial says "Touch or drag where you want the sphere to go."
- Ranked runs: the steering the controller produces is what Daily recordings store, so touch-steered Daily runs verify exactly (tested).

### Fixed (pass BH)
- **After a swipe, the opposite swipe from the same thumb was lost until it went back past the swipe's start (BH1, P2; from the 1.12.41 BG1 fix):** e.g. fast-fall onto a platform, rest the thumb low, then swipe up to jump the next gap: no jump. The opposite direction now also comes back once the sphere has been on the ground and the thumb at the same height (sideways steering allowed) for 0.45 s; a quick re-centring right after a fast fall's landing still never jumps (BG1).
- **Effect and event queues could replay after an exception in a step (BH2, P3):** both are cleared before every physics step.

### Tests
- New browser test (portrait and landscape, emulated): the same touch gives the same path at 30, 60 and 144 fps and reaches its target; the sphere never moves faster sideways than the physics allows (no teleport); lethal Classic, Precision and Rooftop courses are navigated for 25 s by a finger placed over the safe line (real TouchEvents, jumps through the jump action); a touch-steered Daily run verifies to the same score with `server/verify.js`.
- Device-profile tests (Pixel 5 and iPhone 13 viewports, landscape): touching left, centre and right reaches and holds the point under the finger; dragging moves the target; lifting stops steering; re-touching retargets; swipes, diagonals, scrolling and clearing as before.
- Edge cases: newest finger steers and hands back on lift; swipe arcs keep the aim; a second thumb's flick hands the steering back; settled-thumb swipes (BH1) and quick re-centring (BG1); sensitivity; canvas swap mid-drag.
- Probe (not in the suite): 24 lethal two-minute runs (Classic, Precision, Rooftop, Hardcore × 3 seeds × portrait / landscape) steered only by finger placement: all survived (7–10 km each).
- Mutation checks: 6 of 6 mutants fail a test (aim moving during a swipe, no hand-back after a second thumb's flick, settling ignoring the landing, settling keeping the return block, no edge clamp, sensitivity ignored).

## [1.12.41] — 2026-12-17 — Leaderboard groundwork and swipe-return fix (pass BG)

Phases 1 and 2 of the online Daily leaderboard (ONLINE_LEADERBOARD.md), and the fix for what regression pass BG (an independent full review of `src/` on v1.12.40) found in the touch gestures: one P1 and two P3 (KNOWN_ISSUES BG1–BG3). Nothing online is added yet: no network code, no accounts, no new screens. Desktop controls, keyboard and physics are unchanged. Touch results remain emulated (Chromium); no real phone was available.

### Fixed (pass BG)
- **Moving the thumb back after a fast-fall swipe could jump (BG1, P1):** swipe down in the air, hold until landing, re-centre the thumb, and the return was taken as a jump swipe; a jump swipe's return after a short pause could likewise fast-fall in mid-air. After a swipe, the opposite direction now stays off for that finger until it is back past where the swipe began (or lifts), whatever pauses or turns there were, and from there it needs a full swipe of its own. To jump right after a fast fall with the same thumb, swipe up past where the fast-fall swipe began (or lift and swipe); the same for a fast fall after a jump, as before.
- **A rebound at the turn of a flick could end the return block (BG2, P3)** and **pause detection depended on event rate and stroke shape (BG3, P3):** both no longer matter for the opposite direction, which waits for position only.

### Changed
- **Scoring moved out of the game loop (phase 1):** a run's per-step rules (physics step, score ticks, event scoring and statistics, rooftop timing, the run clock) are now one function, `RunSim.step`, used by the game, the tests and the verifier alike. Presentation (sounds, pop-ups, effects) follows from items it returns. Autopilot runs in every mode score identically before and after (checked on seven runs across Classic, Rooftop, Hardcore, Zen, Daily and Precision).
- **Daily Challenge runs are recorded (phase 2):** each physics step is stored as one character (steering in 1/20 steps, jump, fast fall), plus a short token whenever Touch/steering sensitivity, Manual jump or Fast fall is changed from the pause menu. **Daily steering and sensitivity are rounded to 1/20 steps** so the recorded run is exactly the run that was played; the difference is far below what a player can feel. Other modes are not affected. Runs longer than 30 minutes are not recorded to the end (they will not be rankable). The recording stays in memory; nothing is uploaded or saved yet.
- The Daily course can be built for a given date (`createRun(..., { day })`), which the verifier uses.

### Added
- **`server/verify.js`:** re-simulates a submitted Daily recording in Node with the game's own logic and returns the score, distance, time and statistics it reaches. The client's score claim is never used, only flagged when it differs. Rejected: malformed submissions, days that are not open anywhere in the world (UTC-12 to UTC+14 plus two hours' grace), another course-generator version, unknown characters or settings tokens, steps after the run ended, and recordings over the length cap. Phase 4 wraps it in the hosted function.

### Tests
- `tests/score.js` (new): the 28 recorded replays are scored headlessly through `RunSim`, twice, and must match committed goldens (score, bonus, distance, time, statistics, presentation items, bonus log).
- `tests/verify.js` (new, 29 checks): recorded runs verify to their own score, deterministically; forged claims are flagged; every rejection case; the open-day window at its edges.
- Browser: a Daily run played in the page (uneven frame times, jumps, fast falls, settings changed mid-run, a crash and a quit) verifies in Node to the page's own score and statistics; a changed step, an extra step after the crash and another day's course are caught.
- Mutation checks: a near-miss worth 51 instead of 50, an uncounted fast fall, and a recording without the fast-fall bit each fail a test.
- Both new Node suites run in `tests/run-all.sh` and CI.
- Touch (BG1–BG3): fast-fall swipes held to landing and returned with accelerating strokes (still or jittery holds, 30–120 Hz, with overshoot) never jump; a rebound at the turn never swipes; a jump's return after a pause never fast-falls; a full swipe past the start still swipes the other way. The BF1b check now expects a hold or a turn back after a jump not to allow a fast fall. The BG tests fail on v1.12.40, and with the up block, the down block or the history reset removed. The reviewer's real-TouchEvent reproduction in Chromium (390×844) now gives no extra hop (two on v1.12.40).

## [1.12.40] — 2026-12-16 — Timing-independent touch gestures (pass BF)

Fixes what regression pass BF (an independent full review of `src/` on v1.12.39) found in the touch gestures: two P2 (both showing that earlier fixes were incomplete) and two P3 (KNOWN_ISSUES BF1–BF4). Rather than tuning more time limits, the swipe and takeover rules now depend on finger positions, not on event timing. Desktop controls, keyboard and physics are unchanged. Touch results remain emulated (Chromium); no real phone was available.

### Fixed (pass BF)
- **A swipe's return stroke could still swipe after a short dwell, one slow frame, a jitter step or at low event rates (BF1, P2):** e.g. a down swipe on the ground and its return jumped; a jump swipe's return in the air fast-fell. A return now never swipes until the finger is back past where the swipe began, turns back deliberately (0.15 of a swipe length after returning), or is seen holding still (within 3 px) for 0.25 s. To fast-fall with the same thumb right after a jump swipe, swipe on down past where the jump began (or lift and swipe).
- **At high Touch sensitivity a second finger's landing slip took over and flipped the steering (BF2, P2):** a takeover move must be at least 3 % of the screen's short side whatever the sensitivity, and a finger's first 80 ms after touchdown never counts.
- **Swipes with sideways jitter were missed at 120–240 Hz (BF3):** a swipe is judged by straight lines from the points of the last 0.16 s to the finger, not step by step.
- **Full lock was out of reach at the lowest sensitivity (BF4):** a full deflection is at most a quarter of the screen's short side.

### Tests
- Regressions for BF1–BF4: returns after a 0.09 s dwell, one 0.12 s frame, a jitter step, 10 Hz events, a 0.3 s gap, and in the air; the same finger swiping again after a hold, a turn back or past the start; landing slips at sensitivity 1.5–2.5 and a deliberate takeover; jittery swipes at 60, 120 and 240 Hz. The BF1 test fails on v1.12.39 as reported.
- New logic mutation-checked: 14 of 16 mutants fail a test; the other two (the landing-grace check and the no-takeover-during-a-return check) are equivalent backups, because the takeover window and the cleared return history already enforce them.

## [1.12.39] — 2026-12-16 — Touch takeover and return fixes (pass BE)

Fixes what regression pass BE (an independent full review of `src/` on v1.12.37) found in the reworked touch gestures: one P1, one P2 and two P3 (KNOWN_ISSUES BE1–BE4), plus two minor notes. Desktop controls, keyboard and physics are unchanged. Touch results remain emulated (Chromium); no real phone was available.

### Fixed (pass BE)
- **A resting second finger that slipped a few pixels took the steering, which could then flip direction (BE1, P1):** another finger now takes over only with a deliberate sideways move (more than 0.3 of a full deflection within 0.16 s, mostly sideways, not during a swipe), and then steers from where that move began.
- **Another finger's flick took the steering, and lifting it dropped steering while the thumb still held it (BE2, P2):** a finger making or just after a swipe never takes over.
- **A down swipe followed by a slower return could jump, even on the ground (BE3):** after a swipe, a finger's return stroke never swipes; it can swipe again once it pauses (0.1 s) or turns back.
- **A repeated sample or one stray sideways step mid-swipe cancelled the swipe (BE4):** repeated samples are skipped and one small stray step is tolerated.
- Notes: turning the device releases held fingers (their coordinates change); the touch line in Settings → Controls follows the Manual jump and Fast fall toggles at once.

### Tests
- Gesture regressions for BE1–BE4 (a slowly slipping resting finger, both fingers in one event, another finger's flick with drift and a slow tail, returns over 0.3–0.5 s on the ground and in the air, repeated samples, a stray step), rotation and the live settings hint. The BE1 test fails on v1.12.37 as reported.
- New logic mutation-checked: 12 of 13 mutants fail a test; the 13th (the return-block check on swipes) is equivalent, because a finger's history is cleared while it returns.
- **CI on v1.12.37 failed (TD-CI2, test-only):** the three CDP touch-profile tests' swipes did not jump on the CI runner (CDP event timestamps were not honoured there and headless dispatch is slower than a phone). Their swipes are now dispatched in the page through the playfield's listeners, independent of runner speed; the timing rules stay covered by the explicit-timestamp edge test.

## [1.12.38] — 2026-12-16 — Review fixes (pass BD-b)

Pass BD-b was a second independent full review of `src/` on v1.12.36, run in parallel by another session. Its P1 (a second finger taking over the steering) was already fixed in v1.12.37. Two P3 findings were not covered by that release and are fixed here (KNOWN_ISSUES BD-b1, BD-b2). The reviewer's generator probes found nothing: 351 single-segment runs (every segment × 3 speed/gravity/jump profiles) and 30 seeds × 5 rule sets (No-Jump, Custom extremes, slow Practice) gave 0 deaths and 0 static corridor problems.

### Fixed
- **On-screen buttons: Never still showed ▲ / ▼ on touch devices (BD-b1):** Never now hides every touch button. Swipes still jump and fast-fall.
- **Practice "vs previous run" compared different setups (BD-b2):** Practice speed, gravity and segments are free-form, so Practice runs are never compared. Other modes are unchanged.

### Tests
- New browser test `review pass BD-b`. Each fix was mutation-checked separately: the test fails with that one file reverted.

### Documentation
- Owner decisions of 2026-12-16 are recorded in AUTONOMOUS_DEVELOPMENT, CLAUDE.md and ROADMAP:
  - a regression pass is clean when it finds no P0–P2;
  - an online Daily Challenge leaderboard (optional accounts, server-side verification, free tier) is required for v2.0.0.

## [1.12.37] — 2026-12-16 — Touch gesture fixes (pass BD)

Fixes the issues regression pass BD (an independent full review of `src/` on v1.12.36) found in the new touch gestures: one P1, two P2 and four P3 (KNOWN_ISSUES BD1–BD7), plus its notes. Desktop controls, keyboard, physics and jump height are unchanged. All touch results remain emulated (Chromium); no real phone was available.

### Fixed (pass BD)
- **A canvas swap mid-drag latched steering (BD1, P1):** when *Automatic* graphics replaced the canvas, a finger already down stopped reporting moves and lifts, so the sphere kept steering. The replaced canvas now forwards its fingers' events until they lift.
- **A resting second finger took over steering and kept it after the steering finger lifted (BD2, P2):** the first finger steers; another finger takes over only once it moves sideways, and lifting the steering finger releases steering.
- **A swipe with a sideways arc flipped steering (BD3, P2; worse at high sensitivity):** steering holds still while a clear vertical stroke is under way.
- **Reversal snapped through neutral (BD4):** moving back now eases off through neutral into the other direction, still without lifting.
- **One late move event after a pause counted as a fast swipe (BD5):** a swipe is measured over the current stroke within the last 0.16 s, interpolated at the window's edge, and only while it stays vertical and in one direction (a sideways drag before an arc is not part of it).
- **A flick's return stroke fast-fell or jumped (BD6):** the opposite stroke is ignored for 0.25 s after a swipe.
- **The No-Jump Challenge hint mentioned jumping (BD7).**
- Review notes: touchscreen laptops (fine pointer) keep the ◀ ▶ arrows in *Automatic*; `touchcancel` and fingers the browser no longer lists release everything; dead touch state removed; after a fall (where the sphere stays visible) decorations stay hidden around it.

### Tests
- Gesture edge cases with explicit timestamps: a resting finger, lifting the steering finger, arcs, sensitivity 2.5, sparse events, flick returns, cancel, the No-Jump hint and a canvas swap mid-drag (CDP).
- CDP swipes are sent as four timestamped move events 16 ms apart (headless dispatch alone spaces them 40–150 ms apart, slower than a phone).
- The crash-decoration test now covers both a shatter and a fall.
- `ONLY=<regex> node tests/browser.js` runs a subset locally (debugging only; CI runs everything).
- All BD fixes mutation-checked: 14 of 16 mutants fail a test; the other two are equivalent (a redundant landing check and a stale steering id that behaves identically).

## [1.12.36] — 2026-12-16 — Touch gestures and review fixes (pass BC)

Adds the owner-requested touch gestures (drag to steer, swipe up to jump, swipe down to fast-fall), developed and tested on the `touch-drag` branch, and fixes the four P3 issues from regression pass BC, an independent full review of `src/` on v1.12.35 (KNOWN_ISSUES BC1–BC4; BC1 completes the 1.12.35 same-mode comparison). Generator probes (2,536 bot runs) found nothing. CI and Pages for v1.12.35 were green on the first attempt.

### Fixed (pass BC)
- **"vs previous run" still compared different competitions (BC1):** Time Trial lengths, Custom courses, Daily days and Weekly weeks are separate. The last run now stores its competition key (an optional save field; older saves just show no comparison until the next run), and a run with developer tools is never compared.
- **The error screen's "Reset settings and reload" erased the Custom course and Practice setup and replayed the tutorial (BC2):** it now shares Restore defaults' behaviour.
- **"This session" statistics survived Reset progress and Import (BC3):** a new profile starts a new session.
- **Decorations were hidden around the shattered, invisible sphere after a crash (BC4):** only a visible, live sphere hides them.

### Touch controls
Touch layout only; keyboard, gamepad, mouse-clickable arrows, physics and jump height are unchanged.

### Changed
- **Drag steering replaces the steering arrows and half-screen zones on touch devices:** slide a finger left or right anywhere on the playfield. The steering follows the finger through a rubber-band anchor (a full turn is about a tenth of the shorter screen side, scaled by *Touch sensitivity*). Moving back by a quarter of that reverses at once, without lifting. Touching down by itself steers nothing, so the ball never jumps sideways.
- **Swipe up to jump:** a quick, clearly vertical stroke (at least 30 px, or 4.5% of the screen height, within 0.16 s, and at least twice as vertical as sideways) presses Jump once through the normal jump action and its buffer. It works with the steering thumb mid-drag. Holding the finger still, or continuing the same stroke, does not jump again; moving back down re-arms it.
- **Swipe down to fast-fall:** the same kind of stroke downward holds fast fall while the ball is airborne, until the finger lifts, moves back up, or the ball lands. On the ground a down swipe does nothing; it never jumps or queues a jump.
- Diagonal strokes and slow vertical drift only steer.
- Scrolling and zoom gestures are blocked only on the playfield (`touch-action: none` moved from the whole app to the playfield, HUD and touch buttons); menus scroll as before.
- Pause, run start, losing focus and a cancelled touch clear every touch input, so steering or fast fall cannot stick.
- Hint: "Drag to steer • Swipe up to jump • Swipe down to fast-fall." under the countdown on touch devices, and in the tutorial, Settings and Help. The parts follow the *Manual jump* and *Fast fall* settings.
- The ▲ / ▼ buttons stay on touch devices as an alternative. *On-screen buttons: Always* still shows the ◀ ▶ arrows, which work with mouse or touch exactly as before.

### Tests
- New browser tests (Chromium with emulated touch: Pixel 5 and iPhone 13 viewports plus phone landscape), via CDP touch events:
  - a touch-down anywhere steers nothing; a drag steers and saturates; a reversal reverses at once;
  - a swipe up mid-drag jumps once and steering continues; a held finger or a continued stroke does not repeat; a new stroke after moving down jumps again;
  - a swipe down on the ground never jumps or queues a jump; a swipe down in the air fast-falls until landing;
  - 45° diagonals and slow drift do neither;
  - playfield touch moves are always default-prevented (no page scroll); menus still scroll by touch drag;
  - pause, blur and touchcancel clear steering.
- New desktop test: with *Always*, the on-screen arrows steer with the mouse; keyboard steering is unchanged.
- The existing mobile browser test and the portrait-phone deployment test steer by dragging instead of holding a screen half.
- Every behaviour was mutation-checked.
- **Not phone-tested:** no real iPhone or Android device was available.
- CI found the landing check racing the frame on a slow runner: a swipe's fast fall now ends the moment the sphere is grounded, and the test waits for it.
- New browser test for BC1–BC4 (the error-screen reset is clicked and the page really reloads). Every fix was mutation-checked.

## [1.12.35] — 2026-12-16 — Review fixes (pass BB)

Patch from regression pass BB, an independent full review of `src/` on v1.12.34. It found no P0–P2 and three P3 (KNOWN_ISSUES BB1–BB3); BB1 completes the 1.12.34 fix BA1. Generator probes (1,296 bot runs, 288 tunnel combinations, 1,844 checkpoint restores) found nothing new. CI and Pages for v1.12.34 were green on the first attempt.

### Fixed
- **A warning diamond's top tip could still poke into the sphere (BB1):** the diamond is now hidden while the sphere is within its full height (its tips reach 1.4 × its width from the centre), not just its width.
- **Restore default settings and Import kept a lowered Automatic quality (BB2):** both now start Automatic again from its first tier, as choosing Automatic does.
- ***Gravity Wins* ("Fall off within 3 seconds") also unlocked on a crash (BB3):** it now needs a fall.
- **"vs previous run" compared different modes (reviewer note):** a Classic result was compared with a Practice run. It now compares only with a previous run of the same mode.

### Tests
- New browser test for BB1–BB3 and the same-mode comparison. Every fix was mutation-checked.

## [1.12.34] — 2026-12-16 — Review fixes (pass BA)

Patch from regression pass BA, an independent full review of `src/` on v1.12.33. It found no P0–P2 and four P3 (KNOWN_ISSUES BA1–BA4). Generator probes (906 bot runs, 1,560 reach runs, 2,400 tunnel combinations) found nothing. Pages for v1.12.33 deployed; CI failed only the new pass AZ browser test (BA-CI).

### Fixed
- **The sphere passed through obstacle warning diamonds when hurdling (BA1):** a diamond the sphere (or the ghost) is inside is not drawn while it is there.
- **The ghost passed through open-tunnel arches (BA2):** the arch check from 1.12.33 now covers the ghost as well as the player.
- **Duplicate entries in an imported save could unlock "seen" achievements (BA3):** the seen-themes and seen-modes lists are deduplicated on load, and *Well Rounded* counts only real modes.
- **Restore default settings also erased the Custom course and Practice setup (BA4):** the Custom course, Practice setup, Zen speed and Time Trial length are now kept, and the dialog says so.

### Tests
- New browser test for BA1–BA4. Every fix was mutation-checked.
- The pass AZ browser test now draws the tunnel row before reading its cached arch size (BA-CI), and asserts that size is a real number.

## [1.12.33] — 2026-12-16 — Review fixes (pass AZ) and CI test hardening

Patch from regression pass AZ, an independent full review of `src/` on v1.12.32. It found no P0–P2 and three P3 (KNOWN_ISSUES AZ1–AZ3); AZ1 and AZ2 complete the 1.12.32 fixes AY5 and AY3. Generator probes (1,576 lethal runs and every rooftop route) found nothing. CI for v1.12.32 failed three browser tests that pass locally; those tests are now deterministic (AZ-CI).

### Fixed
- **The sphere could still pass through an open tunnel's arches (AZ1):** jumping off a rising ramp just before the tunnel climbs well above the normal jump height, and a sphere leaving the track sideways crossed the arch legs. Each arch is now sized for the highest apex reachable from the 30 rows before it, and an arch the sphere would still touch is not drawn while it is there.
- **Some screens still rounded speeds up (AZ2):** the share card and text, Statistics → Previous run, and the km/h labels on the Zen, Practice and Custom speed sliders now round down like the HUD, results and records (a 319.68 km/h run reads 319 everywhere; Zen at 26 u/s reads 93 km/h on both the Modes card and the HUD).
- **A Practice checkpoint restore kept the combo and rooftop chain (AZ3):** both now reset with the restored sphere.

### Tests
- New browser test: arch height allows for a ramp launch; an arch touching the sphere is not drawn; the share text, Previous run and Zen slider round down; a checkpoint restore clears the combo and chain. Every fix was mutation-checked.
- CI hardening (AZ-CI): the fullscreen test waits for the fullscreen change instead of sleeping 400 ms; the resize test waits for the new window size and then runs the game's resize handler; the real-keyboard fast-fall test keeps its input check but no longer compares two hops over different terrain (the shortening is asserted deterministically in the unit suite).
- Fixed a `//` comment in the pass AY browser test that swallowed its own cleanup line.

## [1.12.32] — 2026-12-16 — Review fixes (pass AY)

Patch from regression pass AY, an independent full review of `src/` on v1.12.31. It found no P0–P2 and five P3 (KNOWN_ISSUES AY1–AY5); only AY2 is in the 1.12.31 changes. Generator probes (3,304 lethal runs, every rooftop route ridden) found nothing. CI and Pages for v1.12.31 were green on the first attempt.

### Fixed
- **The ghost froze during the death animation (AY1):** the track kept moving on the render clock while the ghost stood still for about a second. The ghost is now hidden once the run crashes, like its HUD gap.
- **A crashed ghost braked just before its crash spot (AY2):** the crash sample was stored at the next 0.1 s mark, so the last stretch replayed up to 0.1 s too slowly. Ghosts now keep their crash time (an optional field; older ghosts play as before).
- **Displays could show a target as reached before it was (AY3):** a top speed of 319.6 km/h read "320 km/h" while *Light Bender* (320 km/h) stayed locked, and achievement progress read "60 / 60" at 59.7. Speeds and progress now round down.
- **The combo window depended on the frame rate (AY4):** it was counted down once per frame after all of that frame's steps, so a bonus at the end of a long frame lost the whole frame. It now counts down step by step.
- **The sphere passed through the open tunnel's arches (AY5):** the decorative ribs dipped to the track edge, so jumps clipped them. They now stand 2 m outside the track and clear the course's highest jump at the edge.

### Tests
- New unit test: a crashed ghost reaches its crash spot at its crash time, and the time survives save and validation (older ghosts unchanged).
- New browser test: no ghost after a crash; the combo window counts from its own step; speeds and progress round down; the arches clear the highest jump. Every fix was mutation-checked.

## [1.12.31] — 2026-12-16 — Review fixes (pass AX)

Patch from regression pass AX, an independent full review of `src/` on v1.12.30. It found no P0–P2 and four P3 (KNOWN_ISSUES AX1–AX4), three about the ghost. Generator probes (2,682 lethal runs plus 60 Daily and 26 Weekly seeds; every rooftop-route row ridden on the roof) found nothing. Pages for v1.12.30 deployed; its CI failed twice for reasons outside the game (see AX-CI).

### Fixed
- **The ghost could sit off its line when frame times vary (AX2):** samples took the right distance but the sideways position and height of the end of the frame, up to 0.4 m off at 30 Hz with normal frame jitter. The ghost is now sampled every physics step, so each sample is the exact state at its time.
- **A crashed record's ghost stopped short of the crash (AX4):** up to about 7 m in front of the obstacle it hit. The recording now ends with the crash position.
- **The HUD ghost gap kept changing during the fall-death animation (AX1):** the run is over, so the gap is no longer shown after a crash.
- **Steering ramped three times faster in developer slow motion (AX3):** the ramp now runs on game time.

### Tests
- New browser test: ghost samples are exact under ±15 % frame jitter; a crashed run's ghost ends at the crash; no ghost gap while dying; the slow-motion steering ramp; landed flights add air time (a gap noted by the reviewer). Mutation-checked.
- **AX-CI:** the first CI run for v1.12.30 could not install the test browser (an apt repository on the runner answered 403); the re-run installed it, but the pass AM resize test timed out because it compared the camera aspect with the window instead of the game's container. The test now waits for the renderer to take the container's size.

## [1.12.30] — 2026-12-16 — Review fixes (pass AW)

Patch from regression pass AW, an independent full review of `src/` on v1.12.29. It found no P0–P2 and four P3 (KNOWN_ISSUES AW1–AW4). Generator probes (6,182 lethal runs on fresh seeds; 349,062 of 349,062 rooftop-route rows ridden on the roof) found no unavoidable death. CI and Pages for v1.12.29 were green on the first attempt.

### Fixed
- **The Time Trial countdown could show one tenth low (AW1):** subtracting the elapsed time from the limit brought back float error (30 − 17.6 = 12.399…), so the timer read 12.3 while the elapsed time read 17.6. The remaining time is now rounded like the elapsed time.
- **A checkpoint restore replayed the crash frame's leftover time (AW2):** after a crash in Practice, "Restart from checkpoint" could run a few extra physics steps on its first frame and jump the sphere ahead (up to about 2 m at low frame rates). The leftover is now dropped.
- **A ghost longer than 10 minutes parked at 10:00 (AW3):** recordings stop at 10 minutes; past that the ghost stood still on the track. It is now hidden once a capped recording runs out (a shorter ghost still stays where its run ended).
- **A fall into the void counted as air time (AW4):** about 0.9 s per deliberate fall, toward *Frequent Flyer*. Air time now counts only flights that land; a Zen or Practice catch never counts.

### Tests
- New browser test covering AW1–AW4. Each fix was mutation-checked: undoing it fails its assertion.

## [1.12.29] — 2026-12-16 — Review fixes (pass AV)

Patch from regression pass AV, an independent full review of `src/` on v1.12.28. It found no P0–P2 and two P3 (KNOWN_ISSUES AV1–AV2); AV2 was a side effect of the 1.12.28 physics run clock. Generator probes (4,112 lethal runs on fresh seeds; 171,167 of 171,167 rooftop-route rows ridden on the roof) found nothing. CI and Pages for v1.12.28 were green on the first attempt, confirming the CI test fixes.

### Fixed
- **Exact times could show one tenth low (AV2):** since 1.12.28 the run clock is the sum of 1/120 s physics steps, which drifts just below exact tenths, so a 20.0 s run read "19.9s" on the HUD, results, records and boards, and a run of exactly 60 s could miss *One Minute*. The run time is now rounded to the microsecond.
- **Air time and the combo window still ran on the frame clock (AV1):** in developer slow motion the 4 s combo window lasted 1.4 s of game time and air time grew too fast. Both now advance with the physics steps (normal play was within one step already).

### Tests
- New browser test: an exactly 20 s run reads 20.0; the combo window lasts 4 s of game time in slow motion. Mutation-checked.

## [1.12.28] — 2026-12-16 — Review fixes (pass AU)

Patch from regression pass AU, an independent full review of `src/` on v1.12.27. It found no P0–P2 and three P3 (KNOWN_ISSUES AU1–AU3), all places where the frame clock and the physics clock still disagreed. Generator probes (7,228 lethal runs on fresh seeds, every rooftop route completed) found nothing. Pages for v1.12.27 deployed; its CI failed (see AU-CI below), fixed in the tests here.

### Fixed
- **The HUD ghost gap was one frame behind the drawn ghost (AU1):** racing your own ghost on the same line, the HUD said "Ghost: 1 m ahead" at 60 Hz (and up to 2 m at 30 Hz) instead of "level", and the first frame after an instant restart showed the previous run's gap. The ghost position is now computed before the HUD reads it. (1.12.27 fixed the drawn ghost; this fixes the text.)
- **A Time Trial ended on the frame clock (AU2):** at 75 Hz and above the last physics step (about 0.7 m) was cut, so the final distance depended on the refresh rate. The run clock is now the physics clock, and the trial ends when less than one step remains.
- **A crash could add up to one frame of time after the crash to the run (AU3):** the run time now stops on the step the crash happened.

### Tests
- New browser test: at 30 Hz the HUD reads "Ghost: level" on your own ghost's line; a 30 s Time Trial ends on the same step at 60 and 144 Hz; a crashed run's time equals its physics time. Mutation-checked.
- **AU-CI:** CI for v1.12.27 failed four browser tests. The 1.12.27 ghost test drew every simulated frame (138 s locally, past the limit on the slower runner), and the pass AM resize test slept a fixed 250 ms for a resize. The ghost and new AU tests now step physics without drawing (0.4 s), and the resize test waits until the camera has the new aspect.

## [1.12.27] — 2026-12-16 — Review fixes (pass AT)

Patch from regression pass AT, an independent full review of `src/` on v1.12.26. It found no P0–P2 and one P3 (KNOWN_ISSUES AT1). Generator probes (3,544 lethal runs on fresh seeds plus 1,836 chain-tunnel configurations with 7,408 roof-to-roof jumps, all landing) found nothing. CI and Pages for v1.12.26 were green on the first attempt.

### Fixed
- **The ghost drifted up to about 0.7 m off its line on high-refresh displays (AT1):** ghost samples were timed on the frame clock while their positions came from the physics state, which runs behind it by a fraction of a step that depends on the frame rate. Recording and replaying at different rates (say 60 Hz and 144 Hz) put the ghost slightly ahead or behind, and the HUD's "Ghost: level / 1 m behind" text could flicker. The ghost is now recorded and replayed on the physics clock. Saved ghosts stay valid (they were already within one frame).

### Tests
- New browser test: a ghost recorded at 60 Hz and raced at 144 Hz stays within 0.15 m of the player on the same line (0.006 m now; 0.44 m on v1.12.26). Ghost unit tests updated to the physics clock.

## [1.12.26] — 2026-12-16 — Review fixes (pass AS)

Patch from regression pass AS, an independent full review of `src/` on v1.12.25. It found no P0–P2; six P3 (KNOWN_ISSUES AS1–AS6): one in the course generator (Practice/Custom only, never lethal), four in the developer tools and one achievement-counting slip. Generator probes (about 3,800 lethal runs on fresh seeds plus a 111-profile chain-tunnel scan) found no unavoidable death. CI and Pages for v1.12.25 were green on the first attempt.

### Fixed
- **Chain-tunnel roof gaps could not be jumped at the slowest settings (AS1):** at about 10 u/s with high gravity and a low jump (Practice/Custom only), the gaps between roofs were 4 m while the jump covered under 3 m, so the rooftop route dropped you to the floor. When the slowest jump cannot clear two rows the gap is now one row. Every course where the jump clears two rows is unchanged, so ranked modes, Daily/Weekly seeds and ghosts are unaffected (golden replays identical); a shared Custom code at those extreme settings gets the fixed layout.
- **Route view and its button disagreed on a ranked run's results (AS2):** the panel now always sets the route view to match its button.
- **Route view drawn in the Customisation preview (AS3):** the Studio now previews the theme without it, as it already did without biomes.
- **The developer key threw an error on the "3D graphics unavailable" screen (AS4):** the tools are now inert without 3D graphics.
- **Developer tools used on a crashed Practice run's results were not marked when the run was reopened from a checkpoint (AS5):** the run is now marked as a developer run (it only affected Practice XP).
- **"Share code" and the Studio's "Copy code" counted as shared even when the copy failed (AS6):** only a copy that worked counts toward *Show and Tell*.

### Tests
- New unit test: on the slowest, heaviest, lowest-jump chain tunnels every roof-to-roof jump lands on the next roof.
- New browser test covering AS2–AS6. Each fix was mutation-checked: undoing it fails its assertion.

## [1.12.25] — 2026-12-16 — Review fixes (pass AR)

Patch from regression pass AR, an independent full review of `src/` on v1.12.24. It found no P0–P2; three P3 (KNOWN_ISSUES AR1–AR3), two in the developer tools and one cosmetic left over from the 1.12.23 render clock. Generator probes (5,580 lethal runs on fresh seeds, including all 512 Custom slider corners and No-Jump rooftop routes without jumping) found nothing. Pages for v1.12.24 deployed; its CI failed two timing-sensitive jump tests once and passed on a re-run (see KNOWN_ISSUES, test flakiness).

### Fixed
- **`?debug=1` turned the developer tools on without showing the panel (AR1):** the panel is now shown on the menu at start-up.
- **A ranked run left the developer tools on but hidden (AR2):** during the run, its pause screen and results, the \` key silently switched them off, Settings offered "Hide developer panel" with no panel shown, and back on the menu the route button showed "on" while the route view was off. The key now only explains that the tools are disabled during competitive modes; after a ranked run the first press shows the panel again; the menu restores the route view the button shows; and the Settings button relabels after a click.
- **Sphere shadow on the wrong platform position after a fall (AR3):** during the fall-death animation the shadow was placed with the frozen physics clock while moving platforms were drawn with the render clock, so it could float over the void. It now uses the clock the tiles are drawn with.

### Tests
- New browser test covering AR1–AR3 (boots with `?debug=1`; a ranked run with the route view on; the Settings label; the shadow query during a fall). Each fix was mutation-checked: undoing it fails its assertion.

## [1.12.24] — 2026-12-16 — Review fixes (pass AQ)

Patch from regression pass AQ, an independent full review of `src/` on v1.12.23. It found no P0–P2; two P3 (KNOWN_ISSUES AQ1–AQ2), AQ1 a side effect of the 1.12.23 AP1 fix. It verified every state that draws a run under the new render clock, and that physics never reads it. Generator probes (2,996 lethal runs on fresh seeds, including No-Jump rooftop routes without jumping) found nothing. CI and Pages for v1.12.23 were green.

### Fixed
- **The platform could drop away from under a sphere that was still alive (AQ1):** since 1.12.23 the world keeps moving after a run ends. When the run ended with the sphere alive (Time Trial time-out, *Finish run* in Zen or invincible Practice), a collapsing tile under it could fall away and leave the sphere hanging in the air behind the results. The world now keeps moving only after a crash; a run that ends alive keeps a still picture, as before 1.12.23.
- **Developer panel hidden but still on after returning to the menu (AQ2):** the first \` press on the menu then did nothing visible, and Settings offered "Hide developer panel" with no panel shown. The panel now stays shown on the menu while it is on (it works on the menu demo).

### Tests
- New browser test: after *Finish run* with the sphere alive the track clock stays still behind the results; the developer panel opened in a run is still shown on the menu and one press closes it. Each fix was mutation-checked: undoing it fails its assertion.

## [1.12.23] — 2026-12-16 — Review fixes (pass AP)

Patch from regression pass AP, an independent full review of `src/` on v1.12.22. It found no P0–P2; three P3 (KNOWN_ISSUES AP1–AP3). It confirmed the 1.12.20–1.12.22 changes, including every caller of the graphics-lost guard. Generator probes (1,040 ranked / Daily / Weekly runs on both routes, 1,024 Custom-corner runs, 780 single-segment runs, 360 Practice tunnel runs, all 89 No-Jump roof routes completed without jumping) found no unavoidable death. CI and Pages for v1.12.22 were green.

### Fixed
- **The world froze when you crashed (AP1):** since 1.12.6 the track is drawn on the physics clock, which stops at death, so moving platforms, sliders, spinners, falling tiles, shards and hazard markers stood still through the crash animation and behind the results screen. They now carry on, on a drawing clock that continues from the physics clock; physics itself is unchanged.
- **Practice checkpoint restore reset the top speed (AP2):** the results showed only the top speed reached since the last restore. The run's top speed is now kept.
- **Developer route view out of step (AP3):** closing and reopening the developer panel left the route-view button on with the view hidden. Closing the panel now switches it off too.

### Known limitation (unchanged, documented)
- The 1.12.22 Cmd-release fix (AO1) releases every held non-modifier key when Cmd is released, because macOS sends no key-release for keys let go while Cmd is down. On a real Mac this may also drop a steering key that is still held, until it is pressed again. A dropped key is safer than a stuck one; not verified on real macOS hardware.

### Tests
- New browser test: after a crash the track's clock keeps rising through the crash animation and the results; a checkpoint restore keeps the top speed; closing the developer panel resets the route view. Each fix was mutation-checked: undoing it fails its assertion.

## [1.12.22] — 2026-12-16 — Review fixes (pass AO)

Patch from regression pass AO, an independent full review of `src/` on v1.12.21. It found no P0–P2; four P3 (KNOWN_ISSUES AO1–AO4), AO1–AO3 edge cases of the 1.12.21 fixes. Generator probes (650 ranked-mode runs including No-Jump rooftop routes without jumping, all 512 Custom slider corners on both routes, every segment and tunnel variant, 1,534 Practice checkpoint restores) found nothing. CI and Pages for v1.12.21 were green.

### Fixed
- **Steering or fast fall could stick on a Mac while Cmd was held (AO1):** macOS sends no key-release for a key let go while Cmd is down, and since 1.12.21 such keys are recorded, so steering with Cmd bound to fast fall could keep steering after you let go. Releasing Cmd now releases every held key. (Found by code review and a simulated key sequence; not checked on a real Mac.)
- **Restart while the graphics were lost counted a restart (AO2):** each press added to the Restarts statistic although nothing restarted. A restart is now refused before anything is counted.
- **Restart during the crash animation with the graphics lost froze the game (AO3):** the run was finished but no results screen followed. The same early refusal now leaves the crash to end normally, with its results screen.
- **Developer toggle (AO4):** holding \` toggled the developer panel on and off repeatedly, it reacted to Ctrl / Alt / Cmd + \`, and it fired when \` was bound to a game action. It now toggles once per plain press and never when \` is bound.

### Tests
- New browser test: releasing Cmd releases a held steering key; with the graphics lost, three restarts count nothing and keep the run; a refused restart during the crash animation still ends with results; the developer toggle ignores auto-repeat and modified presses. Each fix was mutation-checked: undoing it fails its assertion (the developer-toggle check was strengthened after the first mutation run showed two ignored presses cancelling out).

## [1.12.21] — 2026-12-16 — Review fixes (pass AN)

Patch from regression pass AN, an independent full review of `src/` on v1.12.20. It found no P0–P1, one P2 (a regression from the 1.12.19 shortcut fix) and three P3 (KNOWN_ISSUES AN1–AN4). Generator probes (1,214 lethal autopilot runs, plus No-Jump rooftop routes without jumping) found nothing; the 1.12.20 No-Jump exclusion works. CI and Pages for v1.12.20 were green.

### Fixed
- **Keys bound to Ctrl, Alt or Cmd stopped working (AN1, P2):** since 1.12.19, any key press with a modifier down was left to the browser, including the modifier key itself, so fast fall on Ctrl or jump on Alt did nothing, and steering while holding a Ctrl fast fall was ignored. Held steering and fast-fall keys are now always recorded, and a bound modifier key acts as normal; only Ctrl / Cmd / Alt combined with another key (Ctrl+R, Ctrl+F…) is left to the browser.
- **A run could go on with no picture (AN2):** 1.12.19 paused the run when the browser took the graphics context away, but resuming, restarting or starting a new run before it came back played blind. No run now starts, resumes or restores a checkpoint until the graphics are back; a notice says to wait (or reload if it persists).
- **Practice paused itself right after a checkpoint restore (AN3):** the idle window was not reset by restoring a checkpoint, so after a hands-off stretch Practice could auto-pause about a second later. Restoring now starts a fresh 30 s window, like resuming.
- **Rooftop hurdles documented as they are (AN4):** the "Rooftop obstacles" tunnel only places on-route hurdles where the roof is long enough for a jump at the course's top speed, which in practice means slow fixed-speed Zen / Practice runs. The code comment claimed otherwise. Generation is unchanged on purpose, so courses, Daily / Weekly seeds and ghosts stay the same; the off-route rooftop hazards are unaffected.

### Tests
- New browser test: fast fall on Left Ctrl and jump on Left Alt work, steering works while the Ctrl fast fall is held, Ctrl+R still stays with the browser; with the graphics context lost, resume / start are refused until it is restored; a checkpoint restore after a hands-off stretch does not auto-pause. Each fix was mutation-checked: undoing it fails its assertion.

## [1.12.20] — 2026-12-16 — Review fixes (pass AM)

Patch from regression pass AM, an independent full review of `src/` on v1.12.18. It ships after 1.12.19, which a parallel session released with five other P3 fixes from pass AL-b; the two sets of changes do not overlap and are both included. It found no P0–P1, one P2 and two P3 (KNOWN_ISSUES AM1–AM3). Generator probes (1,752 lethal autopilot runs) found no unavoidable death; the only probe deaths were AM2's avoidable No-Jump route. CI and Pages for v1.12.18 were green.

### Fixed
- **Unattended invincible Practice runs earned XP (AM1, P2):** with Invincibility on a Practice run never ends, and *Finish run* paid its distance out as XP (about 9,000 XP an hour with no input). Practice now pauses itself after 30 s without input, like Zen and Custom.
- **No-Jump could build a rooftop route that needs a jump (AM2):** the "Narrow precision (jump up)" tunnel variant leads its side lane up to a ledge that only a jump can leave; in No-Jump, riding it ended against the roof. The ground route past it was always safe, so no death was unavoidable. No-Jump no longer picks that variant. **This changes some No-Jump courses**, so No-Jump ghosts recorded before 1.12.20 are retired (a new `nojumpGen` course parameter changes their parameter hash). Daily and Weekly seeds and every other mode are unchanged, and the golden replays (including No-Jump) are identical.
- **Resizing on the pause screen kept the old zoom (AM3):** rotating a phone or resizing the window while paused kept the landscape field of view until you visited Settings or resumed. The frozen picture now follows the window shape straight away.

### Tests
- New unit test: 30 No-Jump courses × 8 km never use the jump-up rooftop variant (control: Rooftop mode does). New browser test: an idle Practice run pauses itself; a portrait resize on the pause screen widens the zoom by the FOV-target change, and resizing back restores it. Each fix was mutation-checked: undoing it fails its assertion.

## [1.12.19] — 2026-12-16 — Review fixes (pass AL-b)

Patch from pass AL-b, a second independent full review of `src/` on v1.12.17. It ran in parallel with pass AL, in another session, and found different items. It found no P0–P2 and five P3 (KNOWN_ISSUES ALb1–ALb5), none overlapping AL1–AL4.

### Fixed
- **Browser shortcuts triggered game actions (ALb1):** with a bound key, Ctrl/Cmd/Alt shortcuts were taken by the game and blocked in the browser. Ctrl+R started a new run instead of reloading, Ctrl+F toggled fullscreen instead of Find, Ctrl+P paused instead of printing, and Ctrl+C on the results screen opened Customise instead of copying. Keys pressed with Ctrl, Cmd or Alt are now left to the browser. The studio's undo and redo are unchanged.
- **The ghost toggle did nothing mid-run (ALb2):** turning "Ghost of your best run" off from Pause → Settings left the ghost and its HUD gap on screen for the rest of the run, and turning it on never showed it. The setting now applies at once.
- **A lost graphics context left the run going blind (ALb3):** if the browser reset the GPU during a run, the picture froze while the sphere kept moving. The run now pauses until you resume.
- **Gamepad menus couldn't use sliders or collapsed sections (ALb4):** left and right on a focused slider now change its value (volumes, field of view, Custom rules), and the collapsed sections (Practice options, Custom rules, Course code) can be reached and opened with A.
- **Shared seed links re-applied on every reload (ALb5):** after opening a `?seed=…&mode=…&tt=…` link, every reload or bookmark visit queued the seed again, reset Play to the link's mode and overwrote your Time Trial duration. The link now applies once and is removed from the address bar, as `?course=` links already were.

### Tests
- New browser test covering ALb1–ALb4, and the `?seed=` test now checks that the parameters are consumed (ALb5). Against the v1.12.17 source, the new checks fail on all five defects; on the fix they pass. The ghost unit test now expects the ghost to be decoded with the setting off, since drawing is gated per frame.

## [1.12.18] — 2026-12-16 — Review fixes (pass AL)

Patch from regression pass AL, an independent full review of `src/` on v1.12.17. It found no P0–P2; four P3 (KNOWN_ISSUES AL1–AL4), three of them edge cases of the 1.12.15–1.12.17 pause-camera and motion-blur changes. Generator probes (1,620 lethal autopilot runs: all 512 Custom slider-limit combinations, every segment under 5 rule sets, Weekly twists, ranked modes, rooftop routes) found nothing. CI and Pages for v1.12.17 were green.

Because the paused-camera fixes kept producing follow-up findings (AI1 → AJ1 → AK3 → AL1/AL2), this release makes the mechanism simpler and harder to get wrong. The FOV the camera eases towards is now one function shared by play and the paused restore. The paused camera is saved from the first paused frame actually drawn, not at the moment of pausing.

### Fixed
- **Paused zoom ignored the portrait limit (AL1):** on a narrow or portrait window, changing the FOV setting (or Reduced motion) over a paused run could draw the pause screen at up to about 133°, past the 108° cap. The restore now follows the same FOV target as play.
- **Pause in a run's first instant kept a stale camera (AL2):** pausing within one frame of starting a run or restoring a checkpoint, then opening Settings or Customise and going back, showed the previous run's (or the menu's) camera. The paused camera is now saved from the first paused frame drawn.
- **Snapped views blended the previous picture with motion blur on (AL3):** the first frames of a new run, a restart or a checkpoint restore mixed in the crash or menu picture. A snapped view now starts a fresh blur history.
- **Idle auto-pause carried one frame into the physics clock (AL4):** the frame that triggered a Zen or Custom idle pause was simulated after resuming but never counted on the run clock. It is no longer simulated.

### Tests
- New browser test: the paused FOV stays within the 108° limit on a portrait window after a FOV-setting change; a pause before a run's first frame restores that run's camera; a restart's first frame is unblended and motion blur resumes on the next; an idle pause adds no physics time. Each fix was mutation-checked: undoing it fails its assertion.

## [1.12.17] — 2026-12-16 — Review fixes (pass AK)

Patch from regression pass AK, an independent full review of `src/` on v1.12.16. It found no P0–P1, one P2 and two P3 (KNOWN_ISSUES AK1–AK3). Generator probes (about 1,312 lethal autopilot runs, including rooftop routes and every Custom slider at both limits) found nothing. CI and Pages for v1.12.16 were green.

### Fixed
- **Unattended Custom runs earned statistics and achievements (AK2, P2):** a Custom run with no obstacles or gaps could run for hours with no input, adding distance, time, XP, best-of statistics and per-run achievements. Custom now pauses itself after 30 s without steering, jumping or fast fall, exactly as Zen has since 1.10.0. Ranked modes are unchanged (an unattended run ends on its own). *Design decision, made under the owner's standing direction that lifetime totals grow only by actually playing; Custom keeps counting towards statistics and achievements when played.*
- **Pause picture blended an earlier view with motion blur on (AK1):** the frozen pause frame (and its screenshot) mixed in 42 % of whatever was drawn before it: the Customise orbit view, or black after a resize. Frozen frames and the first frame of a new blur history are now drawn unblended; motion blur in play is unchanged.
- **Paused zoom changed after Settings or Customise (AK3):** returning to the pause screen restored the camera position but not its field of view. The paused FOV is now restored too, plus any FOV change you made in Settings.

### Tests
- New browser test: Custom auto-pauses when idle (a ranked run does not); motion blur blends in play but not on frozen or fresh-history frames; the paused FOV returns after Settings, offset by a FOV-setting change. Each fix was mutation-checked: undoing it fails its assertion.

## [1.12.16] — 2026-12-16 — Review fixes (pass AJ)

Patch from regression pass AJ, an independent full review of `src/` on v1.12.15. It found no P0–P2; four P3 (KNOWN_ISSUES AJ1–AJ4), AJ1 a side effect of the AI1 fix. Generator probes (466 lethal autopilot runs, including 144 rooftop-route runs) found nothing. CI and Pages for v1.12.15 were green.

### Fixed
- **Camera lurched forward on every resume (AJ1):** since 1.12.15, resuming snapped the camera onto the ball, removing the normal chase lag, and it then drifted back over about half a second. The camera is now kept as it was when the run paused. Returning to the pause screen from Customise or Settings and resuming both put it back exactly, so resuming is seamless again.
- **Background jittered over a paused run (AJ2):** after a hard landing or a Zen bump, Settings or Customise opened over the paused run kept shaking the camera until you resumed. There is no shake while time is frozen; it carries on when you resume.
- **Record times 0.1 s off (AJ3):** records and leaderboards rounded run time to tenths while the HUD and results round it down, so about half of all runs showed two different times (59.9s vs 1:00.0). Records and boards now round down too. Records saved earlier keep their stored time.
- **Results called a developer run a record (AJ4):** the results screen could say "First record for this mode." for a run with developer tools, which is never recorded. It now says "Developer tools — not recorded.", as the HUD does.

### Tests
- Updated browser test (passes AI/AJ): closing Customise or Settings over a paused run leaves the camera exactly as paused; no shake jitter while time is frozen; resuming continues from the paused camera; HUD and results label developer runs. New browser test: record and board times match the screens. Each fix was mutation-checked: undoing it fails its assertion.

## [1.12.15] — 2026-12-16 — Review fixes (pass AI)

Patch from regression pass AI, an independent full review of `src/` on v1.12.14. It found no P0–P2; two P3 (KNOWN_ISSUES AI1–AI2), AI1 a side effect of the AH1 fix. Generator probes (362 lethal autopilot runs across slider limits, single segments and Weekly twists) found nothing. CI and Pages for v1.12.14 were green.

### Fixed
- **Pause screen showed the studio's orbit view (AI1):** after closing Customise opened from the pause menu, the pause screen (and its screenshot) kept the orbit picture, and resuming started from the orbit camera and swung back. Closing Customise now redraws the run from the chase view, and resuming always starts from the chase view.
- **"New best!" on developer runs (AI2):** with developer tools used (slow motion, invincibility, autopilot) the HUD could say "New best!" although such runs are never recorded. It now says "Developer tools — not recorded", as Practice does.

### Tests
- New browser test: closing Customise over a paused run shows the chase view, resuming starts from it, and the HUD labels developer runs as not recorded. It fails on the v1.12.14 source.

## [1.12.14] — 2026-12-16 — Review fixes (pass AH)

Patch from regression pass AH, an independent full review of `src/` on v1.12.13. It found no P0–P2 and no regressions from recent fixes; three P3 (KNOWN_ISSUES AH1–AH3), one a side effect of the AG1 fix. CI and Pages for v1.12.13 were green.

### Fixed
- **Customise over a paused run: camera frozen (AH1):** opened from the pause menu, the studio's orbit view never moved (the "Orbit view / Chase view" button only changed its label), and FOV changes from Settings over a paused run did not show until you resumed. The camera and FOV now ease as normal there; the pause screen itself stays frozen.
- **Record rows mixed two runs (AH2):** since 1.12.13 a record's distance was the furthest any run went, while its score, time, date and race seed came from the best-scoring run. A record now describes its own run again, and a separate "furthest distance" is kept for distance achievements (*Diamond Edge*, *Grounded*, *Steady Hands*, *Inner Peace*, *Still Waters*) and "Zen best distance", which still never go down. Existing saves migrate automatically. Records saved by 1.12.13 may still show a distance from another run until they are beaten.
- **HUD distance one metre high (AH3):** the HUD and pause screen rounded the distance while results and records round it down, so they could differ by 1 m. All now show whole metres rounded down.

### Tests
- Updated browser test: a higher-scoring, shorter record run keeps its own distance, the furthest distance is kept, *Diamond Edge* progress uses it, and an old save migrates. New browser test: the orbit camera moves in Customise over a paused run; the HUD shows whole metres. Both fail on the v1.12.13 source.

## [1.12.13] — 2026-12-16 — Review fixes (pass AG)

Patch from regression pass AG, an independent full review of `src/` on v1.12.12. It found no P0–P2 and no regressions from the recent fixes; three P3 and one test gap (KNOWN_ISSUES AG1–AG4). CI and Pages for v1.12.12 were green.

### Fixed
- **Best distance could go down (AG1):** a new score record replaced the record's distance with that run's, even if shorter, so distance achievements' progress (*Diamond Edge*, *Grounded*, *Steady Hands*, *Still Waters*) and "Zen best distance" could go backwards. The record's distance now only ever rises. Unlocks were never lost.
- **Custom "Obstacle density ×0" (AG2):** hurdle fields, slalom pillars, split-path blocks and rooftop hazards still placed static obstacles. At density 0 there are now no blocks or pillars at all. Sliders and spinners follow the "Moving" slider as before. Generation at any other density is unchanged, so Daily, Weekly and ghosts are unaffected.
- **Zen near misses while invulnerable (AG3):** rolling through an obstacle during the brief invulnerability after a bump or catch scored a "Near miss" (and combo) for it. Passing through an obstacle now never scores.

### Tests (AG4 and the fixes)
- New unit tests: no static obstacles at density 0 (and plenty at 1); passing through while invulnerable scores nothing; a Daily reads the clock once, using a fake clock that changes day on every read (fails on v1.12.11, before the AF3 fix). New browser test: a higher-scoring but shorter record run keeps the best distance. The fix tests fail on the v1.12.12 source.
- **Golden replays regenerated** (`node tests/replay.js --update`): the Zen recording's near-miss count drops from 6 to 1 because five were passes through obstacles while invulnerable after a catch (AG3). Its trajectory, position and every other event count are unchanged, and no course changed, so `COURSE_GEN` stays 1.9.

## [1.12.12] — 2026-12-16 — Review fixes (pass AF)

Patch from regression pass AF, an independent full review of `src/` on v1.12.11. It found no P0–P2 and three P3 (KNOWN_ISSUES AF1–AF3). It re-verified the AE1 Time Trial cap (no off-by-one; slow motion cannot apply to ranked runs). CI and Pages for v1.12.11 were green.

### Fixed
- **Speed FOV after a restart; shake after a checkpoint restore (AF1):** a restart after a fast crash began with the previous run's wide speed FOV (up to +14°), easing back over about a second; restoring a Practice checkpoint kept crash shake and boost zoom. A new run now starts at its own FOV, and a checkpoint restore clears shake and zoom.
- **Zen: bumped obstacles stopped colliding (AF2):** after a Zen bump the obstacle never collided again for the rest of the run, though it was still drawn, so after a catch behind it the ball rolled straight through it. It now collides again once the ball is clear of it. A bumped obstacle still never scores a near miss or hurdle.
- **Daily clock read (AF3, robustness):** a Daily started on the stroke of midnight read the clock twice and could race one day's course while credited to the next. It now reads the clock once, as Weekly does.

### Tests
- New unit test: a bumped Zen obstacle re-arms once clear, collides on a second approach, and scores nothing. New browser test: FOV snaps on restart; a checkpoint restore clears shake and zoom. Both fail on the v1.12.11 source.

## [1.12.11] — 2026-12-16 — Review fixes (pass AE)

Patch from regression pass AE, an independent full review of `src/` on v1.12.10. It found no P0–P2 and two P3 (KNOWN_ISSUES AE1, AE2). Every recent drawn-vs-collision fix was re-verified (worst spinner-tip gap 2e-13 m over 148 spinners × 4 times). CI and Pages for v1.12.10 were green.

### Fixed
- **Time Trial last frame (AE1):** the final frame was simulated in full before the time limit was checked, so distance travelled after the clock ran out still counted: about 0.6 m at 60 fps, more at low frame rates or after a stall (5.4 m in the test). A crash in that overshoot also counted as a crash instead of "Time!". The simulation now stops exactly at the limit, so Time Trial results no longer depend on frame rate.
- **Crash shake and boost zoom after a restart (AE2):** restarting within about 0.4 s of a crash or boost started the new run with leftover camera shake or zoom. Both now reset when a run starts.

### Tests
- New browser test: a Time Trial with 4 ms left and a 0.2 s frame moves no further than the remaining time allows and ends on "Time!"; a restart clears shake and zoom. Fails on the v1.12.10 source.

## [1.12.10] — 2026-12-16 — Review fixes (pass AD)

Patch from regression pass AD, an independent full review of `src/` on v1.12.9. It found no P0–P2 and one P3 (KNOWN_ISSUES AD1), plus one test gap. It re-verified every recent drawn-versus-collision, scoring and window fix. CI and Pages for v1.12.9 were green.

### Fixed
- **Spinner bar tips (AD1):** the bar collides as a capsule reaching half its thickness past each end, but was drawn stopping at its nominal length, so the tips collided up to 0.18 m before the drawn bar. The bar is now drawn that much longer, so its ends are where they collide. Collision is unchanged, so records and ghosts are unaffected.

### Tests
- The drawn-vs-collision browser test now also checks the spinner bar's drawn length against its collision reach (fails on the v1.12.9 renderer).
- New browser test: a Practice checkpoint clears the per-row hop marker, the obstacle hurdle flags and the flight count, so the same hurdle can score again after a restore (the AC1 checkpoint clause).

## [1.12.9] — 2026-12-16 — Review fixes (pass AC)

Patch from regression pass AC, an independent full review of `src/` on v1.12.8. It found no P0–P2 and one P3 (KNOWN_ISSUES AC1). It also re-checked the pass-AB fixes (obstacle window, collapse window, spinner debris) and found them sound. CI and Pages for v1.12.8 were green.

### Fixed
- **Double hurdles over a seam (AC1):** in the Hurdle field, blocks sit 0.25 m apart, so a single hop over the seam between two blocks scored two hurdles (+60 × combo each, two combo steps, and two towards *Steeplechase* / *Hurdler*). A hop now scores at most one hurdle per row of blocks. Hops over separate rows still each score.

### Tests
- New unit test: one hop over the seam between two blocks scores exactly one hurdle, though both blocks were under it. Fails on the v1.12.8 physics.

## [1.12.8] — 2026-12-16 — Review fixes (pass AB)

Patch from regression pass AB, an independent full review of `src/` on v1.12.7. It found no P0/P1, one P2 and three P3 (KNOWN_ISSUES AB1–AB4). CI and Pages for v1.12.7 were green.

### Fixed
- **Spinners never scored near-misses or hurdles; long bar tips did not collide (AB1, P2):** obstacles were only checked one 2 m row either side of the ball, but a spinner scores only once the ball is more than its bar length past it, so spinner near-misses and hurdles never counted in any mode. On wide Custom tracks (width ≥ ~1.1) the tips of the longer bars were drawn but did not collide. The check window is now sized from the longest obstacle actually on the track (2 rows either side on default tracks, up to 4 on the widest), so spinners score and their whole bar collides.
- **Spinner crash debris (AB2):** the shattered obstacle appeared 2 m from the spinner when hit from a neighbouring row. It now appears at the obstacle.
- **Collapsing platforms (AB3):** triggered tiles stopped falling as soon as the ball rolled 6 m on, so at normal speeds they never visibly collapsed. They now keep falling while still in view behind the ball.

### Known, accepted
- **AB4 (P3, cosmetic):** on banked turns where the bank changes along a row, the ball can float or sink up to 0.17 m at the very edge of a tile, because tiles are drawn flat at the mid-row bank. Fixing it needs twisted tile geometry; logged in KNOWN_ISSUES.

### Tests
- New unit tests: spinner near-miss and hurdle events, collision at the tip of a 4.7 m bar, the crash position used for debris, the check window covering every generated obstacle at widths 1.0 and 1.6, and collapsing tiles still falling 8 m behind the ball. They fail on the v1.12.7 physics.

## [1.12.7] — 2026-12-16 — Review fixes (pass AA)

Patch from regression pass AA, an independent full review of `src/` on v1.12.6, with a mandatory check that everything drawn matches what collides. It found **one P1** and two P3 (KNOWN_ISSUES AA1–AA3). CI and Pages for v1.12.6 were green.

### Fixed
- **Spinner bars drawn mirrored (AA1, P1):** a rotating spinner's bar was drawn reflected across the lane from the bar that collides, and turning the other way. The two only agreed when the bar lay straight across or straight along the lane, so threading past or hurdling a spinner could crash into a bar that wasn't drawn. The bar is now drawn exactly where it collides. Collision itself is unchanged, so records and ghosts are unaffected.
- **Spinner hub (AA2):** the centre post was drawn wider and taller than anything that collides. It now matches the bar's thickness and height.
- **Hurdles scored from a tunnel roof (AA3):** a hop on a tunnel roof scored "Hurdle" for an obstacle inside the tunnel below. A hurdle now requires taking off below the obstacle's top.

### Tests
- New browser test comparing drawn geometry with collision geometry: spinner bar direction at five angles, hub size, slider position and moving-tile position. It fails on the v1.12.6 renderer; the slider and tile checks guard the Z1 fix.
- New unit test: no hurdle for an obstacle below the take-off point; fails on the v1.12.6 physics.

## [1.12.6] — 2026-12-16 — Review fixes (pass Z)

Patch from regression pass Z, an independent full review of `src/` on v1.12.5. Unlike passes Q–Y, this reviewer also read the generator and physics internals in full. It found **one P1** and three P3 (KNOWN_ISSUES Z1–Z4). CI and Pages for v1.12.5 were green.

### Fixed
- **Moving obstacles drawn where they collide (Z1, P1):** moving platforms, spinners and sliders were drawn on the page clock (time since the page loaded, including menus, the countdown and pauses), while collisions use the run's own simulation clock. The two never agreed, so a slider could look clear while its collision box sat in the lane, a spinner's bar pointed the wrong way, and a moving platform could be drawn metres from where it really was. The track is now drawn on the simulation clock, so what you see is exactly what you hit. Present since v0.9.0; the bots and corridor tests never noticed because the safe corridor avoids every obstacle's full sweep.
- **Held steering on an instant restart (Z2):** a steering key held while pressing R (or Space on the results screen) was dropped until key auto-repeat re-added it, or never on systems with key repeat off. Held keys now carry into the new run.
- **Effect previews in Customise over a paused run (Z3):** jump and landing effect previews hung motionless, and the trail collapsed onto the sphere on any paused screen other than the pause screen. Effects now play, and the trail holds still while time is frozen.
- **Save backup when validation fails (Z4, robustness):** if checking a save ever threw, the game said a backup was kept but never wrote one. It now keeps the backup, as the unreadable-save path already did.

### Tests
- New browser test for all four fixes; it was checked to fail on the v1.12.5 source.

## [1.12.5] — 2026-12-16 — Review fixes (pass Y)

Patch from regression pass Y, an independent full review of `src/` on v1.12.4. It found no P0–P2 and three P3 (KNOWN_ISSUES Y1–Y3). CI and Pages for v1.12.4 were green.

### Fixed
- **Rainbow colours in the studio opened from the pause menu (Y1):** v1.12.4 froze the colour cycle whenever the game was paused, which also froze the studio's live preview when it was opened from the pause menu, so the Rainbow and cycling-speed controls looked broken. The cycle now stops only while the pause screen itself is showing. This was a 1.12.4 regression.
- **Restart key over a paused run (Y2):** R (or gamepad Y) restarted a paused run from Settings, Customise or another screen opened from the pause menu, and with the pause menu's "Quit this run?" dialog open. This threw the run away with no prompt. Over a paused run, R now works only on the pause screen itself, with no dialog open.
- **Practice checkpoint count (Y3):** the Practice HUD showed "Checkpoints 1" even with checkpoints off, and counted the start point when they were on. It now shows only when checkpoints are on, and counts the checkpoints actually saved.

### Tests
- New browser test for all three fixes; it was checked to fail on the v1.12.4 source.

## [1.12.4] — 2026-12-16 — Review fixes (pass X)

Patch from regression pass X, an independent full review of `src/` on v1.12.3. It found no P0–P2 and five P3 (KNOWN_ISSUES X1–X5). v1.12.3's CI was green, which confirms the jump-test flake fix.

### Fixed
- **Menu Daily card spacing (X1):** the card's text block no longer collapses the card's grid gap. This was a 1.12.3 regression.
- **Pixel-density watcher on older Safari (X2):** the watcher falls back to `addListener` / `removeListener`.
- **XP for instant runs (X4):** the flat 10 XP every run earned now ramps in over the first 10 s of the run. Before, repeatedly finishing Zen (or crashing in any mode) at once earned XP without playing. Distance and bonus XP are unchanged.
- **Rainbow themes while paused (X5):** the colour cycle stops while the game is paused, so the paused frame freezes again and the page stops restyling (*Aurora Borealis*, *Holographic*, *Rainbow Rush*).

### Tests (X3)
- The two input tests restore auto-pause, the gamepad API and the event hook in a `finally` block.
- `stepUntil` now fails if the run pauses while auto-pause is held off, instead of silently resuming it. That would be a real pause from game code.

## [1.12.3] — 2026-12-15 — Review fixes (pass W)

Patch from regression pass W, an independent full review of `src/` on v1.12.2. It found no P0–P2 and one P3 (KNOWN_ISSUES W1). It also confirmed the 1.12.2 GPU-rebuild change with 62 headless checks across presets, the Automatic ladder, anti-aliasing swaps and WebGL context loss.

### Fixed
- **Menu focus at midnight (W1):** the main menu's *Play daily* button is no longer rebuilt when the Daily card refreshes, so keyboard and gamepad focus stay on it.
- **CI flake, second round:** CI for v1.12.2 failed again on the two jump-input browser tests (Pages deployed; the build was locally green). The 1.12.2 change made the landing wait deterministic, but on the runner a headless blur / visibility event auto-paused the run just as the jump key was sent, so the press was ignored. The blur listener now calls `Main.autoPause()` through the object, and the two input tests switch auto-pause off while they send keys (the *blur auto-pauses a run* test still covers the real behaviour). Both tests also wait for the ground by stepping the game in fixed frames.
- **Screen pixel density:** moving the window to a display with a different pixel density now resizes the renderer. No resize event fires in that case, so the game watches the ratio itself. Before 1.12.2 any settings change happened to fix this; it is now handled on purpose.

## [1.12.2] — 2026-12-15 — Review fixes (pass V) and a CI flake

Patch from regression pass V, an independent full review of all of `src/` on v1.12.1 (including all of `render.js` and the track generator). It found no P0–P2 and four P3 (KNOWN_ISSUES V1–V4).

### Fixed
- **Rollover without a screen rebuild (V1):** at midnight / Monday, the Daily and Weekly cards now update their own text in place. Keyboard focus, scroll position, open sections and text typed into a field are kept. The 1.12.1 rollover rebuilt the whole Modes screen and moved focus to *Play Classic*.
- **Main menu at midnight (V2):** the menu's Daily card and *Daily best* figure also follow the new day.
- **Gamepad menu repeat (V3):** the 0.2 s repeat now uses the real frame time, so it is the same at 30, 60 and 144 Hz.
- **Settings sliders (V4):** re-applying settings no longer rebuilds the sphere or resizes the renderer and its post-processing targets unless detail, resolution, anti-aliasing, bloom or motion blur actually changed. Dragging the FOV, text-size or HUD-scale slider no longer recreates GPU resources on every input event.

### Tests
- **CI:** CI for v1.12.1 failed on a timing-sensitive browser test (jump keys: the fast-fall flight waited up to 5 s for a landing in real time on a slow runner). The same subtest had failed once before, at v1.9.9. The game was not at fault; GitHub Pages had deployed the same, locally green build. The test now steps the game in fixed 1/60 s frames inside the page (resuming a headless focus pause) while still sending real key events.
- **New browser test:** rollover in place (screen node, focus and typed input kept; new day/week shown on the Modes screen and the menu) and GPU rebuilds only on real changes.

## [1.12.1] — 2026-12-15 — Review fixes (pass U)

Patch from regression pass U, an independent full review of `src/` on v1.12.0. It found no P0–P2: four P3 and one text item (KNOWN_ISSUES U1–U5).

### Fixed
- **Zen idle detection, rewritten to be frame-rate independent (U1, U2):**
  - Activity now means the steering moved by more than 0.12 within a 1.5 s window of run time, or a fast-fall press. Jumps count as before.
  - A held, stuck, drifting or noisy stick is idle at any frame rate.
  - Gentle corrections count at 60, 120, 144 and 240 fps alike. The 1.12.0 rule summed per-frame changes, so it let a drifting stick keep Zen running and filtered out slow corrections on high-refresh screens.
- **Weekly countdown on DST days (U3):** it now targets Monday 00:00 even in time zones where daylight saving starts at Sunday midnight. Before, it was one hour late there.
- **Mode cards at rollover (U4):** the Daily and Weekly cards redraw when the day or week changes while the Modes screen is open.
- **Ghost setting text (U5):** it now mentions the Weekly Challenge.

## [1.12.0] — 2026-12-15 — Weekly Challenge

### Added
- **Weekly Challenge mode:**
  - One course per ISO week (Monday–Sunday, local time), the same for everyone, keyed by `COURSE_GEN` like the Daily.
  - Each week also has one rule twist, fixed for the whole week: *Standard rules*, *Low gravity*, *Fast start*, *Narrow track*, *Busy course* or *Tunnel week*. Every twist passes the reachability suite (12 seeds × 4 km each, 0 deaths, 0 static problems).
  - Its own weekly best, attempt count and per-week history; this week's best is saved as the weekly ghost. It also has a record and a leaderboard tab like every ranked mode.
  - The mode card shows the week, the twist and a countdown to Monday; the HUD shows the twist; the Statistics screen has a Weekly section.
  - Seed links are not offered for it (the course is fixed by the week), matching the Daily.
- **Achievements:** *Week One* (play a Weekly Challenge) and *Season Ticket* (play it in 4 different weeks). There are now 71 achievements (README corrected: it still said 67).
- **Saves:** older saves gain an empty weekly block; bad weekly data is dropped on load (week keys must look like `2026-W51`, at most 300 weeks kept).

### Changed
- The Daily Challenge text no longer says "on this version": since 1.10.0 the course only changes when course generation does.

### Fixed (regression pass T: no P0–P2; KNOWN_ISSUES T1–T4)
- **Zen idle pause:** small analogue-stick corrections now count as activity (they add up), so a gamepad player making fine corrections is no longer paused mid-play. A held or stuck input still counts as idle. Changes under 0.005 per frame are ignored as noise; the full-suite run caught a first threshold (0.02) that smooth stick motion never reached. (T1)
- **Menu after a fast run:** the preview distance starts again from the preset's for the menu demo and every new run, so the track end is never drawn short of its fog. (T2)
- **Vibration:** the crash and fall patterns always play, even right after a landing pulse. (T3)
- **Replay suite:** the printed coyote-jump count no longer includes buffered jumps; it now reports the real figure. (T4)

## [1.11.0] — 2026-12-15 — Feel

### Added
- **Speed-based preview distance:**
  - At high speed the drawn track, and the fog that hides its end, reach at least 1.2 s ahead, up to 220 m, on every graphics preset.
  - Ultra Low (115 m) previously showed less than 0.8 s at 150 u/s in Custom and Practice (audit G9).
  - The distance grows quickly with speed and shrinks slowly, so the view does not pump.
- **Optional vibration** (Settings → Controls → Vibration: *Touch devices* (default) / *On* / *Off*):
  - short pulses on crashes, falls and hard landings, at most one every 60 ms;
  - only shown where the browser supports vibration.

### Unchanged by design
- Wind audio already rose with speed (volume ∝ speed², brighter filter). It was checked and left as it is.

### Fixed (regression pass S: no P0–P2; KNOWN_ISSUES S1–S3)
- **Zen idle pause:**
  - Only changes count as activity: a held or stuck key, stick or touch no longer keeps an unattended Zen run going. (S1)
  - Resuming from pause starts a fresh 30 s window. (S2)
- **Replay suite** (S3):
  - A fourth case per mode rolls off edges and presses jump 1–14 steps later, so coyote-time changes are now caught.
  - A run that outlives its recording now fails cleanly instead of crashing the test.
  - The original 21 golden runs are unchanged.

## [1.10.0] — 2026-12-15 — Replay & Performance

### Added
- **Replay regression suite** (`tests/replay.js`, in run-all and CI):
  - 21 recorded runs: 7 modes × 3 seeds, one "wild" input stream per mode with heavy noise and full-lock bursts, 30 s each at the fixed 120 Hz step.
  - Each run is checked twice. The recording and its replay must match step for step, and the replay must match a committed golden outcome (`tests/golden/replays.json`): alive/cause, position, event counts and a trace hash every second.
  - Any change to physics or course generation that alters a run fails the suite. Changing a physics constant by 0.03 % fails all 21 cases.
- **Course generation id (`COURSE_GEN`)** in `src/track.js`. Daily seeds and ghost data are keyed by it instead of by the release number, so releases that do not change the course no longer reset saved ghosts or change today's Daily. It stays `1.9`, so existing ghosts remain valid. When the replay suite fails because a course really changed, it prints a hint to bump `COURSE_GEN`.

### Changed
- **Zen pauses itself** after 30 s with no steering, jump or drop input (`Main.ZEN_IDLE`). An unattended tab no longer piles up lifetime distance, time or Zen achievements. (Pass R)
- **Performance:** number formatting (`fmtNum`, used by the HUD and the results screen) uses a small hand-written thousands formatter, about 3× faster than `toLocaleString`. A unit test checks that it gives identical text. The profile behind this change is in PERFORMANCE.md (v1.10.0 check).

### Fixed (regression pass R: no P0–P2; KNOWN_ISSUES R1–R2)
- Restarting a Zen run no longer adds to the *Restarts* statistic. (R1)
- Idle Zen farming of lifetime distance and time: see "Zen pauses itself" above. (R2)

## [1.9.19] — 2026-12-15 — Zen records policy and review fixes (pass Q)

### Changed (owner decision)
- **Zen and records:**
  - Zen now counts toward lifetime *Time played* and *Total distance*, its own new *Time in Zen* / *Distance in Zen* statistics and Zen-specific achievements.
  - Zen keeps its own record, separate from the competitive modes. It no longer affects the run count, skill statistics, best-ofs, per-run achievements or the menu's headline *Personal best*.
  - See KNOWN_ISSUES "Zen and records".
- **New Zen achievements:** *Still Waters* (5,000 m in one Zen run) and *Meditation* (30 minutes in Zen in total).
- The statistics screen has a Zen section, and the Zen mode text says how Zen counts.

### Fixed (regression pass Q: no P0–P2; KNOWN_ISSUES Q1–Q2)
- The Custom card's "Best on these rules" updates as the rules are edited.
- The Custom speed sliders always show the effective (clamped) values.

## [1.9.18] — 2026-12-15 — Review fixes (pass P)

Patch from regression pass P, an independent full review of `src/` on v1.9.17. It found one P1 and two P3 defects (KNOWN_ISSUES P1–P3).

### Fixed
- **Endless fall loop on collapsing platforms (P1):** in Zen and invincible Practice, a catch now rebuilds the collapsed platforms ahead, as a checkpoint restart does. Before, falling mid-way through a Collapsing-platforms segment could drop the sphere into the same hole after every catch.
- **Shared seed links:** a `?seed=` link is only used by a mode that can reproduce the course, and only by the mode it names. Playing Zen first no longer uses it up.
- **Import during a run:** importing a save while a run is paused ends that run without writing it into the imported profile.

## [1.9.17] — 2026-12-15 — Review fixes (pass O)

Patch from regression pass O, an independent full review of `src/` on v1.9.16. It found one P2 and one P3, with no P0/P1. Details are in KNOWN_ISSUES O1–O2.

### Fixed
- **Reset progress keeps your settings:** key bindings, graphics, audio and accessibility options (for example flash reduction) are no longer reset along with progress. The confirmation dialog lists what is reset and what is kept.
- **Slow ramp launches:** leaving a ramp is always a launch, even at 10 u/s, so a coyote jump can never be stacked on a ramp and "Ramp launches" counts every one.

## [1.9.16] — 2026-12-15 — Review fixes (pass N)

Patch from regression pass N, an independent full review of `src/` on v1.9.15. It found no P0–P2 defects and confirmed the jump timers and the 1.9.15 gap and recovery rules. One P3 was fixed. One judgement call was kept by design (KNOWN_ISSUES N1–N2).

### Fixed
- **Settings and the live run:** *Restore default settings* and *Import save* from the pause menu now update Manual jump and Fast fall for the current run too.

## [1.9.15] — 2026-12-15 — Review fixes (pass M)

Patch from regression pass M, an independent full review of `src/` on v1.9.14. It confirmed the jump timers. It found two P2 scoring holes and one P3 setting bug. Details are in KNOWN_ISSUES M1–M3.

### Fixed
- **Coyote side hops:** a coyote jump takes off from the last supported spot, so rolling off a side edge and coyote-jumping back no longer scores "Gap jump" or a rooftop chain. Support along the take-off line is checked within 0.5 m, because tracks narrow and curve. Real gaps and roof-to-roof jumps still score.
- **Zen catches:** the landing after a void-fall catch earns no rooftop, gap or perfect-landing bonus and resets the rooftop chain.
- **Manual jump setting:** turning it on from the pause menu applies at once (turning it off already did).

## [1.9.14] — 2026-12-15 — Review fixes (pass L)

Patch from regression pass L, an independent full review of `src/` on v1.9.13. It confirmed the jump timers. It found one P1 scoring exploit and three P3 defects, one of which was a 1.9.13 regression. Details are in KNOWN_ISSUES L1–L4.

### Fixed
- **Gap-jump farming (P1):** hopping sideways so that the ball's centre briefly passed the track edge, or a roof's open side, no longer scores "Gap jump" or a rooftop chain landing. A gap counts only when the track is open along the take-off line too. Real gaps and roof-to-roof jumps still score.
- **Recovery reset (1.9.13 regression):** a comment in `Physics.recover` had disabled the boost and fast-fall reset; restored.
- ***Mirror World*:** needs inverted steering for the whole run, not just at the end.
- **Fast fall setting:** changing it from the pause menu applies at once.

## [1.9.13] — 2026-12-15 — Review fixes (pass K)

Patch from regression pass K, an independent full review of `src/` on v1.9.12. It confirmed the jump buffer and coyote logic. It found four P3 defects, with no P0–P2 and no regressions. Details are in KNOWN_ISSUES K1–K4.

### Fixed
- **Jump help text:** the menu tip and How to play show the real coyote time (50 ms) and buffer (100 ms), read from `PHYS`, so they stay correct after tuning.
- **Zen recovery:** air time from falling into the void no longer turns the next landing into a "Perfect landing".
- **Practice XP:** finishing a run again after *Restart from checkpoint* earns only XP that run had not earned yet.
- **Results hint:** with Practice checkpoints, the hint says R goes to the last checkpoint.

## [1.9.12] — 2026-12-15 — Jump forgiveness tuning (owner request)

The existing jump buffer and coyote timers were tuned. No second timer was added, and both are plain seconds in `PHYS` (`src/track.js`), run on the fixed 120 Hz simulation step, so they do not depend on the frame rate.

### Changed
- **Jump buffer stays 100 ms** (`PHYS.JUMP_BUF = 0.1`). Space or ↑ pressed up to 100 ms before landing jumps once, on the first grounded step. The press is used once. A held key never repeats, because keyboard auto-repeat, the gamepad button and the touch button each send one request per press. An older press expires.
- **Coyote time 100 ms → 50 ms** (`PHYS.COYOTE = 0.05`). One normal jump is still allowed just after rolling off a track edge, but never after a jump or a ramp launch, and only once.

### Tests
- New unit tests cover:
  - early presses (1–10 steps before landing): the jump fires exactly on the first grounded step;
  - expired presses (14+ steps before landing);
  - a late press (just after landing): jumps at once;
  - mashing in the air: one jump per landing, never a mid-air jump;
  - the buffer is consumed;
  - coyote presses 1–4 steps after an edge are allowed; 8+ steps are refused, checked while still airborne;
  - the coyote jump is spent once;
  - no coyote after a manual takeoff.
- The existing tests are unchanged and pass:
  - jump arc and height at 12, 30 and 90 u/s;
  - no double jump;
  - no jump on top of a ramp launch;
  - tunnels (ground and rooftop routes);
  - reachability;
  - stress (1,000 hopping-bot jumps);
  - the browser jump-key test (↑ / W / Space, held key does not repeat).

## [1.9.11] — 2026-12-15 — Review fixes (pass J)

Patch from regression pass J, an independent full review of `src/`. It found one P2 and three P3 defects, with no P0/P1 and no regressions. Details are in KNOWN_ISSUES J1–J4.

### Fixed
- **Practice checkpoints after a crash:** the results screen of a Practice run with checkpoints has *Restart from checkpoint*, and R there goes to the checkpoint too.
  - Before, the checkpoint was lost once the results appeared, and touch players could never use it after a crash.
  - The developer *Last checkpoint* on a finished run now reopens it as a normal run, replacing the 1.9.5 guard; the next crash shows results again.
- **Theater mode** follows *Restore default settings* and *Import save* immediately.
- **Level cap:** the menu shows "Max level" at level 99 instead of an ever-growing "5,000 / 1,144 XP".
- **Developer-tool runs** no longer show "Experience +N" on the results screen; they earn none.

## [1.9.10] — 2026-12-15 — Review fixes (pass I)

Patch from regression pass I, an independent full review of `src/`. It found one P2 edge case and one P3 label, with no P0/P1 and no regressions. It also fixes a CI test flake. Details are in KNOWN_ISSUES I1–I3.

### Fixed
- **Custom:** when every picked segment has zero weight (for example only jump segments with Jump frequency 0), the pick order no longer changes the course. Before, it did, while the course code and course best stayed the same.
- **Seed links:** the menu's *Play* button names the mode from the link, matching the toast.

### Tests
- The fast-fall check holds S from the jump press. Waiting to see the ball airborne first could take most of a short hop on a slow runner, so the v1.9.9 CI run failed once.
- The browser suite passes 38/38 with every CPU core loaded twice over.
- New unit test: pick order with zero-weight segments.

## [1.9.9] — 2026-12-15 — Review fixes (pass H)

Patch from regression pass H, an independent full review of `src/`. It found five P3 defects, no P0–P2 and no regressions. Details are in KNOWN_ISSUES H1–H5.

### Fixed
- **Custom *Same seed*** replays count toward the same course best. Before, they started a second, separate best and said "First run with these rules".
- **Seed links carry the mode** (`?seed=…&mode=…`, plus the Time Trial duration), so *Play* races the same course in the same mode.
  - Before, a link from Hardcore, Rooftop, Precision or Time Trial opened Classic on that seed, which is a different course.
  - The button is unavailable for Zen, Custom and Practice, whose courses also depend on their own settings. It is also unavailable for the Daily, as before.
- **Texts:**
  - the Rooftop Challenge card now says roof distance scores 13×, matching the game;
  - the tutorial and *How to play* no longer say shards build combos (they score at the current multiplier).
- **Statistics:** restarting a developer-tool run no longer counts toward Restarts.

## [1.9.8] — 2026-12-15 — Review fixes (pass G) and CI hardening

Patch from regression pass G, an independent full review of `src/`. It found five P3 defects, one of them a text regression from 1.9.7, and no P0–P2. The release also hardens the browser tests against slow CI runners. Details are in KNOWN_ISSUES G1–G6.

### Fixed
- **Daily:** the day's first run is no longer announced as a new personal best or as "First record for this mode". The results now say "First run on today's course".
- ***Habit Forming*** counts Daily Challenge days, not attempts. It now reads "Play the Daily Challenge on 7 different days". Players who already unlocked it keep it.
- **Graphics:** with the Custom preset, turning Reduced motion on and off no longer switches off the saved Motion blur setting.
- **Controls:** binding a second key to an action with no keys no longer leaves an empty slot, which caused a bogus "Duplicate bindings: —" warning.
- **Statistics:** restarting from the pause menu (the only way on touch) now counts toward Restarts.

### Tests
- The browser suite's steering, jump and gamepad checks now wait for the game to respond, or for a number of game frames, instead of a fixed time.
  - The v1.9.7 CI run failed twice on these fixed waits: a 200 ms key hold moved the ball only 0.02 on a slow runner.
  - The suite now passes locally with every CPU core loaded twice over.
- New browser test for the fixes above.

## [1.9.7] — 2026-12-15 — Review fixes (pass F)

Patch from regression pass F, an independent full review of `src/`. It found three P3 defects and no regressions from earlier fixes. Details are in KNOWN_ISSUES F1–F3.

### Fixed
- **Daily Challenge:** the HUD and the results compare with today's best, as the mode says ("Beat your daily best"), instead of the all-time daily record from a different course. The all-time record is still kept in Statistics.
- **Studio:** pressing C inside the studio no longer reopens it and wipes undo/redo.
- **Studio:** an edit made in the last half second is also saved when the tab is hidden, not only when it is closed. On phones, a hidden tab can be discarded without a close event.

## [1.9.6] — 2026-12-15 — Review fixes (pass E)

Patch from regression pass E, an independent full review of `src/`. It found four defects, none P0 or P1. Details are in KNOWN_ISSUES Q1–Q4.

### Fixed
- **Graphics:**
  - Switching from *Automatic* to a fixed preset (or Custom) restores full resolution. The automatic down-scaling used to stay in effect until a reload. On a slow device, *Low* could render at about 37 % resolution.
  - Picking *Automatic* again starts from its first tier.
- **Touch:** the ▼ fast-fall button stays when *Manual jump* is off. Fast fall still worked, but touch players had no button for it.
- **Time Trial:** a crash in the very last frame counts as a crash, not as a finished trial.
- **Game modes:** the Custom card no longer shows the old, frozen Custom record. Custom bests are per course, in the course panel.

## [1.9.5] — 2026-12-15 — Review fixes (pass D)

Patch from regression pass D, an independent full review of `src/`. Details are in KNOWN_ISSUES Z1–Z8.

### Fixed
- **The same seed gives the same course for everyone.**
  - Jump landings were sized using the player's *Manual jump* setting, so the Daily Challenge, seed links and course codes laid out differently for players who had turned it off, and a ghost could be shown on a different layout.
  - Landings are now sized from the mode alone. This changes nothing for players with manual jump on (the default). Players with it off get the slightly longer landings everyone else already had.
- **Zen (and invincible Practice) can be finished.**
  - A *Finish run* button on the pause menu ends the run with a results screen. The run counts toward records, stats and XP.
  - *Inner Peace* (1,000 m in one Zen run) and *Well Rounded* (play every mode) could not be unlocked before. Starting a mode now counts toward *Well Rounded*.
- **Custom keeps its own best:** the HUD and results compare against the best for the current rules (the course best), not a single Custom record across all rules. Existing Custom records stay in the save.
- **Developer *Spawn next*** can no longer carry into the next run. A new run always clears the forced segment.
- **Touch controls** no longer disappear after changing a setting while paused.
- **Reset progress from the pause menu** returns to the main menu properly, ending the paused run.
- ***Last checkpoint*** does nothing on a finished Practice run. Before, it could leave the game stuck with no results screen.
- **Rooftop Challenge** shows the real roof multiplier (13× distance points), not "double".

## [1.9.4] — 2026-12-15 — Review fixes (pass C)

Patch from regression pass C, an independent full review of `src/`, plus a CI flake. Details are in KNOWN_ISSUES Y1–Y7.

### Fixed
- **Zen:** a fall at the default speed (30) or faster could trap the sphere in an endless fall-and-catch loop. The track behind the recovery point had already been removed.
  - The track behind the recovery point is now kept.
  - Recovery never lands on removed rows.
- **A run is no longer thrown away by restarting during the death animation.** Pressing Space/Enter, gamepad A or R in the second after a crash used to start a new run without saving the old one. The record, ghost, Daily result, stats and XP now count first.
- **Practice checkpoints** keep the sphere's height. A checkpoint saved on a raised surface no longer kills you on restart, and shards come back.
- **Esc in a pause-menu dialog** closes the dialog and stays paused, instead of resuming the run.
- **Imported saves:** `__proto__` keys are ignored, the last-run summary is validated, and an export whose save is empty is rejected instead of resetting everything.
- **Course codes:** a malformed code shows a readable message instead of a raw browser error.
- **README:** the scoring bonuses are listed correctly. There is no airtime bonus.

### Tests
- New unit and browser tests for the fixes above. The Zen test falls at speeds 30 and 70 on three seeds, with the game's track trimming.
- Browser suite:
  - page-boot waits are raised from 15 s to 45 s;
  - the touch steer check holds until the car moves.

  The v1.9.3 CI run failed once on a 15 s boot wait on a slow runner. Every suite passed on two local runs and on a fresh clone.

## [1.9.3] — 2026-12-15 — Review fixes (pass B)

Patch from regression pass B, an independent full review of `src/`. Details are in KNOWN_ISSUES X1–X8.

### Fixed
- **Crafted links and saves can no longer break the game:**
  - Segment, theme, tunnel and mode lookups no longer resolve built-in object names such as `constructor`.
  - A crafted `?course=` link could crash every Custom run. An imported save naming such a theme failed on every load, and recovering meant clearing site data.
  - Saved segment lists are now checked against the catalogue.
- **Developer tools and ranked runs:**
  - The developer panel can no longer be opened in a paused ranked run.
  - *Speed ±10*, *Spawn next* and the route view refuse ranked runs and mark any other run unranked.
  - The route view is switched off when a ranked run starts.
  - Developer-tool runs no longer earn XP.
- **Course codes** list segments in catalogue order, so the same rules always give the same code and the same course best.

  Course bests saved under 1.9.0–1.9.2 with segments picked out of catalogue order stay in the save, but they are no longer matched.
- **Race seed** is no longer offered for Zen and Custom records, whose course also depends on settings the record does not keep.
- **Studio:** an edit made in the last half second before closing the tab is saved, and a pending save can no longer bring back a theme you have just switched away from.
- **Menu personal best** no longer includes Custom runs, which keep their own course bests.

## [1.9.2] — 2026-12-15 — Review fixes (pass A)

Patch from regression pass A: an independent full review of `src/`, plus a CI flake. Details are in KNOWN_ISSUES W1–W9.

### Fixed
- **Theme names with emoji:** cutting a long name could split an emoji. Sharing, renaming or duplicating such a theme then failed. Names are now cut on whole characters.
- **Developer tools never affect ranked runs:**
  - slow motion no longer applies in competitive modes;
  - turning on slow motion, invincibility or autopilot mid-run now marks the run unranked: no records, stats or achievements.
- **Theater mode** is saved with the settings and hides the HUD (the pause button stays).
- **Ghosts survive control changes:** jump and fast-fall settings no longer change the course fingerprint, so changing controls keeps your ghosts.
- **Duplicate theme** respects the theme limit.
- **Daily history** keeps only valid date keys and the newest 800 days.
- **A Daily run that ends after midnight** is credited to the day it started.

### Tests
- New unit test for the fixes above, and a new browser test that developer tools never affect ranked runs and that they mark unranked runs.
- The deploy suite's two steer checks now hold the key until the car moves (3 s limit), instead of a fixed 250 ms. On a slow shared CI runner, 250 ms of wall time can be too few frames; this made the v1.9.1 CI run fail once, although the game was unchanged in that area.

## [1.9.1] — 2026-12-15 — Review fixes

Patch from regression pass 1, an independent code review of everything added in 1.4–1.9. Details are in KNOWN_ISSUES V1–V6.

### Fixed
- **Ghost timing:** the ghost ran about 0.1 s ahead of the run it recorded (about 8 m at top speed). It now matches to within a frame.
- **Daily ghost:** the Daily Challenge now keeps a ghost of today's best, not only of an all-time daily record.
- **Course names** are cut on whole characters, so long emoji names can no longer break *Copy course code* / *Copy course link*.
- **Course and seed links** are built from the page URL, so they also work from `file://` in browsers where `location.origin` is `"null"`.
- **A `?course=` link is applied once:** reloading the page no longer overwrites later Custom edits.
- **Custom bests** follow the seed actually raced (for example from a seed link) instead of the Custom seed field.

## [1.9.0] — 2026-12-15 — Course Codes

Purpose: build your own course rules and share them without any server.

### Added
- **Course codes** (Modes → Custom → *Course code*):
  - Name your course, then copy it as a compact `PC1.` code or as a `?course=` link. It holds every Custom rule: speeds, acceleration, gravity, jump height, width, obstacle, jump and moving-obstacle densities, the seed and the segment list.
  - Paste a code or link to load it.
  - Opening a `?course=` link loads the rules into Custom.
  - Codes are validated strictly: every value is clamped, unknown segments are dropped, and bad or incomplete codes are rejected with a message without changing anything.
- **Per-course bests:** each set of rules (the name excluded) keeps its own best, shown in the panel.

### Changed
- **Pages deploy workflow:** split into build and deploy jobs, as in GitHub's Pages template, and a newer push now waits instead of cancelling a deployment. Deploying in the same job as the upload intermittently failed on GitHub's side (2 of 6 deploys in this cycle).
- The daily challenge course changes with this version, as it does with every minor version.

## [1.8.0] — 2026-12-15 — Ghost Race

Purpose: race your own best run.

### Added
- **Ghost race.** In Classic, Hardcore, Time Trial, Rooftop, No-Jump, Precision and the Daily Challenge:
  - A run that sets the mode's record is saved as a ghost: its position every 0.1 s.
  - When you race that seed again (*Race seed* on the statistics screen, a `?seed=` link, a replay of the seed, or the Daily Challenge on the same day), a translucent sphere with a ring replays it, and the HUD shows how far ahead or behind you are.
  - Ghosts are tied to the seed, the course-generator version and the track parameters, so a ghost is never shown on a course it does not fit.
  - Settings → Graphics → *Ghost of your best run* turns it off.
- **Storage:** one ghost per record key, at most 16 ghosts and about 400 KB of sample data in total (the oldest go first). Malformed ghosts are dropped when a save is loaded or imported. Ghosts travel with save export and import.

### Fixed
- Notifications no longer cover the pause button during a run; they appear below the HUD.

### Testing
- Unit tests cover the ghost data: encoding round trip (error ≤ 0.006 units), interpolation, rejecting bad data, recording a bot run and racing it on the same seed, other seeds and the setting, and the storage bounds.
- A browser test sets a record, races the ghost on the same seed, and checks that there is no ghost on another seed.

### Changed
- The daily challenge course changes with this version, as it does with every minor version.

## [1.7.0] — 2026-12-15 — Challenges

Purpose: new ways to play, each with its own records.

### Added
- **Three challenge modes**, each with its own records, leaderboard tab and achievement:
  - **Rooftop Challenge:** about three times as many tunnels (15.9 % of segments against 5.9 % in Classic). Ground distance scores ¼ and roof distance 12× as much. Achievement: Head for the Roofs (score 3,000).
  - **No-Jump Challenge:** manual jumping is off and the touch jump button is hidden; ramps still launch you. Score ×1.25. Achievement: Grounded (1,000 m).
  - **Precision:** narrow bridges, zigzags, funnels and ribbons on a slimmer track (20.4 % narrow segments against 7.7 %). Score ×1.5. Achievement: Steady Hands (1,000 m).
- **Course bias:** a generation parameter that favours segment families while the director keeps its build–peak–breather pacing, the hard-streak cap and the safe route.
- `?seed=` links also work for the new modes.

### Testing
- Reach and stress now include Rooftop and Precision profiles: 84 reach runs, 0 deaths; 10,003 stress segments, 0 problems.
- The browser suite plays every mode in `MODE_ORDER`, and checks that No-Jump really disables jumping.

### Changed
- *Well Rounded* now asks for all 10 modes. It stays unlocked for anyone who already has it.
- The daily challenge course changes with this version, as it does with every minor version.

## [1.6.0] — 2026-12-15 — Rewards

Purpose: achievements and streaks unlock things worth having, without touching handling.

### Added
- **Achievement rewards** (purely visual):
  - the *Orbit rings* sphere pattern (World Tour);
  - the *Chevrons* sphere pattern (Skyline Sprinter);
  - the *Aurora* trail (Regular).

  Locked items in the Studio name the achievement that unlocks them, and the achievements screen lists each reward.
- **Daily streak badge** on the main menu's Daily challenge card from a 3-day streak, gold from 7 days.
- **Level-up toast** naming the Studio items that the new level unlocks.

### Fixed
- **Unlock notifications:** achievement-unlocked toasts were never shown. The notification hook was never connected (since 0.9), so unlocks were only visible on the achievements screen. Now each unlock shows a toast, naming its reward if it has one, and at most three toasts are shown at once.

### Changed
- The daily challenge course changes with this version, as it does with every minor version.

## [1.5.0] — 2026-12-15 — Studio & Stats

Purpose: more ways to make the sphere your own, and statistics that are easy to read.

### Added
- **Trail designer** (Studio → Trail → Trail shape): width (×0.3–×2.5), length, taper, opacity and sparkle particles, on top of any trail style. *Reset trail shape* restores the defaults. Changes can be undone, are saved, and are purely visual.
- **New statistics:** total deaths, daily-challenge current and best streak, days played, biomes discovered and the most biomes in one run.
- **Three achievements:** Sightseer (discover 3 biomes), World Tour (discover every biome) and Regular (play the Daily Challenge 3 days in a row).

### Changed
- **Statistics are grouped:** Overall, Skill, Air & rooftops, Wipeouts, Daily challenge, Biomes and Customisation. Counters that were tracked but never shown are now listed: themes imported, themes shared, colour edits, screenshots and time trials survived.
- The daily challenge course changes with this version, as it does with every minor version.

## [1.4.0] — 2026-12-15 — Biomes

Purpose: long runs travel through visibly different places, without ever replacing the player's own colour theme.

### Added
- **Six biomes:** Neon City, Crystal Spires, Monolith Void, Storm Front, Aurora Heights, Ember Wastes.
  - Each one reshapes the skyline (spires, monoliths, window and band lighting), tints the sky from one of the theme's own colours, and changes the drifting particles and the fog density.
  - Aurora Heights adds aurora ribbons in the theme's colours. Storm Front adds lightning flashes, which are skipped when reduced flashing or reduced motion is on.
  - A biome lasts 1.5–2.5 km and cross-fades into the next over 220 m. The order is seeded, so a seed always gives the same biomes, and the first six stretches visit all six.
  - The biome's name pops up when it changes.
- **Settings → Graphics → Biomes** on/off. Off keeps the theme exactly as it was, everywhere. The Studio preview always shows the plain theme.
- **21 new themes (50 in total):** Glacier Mint, Desert Mirage, Neon Jungle, Lavender Dusk, Copper Forge, Sea Glass, Midnight Circuit, Peach Fuzz, Thunderhead, Koi Pond, Mono Red, Lime Soda, Ultraviolet, Rust Belt, Snowfield, Abyssal Glow, Sakura Night, Gold Rush, Citrus Pop, Static Noise, Volcanic Glass. All of them pass the readability checks.
- **Speedometer contrast check:** the studio warns when the speedometer is hard to read over the sky, and contrast protection fixes it.

### Fixed
- The game no longer redraws every frame while paused. It redraws only after a resize, theme, cosmetic or graphics change, or after a WebGL context restore (KNOWN_ISSUES R4).
- The text-size setting now also scales the small labels: version line, key hints, tags, slider values, key caps and table headers (15).
- Record, leaderboard and key tables keep their natural width and scroll sideways on phones instead of squashing (22).
- On touch screens, small buttons, tabs, segmented controls and expandable sections are at least 44 px tall, and switches are larger (23).
- The drifting particles no longer allocate memory every frame.

### Changed
- The daily challenge course changes with this version, as it does with every minor version.

## [1.3.0] — 2026-12-15 — Director

Purpose: make long runs build, peak and breathe instead of plateauing, with many more distinct situations.

### Added
- **Generation director.** Every segment has an intensity and a family, and the director picks segments in waves:
  - a build-up, then a peak at the hardest the current difficulty allows, then a breather;
  - repeated families cool down;
  - never more than three hard segments in a row;
  - past full difficulty, peaks get longer and breathers shorter, so the course keeps escalating.

  Practice and Custom segment selections keep their own rules.
- **14 new segment types (39 in total, 50 variations counting the tunnel styles):** Stair descent, Rollers, Esses, Funnel, Hurdle field, Pillar forest, Cliff drop, Terraces, Launch pad, Ramp chain, Ribbon curve, Sliding shutters, Rolling bridge, Broken bridge. Each one keeps a statically verified safe route and is covered by the corridor tests under three speed profiles.
- **Shard trails** on calm straights (sometimes a small detour off the line) and a **shard arc** along each jump's flight path at mid speed.
- **`tests/stress.js`:**
  - 10,000 segments generated and checked;
  - 1,000 manual jumps by a randomly hopping autopilot;
  - 1,000+ tunnel transitions;
  - 100 restarts that must reproduce identical runs;
  - generation metrics.

  It runs in CI.

### Changed
- **Segment picker (Practice and Custom):** segments are grouped by family in a scrollable box, there is a *Clear selection* button, and a mode card with its options open spans two columns on wide screens.
- **Fewer re-centring rows:** the corridor may stay off-centre between segments that accept any entry position.
- The daily challenge course changes with this version, as it does with every minor version.

### Measured (`node tests/stress.js`, 10,000 segments; 1.2.0 measured with the same script)
| Metric | 1.2.0 | 1.3.0 |
|---|---|---|
| Distinct segment types | 25 | 39 |
| Longest run of hard segments | 5 | 3 |
| Rows in dead stretches (8+ plain rows in a row) | 36.4 % | 32.6 % |
| Hard segments per km, km 2 → km 9 (10 seeds per profile) | flat (199 → 211)* | rising (180 → 266) |
| Autopilot deaths (reach, 60 runs) / tunnel failures (192) | 0 / 0 | 0 / 0 |

\* 1.2.0 had no intensity values, so "hard" there means tier ≥ 0.25; 1.3.0 uses intensity ≥ 0.7.

## [1.2.0] — 2026-12-15 — Fast Fall & Fair Play

Purpose: fix every P0/P1 defect from the 1.2 audit and add the fast-fall mechanic.

### Added
- **Fast fall:** hold ↓ / S in the air to drop faster (gravity ×2.6, forward speed unchanged). It works on touch (▼ button above the jump button) and on a gamepad (d-pad ↓ or stick down). It can be turned off in Settings → Controls, the keys can be remapped, and old saves get the default keys that are still free. There is a new statistic, "Fast-fall landings".
- **Main menu side cards:** today's daily challenge (with a Play button), your last run, and a tip that changes daily.
- **Results screen redesign:** a large Retry right under the score, then Same seed and Menu. Jumps and rooftop stats are shown when used. Sharing tools are grouped below.

### Fixed
- **P0:** a hop in front of a tunnel mouth, or inside a sloped or chain tunnel, could kill with "wall". Now hitting a roof underside pushes you down, and clipping a thin roof edge rolls you up or deflects you.
- **P0:** ramp gaps were sized from a speed model that ignored slope acceleration, so launches overshot (up to 5.4 s flights in Practice). The speed window is now integrated from the physics law. Practice with acceleration 0 is truly fixed-speed.
- **P1:** switching graphics presets repeatedly leaked WebGL contexts until the game froze. Old renderers are now disposed.
- **P1:** roof-to-roof hops were scored as shortcuts, and hopping in place on one roof farmed chain bonuses. Landings now score only when jumping up onto a roof or across a gap.
- **P1 balance:**
  - Shards are worth 25 (was 100) and no longer build the combo.
  - Boost pads accelerate over about 0.3 s instead of a single step.
  - Keyboard steering ramps in over 0.1 s, so short taps at speed are no longer twitchy. Releasing and reversing stay instant.
- **P1 interface:**
  - A stray "null" on Settings → Controls is gone.
  - Leaving the screen cancels a pending key rebind.
  - The tutorial scrolls on small screens.
  - On touch screens, the buttons no longer cover the speedometer or the road.
  - The studio preview frames the sphere on portrait phones.
  - Dialogs trap focus and close with Esc.
  - Esc works while a toggle or slider is focused.
- **P1 saves:**
  - Progress is saved when the tab is hidden or closed.
  - The theme limit was raised from 60 to 200 and is enforced with a message, instead of silently dropping themes.
  - A full storage quota now shows a warning.
  - Corrupt record and leaderboard values and XP are sanitised.
- Five presets (Prism, Cotton Candy, Radioactive, Tropical Sunset, Holographic) failed the studio's own readability check. Their sphere or edge colour was adjusted. A unit test now checks every preset.
- "Race seed" from a Time Trial record uses that record's duration.
- The audio master has a limiter, so loud overlapping sounds no longer clip. Audio is suspended while the tab is hidden, and the game auto-pauses.

### Changed
- **Automatic graphics:**
  - It starts one tier lower on machines with 4 or fewer CPU threads.
  - When resolution scaling is not enough, it steps down a preset tier (Medium → Low → Ultra Low) and turns anti-aliasing off.
  - It honours the FPS limit.
- Render distance on Ultra Low and Low was raised (90 → 115, 120 → 140) to give more preview at high speed. Fog was adjusted so the far edge stays hidden.
- Particle and instance uploads only send changed data. Shader time wraps hourly to keep precision on long sessions.

## [1.1.0] — 2026-12-15 — manual jump and rideable tunnels

### Added
- **Manual jump:** ↑ / W (and Space during a run), a touch ▲ button, gamepad A and d-pad ↑. It works from any grounded surface and keeps momentum. Air steering is limited and there is no double jump. Held keys never repeat. A 0.1 s coyote time and a 0.1 s input buffer help timing. Ramp launches are unchanged.
- Jump settings: an on/off toggle, remappable keys (old saves get the default keys that are still free), and jump height and gravity sliders in Practice and Custom. There are jump and landing particle effects (colours in the studio) and jump sounds.
- **Rideable tunnels** (12 variants, picked by difficulty tier; Practice has a *Tunnel style* picker):
  - Physics: roofs are solid, there are walls and ceilings, and you can stack surfaces. Jump onto roofs, between roofs, over roof openings and over rooftop obstacles, or fall off the sides. You cannot pass through a ceiling, a wall or a floor.
  - Generation: access ramps, ledges, gaps, hurdles and landing aprons are sized from the speed, jump height and gravity, so every rooftop route the generator creates can be completed. The interior is always a safe ground route.
  - Scoring: double distance points on roofs, a roof-landing bonus with a chain multiplier, a shortcut bonus for jumping up onto a roof, and roof boost pads.
  - Camera: it lowers smoothly inside tunnels, and roofs fade out while they would block the view.
  - Customisation: seven new tunnel colours (exterior, interior, rooftop, rooftop grid, lighting, entrance outlines, rooftop edge glow). Theme codes are now version 3; older codes still load and derive these colours.
- Achievements: 10 new, 61 in total. Tutorial step for tunnels; new statistics.
- Tests: `tests/tunnels.js` runs 12 variants × 8 speed, gravity and jump-height profiles with static checks, a ground-route bot and a rooftop bot. There are new unit tests (jump physics, coyote time and buffer, hurdles, tunnel collision on every surface, ceiling hits, theme code v1/v2 compatibility). New browser tests cover jump keys, the held key, no page scroll, the toggle, gamepad, touch and a rooftop ride. The deploy test now checks jumping inside cross-origin embeds while the host page stays unscrolled.

### Changed
- The save format is now version 3 (migrated automatically).

## [1.0.0] — 2026-12-15 — stable release

### Fixed
- **Embeds:** the game showed its error screen instead of starting inside an iframe that forbids service workers (strict-sandbox embeds). Offline-cache registration is now optional and can never stop the game from starting.
- **Embeds:** inside a cross-origin iframe (Google Sites), the game no longer focuses buttons before the player has clicked; the browser had been logging errors for that.
- **Portrait phones:** the camera keeps at least ~62° of horizontal view on tall screens, so the whole track width stays visible.
- **Touch devices:** fullscreen was only reachable with the F key; the main menu and pause menu now have a Fullscreen button.

### Added (release engineering)
- `tools/site.js` assembles the GitHub Pages site (used by the deploy workflow) and checks that every pre-cached file exists.
- `tests/deploy.js` serves the assembled site over HTTP. It checks relative paths, the manifest and icons, playability, service-worker offline reload, three kinds of cross-origin embed (Google-Sites-style sandbox, plain, strict sandbox with storage blocked), a portrait phone with touch, and the standalone download with no network.
- Browser suite: remapped keys steer, *Restore defaults* works, the mute key and volume settings reach the audio graph, and the menu fullscreen button enters and leaves fullscreen.
- Deploy workflow asks GitHub to enable Pages automatically (`enablement: true`).

### Docs
- README: live URL, download link, step-by-step Google Sites embedding.
- DEVELOPMENT.md: a hardware verification checklist.

## [1.0.0-rc.1] — 2026-12-14 — release candidate

All automated suites pass locally and on GitHub Actions. Final 1.0.0 waits on the items in ROADMAP.md that need the deployed site or real hardware.

### Changed
- Browser test suite prints each result as it finishes and enforces a per-test timeout.

## [0.9.1] — 2026-12-14

### Fixed
- Daily Challenge countdown never appeared (its first tick ran before the card was on screen and cancelled the timer).
- Trails washed out to white on light-coloured tracks: they now use premultiplied-alpha blending instead of additive, so every trail keeps its colour on every theme.
- *Fire* trail now uses a real heat ramp (red → orange → yellow), lightly tinted by the theme.

### Tests
- Browser suite asserts the daily countdown is shown.
- CI job has a 25-minute timeout.

## [0.9.0] — 2026-12-14 — feature-complete beta (first commit)

The project was developed in one working session and is committed here for the first time as a feature-complete beta. Everything below exists and is covered by the automated suites unless ROADMAP.md says otherwise.

### Added
- Rolling-sphere physics: fixed 120 Hz step with sub-steps, momentum steering scaled with speed, slope gravity, ramps, flight with 35 % air control, landings, perfect landings, wall crashes, void falls, collapsing tiles, boost pads, shards.
- Seeded procedural course with 25 segment types, difficulty tiers, speed-window-sized jumps, a guaranteed safe corridor, a post-pass that clears obstacles off the corridor, and a static verifier.
- Three.js renderer: instanced tiles / obstacles / hazards, sphere shader with 12 materials × 10 patterns, 11 trail styles, particles, shatter fragments, sky gradient, skyline, stars, tunnels, fog, optional bloom and motion blur, floating origin, Ultra Low → Ultra presets plus Automatic resolution scaling.
- Customisation studio, 29 themes, theme codes (`PD1.`) and JSON import/export, contrast warnings and protection.
- Modes: Classic, Hardcore, Zen, Time Trial (30/60/90/180 s), Practice, Daily Challenge, Custom.
- Scoring with combo multiplier, XP and levels, 51 achievements, statistics, local leaderboards, previous-run comparison.
- Synthesised audio and generative music.
- Menus: main, modes, themes, achievements, statistics, leaderboards, settings (graphics, audio, controls, accessibility, data), how to play, credits, pause, countdown, results, tutorial, WebGL-unavailable and error screens.
- Remappable keyboard with conflict detection, gamepad, touch zones/buttons, auto-pause on blur.
- Versioned save (v2) with validation, migration, corruption backup, export/import, reset.
- PWA (manifest, service worker, icons), one-file standalone build, screenshots, share cards, seed links, theater mode, developer tools.
- Test suites: `tests/unit.js`, `tests/reach.js`, `tests/browser.js`; CI and GitHub Pages workflows.

### Fixed during QA (before first commit)
- Touch steering, gamepad "is playing" detection and the anti-aliasing canvas rebind never ran: they tested `window.Main` / `window.UI`, which top-level `const` globals don't create.
- Floating-islands exit could leave the corridor just past the track edge on narrow (Custom width 0.7) courses.
- Developer panel and route view stayed visible during competitive runs.
- Safari fullscreen showed a false "not allowed" toast.
- Toasts could pile up; now capped at three and de-duplicated.
