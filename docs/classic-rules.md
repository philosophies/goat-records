# Classic rules

Classic mode is the 1.1 game, kept unchanged in `classic/`. These are the parts of its rules that CEO runs do not use; the shared rules are in [the full rules](rules.md).

## Label ranks

Six ranks: Bedroom Label, Indie Imprint, Rising Label, Major Contender, Powerhouse and Greatest of All Time. Each rank lists goals for label fame, albums released, facilities built, best chart peak, awards won and cash on hand. Promotion happens at the weekly settlement once every goal is met. A rank is never lost.

| Rank                   | Roster | Lot | Themes per album | Goals for this rank                                            |
| ---------------------- | -----: | --: | ---------------: | -------------------------------------------------------------- |
| 1 Bedroom Label        |      2 | 3×2 |                1 | Start                                                          |
| 2 Indie Imprint        |      3 | 4×2 |                1 | 30 fame, 2 albums, 1 facility                                  |
| 3 Rising Label         |      4 | 4×3 |                2 | 90 fame, 5 albums, 3 facilities, Top 40 peak, $20,000          |
| 4 Major Contender      |      6 | 5×3 |                2 | 200 fame, 9 albums, 5 facilities, Top 10 peak, 1 award         |
| 5 Powerhouse           |      7 | 5×4 |                2 | 400 fame, 14 albums, 7 facilities, #1 peak, 3 awards, $100,000 |
| 6 Greatest of All Time |      8 | 6×4 |                2 | 700 fame, 20 albums, 9 facilities, 5 awards, $250,000          |

Each rank-up from Indie Imprint onward grants two new album themes (three at Greatest of All Time). Ranks 2, 3 and 4 also unlock the room tiers that used to come from fame alone.

## Classic headquarters

Facilities are built on a tile lot that grows with rank. One of each facility can be built, and each can be upgraded to level 3; an upgrade costs the build price × the current level. Upkeep is paid weekly per level. Moving a facility costs $500, and moving onto a built tile swaps the two. Closing a facility refunds nothing.

| Facility       | Rank |   Build | Upkeep / level | Effect per level                                                           |
| -------------- | ---: | ------: | -------------: | -------------------------------------------------------------------------- |
| Writers' Room  |    1 |  $4,000 |            $50 | Songwriting +2; 10% weekly theme discovery                                 |
| Vocal Booth    |    1 |  $5,000 |            $60 | Performance +2                                                             |
| Artist Lounge  |    1 |  $3,000 |            $40 | Idle artists +2 morale, +2 inspiration weekly                              |
| Merch Shop     |    1 |  $5,000 |            $60 | $60 + $1.20 per label fame weekly                                          |
| Mix Suite      |    2 |  $9,000 |           $140 | Sound +2                                                                   |
| Rehearsal Hall |    2 | $10,000 |           $120 | Idle artists +4 energy weekly                                              |
| Radio Room     |    3 | $14,000 |           $180 | Reach +2, Market impact +2                                                 |
| Listening Bar  |    3 | $18,000 |           $150 | $100 + $1.50 per label fame weekly                                         |
| Master Archive |    4 | $25,000 |           $220 | $0.50 per quality point weekly from the best 30 albums whose run has ended |
| Talent Academy |    5 | $30,000 |           $260 | Development ceiling +3, development fees −15%                              |

Facilities that share a wall form a pairing. Each pairing applies once, whatever the facility levels.

| Pairing             | Facilities                      | Bonus                     |
| ------------------- | ------------------------------- | ------------------------- |
| Late-night sessions | Writers' Room + Artist Lounge   | Songwriting +2            |
| Tracking line       | Vocal Booth + Mix Suite         | Performance +1, Sound +1  |
| Broadcast ready     | Mix Suite + Radio Room          | Reach +2                  |
| Warm-up route       | Rehearsal Hall + Vocal Booth    | Performance +2            |
| Fan district        | Merch Shop + Listening Bar      | Shop and bar takings +30% |
| Deep crates         | Master Archive + Writers' Room  | Theme discovery +5%       |
| Practice pipeline   | Talent Academy + Rehearsal Hall | Development fees −10%     |

