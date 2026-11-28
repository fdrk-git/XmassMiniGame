# Xmas Mini Game 🎄

A one-time letter hunt that runs in the phone browser. One QR card per character of a sentence is hidden around the house (the default sentence is **MERRY XMAS**, nine cards); the player finds them in order with the camera, each one reveals a letter, and the last hint leads to the gift. The sentence, hints and cards are all made on the setup page, so anyone can set up their own hunt.

## How it plays

- Tap **Kezdjük!** and allow camera and motion access.
- Point the camera at a card. The QR code is covered on screen by a round red-and-gold plinth lying flat on the card. A gift stands on it until the card is found, then a gold 3D letter that turns to face the camera. Cards can lie on the floor or a table. The statue is only there while a code is on screen: when the card leaves the picture it shrinks away, and it rises again when the card is back.
- When a card is found, its letter launches up from the statue in a flash of sparks, spins to its place in the row at the top leaving a sparkle trail, and lands with a pop. Snow falls over the game the whole time, heavier at the end.
- The bottom panel shows a written hint and a compass arrow towards the next card. Hold the phone flat for the arrow.
- Cards must be found in order. A later card answers "Még nem!", a repeated card does nothing.
- After the last card the letters jump in a wave under a shower of gold sparks, then the phrase glows and the final hint points to the gift.

