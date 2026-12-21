# High scores

The public game uses a Cloudflare Worker and a D1 database. All boards, sound preferences and spell balances stay local. Posting shares a nickname and points. SQLite assigns a UTC timestamp. Viewing the table needs no account. The game still runs when the service is unavailable.

## Behaviour

- `GET /api/scores` returns the top ten entries by descending score. Earlier dates break ties, followed by insertion order.
- `POST /api/scores` accepts a JSON name, score and private per-game key. The client generates a fresh key on the first submission of each game. The public list contains only names, dates and points. Retrying an unchanged submission keeps the original timestamp. Lower scores cannot replace a best.
- After a successful post, the game sends `improve: true` with the key and the latest completed turn’s score. This raises an existing score and updates its UTC date. A delayed request cannot rename a player, lower a score or recreate a withdrawn entry.
- Submitting the current game's key and `remove: true` removes just that game's entry. The client asks for confirmation first. The database keeps a digest of the key. The key itself stays out of the public list and URLs.
- The service accepts bounded submissions, validates names and integer scores, and limits bursts of new entries. The score is supplied by the game. This is a casual leaderboard with no identity check or server replay of turns.
- Both hosted routes use the same origin and API. The signed TV app and standalone file use the published HTTPS endpoint. The game reads the target on startup, return, reconnect and new games. During play it checks again on the first completed turn after a minute. The first entry’s nickname and score are saved together for offline display, separately from the local player’s nickname. The service worker never caches API responses. Retry failed first posts manually. Posted games catch up automatically when you reconnect or resume.

## Local checks

Use Node 22.13 or newer. The test server binds to loopback and uses a fresh SQLite database in memory. It runs the same migrations and request handler as the Worker. The local database disappears when the process exits.

```sh
node build.cjs --site
node --test tests/scores.test.cjs tests/journey.test.cjs
node tools/local-server.cjs 8876
```

Open [the local game](http://127.0.0.1:8876/) in two browser profiles. Post a score in one and refresh High scores in the other. Check that an improvement replaces the original entry and that removing it leaves other games intact.

After building a signed Android release, `node tests/journey.cjs` runs the phone and remote workflow automatically. Its TV requests go to a separate temporary test server. Use `--preview` for the staged Android page. With Playwright WebKit installed, `node tests/journey.cjs --webkit` checks the phone workflow in that engine.

## Hosted build

1. Run the combined release build and tests. Pass the previous deployment's `dist` folder to `node tests/upgrade.cjs` before changing it. The test accepts both a flat static directory and a Worker with a `client` subdirectory.
2. From the game repository, run `node server/stage.cjs <site-checkout>`. This stages an independent build under `work/`. The Site keeps its original project ID. The hosting manifest declares `DB` as its D1 binding. The static files are in `dist/client`, including the original PNGs and both entry points.
3. With Miniflare 4 installed, run `node tests/hosted.cjs <staged-directory>`. It tests the actual Worker with a disposable local D1 database.
4. The staged tree includes the source manifest, ordered SQL under `drizzle/`, and the publishable `dist/` containing the matching metadata and Worker. Use it to update the existing Site after checking for other changes. Keep migration history intact and append new schema changes in separate files. Sites applies the migrations during publication.

The portable HTML and static archive alone contain no database. The Worker package is needed to host the shared table.
