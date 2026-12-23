# Rotunda's Rush

beSniffaJewled presents Rotunda's Rush

A gift for Pippa. [Play online](https://besniffajewled.davemandave.chatgpt.site) or download [the standalone game](beSinffaJewled.html) and open it in a browser. All the art, music, effects and game code travel with the one file. It works offline, with no sign-in, adverts, time limit or move limit.

Some phone file managers show a static preview of HTML. Use a browser or the web edition on those devices. Tap the heart in the title to open the dedication for Pipsniff.

## Android TV

[Install the TV app](android/INSTALL.md) on an Android TV 12 or newer set. Use the remote arrows to move, OK to select, then a direction and OK to swap. Press **Back** on the board to open the game menu. If a jewel, hint or power is active, Back cancels it first. **Settings** is the first choice.

To start at level 1, press **Back → Down → OK** for **New game** in the [TV menu](previews/TV-menu.png), then **Up → OK** for [Start over](previews/TV-start-over.png). This replaces the saved game on that TV only. **Keep playing** cancels without changing anything.

**Settings → Jewel graphics** defaults to **Full 3D** on TV and in the browser. Choose **Hybrid** to reserve 3D for selected and moving ordinary jewels. Your choice is saved on that device. If WebGL is unavailable, the game switches to 2D automatically.

The [Windows development guide](android/BUILD.md) covers setup, release signing, emulator tests and updates. Once set up, run `node build.cjs --android` for the signed APK or `node build.cjs --android --site` to also rebuild the standalone game and website.

## Where to start

[Pippa’s fresh start](https://besniffajewled.davemandave.chatgpt.site/pipsniff/) opens a separate Level 1 board the first time you use it on a device. Open it online once. On the same browser profile both links then continue this game, including offline once the files have downloaded. The original board stays in its own save slot. Check **Settings** for **Version 10.4.0**.

Every new game deals a random board with a Star, a Flame and a Nova. There is always a way to set off a chain. Tap **Hint** to find a swap, or choose your own. The game saves the layout before the first move.

Already playing? Open **?** and tap a special to watch it form and fire. Under **Special pairs**, choose a **First special** to try it with each of the six possible partners. **Level tunnel** takes you on a short flight through the stars. All these previews leave your game and score untouched.

The announcer has 14 cartoon voices, 128 everyday reactions and five sketches reserved for new high scores. A panicked cadet, a whispering conspirator and a very serious newsreader take turns at the microphone. Choose **Settings → Announcer → Cheeky crew**, then press **Preview** to meet them. The videos below show earlier editions. Use the playable examples in the game for the current rules.

- [Watch Pippa’s four specials and the level tunnel](previews/Pippas-specials.mp4)
- [Watch seven moves with sound](previews/beSinffaJewled.mp4)
- [Watch six pairs on a portrait board](previews/Special-pairs.mp4)
- [Meet the crew in 26 seconds](previews/Crew-sampler.mp3) · [Hear all 128 reactions](previews/Announcer.mp3)
- [Listen to Still Water and Pippa’s Nocturne](assets/still-water.mp3)
- [Desktop](previews/desktop.png) · [Phone](previews/phone.png) · [How to play](previews/guide.png) · [Special pairs menu](previews/pairs.png)
- [Firefly hollow](previews/Firefly-hollow.png) · [Coral bay](previews/Coral-bay.png) · [Star palace](previews/Star-palace.png)

## Controls

### DualSense on Android TV and the web

**Version 10.4.0** includes the same controller layout in the TV app, the web edition and the standalone game. [Pair with the TV](android/INSTALL.md#ps5-controller) or connect to the device running your browser. For browser play, focus the game and tap a direction. If a browser restricts controller access from a local file, try the [HTTPS game](https://besniffajewled.davemandave.chatgpt.site/).

Use the left stick or D-pad to move. Select two neighbouring jewels with Cross, or flick the right stick once to swap. Let the stick return to centre between swaps. Circle cancels or goes back. Square shows a hint, Triangle toggles sound, L1 opens powers and R1 opens scores. Options opens the TV game menu. Create opens the guide. In the web version Options opens Settings. If the controller disconnects, cursor movement stops and your board stays in place. On TV you can carry on with the remote.

### Other controls

| Input | Play |
| --- | --- |
| Touch or mouse | Drag towards a neighbour, or tap the two jewels in turn. Tap a selected jewel again to put it down. |
| Keyboard | Arrows move, Space or Enter selects, Escape cancels, H hints, M mutes, P opens powers and S opens high scores. |
| Standard gamepad | D-pad or left stick moves. A selects, B cancels, X hints, Y toggles sound. Flick the right stick to swap. Menu opens the TV menu or browser Settings. View opens the guide and the shoulder buttons open powers and high scores. |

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

## The journey

Fill the points bar and finish the goal beside it. The board adds a seventh colour at level 3 and an eighth at level 8. **Hint** favours moves that help with the current goal.

Levels 1–16 shuffle a stuck board for free. From **level 17**, the number beside the level shows how many different swaps work right now. It can go up or down. Each move gets its full cascades, points and seven-heart reward. If the settled board has no legal swap, the game ends.

Keep two specials together while you play elsewhere. Even if their colours differ, they give you a move. You can also spend one starlight to put a Star beside a special, or two to place two Stars together. Do this while you still have a move.

**Game over** shows the final score, level and best cascade. Choose **High scores** to post, **New game** to start again or **View board** to inspect the last layout. Choose **Results** to return. Closing and reopening the game keeps the result until you confirm a new game.

From level 5 the goals rotate. Tap the goal or the wand for details.

- **Colour** collects one kind of gem. A duet needs the full amount of each of two colours.
- **Seals** stay on their squares while gems move. Match or blast a gem on the gold square. After the points bar fills, hits on its four neighbours also count. From level 14 a double rim takes two separate waves to break.
- **Fire** counts every special that goes off, including ones triggered by a chain.
- **Pairs** counts direct swaps between specials. Look for two glowing neighbours after earning seven hearts.

Every eighth level has a shorter points target and no extra goal. Targets rise gradually and level off. Each move can advance one level. A spectacular cascade keeps its full score and carries up to a quarter of the next level’s points target forward.

The [playtest notes](PLAYTEST.md) compare difficulty and outcomes for different playing styles.

The game visits **Moonlit lake**, **Firefly hollow**, **Rose garden**, **Coral bay**, **Northern lights** and **Star palace** in turn. The landscape changes every three levels. Pick a favourite in Settings to stay there. Tap, press Space, Enter or Escape, or use A or B to skip the flight between levels.

### Starlight

Completing a level earns starlight. It stays in the wand until spent or until a new game begins. The first time a power unlocks, the award covers its cost. Finishing a duet or special pair challenge earns two instead of one, or four when unlocking Wildfire.

| Available at | Power | Cost | Effect |
| --- | --- | --- | --- |
| 2 | Star | 1 | Send lightning through a row and a column. |
| 5 | Hypercube | 2 | Clear a colour or combine with another special. |
| 8 | Supernova | 3 | Blast three rows and three columns. |
| 13 | Wildfire | 4 | Turn all plain gems of the chosen colour into Flames. |

Choose the wand and a power, then a plain gem. A blue square suggests a place to try. Use the wand again, Escape or Back to cancel for free. The new specials still need a normal match, a blast or a direct special pair to fire.

### High scores

The trophy shows the leading player’s nickname and the highest score posted across all devices. The larger number below is yours. Offline, the trophy keeps the last known name and score. A dash means there is no record available yet.

Beat the number beside the trophy with an unposted score and the fireworks start after the last cascade. Ties don’t count. Tap the screen or press Space, OK or Back to skip the animation. **Gentle motion** keeps the trophy still. **Classic** has its own deadpan announcement.

After the show, enter a nickname and press **Done** or **Enter**. The game posts your name, score and date to the public leaderboard and shows your rank. Choose **Not now** or press **Back** on TV to keep playing without posting. You can still post from the trophy later. **? → Fireworks** is a practice show with no name prompt.

You can also select the trophy, enter a nickname and choose **Post score**. The table shows the ten best posted games. Each entry shows a name, the server date in UTC and a score.

Once posted, the same entry updates automatically after each scoring turn, including when you resume a saved game. Even if someone takes the lead and you win it back, there’s no repeat announcement, fireworks or name prompt. Use **Update** to change your nickname. **Remove mine** withdraws this game’s entry and stops its updates.

Posting is optional and public. The last name is remembered on that device. A private random key saved with the board lets the same game update or remove its entry. Starting over or clearing the save loses that key. The board stays on the device. Scores use the honour system. The server checks the format and keeps the best score for the game, but does not replay every move.

You can keep playing offline. A posted game catches up when you reconnect or reopen it. Reconnect before starting over if you want to share the final score. Each new game waits for you to post again.

## Saving and the web edition

The browser saves completed turns locally when storage is available. Reopen the same file or site in the same browser profile. File and site saves are separate. Moving a file, using private browsing or clearing storage can make a save unavailable. **Settings → New game** asks before replacing a saved game.

Returning players keep their score, board, settings, hearts and active colour target. Players upgrading from before starlight get an allowance above level 1. An older rainbow Hypercube gets a colour without creating a free match. A save from before the hearts were introduced starts with six hearts. Each completed turn is saved before any level flight or results screen.

Running `node build.cjs --site` generates the static site in `site-publish/dist/` and packages it as `besniffajewled-site.tar`. Publishing is a separate step.

On a compatible HTTPS host the web version has a home-screen icon and an offline cache. Open it online once and let the download finish. Use the browser's **Install** or **Add to Home Screen** command where available. The web edition checks for updates when you return or reconnect. It downloads a complete release before switching, and waits for a move or preview to finish and menus to close before refreshing. Offline access depends on successful caching and the browser retaining that data. No account, telemetry or cloud save is used.

## Source and verification

Edit the dedication in the `note` section of [index.html](index.html). Run these commands from the project folder.

```sh
node build.cjs
node build.cjs --site
node --test tests/game.test.cjs tests/powers.test.cjs tests/brief.test.cjs tests/journey.test.cjs tests/scores.test.cjs
node tests/browser.cjs
node tests/interaction.cjs
node tests/gallery.cjs
node tests/encore.cjs
node tests/banter.cjs
node tests/package.cjs
node tests/upgrade.cjs
node tests/journey.cjs
node tests/ending.cjs
node tools/pace.cjs 100 80
node tools/playthrough.cjs 17
```

- The first command builds the gift with Node alone. If Sharp is installed, it compresses the original artwork to WebP. The second command also builds the web edition using the system tar tool. It keeps the existing hosting configuration and uses `work/` for staging.
- The [score service and hosting guide](server/README.md) covers the database, private local tests and Worker build. The game checks the public leaderboard for the target at startup, on return and during play. Posting a score is always optional.
- The [controller implementation and tests](android/BUILD.md#controller-input) cover cursor repeat, stick swaps, switching between the remote and gamepad and handling disconnects.
- The browser tests require Playwright and Chrome. Set `BROWSER=msedge` to run in Edge. They use isolated profiles and simulated touch and controller inputs. The package test serves only the game resources on loopback and then disables the connection.
- Use [the finished HTML](beSinffaJewled.html) or serve the project over HTTP to see the faceted WebGL meshes. Browsers that restrict local image textures or lack WebGL use the Canvas renderer. The [artwork notes](assets/ARTWORK.md) describe the original illustrations.
- [The home-screen heart](assets/icon.svg) is drawn in SVG. The supplied 192 and 512 pixel PNGs are its raster versions for the browser and phone icon.
- The score and both sound banks are already included. To regenerate them, use Python with NumPy, SciPy and imageio-ffmpeg. Run `python tools/stillwater.py` for both movements and `python tools/crystals.py` for the first set of effects.
- [The second bank](tools/encore.py) includes the original fire, electrical, Supernova and travel effects and the Classic announcer. [The comic script](tools/reactions.py) contains dialogue and pause lengths. [The voice renderer](tools/banter.py) blends [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) voices, adjusts timing and pitch for each performance and creates the sound effects for the jokes.
- To render speech offline, install `kokoro-onnx==0.6.1` and `praat-parselmouth==0.4.7`. Place `kokoro-v1.0.onnx` and `voices-v1.0.bin` from [the model release](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.1) in `work/`. Run `python tools/banter.py` for the crew and listening previews, `python tools/encore.py` for the original bank or `python tools/records.py` for the record announcements and fireworks, then rebuild. Playing the game needs no speech service or model.
- To regenerate the clips, run `node tools/preview.cjs`, `node tools/preview.cjs --specials` and `node tools/preview.cjs --pairs`. These use Playwright, Chrome and FFmpeg with H.264 and AAC. Set `FFMPEG` to the executable path if needed. Each captures the game at 60 frames per second with its own Web Audio mix.
