# Architecture

Plain browser JavaScript, no build step. `index.html` loads scripts in this order: data tables, systems, engine, interface registry, feature interfaces, `app.js`.

## Simulation

- `src/engine.js` — core rules (artists, albums, charts, tours, awards, saves). Exposes `LabelGame` in the browser and `module.exports` in Node.
- `src/data/<name>.js` — balance tables. Each file merges its tables into `GoatData`.
- `src/systems/<name>.js` — optional game systems. Each file exports `create(core, data)` (and registers that function as `GoatSystems[name]` in the browser). The engine loads the names listed in `SYSTEM_NAMES`. Every run is a CEO run: `G.create(seed, { ceo: false })` and actions on a classic save throw. Classic mode is `classic/`, the 1.1 game kept byte for byte with its own suites; the main build offers a stored classic save and hands it over, and `tests/classic-build-test.cjs` checks the copy, its fingerprint and its suites. This engine still reads classic saves (migration, ranks and the headquarters lot) only so `convertClassicSave` can turn them into companies; the systems' `!s.company` guards protect that path. Classic saves in the suites come from fixture files; suites for shared rules use `tests/quiet-label.cjs`, a CEO label without stories, events or the starter checklist.

`core` gives a system `clamp`, `log`, `pay`, `requireAction`, `busy`, `artist`, `operatingYear`, `roll(s, key)` (a separate seeded random stream per key, so a new system never changes existing seeded outcomes), `uniqueName(s, r)`, `peopleNames(s)` and `reserveName(s, name)` (names already in use, and holding one for the week), and `api()` (the engine's public API, for calls at run time).

### System hooks

A system object may implement any of these. All are optional.

| Hook                                              | Called                                                       | Returns                                    |
| ------------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------ |
| `init(s)`                                         | New game and every load (migration)                          | —                                          |
| `validSave(s)`                                    | Save import and page load                                    | `false` to reject                          |
| `validatePlan(s, plan)`                           | Before an album is paid for                                  | throws to reject                           |
| `planCost(s, plan)`                               | Album quote and start                                        | extra cost                                 |
| `onRecord(s, album, plan)`                        | Album started                                                | —                                          |
| `stageParts(s, album, stage)`                     | Each production stage preview                                | calculation rows `{name, value}`           |
| `launchParts(s, album, i)`                        | Release ratings (0 Critics, 1 Fan response, 2 Market impact) | rows                                       |
| `onRelease(s, album)`                             | Album released                                               | —                                          |
| `salesMultiplier(s, album, artist)`               | Weekly album sales                                           | multiplier                                 |
| `upkeep(s)`                                       | Weekly overhead                                              | cost                                       |
| `weekly(s)`                                       | Weekly settlement, after charts                              | income paid this week                      |
| `trainingAdjust(s, artist)`                       | Development quote                                            | `{ceilingBonus, potentialBonus, discount}` |
| `afterTraining(s, artist)`                        | After a development session                                  | —                                          |
| `afterTour(s, tour, completed)`                   | Tour ends                                                    | —                                          |
| `yearEnd(s, year)`                                | After the annual awards at a year boundary                   | —                                          |
| `approveSigning(s, artist, quote)`                | Before a CEO-run signing is paid for                         | throws to refuse                           |
| `signingDiscount(s, artist, quote)`               | CEO-run signing price (`signingFee`)                         | amount off the advance                     |
| `approvePlan(s, plan, artist)`                    | Before a CEO-run album is paid for                           | throws to refuse                           |
| `approveTour(s, quote)`                           | Before a CEO-run tour is paid for                            | throws to refuse                           |
| `beforeSpend(s, amount)`, `onSpend(s, amount)`    | Around every CEO-run payment                                 | throws to refuse / —                       |
| `beforeRenew(s, artist)`                          | Before a contract renewal                                    | throws to refuse                           |
| `eventChoice(s, event, option)`                   | After a non-company event choice is applied (CEO runs)       | —                                          |
| `onScandal(s, artist, effects)`                   | An event costs an artist trust (CEO runs)                    | —                                          |
| `trustLoss(s, artist)`                            | Share of an event's trust loss that reaches the artist       | multiplier                                 |
| `tourGate(s, tour)`, `tourDrain(s, tour, artist)` | Tour ticket revenue and energy drain                         | multipliers                                |
| `cardsQueued(s)`                                  | After the week's company events are queued (CEO runs)        | —                                          |
| `roleSkill(s, role)`                              | Skill behind a 1.x staff role effect                         | skill                                      |

Event types in a CEO run's queue: `companyEvent` (quarterly opportunities and crises, from the events system), `approval` (the board's vote on an acquisition; other approvals are decided at once by `requireApproval`, which logs a yes or throws a no, and `boardRefuses(s, n)` tells the interface which paid options to disable) and `story` (story beats, from the stories system). A `story` event carries `arc`, `beat` and `artist`; each option carries `storyChoice`, the index of the authored choice. A beat can be set in a context (`when.context`: headlining, sharing, recording, albumOut, waiting) and a genre (`when.genre`); `soon` beats follow straight on and `lapse` ends a story whose moment passed. Story choices may also carry `mult`/`boostWeeks` (the card's `album` is the artist's latest), `tourMult`, `tourCut`, `tourEndChance`/`tourEnd` and `leaveChance`/`leaves`; the stories system applies the tour and departure ones and writes `storyNotes` on the card for the outcome reveal, which also carries the card's `headline` and `major`. Follow-up beats live in `src/data/story-payoffs.js` (`STORY_PAYOFFS`: arc, the beat and choices that lead on, and the new beat); the stories system copies each arc with its follow-ups added when it is created. Context arcs live in `src/data/story-context.js` (`CONTEXT_ARCS`, `STORY_CONTEXT`). The rivals system adds `rivalBid` and `rivalFeud`, which carry `rival` and `artist`; each option carries `rivalChoice`. The eras system adds `era`, which carries the index of the coming era; each option carries `eraChoice`.

