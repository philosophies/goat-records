// The album verdict (T95): an album's own tour counts toward its target in a CEO run, the verdict
// waits for that tour to come home, and a great record that falls short is a critics' record.
const quiet = require("./quiet-label.cjs");
const assert = require("node:assert/strict"),
  G = require("../src/engine.js");
const V = G.ALBUM_VERDICT;
let count = 0;
function test(name, fn) {
  fn();
  console.log("PASS " + name);
  count++;
}
function clearEvents(s) {
  for (let i = 0; s.event && i < 30; i++)
    G.choose(s, s.event.type === "tour" ? 0 : s.event.options.length - 1);
}
function step(s) {
  clearEvents(s);
  for (const p of s.albums) {
    if (p.launchReview) p.launchReview = false;
    if (p.released || p.production.cooldown) continue;
    const d = p.production;
    if (d.releaseReady) {
      G.releaseAlbum(s, p.id, p.title);
      p.launchReview = false;
    } else {
      if (!d.review) G.decideStage(s, p.id, 0);
      G.continueProduction(s, p.id);
    }
  }
  G.advance(s);
}
/** A label with one released album at the end of its earning weeks, its verdict due next week. */
function due(seed, quality) {
  const s = quiet(seed);
  s.cash = 500000;
  s.fame = 200;
  G.sign(s, s.candidates[0].id, 3);
  const a = s.artists[0];
  Object.assign(a, {
    age: "Adult",
    talent: 85,
    potential: 100,
    fans: 150,
    fame: 70,
    energy: 100,
    morale: 70,
  });
  G.record(s, { artistId: a.id, boothId: 0, genre: a.genre, audience: a.audience, title: "Verdict" });
  const p = s.albums[0];
  while (!p.production.releaseReady) step(s);
  clearEvents(s);
  G.releaseAlbum(s, p.id, p.title);
  p.launchReview = false;
  p.chart.best = 5;
  p.quality = quality;
  p.expectation.target = 50000;
  p.total = 10000;
  p.age = p.salesWeeks;
  p.lastSalesWeek = s.week;
  return { s, a, p };
}
/** The artist's morale after next week with no verdict at all, to compare the verdict against. */
function moraleWithout(seed, quality) {
  const f = due(seed, quality);
  f.p.expectation.assessed = true;
  G.advance(f.s);
  return f.a.morale;
}
function tour(f, net, status) {
  const t = G.startTour(f.s, { albumId: f.p.id, scale: "regional", mode: "solo" });
  t.net = net;
  t.status = status;
  return t;
}

test("the verdict's numbers come from the data table", () => {
  const { s, a } = due(31, 70);
  const e = G.albumExpectation(s, a, 1000);
  assert.ok(e.target >= V.target.floor);
  assert.equal(e.target % V.target.round, 0);
});

test("a quality-99 album whose tour clears the target is met", () => {
  const f = due(32, 99);
  tour(f, 45000, "completed");
  const morale = f.a.morale;
  G.advance(f.s);
  assert.equal(f.p.expectation.status, "met");
  assert.equal(f.p.expectation.tourNet, 45000);
  assert.equal(G.albumCredit(f.s, f.p).total, f.p.total + 45000 * V.tourShare);
  assert.ok(f.a.morale >= Math.min(100, morale + V.met.morale) - 1);
  assert.ok(
    f.s.news.some((n) => n.includes("Verdict met its $50,000 expectation") && n.includes("with its tour")),
  );
});

test("the verdict waits for the album's tour to come home", () => {
  const f = due(33, 80);
  const t = tour(f, 0, "active");
  G.advance(f.s);
  assert.equal(f.p.expectation.assessed, false);
  clearEvents(f.s);
  t.status = "completed";
  t.net = 60000;
  G.advance(f.s);
  assert.equal(f.p.expectation.status, "met");
});

test("a great record that falls short is a critics' record: a little morale and nothing else", () => {
  const f = due(34, V.critics.quality + 2);
  const morale = moraleWithout(34, V.critics.quality + 2),
    rep = f.s.reputation,
    fame = f.s.fame,
    artistFame = f.a.fame;
  G.advance(f.s);
  const e = f.p.expectation;
  assert.equal(e.status, "critics");
  assert.deepEqual(e.penalties, { morale: V.critics.morale, reputation: 0, fame: 0 });
  assert.equal(f.a.morale, Math.max(0, morale - V.critics.morale));
  assert.ok(f.s.reputation >= rep);
  assert.ok(f.s.reputation >= rep && f.s.fame >= fame && f.a.fame >= artistFame);
  assert.ok(f.s.news.some((n) => n.includes("Verdict is a critics' record")));
});

test("any other album that falls short pays the table's penalties", () => {
  const f = due(35, 70);
  const morale = moraleWithout(35, 70);
  G.advance(f.s);
  const e = f.p.expectation,
    short = 1 - G.albumCredit(f.s, f.p).total / e.target,
    cost = ([base, scale]) => Math.ceil(base + short * scale);
  assert.equal(e.status, "underperformed");
  assert.deepEqual(e.penalties, {
    morale: cost(V.missed.morale),
    reputation: cost(V.missed.reputation),
    fame: cost(V.missed.fame),
  });
  assert.equal(f.a.morale, Math.max(0, morale - e.penalties.morale));
});

console.log(`${count} album verdict tests passed.`);
