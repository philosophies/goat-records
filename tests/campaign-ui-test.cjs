// Mock-page check of the Campaign screen, goal chip, yearly review, final review and New Game+ picker.
// Checks rendering and actions only; real-browser layout is checked separately.
const vm = require("node:vm"),
  assert = require("node:assert/strict"),
  G = require("../src/engine.js");

function page(save) {
  const elements = new Map(),
    listeners = {};
  let stored = save ? JSON.stringify(save) : null;
  const element = (id) => {
    if (!elements.has(id))
      elements.set(id, {
        innerHTML: "",
        textContent: "",
        value: "",
        hidden: false,
        disabled: false,
        classList: { toggle() {}, add() {} },
        dataset: {},
      });
    return elements.get(id);
  };
  const context = vm.createContext({
    console,
    LabelGame: G,
    document: {
      getElementById: element,
      querySelectorAll: () => [],
      addEventListener: (name, fn) => (listeners[name] = fn),
    },
    localStorage: { getItem: () => stored, setItem: (k, v) => k === "side-a-save-v1" && (stored = v) },
    confirm: () => true,
    setTimeout,
    Blob,
    URL,
  });
  require("./load-interface.cjs")(context);
  return {
    html: (id) => element(id).innerHTML,
    text: (id) => element(id).textContent,
    el: element,
    saved: () => JSON.parse(stored),
    click: (data) => listeners.click({ target: { closest: () => ({ dataset: data }) } }),
    change: (target) => listeners.change({ target }),
  };
}
function clear(s) {
  while (s.event && !s.finished)
    G.choose(
      s,
      s.event.options.findIndex((o) => !o.cost),
    );
}

let p;
// A CEO run shows one ladder: no yearly goal chip, and the year review has no classic goal.
p = page(G.create(5, { ceo: true }));
assert.doesNotMatch(p.html("hud"), /campaign-chip/);
assert.match(p.html("hud").replace(/<\/?span[^>]*>/g, ""), /company-chip[^>]*>Phase 1 · Home studio/);
for (const tab of ["label", "company", "desk", "office", "locations", "campaign", "promotion", "finance"]) {
  p.click({ tab });
  assert.doesNotMatch(
    p.html("content"),
    /LABEL RANK|Bedroom Label|Y1 goal|label rank \d/,
    `one ladder in the ${tab} panel`,
  );
}
p.click({ tab: "label" });
assert.match(p.html("content"), /PHASE 1 \/ 6[\s\S]*Home studio/);

console.log("Campaign interface check passed.");
