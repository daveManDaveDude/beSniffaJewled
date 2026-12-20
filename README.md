# beSinffaJewled

A gift for Pippa. Open [beSinffaJewled.html](beSinffaJewled.html) in a browser, or give Pippa just that one file. All the art, music, effects and game code travel with it. It works offline, with no sign-in, adverts, time limit or move limit.

Some phone file managers show a static preview of HTML. Use a browser or the web edition on those devices. Tap the heart in the title to open the dedication for Pipsniff.

## Where to start

On a fresh board, tap **Hint** and slide the highlighted pink heart down one square. The five hearts make a prism. The comet fires down the column into a nova. Future refills are random.

To see the biggest reactions at any time, open **? → Try the six special pairs**. Pick a pair for a short demonstration with sound. It uses a separate board and returns to the list without changing your score or position.

- [Watch the first five moves with sound](previews/beSinffaJewled.mp4)
- [Watch all six pairs on a portrait board](previews/Special-pairs.mp4)
- [Listen to Still Water and Pippa’s Nocturne](assets/still-water.mp3)
- [Desktop](previews/desktop.png) · [Phone](previews/phone.png) · [Special pairs menu](previews/pairs.png)

## Controls

| Input | Play |
| --- | --- |
| Touch or mouse | Drag towards a neighbour, or tap the two jewels in turn. Tap a selected jewel again to put it down. |
| Keyboard | Arrows move, Space or Enter selects, Escape cancels, H hints, M mutes. |
| Standard gamepad | D-pad or left stick moves. A selects, B cancels, X hints, Y toggles sound. Flick the right stick to swap. Menu opens Settings and View opens the guide. |

Tap or press a key to unlock sound if the browser requires it. The sound button mutes both music and effects. **Settings** has independent volume sliders. Tap the track title to switch between the two movements. The full stereo score lasts 7 minutes 51 seconds. The game remembers the playhead when it saves a move or the page is hidden.

Settings also offers full screen where available, a landscape selector and Gentle Motion. Gentle Motion softens movement and flashes, keeps the backgrounds still and turns off vibration. The vibration switch appears when the browser reports a compatible phone or controller. Physical feedback depends on the device, connection and browser.

## Making specials

Swap neighbouring gems to match three or more across or down. An ordinary swap that makes no match springs back. A special can be fired by swapping it with any neighbour, making a match with it or hitting it with another blast.

- Four in a line makes a **comet** that sweeps a row or column.
- A T or L makes a **nova** that blasts a five-by-five area.
- Five or more in a line makes a **prism** that clears the colour you swap it with.
- Consecutive cascades multiply the score. A plain third wave awards a comet.
- Each successful turn lights one heart. Clearing pink anywhere in the chain adds one more. Seven hearts award a neighbouring pair of specials. Excess hearts carry over. Swap the linked gems together to combine them.

| Pair | Reaction |
| --- | --- |
| Two comets | **Crossfire** sends two crosses across the board. |
| Comet and nova | **Starfall** hits three rows, three columns and the area around the nova. |
| Two novas | **Supernova** releases two overlapping shockwaves. |
| Prism and comet | **Meteor shower** turns the comet's colour into row and column blasts. |
| Prism and nova | **Constellation** spreads novas across the chosen colour. |
| Two prisms | **Aurora** sweeps the entire board. |

Fill the points meter to advance. Extra colours appear at levels 3 and 8. From level 5, collect the indicated colour as well as filling the meter. A stuck board shuffles automatically. The landscape changes every three levels unless you select a favourite.

## Saving and the web edition

The browser saves completed turns locally when storage is available. Reopen the same file or site in the same browser profile. File and site saves are separate. Moving a file, using private browsing or clearing storage can make a save unavailable. **Settings → New game** asks before replacing a saved game.

An existing original save keeps its board, score, current target and settings. It starts with six hearts so the next good move earns a pair. The original HTML and website archive are backed up in [previous](previous/).

[besniffajewled-site.tar](besniffajewled-site.tar) contains the updated static site under `dist/`. [site-publish/dist](site-publish/dist/) is the corresponding local publish directory. Building the files does not publish them.

On a compatible HTTPS host the web version has a home-screen icon and an offline cache. Open it online once and let the download finish. Use the browser's **Install** or **Add to Home Screen** command where available. Offline access depends on successful caching and the browser retaining that data. No account, telemetry or cloud save is used.

## Source and verification

Edit the dedication in the `note` section of [index.html](index.html). Run these commands from the project folder.

```sh
node build.cjs
node build.cjs --site
node --test tests/game.test.cjs tests/powers.test.cjs
node tests/browser.cjs
node tests/interaction.cjs
node tests/gallery.cjs
node tests/package.cjs
```

- The first command builds the gift with Node alone. If Sharp is installed, it compresses the original artwork to WebP. The second command also builds the web edition using the system tar tool. It keeps the existing hosting configuration and uses `work/` for staging.
- The browser tests require Playwright and Chrome. Set `BROWSER=msedge` to run in Edge. They use isolated profiles and simulated touch and controller inputs. The package test serves only the game resources on loopback and then disables the connection.
- Use [the finished HTML](beSinffaJewled.html) or serve the project over HTTP to see the faceted WebGL meshes. Browsers that restrict local image textures or lack WebGL use the Canvas renderer. The [artwork notes](assets/ARTWORK.md) describe the original illustrations.
- [The home-screen heart](assets/icon.svg) is drawn in SVG. The supplied 192 and 512 pixel PNGs are its raster versions for the browser and phone icon.
- The score and sound bank are already included. To regenerate them, use Python with NumPy, SciPy and imageio-ffmpeg. Run `python tools/stillwater.py` for both movements and `python tools/crystals.py` for the effects. Rebuild the HTML afterwards.
- To regenerate the clips, run `node tools/preview.cjs` and `node tools/preview.cjs --pairs`. These use Playwright, Chrome and FFmpeg with H.264 and AAC. Set `FFMPEG` to the executable path if needed. Both capture the game at 60 frames per second with its own Web Audio mix.
