const quiet = require("./quiet-label.cjs");
// The 20-year campaign: yearly goals and rewards, run end, final score and stars, New Game+ and old saves.
const assert = require("node:assert/strict"),
  G = require("../src/engine.js");
let count = 0;
function test(name, fn) {
  fn();
  console.log("PASS " + name);
  count++;
}
const copy = (x) => JSON.parse(JSON.stringify(x));
/** Resolves pending events with the first free option. */
function clear(s) {
  for (let guard = 0; s.event && !s.finished && guard < 50; guard++) {
    const i = s.event.options.findIndex((o) => !o.cost && G.eventOptionAvailable(s, o));
    G.choose(s, i < 0 ? 0 : i);
  }
}
/** Jumps to the last week of `year` and advances across the year boundary. */
function toYearEnd(s, year) {
  clear(s);
  s.week = year * 52;
  G.advance(s);
  clear(s);
  return s;
}
function fresh(seed = 3) {
  const s = quiet(seed);
  s.cash = 200000;
  return s;
}
/** A released album with the fields the campaign reads. */
function fakeAlbum(s, { year = 1, best = null, quality = 60 } = {}) {
  const p = {
    id: 9000 + s.albums.length,
    released: true,
    title: "Record " + s.albums.length,
    artistName: "Test Artist",
    releaseWeek: (year - 1) * 52 + 10,
    releaseYear: year,
    quality,
    hit: quality >= 75,
    chart: {
      best,
      rank: null,
      weeks: 0,
      milestones: [],
      history: best ? [{ week: (year - 1) * 52 + 12, rank: best, units: 1 }] : [],
    },
  };
  s.albums.push(p);
  return p;
}
const goal = (s, year) => s.campaign.goals.find((g) => g.year === year);

test("The run ends after year 20 once the awards ceremony is resolved", () => {
  const s = fresh(8);
  s.week = 20 * 52;
  G.advance(s);
  assert.equal(s.week, 1041);
  assert.equal(s.finished, false, "the ceremony is still pending");
  assert.equal(s.event.type, "awards");
  assert.equal(s.campaign.reviews.at(-1).last, true);
  clear(s);
  assert.equal(s.finished, true);
  assert.match(s.outcome, /^Run complete after 20 years: \d+ points, a [1-5]-star label/);
  assert.throws(() => G.advance(s), /ended/);
  const f = G.finalReview(s);
  assert.equal(f.complete, true);
  assert.equal(f.bankrupt, false);
  assert.equal(f.yearsPlayed, 20);
  assert.equal(f.canNewGamePlus, true);
  assert.equal(G.canContinueCareer(s), false);
});

test("Final review lists best album, #1 hits, awards, top rank, peak cash and developed artists", () => {
  const s = fresh(13);
  G.sign(s, s.candidates[0].id);
  s.artists[0].xp = G.CAREER_XP[G.CAMPAIGN.developedLevel - 1];
  fakeAlbum(s, { best: 1, quality: 91 });
  fakeAlbum(s, { best: 12, quality: 70 });
  G.advance(s);
  clear(s);
  const h = G.finalReview(s).highlights;
  assert.equal(h.bestAlbum.quality, 91);
  assert.deepEqual(h.numberOnes, ["Record 0"]);
  assert.equal(h.topRank, "Bedroom Label");
  assert.ok(h.peakCash >= 150000);
  assert.deepEqual(h.developed, [s.artists[0].name]);
});

function finishedRun(seed = 14) {
  const s = fresh(seed);
  s.awards = 60;
  s.fame = 800;
  s.rank = 4;
  G.discoverTheme(s, "test", true);
  G.discoverTheme(s, "test", true);
  G.sign(s, s.candidates[0].id);
  G.hire(s, "Producer");
  G.record(s, {
    artistId: s.artists[0].id,
    boothId: 0,
    genre: "Pop",
    audience: "Adult",
    budget: 4000,
    themes: ["Summer"],
  });
  s.albums.pop(); // keeps the combo it recorded, without an album blocking the year end
  s.week = 20 * 52;
  G.advance(s);
  clear(s);
  assert.equal(s.finished, true);
  return s;
}

/** A save as 0.9 left it: no campaign data. */
function oldSave(s) {
  delete s.campaign;
  return copy(s);
}

