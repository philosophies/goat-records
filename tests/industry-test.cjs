const quiet = require("./quiet-label.cjs");
const assert = require("node:assert/strict"),
  G = require("../src/engine.js");
let count = 0;
function test(n, fn) {
  fn();
  console.log("PASS " + n);
  count++;
}
function safeIndex(e) {
  let i = e.options.findIndex(
    (o) => !o.cancelChance && !o.poachChance && !o.endTour && !o.lengthDelta && !o.restDays && !o.tourPause,
  );
  return i < 0 ? 2 : i;
}
function clear(s) {
  let guard = 0;
  while (s.event && !s.finished) {
    if (++guard > 100) throw Error("Event queue did not drain");
    G.choose(s, safeIndex(s.event));
  }
}
function prepared(seed = 1) {
  const s = quiet(seed);
  s.cash = 1000000;
  s.fame = 200;
  s.rank = 4;
  G.sign(s, s.candidates[0].id, 3);
  const a = s.artists[0];
  a.age = "Adult";
  a.talent = 90;
  a.fans = 150;
  a.fame = 70;
  a.energy = 100;
  G.record(s, { artistId: a.id, boothId: 0, genre: a.genre, audience: a.audience });
  const p = s.albums[0];
  while (!p.production.releaseReady) {
    clear(s);
    if (!p.production.cooldown) {
      G.decideStage(s, p.id, 0);
      G.continueProduction(s, p.id);
    }
    G.advance(s);
  }
  clear(s);
  G.releaseAlbum(s, p.id, "Industry Test");
  p.launchReview = false;
  a.energy = 100;
  p.chart.best = 5;
  return { s, a, p };
}
function book(f, mode = "solo", scale = "regional", partnerId = null) {
  return G.startTour(f.s, { albumId: f.p.id, mode, scale, partnerId, rivalId: f.s.rivalArtists[0].id });
}
function day(s) {
  clear(s);
  if (s.finished) return;
  G.advanceTourDay(s);
  clear(s);
}
test("Top 300 is exactly 300 ranked entries from a larger rival market", () => {
  const s = quiet(4);
  assert.equal(s.charts.entries.length, 300);
  assert.equal(s.charts.rivals.length, 320);
  assert.equal(new Set(s.charts.entries.map((e) => e.id)).size, 300);
  assert.equal(s.charts.entries[299].rank, 300);
  assert.ok(s.charts.entries.every((e, i, a) => !i || a[i - 1].units >= e.units));
});
test("Release-day provisional debut creates no fake sales, chart weeks or milestone awards", () => {
  const { s, p } = prepared(2);
  assert.ok(s.charts.previewEntries.some((e) => e.id === p.id && e.projected));
  assert.equal(p.total, 0);
  assert.equal(p.chart.weeks, 0);
  assert.equal(p.chart.history.length, 0);
  assert.equal(p.chart.milestones.length, 0);
  G.advance(s);
  assert.equal(s.charts.previewEntries, null);
  assert.equal(p.chart.weeks, 1);
  assert.ok(p.total > 0);
});
test("Weak releases can remain outside Top 300 and strong releases earn each milestone once", () => {
  const f = prepared(3);
  f.p.quality = 1;
  f.p.launchMultiplier = 0.01;
  f.a.fans = 0;
  f.p.chart.best = null;
  for (const r of f.s.charts.rivals) r.baseUnits = 10000;
  G.advance(f.s);
  assert.equal(f.p.chart.rank, null);
  assert.equal(f.p.chart.milestones.length, 0);
  const g = prepared(4);
  for (const r of g.s.charts.rivals) r.baseUnits = 1;
  g.s.week = 8;
  G.advance(g.s);
  assert.equal(g.p.chart.rank, 1);
  assert.deepEqual(g.p.chart.milestones, [300, 100, 40, 20, 10, 5, 1]);
  const n = g.s.notifications.length;
  clear(g.s);
  G.advance(g.s);
  assert.equal(g.s.notifications.length, n);
});
test("Industry wire listings correspond to rival company releases and refresh every four weeks", () => {
  const s = quiet(5),
    before = s.industryListings.length;
  for (let i = 0; i < 3; i++) G.advance(s);
  // The market's 320 rival albums; a CEO run's rival labels chart their own releases on top.
  const labels = new Set(s.company.rivals.map((r) => r.id));
  assert.equal(s.charts.rivals.filter((r) => !labels.has(r.companyId)).length, 320);
  assert.equal(s.industryListings.length, before + 20);
  const l = s.industryListings[0];
  assert.ok(s.rivalCompanies.some((c) => c.id === l.companyId));
  assert.ok(s.charts.rivals.some((r) => r.id === l.id && r.title === l.title && r.genre === l.genre));
});
test("Career XP has ten meaningful levels and new contracts respond to career recognition", () => {
  const s = quiet(8),
    a = s.candidates[0];
  for (const [xp, level] of [
    [0, 1],
    [3, 1],
    [4, 2],
    [10, 3],
    [31, 5],
    [136, 10],
  ]) {
    a.xp = xp;
    assert.equal(G.level(a), level);
  }
  a.xp = 0;
  const low = G.contractQuote(s, a, 3),
    v = G.artistValue(a);
  a.fans = 1000;
  a.fame = 90;
  a.momentum = 90;
  a.career.releases = 12;
  const high = G.contractQuote(s, a, 3);
  assert.ok(high.fee > low.fee && high.wage > low.wage && high.royalty > low.royalty);
  assert.ok(G.artistValue(a) > v);
});
test("New albums show distribution fees while legacy album models remain intact", () => {
  const f = prepared(9),
    copy = JSON.parse(JSON.stringify(f.s));
  copy.albums[0].economyVersion = 4;
  G.advance(f.s);
  G.advance(copy);
  assert.ok(f.p.distributionFees > 0);
  assert.equal(copy.albums[0].distributionFees, 0);
  assert.equal(f.p.total, f.p.gross - f.p.royalties - f.p.distributionFees);
  assert.equal(f.s.financeHistory.at(-1).albumIncome, f.p.lastNetIncome);
});
test("Annual ceremony resolves once, competes with rivals, and year two follows without a stop", () => {
  const { s, a, p } = prepared(11);
  p.quality = 100;
  p.launchRatings.forEach((r) => (r.score = 100));
  p.chart.best = 1;
  for (const r of Object.values(s.rivalArchive)) r.quality = 10;
  s.week = 51;
  // CEO entries are automatic: the year's strongest album in its genre.
  G.advance(s);
  assert.equal(s.awards, 0);
  clear(s);
  G.advance(s);
  assert.equal(s.week, 53);
  assert.equal(s.awards, 1);
  assert.equal(s.finished, false);
  assert.equal(s.event.type, "awards");
  assert.equal(s.awardPrograms[1].results.find((r) => r.genre === p.genre).winner, p.id);
  assert.equal(a.career.awards, 1);
  G.choose(s, 2);
  assert.equal(s.finished, false, "the campaign carries on after year one");
  const cash = s.cash;
  G.resolveAnnualAwards(s, 1);
  assert.equal(s.awards, 1);
  assert.equal(s.cash, cash);
  assert.ok(s.awardPrograms[2]);
});
test("Royalty promises survive renewal and legacy rival recruits gain career data", () => {
  const s = quiet(77);
  s.cash = 1000000;
  G.sign(s, s.candidates[0].id, 1);
  const a = s.artists[0];
  a.royaltyFloor = 0.27;
  a.contract.remaining = 0;
  assert.ok(G.contractQuote(s, a, 5).royalty >= 0.27);
  G.renew(s, a.id, 5);
  assert.ok(a.contract.royalty >= 0.27);
  const r = s.rivalArtists[0];
  delete r.career;
  delete r.momentum;
  G.migrate(s);
  assert.equal(r.momentum, 25);
  assert.equal(r.career.releases, 0);
  s.candidates.push({ ...r, id: s.nextId++ });
  G.sign(s, s.candidates.at(-1).id, 3);
  assert.ok(s.artists.at(-1).career);
});
console.log(`${count} Top 300, career and annual award tests passed.`);
