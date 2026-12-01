// The headquarters lot on the main screen: a cutaway building with rooms on each floor, a
// ground floor with the lobby and recording rooms, and staff and artists who walk between
// rooms. Uses the page globals from app.js and the headquarters helpers in label-ui.js.
"use strict";

const STAFF_SPRITE = ["..dd..", ".dssd.", ".kssk.", "..kk..", ".gwag.", "ggwagg", ".gaag.", ".k..k."];
const ROLE_COLORS = {
  VP: "#3c5a99",
  Marketing: "#e86a8f",
  "Artist Development": "#4caf7a",
  "Public Relations": "#f3a64b",
  Producer: "#7a5ad9",
  "A&R": "#d9534f",
};
/** Rooms a hired role likes to visit when it leaves the front desk. */
const ROLE_VISITS = {
  VP: ["archive", "bar", "merch"],
  Marketing: ["radio", "merch", "bar"],
  "Artist Development": ["academy", "rehearsal", "lounge"],
  "Public Relations": ["radio", "bar", "lounge"],
  Producer: ["mix", "vocal", "writers"],
  "A&R": ["lounge", "rehearsal", "writers"],
};
const TOUR_BUS = [
  "..kkkkkkkkkkkk..",
  ".kaaaaaaaaaaaak.",
  ".kawwkwwkwwkwak.",
  ".kawwkwwkwwkwak.",
  ".kaaaaaaaaaaaaak",
  ".kaaaaaaaaaaaaak",
  ".kkkkkkkkkkkkkkk",
  "...kgk.....kgk..",
];
const TROPHY = [
  "kyyyyyyk",
  "kyyyyyyk",
  ".kyyyyk.",
  "..kyyk..",
  "...yy...",
  "...yy...",
  "..kyyk..",
  ".kkkkkk.",
];

/* ---------------- Building ---------------- */

/** Ground floor widths: the lobby is twice a room; the build slot shows while rooms are left to build. */
const GROUND = { lobby: 2, office: 1, booth: 1, build: 0.7 };
/** Grid size drawn on the lot: the current lot plus the tiles the next rank unlocks. */
function recordingAlbum(artistId) {
  return state.albums.find((p) => !p.released && p.artist === artistId);
}
/** The building: floors of facility tiles above a ground floor, with a stairwell on the left. */

/* ---------------- People ---------------- */

const lotLife = {
  people: new Map(),
  timer: null,
  frame: null,
  watch: null,
  reduced: false,
};
function liveDom() {
  return typeof document.createElement === "function" && typeof window !== "undefined";
}
/** Where everyone should be right now: artists by their work, staff at the front desk. */
/** Steps to get from where a person stands to a spot: along the floor, via the stairwell between floors. */
/** Matches the sprites on the lot to the cast, walking newcomers in and leavers out. */

/* ---------------- Speech bubbles ---------------- */

/**
 * Shows a short speech bubble over a person (by key), over a room (facility id), or over
 * anyone on the lot when neither is given.
 */
