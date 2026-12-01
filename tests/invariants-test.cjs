// The play checks (T87) shared by the fuzz and balance runs: each one passes a healthy run and
// catches the fault it is there for.
const assert = require("node:assert/strict"),
  G = require("../src/engine.js"),
  { tracker, DAY_WORDS, STUCK_WEEKS } = require("./invariants.cjs");

function ceo() {
  const s = G.create(91, { ceo: true });
  G.setStarter(s, false);
  G.setMentor(s, false);
  s.cash = 1e6;
  G.sign(s, s.candidates[0].id, 3);
  s.event = null;
  s.eventQueue = [];
  return s;
}
const weeks = (s, check, n) => {
  let seen = [];
  for (let i = 0; i < n; i++) {
    s.week++;
    seen = seen.concat(check(s));
  }
  return seen;
};

// A healthy run passes for a year.
{
  const s = ceo(),
    check = tracker();
  const problems = [];
  for (let i = 0; i < 52; i++) {
    s.event = null;
    s.eventQueue = [];
    s.notifications = [];
    G.advance(s);
    problems.push(...check(s));
  }
  assert.deepEqual(problems, []);
}

// Numbers that stop being numbers.
{
  const s = ceo(),
    check = tracker();
  s.cash = NaN;
  s.artists[0].morale = Infinity;
  assert.match(check(s).join(), /not a number: cash, .*morale/);
}

// An album whose wait is not a whole number of weeks, and one that never moves.
{
  const s = ceo(),
    check = tracker();
  G.record(s, {
    artistId: s.artists[0].id,
    boothId: 0,
    genre: s.artists[0].genre,
    audience: s.artists[0].audience,
    budget: 4000,
    title: "Frozen",
    addOns: [],
  });
  const p = s.albums[0];
  p.production.review = null;
  p.production.releaseReady = false;
  p.production.cooldown = 1.5;
  assert.match(check(s).join(), /Frozen waits 1\.5 weeks, not a whole number/);
  p.production.cooldown = 2;
  const seen = weeks(s, check, STUCK_WEEKS + 2);
  assert.match(seen.join(), /Frozen has not moved for 13 weeks/);
  // Waiting on the player's review is not stuck.
  const check2 = tracker();
  p.production.review = { option: 0 };
  assert.deepEqual(weeks(s, check2, STUCK_WEEKS + 5), []);
}

// A pile of waiting cards.
{
  const s = ceo(),
    check = tracker();
  s.eventQueue = Array.from({ length: 41 }, () => ({ title: "Card" }));
  assert.match(check(s).join(), /41 cards are waiting/);
}

// Day counts in what a CEO player reads; ordinary words with "day" in them are fine.
{
  for (const bad of [
    "3 days on the road",
    "paid daily",
    "Day 4 of the tour",
    "a few days later",
    "seven days",
  ])
    assert.match(bad, DAY_WORDS, bad);
  for (const fine of ["Today the label signs", "Monday release", "a birthday party", "Payday for the band"])
    assert.doesNotMatch(fine, DAY_WORDS, fine);
  const s = ceo(),
    check = tracker();
  s.notifications = [{ id: 1, title: "Tour update", body: "Five days left on the road." }];
  assert.match(check(s).join(), /a notice counts days: "Five days left on the road\."/);
  s.notifications = [];
  s.news.unshift("W1: The tour pays out daily.");
  assert.match(check(s).join(), /a headline counts days/);
  // Each headline is checked once, not every week after.
  assert.deepEqual(check(s), []);
  // Classic runs still count days.
  const c = G.create(92, { ceo: false });
  c.notifications = [{ id: 1, title: "Tour", body: "3 days left" }];
  assert.deepEqual(tracker()(c), []);
}

console.log(
  "Play checks: numbers, stuck albums, waiting cards and day counts are caught; a healthy year passes.",
);
