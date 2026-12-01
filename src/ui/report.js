// Play report (T87): one button in the phone's Settings copies a plain-text summary of the run, the
// last year of money week by week and the latest headlines, ready to paste into a message. If the
// clipboard is not available the report downloads as a text file instead.
"use strict";

const reportMoney = (n) => (n < 0 ? "-$" : "$") + Math.round(Math.abs(n || 0)).toLocaleString("en-US");

/** Builds the report text for a CEO run. */
function playReport(s, version = "") {
  const c = s.company || {},
    year = Math.floor((s.week - 1) / 52) + 1,
    lines = [];
  const name = s.labelName || "Goat Records";
  lines.push(`Goat Records play report${version ? ` (${version})` : ""}`);
  lines.push(`${name} · week ${s.week} (year ${year}) · phase ${c.phase ?? "-"}`);
  lines.push(
    `Cash ${reportMoney(s.cash)} · reputation ${Math.round(s.reputation)} · fame ${Math.round(s.fame)}` +
      (c.board ? ` · board confidence ${Math.round(c.board.confidence ?? 0)}` : ""),
  );
  lines.push("", "Roster");
  for (const a of s.artists || [])
    lines.push(
      `- ${a.name}: ${a.genre}, ${a.tier || "rising"}, fans ${Math.round(a.fans)}, morale ${Math.round(a.morale ?? 0)}, energy ${Math.round(a.energy ?? 0)}`,
    );
  const making = (s.albums || []).filter((p) => !p.released),
    out = (s.albums || []).filter((p) => p.released).slice(-6);
  if (making.length) {
    lines.push("", "In the studio");
    for (const p of making)
      lines.push(
        `- ${p.title}: stage ${(p.production?.stage ?? 0) + 1}, waits ${p.production?.cooldown ?? 0} weeks${p.production?.review ? ", review open" : ""}${p.production?.releaseReady ? ", ready to release" : ""}`,
      );
  }
  if (out.length) {
    lines.push("", "Latest releases");
    for (const p of out)
      lines.push(
        `- ${p.title}: quality ${Math.round(p.quality ?? 0)}, ${p.age ?? 0} weeks out, earned ${reportMoney(p.revenue)}`,
      );
  }
  const tours = (s.tours || []).filter((t) => t.status === "active");
  if (tours.length) {
    lines.push("", "On the road");
    for (const t of tours)
      lines.push(
        `- ${t.name || "Tour"}: week ${t.weeksPlayed ?? 0} of ${t.plannedWeeks ?? "?"}, net ${reportMoney(t.net)}`,
      );
  }
  lines.push("", "Money, last 52 weeks (newest first)");
  for (const r of (s.financeHistory || []).slice(-52).reverse())
    lines.push(
      `W${r.week}: ${reportMoney(r.cashChange)} (albums ${reportMoney(r.albumIncome)}, tours ${reportMoney(r.tourIncome)}, other ${reportMoney((r.otherIncome || 0) + (r.hqIncome || 0))}) → ${reportMoney(r.closingCash)}`,
    );
  lines.push("", "Headlines");
  for (const n of (s.news || []).slice(0, 30)) lines.push(`- ${n}`);
  return lines.join("\n");
}

if (typeof GoatUI !== "undefined")
  GoatUI.click.push((b) => {
    if (b.dataset.action !== "playReport") return false;
    const text = playReport(state);
    const done = (msg) => {
      const m = document.getElementById("message");
      if (m) m.textContent = msg;
    };
    const fallback = () => {
      downloadSave(text, `goat-records-report-week-${state.week}.txt`);
      done("Play report downloaded.");
    };
    if (globalThis.navigator?.clipboard?.writeText)
      navigator.clipboard
        .writeText(text)
        .then(() => done("Play report copied. Paste it into a message."), fallback);
    else fallback();
    return true;
  });

if (typeof module !== "undefined" && module.exports) module.exports = { playReport };
