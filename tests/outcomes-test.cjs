// Outcome storylines (T93): every story choice has a line telling what happens next, and a choice
// writes one headline: the card, that line, the outcome drawn and its biggest changes.
const assert = require("node:assert/strict"),
  G = require("../src/engine.js");
const D = Object.assign(
  {},
  require("../src/data/stories.js"),
  require("../src/data/story-artists.js"),
  require("../src/data/story-context.js"),
  require("../src/data/story-staff.js"),
);
const { COMPANY_EVENTS } = require("../src/data/events.js");
const { STORY_PAYOFFS } = require("../src/data/story-payoffs.js");
const { OUTCOME_LINES, OUTCOME_BANDS, EVENT_OUTCOME_LINES } = require("../src/data/outcomes.js");
let count = 0;
const test = (name, fn) => {
  fn();
  count++;
  console.log("PASS " + name);
};

function sentences(lines, allowed) {
  for (const [k, line] of Object.entries(lines)) {
    assert.match(line, /^[^a-z].*[.!?]$/, k + " is a sentence");
    for (const p of line.match(/\{\w+\}/g) || []) assert.ok(allowed.includes(p), `${k}: ${p}`);
    assert.ok(line.split(/\s+/).length <= 20, k + " is short");
  }
}

test("every story choice has its outcome line, and every line belongs to a choice", () => {
  const keys = [];
  for (const set of ["ARCS", "ARTIST_ARCS", "CONTEXT_ARCS", "STAFF_ARCS"])
    for (const a of D[set])
      for (const b of a.beats) b.choices.forEach((_, i) => keys.push(`${a.id}/${b.id}/${i}`));
  for (const p of STORY_PAYOFFS) p.beat.choices.forEach((_, i) => keys.push(`${p.arc}/${p.beat.id}/${i}`));
  assert.deepEqual(
    keys.filter((k) => !OUTCOME_LINES[k]),
    [],
  );
  assert.deepEqual(
    Object.keys(OUTCOME_LINES).filter((k) => !keys.includes(k)),
    [],
  );
  sentences(OUTCOME_LINES, ["{name}", "{partner}", "{rival}", "{rivalCeo}", "{label}", "{dept}", "{role}"]);
  const days =
    /\b(\d+|one|two|three|four|five|six|seven|a|per|each|every|some|few|tour|show)\s+days?\b|\bdaily\b/i;
  for (const [k, line] of [...Object.entries(OUTCOME_LINES), ...Object.entries(EVENT_OUTCOME_LINES)])
    assert.ok(!days.test(line), k + " counts in weeks, not days");
  assert.deepEqual(Object.keys(OUTCOME_BANDS).sort(), Object.keys(G.FORTUNE.outcomeNames).sort());
});

test("every company event choice has its outcome line, and every line belongs to a choice", () => {
  const keys = COMPANY_EVENTS.flatMap((e) => e.choices.map((_, i) => `${e.id}/${i}`));
  assert.deepEqual(
    keys.filter((k) => !EVENT_OUTCOME_LINES[k]),
    [],
  );
  assert.deepEqual(
    Object.keys(EVENT_OUTCOME_LINES).filter((k) => !keys.includes(k)),
    [],
  );
  sentences(EVENT_OUTCOME_LINES, ["{name}", "{label}"]);
});

function label(seed = 93) {
  const s = G.create(seed, { ceo: true });
  G.setStarter(s, false);
  G.setMentor(s, false);
  s.cash = 1e6;
  G.sign(s, s.candidates[0].id, 3);
  s.event = null;
  s.eventQueue = [];
  return s;
}

test("a story choice writes one headline with its own line, the outcome and its changes", () => {
  const s = label();
  const a = s.artists[0];
  // A fresh hit, so the first-hit story's opening beat is due for this artist.
  s.albums.push({ id: 900, artist: a.id, released: true, quality: 82, releaseWeek: s.week, title: "Hit" });
  const due = G.storyDue(s).find((x) => x.arc.id === "first-hit");
  assert.ok(due, "first-hit is due");
  G.playStory(s, due);
  s.event = s.eventQueue.shift();
  const card = s.event;
  assert.equal(card.beat, "glow");
  const before = s.news.length;
  G.choose(s, 1);
  const added = s.news.slice(0, s.news.length - before);
  assert.equal(added.length, 1, added.join(" | "));
  const line = OUTCOME_LINES["first-hit/glow/1"].replaceAll("{name}", a.name);
  assert.ok(added[0].includes(`${card.title}: ${line}`), added[0]);
  const x = s.company.lastOutcome;
  const band = OUTCOME_BANDS[x.tier];
  if (band) assert.ok(added[0].includes(band), added[0]);
  assert.equal(x.line, line);
  assert.equal(x.story, added[0].replace(/^W\d+: [^:]+: /, ""));
});

test("other cards tell the choice, the outcome and the biggest changes, once", () => {
  const s = label(94);
  const e = {
    type: "artist",
    title: "A test card",
    body: "x",
    artist: s.artists[0].id,
    options: [{ label: "Push hard", hint: "", morale: 6, fans: 4 }],
  };
  s.event = e;
  const before = s.news.length;
  G.choose(s, 0);
  const added = s.news.slice(0, s.news.length - before);
  assert.equal(added.length, 1);
  assert.match(added[0], /^W\d+: A test card: Push hard\./);
  assert.match(added[0], /morale [+−]\d|fans [+−]\d/);
});

test("a company event card's headline tells what happened next, with the artist's name", () => {
  const s = label(96);
  let e = null;
  for (let w = 0; w < 400 && !e; w++) {
    if (s.event?.eventId && s.event.artist) e = s.event;
    else {
      s.event = null;
      s.eventQueue = s.eventQueue.filter((x) => x.eventId && x.artist);
      if (s.eventQueue.length) s.event = s.eventQueue.shift();
      else G.advance(s);
    }
  }
  assert.ok(e, "a company event about an artist came up");
  const a = s.artists.find((x) => x.id === e.artist),
    before = s.news.length;
  G.choose(s, 0);
  const added = s.news.slice(0, s.news.length - before).filter((x) => x.includes(e.title));
  assert.equal(added.length, 1, added.join(" | "));
  const line = EVENT_OUTCOME_LINES[`${e.eventId}/0`].replaceAll("{name}", a.name);
  assert.ok(added[0].includes(`${e.title}: ${line}`), added[0]);
});

test("a company event's plan that falls through says so in the same headline", () => {
  const s = label(95);
  const story = G.outcomeStory(
    s,
    { title: "Deal", fellThrough: true },
    { label: "Sign the deal" },
    { tier: "worse" },
    [{ name: "Cash", delta: -3000, money: true }],
  );
  assert.equal(story, "Sign the deal. The plan fell through. It went worse than hoped: Cash −$3000.");
  // Headlines put commas in money, even before a comma of the sentence.
  const e = {
    type: "artist",
    title: "Money card",
    body: "x",
    artist: s.artists[0].id,
    options: [{ label: "Take it", hint: "", cash: 39200, morale: -4 }],
  };
  s.event = e;
  G.choose(s, 0);
  assert.match(s.news[0], /\$39,200/, s.news[0]);
});

console.log(`${count} outcome storyline tests passed.`);
