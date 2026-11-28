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

Everything is done on the `?setup` page: add `?setup` to the game's address. Nothing in the site's files needs editing, and nothing has to be deployed.

1. **Pick the language and write the sentence.** The language is for the game's own text (start screen, messages); write the hints in the same language. In the sentence, spaces split words; every other character (letters, numbers, `!`) is one hidden card, up to 30. Long sentences wrap onto one line per word on the phone.
2. **Write the hints.** One box per step: the first leads to card 1, the last to the gift. The boxes follow the sentence as you change it.
3. **Record the directions (optional).** With the cards hidden, open the link from step 4 on the iPhone (it brings the hunt along), then open `?setup` there. At each spot hold the phone flat, point it at the next card and tap **Record**. Steps you skip show no arrow.
4. **Send it to the player's phone.** Everything is saved in the browser you type it in, as you type, and the game in that browser plays it straight away. Saved hunts survive new versions of the site. Another phone only gets the hunt through the **game link**: open it there once and that phone keeps it. If you recorded directions on the iPhone, copy the link from the iPhone's setup page, since it is the one that has them. Opening a link that has no directions on a phone that already recorded them (for the same sentence) keeps the recorded ones, and the recorder picks up at the first step not yet recorded. Try the link the way you will really send it, and open it in Safari: a link cut short by a chat app opens the MERRY XMAS example instead, and a chat app's own browser keeps its own copy.
5. **Keep a backup.** Keep the link, or **Download settings file** (`hunt-settings.json`), and **Load settings file** brings it back on any computer. A browser can clear what it saved, and Safari may do so after a few weeks without visiting the site.
6. **Print the cards.** Print the setup page: one QR card per character, numbered in order, deep red on cream with a gold frame to match the statues. A black-and-white print should also scan (the reader only looks at brightness). To test without printing, **Full screen** under a card shows that one code large, ready to scan from the screen (tap to close), and **Download** saves it as `card-N.png`. The cards only carry their number (`mx1`, `mx2`, ...), so they work with any sentence of the same length, but do not mix cards from two hunts in one house.

The hints travel inside the link, so anyone who has the link can read them. Send it only to the player.

`js/config.js` holds the example hunt (MERRY XMAS) the site plays until a hunt is set up or opened from a link. Editing it changes only that example.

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
js/hunt.js       where the hunt comes from (game link, this browser, config.js), its checks and the link format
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

The page checks the server for a newer version each time it opens and reloads itself if it finds one, so a new deploy shows up without clearing site data. `const VERSION` in `index.html` must be bumped with every release for this to work, and so must the `?v=` on its `css/` and `js/` links (`sed -i '' 's/?v=OLD/?v=NEW/g' index.html`), which keeps phones from reusing old copies of those files (`?test` checks they match); the setup page shows the loaded version.

Versions are `vX.Y.Z`, where each part runs 0–9 and carries into the next at 10 (v0.0.9 is followed by v0.1.0). Every version is published as a pre-release until the game is finished.

## Licence

MIT, see [LICENSE](LICENSE).