Stage bonuses are added when a stage decision is made, so building mid-album helps the stages still to come. Weekly takings are paid at the settlement and listed in Finances. Shop and bar takings count label fame only up to 400.

## Tour timing and profitability (v0.7)

Each tour day settles its show or recovery costs and receipts. A tour pauses for a decision only when the scheduled review is due and the weekly budget allows it. The prompt identifies the day already settled. Your choice affects upcoming days; seven resolved calendar days still advance the label one week. A show-day ticket boost lasts exactly the specified upcoming show numbers, pauses during recovery, and is clipped to shows remaining. Boosts stack to at most ×2.5.

Scheduling recovery extends the calendar by the actual number of recovery days allowed before the 2× original-length cap. Recovery starts on the next advance, earns no tickets, charges normal daily operations and restores 9 energy per participating label artist per scheduled day. Recovery-day prompts cannot book recursive recovery. When a final-day prompt fits the weekly budget, it completes the tour without selling future boosts; otherwise the final date closes automatically. Itinerary changes display before/after duration; health interventions depend on actual energy. Twelve normal show situations use a shuffled saved bag, with three recovery scenarios, two closing scenarios, a fatigue intervention and the rival recruitment encounter.

Booking forecasts and live shows now share one daily ticket calculation. The quote includes setup, daily operations, 15% venue commission and an estimated break-even day, with no assumed paid boosts or extensions. Event fees, fatigue, date changes and future quality changes remain uncertain. Active ledgers project the finish and break-even using current quality, confirmed boosts and remaining show/recovery days. Regular label salaries and album income are separate from tour net. Touring demand and lineup still matter: a low-demand tour can quote a loss.

Upcoming ticket rates have been rebalanced for both new and ongoing tours. Already-settled receipts, spending, cash and elapsed dates stay intact. The browser retains a pre-0.7 backup before refreshing old pending prompts; unresolved rival recruitment/poaching offers are preserved. New event choices keep their timing data across reloads.

Run `node tour-balance.cjs` to reproduce TOUR-BALANCE.json: 540 cautious tour simulations (two audience profiles × three territories × three lineups × 30 seeds), plus 100 random-choice national solo tours. These are controlled scenarios, not a guarantee for every player strategy.

## Multi-day tour decisions (v0.8)

There are at most three tour decisions per label week **across all active tours combined**, including optional closing reviews. Daily ticket income, costs, energy and show-counted boosts continue to settle normally. Album and general industry events are separate from the tour-decision budget.

Most ordinary choices schedule a review three days later. Two- or three-show promotions defer the review until their show sequence has completed, with recovery days excluded from the show count. Recovery plans run through all scheduled recovery days and the next show before another review. Added legs usually schedule a review four days later; cuts and risky continuation usually schedule it two days later. Prompts state the target day and warn that the weekly cap can defer it. A final date may close sooner than the next planned review.

**Advance to next activity** skips quiet tour days and stops at a scheduled review, a weekly settlement, the end of the last tour or a required album decision. It never silently chooses an option. The active ledger identifies the next review target, any show-number hold and remaining weekly tour-decision budget. Concurrent tours receive reviews in turn; each tour keeps daily receipts while another tour awaits its review.

The current pending decision remains available during upgrade and counts toward the current week’s budget. Save data retains the review schedule and used budget across reloads; a pre-0.8 local backup is retained on first upgrade. Tour accounting and quoted gate rates remain unchanged from v0.7.

## Campaign and New Game+

- Every year has one goal, and play continues whether it was met or missed. The ladder:

