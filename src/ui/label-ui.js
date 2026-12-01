// Headquarters, label rank and album theme screens. Uses the page globals set up in app.js
// (G, state, esc, money, disable, blocked) at render time. The lot itself is drawn by lot.js.
"use strict";

/** Selected lot tile ("x,y") and the facility being moved, shared with the lot on the main screen. */
const hqView = { selected: null, moving: null };

/** Renders a pixel map as a crisp SVG. Each character is one pixel; "." is transparent. */
function pixelSvg(map, accent, size = 40, label = "") {
  const colors = { ...G.PALETTE, a: accent };
  let rects = "";
  map.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const c = row[x];
      let run = 1;
      while (row[x + run] === c) run++;
      if (c !== "." && colors[c])
        rects += `<rect x="${x}" y="${y}" width="${run}" height="1" fill="${colors[c]}"/>`;
      x += run;
    }
  });
  const w = map[0].length,
    h = map.length;
  return `<svg class="pixel" viewBox="0 0 ${w} ${h}" width="${size}" height="${Math.round((size * h) / w)}" shape-rendering="crispEdges" ${label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"'}>${rects}</svg>`;
}
function facilityDef(id) {
  return G.FACILITIES.find((f) => f.id === id);
}

/* ---------------- Rank ---------------- */

function rankPanel() {
  // The company phase is the ladder, shown in the company panel.
  return `<article class="card rank-card"><div><span class="tag">PHASE ${state.company.phase} / ${G.PHASES.length}</span><h2>${esc(G.companyPhase(state).name)}</h2><p>Roster ${G.slots(state)} · ${G.themeSlots(state) === 1 ? "one theme" : "two themes"} per album.</p><button data-tab="company">Goals for the next phase</button></div></article>`;
}

/* ---------------- Headquarters ---------------- */

function synergyText(p) {
  const areas = ["Identity", "Songwriting", "Performance", "Sound", "Reach"],
    out = Object.entries(p.stages || {}).map(([i, v]) => `${areas[i]} +${v}`);
  if (p.incomeBonus) out.push(`takings +${Math.round(p.incomeBonus * 100)}%`);
  if (p.discovery) out.push(`theme finds +${Math.round(p.discovery * 100)}%`);
  if (p.trainingDiscount) out.push(`development fees −${Math.round(p.trainingDiscount * 100)}%`);
  return out.join(", ");
}
/** CEO runs: the company's facility floors by building, with levels, upkeep and pairings. */
function companyHeadquarters() {
  const floors = G.allFloors(state).filter((f) => f.floor.type !== "room"),
    active = G.activeSynergies(state),
    cap = G.floorLevelCap(state),
    building = (id) => G.BUILDINGS.find((b) => b.id === id)?.name || id;
  const rows = floors
    .map(({ building: b, index, floor }) => {
      const def = facilityDef(floor.type);
      return `<div class="build-option facility-row" style="--accent:${def.accent}">${pixelSvg(def.icon, def.accent, 30)}<div><b>${esc(def.name)}</b> <span class="tag">LEVEL ${floor.level} / ${G.FLOOR_LEVELS.max}</span><small>${esc(building(b))}, floor ${index + 1} · ${money(def.upkeep * floor.level)}/week${floor.renovating ? ` · renovating to level ${floor.renovating.to}` : ""}</small></div><button data-tab="floor:${b}:${index}">Open</button></div>`;
    })
    .join("");
  const pairs = active
    .map(
      (p) => `<li class="met"><span>✓</span><b>${esc(p.name)}</b><small>${esc(synergyText(p))}</small></li>`,
    )
    .join("");
  return `${rankPanel()}<div class="sectionhead"><h2>Facilities</h2><span class="muted">${floors.length} floor${floors.length === 1 ? "" : "s"} · levels up to ${cap} at this phase</span></div><p class="muted">Facilities are floors in your buildings on the street. Tap a building to add a floor, or a floor to upgrade it. A floor directly above or below, or on the same floor next door, can pair up for an extra bonus.</p><div class="build-list facility-list">${rows || '<div class="empty">No facility floors yet. Add one from a building on the street.</div>'}</div>${pairs ? `<h2>Pairings in effect</h2><ul class="rank-checks">${pairs}</ul>` : ""}`;
}
/** Facility list: what is built, what can be built, pairings and the rank ladder. */
function headquarters() {
  return companyHeadquarters();
}

