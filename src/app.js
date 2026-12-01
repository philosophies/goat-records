"use strict";
const G = LabelGame,
  $ = (id) => document.getElementById(id),
  money = (n) => (n < 0 ? "−$" : "$") + Math.abs(Math.round(n)).toLocaleString(),
  esc = (s) =>
    String(s).replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
    );
let state,
  tab = "desk",
  panelOpen = false,
  modalHidden = false,
  modalKey = "",
  modalProject = null,
  audioContext,
  sound = false,
  saveOK = true,
  startupSave,
  pendingSave,
  classicStartup = null,
  classicOpened = false;
try {
  startupSave = localStorage.getItem("side-a-save-v1");
  state = JSON.parse(startupSave);
  if (state && !state.tourCadence && !localStorage.getItem("side-a-save-pre-v08"))
    localStorage.setItem("side-a-save-pre-v08", JSON.stringify(state));
  if (state && !state.tourTimingRevision && !localStorage.getItem("side-a-save-pre-v07"))
    localStorage.setItem("side-a-save-pre-v07", JSON.stringify(state));
  if (state && !state.industryRevision && !localStorage.getItem("side-a-save-pre-v05"))
    localStorage.setItem("side-a-save-pre-v05", JSON.stringify(state));
  if (state && !state.roadRevision && !localStorage.getItem("side-a-save-pre-v04"))
    localStorage.setItem("side-a-save-pre-v04", JSON.stringify(state));
  if (!state || state.version !== 1) state = G.create();
} catch {
  state = G.create();
  saveOK = false;
}
function save() {
  // A classic save in storage stays untouched until the player chooses what to do with it.
  if (classicStartup || classicOpened) return;
  try {
    localStorage.setItem("side-a-save-v1", JSON.stringify(state));
    saveOK = true;
  } catch {
    saveOK = false;
  }
  $("saveStatus").textContent = saveOK
    ? "Progress saved in this browser. Export a backup before moving files or devices."
    : "Browser storage unavailable. Export your save before closing.";
}
function tone() {
  if (!sound) return;
  try {
    audioContext ??= new (window.AudioContext || window.webkitAudioContext)();
    audioContext.resume();
    let o = audioContext.createOscillator(),
      g = audioContext.createGain();
    o.connect(g);
    g.connect(audioContext.destination);
    o.frequency.value = 330;
    g.gain.setValueAtTime(0.035, audioContext.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + 0.12);
    o.start();
    o.stop(audioContext.currentTime + 0.12);
  } catch {}
}
function act(fn) {
  try {
    fn();
    $("message").textContent = "";
    tone();
    save();
    render();
  } catch (e) {
    $("message").textContent = e.message;
  }
}
const painted = {};
/** Sets an element's HTML only when it changed, so clicks, hover and focus survive clock ticks. */
function paintHTML(id, html) {
  if (painted[id] === html) return;
  painted[id] = html;
  $(id).innerHTML = html;
}
const disable = (condition) => (condition ? "disabled" : "");
/** The goal line in a CEO run: the year of the run and what the next phase still needs. */
function ceoGoalLine(s) {
  const year = `Year ${G.operatingYear(s.week)} of ${s.campaign?.years || 20}.`,
    p = G.phaseProgress(s);
  if (!p) return `${year} Top phase reached.`;
  const left = p.goals.filter((g) => !g.met).map((g) => g.name.toLowerCase());
  return `${year} Next phase: ${p.next.name} (${left.length ? "needs " + left.join("; ") : "all goals met"}).`;
}
/** Career XP toward the next level, or why there is no next level. */
const xpText = (L) => `${L.xp}${L.next !== null ? " / " + L.next : L.capped ? " · TIER CAP" : " · MAX"}`;
const blocked = () => state.finished || !!state.event;
const clampRating = (n) => Math.max(0, Math.min(100, n));
function calculation(r) {
  return `<article class="calculation"><h3>${esc(r.area || r.name)}</h3>${r.choice ? `<p>${esc(r.choice)} · Trend when chosen: ${esc(r.trend)}</p>` : ""}<div class="formula">${r.parts.map((c, i) => `<div class="component" style="--delay:${i * 130}ms"><span>${esc(c.name)}</span><b>${c.value >= 0 ? "+" : ""}${c.value}</b></div>`).join("")}</div><div class="rating-total"><span>RATING <small>(clamped to 0–100)</small></span><strong>${r.score}</strong><span>/100</span></div><div class="rating-track"><span style="--rating:${r.score}%;--delay:${r.parts.length * 130}ms"></span></div></article>`;
}
/** True while an album waits out studio weeks with no decision for the player. */
function inStudioWaiting(p) {
  const d = p.production;
  return !!d && !p.released && !d.review && !d.releaseReady && d.cooldown > 0;
}
/** Album panels: decisions and results (shown over the lot), or albums still in the studio. */
function productionPanels(waiting = false) {
  // Once the run is over, unfinished albums no longer take decisions.
  if (state.finished) return "";
  const projects = state.albums.filter(
    (p) => (!p.released || p.launchReview) && inStudioWaiting(p) === waiting,
  );
  const visible = waiting
    ? projects
    : [projects.find((p) => p.id === modalProject) || projects[0]].filter(Boolean);
  return visible
    .map((p) => {
      const d = p.production;
      if (!d) return "";
      const a = state.artists.find((a) => a.id === p.artist),
        locked = blocked();
      let body = "";
      if (p.released) {
        body = `<span class="tag">RELEASE-DAY RESULTS</span><h2>${esc(p.title)}</h2><p>Your five stage ratings averaged <strong>${p.quality}/100</strong>${p.hit ? " · HIT RECORD" : ""}. Release-day reception sets a <strong>×${p.launchMultiplier.toFixed(2)}</strong> sales multiplier. Catalog revenue starts when you advance the week. The artist’s inspiration has reset to 0; allow recovery before the next album.</p><details class="decision-details"><summary>Reception breakdown</summary><div class="grid">${p.launchRatings.map((r) => calculation(r)).join("")}</div></details><button data-action="ackLaunch" data-id="${p.id}" class="primary" ${disable(locked)}>Continue to the label →</button>`;
      } else if (d.review && calculating(p.id)) {
        body = calculatingCard(
          p,
          d.results[d.lastResult],
          d.reshuffleReview ? "RESHUFFLE" : "STAGE " + d.stage + " OF 5",
        );
      } else if (d.review) {
        const r = d.results[d.lastResult];
        body = `<span class="tag">${d.reshuffleReview ? "RESHUFFLE RESULT" : "STAGE " + d.stage + " OF 5 · RESULT"}</span><h2>${esc(p.title)} / ${esc(r.name)}</h2>${d.reshuffleReview ? `<p>${esc(r.area)}: ${d.lastChange.before} → ${d.lastChange.after}. ${d.rerollLimit - d.rerollsUsed} reshuffles left.</p>` : ""}<p class="decision-score"><strong>${r.score}/100</strong></p><details class="decision-details"><summary>How this was scored</summary>${calculation(r)}</details><button class="primary" data-action="${d.reshuffleReview ? "ackShuffle" : "continue"}" data-id="${p.id}" ${disable(locked)}>${d.reshuffleReview ? "Return to release review" : "Accept result & schedule next step"} →</button>`;
      } else if (d.releaseReady) {
        body = `<span class="tag">FINAL ALBUM REVIEW · LEVEL ${d.artistLevel} ARTIST</span><h2>Ready for the world?</h2><div class="area-ratings">${d.results.map((r) => `<div><small>${esc(r.area)}</small><b>${r.score}</b></div>`).join("")}<div class="overall"><small>ALBUM QUALITY</small><b>${G.albumQuality(p)}</b></div></div>${typeof GoatParty !== "undefined" ? GoatParty.block(p) : ""}<label class="release-name">Final album title<input id="release-title-${p.id}" maxlength="45" value="${esc(p.title)}"></label><details class="decision-details"><summary>Reshuffle a stage · ${d.rerollLimit - d.rerollsUsed} left</summary><div class="reshuffle-controls"><label>Area to reshuffle<select id="reshuffle-${p.id}">${d.results.map((r, i) => `<option value="${i}">${esc(r.area)} · ${r.score}/100</option>`).join("")}</select></label><button data-action="reshuffle" data-id="${p.id}" ${disable(locked || d.rerollsUsed >= d.rerollLimit)}>Reshuffle area · ${d.rerollLimit - d.rerollsUsed}/${d.rerollLimit} left</button></div></details><label class="release-name">Release-day strategy<select id="release-plan-${p.id}">${G.RELEASE_PLANS.map((r) => `<option value="${r.id}" ${r.id === (p.releaseStrategy || "fans") ? "selected" : ""}>${r.name} · ${r.role}${state.staff.includes(r.role) ? " HIRED" : ""}</option>`).join("")}</select></label><details class="decision-details"><summary>Release strategy effects</summary><p>Press helps Critics, fan parties help Fan response, and wide distribution helps Market impact. The target gets +6 plus a hired specialist’s bonus. The other two ratings lose 3 each.</p></details><button class="primary" data-action="release" data-id="${p.id}" ${disable(locked)}>Confirm title & release album →</button>`;
      } else if (d.cooldown > 0) {
        body = `<span class="tag">IN THE STUDIO · ${d.stage}/5 DECISIONS COMPLETE</span><h2>${esc(p.title)}</h2><p>${d.cooldown} week(s) until ${d.stage === 5 ? "final release review" : G.STAGES[d.stage].name}. Advance time when the rest of the label is ready.</p>`;
      } else {
        const stage = G.STAGES[d.stage];
        const previews = stage.options.map((option, i) => ({ option, ...G.stagePreview(state, p, i) }));
        const options = previews
          .map(({ option, parts }, i) => {
            const base = parts.reduce((total, row) => total + row.value, 0);
            return `<button data-action="stage" data-id="${p.id}" data-option="${i}" ${disable(locked)}><strong>${esc(option.name)}</strong><small>${esc(option.text)}</small><span class="stage-estimate">${clampRating(base - 8)}–${clampRating(base + 8)} / 100</span></button>`;
          })
          .join("");
        const details = previews
          .map(
            ({ option, parts }) =>
              `<div><b>${esc(option.name)}</b><div class="preview-parts">${parts.map((row) => `<span>${esc(row.name)} <b>${row.value >= 0 ? "+" : ""}${row.value}</b></span>`).join("")}</div></div>`,
          )
          .join("");
        body = `<span class="tag">STAGE ${d.stage + 1} OF 5 · ${esc(stage.area)}</span><h2>${esc(p.title)} / ${esc(stage.name)}</h2><p>${esc(stage.question)}</p><div class="options stage-options">${options}</div><details class="decision-details"><summary>Rating breakdown</summary>${details}<p>${esc(a.name)} · ${esc(p.genre)} / ${esc(p.audience)} · Trend: ${esc(state.trend)}</p></details>`;
      }
      body = GoatUI.html("productionNotes", p) + body;
      const promotion = !p.released && GoatUI.html("productionPanel", p);
      if (promotion)
        body += `<details class="decision-details"><summary>Singles and promotion</summary>${promotion}</details>`;
      return `<div id="project-${p.id}" class="production-panel"><div class="stage-steps" aria-label="Production progress">${G.STAGES.map((t, i) => `<span class="${i < d.stage ? "done" : i === d.stage ? "current" : ""}">${i < d.stage ? "✓" : i + 1} ${t.name}</span>`).join("")}</div>${body}</div>`;
    })
    .join("");
}
function validProductionSave(s) {
  return (
    s.artists.every((a) => Number.isInteger(a.xp) && a.xp >= 0) &&
    s.albums.every((p) => {
      if (p.released && !p.production) return true;
      const d = p.production;
      return (
        d &&
        Number.isInteger(d.stage) &&
        d.stage >= 0 &&
        d.stage <= 5 &&
        Number.isInteger(d.cooldown) &&
        d.cooldown >= 0 &&
        d.cooldown <= 5 &&
        typeof d.review === "boolean" &&
        typeof d.releaseReady === "boolean" &&
        Number.isInteger(d.artistLevel) &&
        d.artistLevel >= 1 &&
        // CEO runs: careers go to level 30 (T49); classic careers stop at 10.
        d.artistLevel <= (s.company ? G.LEVELS.cap.superstar : 10) &&
        Number.isInteger(d.rerollLimit) &&
        d.rerollLimit === Math.min(3, d.artistLevel) &&
        Number.isInteger(d.rerollsUsed) &&
        d.rerollsUsed >= 0 &&
        d.rerollsUsed <= d.rerollLimit &&
        Array.isArray(d.results) &&
        d.results.length === d.stage &&
        (!d.review || (Number.isInteger(d.lastResult) && !!d.results[d.lastResult])) &&
        (!d.releaseReady || d.stage === 5) &&
        d.results.every(
          (r, i) =>
            r &&
            r.area === G.STAGES[i].area &&
            typeof r.choice === "string" &&
            typeof r.trend === "string" &&
            Number.isFinite(r.score) &&
            r.score >= 0 &&
            r.score <= 100 &&
            Array.isArray(r.parts) &&
            // Five base rows, then optional rows added by systems (inspiration, themes, headquarters,
            // location, heat), then variation.
            r.parts.length >= 6 &&
            r.parts.length <= 24 &&
            r.parts.every((c) => typeof c.name === "string" && Number.isFinite(c.value)),
        ) &&
        (!p.launchReview ||
          (p.released &&
            Array.isArray(p.launchRatings) &&
            p.launchRatings.length === 3 &&
            Number.isFinite(p.launchMultiplier) &&
            p.launchRatings.every(
              (r) =>
                typeof r.name === "string" &&
                Number.isFinite(r.score) &&
                Array.isArray(r.parts) &&
                r.parts.every((c) => typeof c.name === "string" && Number.isFinite(c.value)),
            )))
      );
    })
  );
}
/** One recording room: its equipment, upkeep and either its record or a build button. */
function roomCard(id) {
  const b = G.BOOTHS[id];
  {
    const owned = state.booths.find((x) => x.id === id),
      p = state.albums.find((x) => !x.released && x.booth === id);
    return `<article class="card"><span class="tag">${esc(b.theme)}</span><h3>${b.name}</h3><div class="metrics"><span>Equipment <b>${b.equipment}</b></span><span>Production team <b>${b.team}</b></span></div><p>${money(b.upkeep)}/week upkeep · requires label tier ${b.labelTier}</p>${owned ? `<p>${owned.hits} hits · ${owned.prestige} prestige<br>${p ? "Recording: " + esc(p.title) : "Room available"}</p>${p ? `<div class="progress"><span style="width:${Math.max(0, Math.min(100, ((p.duration - p.remaining) / p.duration) * 100))}%"></span></div><small>${p.production.stage}/5 decisions · ${p.production.cooldown ? p.production.cooldown + " week(s) to next step" : "Decision ready"}</small>` : ""}` : `<button data-action="build" data-id="${id}" ${disable(blocked() || state.cash < b.cost || G.tier(state) < b.labelTier)}>Build · ${money(b.cost)}</button>`}</article>`;
  }
}
/**
 * The album form. Options narrow it to one artist ({ artistId }) or one room ({ boothId });
 * a location sheet preselects its location through the location field.
 */