| Year | Goal                                                     | Reward   | Year | Goal                      | Reward    |
| ---: | -------------------------------------------------------- | -------- | ---: | ------------------------- | --------- |
|    1 | Reach Indie Imprint                                      | $8,000   |   11 | A #1 album                | +40 fame  |
|    2 | A Top 40 album                                           | 1 theme  |   12 | Win 4 awards in total     | 2 themes  |
|    3 | Breakout Label: 300 fame and 12 releases, cash remaining | $15,000  |   13 | $150,000 on hand          | +40 fame  |
|    4 | Release 10 albums                                        | +20 fame |   14 | Reach Powerhouse          | $60,000   |
|    5 | Win an annual award                                      | $15,000  |   15 | An award this year        | 2 themes  |
|    6 | Reach Rising Label                                       | 1 theme  |   16 | Release 35 albums         | $75,000   |
|    7 | A Top 10 album                                           | $20,000  |   17 | Three #1 albums           | +60 fame  |
|    8 | Two hit albums this year                                 | +30 fame |   18 | Win 8 awards in total     | 2 themes  |
|    9 | Build 6 facilities                                       | 2 themes |   19 | 900 label fame            | $100,000  |
|   10 | Reach Major Contender                                    | $40,000  |   20 | Greatest of All Time rank | +100 fame |

- A theme reward pays $5,000 per theme instead once every theme is known.
- Cash below $0 at a weekly settlement starts a four-week grace period. A warning card pauses the clock; get back above $0 before the fifth settlement or the label folds and the run ends. A run that reaches the end of year 20 while in the red still completes.
- Goals are checked at each year boundary, right after the annual awards. A met goal pays its reward once: cash, label fame, or new album themes. Each year is scored only once.
- Goal types: reach a label rank, an album that peaked at a chart position (or several), awards won, albums released, hit albums, facilities built, label fame, cash on hand. "Total" goals count the whole run; "this year" goals count only that operating year's releases or awards.
- Each year end queues a yearly review: the goal result and reward, the year's numbers (releases, hits, awards, best chart position, fame gained, cash change, rank) and the next goal. Continue dismisses it.
- The current goal shows as a status chip and in the goal line. The office lists all 20 years with their goals, rewards and results, the score so far, legacy bonuses in use and earlier runs.
- The run ends once the year-20 awards ceremony is resolved. The final review shows the score breakdown, the star grade and highlights: best album, #1 albums, awards, top rank, peak cash, artists developed (career level 5+) and goals met.
- New Game+ opens when a run reaches the end of year 20, or folds after year one. The player picks legacy bonuses with legacy points; the new run starts at week 1 with a fresh roster and catalog, the run number raised and earlier runs listed.

| Bonus            | Points | Effect                                                  |
| ---------------- | -----: | ------------------------------------------------------- |
| Seed money       |      3 | +$15,000 starting cash                                  |
| Trust fund       |      7 | +$40,000 starting cash                                  |
| Theme library    |      5 | Keep every theme discovered                             |
| Combo notebook   |      4 | Keep each recorded combo's fit; combo levels start over |
| Founding room    |      4 | Writers' Room already built                             |
| Second studio    |      4 | Neon Vault already built                                |
| Indie start      |      8 | Start at Indie Imprint                                  |
| Scouting network |      3 | A free National talent search at the start              |
| Veteran team     |      6 | Keep the last run's staff with no hiring fees           |

Final score = rank × 100 + awards × 60 (up to 15 awards) + fame × 0.25 (up to 4,000 fame) + #1 albums × 80 (up to 10) + other Top 10 albums × 25 (up to 20) + hit albums × 10 (up to 40) + yearly goals met × 30 + 1 per $1,000 on hand (max 500). Each row stops counting at its cap, so no single source decides the grade. A run that folds loses 25% of that total.

Stars: 1 below 1,200, 2 from 1,200, 3 from 2,400, 4 from 3,600, 5 from 4,800.

Legacy points = floor(final score / 250) + points left unspent from the last New Game+. A strong run earns about 20, so buying every bonus takes two or three runs.