/* ---------------- Album themes ---------------- */

function themeFields() {
  const opts = (none) =>
    (none ? '<option value="">None</option>' : "") +
    [...state.themes]
      .sort()
      .map((t) => `<option>${esc(t)}</option>`)
      .join("");
  return `<label>Album theme<select id="theme1" data-album-field>${opts(false)}</select></label>${
    G.themeSlots(state) > 1
      ? `<label>Second theme (optional)<select id="theme2" data-album-field>${opts(true)}</select></label>`
      : ""
  }`;
}
function selectedThemes() {
  const t = [$("theme1")?.value, $("theme2")?.value].filter(Boolean);
  return [...new Set(t)];
}
function comboQuote(genre, themes) {
  if (!themes.length) return "";
  const c = G.comboInfo(state, genre, themes),
    name = `${esc(genre)} × ${themes.map(esc).join(" + ")}`;
  if (!c.known)
    return `<p class="combo-line"><b>New combo · ${name}</b><br>Its fit is revealed when recording starts. Fit adds to Identity, Songwriting and Fan response.</p>`;
  return `<p class="combo-line fit-${c.fit.name.toLowerCase()}"><b>${name} · ${c.fit.name} fit (${c.fit.points >= 0 ? "+" : ""}${c.fit.points})</b><br>Combo level ${c.level}/${G.FIT.maxLevel}: +${c.level - 1} to every stage.${c.recent ? ` Released ${c.recent} time(s) in the last ${G.FIT.freshnessWindow} weeks: Reach −${Math.min(G.FIT.freshnessCap, c.recent * G.FIT.freshnessPenalty)}.` : ""}</p>`;
}
function comboNotebook() {
  const themes = [...state.themes].sort(),
    pairs = Object.entries(state.combos).filter(([, c]) => c.themes.length > 1);
  const cell = (g, t) => {
    const c = state.combos[g + " · " + t];
    if (!c) return '<td class="unknown">?</td>';
    const f = G.comboFit(g, [t]);
    return `<td class="fit-${f.name.toLowerCase()}" title="${esc(g)} × ${esc(t)}: ${c.releases} release(s)">${f.name}${c.releases ? `<small> ×${c.releases}</small>` : ""}</td>`;
  };
  return `<h2>Combo notebook</h2><p class="muted">${themes.length} of ${G.THEMES.length} themes discovered. Record a genre and theme together to learn their fit. A question mark is a combo you have not tried yet. New themes come from development sessions, finished tours, the Writers' Room and rank-ups.</p><div class="notebook"><table><thead><tr><th>Theme</th>${G.GENRES.map((g) => `<th>${esc(g)}</th>`).join("")}</tr></thead><tbody>${themes
    .map((t) => `<tr><th>${esc(t)}</th>${G.GENRES.map((g) => cell(g, t)).join("")}</tr>`)
    .join("")}</tbody></table></div>${
    pairs.length
      ? `<p class="muted">Paired themes: ${pairs
          .map(
            ([k, c]) =>
              `${esc(k)} (${G.comboFit(c.genre, c.themes).name}, ${c.releases} release${c.releases === 1 ? "" : "s"})`,
          )
          .join(" · ")}</p>`
      : ""
  }`;
}

GoatUI.registerPanel({ id: "hq", label: "Headquarters", order: 15, render: headquarters });
GoatUI.albumForm.push({
  fields: themeFields,
  read: () => ({ themes: selectedThemes() }),
  quote: (plan) => comboQuote(plan.genre, plan.themes || []),
});
GoatUI.studioSections.push({ render: comboNotebook });
