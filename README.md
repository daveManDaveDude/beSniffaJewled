# beSinffaJewled

Give Pippa **beSinffaJewled.html**. The single file includes the whole game and runs offline. Open it in a browser with JavaScript enabled. Some phone file managers show a static preview of HTML files. In that case, use a browser or open a hosted copy. Nothing is published by this project.

Tap the heart at the top of the title to read the dedication. The first hint shows how to make a prism with five pink hearts.

## Playing

- Drag one square, tap two neighbouring gems, or use the arrow keys and Space. Press H for a hint and M to mute.
- Match four to make a comet, a T or L to make a nova, or five in a line to make a prism. The question mark opens an illustrated guide.
- More colours appear at levels 3 and 8. Collection goals start at level 5. The landscape changes every three levels unless you choose a favourite in Settings.
- A gesture starts the music. Adjust music, sounds and motion independently in Settings.
- Each completed move saves locally when browser storage is available. Reopen the same file in the same browser profile. Moving or renaming the file, clearing storage or using a private window may lose access to the save.

## Editing

Edit the message in the section with the ID `note` in `index.html`. Open `index.html` locally to preview changes, then run `node build.cjs` in this folder to rebuild the gift. The build uses Sharp if installed for more compact image encoding. It also works with Node alone.

The game rules, synthesised music, canvas effects and controls live in `src/`. The [artwork notes](assets/ARTWORK.md) list the source images and generation prompts.

Run `node --test tests/game.test.cjs` to check the rules and simulate 1,000 moves. With Chrome and Playwright installed, run `node tests/browser.cjs` to check the offline file in isolated desktop and touch browser contexts.

