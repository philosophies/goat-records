// Classic mode is the 1.1 game, frozen in classic/ (T88). Its files must stay exactly as released,
// its own suites must pass, and its simulation must match the classic fingerprint.
const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path"),
  crypto = require("node:crypto"),
  { spawnSync } = require("node:child_process");
const root = path.join(__dirname, "..", "classic");

// The files as released in v1.1.0 (line endings normalised, so Windows checkouts match).
const walk = (dir) =>
  fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
const files = walk(root)
  .map((f) => path.relative(path.dirname(root), f).split(path.sep).join("/"))
  .sort();
const digest = crypto.createHash("sha256");
for (const f of files) {
  digest.update(f + "\n");
  digest.update(fs.readFileSync(path.join(path.dirname(root), f), "utf8").replace(/\r\n/g, "\n"));
}
assert.equal(files.length, 59, "classic/ holds the 1.1 game, its suites and nothing else");
assert.equal(
  digest.digest("hex"),
  "36020da14bd66bc747b1439b588e91e04b09a90714c906bc8e340dea70c3bdde",
  "classic/ is unchanged from v1.1.0",
);

// The same label played the same way gives the same results as 1.1.
const G = require("../classic/src/engine.js");
function fingerprint(seed) {
  const s = G.migrate(G.create(seed, { ceo: false }));
  s.cash = 500000;
  for (const r of ["Producer", "A&R", "Marketing", "Public Relations", "VP", "Artist Development"])
    G.hire(s, r);
  G.sign(s, s.candidates[0].id);
  const prospects = G.prospect ? JSON.stringify(s.candidates.map((c) => [c.fee, c.wage])) : "";
  G.record(s, { artistId: s.artists[0].id, boothId: 0, genre: "Pop", audience: "Adult" });
  const p = s.albums[0],
    previews = [];
  for (let guard = 0; guard < 120 && !p.released; guard++) {
    while (s.event) G.choose(s, 2);
    const d = p.production;
    if (p.launchReview) p.launchReview = false;
    else if (d.releaseReady) {
      G.releaseAlbum(s, p.id, p.title);
      p.launchReview = false;
    } else if (!d.cooldown) {
      if (!d.review) {
        previews.push(G.stagePreview(s, p, guard % 3).parts.map((x) => x.value));
        G.decideStage(s, p.id, guard % 3);
      }
      G.continueProduction(s, p.id);
    }
    if (!p.released) G.advance(s);
  }
  for (let i = 0; i < 20; i++) {
    while (s.event) G.choose(s, s.event.options.length - 1);
    G.advance(s);
  }
  return JSON.stringify({
    results: p.production.results,
    quality: p.quality,
    previews,
    upkeep: G.upkeep(s),
    cash: s.cash,
    prospects,
    fin: s.financeHistory.slice(-5),
    sales: p.sales ?? p.units,
  });
}
assert.equal(
  crypto.createHash("sha256").update([3, 41, 77].map(fingerprint).join("|")).digest("hex"),
  "a884c22dae35133bd0b4e7e671bdbf56cee156546354c6e49cc66c0423182364",
);

// The 1.1 suites, run against the frozen build.
const run = spawnSync(process.execPath, ["run-checks.cjs"], { cwd: root, encoding: "utf8" });
assert.equal(run.status, 0, (run.stdout || "").slice(-2000) + (run.stderr || ""));
assert.match(run.stdout, /All simulation and interface suites passed\./);
console.log("Classic build: unchanged from 1.1, same fingerprint, and its own suites pass.");