Other systems read the music era through the API: `eraFactor(s, stream)` (sales, singles, touring, licensing, catalog, marketing), `eraRevenueFactor(s, lineId)` for company revenue lines and `eraEventWeight(s, eventId)` for the company event draw. Each returns 1 in a classic run. The catalog system pays per-album royalties from phase 5, so with a catalog the company's flat `catalog` revenue line is left out; Vault offers live in `s.company.catalog.offers` and are answered with `answerOffer(s, id, accept)`. `G.create(seed, { challenge, perks })` stores the choice in `s.setup`; the legacy system applies it in `afterInit`, once every other system has set the run up. The hall of fame and achievements across runs are kept by `src/ui/legacy.js` in browser storage under `goat-records-legacy`, never in the save; `recordRun(hall, s, when)` adds a finished run once. `s.company.lastCardWeek` is the week the player last answered a card (set in `choose`); the stories system raises its weekly chance with the quiet weeks since (`DRAMA_FLOOR`, `quietWeeks(s)`), and after the week's cards are settled the engine calls the events system's `fillQuiet(s)`, which queues an extra company event once the quiet weeks reach `DRAMA_FLOOR.eventWeeks` and nothing is waiting. The delegation system settles small company events in `cardsQueued` through `settleCompanyEvent(s, card, option)`. The platform system keeps `s.company.platform` (`level`, `paid`), lifts album sales through `salesMultiplier`, and adds `platformValue(s)` to the company value.

