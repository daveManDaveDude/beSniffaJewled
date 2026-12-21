# Rotunda’s Rush playtest notes

## 10.1.0 · Running out of moves

Through level 16 a stuck board gets a free shuffle. Those two circuits let players try all four spells. The first move of level 17 is always playable. From then on, a turn ends the run if no swap remains after the last cascade and any earned heart pair. The counter shows the legal swaps on the settled board. It counts each pair of squares once.

`node tools/pace.cjs 96 60` played 384 simulated games with the same 96 random starting boards for each strategy. Each game ran until it ended or cleared level 60. The earliest loss in every group was level 17.

| Strategy | Median level reached | Cleared level 60 |
| --- | ---: | ---: |
| Casual play, favouring special pairs | 24 | 1 of 96 |
| Follow hints, save all starlight | 25 | 2 of 96 |
| Follow hints, regularly spend on strong powers | 28 | 4 of 96 |
| Follow hints, save Stars for the last available swap | 33 | 17 of 96 |

The last strategy keeps starlight until only one swap is available and no pair is ready. It puts a Star beside an existing special or places two Stars together. With six hearts, it waits for the next move to earn a pair. New gems still fall at random, so none of these approaches guarantees a particular level.

The touch and TV tests in `tests/ending.cjs` play the same final swap with a seeded refill. It scores 300 points in three waves. With five hearts, the bonus for matching pink completes a pair and play continues. With an empty meter, the saved result survives reopening. Tests post only to an isolated local score table.

## What makes a relaxed game challenging?

[Jewel Match Origins](https://store.steampowered.com/app/1448780/Jewel_Match_Origins__Palais_Imperial_Collectors_Edition/) offers relaxed play. [Spooky Bonus](https://www.greyaliengames.com/spookybonus/) combines a relaxed mode with upgradable powers. [Gardenscapes](https://playrix.helpshift.com/hc/en/5-gardenscapes/faq/1430-grass/) uses targets that need a match or an explosion near a particular square. [Candy Crush Saga](https://candycrush.zendesk.com/hc/en-us/articles/360000750998-What-are-Boosters) lets players choose when to use earned boosters.

In Rotunda’s Rush, the decision is where to put the next special and when to spend the starlight. A Star can reach a gold square across the board. Placing one next to another special sets up an immediate pair. Players can take as long as they like. There are no lives, move budgets, timed goals, purchases or penalties for a missed swap.

## Tuning passes

- The previous game added points to the requirement every level, forever. Across 25 runs to level 60 with the same starting seeds, casual play on levels 49–60 averaged 78.5 moves per level in version 9 and 24.4 in version 10. With hints the figures were 71.5 and 22.7.
- Early trials left many goals complete halfway through a level. Raising the two-colour cap to 45 sometimes left a long wait for one colour. The release caps each at 42. A full points bar also makes adjacent hits count on seals, and Hint favours the unfinished part of a goal.
- Spending the wand on the first available power should still leave a chance to try the next one. Each unlock pays its full price. Duets and direct pair challenges give extra starlight. Every eighth level gives the player a shorter points target and a break from extra goals.

## 10.0.0 · Original progression measurements

The table shows mean legal moves to complete a level before the ending was added. The 10.0.0 run of `node tools/pace.cjs 100 80` simulated 100 journeys per style and completed 24,000 levels in 459,994 legal moves.

| Levels | Casual | Hint | Hint and wand |
| --- | ---: | ---: | ---: |
| 1–4 | 5.9 | 5.1 | 4.6 |
| 5–8 | 10.2 | 9.1 | 7.6 |
| 9–12 | 16.3 | 14.6 | 13.2 |
| 13–20 | 18.2 | 16.6 | 14.9 |
| 21–32 | 20.7 | 19.2 | 17.7 |
| 33–48 | 22.8 | 21.1 | 19.4 |
| 49–80 | 24.3 | 22.3 | 20.6 |

The casual strategy picks a random legal swap and favours available special pairs 74% of the time. Hint follows the built-in recommendation. The wand strategy uses hints and places the strongest affordable power at a suggested spot after a few moves. Across levels 49–80, 90% of casual levels finished in 31 moves or fewer. The longest took 47. The average wait after filling the points bar was 0.8 moves.

These are automated measurements. Actual pace varies with play style and luck. To compare the same seeds with an older engine, run `node tools/pace.cjs 25 60 path/to/old-engine.cjs` and compare the casual and hint rows with `node tools/pace.cjs 25 60`.

## Playing the actual release

`node tools/playthrough.cjs 17 --screens` runs a full-speed phone-sized touch journey from a new board to level 17. It uses the visible controls, waits for animations and checks each save after a turn. It reloads every four levels, checks power costs and verifies there is a legal move on each settled board.

The release run reached level 17 with 61,680 points from 165 moves and 15 casts. It captured [the first gold seals in Firefly hollow](previews/Firefly-hollow.png), [the first duet at Coral bay](previews/Coral-bay.png) and [the shorter level at Star palace](previews/Star-palace.png).

The [test list](README.md#source-and-verification) covers the older level 9 swap report, controller input, offline reopening and sound. [The score service tests](server/README.md) use isolated databases to check posting from two devices, dates, ordering, name validation, updates and removal.