- A soft chime plays as each letter lands and a short run of notes at the end (nothing plays while the iPhone's silent switch is on).
- If a card will not scan, hold a finger on the row of letters for 2 seconds and the game counts the next card as found.

The game text is Hungarian or English, chosen on the setup page. Progress is kept on the phone, so a reload or a dropped tab carries on where she was. To start over (for example after your own test run), open the game once with `?reset` added to the address.

## Setting up your own hunt

Everything is made on the `?setup` page (add `?setup` to the game's address); the code itself never needs editing. The page uses the whole window: the hunt (sentence and hints) on the left, getting it onto phones (your site, the QR code and link, compass directions) on the right, and the cards at the bottom. A bar at the top follows you down the page, with a link to each step and a status that says whether the site has your latest settings (green: it matches; gold: not there yet; red: it was changed elsewhere).

1. **Pick the language and write the sentence.** The language is for the game's own text (start screen, messages); write the hints in the same language. In the sentence, spaces split words; every other character (letters, numbers, `!`) is one hidden card, up to 30. Long sentences wrap onto one line per word on the phone.
2. **Write the hints.** One box per step: the first leads to card 1, the last to the gift. The boxes follow the sentence as you change it. Everything you type is kept in that browser, also across reloads and new versions.
3. **Put it on your site.** The hunt every phone plays is the site's `hunt-settings.json`. Press **Download settings file**, save `hunt-settings.json` next to `index.html` in the folder you upload the site from, and upload that folder; the name must be exact (a second download may arrive as `hunt-settings (1).json`). Git ignores the file, so it stays in that folder for every later upload of a new game version, but never goes to GitHub (if your host builds the site from GitHub instead, the file never reaches it).
   - **Servers that can save files.** A server that accepts saves from the site's own pages (a `PUT` of `/hunt-settings.json` with a key in the `X-Spinneret-Key` header) makes this automatic: the setup page then shows a **Server key** box, and with the key pasted once it creates the file on the server and saves every change there by itself. It never saves over a change made from another device since the page loaded, and recorded directions are never wiped. The page shows the box only where the server answers that it can save; Spinneret doesn't do that yet.

   To check, open `<your address>/hunt-settings.json`: it must show the settings. The setup page says whether what you are editing matches the site's file, starts from whichever of its saved copy and the site's file was edited last (offering the other), and **Go back to the site's version** throws away changes you don't want. **Load settings file** opens a settings file to edit; keep a downloaded copy, it is also your backup.
4. **Or scan it, or send a link.** The setup page shows a QR code of the **game link**, which carries the whole hunt (packed, so the code stays small). Scan it with the phone's camera and the game opens in Safari with these settings, before anything is uploaded: the way to put the hunt on a phone, try changes, or move them between the computer and the iPhone. **Show QR code full screen** makes a dense code easier to scan. Open the setup page on your site's real address, so the code leads there (on `localhost` the page warns that it leads to this computer). On a site without `hunt-settings.json`, the phone keeps the hunt, also when the game is updated; with that file on the site, the file wins after that visit. **Copy link** gives the same link to send; open it in Safari, since a chat app's own browser keeps its own copy and may cut a long link short.
5. **Record the directions (optional).** With the cards hidden, get the hunt onto the iPhone (open the site once the file is up, or scan or send yourself the link from step 4), then open `?setup` there. At each spot hold the phone flat, point it at the next card and tap **Record**; after a reload it picks up at the first step not yet recorded. Steps you skip show no arrow. Then download the settings file on the iPhone, or copy its link and open it on the computer and download it there. Do the hints first and the directions last: a link replaces the hunt that browser was editing, so hint changes made on the computer meanwhile would be lost (directions already recorded are kept).
6. **Print the cards.** Press **Print the cards** (or print the setup page): one QR card per character, numbered in order, deep red on cream with a gold frame to match the statues. A black-and-white print should also scan (the reader only looks at brightness). To test without printing, **Full screen** under a card shows that one code large, ready to scan from the screen (tap to close), and **Download** saves it as `card-N.png`. The cards only carry their number (`mx1`, `mx2`, ...), so they work with any sentence of the same length, but do not mix cards from two hunts in one house.

Which hunt the game plays, first match wins: a link (for that visit), the site's `hunt-settings.json`, the copy saved in that browser, then the example in `js/config.js` (MERRY XMAS).

Anyone who can open the site can also open `hunt-settings.json`, and anyone with a link can read it, so the hints are only as secret as the address. `hunt-settings.json` is ignored by git, so it never ends up on GitHub and is not in the `backups/` zips; keep your own copy.

## Requirements

- Must be served over **HTTPS** (or `localhost`), otherwise the camera will not open.
- Built for iPhone Safari; the compass uses an iOS-only heading value.
- Needs an internet connection: the QR reader ([jsQR](https://github.com/cozmo/jsQR)) and the card generator load from a CDN.
- Indoor compasses can be 20–30° off near metal and electronics, so the arrow is a nudge, not a pointer.

## Files

```
index.html       page markup and the version number
css/style.css    all styling, including the setup page and print layout
js/config.js     the example hunt the site plays until one is set up
js/hunt.js       where the hunt comes from (link, hunt-settings.json, this browser, config.js), its checks and the link format
hunt-settings.json  your hunt, made on ?setup (not in git; you put it on your site)
js/game.js       camera, QR reading, motion tracking, the statue, effects, game flow
js/setup.js      the ?setup page: language, sentence, hints, compass recorder, link and settings file, printable cards
js/selfcheck.js  the ?test self-check
backups/         zip of every version (git-ignored)
```

## Development

```bash
python3 -m http.server 8123
```

Then open `http://localhost:8123`. Adding `?debug` to the game's address shows live numbers on screen (frame rate, how often the code is read, and how much the tile slips, leans and turns per frame) for tuning steadiness on a real phone. Opening `http://localhost:8123/?test` runs a small self-check of the game logic; the last console line reports how many checks failed.

## Versions

The page checks the server for a newer version each time it opens and reloads itself if it finds one, so a new deploy shows up without clearing site data. `const VERSION` in `index.html` must be bumped with every release for this to work, and so must the `?v=` on its stylesheet link (`sed -i '' 's/?v=OLD/?v=NEW/g' index.html`); the scripts get theirs from `VERSION`. This keeps phones from reusing old copies of those files (`?test` checks they match); the setup page shows the loaded version.

Versions are `vX.Y.Z`, where each part runs 0–9 and carries into the next at 10 (v0.0.9 is followed by v0.1.0). Every version is published as a pre-release until the game is finished.

## Licence

MIT, see [LICENSE](LICENSE).
