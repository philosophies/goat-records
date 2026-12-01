// DOM harness for T100 and T101: people, floor icons, the street's places and the sky are vector art in CEO runs.
const vm = require("node:vm"),
  assert = require("node:assert/strict"),
  G = require("../src/engine.js");
const elements = new Map(),
  listeners = {};
const element = (id) => {
  if (!elements.has(id))
    elements.set(id, {
      innerHTML: "",
      textContent: "",
      value: "",
      disabled: false,
      classList: { toggle() {} },
      dataset: {},
    });
  return elements.get(id);
};
let stored = null;
const context = vm.createContext({
  console,
  LabelGame: G,
  document: {
    body: { dataset: {}, classList: { toggle() {} } },
    getElementById: element,
    querySelectorAll: () => [],
    addEventListener: (name, fn) => (listeners[name] = fn),
  },
  localStorage: { getItem: () => stored, setItem: (_, v) => (stored = v) },
  confirm: () => true,
  setTimeout,
  Blob,
  URL,
});
require("./load-interface.cjs")(context);
const run = (code) => vm.runInContext(code, context);

const art = (code) => run(code);
// A person is an SVG with a fixed look: the same person always looks the same.
const a = art(`GoatArt.person({ kind: "artist", id: 7, genre: "Rap", accent: "#e8c86a", size: 30 })`);
assert.match(a, /^<svg class="art person-art" viewBox="0 0 32 52" width="30" height="49"/);
assert.equal(a, art(`GoatArt.person({ kind: "artist", id: 7, genre: "Rap", accent: "#e8c86a", size: 30 })`));
assert.notEqual(
  a,
  art(`GoatArt.person({ kind: "artist", id: 8, genre: "Rap", accent: "#e8c86a", size: 30 })`),
);
assert.match(a, /#e3b23c/, "a rapper wears a gold chain");
assert.match(
  art(`GoatArt.person({ kind: "director", id: "visionary", accent: "#c27ba0" })`),
  /#2b2a33/,
  "directors wear dark suits",
);
assert.match(art(`GoatArt.person({ kind: "artist", id: 1, label: "Nia" })`), /role="img" aria-label="Nia"/);
// Every floor has its own vector icon.
for (const f of G.FACILITIES)
  assert.match(
    art(`GoatArt.floorIcon(G.FACILITIES.find((x) => x.id === ${JSON.stringify(f.id)}), 28)`),
    /class="art floor-icon"/,
    f.id,
  );
for (const t of ["billboard", "newsstand", "trophies", "bus", "street"])
  assert.match(art(`GoatArt.townIcon(${JSON.stringify(t)}, "#d9534f", 40)`), /class="art town-icon"/, t);

// On the street, a CEO label's people, floors and places use the new art.
run(`state = G.create(100, { ceo: true }); G.setStarter(state, false); G.setMentor(state, false); state.cash = 1e6;
  G.sign(state, state.candidates[0].id, 3); G.buildFloor(state, state.company.buildings[0].id, "writers"); save(); render();`);
const street = element("lot").innerHTML,
  town = element("lotTown").innerHTML,
  roster = element("roster").innerHTML;
assert.match(street, /class="street-person[^"]*"[^>]*><svg class="art person-art"/);
assert.match(street, /<span class="floor-art"><svg class="art floor-icon"/);
assert.match(town, /class="art town-icon"/);
assert.match(roster, /class="art person-art"/);
assert.doesNotMatch(street + roster, /class="pixel"/, "no pixel art left on the street or roster");
// The sky (T101): day has a sun, night a moon, stars and lit windows; the same skyline every time.
const day = art(`GoatArt.sky({ time: "day" })`),
  night = art(`GoatArt.sky({ time: "night", lit: 0.4 })`);
assert.match(day, /^<svg class="sky-art"/);
assert.equal(day, art(`GoatArt.sky({ time: "day" })`));
assert.doesNotMatch(day, /moonCut\)"/);
assert.match(night, /mask="url\(#moonCut\)"/);
assert.ok(night.length > day.length, "night has stars and lit windows");
assert.ok(
  art(`GoatArt.sky({ time: "night", lit: 0.8 })`).length >
    art(`GoatArt.sky({ time: "night", lit: 0.1 })`).length,
  "a bigger company lights more windows",
);
// Palms and street lamps take turns between the label's buildings.
run(`state.company.phase = 2; G.buyBuilding(state, "storefront"); render();`);
assert.match(element("lot").innerHTML, /street-prop (lamp|palm)/);
// The look follows the era (T102): every era has a look, its billboard and colours.
const looks = run("G.ERA_LOOKS");
assert.deepEqual(Object.keys(looks), run("G.ERAS.map((e) => e.id)"));
for (const [id, look] of Object.entries(looks)) {
  const sky = run(`GoatArt.sky({ time: "night", look: G.ERA_LOOKS[${JSON.stringify(id)}] })`);
  assert.match(sky, /class="sky-ad"/, id);
  for (const word of look.ad.text.split(" ")) assert.ok(sky.includes(word), `${id}: ${word}`);
  assert.ok(sky.includes(look.night.sky[0]), `${id} paints its own night sky`);
}
run(`state.week = state.company.eras.starts[3] + 1; render();`);
assert.equal(context.document.body.dataset.era, "streaming");
console.log("PASS vector art harness");
