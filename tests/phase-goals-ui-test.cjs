// DOM harness for T98: phase 3 needs six releases, and the side panel's goal line says what the
// next phase still needs, in amounts.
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

const goal = () => element("goal").textContent;
const { PHASES } = require("../src/data/company.js");
assert.equal(PHASES[2].goals.releases, 6);

run(
  `state = G.create(98, { ceo: true }); G.setStarter(state, false); G.setMentor(state, false); save(); render();`,
);
// Phase 1: the indie label needs fame, revenue and three releases.
assert.match(
  goal(),
  /^Year 1 of 20\. Next phase: Indie label \(needs 60 more fame, \$25,000 more revenue over 52 weeks, 3 more releases\)\.$/,
);

// A phase 2 label part of the way to phase 3.
run(`state.company.phase = 2; state.fame = 171;
  for (let i = 0; i < 4; i++) state.albums.push({ id: 900 + i, artist: 0, released: true, quality: i ? 70 : 80, title: "R" + i, total: 0 });
  render();`);
const p = run("G.phaseProgress(state)");
const revenue = p.goals.find((g) => g.key === "revenue");
const short = (n) => "$" + n.toLocaleString("en-US");
assert.equal(
  goal(),
  `Year 1 of 20. Next phase: Regional label (needs 9 more fame, ${short(revenue.need - revenue.have)} more revenue over 52 weeks, 2 more releases).`,
);
// One more release to go reads in the singular; met goals drop out.
run(
  `state.fame = 200; state.albums.push({ id: 950, artist: 0, released: true, quality: 70, title: "R5", total: 0 }); render();`,
);
assert.match(goal(), /needs \$[\d,]+ more revenue over 52 weeks, 1 more release\)\.$/);
console.log("PASS phase goals harness");
