const quiet = require("./quiet-label.cjs");
// Label ranks, album themes and combos, and the headquarters floor plan.
const assert = require("node:assert/strict"),
  G = require("../src/engine.js");
let count = 0;
function test(name, fn) {
  fn();
  console.log("PASS " + name);
  count++;
}
function label(seed = 7) {
  const s = quiet(seed);
  s.cash = 500000;
  G.sign(s, s.candidates[0].id);
  const a = s.artists[0];
  Object.assign(a, { genre: "Country", audience: "Adult", talent: 70, energy: 100, inspiration: 80 });
  return { s, a };
}
function album(s, a, themes, genre = "Country") {
  G.record(s, { artistId: a.id, boothId: 0, genre, audience: "Adult", budget: 4000, themes });
  return s.albums.at(-1);
}
function preview(s, p, stage) {
  p.production.stage = stage;
  return G.stagePreview(s, p, 0);
}
const part = (pv, prefix) => pv.parts.find((c) => c.name.startsWith(prefix));
function finish(s, p) {
  for (let i = 0; i < 40 && !p.released; i++) {
    while (s.event) G.choose(s, 2);
    if (p.launchReview) p.launchReview = false;
    const d = p.production;
    if (!d.cooldown) {
      if (d.releaseReady) {
        G.releaseAlbum(s, p.id, p.title);
        p.launchReview = false;
        break;
      }
      if (!d.review) G.decideStage(s, p.id, 0);
      G.continueProduction(s, p.id);
    }
    G.advance(s);
  }
  assert.ok(p.released);
}

test("Albums without a theme still record, for older projects and scripted play", () => {
  const { s, a } = label(6);
  const p = album(s, a, []);
  assert.deepEqual(p.themes, []);
  assert.equal(part(preview(s, p, 0), "Theme fit"), undefined);
});

test("A combo's fit is hidden until it is recorded, then shown in the notebook", () => {
  const { s, a } = label(8);
  assert.equal(G.comboInfo(s, "Country", ["Heartbreak"]).known, false);
  assert.equal(G.comboInfo(s, "Country", ["Heartbreak"]).fit, null);
  album(s, a, ["Heartbreak"]);
  const info = G.comboInfo(s, "Country", ["Heartbreak"]);
  assert.equal(info.known, true);
  assert.equal(info.fit.name, "Great");
});

test("Theme fit scores Identity and Songwriting only, and a great fit beats a poor one", () => {
  const { s, a } = label(9);
  const great = album(s, a, ["Heartbreak"]);
  assert.equal(part(preview(s, great, 0), "Theme fit").value, 7);
  assert.equal(part(preview(s, great, 1), "Theme fit").value, 7);
  assert.equal(part(preview(s, great, 2), "Theme fit"), undefined);
  const g = preview(s, great, 1).expected;
  s.albums.pop();
  a.energy = 100;
  const poor = album(s, a, ["Late Night"]);
  assert.equal(part(preview(s, poor, 1), "Theme fit").value, -5);
  assert.ok(g > preview(s, poor, 1).expected);
});

test("Two themes combine at three quarters of their summed fit", () => {
  assert.equal(G.comboFit("Country", ["Heartbreak", "Hometown"]).points, Math.round(14 * 0.75));
  assert.equal(G.comboFit("Rap", ["Faith", "Late Night"]).points, Math.round(4 * 0.75));
  assert.equal(G.comboFit("Pop", ["Faith", "Grief"]).points, Math.round(-10 * 0.75));
});

test("Repeating a combo builds experience but recent repeats cost Reach", () => {
  const { s, a } = label(10);
  const first = album(s, a, ["Hometown"]);
  assert.equal(first.comboLevel, 1);
  finish(s, first);
  assert.equal(s.combos["Country · Hometown"].releases, 1);
  Object.assign(a, { energy: 100, inspiration: 90 });
  const second = album(s, a, ["Hometown"]);
  assert.equal(second.comboLevel, 2);
  assert.equal(part(preview(s, second, 3), "Combo experience").value, 1);
  assert.equal(part(preview(s, second, 4), "Familiar combo").value, -4);
  s.week += 30;
  second.recordWeek = s.week;
  assert.equal(part(preview(s, second, 4), "Familiar combo"), undefined, "the penalty fades after 26 weeks");
});

test("Theme discovery uses its own random stream and stops when every theme is known", () => {
  const s = quiet(19),
    seed = s.seed;
  const t = G.discoverTheme(s, "test");
  assert.ok(s.themes.includes(t));
  assert.equal(s.seed, seed, "core random sequence untouched");
  while (G.discoverTheme(s, "test"));
  assert.equal(s.themes.length, G.THEMES.length);
  assert.equal(G.discoverTheme(s, "test"), null);
});

test("Imported saves with broken label data are rejected", () => {
  const s = quiet(22);
  s.cash = 100000;
  G.buildFacility(s, "writers", 0, 0);
  assert.ok(G.validLabelSave(s));
  for (const bad of [
    (x) => (x.rank = 9),
    (x) => x.themes.push("Not a theme"),
    (x) => x.hq.facilities.push({ ...x.hq.facilities[0] }),
    (x) => (x.hq.facilities[0].level = 4),
    (x) => (x.hq.facilities[0].id = "spa"),
    (x) => x.albums.push({ themes: ["Nope"] }),
  ]) {
    const copy = JSON.parse(JSON.stringify(s));
    bad(copy);
    assert.equal(G.validLabelSave(copy), false);
  }
});

test("Older saves list the player's label as Goat Records in past award results", () => {
  const s = quiet(23);
  s.awardPrograms[1] = {
    year: 1,
    entries: {},
    results: [
      {
        genre: "Pop",
        entries: [
          { id: 1, label: "Side A", owned: true },
          { id: 2, label: "Goldline" },
        ],
      },
    ],
  };
  s.labelRevision = 1;
  G.migrate(s);
  const [own, rival] = s.awardPrograms[1].results[0].entries;
  assert.equal(own.label, "Goat Records");
  assert.equal(rival.label, "Goldline");
});

console.log(`${count} label theme and name tests passed.`);
