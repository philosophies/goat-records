// DOM harness for T89: notices that need no answer neither stop the clock nor cover the street in a
// CEO run; those that matter still do. Classic runs keep every notice.
const vm = require("node:vm"),
  assert = require("node:assert/strict");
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
  LabelGame: require("../src/engine.js"),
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
const all = () => [...elements.values()].map((x) => x.innerHTML).join("");

run(`state = G.create(89, { ceo: true }); G.setStarter(state, false); G.setMentor(state, false);
  state.event = null; state.eventQueue = []; state.notifications = []; save(); render();`);
run(
  `state.notifications.push({ id: 901, kind: "chart", title: "Top 300 breakthrough", body: "A quiet notice.", week: state.week }); render();`,
);
assert.equal(run("JSON.stringify(clockReasons(state))"), "[]", "a chart notice does not stop the clock");
assert.doesNotMatch(all(), /Top 300 breakthrough<\/h2>/, "and does not cover the street");
run(
  `state.notifications.push({ id: 902, kind: "phase", title: "Phase 2 · Storefront", body: "The label grew.", week: state.week }); render();`,
);
assert.equal(run("JSON.stringify(clockReasons(state))"), '["chart milestone"]', "a phase notice stops it");
assert.match(all(), /COMPANY GROWTH<\/span><h2>Phase 2 · Storefront<\/h2>/);
assert.doesNotMatch(all(), /Continue · 2 milestones/, "only stopping notices are counted");

// Classic runs keep every notice.
run(
  `state = G.create(90, { ceo: false }); state.notifications = [{ id: 1, kind: "chart", title: "Top 300", body: "x", week: 1 }]; render();`,
);
assert.equal(run("JSON.stringify(clockReasons(state))"), '["chart milestone"]');
console.log(
  "Routine interface harness: quiet notices let the clock run; the ones that matter still stop it.",
);
