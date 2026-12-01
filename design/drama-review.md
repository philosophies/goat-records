# Drama and retention review

December 2026. Sources: the week-129 play report, and a sample of 16 bot runs (seeds 1–4 for each of the careful, average, reckless and delegated policies) with every card that stopped the clock logged by week.

## What the play report showed

| Problem                                 | State                                                                                      |
| --------------------------------------- | ------------------------------------------------------------------------------------------ |
| Two headlines for every choice          | Fixed (T93): one headline with what happened next, how it went and its two biggest changes |
| Every album "earned $0" in the report   | Fixed (T92)                                                                                |
| Money in headlines without commas       | Fixed (T92, T93)                                                                           |
| Quality-99 "Ride" marked underperformed | Open: see 1                                                                                |
| Long stretches with nothing to decide   | Open: see 2 and 3                                                                          |
| Phase 2 drags                           | Open: see 4                                                                                |

## Findings

**1. The album verdict punishes great records.** The target is the largest of $4,000, 75% of the artist's value, 95% of their last album's revenue and 65% of the budget. Quality plays no part, and only album sales count. Ride (quality 99) earned $18,173 against $30,200 and cost the artist 16 morale and the artist and label 5 reputation and 3 fame, in the same weeks its tour netted $193,914. Tours out-earn albums in every era (over 26 weeks the balance report has a tour earning two to four and a half times an album's sales), so the verdict measures the smaller half of a campaign. The formula's numbers are also inline in `src/engine.js`, not in a data table.

**2. Drama is a lottery with no floor.** A story is due at 45% a week once three weeks have passed since the last, and the same person waits eight weeks between stories. Company events come every 13 weeks. With two or three artists the person gap empties the pool, and nothing guarantees a card. Across a 20-year run the bots see a card about one week in three, with 85–114 stretches of four or more quiet weeks and the longest at 12–13 weeks. Year 1 has 14–21 cards.

**3. What fills the quiet is paperwork.** Board approvals are the most common card for the careful and average bots (86–443 a run, against 155–216 stories). T89 rightly moved routine calls to the team, but they had been padding the gaps. The weeks between releases (W78–85 and W101–105 in the report) now show a revenue figure and little else.

**4. Phase 3 is gated by output the roster cannot produce.** Phase 3 asks for 180 fame, $70,000 revenue, 8 releases and a hit. Phase 2 holds three artists, who release about three albums a year between recording and recovery, so 8 releases takes two to three years. The reported run had the revenue (from tours) and was stuck at 6 releases and 171 fame at week 129. The bots get there in weeks 87–144, by keeping every slot recording.

**5. Choices resolve and are forgotten.** An outcome now tells what happened, but most beats end the thread. Stories that carry on (the dinner with a rival's CEO, the poached head) are the ones that land, because the second card pays off the first. Few cards set up something weeks later.

## Recommended tasks

Each is one branch. None is in the backlog until you approve it.

**T95 · Judge albums by quality and the whole campaign.** Count the net of the album's own tour toward its target, and scale the target by the quality forecast (great records earn more, so the bar should know). An album at 90 or more that still falls short is reviewed as a "critics' record": no reputation or fame loss, and morale −4 instead of up to −28. Numbers move to `src/data/`. Test: a quality-99 album whose tour clears the target is met; the verdict penalties match the table.

**T96 · A floor under the drama.** Every week without a card raises the story chance (45%, then 60%, 75%, certain by the fourth quiet week), and a due company event may come early in that fourth week. Context rules still apply. Test: in the bot sample, no gap longer than five weeks after week 8, and the cards a week stay near the spine's one a week.

**T97 · Setups and payoffs.** Add one or two follow-up beats, five to eleven weeks later, to the most-seen stories, so choices come back: the street team's posters lead to a council fine or a mural; the planted duet rumour leads to a duet on the chart or an angry labelmate. Target: 20 new beats, each with its outcome lines.

**T98 · Phase 3 within reach.** Lower the phase 3 release goal from 8 to 6, and show the phase goals still missing in the weekly summary ("2 releases and 9 fame to the regional label"). Check with the balance sample that no policy reaches phase 3 before week 70.

**T99 · Fewer approval cards.** When the board's yearly budget covers a spend, approve it without a card and say so in the headline. A card appears only when the spend would break the budget. Test: approval cards fall by at least half in the bot sample.

## Questions for you

1. T95: should the tour count in full toward the album's target, or only a share (a half, say)?
2. T98: is 6 releases right, or would you rather keep 8 and only show the missing goals?
3. Which of T95–T99 should go in the backlog, and in what order? My order is T95, T96, T99, T98, T97.
