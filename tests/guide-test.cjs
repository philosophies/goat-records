// The player guide (T90) stays short and its numbers match the data tables they come from.
const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path"),
  G = require("../src/engine.js");
const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const guide = read("docs/guide.md");
const words = guide.split(/\s+/).filter(Boolean).length;
assert.ok(words <= 2200, `the guide reads in about ten minutes (${words} words)`);

// Each number the guide states, beside the value the game uses.
const tick = Number(read("src/ui/clock.js").match(/const CLOCK_TICK_MS = (\d+);/)[1]);
const { HIT_QUALITY } = require("../src/data/company.js");
const { RIVAL_RULES } = require("../src/data/rivals.js");
const checks = [
  [/A week lasts (\d+) seconds at normal speed/, tick / 1000],
  [/You run a record label for (\d+) years/, G.CAMPAIGN.years],
  [/The run ends after (\d+) years/, G.CAMPAIGN.years],
  [/An album goes through (\w+) stages/, G.STAGES.length],
  [/An album with quality (\d+) or more is a hit/, HIT_QUALITY],
  [/Albums sell for about (\d+) weeks after release/, 12],
  [/pays while (\d+) weeks of costs stay in the bank/, G.ROUTINE.albumPolicies.balanced.reserveWeeks],
  [/through (\w+) phases, from a home studio/, G.PHASES.length],
  [/(\w+) rival labels compete with you/, RIVAL_RULES.count],
  [/A run passes through (\w+) eras/, G.ERAS.length],
  [/Albums older than (\d+) weeks join the Vault/, G.CATALOG_STATUS.freshWeeks],
  [/From phase (\d) they earn royalties/, require("../src/data/catalog.js").ROYALTIES.phase],
  [/contract renewals from phase (\d)/, G.DELEGATION.renew.phase],
  [/tour booking from phase (\d)/, G.DELEGATION.tours.phase],
  [/a department autopilot from phase (\d)/, G.DELEGATION.autopilot.phase],
  [/small company events at phase (\d)/, G.DELEGATION.coo.phase],
  [/A run ends after (\d+) years/, G.CAMPAIGN.years],
];
const WORDS = { three: 3, four: 4, five: 5, six: 6 };
for (const [pattern, value] of checks) {
  const m = guide.match(pattern);
  assert.ok(m, `the guide says ${pattern}`);
  assert.equal(WORDS[m[1].toLowerCase()] ?? Number(m[1]), value, String(pattern));
}
// A new album sells for 12 weeks.
{
  const s = G.create(90, { ceo: true });
  G.setStarter(s, false);
  s.cash = 1e6;
  G.sign(s, s.candidates[0].id, 3);
  const a = s.artists[0];
  G.record(s, { artistId: a.id, boothId: 0, genre: a.genre, audience: a.audience, budget: 4000 });
  assert.equal(s.albums[0].salesWeeks, 12);
}
assert.match(guide, /\[full rules\]\(rules\.md\)/, "the guide points to every number");
console.log(`Player guide: ${words} words, and its numbers match the game.`);
