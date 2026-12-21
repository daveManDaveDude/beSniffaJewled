# Rotunda's Rush

beSniffaJewled presents Rotunda's Rush

A gift for Pippa. [Play online](https://besniffajewled.davemandave.chatgpt.site) or download [the standalone game](beSinffaJewled.html) and open it in a browser. All the art, music, effects and game code travel with the one file. It works offline, with no sign-in, adverts, time limit or move limit.

Some phone file managers show a static preview of HTML. Use a browser or the web edition on those devices. Tap the heart in the title to open the dedication for Pipsniff.

## Android TV

[Install the offline TV app](android/INSTALL.md) on an Android TV 12 or newer set. Use the remote arrows to move, OK to select, then a direction and OK to swap. Press Left from the first column to reach Hint and Settings. Each TV keeps its own game.

**Settings → Jewel graphics** defaults to **Full 3D** on TV and in the browser. Choose **Hybrid** to reserve 3D for selected and moving ordinary jewels. Your choice is saved on that device. If WebGL is unavailable, the game switches to 2D automatically.

The [Windows development guide](android/BUILD.md) covers setup, release signing, emulator tests and updates. Once set up, run `node build.cjs --android` for the signed APK or `node build.cjs --android --site` to also rebuild the standalone game and website.

## Where to start

[Pippa’s fresh start](https://besniffajewled.davemandave.chatgpt.site/pipsniff/) opens a separate Level 1 board the first time you use it on a device. Open it online once. On the same browser profile both links then continue this game, including offline once the files have downloaded. The original board stays in its own save slot. Check **Settings** for **Version 9.0.0**.

On a fresh board, tap **Hint** and slide the highlighted pink heart down one square. Five hearts make a Hypercube. A Star fires down into a Flame, which reaches a Nova. This first blast catches 31 jewels. What falls next changes with every game.

Already playing? Open **?** and tap a special to watch it form and fire. Under **Special pairs**, choose a **First special** to try it with each of the six possible partners. **Level tunnel** takes you on a short flight through the stars. All these previews leave your game and score untouched.

Version 9.0.0 has 14 cartoon voices and 128 reactions. A panicked cadet, a whispering conspirator and a very serious newsreader take turns at the microphone. Choose **Settings → Announcer → Cheeky crew**, then press **Preview** to meet them. The videos below show earlier editions. Use the playable examples in the game for the current rules.

- [Watch Pippa’s four specials and the level tunnel](previews/Pippas-specials.mp4)
- [Watch seven moves with sound](previews/beSinffaJewled.mp4)
- [Watch six pairs on a portrait board](previews/Special-pairs.mp4)
- [Meet the crew in 26 seconds](previews/Crew-sampler.mp3) · [Hear all 128 reactions](previews/Announcer.mp3)
- [Listen to Still Water and Pippa’s Nocturne](assets/still-water.mp3)
- [Desktop](previews/desktop.png) · [Phone](previews/phone.png) · [How to play](previews/guide.png) · [Special pairs menu](previews/pairs.png)

## Controls

| Input | Play |
| --- | --- |
| Touch or mouse | Drag towards a neighbour, or tap the two jewels in turn. Tap a selected jewel again to put it down. |
| Keyboard | Arrows move, Space or Enter selects, Escape cancels, H hints, M mutes. |
| Standard gamepad | D-pad or left stick moves. A selects, B cancels, X hints, Y toggles sound. Flick the right stick to swap. Menu opens Settings and View opens the guide. |

Tap or press a key to start the audio. The speaker button mutes everything. **Settings** has separate sliders for Music, Sound effects and Announcer. Set Announcer to zero to play without speech.

**Cheeky crew** is the default. The crew has 48 quick asides and 32 bigger sketches. Another 48 reactions cover special events, including lightning, long cascades and a complete board clear. Simple matches of three get the chimes alone. The game remembers which lines have played on this device and gives unheard ones priority in each group.

Tap **Preview** to hear the next line. This leaves the board, volume and gameplay rotation alone. Choose **Classic** to bring back the six original compliments. The game remembers your choice.

Tap the track title to switch between the two movements. Pippa’s original stereo score lasts 7 minutes 51 seconds. The game remembers the playhead when it saves a move or the page is hidden.

**Gentle motion** starts off, even when the device requests reduced motion. Turn it on in **Settings** to soften movement and flashes, keep the backgrounds still and turn off vibration. The game remembers your choice. Settings also offers a landscape selector and full screen where available. The vibration switch appears when the browser reports a compatible phone or controller. Physical feedback depends on the device, connection and browser.

## Making specials

Swap neighbours to line up at least three gems of one colour across or down. This includes specials. **Only a direct swap between two specials** works without a match. Any other missed swap springs back and leaves the board, points, hearts and colour target unchanged.

A special fires when it joins a match or another blast reaches it. If only the ordinary jewel makes a match, the special stays in play unless the chain catches it.

| Match | Reward |
| --- | --- |
| Four in a line | **Flame** burns the eight spaces around it. |
| T, L or cross | **Star** sends lightning along its row and column. |
| Five in a line | **Hypercube** keeps the colour of the five jewels. Match its underlying gem to clear that colour. A blast that reaches an unmatched cube picks the most common colour. |
| Six or more in a line | **Supernova** fires through three rows and three columns, catching 39 spaces even at the edge. Watch the preview for a six made by a cascade. |

Consecutive cascades multiply the score. A plain third wave awards a **Comet** that sweeps a row or column. Each successful turn lights a heart. Clearing pink anywhere in the chain adds one more. Seven hearts award a neighbouring pair of specials. Excess hearts carry over. The third pair includes a Supernova so you can also try one without waiting for a six.

Swap any two adjacent specials to combine them, even if their colours differ. The pair collection also includes the original **Nova**, which blasts up to five rows by five columns. These are the six kinds of reaction.

| Pair | Reaction |
| --- | --- |
| Two line specials (Comet, Star or Supernova) | **Crossfire** sends a cross from each jewel. Two Stars make both crosses three lanes wide. |
| A line special and a Flame or Nova | **Starfall** hits at least three rows, three columns and the area around the explosive. |
| Any two Flames or Novas | **Binary nova** releases two overlapping shockwaves. |
| Hypercube and a line special | **Meteor shower** copies the partner's power across its colour. Comets alternate rows and columns. |
| Hypercube and a Flame or Nova | **Constellation** spreads the partner's blast across its colour. |
| Two Hypercubes | **Aurora** sweeps the entire board. |

In Crossfire and Starfall, a Supernova expands to five rows and five columns. A Hypercube copies the normal three-lane Supernova instead. Specials caught by a chain keep their own powers and fire once per wave.

Fill the points meter to advance. Extra colours appear at levels 3 and 8. From level 5, collect the indicated colour as well as filling the meter. A stuck board shuffles automatically. The landscape changes every three levels unless you select a favourite. Each level ends with a musical flight. Tap, press Space, Enter or Escape, or use A or B on a controller to skip it. Gentle Motion replaces the flight with a short fade.

## Saving and the web edition

The browser saves completed turns locally when storage is available. Reopen the same file or site in the same browser profile. File and site saves are separate. Moving a file, using private browsing or clearing storage can make a save unavailable. **Settings → New game** asks before replacing a saved game.

Returning players keep their score, current target, settings and hearts. An older rainbow Hypercube gets a colour without creating a free match. If the saved board has no legal move under the current rules, the game shuffles it and keeps the earned specials. A save from before the hearts were introduced starts with six hearts. Each completed turn is saved before any level flight.

Running `node build.cjs --site` generates the static site in `site-publish/dist/` and packages it as `besniffajewled-site.tar`. Publishing is a separate step.

On a compatible HTTPS host the web version has a home-screen icon and an offline cache. Open it online once and let the download finish. Use the browser's **Install** or **Add to Home Screen** command where available. The web edition checks for updates when you return or reconnect. It downloads a complete release before switching, and waits for a move or preview to finish and menus to close before refreshing. Offline access depends on successful caching and the browser retaining that data. No account, telemetry or cloud save is used.

## Source and verification

Edit the dedication in the `note` section of [index.html](index.html). Run these commands from the project folder.

```sh
node build.cjs
node build.cjs --site
node --test tests/game.test.cjs tests/powers.test.cjs tests/brief.test.cjs
node tests/browser.cjs
node tests/interaction.cjs
node tests/gallery.cjs
node tests/encore.cjs
node tests/banter.cjs
node tests/package.cjs
node tests/upgrade.cjs
```

- The first command builds the gift with Node alone. If Sharp is installed, it compresses the original artwork to WebP. The second command also builds the web edition using the system tar tool. It keeps the existing hosting configuration and uses `work/` for staging.
- The browser tests require Playwright and Chrome. Set `BROWSER=msedge` to run in Edge. They use isolated profiles and simulated touch and controller inputs. The package test serves only the game resources on loopback and then disables the connection.
- Use [the finished HTML](beSinffaJewled.html) or serve the project over HTTP to see the faceted WebGL meshes. Browsers that restrict local image textures or lack WebGL use the Canvas renderer. The [artwork notes](assets/ARTWORK.md) describe the original illustrations.
- [The home-screen heart](assets/icon.svg) is drawn in SVG. The supplied 192 and 512 pixel PNGs are its raster versions for the browser and phone icon.
- The score and both sound banks are already included. To regenerate them, use Python with NumPy, SciPy and imageio-ffmpeg. Run `python tools/stillwater.py` for both movements and `python tools/crystals.py` for the first set of effects.
- [The second bank](tools/encore.py) includes the original fire, electrical, Supernova and travel effects and the Classic announcer. [The comic script](tools/reactions.py) contains dialogue and pause lengths. [The voice renderer](tools/banter.py) blends [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) voices, adjusts timing and pitch for each performance and creates the sound effects for the jokes.
- To render speech offline, install `kokoro-onnx==0.6.1` and `praat-parselmouth==0.4.7`. Place `kokoro-v1.0.onnx` and `voices-v1.0.bin` from [the model release](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.1) in `work/`. Run `python tools/banter.py` for the crew and listening previews or `python tools/encore.py` for the original bank, then rebuild. Playing the game needs no speech service or model.
- To regenerate the clips, run `node tools/preview.cjs`, `node tools/preview.cjs --specials` and `node tools/preview.cjs --pairs`. These use Playwright, Chrome and FFmpeg with H.264 and AAC. Set `FFMPEG` to the executable path if needed. Each captures the game at 60 frames per second with its own Web Audio mix.