function albumFormCard({ artistId, boothId } = {}) {
  const free = state.artists.filter(
      (a) =>
        !G.busy(state, a.id) && a.contract.remaining > 0 && (artistId === undefined || a.id === artistId),
    ),
    booths = state.booths.filter(
      (b) =>
        !state.albums.some((p) => !p.released && p.booth === b.id) &&
        (boothId === undefined || b.id === boothId),
    );
  if (!free.length)
    return `<div class="empty">${state.artists.length ? "No artist is free to record. Finish recording or touring, or renew a completed contract." : '<button data-tab="desk">Sign your first artist at the front desk</button>'}</div>`;
  const studio = state.company && G.studioCapacity(state);
  if (studio?.full)
    return `<div class="empty studio-full">The studio is full: ${studio.used} of ${studio.max} albums in production at phase ${state.company.phase}. Artists waiting for it can tour. <button data-tab="bus">Tour bus</button></div>`;
  return `<div class="card">${studio ? `<p class="muted studio-line">Studio: ${studio.used} of ${studio.max} albums in production.</p>` : ""}<form id="albumForm" class="form"><label>Artist<select id="artist">${free.map((a) => `<option value="${a.id}">${esc(a.name)} · ${a.genre} · inspiration ${Math.round(G.inspirationInfo(a).value)}/100</option>`).join("")}</select></label><label>Recording room<select id="booth">${booths.map((b) => `<option value="${b.id}">${G.BOOTHS[b.id].name} · rank ${b.id + 1}</option>`).join("")}</select></label>${state.company ? `<p class="muted album-genre form-full" id="album-genre">Genre: ${esc(free[0]?.genre || "")}, the artist's own.</p>` : `<label>Genre<select id="genre">${G.GENRES.map((g) => `<option ${free[0]?.genre === g ? "selected" : ""}>${g}</option>`).join("")}</select></label>`}${GoatUI.albumForm.map((x) => x.fields?.() || "").join("")}<label>Target audience<select id="audience">${["Youth", "Teen", "Adult"].map((g) => `<option ${free[0]?.audience === g ? "selected" : ""}>${g}</option>`).join("")}</select></label><label>Base production budget<select id="budget"><option value="4000">Lean · $4,000</option><option value="8000">Standard · $8,000${state.company ? " · stars and superstars" : ""}</option><option value="12000">Premium · $12,000${state.company ? " · superstars" : ""}</option></select></label><label>Album title<input id="title" maxlength="45" placeholder="Name your next record"></label><details class="form-full decision-details"><summary>Production add-ons · +1 week each</summary><fieldset class="album-addons" aria-label="Production add-ons">${G.ALBUM_ADDONS.map((o) => `<label><input type="checkbox" name="albumAddon" value="${o.id}"><span><b>${o.name} · ${money(o.cost)}</b><small>${o.description}</small></span></label>`).join("")}</fieldset></details><div id="albumQuote" class="plan-quote form-full" aria-live="polite">Choose your album package.</div><button id="beginAlbum" class="primary" ${disable(blocked() || !free.length || !booths.length || state.cash < (state.company && G.starterFree(state).album ? 0 : 4000) || !G.inspirationInfo(free[0] || {}).canRecord)}>Begin recording →</button></form></div>`;
}
/** The album plan as entered in the album form, including fields added by feature scripts. */
function readAlbumPlan() {
  return Object.assign(
    {
      artistId: $("artist").value,
      boothId: $("booth").value,
      // A CEO album is in its artist's genre.
      genre: state.company
        ? state.artists.find((a) => a.id === Number($("artist").value))?.genre
        : $("genre").value,
      audience: $("audience").value,
      budget: $("budget").value,
      title: $("title").value,
      addOns: selectedAddons(),
    },
    ...GoatUI.albumForm.map((x) => x.read?.() || {}),
  );
}
function selectedAddons() {
  return [...document.querySelectorAll('input[name="albumAddon"]:checked')].map((e) => e.value);
}
function updateAlbumQuote() {
  if (!panelOpen || !sheetForms.album) return;
  const a = state.artists.find((a) => a.id === Number($("artist").value));
  if (!a) {
    $("albumQuote").textContent =
      "No idle contracted artist. Finish recording or touring, sign talent, or renew an expired deal.";
    return;
  }
  const inspiration = G.inspirationInfo(a);
  if (state.company && $("album-genre"))
    $("album-genre").textContent = `Genre: ${a.genre}, the artist's own.`;
  const selected = selectedAddons(),
    plan = readAlbumPlan(),
    base = Number($("budget").value) || 4000,
    total =
      base +
      selected.reduce((n, id) => n + G.ALBUM_ADDONS.find((o) => o.id === id).cost, 0) +
      G.planCost(state, plan),
    e = G.albumExpectation(state, a, total);
  $("albumQuote").innerHTML =
    `<b>${money(total)} upfront · ${(a.age === "Youth" ? 6 : 5) + selected.length} production weeks</b>${GoatUI.albumForm.map((x) => x.quote?.(plan) || "").join("")}<p>Expected label album revenue: <strong>${money(e.target)}</strong>. Artist value ${money(e.artistValue)}${e.previousTitle ? "; previous release " + esc(e.previousTitle) + " has earned " + money(e.previousRevenue) : "; no previous release"}. Target locks when recording starts. Tour revenue is assessed separately.</p>`;
  $("albumQuote").innerHTML +=
    inspirationMeter(a) +
    `<p class="muted">Locks at recording start: ${inspiration.bonus >= 0 ? "+" : ""}${inspiration.bonus} to every stage. Decent 60+, great 80+, classic 90+ final quality; inspiration improves the odds, while craft, team, choices and variation still determine the result.</p>`;
  $("beginAlbum").disabled = !inspiration.canRecord || blocked() || state.cash < total || !$("booth").value;
}
function expectationCard(p) {
  const e = p.expectation;
  if (!e || e.legacy) return '<p class="muted">Legacy release · no retroactive performance assessment.</p>';
  return `<div class="expectation ${e.status === "underperformed" ? "missed" : ""}"><b>${e.status === "met" ? "EXPECTATIONS MET" : e.status === "underperformed" ? "UNDERPERFORMED" : "ALBUM EXPECTATION"}</b><p>${money(p.total)} / ${money(e.target)} label revenue<br>Value at booking ${money(e.artistValue)}${e.previousTitle ? "<br>Prior album revenue " + money(e.previousRevenue) : ""}</p><div class="progress"><span style="width:${Math.min(100, (p.total / e.target) * 100)}%"></span></div><small>${e.status === "pending" ? "Assessed after all earning weeks, including extensions." : e.status === "met" ? "Artist morale +8; artist and label reputation +2." : `Morale −${e.penalties.morale}, artist & label reputation −${e.penalties.reputation}, fame −${e.penalties.fame}.`}</small></div>`;
}
/** A length of time in weeks, with any odd days: "4 weeks", "4 weeks 3 days", "5 days". */
function weeksText(days) {
  const w = Math.floor(days / 7),
    d = days % 7,
    weeks = w ? `${w} week${w === 1 ? "" : "s"}` : "",
    rest = d ? `${d} day${d === 1 ? "" : "s"}` : "";
  return [weeks, rest].filter(Boolean).join(" ") || "0 days";
}
/** A tour's day on the label's calendar, as the top bar gives it: "week 14, day 3". */
function tourPoint(t, day) {
  const at = t.startWeek * 7 + (t.startDay || 0) + day - 1;
  return `week ${Math.floor(at / 7)}, day ${(at % 7) + 1}`;
}
/** The options on a decision card. CEO runs hide what an option will do until it is chosen. */
function eventOptions(s) {
  const e = s.event,
    risks = s.company ? G.optionRisks(s, e) : [],
    hidden = !outcomesShown();
  return e.options
    .map((o, i) => {
      const risk = risks[i],
        notes = `${o.extension && s.albums.find((p) => p.id === e.album)?.salesWeeks >= 18 ? " Extension cap reached." : ""}${s.staff.includes("Public Relations") && o.trust < 0 && !(risk && hidden) ? " PR staff reduces the immediate trust loss." : ""}`;
      const text =
        risk && hidden
          ? `${o.cost ? `Costs ${money(o.cost)}. ` : ""}What it does shows once you choose.`
          : `${o.hint}${risk ? " " + oddsText(risk) : ""}`;
      return `<button data-action="choose" data-id="${i}" ${disable(!G.eventOptionAvailable(s, o))}>${esc(o.label)}${risk ? `<span class="risk risk-${risk}">${G.FORTUNE.riskNames[risk]}</span>` : ""}<small>${esc(text)}${notes}</small></button>`;
    })
    .join("");
}
function tourReviewText(t) {
  if (t.awaitingDayEvent) return "Current decision pending · your selection sets the next review.";
  const remaining = Math.max(0, 3 - G.tourInteractionBudget(state).count),
    target = Math.max(t.day + 1, t.nextInteractionDay ?? t.day + 1),
    earliest = remaining ? target : Math.max(target, t.day + 8 - state.tourDayInWeek);
  if (earliest > t.plannedDays)
    return `The tour ends in ${tourPoint(t, t.plannedDays)}; no more reviews before it closes.`;
  return `Next review: ${tourPoint(t, earliest)}${t.reviewAfterShow ? " / after show #" + t.reviewAfterShow : ""}${remaining ? "" : " (next label week)"}. ${remaining} more tour decision(s) available this week across all tours.`;
}
function tourCards(status, artistId) {
  return [...state.tours]
    .reverse()
    .filter((t) => (status === "active" ? t.status === "active" : t.status !== "active"))
    .filter((t) => artistId === undefined || t.artists.includes(artistId))
    .map((t) => {
      const scale = G.TOUR_SCALES.find((r) => r.id === t.scale),
        mode = G.TOUR_MODES.find((m) => m.id === t.mode),
        last = t.history.filter((h) => !h.event && !h.rest).at(-1),
        prior = t.history.at(-2)?.net ?? -t.upfront,
        recovered = t.costs ? Math.min(100, (t.revenue / t.costs) * 100) : 0;
      if (t.byWeek) return weekTourCard(t, scale, mode, prior, recovered);
      const projection = G.tourRemainingForecast(t);
      const card = `<article id="tour-${t.id}" class="card tour-card"><div class="sectionhead"><div><span class="tag">${t.status.toUpperCase()} · ${scale.name} · ${mode.name}</span><h3>${esc(t.artistName)} / ${esc(t.title)}</h3><p>${t.partnerName ? "With " + esc(t.partnerName) : t.rival ? "With rival " + esc(t.rival.name) : "Solo headliner"} · ${weeksText(t.day)} of ${weeksText(t.plannedDays)} played · quality ${Math.round(t.quality)}/100${t.restDays ? " · " + t.restDays + " recovery days scheduled" : ""}</p></div><div class="tour-net ${t.net >= 0 ? "positive" : "negative"}"><small>${t.net >= 0 ? "PROFITABLE" : "UPFRONT LOSS / RECOVERING"}</small><b data-tour-money="${t.net}" data-tour-from="${t.history.length ? prior : 0}" data-tour-key="${t.id}-${t.history.length}-${t.status}">${money(t.net)}</b></div></div><div class="metrics"><span>Tour receipts <b>${money(t.revenue)}</b></span><span>Tour costs & venue fees <b>${money(t.costs)}</b></span><span>Daily operating <b>${money(Math.ceil(t.weekly / 7))}</b></span><span>Last show receipts <b>${money(last?.revenue || 0)}</b></span></div>${t.status === "active" && state.company ? tourRateLine(G.tourRateOf(state, t), "Ticket rate today") : ""}${t.status === "active" ? `<p class="tour-projection"><b>Projected finish: ${money(projection.net)} net at the end (${tourPoint(t, t.plannedDays)})</b><br>${t.net >= 0 ? "Currently profitable" : projection.breakEvenDay ? "Estimated break-even: " + tourPoint(t, projection.breakEvenDay) : "Current itinerary does not forecast break-even"}. ${t.restDays} recovery days pending · next show #${t.showDays + 1}.<br>${tourReviewText(t)}<br><small>Uses current quality, remaining dates and confirmed ticket boosts. Future choices and ticket variation can change this.</small></p>` : ""}<div class="tour-recovery"><span style="--recovered:${recovered}%"></span></div><small>${Math.round(recovered)}% of tour-specific costs recovered. Includes setup, daily operations, 15% venue fees and event costs. Regular label salaries and album revenue are outside this tour net.</small><div class="tour-week-history">${t.history
        .slice(-21)
        .map(
          (h) =>
            `<div class="${h.net >= 0 ? "positive" : "negative"}"><small>${h.calendarDay ? `W${h.week} D${h.calendarDay}` : h.day ? tourPoint(t, h.day).replace(/week (\d+), day (\d)/, "W$1 D$2") : "W" + h.week}${h.rest ? " · REST" : h.event ? " · EVENT" : ""}</small><b>${money(h.net)}</b></div>`,
        )
        .join("")}</div><p>${t.artists
        .map((id) => {
          const a = state.artists.find((a) => a.id === id);
          return a ? `${esc(a.name)} · energy ${Math.round(a.energy)} · morale ${Math.round(a.morale)}` : "";
        })
        .filter(Boolean)
        .join(
          "<br>",
        )}</p>${t.status === "active" ? `<button data-action="cancelTour" data-id="${t.id}" ${disable(blocked())}>End remaining tour dates</button>` : `<p>${esc(t.reason)}</p>`}</article>`;
      return t.status === "active"
        ? card
        : `<details class="archive-item"><summary><span><b>${esc(t.title)}</b><small>${esc(t.artistName)} · ${scale.name} · ${esc(t.status)} · ${weeksText(t.day)}</small></span><span class="archive-stat">${money(t.net)}<small>net · quality ${Math.round(t.quality)}</small></span></summary>${card}</details>`;
    })
    .join("");
}
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
/** A CEO tour, counted in weeks: weeks played, rest weeks, a ledger row a week. */
function weekTourCard(t, scale, mode, prior, recovered) {
  const active = t.status === "active",
    projection = active ? G.tourWeeksForecast(t) : null,
    lastWeek = t.history.filter((h) => !h.event && !h.rest).at(-1),
    people = t.artists
      .map((id) => state.artists.find((a) => a.id === id))
      .filter(Boolean)
      .map((a) => `${esc(a.name)} · energy ${Math.round(a.energy)} · morale ${Math.round(a.morale)}`)
      .join("<br>"),
    next = !active
      ? ""
      : t.weeksPlayed + 1 > t.plannedWeeks
        ? ""
        : `Next tour decision: week ${Math.max(state.week + 1, t.nextDecision)}, or sooner if an artist tires.`;
  const card = `<article id="tour-${t.id}" class="card tour-card"><div class="sectionhead"><div><span class="tag">${t.status.toUpperCase()} · ${scale.name} · ${mode.name}</span><h3>${esc(t.artistName)} / ${esc(t.title)}</h3><p>${t.partnerName ? "With " + esc(t.partnerName) : t.rival ? "With rival " + esc(t.rival.name) : "Solo headliner"} · ${plural(t.weeksPlayed, "week")} of ${t.plannedWeeks} played · quality ${Math.round(t.quality)}/100${t.restWeeks ? " · " + plural(t.restWeeks, "rest week") + " booked" : ""}</p></div><div class="tour-net ${t.net >= 0 ? "positive" : "negative"}"><small>${t.net >= 0 ? "PROFITABLE" : "UPFRONT LOSS / RECOVERING"}</small><b data-tour-money="${t.net}" data-tour-from="${t.history.length ? prior : 0}" data-tour-key="${t.id}-${t.history.length}-${t.status}">${money(t.net)}</b></div></div><div class="metrics"><span>Tour receipts <b>${money(t.revenue)}</b></span><span>Tour costs & venue fees <b>${money(t.costs)}</b></span><span>Running cost <b>${money(t.weekly)}/week</b></span><span>Last week's tickets <b>${money(lastWeek?.revenue || 0)}</b></span></div>${active ? tourRateLine(G.tourRateOf(state, t), "Ticket rate this week") : ""}${active ? `<p class="tour-projection"><b>Projected finish: ${money(projection.net)} net after tour week ${t.plannedWeeks}</b><br>${t.net >= 0 ? "Already profitable" : projection.breakEvenWeek ? `Pays back in tour week ${projection.breakEvenWeek}` : "The plan as it stands does not pay back"}. Each week on the road settles with the weekly settlement.<br>${next}<br><small>Uses current quality, the weeks left and confirmed ticket changes. Later choices and ticket variation can change this.</small></p>` : ""}<div class="tour-recovery"><span style="--recovered:${recovered}%"></span></div><small>${Math.round(recovered)}% of tour costs recovered: the booking, weekly running costs, 15% venue fees and event costs. Regular label pay and album sales are outside this tour net.</small><div class="tour-week-history">${t.history
    .slice(-12)
    .map(
      (h) =>
        `<div class="${h.net >= 0 ? "positive" : "negative"}"><small>W${h.week}${h.rest ? " · REST" : h.event ? " · EVENT" : ""}</small><b>${money(h.net)}</b></div>`,
    )
    .join(
      "",
    )}</div><p>${people}</p>${active ? `<button data-action="cancelTour" data-id="${t.id}" ${disable(blocked())}>End the rest of the tour</button>` : `<p>${esc(t.reason)}</p>`}</article>`;
  return active
    ? card
    : `<details class="archive-item"><summary><span><b>${esc(t.title)}</b><small>${esc(t.artistName)} · ${scale.name} · ${esc(t.status)} · ${plural(t.weeksPlayed, "week")}</small></span><span class="archive-stat">${money(t.net)}<small>net · quality ${Math.round(t.quality)}</small></span></summary>${card}</details>`;
}
/** The tour booking form, for every eligible album or only one artist's. */
function tourFormCard(artistId) {
  const eligible = state.albums.filter(
    (p) =>
      G.popularAlbum(state, p) &&
      (artistId === undefined || p.artist === artistId) &&
      state.artists.some((a) => a.id === p.artist && !G.busy(state, a.id)),
  );
  return `<div class="card"><form id="tourForm" class="form"><label>Popular album<select id="tour-album">${eligible.map((p) => `<option value="${p.id}">${esc(p.title)} · ${esc(p.artistName)}</option>`).join("")}</select></label><label>Tour territory<select id="tour-scale">${G.TOUR_SCALES.map((r) => `<option value="${r.id}">${r.name} · ${r.weeks} weeks</option>`).join("")}</select></label><label>Tour lineup<select id="tour-mode">${G.TOUR_MODES.map((m) => `<option value="${m.id}">${m.name}</option>`).join("")}</select></label><label id="tour-partner-wrap" hidden>Labelmate<select id="tour-partner"></select></label><label id="tour-rival-wrap" hidden>Rival artist<select id="tour-rival">${state.rivalArtists.map((a) => `<option value="${a.id}">${esc(a.name)} · fame ${Math.round(a.fame)}</option>`).join("")}</select></label><div id="tourQuote" class="plan-quote form-full" aria-live="polite">Choose an eligible album to see tour costs and forecasts.</div><button id="bookTour" class="primary" ${disable(blocked() || !eligible.length)}>Book tour →</button></form></div>`;
}
/** The ticket rate and what makes it up: "Ticket rate ×1.12 · Fame 72 +8% · Star +5% …". */
function tourRateLine(rate, label = "Ticket rate") {
  if (!rate) return "";
  const parts = rate.parts
    .filter((p) => p.value)
    .map((p) => `${esc(p.name)} ${p.value > 0 ? "+" : "−"}${Math.round(Math.abs(p.value) * 100)}%`)
    .join(" · ");
  return `<p class="tour-rate"><b>${label} ×${rate.mult.toFixed(2)}</b>${parts ? ` · ${parts}` : ""}</p>`;
}
function road() {
  return `<section id="active-tours"><div class="sectionhead"><h2>Active tours</h2><span class="tag">${state.tours.filter((t) => t.status === "active").length} ON THE ROAD</span></div>${tourCards("active") || '<div class="empty">No active tours. Book your next run below.</div>'}</section><h2>Book a new tour</h2><p class="muted">${state.company ? "A recent album qualifies with a Top 10 peak, $10,000 gross revenue, or two earning weeks and 250 weekly units. Each album gets one tour, and touring artists cannot record or train. The booking cost puts every tour in the red at first; each week on the road settles with the weekly settlement, and ticket demand builds week by week. A tour decision comes every few weeks." : "A recent album qualifies with a Top 10 peak, $10,000 gross revenue, or two earning weeks and 250 weekly units. Each album gets one tour. Touring label artists cannot record or train. Upfront costs make every tour start in the red; ticket demand ramps with completed show days. Daily receipts still settle, but choices cover several days. At most three tour decisions occur per label week across all active tours. Advancing skips quiet days and stops at a review, weekly settlement or required album decision."}</p>${tourFormCard()}<details class="archive-section"><summary>Completed & ended tours · ${state.tours.filter((t) => t.status !== "active").length}</summary>${state.tours.some((t) => t.status !== "active") ? tourCards("complete") : '<div class="empty">Book a popular artist’s first tour to watch its costs, ticket revenue, quality, itinerary length and net profit evolve ${state.company ? "week by week" : "day by day"}.</div>'}</details>`;
}
function readTourPlan() {
  return {
    albumId: $("tour-album").value,
    scale: $("tour-scale").value || "regional",
    mode: $("tour-mode").value || "solo",
    partnerId: $("tour-partner").value,
    rivalId: $("tour-rival").value,
  };
}
function updateTourQuote(refreshPartners = false) {
  if (!panelOpen || !sheetForms.tour) return;
  const plan = readTourPlan(),
    p = state.albums.find((p) => p.id === Number(plan.albumId));
  $("tour-partner-wrap").hidden = plan.mode !== "labelmate";
  $("tour-rival-wrap").hidden = plan.mode !== "rival";
  if (refreshPartners) {
    $("tour-partner").innerHTML = state.artists
      .filter((a) => a.id !== p?.artist && !G.busy(state, a.id))
      .map((a) => `<option value="${a.id}">${esc(a.name)} · energy ${Math.round(a.energy)}</option>`)
      .join("");
    plan.partnerId = $("tour-partner").value;
  }
  try {
    const q = G.tourQuote(state, plan);
    if (state.company)
      $("tourQuote").innerHTML =
        `<b>${money(q.upfront)} booking cost · ${money(q.weekly)} a week to run, plus 15% of ticket sales to venues</b>${tourRateLine(q.rate)}<p>${q.mode.description}<br>Energy needed: ${q.mode.minEnergy} for each label artist; each week on the road takes about ${q.mode.drain}. Planned ${plural(q.scale.weeks, "week")} on the road.<br>Forecast tickets ${money(q.forecast)} against ${money(q.cost)} of tour costs: <strong>${money(q.expectedNet)} net</strong> before tour decisions and regular label pay. ${q.breakEvenDay ? `Pays back in tour week ${Math.ceil(q.breakEvenDay / 7)} of ${q.scale.weeks}.` : "This plan does not pay back; build demand or change the lineup."}<br>The forecast uses today's quality and ticket rate, without later boosts, rest weeks or changes to the plan. Ticket sales vary by ±10% a week, and tour decisions can change quality, add or drop weeks, book rest or end the tour.</p>`;
    else
      $("tourQuote").innerHTML =
        `<b>${money(q.upfront)} booking cost · ${money(Math.ceil(q.weekly / 7))}/show or recovery day, plus venue commission</b>${tourRateLine(q.rate)}<p>${q.mode.description}<br>Energy required: ${q.mode.minEnergy} per label artist; drain roughly ${(q.mode.drain / 7).toFixed(1)} per show day. Planned ${q.scale.weeks} weeks, one show a day.<br>Forecast ticket revenue ${money(q.forecast)} against ${money(q.cost)} tour-specific costs: <strong>${money(q.expectedNet)} net</strong> before events and regular label salaries. ${q.breakEvenDay ? "Baseline break-even: day " + q.breakEvenDay + " of " + q.scale.weeks * 7 + " (" + weeksText(q.breakEvenDay) + " in)" : "Baseline does not reach break-even in this itinerary; improve demand or change the lineup."}<br>Baseline uses current quality and the exact live daily ticket formula, without future event boosts, event fees, recovery days or extensions. Ticket variation ±10%; daily events can wildly change quality, add or remove dates, require recovery or end the tour. Forecast costs include 15% venue commission; event fees are additional.</p>`;
    $("bookTour").disabled =
      blocked() ||
      G.busy(state, q.artist.id) ||
      q.artist.energy < q.mode.minEnergy ||
      (!!q.partner && (G.busy(state, q.partner.id) || q.partner.energy < q.mode.minEnergy)) ||
      state.cash < q.upfront + q.weekly;
  } catch (e) {
    $("tourQuote").textContent = p
      ? e.message
      : "No eligible idle artist. Finish current projects or tours, or grow a recent album’s sales and chart standing.";
    $("bookTour").disabled = true;
  }
}
const seenTourMoney = new Set();
let tourAnimationFrame = 0;
function animateTourMoney() {
  tourAnimationFrame++;
  const frame = tourAnimationFrame,
    nodes = [...document.querySelectorAll("[data-tour-money]")].filter(
      (n) => !seenTourMoney.has(n.dataset.tourKey),
    );
  for (const n of nodes) seenTourMoney.add(n.dataset.tourKey);
  if (
    !nodes.length ||
    typeof requestAnimationFrame !== "function" ||
    (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches)
  )
    return;
  const start = performance.now();
  function tick(now) {
    if (frame !== tourAnimationFrame) return;
    const t = Math.min(1, (now - start) / 1400);
    for (const n of nodes) {
      const from = Number(n.dataset.tourFrom),
        to = Number(n.dataset.tourMoney);
      n.textContent = money(from + (to - from) * (1 - Math.pow(1 - t, 3)));
    }
    if (t < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

function roleKey(role) {
  return role.replace(/[^a-zA-Z]/g, "");
}
function termOptions(a) {
  return [1, 3, 5]
    .map((term) => {
      const q = G.contractQuote(state, a, term),
        fee = G.signingFee(state, a, q);
      return `<option value="${term}" ${term === 3 ? "selected" : ""}>${term} album${term > 1 ? "s" : ""} · ${fee < q.fee ? (fee ? `${money(fee)} advance` : "no advance") : `${money(q.fee)} advance`} · ${Math.round(q.royalty * 100)}% royalty</option>`;
    })
    .join("");
}
function inspirationMeter(a) {
  const i = G.inspirationInfo(a);
  return `<div class="inspiration-meter"><div class="sectionhead"><b>Inspiration ${Math.round(i.value)}/100</b><span class="tag">${i.name}</span></div><div class="inspiration-track" role="meter" aria-label="${esc(a.name)} inspiration" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${i.value}"><span style="width:${i.value}%"></span>${[25, 50, 75, 90].map((n) => `<i style="left:${n}%"></i>`).join("")}</div><div class="inspiration-thresholds"><span>25 · Start</span><span>50 · Decent</span><span>75 · Great</span><span>90 · Classic</span></div><small>Resets on release · +10/week between albums, +5/week on tour · ${i.next ? Math.ceil((i.next.min - i.value) / (G.onTour(state, a.id) ? 5 : 10)) + " recovery week(s) to " + i.next.min : "Maximum tier reached"}. No recovery while recording.</small></div>`;
}
function artistCard(a) {
  const t = G.trainingInfo(state, a),
    expired = !a.contract.remaining;
  return `<article class="card"><div class="avatar"><span class="monogram">${esc(a.name[0])}</span><div><span class="tag">${esc(a.genre)}</span><h3>${esc(a.name)}</h3></div></div><p>${a.age} artist · ${G.CAREER_NAMES[G.careerTier(a)]} · Level ${G.levelInfo(a).level}/${G.levelInfo(a).max} · ${a.audience} audience</p><div class="metrics"><span>Craft <b>${a.talent}</b></span><span>Potential <b>${a.potential}</b></span><span>Fans <b>${Math.round(a.fans)}</b></span><span>Trust <b>${a.trust}</b></span><span>Artist fame <b>${Math.round(a.fame)}</b></span><span>Reputation <b>${a.reputation}</b></span><span>Energy <b>${Math.round(a.energy)}</b></span><span>Morale <b>${Math.round(a.morale)}</b></span><span>Momentum <b>${Math.round(a.momentum)}</b></span><span>Career XP <b>${xpText(G.levelInfo(a))}</b></span></div>${G.onTour(state, a.id) ? `<p class="touring-status">ON TOUR · ${esc(G.onTour(state, a.id).title)} · recording unavailable</p>` : ""}${inspirationMeter(a)}<div class="contract-summary"><b>Market value ${money(G.artistValue(a))}</b><p>${expired ? "CONTRACT COMPLETE · renew to make another album" : `${a.contract.remaining} / ${a.contract.term} albums remaining · ${Math.round(a.contract.royalty * 100)}% royalty`}<br>${expired && !G.onTour(state, a.id) ? "No roster salary until renewed" : money(a.wage) + "/week"} · development ceiling ${t.cap}</p></div>${GoatUI.html("artistCard", a)}${expired ? `<label>New album commitment<select id="renew-${a.id}">${termOptions(a)}</select></label><button data-action="renew" data-id="${a.id}" ${disable(blocked() || G.busy(state, a.id))}>Renew contract</button>` : ""}<p class="muted">${t.wait ? (state.company ? `Development returns in week ${state.week + t.wait} (${t.wait} week${t.wait === 1 ? "" : "s"}).` : `Development returns in ${t.wait} week(s).`) : t.gain > 0 ? `Next development: craft +${t.gain}, XP +1. ${state.company ? "Then a 3-week wait." : "Three-week cooldown."}` : a.talent >= a.potential ? "At lifetime potential. Focus on releases and fan growth." : "At the current development ceiling. " + (state.company ? "Raise their level or move the company up a phase" : "Raise artist level or label rank") + " to grow further."}</p><div class="actions"><button data-action="train" data-id="${a.id}" ${disable(blocked() || expired || G.busy(state, a.id) || a.energy < 30 || t.wait > 0 || t.gain <= 0 || state.cash < t.cost)}>Develop · ${money(t.cost)}</button><button data-action="leave" data-id="${a.id}" ${disable(blocked() || G.busy(state, a.id))}>${expired ? "Release completed contract" : "End contract (reputation −3)"}</button></div></article>`;
}
function scouting() {
  return `<details class="decision-details"${state.candidates.length ? "" : " open"}><summary>Find new prospects</summary><div class="grid search-budgets">${G.SCOUT_BUDGETS.map((b, i) => `<article class="card"><span class="tag">${b.count} PROSPECTS</span><h3>${b.name}</h3><p>Craft ${b.min}–${b.max} · potential roughly ${b.potential}–${Math.min(100, b.potential + 8)} · established fans ${b.fans}–${b.fans + b.fanRange - 1}</p>${G.scoutLocked(state, i) ? `<p class="muted">${esc(G.scoutLocked(state, i))}</p>` : ""}<button data-action="scout" data-id="${i}" ${disable(blocked() || state.cash < b.cost || !!G.scoutLocked(state, i))}>Scout · ${money(b.cost)}</button></article>`).join("")}</div></details>${state.scoutReport ? `<p class="muted">Last search: ${state.scoutReport.name}, week ${state.scoutReport.week}.</p>` : ""}<h2>Available artists</h2><div class="grid">${
    state.candidates
      .map((a) => {
        const q = G.contractQuote(state, a, 1),
          fee = G.signingFee(state, a, q),
          // A CEO label with nobody signed may sign one artist whatever its reputation.
          lowRep = state.reputation < 30 && !(state.company && !state.artists.length);
        return `<article class="card"><span class="tag">${a.genre}</span><h3>${esc(a.name)}</h3><p>${a.age} artist · ${a.audience} audience</p>${typeof castBlurb === "function" ? castBlurb(a) : ""}<div class="metrics"><span>Craft <b>${a.talent}</b></span><span>Potential <b>${a.potential}</b></span><span>Fans <b>${Math.round(a.fans)}</b></span><span>Fame <b>${Math.round(a.fame)}</b></span><span>Reputation <b>${a.reputation}</b></span></div><p>Market value ${money(G.artistValue(a))}<br>Salary on signing ${money(q.wage)}/week</p><label>Album commitment<select id="sign-term-${a.id}">${termOptions(a)}</select></label><button data-action="sign" data-id="${a.id}" ${disable(blocked() || state.artists.length >= G.slots(state) || lowRep || state.cash < fee)}>Sign selected terms</button>${fee < q.fee ? `<p class="muted starter-free">Your first signing is free while the starter checklist is on: no advance (usually ${money(q.fee)} for one album).</p>` : ""}${state.company && state.cash < fee ? `<p class="muted">Short by ${money(fee - state.cash)} even for one album. <button class="link" data-tab="board">Funding and the board</button></p>` : ""}</article>`;
      })
      .join("") || '<div class="empty">No prospects left. Choose a scouting budget above.</div>'
  }</div>`;
}
/** One team role: the employee if hired, a recruitment drive and the candidate pool. */
function staffRole(r) {
  const x = G.ROLES[r];

  const key = roleKey(r),
    employee = state.employees[r],
    severance = employee ? employee.wage * 2 : 0;
  return `<section class="team-role"><div class="sectionhead"><div><h2>${r}</h2><p class="muted">${x.description}</p></div>${employee ? `<div class="employee-badge"><b>${esc(employee.name)}</b><small>Skill ${employee.skill} · stage bonus +${G.staffBonus(state, r)} · ${money(employee.wage)}/week</small><button data-action="fire" data-role="${r}" ${disable(blocked())}>End employment · ${money(severance)}</button></div>` : '<span class="tag">OPEN POSITION</span>'}</div><div class="drive-controls"><label>Recruitment budget<select id="drive-${key}">${G.RECRUIT_BUDGETS.map((b, i) => `<option value="${i}">${b.name} · ${money(b.cost)} · skill ${b.min}–${b.max}</option>`).join("")}</select></label><button data-action="drive" data-role="${r}" ${disable(blocked() || state.cash < G.RECRUIT_BUDGETS[0].cost)}>Run recruitment drive</button></div><div class="grid">${state.staffCandidates[r].map((c) => `<article class="card"><span class="tag">SKILL ${c.skill} /100 · EXPERTISE +${Math.round(6 + c.skill / 10)}</span><h3>${esc(c.name)}</h3><p>${money(c.wage)}/week · hiring fee ${money(c.cost)}${employee ? "<br>Replacement severance " + money(severance) : ""}</p><button data-action="hire" data-role="${r}" data-id="${c.id}" ${disable(blocked() || state.cash < c.cost + severance)}>${employee ? "Replace with" : "Hire"} ${esc(c.name)} · ${money(c.cost + severance)}</button></article>`).join("") || '<div class="empty">Run a new recruitment drive to see more candidates.</div>'}</div></section>`;
}
function staff() {
  return `<p class="muted">Each role has a pool of named candidates. Skill affects production expertise and that role’s business benefit. Recruitment refreshes only the chosen role. Fees and weekly salaries are separate; replacing or dismissing an employee costs two weeks’ severance.</p>${Object.keys(G.ROLES).map(staffRole).join("")}`;
}
let chartPage = 0,
  chartFilter = "all",
  chartGenre = "all",
  wireCompany = "all",
  awardViewYear = null;
function charts() {
  const pageSize = 15;
  const c = state.charts,
    source = c.previewEntries || c.entries,
    rows = source.filter(
      (e) => (chartFilter !== "own" || e.owned) && (chartGenre === "all" || e.genre === chartGenre),
    ),
    pages = Math.max(1, Math.ceil(rows.length / pageSize));
  chartPage = Math.min(chartPage, pages - 1);
  const visible = rows.slice(chartPage * pageSize, (chartPage + 1) * pageSize);
  return `<h2>Industry Top 300</h2><p class="muted">${c.rivals.length} rival albums compete for 300 published positions. Twenty rival releases enter every four weeks. Official ranks use settled weekly units; a new release gets a provisional debut estimate immediately, without sales or rewards being fabricated.</p>${c.previewEntries ? '<p class="plan-quote">Provisional release-day estimates are included. Official ranks, chart weeks and milestones settle when this label week closes.</p>' : ""}<div class="chart-controls"><label>Show<select id="chartFilter"><option value="all" ${chartFilter === "all" ? "selected" : ""}>All labels</option><option value="own" ${chartFilter === "own" ? "selected" : ""}>My albums</option></select></label><label>Genre<select id="chartGenre"><option value="all">All genres</option>${G.GENRES.map((g) => `<option ${g === chartGenre ? "selected" : ""}>${g}</option>`).join("")}</select></label><span>Week ${c.week} · ${rows.length} matches · page ${chartPage + 1}/${pages}</span><button data-action="chartPage" data-id="${chartPage - 1}" ${disable(chartPage === 0)}>Previous</button><button data-action="chartPage" data-id="${chartPage + 1}" ${disable(chartPage + 1 >= pages)}>Next</button></div><div class="chart-table"><div class="chart-row chart-heading"><span>RANK</span><span>ALBUM / ARTIST</span><span>LABEL</span><span>UNITS</span></div>${visible.map((e) => `<div class="chart-row ${e.owned ? "owned" : ""}"><b class="chart-rank">#${e.rank}</b><div><b>${esc(e.title)}</b>${e.projected ? '<span class="tag">PROVISIONAL</span>' : ""}<small>${esc(e.artistName)} · ${esc(e.genre)}</small></div><span>${e.owned ? "YOUR LABEL" : esc(e.label)}</span><b>${e.units.toLocaleString()}${e.projected ? " est." : ""}</b></div>`).join("")}</div><h2>Your chart records</h2><div class="grid">${
    state.albums
      .filter((p) => p.released)
      .map(
        (p) =>
          `<article class="card"><span class="tag">${p.chart.rank ? "OFFICIAL #" + p.chart.rank : "OUTSIDE TOP 300"}</span><h3>${esc(p.title)}</h3><p>${p.chart.projectedRank ? "Provisional debut #" + p.chart.projectedRank + "<br>" : ""}Peak ${p.chart.best ? "#" + p.chart.best : "—"} · ${p.chart.weeks} official chart weeks<br>Campaign ${p.age}/${p.salesWeeks} earning weeks</p><div class="chart-history">${p.chart.history
            .slice(-18)
            .map((h) => `<span title="Week ${h.week}: #${h.rank}, ${h.units} units">${h.rank}</span>`)
            .join("")}</div></article>`,
      )
      .join("") || '<div class="empty">Release your first album to compete.</div>'
  }</div>`;
}
function journal() {
  const listings = state.industryListings
    .filter((l) => wireCompany === "all" || l.companyId === wireCompany)
    .slice(0, 30);
  return `<h2>Industry wire</h2><p class="muted">Rival company listings are generated from the same releases competing on the Top 300. CEO relationships remember your decisions.</p><div class="grid">${state.rivalCompanies.map((c) => `<article class="card company-card"><span class="tag">RELATIONSHIP ${c.relationship >= 0 ? "+" : ""}${c.relationship}</span><h3>${esc(c.name)}</h3><p>${esc(c.ceo)}<br>${esc(c.strategy)}</p></article>`).join("")}</div><div class="sectionhead"><h2>Company release listings</h2><label>Company<select id="wireCompany"><option value="all">All companies</option>${state.rivalCompanies.map((c) => `<option value="${c.id}" ${wireCompany === c.id ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select></label></div><div class="grid">${listings.map((l) => `<article class="card"><span class="tag">${esc(l.company)} · Y${l.year} W${1 + ((l.week - 1) % 52)}</span><h3>${esc(l.title)}</h3><p>${esc(l.artist)} · ${esc(l.genre)}<br>Recording quality ${l.quality}/100 · launch demand ${l.units.toLocaleString()} units</p></article>`).join("")}</div><h2>Your label’s news</h2>${state.effects.length ? `<div class="card"><span class="tag">Consequences in motion</span>${state.effects.map((e) => `<p>Week ${e.week}: ${esc(e.text)}</p>`).join("")}</div>` : ""}${state.news.map((n) => `<div class="line">${esc(n)}</div>`).join("")}`;
}
function annualAwards() {
  const current = G.operatingYear(state.week),
    year =
      awardViewYear ??
      (state.event?.type === "awards"
        ? state.event.year
        : state.finished && state.awardPrograms[current - 1]?.results
          ? current - 1
          : current),
    program = state.awardPrograms[year] || { entries: {}, results: null },
    closed = !!program.results || year !== current;
  return `<h2>Annual Silver Groove Awards</h2><p class="muted">${state.company ? "Entries are made for you: in each genre, the year's strongest album by the judges' own weights (quality 60%, critics 20%, fan response 10%, Top 300 achievement 10%) is entered, and a stronger one replaces it as releases and charts come in. The ceremony runs at the transition into the next year, where the jury adds its own variation." : "Enter at most one album per genre. The album must have been completed and released in that operating year. Change selections until that year closes. The ceremony runs at the transition into the next year; entries compete with rival nominees on quality, critics, fans, Top 300 achievement and jury variation."}</p><label class="award-year">Operating year<select id="awardYear">${Object.keys(
    state.awardPrograms,
  )
    .map(
      (y) =>
        `<option value="${y}" ${Number(y) === year ? "selected" : ""}>Year ${y}${state.awardPrograms[y].results ? " · results" : ""}</option>`,
    )
    .join("")}</select></label>${
    program.results
      ? `<div class="award-results">${program.results.map((r) => `<section class="card"><span class="tag">${r.genre} · ALBUM OF THE YEAR</span><h3>${esc(r.entries.find((e) => e.id === r.winner)?.title || "No eligible release")}</h3>${r.entries.map((e, i) => `<details ${e.owned ? "open" : ""}><summary>#${i + 1} · ${esc(e.title)} · ${esc(e.owned ? G.labelName(state) : e.label)} · ${e.score}/100 ${e.owned ? "— YOUR ENTRY" : ""}</summary>${calculation({ name: e.title, parts: e.parts, score: e.score })}</details>`).join("")}</section>`).join("")}</div>`
      : `<p class="plan-quote">Year ${year} entries close after week ${year * 52}. Winners receive $8,000 per genre plus label fame and artist career recognition. Attendance spending cannot buy a win.</p><div class="grid">${G.GENRES.map(
          (g) => {
            const eligible = G.awardEligible(state, year, g);
            if (state.company) return autoAwardCard(g, eligible, program.entries[g]);
            return `<article class="card"><span class="tag">${g}</span><h3>${g} Album of the Year</h3><label>Eligible album<select id="award-${roleKey(g)}"><option value="">No entry</option>${eligible.map((p) => `<option value="${p.id}" ${program.entries[g] === p.id ? "selected" : ""}>${esc(p.title)} · ${p.quality}/100 · released W${p.releaseWeek}</option>`).join("")}</select></label><button data-action="awardEntry" data-genre="${g}" data-year="${year}" ${disable(blocked() || closed)}>Save genre entry</button><p>${program.entries[g] ? "Entered: " + esc(state.albums.find((p) => p.id === program.entries[g])?.title || "Unavailable") : "No entry submitted."}</p></article>`;
          },
        ).join("")}</div>`
  }`;
}
/** A CEO run's genre card: the album entered automatically, then the others ranked by strength. */
function autoAwardCard(genre, eligible, entered) {
  const ranked = eligible.toSorted(
      (a, b) => G.awardStrength(b) - G.awardStrength(a) || a.releaseWeek - b.releaseWeek,
    ),
    entry = ranked.find((p) => p.id === entered);
  return `<article class="card auto-award"><span class="tag">${genre}</span><h3>${genre} Album of the Year</h3>${entry ? `<p class="auto-entry"><b>Entered: ${esc(entry.title)}</b> · strength ${G.awardStrength(entry)} · ${entry.quality}/100 quality${entry.chart?.best ? ` · peak #${entry.chart.best}` : ""}</p>` : `<p class="muted">No ${genre} album released this year yet.</p>`}${
    ranked.length > 1
      ? `<p class="muted">Also eligible</p><ol class="auto-others">${ranked
          .filter((p) => p !== entry)
          .map((p) => `<li>${esc(p.title)} · strength ${G.awardStrength(p)}</li>`)
          .join("")}</ol>`
      : ""
  }</article>`;
}
function companyFinanceLines(row) {
  if (!row.companyRevenue) return "";
  const income = G.COMPANY_REVENUE.filter(({ id }) => Object.hasOwn(row.companyRevenue, id)).map(
    ({ id, name }) => name + " " + money(row.companyRevenue[id]),
  );
  if (row.companyRevenue.acquisitions)
    income.push("Acquired catalog " + money(row.companyRevenue.acquisitions));
  const costs = row.companyCosts;
  const overhead = costs
    ? "<small>Included in overhead: rent " +
      money(costs.rent) +
      " · insurance " +
      money(costs.insurance) +
      " · interest " +
      money(costs.interest) +
      "</small>"
    : "";
  return "<small>" + esc(income.join(" · ")) + "</small>" + overhead;
}
function finance() {
  return `<h2>Label finances & career economics</h2><p class="muted">New albums pay artist royalties and 4–8% distribution fees (VP skill reduces the baseline). CEO distribution concessions can add fees. Back-to-back releases by the same artist within eight weeks lose 10% launch demand. Momentum rises with successful releases and charts, then fades. Existing contracts and already-produced album models are preserved.</p><div class="grid">${state.artists.map((a) => `<article class="card"><span class="tag">${G.CAREER_NAMES[G.careerTier(a)]} · LEVEL ${G.levelInfo(a).level}/${G.levelInfo(a).max}</span><h3>${esc(a.name)}</h3><p>Market value ${money(G.artistValue(a))}<br>${a.career.releases} releases · ${a.career.awards} annual wins · ${state.company ? `${Math.round(a.career.showDays / 7)} weeks on tour` : `${a.career.showDays} show days`}<br>Career label album revenue ${money(a.career.albumRevenue)}<br>Momentum ${Math.round(a.momentum)}/100 · next level ${G.levelInfo(a).next !== null ? G.levelInfo(a).next + " XP" : G.levelInfo(a).capped ? "tier cap" : "maximum"}</p></article>`).join("")}</div><h2>Weekly settlement history</h2><p class="muted">${state.company ? "Tours settle with the week." : "Daily tour ledgers settle separately."} These rows show cash immediately before and after weekly payroll, album receipts and awards. Cash changes during the week (including investments, events and test grants) are outside this weekly delta.</p><div class="finance-table">${state.financeHistory
    .slice(-16)
    .reverse()
    .map(
      (w) =>
        `<div class="line">Week ${w.week} · opening ${money(w.openingCash)} · overhead ${money(w.overhead)} · label album receipts ${money(w.albumIncome)}${w.hqIncome ? " · headquarters takings " + money(w.hqIncome) : ""} · closing ${money(w.closingCash)} · change ${money(w.cashChange)}${companyFinanceLines(w)}</div>`,
    )
    .join("")}</div>`;
}

const seenMilestones = new Set();
function milestoneBanner() {
  const n = stoppingNotices(state)[0];
  if (!n) return "";
  const seen = seenMilestones.has(n.id);
  seenMilestones.add(n.id);
  const KINDS = {
      tour: ["$", "TOUR PROFITABILITY"],
      debt: ["!", "CASH WARNING"],
      phase: ["★", "COMPANY GROWTH"],
      walkout: ["!", "ARTIST WALKED OUT"],
      departure: ["!", "ARTIST LEFT THE LABEL"],
      board: ["♜", "BOARD"],
      gossip: ["?", "OFFICE GOSSIP"],
    },
    [icon, tag] = KINDS[n.kind] || ["#" + n.rank, "CHART MILESTONE"];
  return `<div class="chart-alert ${seen ? "seen" : ""}" role="status"><div class="chart-award">${icon}</div><div><span class="tag">WEEK ${n.week} · ${tag}</span><h2>${esc(n.title)}</h2><p>${esc(n.body)}</p></div><button data-action="ackMilestone" data-id="${n.id}">Continue${stoppingNotices(state).length > 1 ? " · " + stoppingNotices(state).length + " milestones" : ""}</button></div>`;
}

function catalog() {
  return `<h2>Your discography</h2><p class="muted">Albums earn for 12 weeks, extendable to 18 through campaign decisions. Revenue shown is after royalties and distribution. Expand a record for costs, expectations and ratings. Current campaigns appear first; finished runs are below.</p>${catalogList(state.albums)}`;
}
/** Album cards, current campaigns first. */
function catalogList(albums) {
  return `<div class="catalog-list">${
    [...albums]
      .sort(
        (a, b) =>
          Number(a.released && a.age >= a.salesWeeks) - Number(b.released && b.age >= b.salesWeeks) ||
          b.id - a.id,
      )
      .map(
        (p) =>
          `${p.released ? `<details class="archive-item"><summary><span><b>${esc(p.title)}</b><small>${esc(p.artistName)} · ${p.genre} · ${p.age < p.salesWeeks ? `${p.salesWeeks - p.age} earning weeks left` : "RUN COMPLETE"}</small></span><span class="archive-stat">${p.quality}/100<small>${money(p.total)} revenue · peak ${p.chart.best ? "#" + p.chart.best : "—"}</small></span></summary>` : ""}<article class="card"><span class="tag">${p.released ? (p.hit ? "HIT RECORD" : "RELEASED") : "IN PRODUCTION"}</span><h3>${esc(p.title)}</h3><p>${esc(p.artistName)} · ${p.genre} · ${p.audience} audience</p>${
            p.released
              ? `${expectationCard(p)}<div class="score">${p.quality}<small>/100</small></div><p>Catalog revenue <strong>${money(p.total)}</strong><br>Production & push ${money(p.budget)}${p.addOns.length ? "<br>" + p.addOns.map((id) => G.ALBUM_ADDONS.find((o) => o.id === id).name).join(" · ") : ""}<br>${Math.max(0, p.salesWeeks - p.age)} earning weeks left · ${Math.round(p.royalty * 100)}% artist royalty<br>Gross ${money(p.gross)} · royalties ${money(p.royalties)} · distribution ${money(p.distributionFees || 0)}<br>${p.boosts
                  .filter((b) => b.until >= state.week)
                  .map((b) => `Campaign ×${b.mult} · weeks ${b.start}–${b.until}<br>`)
                  .join(
                    "",
                  )}Chart ${p.chart.rank ? "#" + p.chart.rank : "off chart"} · peak ${p.chart.best ? "#" + p.chart.best : "—"}</p>${p.production ? `<details class="catalog-ratings"><summary>Production & release ratings</summary>${p.production.results.map((r) => `<p>${esc(r.area)} <b>${r.score}/100</b><br><small>${esc(r.choice)}</small></p>`).join("")}${(p.launchRatings || []).map((r) => `<p>${esc(r.name)} <b>${r.score}/100</b></p>`).join("")}<p>Release multiplier ×${p.launchMultiplier.toFixed(2)}</p></details>` : p.stageScores ? `<details class="catalog-ratings"><summary>Production & release ratings</summary>${p.stageScores.map((r) => `<p>${esc(r.area)} <b>${r.score}/100</b><br><small>${esc(r.choice)}</small></p>`).join("")}${(p.launchRatings || []).map((r) => `<p>${esc(r.name)} <b>${r.score}/100</b></p>`).join("")}</details>` : ""}${GoatUI.html("catalogCard", p)}`
              : `<p>${p.expectation && !p.expectation.legacy ? "Expected label revenue " + money(p.expectation.target) + " · " : ""}${p.production ? `${p.production.stage}/5 production decisions · ${p.production.releaseReady ? "Ready for final review" : p.production.cooldown ? `${p.production.cooldown} week(s) to next step` : "Decision ready above"}` : `${p.remaining} weeks until release`}</p>`
          }</article>${p.released ? "</details>" : ""}`,
      )
      .join("") ||
    '<div class="empty">A label is a collection of choices. Tap an artist to start the first record.</div>'
  }</div>`;
}
/** Compact list of what the label is working on, shown in the side ticker. */
function activityHub() {
  const projects = state.albums.filter((p) => !p.released || p.launchReview),
    tours = state.tours.filter((t) => t.status === "active");
  return `<div class="sectionhead"><span class="tag">ACTIVE WORK</span><span class="muted">${projects.length} album${projects.length === 1 ? "" : "s"} · ${tours.length} tour${tours.length === 1 ? "" : "s"}</span></div><div class="activity-grid">${state.event ? `<button class="activity-card urgent" data-action="showModal"><span class="tag">DECISION REQUIRED</span><b>${esc(state.event.title)}</b><small>Resolve this event to continue →</small></button>` : ""}${projects
    .map((p) => {
      const d = p.production,
        waiting = inStudioWaiting(p);
      return waiting
        ? ""
        : `<button class="activity-card ready" data-action="showModal" data-project="${p.id}"><span class="tag">ALBUM · ACTION READY</span><b>${esc(p.title)}</b><small>${esc(p.artistName)} · ${p.launchReview ? "Release results" : d.review ? "Review stage results" : d.releaseReady ? "Final review & release" : G.STAGES[d.stage].name} →</small><div class="progress"><span style="width:${d.stage * 20}%"></span></div></button>`;
    })
    .join(
      "",
    )}${tours.map((t) => `<button class="activity-card" data-tab="bus"><span class="tag">TOUR · ${t.byWeek ? `${t.weeksPlayed} OF ${t.plannedWeeks} WEEKS PLAYED` : `${weeksText(t.day).toUpperCase()} OF ${weeksText(t.plannedDays).toUpperCase()}`}</span><b>${esc(t.artistName)} / ${esc(t.title)}</b><small>Quality ${Math.round(t.quality)}/100 · net ${money(t.net)} · Open tour →</small><div class="progress"><span style="width:${Math.min(100, (t.day / t.plannedDays) * 100)}%"></span></div></button>`).join("")}${!projects.length && !tours.length && !state.event ? '<div class="empty">No active projects. Tap an artist to start an album or book a tour.</div>' : ""}</div>`;
}
/** The latest label news lines for the side ticker. */
function newsFeed() {
  return `<span class="tag">LABEL NEWS</span>${state.news
    .slice(0, 3)
    .map((n) => `<div class="line">${esc(n)}</div>`)
    .join("")}`;
}
/** Which forms the open sheet holds, so their live quotes refresh. */
let sheetForms = { album: false, tour: false },
  sheetSection = "";
/** Steps time once: to the next tour activity while a tour is on the road, else one week. */
function advanceOnce() {
  act(() =>
    !state.company && state.tours.some((t) => t.status === "active")
      ? G.advanceTourToNextActivity(state)
      : G.advance(state),
  );
}
const panelHistory =
  typeof window !== "undefined" && typeof window.history?.pushState === "function" ? window.history : null;

function showPanel(id) {
  const place = GoatPlaces.resolve(id);
  tab = place.id;
  sheetSection = place.section;
  panelOpen = true;
  hqView.selected = null;
  hqView.moving = null;
  render();
  $("content").scrollTop = 0;
  if (sheetSection && sheetSection === "sec-record" && tab.startsWith("room:"))
    document.getElementById(sheetSection)?.scrollIntoView?.({ block: "start" });
}
function openPanel(id) {
  if (panelHistory && GoatPlaces.sheet(GoatPlaces.resolve(id).id)) {
    const entry = panelHistory.state?.goatPanel;
    if (entry?.id !== id)
      panelHistory.pushState(
        { ...panelHistory.state, goatPanel: { id, depth: (entry?.depth || 0) + 1 } },
        "",
      );
  }
  showPanel(id);
}
function clearPanelHistory() {
  const depth = panelHistory?.state?.goatPanel?.depth;
  if (depth) panelHistory.go(-depth);
}
function closePanel() {
  panelOpen = false;
  clearPanelHistory();
  render();
}
function restorePanel(entry) {
  if (entry?.id) showPanel(entry.id);
  else {
    panelOpen = false;
    render();
  }
}
function render() {
  const s = state;
  paintHTML(
    "stats",
    [
      ["Cash", money(s.cash), s.cash < 0 ? "bad" : ""],
      ["Fame", s.fame, ""],
      ["Reputation", s.reputation + "/100", ""],
      ["Roster", s.artists.length + " / " + G.slots(s), ""],
      ["Awards", s.awards, ""],
    ]
      .map(([k, v, c]) => `<div class="stat ${c}"><small>${k}</small><b>${v}</b></div>`)
      .join(""),
  );
  const rank = G.rankStatus(s),
    phase = G.companyPhase(s);
  // CEO runs grade the label by company phase instead of the classic rank.
  paintHTML(
    "rank",
    phase
      ? `<span class="stars">${"★".repeat(phase.id)}<i>${"★".repeat(G.PHASES.length - phase.id)}</i></span> ${esc(phase.name)}`
      : `<span class="stars">${"★".repeat(rank.rank)}<i>${"★".repeat(G.RANKS.length - rank.rank)}</i></span> ${esc(rank.name)}`,
  );
  $("date").innerHTML =
    // On phones the words shorten to their first letters (Y01 · W1 · D1).
    `Y<span class="date-long">EAR </span>${String(1 + Math.floor((s.week - 1) / 52)).padStart(2, "0")} · W<span class="date-long">EEK </span>${1 + ((s.week - 1) % 52)}${s.company ? "" : ` · D<span class="date-long">AY </span><span id="dateDay">${GoatClock.day()}</span>`}`;
  const era = G.currentEra?.(s);
  $("trend").textContent =
    `${era ? era.name + " · " : ""}Trending: ${s.trend} · Overhead ${money(G.upkeep(s))}/week`;
  $("continueCareer").hidden = !G.canContinueCareer(s);
  $("advance").disabled = blocked() || G.productionBlock(s);
  $("advance").textContent = s.finished
    ? "Run over"
    : G.productionBlock(s)
      ? "Decision waiting"
      : !s.company && state.tours.some((t) => t.status === "active")
        ? "Next activity ›"
        : "Next week ›";
  $("goal").textContent = s.finished
    ? s.outcome
    : s.company
      ? ceoGoalLine(s)
      : G.campaignGoalText(s) + " " + rankLine();
  // The campaign system shows the run's final review as a card, so no separate outcome card.
  paintHTML("outcome", "");
  // In a CEO run the outcome of the last choice is revealed before anything else (src/ui/fortune.js).
  const reveal = s.company ? outcomeReveal() : "";
  paintHTML(
    "event",
    reveal
      ? reveal
      : s.event
        ? `<div class="event ${s.event.type === "story" ? "story-event" : ""}"><span class="tag">${s.event.type === "story" ? esc(G.storyCardName(s, s.event) + "'s story").toUpperCase() : /^rival/.test(s.event.type) ? "RIVAL LABEL" : s.event.type === "era" ? "THE MUSIC BUSINESS" : s.event.type === "tour" || s.event.type === "tourDay" ? "ON THE ROAD" : "INDUSTRY MOMENT"} · TIME IS PAUSED</span>${s.event.headline ? pressHeadline(s.event.headline) : ""}<h2>${esc(s.event.title)}</h2><p>${esc(s.event.body)}</p>${s.company ? outcomeSwitch() : ""}<div class="options">${eventOptions(s)}</div></div>`
        : "",
  );
  // The open sheet belongs to a person or place; it closes if they leave (a released artist).
  const sheet = panelOpen && GoatPlaces.sheet(tab);
  if (panelOpen && !sheet) {
    panelOpen = false;
    clearPanelHistory();
  }
  const html = sheet ? GoatUI.html("sheetNotes", tab, sheetSection) + sheet.render() : "";
  sheetForms = { album: html.includes('id="albumForm"'), tour: html.includes('id="tourForm"') };
  $("drawer").hidden = !panelOpen;
  $("drawerTitle").textContent = sheet ? sheet.title() : "";
  $("content").innerHTML = html;
  paintHTML("roster", GoatPlaces.roster());
  paintHTML("hud", GoatUI.html("hud"));
  $("brandName").textContent = G.labelName(state).toUpperCase();
  const rendered = [...GoatUI.banners]
      .sort((a, b) => (a.order ?? 50) - (b.order ?? 50))
      .map((b) => ({ html: b.render() || "", late: (b.order ?? 50) >= 90 }))
      .filter((b) => b.html),
    banners = rendered.map((b) => b.html),
    // A banner with a button (an action or a screen to open) is shown as a card over the lot.
    // A banner marked data-ticker stays in the side ticker even with a button.
    isInput = (h) => /data-(action|tab)=/.test(h) && !/data-ticker/.test(h),
    inputBanners = banners.filter(isInput),
    // Late cards (order 90+, such as the mentor's talks) wait behind milestones and results.
    lateCard = rendered.find((b) => b.late && isInput(b.html))?.html;
  paintHTML("notices", banners.filter((h) => !inputBanners.includes(h)).join(""));
  const production = s.event ? "" : productionPanels();
  paintHTML(
    "milestones",
    s.event || production
      ? ""
      : inputBanners.find((h) => h !== lateCard) || milestoneBanner() || lateCard || "",
  );
  paintHTML("activities", activityHub());
  paintHTML("production", production);
  paintHTML("studioQueue", productionPanels(true));
  paintHTML("feed", newsFeed());
  const key = [
    s.finished ? "finished:" + s.outcome : undefined,
    reveal ? `outcome:${s.company.lastOutcome.week}:${s.company.lastOutcome.title}` : undefined,
    s.event?.title,
    ...s.albums
      .filter((p) => !s.finished && (!p.released || p.launchReview) && !inStudioWaiting(p))
      .map((p) => `${p.id}.${p.production?.stage}.${p.production?.review}.${p.launchReview}`),
    ...stoppingNotices(s).map((n) => n.id),
    ...inputBanners,
  ]
    .filter((x) => x !== undefined)
    .join("|");
  if (key !== modalKey) {
    modalKey = key;
    modalHidden = false;
    $("modal").scrollTop = 0;
  }
  $("modal").hidden = !key || modalHidden;
  GoatLot.render();
  measureShell();
  updateAlbumQuote();
  updateTourQuote(true);
  animateTourMoney();
  GoatClock.update(
    [
      $("newLabelDialog").open && "new label",
      $("loadSaveDialog").open && "save choice",
      panelOpen && "panel open",
      (hqView.selected || hqView.moving) && "building",
      inputBanners.length && "label news",
      ...GoatUI.pauses.map((p) => p.reason?.() || ""),
    ].filter(Boolean),
  );
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.action === "chartPage") {
    chartPage = Number(b.dataset.id);
    render();
    return;
  }
  if (b.dataset.tab) {
    // A screen opened from a card over the lot sets the card aside so the screen is usable.
    if (b.closest?.("#modal")) modalHidden = true;
    openPanel(b.dataset.tab);
    if (b.dataset.tab.includes("~"))
      $("content").querySelector?.('.sheet-tabs [aria-pressed="true"]')?.focus();
    return;
  }
  if (b.dataset.action === "closePanel") {
    closePanel();
    return;
  }
  if (b.dataset.action === "showModal") {
    modalProject = b.dataset.project === undefined ? null : Number(b.dataset.project);
    modalHidden = false;
    $("modal").scrollTop = 0;
    render();
    return;
  }
  if (b.dataset.action === "hideModal") {
    modalHidden = true;
    render();
    return;
  }
  if (b.dataset.action === "continueCareer") {
    $("continueCareer").onclick();
    return;
  }
  if (b.dataset.action === "newLabel") {
    $("reset").onclick();
    return;
  }
  if (b.dataset.action === "clockSpeed") {
    GoatClock.setSpeed(Number(b.dataset.id));
    return;
  }
  if (b.dataset.action && GoatUI.click.some((fn) => fn(b))) return;
  let id = Number(b.dataset.id);
  if (b.dataset.action)
    act(() => {
      switch (b.dataset.action) {
        case "awardEntry":
          G.enterAwards(
            state,
            Number(b.dataset.year),
            b.dataset.genre,
            $("award-" + roleKey(b.dataset.genre)).value,
          );
          break;
        case "stage":
          G.decideStage(state, id, Number(b.dataset.option));
          // The calculation plays for the album's final stage only (T89); reshuffles always.
          {
            const p = state.albums.find((x) => x.id === id);
            if (p.production?.stage >= G.STAGES.length - 1) startCalculating(p);
          }
          break;
        case "continue":
          G.continueProduction(state, id);
          break;
        case "reshuffle":
          state.albums.find((p) => p.id === id).title =
            $("release-title-" + id)
              .value.trim()
              .slice(0, 45) || state.albums.find((p) => p.id === id).title;
          G.reshuffle(state, id, Number($("reshuffle-" + id).value));
          startCalculating(state.albums.find((p) => p.id === id));
          break;
        case "ackShuffle":
          G.acknowledgeReshuffle(state, id);
          break;
        case "release":
          G.releaseAlbum(state, id, $("release-title-" + id).value, $("release-plan-" + id).value || "fans");
          break;
        case "ackLaunch":
          state.albums.find((p) => p.id === id).launchReview = false;
          break;
        case "cancelTour":
          G.cancelTour(state, id);
          break;
        case "scout":
          G.paidScout(state, id);
          break;
        case "drive":
          G.recruitmentDrive(state, b.dataset.role, Number($("drive-" + roleKey(b.dataset.role)).value));
          break;
        case "hire":
          G.hire(state, b.dataset.role, id);
          break;
        case "fire":
          G.fire(state, b.dataset.role);
          break;
        case "ackMilestone":
          G.acknowledgeMilestone(state, id);
          break;
        case "renew":
          G.renew(state, id, Number($("renew-" + id).value));
          break;
        case "sign":
          G.sign(state, id, Number($("sign-term-" + id).value) || 3);
          break;
        case "build":
          G.build(state, id);
          break;
        case "train":
          G.train(state, id);
          break;
        case "choose":
          G.choose(state, id);
          break;
        case "leave":
          if (
            confirm(
              "Release this artist? An unfinished contract costs 3 label reputation; completed contracts have no penalty.",
            )
          )
            G.releaseArtist(state, id);
          break;
      }
    });
});
document.addEventListener("submit", (e) => {
  if (e.target.id === "tourForm") {
    e.preventDefault();
    act(() => G.startTour(state, readTourPlan()));
    return;
  }
  if (e.target.id !== "albumForm") return;
  e.preventDefault();
  act(() => {
    G.record(state, readAlbumPlan());
    panelOpen = false;
    clearPanelHistory();
  });
});
document.addEventListener("change", (e) => {
  if (GoatUI.change.some((fn) => fn(e))) return;
  if (e.target.id === "chartFilter") {
    chartFilter = e.target.value;
    chartPage = 0;
    render();
    return;
  }
  if (e.target.id === "chartGenre") {
    chartGenre = e.target.value;
    chartPage = 0;
    render();
    return;
  }
  if (e.target.id === "wireCompany") {
    wireCompany = e.target.value;
    render();
    return;
  }
  if (e.target.id === "awardYear") {
    awardViewYear = Number(e.target.value);
    render();
    return;
  }
  if (e.target.id === "artist") {
    let a = state.artists.find((a) => a.id === Number(e.target.value));
    if (a) {
      if ($("genre")) $("genre").value = a.genre;
      $("audience").value = a.audience;
    }
  }
  if (
    e.target.name === "albumAddon" ||
    ["artist", "budget", "genre"].includes(e.target.id) ||
    e.target.dataset?.albumField !== undefined
  )
    updateAlbumQuote();
  if (e.target.id.startsWith("tour-"))
    updateTourQuote(e.target.id === "tour-album" || e.target.id === "tour-mode");
  if (e.target.id.startsWith("release-plan-")) {
    const p = state.albums.find((p) => "release-plan-" + p.id === e.target.id);
    if (p && !p.released) {
      p.releaseStrategy = e.target.value;
      save();
    }
  }
  if (e.target.id.startsWith("release-title-")) {
    const p = state.albums.find((p) => "release-title-" + p.id === e.target.id);
    if (p && !p.released) {
      p.title = e.target.value.trim().slice(0, 45) || p.title;
      save();
    }
  }
});
$("continueCareer").onclick = () => act(() => G.continueCareer(state));
$("advance").onclick = () => {
  GoatClock.progress = 0;
  advanceOnce();
};
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || $("newLabelDialog").open || $("loadSaveDialog").open) return;
  if (hqView.selected || hqView.moving) {
    hqView.selected = null;
    hqView.moving = null;
    render();
  } else if (panelOpen) closePanel();
});
$("sound").onclick = () => {
  sound = !sound;
  $("sound").textContent = sound ? "Sound on" : "Sound off";
  tone();
};
/** Returns the screen to the lot with the clock paused, for a fresh label or run. */
function resetView() {
  tab = "desk";
  panelOpen = false;
  clearPanelHistory();
  modalHidden = false;
  modalProject = null;
  hqView.selected = null;
  hqView.moving = null;
  GoatClock.reset();
  GoatLot.reset();
}
// New labels are always CEO runs; classic saves still load and can keep their rules.
$("reset").onclick = () => {
  const input = $("newLabelName");
  input.required = true;
  input.setCustomValidity("");
  input.maxLength = G.RENAME.maxLength;
  input.value = G.labelName({});
  if (typeof GoatLegacy !== "undefined") $("newLabelExtras").innerHTML = GoatLegacy.dialogHtml();
  $("newLabelDialog").showModal();
  input.select();
  render();
};
$("cancelNewLabel").onclick = () => $("newLabelDialog").close();
$("newLabelDialog").onclose = render;
$("newLabelName").oninput = () => $("newLabelName").setCustomValidity("");
$("newLabelForm").onsubmit = (event) => {
  event.preventDefault();
  const input = $("newLabelName");
  const name = input.value.trim();
  if (!name) {
    input.setCustomValidity("Enter a label name.");
    input.reportValidity();
    return;
  }
  act(() => {
    const extra = typeof GoatLegacy !== "undefined" ? GoatLegacy.setup() : {};
    state = G.create(extra.seed ?? Date.now(), {
      labelName: name,
      challenge: extra.challenge,
      perks: extra.perks,
    });
    $("newLabelDialog").close();
    resetView();
  });
};
// The cash grant is a testing aid, shown only when the page is opened with #dev.
$("testFunds").hidden = typeof location === "undefined" || location.hash !== "#dev";
$("testFunds").onclick = () =>
  act(() => {
    const revive = state.finished && (state.bankrupt ?? state.cash < 0);
    state.cash += 100000;
    if (revive) {
      state.finished = false;
      state.bankrupt = false;
      state.debtWeeks = 0;
      state.outcome = null;
    }
    state.news.unshift(`W${state.week}: Testing grant +$100,000.`);
  });
/** In the Android app (a web view) a file download does nothing: write the file, then share it. */
async function shareSaveNatively(raw, filename) {
  const { Filesystem, Share } = globalThis.Capacitor.Plugins;
  const file = await Filesystem.writeFile({
    path: filename,
    data: raw,
    directory: "CACHE",
    encoding: "utf8",
  });
  await Share.share({ title: filename, files: [file.uri] });
}
function downloadSave(raw, filename) {
  const native = globalThis.Capacitor?.isNativePlatform?.() && globalThis.Capacitor.Plugins?.Share;
  if (native) {
    shareSaveNatively(raw, filename).catch(
      (err) => ($("message").textContent = `Export failed: ${err.message}`),
    );
    return;
  }
  let url = URL.createObjectURL(new Blob([raw], { type: "application/json" })),
    a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
// An exported save carries this browser's hall of fame and achievements; importing merges them back.
$("export").onclick = () =>
  downloadSave(
    JSON.stringify(
      typeof GoatLegacy !== "undefined" && state.company
        ? { ...state, legacyProfile: GoatLegacy.profile() }
        : state,
    ),
    `goat-records-week-${state.week}.json`,
  );
function refreshClassicBackupButton() {
  try {
    $("exportClassicBackup").hidden = !localStorage.getItem("goat-records-classic-backup");
  } catch {
    $("exportClassicBackup").hidden = true;
  }
}
$("exportClassicBackup").onclick = () => {
  const raw = localStorage.getItem("goat-records-classic-backup");
  if (raw) downloadSave(raw, "goat-records-classic-backup.json");
};
function validSave(s) {
  return (
    s &&
    s.version === 1 &&
    Number.isFinite(s.cash) &&
    Number.isFinite(s.fame) &&
    Number.isInteger(s.week) &&
    s.week >= 1 &&
    s.week <= 100000 &&
    Number.isFinite(s.reputation) &&
    Number.isInteger(s.seed) &&
    Number.isInteger(s.nextId) &&
    Number.isInteger(s.awards) &&
    typeof s.finished === "boolean" &&
    G.GENRES.includes(s.trend) &&
    ["artists", "staff", "booths", "albums", "candidates", "effects", "news"].every((k) =>
      Array.isArray(s[k]),
    ) &&
    [...s.artists, ...s.candidates].every(
      (a) =>
        (a.inspiration === undefined ||
          (Number.isFinite(a.inspiration) && a.inspiration >= 0 && a.inspiration <= 100)) &&
        Number.isInteger(a.id) &&
        typeof a.name === "string" &&
        ["Youth", "Teen", "Adult"].includes(a.age) &&
        ["Youth", "Teen", "Adult"].includes(a.audience) &&
        G.GENRES.includes(a.genre) &&
        ["talent", "fans", "trust", "energy", "attention", "fee", "wage"].every((k) => Number.isFinite(a[k])),
    ) &&
    s.staff.every((r) => Object.hasOwn(G.ROLES, r)) &&
    s.booths.every((b) => G.BOOTHS[b.id] && Number.isFinite(b.hits) && Number.isFinite(b.prestige)) &&
    s.albums.every(
      (p) =>
        Number.isInteger(p.id) &&
        Number.isInteger(p.artist) &&
        G.BOOTHS[p.booth] &&
        typeof p.title === "string" &&
        typeof p.artistName === "string" &&
        Number.isFinite(p.remaining) &&
        Number.isFinite(p.total) &&
        (!p.released || Number.isFinite(p.quality)),
    ) &&
    s.news.every((n) => typeof n === "string") &&
    G.validSystemsSave(s) &&
    (!s.event ||
      (typeof s.event.title === "string" &&
        typeof s.event.body === "string" &&
        (s.artists.some((a) => a.id === s.event.artist) ||
          (s.event.type === "album" && s.albums.some((p) => p.id === s.event.album)) ||
          (s.company && s.event.type === "companyEvent") ||
          (s.company && s.event.type === "story") ||
          (s.company?.eras && s.event.type === "era" && Number.isInteger(s.event.era)) ||
          (s.company?.board &&
            s.event.type === "approval" &&
            typeof s.event.approval?.kind === "string" &&
            typeof s.event.approval?.key === "string") ||
          s.event.type === "awards") &&
        Array.isArray(s.event.options) &&
        s.event.options.every((o) => typeof o.label === "string" && typeof o.hint === "string")))
  );
}
function offerLoadedSave(parsed, raw, imported) {
  pendingSave = { parsed, raw, imported };
  const classic = !parsed.company;
  $("loadSaveTitle").textContent = classic ? "Choose how to play this save" : "Load this CEO save?";
  $("loadSaveText").textContent = classic
    ? "Continue with the classic rules, or convert your label and keep a backup of the original save."
    : "This replaces the run currently open in this browser.";
  $("cancelLoadSave").hidden = !imported;
  $("keepSaveMode").textContent = classic ? "Continue in classic mode" : "Load save";
  $("convertSaveMode").hidden = !classic;
  $("loadSaveDialog").showModal();
  render();
}
/** Classic saves play in the frozen 1.1 build in classic/, which reads the same browser save. */
function openClassic(raw) {
  try {
    localStorage.setItem("side-a-save-v1", raw);
  } catch {
    $("message").textContent = "Browser storage is unavailable, so classic mode cannot open this save.";
    return;
  }
  pendingSave = null;
  $("loadSaveDialog").close();
  classicOpened = true;
  if (typeof location !== "undefined" && location.assign) location.assign("classic/index.html");
}
function acceptLoadedSave(convert) {
  if (!pendingSave) return;
  act(() => {
    const { parsed, raw } = pendingSave;
    const next = convert ? G.convertClassicSave(parsed) : parsed;
    if (next.company) classicStartup = null;
    if (convert) {
      try {
        localStorage.setItem("goat-records-classic-backup", raw);
        refreshClassicBackupButton();
      } catch {
        downloadSave(raw, `goat-records-classic-week-${parsed.week}.json`);
      }
    } else if (!next.company) {
      openClassic(raw);
      return;
    }
    if (pendingSave.legacyProfile && typeof GoatLegacy !== "undefined")
      GoatLegacy.importProfile(pendingSave.legacyProfile);
    state = next;
    $("loadSaveDialog").close();
    resetView();
  });
}
$("cancelLoadSave").onclick = () => $("loadSaveDialog").close();
$("keepSaveMode").onclick = () => acceptLoadedSave(false);
$("convertSaveMode").onclick = () => acceptLoadedSave(true);
$("loadSaveDialog").oncancel = (event) => {
  if (pendingSave && !pendingSave.imported) event.preventDefault();
};
$("loadSaveDialog").onclose = () => {
  pendingSave = null;
  render();
};
$("import").onchange = async (e) => {
  let f = e.target.files[0];
  if (!f) return;
  try {
    if (f.size > 20e6) throw Error("Save file too large.");
    const raw = await f.text();
    const parsed = JSON.parse(raw);
    const legacyProfile = parsed?.legacyProfile;
    if (parsed) delete parsed.legacyProfile;
    if (!validSave(parsed)) throw Error("This is not a supported Goat Records save.");
    G.migrate(parsed);
    if (!validProductionSave(parsed) || !G.validManagementSave(parsed) || !G.validRoadSave(parsed))
      throw Error("Album production data is invalid.");
    offerLoadedSave(parsed, raw, true);
    if (pendingSave) pendingSave.legacyProfile = legacyProfile;
  } catch (err) {
    $("message").textContent = err.message;
  }
  e.target.value = "";
};
/** Keeps a copy of a stored save that fails the load checks, so a new label never overwrites it unseen. */
function keepRejectedSave() {
  try {
    const raw = localStorage.getItem("side-a-save-v1");
    if (raw) localStorage.setItem("side-a-save-rejected", raw);
  } catch {}
}
let rejectedSave = false;
if (!validSave(state)) {
  rejectedSave = state !== null;
  if (rejectedSave) keepRejectedSave();
  state = G.create();
  startupSave = null;
}
// A classic save waits for the player's choice; this build only runs CEO labels.
if (startupSave && !state.company) {
  classicStartup = state;
  state = G.create();
}
G.migrate(state);
if (!validProductionSave(state) || !G.validManagementSave(state) || !G.validRoadSave(state)) {
  rejectedSave = true;
  keepRejectedSave();
  state = G.migrate(G.create());
  startupSave = null;
}
if (rejectedSave)
  state.news.unshift(
    "Your stored save could not be loaded. A copy was kept in this browser; a new label has started.",
  );
/** Keeps panels and cards below the top bar, whose height changes with the window width. */
function measureShell() {
  const bar = $("hudbar"),
    menu = $("menu");
  if (!bar?.offsetHeight || !document.documentElement?.style) return;
  document.documentElement.style.setProperty("--hud-h", bar.offsetHeight + "px");
  if (menu?.offsetHeight) document.documentElement.style.setProperty("--menu-h", menu.offsetHeight + "px");
}
if (typeof window !== "undefined") {
  window.addEventListener("resize", measureShell);
  window.addEventListener("popstate", (event) => restorePanel(event.state?.goatPanel));
}
refreshClassicBackupButton();
GoatClock.init(state.week === 1 && !state.artists.length && !state.albums.length);
if (classicStartup && typeof $("loadSaveDialog").showModal === "function")
  offerLoadedSave(classicStartup, startupSave, false);
else {
  save();
  restorePanel(panelHistory?.state?.goatPanel);
}
if (
  typeof location !== "undefined" &&
  /^https?:$/.test(location.protocol) &&
  typeof navigator !== "undefined" &&
  navigator.serviceWorker
) {
  navigator.serviceWorker
    .register("sw.js")
    .catch((error) => console.warn("Offline setup unavailable:", error.message));
}