function lotSay(text, key, facilityId) {
  if (!lotLife.layer || !liveDom() || !lotLife.frame) return;
  const people = [...lotLife.people.values()].filter((p) => !p.leaving),
    f = facilityId && G.builtFacility(state, facilityId),
    p = f ? null : lotLife.people.get(key) || people[Math.floor(Math.random() * people.length)];
  const bubble = document.createElement("span");
  bubble.className = "bubble";
  bubble.textContent = text;
  if (p) {
    p.el.querySelector(".bubble")?.remove();
    p.el.appendChild(bubble);
  } else {
    bubble.classList.add("floating");
    bubble.style.left = (f ? ((f.x + 0.5) / lotLife.frame.gw) * 100 : 50) + "%";
    bubble.style.top = f ? `calc(${(f.y / lotLife.frame.rows) * 100}% + 26px)` : "8px";
    lotLife.layer.appendChild(bubble);
  }
  setTimeout(() => bubble.remove(), 3800);
}
function artistKeyForAlbum(title) {
  const p = [...state.albums].reverse().find((x) => x.title === title);
  return p ? "a" + p.artist : null;
}
/** Turns fresh news lines into bubbles: releases, chart milestones, new themes, rank-ups and arrivals. */
function watchNews() {
  const w = lotLife.watch,
    rankUps = (state.rankUps || []).length;
  if (!w || w.state !== state) {
    lotLife.watch = {
      state,
      seen: new Set(state.news.slice(0, 60)),
      rankUps,
      staff: new Set(state.staff),
      artists: new Set(state.artists.map((a) => a.id)),
    };
    return;
  }
  const fresh = [];
  for (const n of state.news.slice(0, 25)) {
    if (w.seen.has(n)) break;
    fresh.push(n);
  }
  fresh.forEach((n) => w.seen.add(n));
  const says = [];
  for (const line of fresh.reverse()) {
    const text = line.replace(/^W\d+: /, "");
    let m;
    if ((m = text.match(/^(.+) released: (\d+)\/100( · HIT)?/)))
      says.push([m[3] ? "A hit record!" : `“${m[1]}” is out!`, artistKeyForAlbum(m[1])]);
    else if ((m = text.match(/^(.+): (NUMBER ONE!|TOP (\d+) BREAKTHROUGH)/)))
      says.push([m[3] ? `Top ${m[3]}!` : "Number one!", artistKeyForAlbum(m[1])]);
    else if ((m = text.match(/^New album theme discovered \([^)]*\): (.+)\.$/)))
      says.push([`New theme: ${m[1]}!`, null, G.builtFacility(state, "writers") ? "writers" : null]);
    else if ((m = text.match(/^(.+) built at headquarters\.$/))) {
      const def = G.FACILITIES.find((f) => f.name === m[1]);
      if (def) says.push(["Grand opening!", null, def.id]);
    } else if ((m = text.match(/^(.+) upgraded to level (\d)\.$/))) {
      const def = G.FACILITIES.find((f) => f.name === m[1]);
      if (def) says.push([`Level ${m[2]}!`, null, def.id]);
    }
  }
  if (rankUps > w.rankUps) {
    const r = state.rankUps[state.rankUps.length - 1];
    says.push([`Rank up! ${G.RANKS[r.rank - 1]?.name || ""}!`, null]);
  }
  for (const r of state.staff) if (!w.staff.has(r)) says.push(["Reporting for work!", "s" + r]);
  for (const a of state.artists) if (!w.artists.has(a.id)) says.push(["Let’s make records!", "a" + a.id]);
  w.rankUps = rankUps;
  w.staff = new Set(state.staff);
  w.artists = new Set(state.artists.map((a) => a.id));
  says
    .slice(0, 4)
    .forEach(([text, key, room], i) =>
      i ? setTimeout(() => lotSay(text, key, room), i * 1100) : lotSay(text, key, room),
    );
}

/* ---------------- Render ---------------- */

const lotCache = {};
/** Sets innerHTML only when it changed, so hover states and focus survive clock ticks. */
function paintLot(id, html) {
  if (lotCache[id] === html && $(id).innerHTML) return;
  lotCache[id] = html;
  $(id).innerHTML = html;
}
/** The sky behind the street (T101): drawn again only when the time of day or the phase changes. */
let skyKey = "";
function paintSky(time) {
  const el = document.querySelector?.("#scene .sky"),
    phase = state.company.phase || 1,
    era = G.currentEra?.(state)?.id || "tapes",
    key = `${time}:${phase}:${era}`;
  // The era sets the street's colours and the billboard over the skyline (T102).
  if (document.body?.dataset) document.body.dataset.era = era;
  if (!el || (skyKey === key && el.querySelector?.(".sky-art"))) return;
  skyKey = key;
  el.innerHTML = GoatArt.sky({ time, lit: 0.08 + phase * 0.05, look: G.ERA_LOOKS?.[era] || {} });
}
/** CEO runs draw the street instead of the classic lot. */
function renderStreet() {
  const lot = $("lot"),
    left = lot.scrollLeft || 0;
  $("scene").classList?.toggle("street-scene", true);
  if ($("scene").dataset) {
    $("scene").dataset.phase = String(state.company.phase);
    // Weekdays play out in daylight; from day 5 the street is lit for the night.
    $("scene").dataset.time = GoatClock.day() >= 5 ? "night" : "day";
  }
  paintSky($("scene").dataset?.time || "day");
  document.body?.classList.toggle("ceo-run", true);
  lot.classList?.toggle("street-mode", true);
  if (lot.setAttribute) {
    lot.setAttribute("tabindex", "0");
    lot.setAttribute("aria-label", "The street. Drag, scroll or use the arrow keys to look along it.");
  }
  if (lotLife.people.size) GoatLot.reset();
  paintLot("lotRoof", "");
  paintLot("lot", GoatStreet.html());
  lot.scrollLeft = left;
  paintLot("lotGround", `<div class="street">${GoatStreet.minimap()}${GoatUI.html("lotDecor")}</div>`);
  paintLot("lotTown", GoatPlaces.town());
  $("lotPopover").hidden = true;
  GoatStreet.input();
  GoatPhone.paint();
  if (liveDom()) watchNews();
}
const GoatLot = {
  render() {
    renderStreet();
  },
  say: lotSay,
  /** Forgets the people on the lot, for a new or loaded label. */
  reset() {
    for (const p of lotLife.people.values()) p.el.remove();
    lotLife.people.clear();
    lotLife.frame = null;
    lotLife.watch = null;
  },
};