CEO tours run in weeks (`t.byWeek`): `advance` settles each with `settleTourWeek` (seven shows paid as one week, one `history` row, `tourIncome` on the week's finance row) and queues `tour` cards from `TOUR_WEEKS` (`src/data/touring.js`); `weeksPlayed`, `plannedWeeks`, `restWeeks` and `showWeeks` are the source of truth and the day fields follow them. `advanceTourDay` and `advanceTourToNextActivity` are kept as names for the week step, and the touring system's `init` converts tours saved in days, finished ones included.

Add new public functions to the engine API through the system object; `LabelGame.systems` lists loaded systems.

## Interface

- `src/ui/registry.js` — `GoatUI`, the plug-in points listed in the file: full screens (`registerPanel`), album form fields, studio sections, artist and catalog card rows, production rows, status chips, banners (one with a button covers the lot and pauses the clock, unless marked `data-ticker`), click and change handlers.
- `src/ui/places.js` — where every panel lives. `GoatPlaces.resolve(id)` maps an older screen id (`scout`, `finance`, `studio`…) to its place and section; `GoatPlaces.sheet(id)` builds the panel for a place (`desk`, `office`, `billboard`, `bus`…) or a person or room (`artist:<id>`, `staffer:<role>`, `room:<id>`, `location:<id>`). A registered screen no place shows is still opened on its own. It also draws the roster and the street.
- `src/ui/art.js` — `GoatArt`, the vector art of CEO runs: `person({ kind, id, genre, accent, size })` (a person's skin, hair and build come from the id, clothes from the genre or role), `floorIcon(def, size)`, `townIcon(id, accent, width)` and `sky({ time, lit, look })` (look: an era's colours and billboard from `ERA_LOOKS` in `src/data/eras.js`; `paintSky` also sets `body[data-era]` for the era's CSS colours), the backdrop behind the street (drawn by `paintSky` in `lot.js` when the time of day or phase changes). Classic play keeps its pixel maps.
- `src/ui/<name>.js` — feature screens. They register with `GoatUI` and use the page helpers from `app.js` at render time (`G`, `state`, `$`, `esc`, `money`, `act`, `render`, `disable`, `blocked`).
- `src/app.js` — page shell, the built-in panel pieces (album form, tour form, room card, catalog list, team role), saving and loading.

Album form controls that should refresh the quote carry a `data-album-field` attribute.

`GoatUI.sheetNotes` (`{ render(placeId, section) }`) adds notes at the top of an open panel, and `GoatUI.productionNotes` (`{ render(album) }`) at the top of an album's production card. Banners take an optional `order` (default 50): the first card with a button is shown over the lot, and cards at 90 or more (the mentor's talks) wait behind milestones and results.

Two more points serve the lot screen: `GoatUI.pauses` (`{ reason() }`; any non-empty text holds the live clock and is shown as the pause reason) and `GoatUI.lotDecor` (`{ render() }`; drawn on the street in front of the building). A banner with a button is shown as a card over the lot and holds the clock; one without a button sits in the side ticker.

Page globals for feature scripts: `GoatLot.say(text, key, facilityId)` shows a speech bubble over an artist (`"a" + id`) or staff member (`"s" + role`); `GoatClock` has `speed`, `setSpeed(n)` and `day()`; `openPanel(id)` and `closePanel()` open and close a place's panel (any id `GoatPlaces` knows, or a button's `data-tab`); `paintHTML(id, html)` rewrites a region only when it changed.

## Live clock

`src/ui/clock.js` decides each tick with `clockState(state, ui)`. Time holds for a finished run, an event, an album decision or result, a chart milestone, an unseen rank-up, an open panel or building popover, a banner with a button, and any `GoatUI.pauses` reason. Each tick runs one Next week step. A chosen speed resumes by itself once nothing is waiting; Pause stays paused.

## Checks

`node run-checks.cjs` runs every suite in `tests/`. Interface harnesses load scripts in `index.html` order through `tests/load-interface.cjs`, so new interface files are picked up automatically.

Play checks in `tests/invariants.cjs` run after every week of the fuzz and balance runs: numbers stay finite, no unreleased album goes 12 weeks without moving unless it waits on the player, no more than 40 cards wait, and nothing a CEO player reads counts days. The balance runs also report new music's and the Vault's share of income in each five-year block.
