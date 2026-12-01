// Delegation (CEO runs, from phase 3): what the label runs by itself, its limits, and last month's
// delegated steps with undo where possible. Never story, superstar or board decisions.
"use strict";

function delegationPanel() {
  const d = G.delegationSummary?.(state);
  if (!d) return '<div class="empty">No delegation in this run.</div>';
  const X = G.DELEGATION,
    S = d.settings,
    locked = blocked();
  const row = (key, title, body) =>
    `<article class="card delegate ${d.open[key] ? "" : "locked"}"><span class="tag">${d.open[key] ? "OPEN" : `OPENS AT PHASE ${X[key].phase}`}</span><h3>${title}</h3>${d.open[key] ? body : `<p class="muted">${esc(LOCKED_TEXT[key])}</p>`}</article>`;
  const toggle = (key) =>
    `<button data-action="delegateToggle" data-key="${key}" aria-pressed="${S[key].on}" ${disable(locked)}>${S[key].on ? "On" : "Off"}</button>`;
  const number = (key, field, label, step, value = S[key][field]) =>
    `<label class="delegate-field">${label}<input type="number" min="0" step="${step}" data-delegate="${key}" data-field="${field}" value="${value}" ${disable(locked)} /></label>`;
  const wage = G.renewWageLimit(state),
    wageNote =
      S.renew.maxWage === null
        ? `<small class="muted">Follows the phase.</small>`
        : `<button data-action="delegateWageAuto" ${disable(locked)}>Follow the phase (${money(X.renew.maxWageByPhase[state.company.phase - 1])})</button>`;
  const policies = Object.entries(X.autopilot.policies)
    .map(
      ([id, p]) =>
        `<button data-action="delegatePolicy" data-policy="${id}" aria-pressed="${S.autopilot.policy === id}" ${disable(locked)}>${esc(p.name)}<small>${p.actions} step${p.actions === 1 ? "" : "s"} a month · keeps ${p.reserveWeeks} weeks of overhead${p.staff ? "" : " · trains heads only"}</small></button>`,
    )
    .join("");
  const month = d.month.length
    ? `<ul class="delegate-log">${d.month
        .map(
          (x) =>
            `<li><span>W${x.week}: ${esc(x.text[0].toUpperCase() + x.text.slice(1))}</span>${x.undo && !x.undone ? `<button data-action="delegateUndo" data-id="${x.id}" ${disable(locked)}>Undo</button>` : x.undone ? "<small>Undone</small>" : ""}</li>`,
        )
        .join("")}</ul>`
    : '<div class="empty">Nothing delegated in the last four weeks.</div>';
  const R = G.ROUTINE,
    current = G.albumPolicy(state),
    campaign = `<article class="card delegate"><span class="tag">ALWAYS ON</span><h3>Album campaigns</h3><p class="muted">The team answers each released album's check-ins and routine tour weeks for you, and the news says what it chose. Pick how it spends on album campaigns.</p><div class="policy-row">${Object.keys(
      R.albumPolicies,
    )
      .map(
        (id) =>
          `<button data-action="albumPolicy" data-policy="${id}" aria-pressed="${current === id}" ${disable(locked)}>${esc(POLICY_TEXT[id][0])}<small>${esc(POLICY_TEXT[id][1])}</small></button>`,
      )
      .join("")}</div></article>`;
  return `<p class="place-intro">Your team runs the routine work. Delegation takes on more as the company grows, never stories, superstars or the board.</p>${campaign}${row(
    "renew",
    "Contract renewals",
    `<p class="muted">Renew a finished contract for ${X.renew.term} albums when the artist's average album quality and new wage meet your limits.</p><div class="row">${toggle("renew")}${number("renew", "minQuality", "Lowest average quality", 1)}${number("renew", "maxWage", "Highest weekly wage", 50, wage)}${wageNote}</div>`,
  )}${row(
    "tours",
    "Tour booking",
    `<p class="muted">The head of Live books a solo tour when an album qualifies: the biggest one whose upfront cost fits the cap.</p><div class="row">${toggle("tours")}${number("tours", "cap", "Upfront cap", 500)}</div>`,
  )}${row(
    "autopilot",
    "Department autopilot",
    `<p class="muted">Every ${X.autopilot.every} weeks: train heads, add juniors and develop artists, keeping cash in reserve.</p><div class="policy-row">${policies}<button data-action="delegatePolicy" data-policy="" aria-pressed="${S.autopilot.policy === null}" ${disable(locked)}>Off</button></div>`,
  )}${row(
    "coo",
    "Chief operating officer",
    `<p class="muted">Settles company events within a cash limit. Board matters and superstar events always come to you.</p><div class="row">${toggle("coo")}${number("coo", "limit", "Cash limit", 500)}</div>`,
  )}<h4>Last four weeks</h4>${month}`;
}
const POLICY_TEXT = {
  spend: ["Spend", "Pay for every campaign the cash and the board's budget allow"],
  balanced: ["Balanced", "Pay for campaigns while 8 weeks of overhead stay in the bank"],
  thrifty: ["Thrifty", "Always take the free option"],
};
const LOCKED_TEXT = {
  renew: "Renew contracts by rule.",
  tours: "Let the head of Live book tours within a budget.",
  autopilot: "Let departments train, hire and develop on a policy.",
  coo: "Let a chief operating officer settle small company events.",
};

GoatUI.registerPanel({ id: "delegation", label: "Delegation", order: 64, render: delegationPanel });
GoatUI.click.push((b) => {
  const d = b.dataset;
  if (d.action === "delegateToggle")
    act(() => G.setDelegation(state, d.key, { on: !state.company.delegation[d.key].on }));
  else if (d.action === "delegatePolicy")
    act(() => G.setDelegation(state, "autopilot", { policy: d.policy || null }));
  else if (d.action === "albumPolicy") act(() => G.setAlbumPolicy(state, d.policy));
  else if (d.action === "delegateUndo") act(() => G.undoDelegated(state, d.id));
  else if (d.action === "delegateWageAuto") act(() => G.setDelegation(state, "renew", { maxWage: null }));
  else return false;
  return true;
});
GoatUI.change.push((e) => {
  const d = e.target?.dataset;
  if (!d?.delegate) return false;
  act(() => G.setDelegation(state, d.delegate, { [d.field]: Math.max(0, Number(e.target.value) || 0) }));
  return true;
});
