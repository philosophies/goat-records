// DOM harness for T92: the top bar shows the week's revenue and the weekly overhead beside the cash,
// with the revenue's parts on hover; headlines write money with thousands separators.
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
const stats = () => element("stats").innerHTML;

// Before the first settlement: no revenue yet.
run(
  `state = G.create(92, { ceo: true }); G.setStarter(state, false); G.setMentor(state, false); save(); render();`,
);
assert.match(
  stats(),
  /<div class="stat " title="No week settled yet\."><small>Revenue\/week<\/small><b>\$0<\/b>/,
);
assert.match(stats(), /<small>Overhead\/week<\/small><b>\$[\d,]+<\/b>/);
assert.doesNotMatch(element("trend").textContent, /Overhead/, "the overhead moved next to the cash");
// Cash, revenue and overhead come first, side by side.
assert.deepEqual([...stats().matchAll(/<small>([^<]+)<\/small>/g)].map((m) => m[1]).slice(0, 3), [
  "Cash",
  "Revenue/week",
  "Overhead/week",
]);

// A settled week with album sales and a tour: the total, the parts and the cash change.
run(`state.financeHistory.push({ week: 9, albumIncome: 1200, tourIncome: 30000, hqIncome: 0, otherIncome: 700,
  companyRevenue: { beats: 500 }, cashChange: 25500 }); render();`);
const w = run("G.weekRevenue(state)");
assert.equal(w.total, 31900);
assert.equal(w.company, 500);
assert.equal(w.other, 200);
assert.match(
  stats(),
  /<div class="stat good" title="Week 9: albums \$1,200 · tours \$30,000 · company income \$500 · other \$200\. After overhead and spending the cash changed by \$25,500\."><small>Revenue\/week<\/small><b>\$31,900<\/b>/,
);
// A week that earns less than the overhead shows as a loss.
run(
  `state.financeHistory.push({ week: 10, albumIncome: 0, tourIncome: 0, hqIncome: 0, otherIncome: 0, cashChange: -800 }); render();`,
);
assert.match(
  stats(),
  /<div class="stat bad" title="Week 10: no income\.[^"]*"><small>Revenue\/week<\/small><b>\$0<\/b>/,
);

// Headlines write money with separators.
run(`state.tours.push({ id: 5, title: "Ride", status: "active", net: 193914, artists: [], artist: 0, byWeek: true });
  G.cancelTour(state, 5);`);
assert.match(run("state.news.find((n) => n.includes('Ride tour'))"), /Tour net \$193,914\./);
console.log(
  "Weekly revenue harness passed: revenue and overhead beside the cash, parts on hover, money with separators.",
);