test("A 0.9 label that finished year one continues automatically, with the goal read from its result", () => {
  const s = toYearEnd(fresh(18), 1);
  const old = oldSave(s);
  old.finished = true;
  old.outcome = "You built a breakout label! Continue career to keep growing.";
  G.migrate(old);
  assert.equal(old.finished, false);
  assert.equal(old.outcome, null);
  assert.equal(old.campaign.years, 20);
  assert.equal(goal(old, 1).status, "missed", "year one is a rank goal, read from rank history");
  assert.equal(goal(old, 1).migrated, true);
  G.advance(old);
  assert.equal(old.week, 54);
  const missed = oldSave(s);
  missed.finished = true;
  missed.outcome =
    "Year one complete. Breakout Label requires 180 fame, an award, six releases and cash remaining.";
  missed.rankUps.push({ rank: 2, week: 40, themes: [], seen: true });
  missed.rank = 2;
  G.migrate(missed);
  assert.equal(goal(missed, 1).status, "met");
  const broke = oldSave(s);
  broke.finished = true;
  broke.cash = -100;
  G.migrate(broke);
  assert.equal(broke.finished, true, "a bankrupt save stays ended");
});

test("validSave accepts old and current saves and rejects malformed campaign data", () => {
  const s = fresh(20);
  toYearEnd(s, 1);
  assert.ok(G.validSystemsSave(s));
  assert.ok(G.validSystemsSave(oldSave(s)));
  const bad = [
    (c) => 5,
    (c) => null,
    (c) => ({ ...c, run: 0 }),
    (c) => ({ ...c, years: 3 }),
    (c) => ({ ...c, goals: [{ year: 1, status: "won" }] }),
    (c) => ({
      ...c,
      goals: [
        { year: 1, status: "met" },
        { year: 1, status: "missed" },
      ],
    }),
    (c) => ({ ...c, reviews: [{ year: 1, seen: "no", rows: [] }] }),
    (c) => ({ ...c, reviews: [{ year: 1, seen: false, rows: [{ name: 3, value: 1 }] }] }),
    (c) => ({ ...c, legacy: ["unknown"] }),
    (c) => ({ ...c, bank: -1 }),
    (c) => ({ ...c, peakCash: "lots" }),
    (c) => ({ ...c, history: [{ run: "one", score: 1 }] }),
    (c) => ({ ...c, developed: null }),
  ];
  for (const change of bad) {
    const t = copy(s);
    t.campaign = change(t.campaign);
    assert.equal(G.validSystemsSave(t), false, JSON.stringify(t.campaign)?.slice(0, 80));
  }
});

test("Seeded campaigns stay reproducible", () => {
  assert.deepEqual(quiet(42), quiet(42));
  const a = finishedRun(21),
    b = finishedRun(21);
  assert.deepEqual(G.newGamePlus(a, ["scouts"]), G.newGamePlus(b, ["scouts"]));
});

test("CEO scores distinguish completion, dismissal, and folding", () => {
  const original = G.create(81, { ceo: true });
  original.week = 53;
  original.company.ownership = 0.75;
  G.syncShares(original);
  original.cash = 400000;
  original.awards = 2;
  original.campaign.developed = [{ name: "New Artist" }];
  original.albums.push({ released: true, title: "A hit", quality: 80, total: 0 });
  original.finished = true;
  for (const [ending, flags, total] of [
    ["complete", { week: 1041 }, 680],
    ["fired", { fired: true }, 195],
    ["fired", { ousted: true }, 195],
    ["folded", { bankrupt: true }, 172],
  ]) {
    const s = { ...original, ...flags };
    const review = G.finalReview(s);
    assert.equal(review.ending, ending);
    assert.equal(review.score.total, total);
    assert.equal(review.score.stars, 1);
    assert.equal(
      review.score.rows.find(({ name }) => name === "Kept the chair").value,
      ending === "complete" ? 450 : 0,
    );
    assert.equal(G.canContinueCareer(s), false);
    assert.equal(review.canNewGamePlus, true);
  }
});

test("CEO New Game+ works after an early exit and carries cash, buildings and executive bonuses", () => {
  const prev = G.create(82, { ceo: true });
  prev.cash = 100000;
  prev.company.phase = 3;
  G.appointHead(prev, "finance", { skill: 67 });
  prev.company.departments.finance.head.plot = { due: 20 };
  prev.campaign.bank = 25;
  prev.finished = true;
  prev.fired = true;
  const s = G.newGamePlus(prev, ["seed", "facility", "studio", "scouts", "team"]);
  assert.ok(s.company);
  assert.equal(s.cash, 17000);
  assert.equal(s.company.phase, 1);
  assert.ok(G.facilitiesOf(s).some(({ id }) => id === "writers"));
  assert.ok(s.company.buildings.some((building) => building.floors.some((floor) => floor.room === 1)));
  assert.equal(s.company.departments.finance.head.skill, 67);
  assert.equal(s.company.departments.finance.head.plot, undefined);
  assert.equal(s.campaign.history.at(-1).ending, "fired");
  assert.ok(G.validSystemsSave(s));
  assert.equal(s.campaign.run, 2);
  assert.equal(s.campaign.bank, G.legacyPoints(prev) - 20);
});

console.log(`${count} campaign tests passed.`);
