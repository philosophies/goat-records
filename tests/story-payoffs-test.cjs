// Setups and payoffs (T97): follow-up beats join their stories, the named choices lead to them, and
// they play weeks later.
const assert = require("node:assert/strict"),
  G = require("../src/engine.js");
const D = Object.assign(
  {},
  require("../src/data/stories.js"),
  require("../src/data/story-artists.js"),
  require("../src/data/story-staff.js"),
  require("../src/data/story-context.js"),
);
const { STORY_PAYOFFS } = require("../src/data/story-payoffs.js");
const { STORY_RULES } = D;
let count = 0;
const test = (name, fn) => {
  fn();
  count++;
  console.log("PASS " + name);
};
const arcs = [...D.ARCS, ...D.ARTIST_ARCS, ...D.STAFF_ARCS, ...D.CONTEXT_ARCS];

test("every follow-up belongs to a story beat and choice, and waits long enough", () => {
  assert.ok(STORY_PAYOFFS.length >= 20);
  const ids = new Set();
  for (const p of STORY_PAYOFFS) {
    const arc = arcs.find((a) => a.id === p.arc);
    assert.ok(arc, p.arc);
    const from = arc.beats.find((b) => b.id === p.from.beat);
    assert.ok(from, `${p.arc}/${p.from.beat}`);
    for (const i of p.from.choices) {
      assert.ok(from.choices[i], `${p.arc}/${p.from.beat}/${i}`);
      assert.ok(!from.choices[i].story?.next, `${p.arc}/${p.from.beat}/${i} ended its story before`);
    }
    assert.ok(!arc.beats.some((b) => b.id === p.beat.id) && !ids.has(`${p.arc}/${p.beat.id}`), p.beat.id);
    ids.add(`${p.arc}/${p.beat.id}`);
    // A person waits STORY_RULES.personGap weeks between stories; the label's own stories need not.
    assert.ok(p.beat.after >= (arc.who === "company" ? 5 : STORY_RULES.personGap), `${p.beat.id} waits`);
    assert.ok(p.beat.after <= 11, `${p.beat.id} comes back while it is remembered`);
    assert.ok(
      p.beat.choices.some((c) => !c.cost),
      `${p.beat.id} has a choice that costs nothing`,
    );
  }
});

function label(seed) {
  const s = G.create(seed, { ceo: true });
  G.setStarter(s, false);
  G.setMentor(s, false);
  s.cash = 1e6;
  G.sign(s, s.candidates[0].id, 3);
  s.event = null;
  s.eventQueue = [];
  return s;
}
/** Plays the due beat of `arc` (and `beat`, when given) and makes the choice. */
function play(s, arc, beat, choice) {
  const due = G.storyDue(s).find((x) => x.arc.id === arc && (!beat || x.beat.id === beat));
  assert.ok(due, `${arc}/${beat || "start"} is due in week ${s.week}`);
  G.playStory(s, due);
  s.event = s.eventQueue.shift();
  assert.equal(s.event.beat, due.beat.id);
  G.choose(s, choice);
  s.event = null;
  s.eventQueue = [];
}

test("the street team's posters come back as a mural eight weeks later", () => {
  const s = label(97);
  play(s, "street-team", "the-kids", 0);
  s.week += 6;
  play(s, "street-team", "posters", 0);
  s.week += 7;
  assert.ok(!G.storyDue(s).some((x) => x.beat.id === "the-mural"), "not yet");
  s.week += 1;
  play(s, "street-team", "the-mural", 1);
  assert.ok(s.news.some((n) => n.includes("The mural stays on the wall")));
});

test("the other choice leads to its own follow-up, and an unchanged ending still ends", () => {
  const s = label(98);
  play(s, "street-team", "the-kids", 0);
  s.week += 6;
  play(s, "street-team", "posters", 1);
  s.week += 6;
  play(s, "street-team", "the-intern", 0);
  const t = label(99);
  play(t, "the-landlord", "the-rent", 0);
  t.week += 4;
  play(t, "the-landlord", "the-deal", 1);
  t.week += 12;
  assert.ok(!G.storyDue(t).some((x) => x.arc.id === "the-landlord"), "paying the rent still ends the story");
});

test("an artist's follow-up keeps the gap between that artist's stories", () => {
  const s = label(100);
  const a = s.artists[0];
  s.albums.push({ id: 900, artist: a.id, released: true, quality: 82, releaseWeek: s.week, title: "Hit" });
  play(s, "first-hit", "glow", 0);
  a.fame = 40; // the second beat needs some fame
  s.week += STORY_RULES.personGap;
  play(s, "first-hit", "crowd", 0);
  s.week += 9;
  play(s, "first-hit", "old-friends", 0);
  assert.ok(s.news.some((n) => n.includes("see their names on the sleeve")));
});

console.log(`${count} story follow-up tests passed.`);
