// The team's standing policy (T89): routine album check-ins and tour weeks are settled by the team,
// notices that need no answer become headlines, and the rest still stop the clock.
const assert = require("node:assert/strict"),
  G = require("../src/engine.js");
const R = G.ROUTINE;
const test = (name, fn) => {
  fn();
  console.log("PASS " + name);
};

function label(seed = 89) {
  const s = G.create(seed, { ceo: true });
  G.setStarter(s, false);
  G.setMentor(s, false);
  s.company.stories = { arcs: [], log: {}, lastWeek: 1e9 };
  s.company.rivalCardWeek = 1e9;
  s.cash = 1e6;
  G.sign(s, s.candidates[0].id, 3);
  const a = s.artists[0];
  s.albums.push({
    id: 890,
    artist: a.id,
    artistName: a.name,
    title: "Routine",
    genre: a.genre,
    released: true,
    releaseWeek: s.week,
    quality: 72,
    salesWeeks: 12,
    boosts: [],
    age: 2,
    eventsSeen: [],
    royalty: 0.1,
    launchMultiplier: 1,
    chart: { best: 5 },
    launchRatings: [],
  });
  s.event = null;
  s.eventQueue = [];
  return { s, a, p: s.albums.at(-1) };
}
const delegation = G.systems.find((x) => x.name === "delegation");
/** Queues an album check-in for `p` and lets the team at it. */
function checkIn(s, p, age = 3) {
  s.eventQueue.push(G.albumEvent(s, p, age));
  delegation.cardsQueued(s);
}

test("an album check-in is settled by the team and reported in one headline", () => {
  const { s, p } = label();
  checkIn(s, p);
  assert.equal(s.eventQueue.length, 0);
  assert.equal(s.event, null);
  assert.match(
    s.news[0],
    /^W\d+: The team handled a routine call: Campaign quarter 1 · The playlist offer: Fund a curated campaign \(.+\)\.$/,
  );
  assert.ok(p.boosts.length, "the campaign's sales lift is applied");
  assert.equal(s.company.lastOutcome, undefined, "no reveal card for the team's calls");
});

test("each campaign policy picks its option", () => {
  for (const [policy, label_] of [
    ["spend", "Fund a curated campaign"],
    ["balanced", "Fund a curated campaign"],
    ["thrifty", "Grow through the fan community"],
  ]) {
    const { s, p } = label();
    G.setAlbumPolicy(s, policy);
    checkIn(s, p);
    assert.ok(s.news[0].includes(label_), `${policy}: ${s.news[0]}`);
  }
  // Balanced keeps a reserve: short of cash, it takes the free option.
  const { s, p } = label();
  s.cash = R.albumPolicies.balanced.reserveWeeks * G.upkeep(s);
  checkIn(s, p);
  assert.match(s.news[0], /Grow through the fan community/);
  // Spend falls back to the free option when the paid one cannot be afforded.
  const b = label();
  G.setAlbumPolicy(b.s, "spend");
  b.s.cash = 100;
  checkIn(b.s, b.p);
  assert.match(b.s.news[0], /Grow through the fan community/);
  assert.throws(() => G.setAlbumPolicy(b.s, "lavish"), /spend, balanced or thrifty/);
});

test("the team never asks the board: an over-budget campaign takes the free option", () => {
  const { s, p } = label();
  s.company.phase = 2;
  G.takeFunding(s, "angel", 0);
  s.event = null;
  s.eventQueue = [];
  const board = s.company.board;
  assert.ok(board, "a board after outside money");
  board.spent = board.budget;
  board.confidence = 0;
  board.freedom = "low";
  checkIn(s, p);
  assert.equal(s.event, null, "no approval card");
  assert.equal(s.eventQueue.length, 0);
  assert.match(s.news[0], /Grow through the fan community/);
});

test("routine tour weeks are the team's; a tired artist's card is the player's", () => {
  const { s, a, p } = label();
  s.cash = 1e6;
  const t = G.startTour(s, { albumId: p.id, scale: "regional", mode: "solo" });
  const card = G.tourWeekEvent(s, t);
  s.eventQueue.push(card);
  delegation.cardsQueued(s);
  assert.equal(s.eventQueue.length, 0);
  const pick = G.TOUR_WEEKS.events.find((e) => e.id === card.eventId).team;
  assert.ok(s.news[0].includes(card.options[pick].label), s.news[0]);
  a.energy = 10;
  const tired = G.tourWeekEvent(s, t, true);
  s.eventQueue.push(tired);
  delegation.cardsQueued(s);
  assert.deepEqual(s.eventQueue, [tired], "the fatigue card waits for the player");
});

test("story and company cards always reach the player", () => {
  const { s } = label();
  const story = { type: "story", title: "A story", body: "", options: [{ label: "x", hint: "" }] };
  s.eventQueue.push(story);
  delegation.cardsQueued(s);
  assert.deepEqual(s.eventQueue, [story]);
});

test("notices that need no answer become headlines; the rest still stop the clock", () => {
  const { s } = label();
  s.notifications.push(
    { id: 1, kind: "chart", title: "Top 300 breakthrough", body: "Routine reached #151.", week: s.week },
    { id: 2, kind: "phase", title: "Phase 2 · Storefront", body: "The label grew.", week: s.week },
    { id: 3, kind: "departure", title: "A star walks", body: "They left.", week: s.week },
  );
  delegation.cardsQueued(s);
  assert.deepEqual(
    s.notifications.map((n) => n.kind),
    ["phase", "departure"],
  );
  assert.match(s.news[0], /^W\d+: Top 300 breakthrough\. Routine reached #151\.$/);
  for (const k of ["phase", "departure", "debt", "offer", "tier"]) assert.ok(R.stopKinds.includes(k), k);
});

test("saves with and without a campaign policy load", () => {
  const { s } = label();
  const copy = () => JSON.parse(JSON.stringify(s));
  assert.ok(G.validSystemsSave(copy()));
  G.setAlbumPolicy(s, "spend");
  assert.ok(G.validSystemsSave(copy()));
  const bad = copy();
  bad.company.delegation.albumPolicy = "lavish";
  assert.equal(G.validSystemsSave(bad), false);
  assert.equal(G.albumPolicy(label().s), R.albumPolicy, "the default without a choice");
});
