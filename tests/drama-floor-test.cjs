// A floor under the drama (T96): the story chance rises with each week the player has answered no
// card, to certain by the fourth, and with no story to tell an extra company event comes instead.
const assert = require("node:assert/strict"),
  G = require("../src/engine.js");
const { DRAMA_FLOOR, STORY_RULES } = require("../src/data/stories.js");
const events = G.systems.find((x) => x.name === "events");
let count = 0;
const test = (name, fn) => {
  fn();
  count++;
  console.log("PASS " + name);
};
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
const cards = (s) => [s.event, ...s.eventQueue].filter(Boolean);

test("the story chance table starts at the old chance and ends certain", () => {
  assert.equal(DRAMA_FLOOR.chance[0], STORY_RULES.chance);
  assert.equal(DRAMA_FLOOR.chance.at(-1), 1);
  for (let i = 1; i < DRAMA_FLOOR.chance.length; i++)
    assert.ok(DRAMA_FLOOR.chance[i] >= DRAMA_FLOOR.chance[i - 1]);
  assert.ok(DRAMA_FLOOR.chance.length - 1 <= DRAMA_FLOOR.eventWeeks);
});

test("answering a card resets the quiet weeks", () => {
  const s = label(96);
  s.event = {
    type: "artist",
    title: "A card",
    body: "x",
    artist: s.artists[0].id,
    options: [{ label: "Fine", hint: "" }],
  };
  s.week = 20;
  G.choose(s, 0);
  assert.equal(s.company.lastCardWeek, 20);
  assert.equal(G.quietWeeks(s), 0);
  s.week = 24;
  assert.equal(G.quietWeeks(s), 4);
});

test("after the quiet weeks a due story is certain", () => {
  for (const seed of [11, 12, 13, 14, 15]) {
    const s = label(seed);
    G.storyDue(s);
    s.company.stories.lastWeek = s.week - 10;
    s.company.lastCardWeek = s.week - DRAMA_FLOOR.chance.length;
    assert.ok(G.storyDue(s).length, "a story is due");
    G.advance(s);
    assert.ok(
      cards(s).some((e) => e.type === "story"),
      `seed ${seed}: a story card came`,
    );
  }
});

test("with no story to tell, a quiet stretch brings an extra company event", () => {
  const s = label(97);
  s.week = 30;
  s.company.lastCardWeek = s.week - DRAMA_FLOOR.eventWeeks;
  events.fillQuiet(s);
  assert.equal(s.eventQueue.length, 1);
  assert.ok(s.eventQueue[0].eventId);
  // Not when something is already waiting, and not before the quiet weeks are up.
  events.fillQuiet(s);
  assert.equal(s.eventQueue.length, 1);
  s.eventQueue = [];
  s.company.lastCardWeek = s.week - DRAMA_FLOOR.eventWeeks + 1;
  events.fillQuiet(s);
  assert.equal(s.eventQueue.length, 0);
});

test("a label that answers its cards is never left more than five weeks without one after week 8", () => {
  for (const seed of [21, 22, 23]) {
    const s = label(seed);
    G.sign(s, s.candidates[0].id, 3);
    const seen = [];
    for (let w = 0; w < 104 && !s.finished; w++) {
      for (let i = 0; s.event && i < 20; i++) {
        seen.push(s.week);
        try {
          G.choose(s, s.event.options.length - 1);
        } catch {
          s.event = s.eventQueue.shift() || null;
        }
      }
      for (const n of [...s.notifications]) G.acknowledgeMilestone(s, n.id);
      G.advance(s);
    }
    const weeks = [...new Set(seen)].filter((w) => w >= 8);
    const gaps = weeks.slice(1).map((w, i) => w - weeks[i]);
    assert.ok(Math.max(...gaps) <= 5, `seed ${seed}: longest gap ${Math.max(...gaps)} weeks`);
  }
});

test("saves keep the quiet weeks and refuse a card answered in the future", () => {
  const s = label(98);
  s.company.lastCardWeek = s.week;
  assert.ok(G.validSystemsSave(JSON.parse(JSON.stringify(s))));
  const bad = JSON.parse(JSON.stringify(s));
  bad.company.lastCardWeek = s.week + 5;
  assert.equal(G.validSystemsSave(bad), false);
  const old = JSON.parse(JSON.stringify(s));
  delete old.company.lastCardWeek;
  assert.ok(G.validSystemsSave(old));
});

console.log(`${count} drama floor tests passed.`);
