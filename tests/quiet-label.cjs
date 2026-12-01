// A CEO label with the extras switched off, for suites that check the core rules every run shares
// (albums, charts, contracts, inspiration, saves): no starter checklist or mentor, no stories, no
// company events or rival cards, and the cash a classic label started with.
const G = require("../src/engine.js");
module.exports = function quietLabel(seed, { cash = 42000, phase } = {}) {
  const s = G.create(seed, { ceo: true });
  G.setStarter(s, false);
  G.setMentor(s, false);
  s.cash = cash;
  s.company.stories = { arcs: [], log: {}, lastWeek: 1e9 };
  s.company.rivalCardWeek = 1e9;
  s.company.nextEventWeek = 1e9;
  if (phase) s.company.phase = phase;
  return s;
};
