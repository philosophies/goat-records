// DOM harness for the play report (T87): a Settings button in CEO runs copies a plain-text summary of
// the run and its last year of money; without a clipboard it downloads as a text file.
const vm = require("node:vm"),
  assert = require("node:assert/strict");
const { playReport } = require("../src/ui/report.js");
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
let stored = null,
  copied = null,
  downloaded = null;
const clipboard = { writeText: (t) => ((copied = t), Promise.resolve()) };
const context = vm.createContext({
  console,
  LabelGame: require("../src/engine.js"),
  document: {
    body: { dataset: {}, classList: { toggle() {} } },
    getElementById: element,
    querySelectorAll: () => [],
    addEventListener: (name, fn) => (listeners[name] = fn),
    createElement: () => ({ click() {} }),
  },
  navigator: { clipboard },
  localStorage: { getItem: () => stored, setItem: (_, v) => (stored = v) },
  confirm: () => true,
  setTimeout,
  Blob,
  URL: { createObjectURL: () => "blob:", revokeObjectURL() {} },
});
require("./load-interface.cjs")(context);
const run = (code) => vm.runInContext(code, context);
const click = (data) => listeners.click({ target: { closest: () => ({ dataset: data }) } });

run(`state = G.create(87, { ceo: true }); G.setStarter(state, false); G.setMentor(state, false);
  state.cash = 1e6; G.sign(state, state.candidates[0].id, 3); state.event = null; state.eventQueue = [];
  for (let i = 0; i < 60; i++) { state.event = null; state.eventQueue = []; state.notifications = []; G.advance(state); }
  save(); render();`);

// The report itself: the run at a glance, a year of money and the headlines, all real numbers.
const text = playReport(run("state"));
assert.match(text, /^Goat Records play report/);
assert.match(text, /week \d+ \(year 2\) · phase \d/);
assert.match(text, /\nRoster\n- /);
const rows = text.split("Money, last 52 weeks (newest first)\n")[1].split("\n\n")[0].split("\n");
assert.equal(rows.length, 52, "one line for each of the last 52 weeks");
assert.match(rows[0], /^W\d+: -?\$[\d,]+ \(albums/);
assert.match(text, /\nHeadlines\n- W\d+:/);
assert.doesNotMatch(text, /NaN|undefined|\[object/);
// Each release lists the label's earnings from it (T92: the report once read the wrong field).
{
  const st = JSON.parse(JSON.stringify(run("state")));
  st.albums.push({ id: 999, title: "Ride", released: true, quality: 99, age: 18, total: 18173 });
  assert.match(playReport(st), /\n- Ride: quality 99, 18 weeks out, earned \$18,173/);
}
assert.match(text, /\n- [^:]+: \w+, (rising|star|superstar), fans \d+/);

// Settings offers the report in a CEO run, and the button copies it.
assert.match(run("phoneSettings()"), /data-action="playReport">Copy play report</);
click({ action: "playReport" });
setTimeout(() => {
  assert.equal(copied, playReport(run("state")));
  assert.match(element("message").textContent, /Play report copied/);

  // No clipboard: the report downloads as a text file instead.
  delete context.navigator.clipboard;
  run(`downloadSave = (raw, name) => { globalThis.__download = [raw, name]; };`);
  click({ action: "playReport" });
  downloaded = run("globalThis.__download");
  assert.match(downloaded[1], /^goat-records-report-week-\d+\.txt$/);
  assert.match(downloaded[0], /^Goat Records play report/);

  console.log("Play report: Settings copies a summary of the run, or downloads it without a clipboard.");
}, 0);
