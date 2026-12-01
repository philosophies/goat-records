// Vector art for CEO runs (T100): people and floor icons drawn as crisp SVG at any size, in place of
// the 6×8 and 10×10 pixel maps. Each person's look is fixed by who they are: skin, hair and build
// come from their id, clothes from their genre or role. Classic play keeps its own pixel art.
"use strict";

const GoatArt = (() => {
  const INK = "#18171f";
  const SKINS = ["#f1c9a5", "#e0ac84", "#c68b62", "#a56c45", "#7d4f31", "#5a3622"];
  const HAIRS = ["#16120f", "#3b2618", "#6b4126", "#a8743d", "#d8b56a", "#b8b2a8"];
  const STYLES = ["short", "afro", "long", "bun", "shaved", "curls"];

  /** A small stable number from a string or number, for picking looks. */
  function hash(v) {
    let h = 2166136261;
    for (const ch of String(v)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    return h >>> 0;
  }
  /** A color made darker (k below 1) or lighter (k above 1). */
  function shade(hex, k) {
    const n = parseInt(String(hex).replace("#", "").padEnd(6, "0").slice(0, 6), 16);
    const c = [n >> 16, (n >> 8) & 255, n & 255].map((x) =>
      Math.max(0, Math.min(255, Math.round(k < 1 ? x * k : x + (255 - x) * (k - 1)))),
    );
    return "#" + c.map((x) => x.toString(16).padStart(2, "0")).join("");
  }
  const svg = (w, h, size, body, label, cls = "art") =>
    `<svg class="${cls}" viewBox="0 0 ${w} ${h}" width="${size}" height="${Math.round((size * h) / w)}" ${
      label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"'
    }>${body}</svg>`;

  // ---------------- People ----------------
  function hair(style, color, skin) {
    switch (style) {
      case "afro":
        return `<circle cx="16" cy="9" r="8.6" fill="${color}"/>`;
      case "long":
        return `<path d="M7.5 10c0-5 3.6-7.6 8.5-7.6S24.5 5 24.5 10v9h-3v-7H10.5v7h-3z" fill="${color}"/>`;
      case "bun":
        return `<circle cx="16" cy="2.6" r="2.8" fill="${color}"/><path d="M8.4 10c0-4.4 3.4-6.8 7.6-6.8s7.6 2.4 7.6 6.8c-2-2.4-4.6-3.4-7.6-3.4S10.4 7.6 8.4 10z" fill="${color}"/>`;
      case "shaved":
        return `<path d="M9 9c.6-3.8 3.4-5.6 7-5.6s6.4 1.8 7 5.6c-2-1.6-4.4-2.2-7-2.2S11 7.4 9 9z" fill="${color}" opacity=".55"/>`;
      case "curls":
        return `<g fill="${color}"><circle cx="10.5" cy="6.5" r="3"/><circle cx="15" cy="4.4" r="3.2"/><circle cx="19.8" cy="5" r="3"/><circle cx="22.4" cy="8.8" r="2.4"/><circle cx="9" cy="10" r="2.2"/></g>`;
      default:
        return `<path d="M8.4 10.4c0-4.6 3.4-7.2 7.6-7.2s7.6 2.6 7.6 7.2c-1.6-2.2-4.4-3.2-7.6-3.2s-6 1-7.6 3.2z" fill="${color}"/>`;
    }
  }
  /** What someone wears on top: a genre's look for an artist, a suit for staff and directors. */
  function outfit(kind, genre, accent) {
    const dark = shade(accent, 0.62);
    if (kind === "staff" || kind === "director") {
      const suit = kind === "director" ? "#2b2a33" : "#3a3f4b";
      return {
        torso: `<path d="M8 21.5c0-2.6 2-4.4 4.6-4.4h6.8c2.6 0 4.6 1.8 4.6 4.4V33H8z" fill="${suit}"/><path d="M13 17.1 16 23l3-5.9z" fill="#efe9da"/><path d="M15.2 19.4h1.6l.8 7.8-1.6 1.8-1.6-1.8z" fill="${kind === "director" ? "#e3b23c" : accent}"/><path d="M13 17.1 16 23l-4.2-3.6zM19 17.1 16 23l4.2-3.6z" fill="${shade(suit, 1.35)}"/>`,
        arms: suit,
        legs: shade(suit, 0.8),
      };
    }
    const jacket = genre === "Rock" ? "#1f1c22" : genre === "Sacred" ? accent : null;
    let torso = `<path d="M8 21.5c0-2.6 2-4.4 4.6-4.4h6.8c2.6 0 4.6 1.8 4.6 4.4V33H8z" fill="${accent}"/><path d="M19.5 17.1c2.6 0 4.5 1.8 4.5 4.4V33h-3.4z" fill="${dark}"/>`;
    if (jacket && genre === "Rock")
      torso += `<path d="M8 21.5c0-2.6 2-4.4 4.6-4.4h.8L15 33H8zM24 21.5c0-2.6-2-4.4-4.6-4.4h-.8L17 33h7z" fill="${jacket}"/><path d="M13.4 17.1 15 26M18.6 17.1 17 26" stroke="#8a8a96" stroke-width=".6"/>`;
    if (genre === "Sacred")
      torso += `<path d="M8 30h16v7H8z" fill="${dark}"/><path d="M13.6 17.1h4.8L16 20z" fill="#efe9da"/>`;
    if (genre === "Rap")
      torso += `<path d="M12.4 17.4c.4 3.6 2 5.4 3.6 5.4s3.2-1.8 3.6-5.4" fill="none" stroke="#e3b23c" stroke-width="1.1"/><circle cx="16" cy="23.2" r="1.3" fill="#e3b23c"/>`;
    return {
      torso,
      arms: genre === "Rock" ? "#1f1c22" : shade(accent, 0.85),
      legs: genre === "Country" ? "#3d5a80" : "#2a2731",
    };
  }
  function headwear(kind, genre, accent) {
    if (kind !== "artist") return "";
    if (genre === "Country")
      return `<path d="M5.5 8.6c3-1 6.6-1.4 10.5-1.4s7.5.4 10.5 1.4c-1.4 1.2-3.2 1.6-5 1.6H10.5c-1.8 0-3.6-.4-5-1.6z" fill="#8a5a2b"/><path d="M10.4 8.4c.2-3.4 2.4-5.6 5.6-5.6s5.4 2.2 5.6 5.6z" fill="#a36b35"/><path d="M10.6 7.2h10.8" stroke="${accent}" stroke-width="1.1"/>`;
    if (genre === "Rap")
      return `<path d="M8.6 9.6c0-4.2 3.2-6.8 7.4-6.8s7.4 2.6 7.4 6.8z" fill="${accent}"/><path d="M5.6 9.6h7v1.6h-7z" fill="${shade(accent, 0.6)}"/>`;
    if (genre === "R&B")
      return `<path d="M10.2 11.2h4.8v2.4h-4.8zM17 11.2h4.8v2.4H17zM15 12h2" fill="${INK}" stroke="${INK}" stroke-width=".6"/><circle cx="8.2" cy="14.6" r="1.3" fill="none" stroke="#e3b23c" stroke-width=".7"/><circle cx="23.8" cy="14.6" r="1.3" fill="none" stroke="#e3b23c" stroke-width=".7"/>`;
    return "";
  }
  /**
   * A person, standing. kind: "artist", "staff" or "director"; id fixes skin, hair and build;
   * genre (artists) picks the clothes; accent is the main clothing color.
   */
  function person({
    kind = "artist",
    id = 0,
    genre = "Pop",
    accent = "#c0392b",
    size = 32,
    label = "",
  } = {}) {
    const h = hash(`${kind}:${id}`),
      skin = SKINS[h % SKINS.length],
      style =
        kind === "artist"
          ? STYLES[(h >>> 4) % STYLES.length]
          : ["short", "shaved", "bun", "short"][(h >>> 4) % 4],
      hairColor =
        genre === "Pop" && kind === "artist" && (h >>> 9) % 2
          ? shade(accent, 1.25)
          : HAIRS[(h >>> 7) % HAIRS.length],
      look = outfit(kind, genre, accent),
      hatted = kind === "artist" && (genre === "Country" || genre === "Rap"),
      body = `<ellipse cx="16" cy="50.6" rx="9" ry="1.6" fill="#000" opacity=".25"/>
<path d="M10.6 32.6h4.6v15.2h-4.6zM16.8 32.6h4.6v15.2h-4.6z" fill="${look.legs}"/>
<path d="M9.4 47.2h6.2v3.2H8.6c0-1.8.2-3.2.8-3.2zM16.4 47.2h6.2c.6 0 .8 1.4.8 3.2h-7z" fill="${INK}"/>
<path d="M5.6 21.4c0-2 1.2-3.4 2.8-3.4l.6 13.4H6.2c-.6 0-.6-.4-.6-1zM26.4 21.4c0-2-1.2-3.4-2.8-3.4l-.6 13.4h2.8c.6 0 .6-.4.6-1z" fill="${look.arms}"/>
<circle cx="7.6" cy="32.4" r="1.7" fill="${skin}"/><circle cx="24.4" cy="32.4" r="1.7" fill="${skin}"/>
${look.torso}
<path d="M14 15h4v3h-4z" fill="${shade(skin, 0.88)}"/>
${style === "long" && !hatted ? hair(style, hairColor, skin) : ""}
<ellipse cx="16" cy="11" rx="6.4" ry="7" fill="${skin}"/>
<ellipse cx="9.6" cy="12" rx="1.1" ry="1.6" fill="${shade(skin, 0.9)}"/><ellipse cx="22.4" cy="12" rx="1.1" ry="1.6" fill="${shade(skin, 0.9)}"/>
${hatted ? "" : style === "long" ? `<path d="M9.6 9.6c0-3.6 2.8-6 6.4-6s6.4 2.4 6.4 6c-1.4-1.6-3.8-2.4-6.4-2.4s-5 .8-6.4 2.4z" fill="${hairColor}"/>` : hair(style, hairColor, skin)}
<circle cx="13.6" cy="12.2" r=".85" fill="${INK}"/><circle cx="18.4" cy="12.2" r=".85" fill="${INK}"/>
<path d="M14.6 15.2c.9.6 1.9.6 2.8 0" fill="none" stroke="${shade(skin, 0.6)}" stroke-width=".7" stroke-linecap="round"/>
${headwear(kind, genre, accent)}`;
    return svg(32, 52, size, body, label, "art person-art");
  }

  // ---------------- Floor icons ----------------
  const ICONS = {
    writers: (a) =>
      `<rect x="6" y="5" width="17" height="22" rx="1.5" fill="#efe9da" stroke="${INK}" stroke-width="1.6"/><path d="M6 5h3v22H6z" fill="${a}"/><path d="M12 10h8M12 14h8M12 18h6" stroke="${shade(a, 0.55)}" stroke-width="1.3"/><path d="m20 25 7-12 2.4 1.4-7 12-3 1.2z" fill="${a}" stroke="${INK}" stroke-width="1.2"/>`,
    vocal: (a) =>
      `<rect x="11" y="3.5" width="10" height="15" rx="5" fill="${a}" stroke="${INK}" stroke-width="1.6"/><path d="M12 8h8M12 11h8M12 14h8" stroke="${shade(a, 0.55)}" stroke-width=".9"/><path d="M8 14c0 5 3.6 8 8 8s8-3 8-8" fill="none" stroke="${INK}" stroke-width="1.6"/><path d="M16 22v5M11 28h10" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>`,
    lounge: (a) =>
      `<path d="M5 14c0-2 1.4-3.4 3.4-3.4h15.2c2 0 3.4 1.4 3.4 3.4v4H5z" fill="${shade(a, 0.8)}" stroke="${INK}" stroke-width="1.4"/><rect x="3" y="16" width="26" height="8" rx="2.5" fill="${a}" stroke="${INK}" stroke-width="1.6"/><path d="M6 24v4M26 24v4" stroke="${INK}" stroke-width="2"/><path d="M16 16v7" stroke="${shade(a, 0.6)}" stroke-width="1"/>`,
    mix: (a) =>
      `<rect x="3" y="7" width="26" height="18" rx="2" fill="#2b2a33" stroke="${INK}" stroke-width="1.6"/><path d="M8 11v10M13 11v10M18 11v10M23 11v10" stroke="#6b6a76" stroke-width="1.4"/><rect x="6.5" y="13" width="3" height="3" rx=".6" fill="${a}"/><rect x="11.5" y="16" width="3" height="3" rx=".6" fill="${a}"/><rect x="16.5" y="12" width="3" height="3" rx=".6" fill="${a}"/><rect x="21.5" y="17" width="3" height="3" rx=".6" fill="${a}"/>`,
    merch: (a) =>
      `<path d="M11 5 5 8.5l2.6 5.2L10 12.6V27h12V12.6l2.4 1.1L27 8.5 21 5c-.8 1.8-2.6 3-5 3s-4.2-1.2-5-3z" fill="${a}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/><circle cx="16" cy="17" r="3.4" fill="#efe9da"/><path d="m14.6 17 1 1 2-2.2" fill="none" stroke="${INK}" stroke-width="1"/>`,
    rehearsal: (a) =>
      `<ellipse cx="16" cy="12" rx="11" ry="4" fill="#efe9da" stroke="${INK}" stroke-width="1.6"/><path d="M5 12v10c0 2.2 5 4 11 4s11-1.8 11-4V12c0 2.2-5 4-11 4S5 14.2 5 12z" fill="${a}" stroke="${INK}" stroke-width="1.6"/><path d="m8 17 4 7M14 18l-2 7M18 18l2 7M24 17l-4 7" stroke="${shade(a, 0.55)}" stroke-width="1"/><path d="m21 3-4 8M26 4l-6 7" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>`,
    radio: (a) =>
      `<path d="M16 9 10 29M16 9l6 20M12.2 22h7.6M13.6 16.6h4.8" stroke="${INK}" stroke-width="1.6" fill="none"/><circle cx="16" cy="8" r="2.6" fill="${a}" stroke="${INK}" stroke-width="1.4"/><path d="M10 4.4a8 8 0 0 0 0 7.2M22 4.4a8 8 0 0 1 0 7.2M6.6 2a12.5 12.5 0 0 0 0 12M25.4 2a12.5 12.5 0 0 1 0 12" fill="none" stroke="${a}" stroke-width="1.5" stroke-linecap="round"/>`,
    bar: (a) =>
      `<path d="M6 6h20L16 18z" fill="${a}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/><path d="M8.6 8.6h14.8" stroke="#efe9da" stroke-width="1.2" opacity=".7"/><path d="M16 18v8M11 27h10" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/><circle cx="21.5" cy="5" r="2.4" fill="#d9534f" stroke="${INK}" stroke-width="1"/>`,
    archive: (a) =>
      `<rect x="4" y="15" width="24" height="13" rx="1" fill="#8c5a3c" stroke="${INK}" stroke-width="1.6"/><path d="M4 20h24" stroke="${INK}" stroke-width="1"/><circle cx="12" cy="12" r="8" fill="${INK}"/><circle cx="12" cy="12" r="5" fill="none" stroke="#3a3944" stroke-width=".8"/><circle cx="12" cy="12" r="2.4" fill="${a}"/><circle cx="21.5" cy="12.5" r="6.5" fill="${INK}"/><circle cx="21.5" cy="12.5" r="2" fill="#efe9da"/>`,
    academy: (a) =>
      `<path d="M2 12 16 6l14 6-14 6z" fill="${a}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/><path d="M8 15v6c0 2 3.6 3.6 8 3.6s8-1.6 8-3.6v-6l-8 3.4z" fill="${shade(a, 0.7)}" stroke="${INK}" stroke-width="1.4"/><path d="M27 13.4V21" stroke="${INK}" stroke-width="1.4"/><circle cx="27" cy="22.4" r="1.6" fill="#e3b23c" stroke="${INK}" stroke-width=".8"/>`,
  };
  /** A floor's icon as vector art; falls back to its pixel map for a floor without one. */
  function floorIcon(def, size = 28, label = "") {
    const draw = ICONS[def.id];
    if (!draw) return pixelSvg(def.icon, def.accent, size, label);
    return svg(32, 32, size, draw(def.accent), label, "art floor-icon");
  }

  // ---------------- The street's own places ----------------
  const TOWN = {
    billboard: [
      48,
      40,
      (a) =>
        `<path d="M12 26v13M36 26v13" stroke="${INK}" stroke-width="2.4"/><rect x="2" y="2" width="44" height="25" rx="1.5" fill="#efe9da" stroke="${INK}" stroke-width="2"/><rect x="2" y="2" width="44" height="5" fill="${a}"/><path d="M9 23v-6M15 23v-9M21 23v-4M27 23v-11M33 23v-7M39 23v-13" stroke="${shade(a, 0.7)}" stroke-width="3.4"/>`,
    ],
    newsstand: [
      40,
      40,
      (a) =>
        `<rect x="5" y="14" width="30" height="24" fill="#3a3944" stroke="${INK}" stroke-width="1.8"/><path d="M3 14 7 5h26l4 9z" fill="${a}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/><path d="M11 5 9 14M17 5l-1 9M23 5l1 9M29 5l2 9" stroke="#efe9da" stroke-width="2.4"/><rect x="9" y="18" width="9" height="12" fill="#efe9da"/><rect x="21" y="18" width="10" height="12" fill="#f3d25b"/><path d="M10.5 21h6M10.5 24h6M10.5 27h4M22.5 21h7M22.5 24h7" stroke="${INK}" stroke-width="1"/>`,
    ],
    trophies: [
      36,
      40,
      (a) =>
        `<path d="M9 4h18v9c0 6-4 10-9 10s-9-4-9-10z" fill="${a}" stroke="${INK}" stroke-width="1.8"/><path d="M9 7H4c0 5 2 8 6 8M27 7h5c0 5-2 8-6 8" fill="none" stroke="${INK}" stroke-width="1.8"/><path d="M15 23h6v6h-6z" fill="${shade(a, 0.75)}"/><rect x="10" y="29" width="16" height="7" rx="1" fill="#2b2a33" stroke="${INK}" stroke-width="1.6"/><path d="M13 8c0 4 1 7 3 9" stroke="#fff6c9" stroke-width="1.4" fill="none" opacity=".8"/>`,
    ],
    bus: [
      64,
      30,
      (a) =>
        `<path d="M3 6c0-2 1.6-3.6 3.6-3.6h46c4.4 0 8.4 6 8.4 12V22H3z" fill="${a}" stroke="${INK}" stroke-width="1.8"/><path d="M3 15h58" stroke="${shade(a, 0.6)}" stroke-width="2"/><rect x="7" y="5.6" width="9" height="6.4" fill="#bfe3f2" stroke="${INK}" stroke-width="1"/><rect x="19" y="5.6" width="9" height="6.4" fill="#bfe3f2" stroke="${INK}" stroke-width="1"/><rect x="31" y="5.6" width="9" height="6.4" fill="#bfe3f2" stroke="${INK}" stroke-width="1"/><path d="M45 5.6h8c2.4 0 4.6 3 5 6.4H45z" fill="#bfe3f2" stroke="${INK}" stroke-width="1"/><circle cx="14" cy="23" r="4.6" fill="${INK}"/><circle cx="14" cy="23" r="1.8" fill="#8a8a96"/><circle cx="49" cy="23" r="4.6" fill="${INK}"/><circle cx="49" cy="23" r="1.8" fill="#8a8a96"/><text x="24" y="20.6" font-size="4.6" font-family="Verdana, sans-serif" font-weight="700" fill="#efe9da">ON TOUR</text>`,
    ],
    street: [
      36,
      40,
      (a) =>
        `<path d="M18 4v34" stroke="${INK}" stroke-width="2.6"/><path d="M4 8h22l5 4-5 4H4z" fill="${a}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/><path d="M32 19H10l-5 4 5 4h22z" fill="#efe9da" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/><path d="M8 12h14M12 23h16" stroke="${INK}" stroke-width="1.2"/>`,
    ],
  };
  /** One of the street's places (billboard, newsstand, trophy case, tour bus, the road out of town). */
  function townIcon(id, accent, width) {
    const t = TOWN[id];
    return t ? svg(t[0], t[1], width, t[2](accent), "", "art town-icon") : "";
  }

  // ---------------- The sky over the street (T101) ----------------
  /** Pseudo-random numbers from a seed, the same every time, so the skyline never moves. */
  function seq(seed) {
    let x = hash(seed) || 1;
    return () =>
      ((x = Math.imul(x ^ (x >>> 15), 2246822507) ^ Math.imul(x ^ (x >>> 13), 3266489909)) >>> 0) /
      4294967296;
  }
  /**
   * The backdrop behind the street: sky, sun or moon and stars, clouds, hills with radio masts and
   * a city skyline whose windows light up at night (more of them as the company grows).
   * look: colours for day and night (T102 gives each era its own).
   */
  function sky({ time = "day", lit = 0.4, look = {} } = {}) {
    const night = time === "night",
      c = { ...SKY_LOOK[night ? "night" : "day"], ...(look[night ? "night" : "day"] || {}) },
      r = seq("skyline");
    let towers = "",
      windows = "";
    for (let x = -20; x < 1220;) {
      const w = 34 + Math.round(r() * 60),
        h = 70 + Math.round(r() * 170),
        top = 560 - h;
      towers += `<rect x="${x}" y="${top}" width="${w}" height="${h}" />`;
      if (r() < 0.25) towers += `<rect x="${x + w / 2 - 1}" y="${top - 18}" width="2" height="18" />`;
      else if (r() < 0.3) towers += `<path d="M${x + 4} ${top}l${w / 2 - 4} -14l${w / 2 - 4} 14z" />`;
      if (night)
        for (let wy = top + 10; wy < 548; wy += 12)
          for (let wx = x + 5; wx < x + w - 6; wx += 9)
            if (r() < lit) windows += `<rect x="${wx}" y="${wy}" width="3" height="4" />`;
      if (!night)
        for (let wy = top + 12; wy < 548; wy += 16)
          windows += `<rect x="${x + 4}" y="${wy}" width="${w - 8}" height="2" />`;
      if (false)
        for (let wy = top + 10; wy < 548; wy += 12)
          for (let wx = x + 5; wx < x + w - 6; wx += 9)
            if (r() < lit) windows += `<rect x="${wx}" y="${wy}" width="3" height="4" />`;
      x += w + 4 + Math.round(r() * 18);
    }
    const stars = night
      ? Array.from(
          { length: 70 },
          () =>
            `<circle cx="${Math.round(r() * 1200)}" cy="${Math.round(r() * 330)}" r="${(0.6 + r() * 1.2).toFixed(1)}"/>`,
        ).join("")
      : "";
    const cloud = (x, y, k) =>
      `<g class="sky-cloud" style="--x:${x}px" transform="translate(${x} ${y}) scale(${k})"><ellipse cx="0" cy="10" rx="58" ry="14"/><ellipse cx="-22" cy="2" rx="26" ry="18"/><ellipse cx="14" cy="-4" rx="32" ry="24"/><ellipse cx="44" cy="6" rx="22" ry="14"/></g>`;
    return `<svg class="sky-art" viewBox="0 0 1200 600" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
<defs><linearGradient id="skyFill" x1="0" y1="0" x2="0" y2="1">${c.sky.map((col, i) => `<stop offset="${i / (c.sky.length - 1)}" stop-color="${col}"/>`).join("")}</linearGradient>
<radialGradient id="sunGlow"><stop offset="0" stop-color="${c.glow}" stop-opacity=".6"/><stop offset="1" stop-color="${c.glow}" stop-opacity="0"/></radialGradient>
<linearGradient id="haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.sky.at(-1)}" stop-opacity="0"/><stop offset="1" stop-color="${c.sky.at(-1)}" stop-opacity="${night ? 0.35 : 0.55}"/></linearGradient>
<mask id="moonCut"><circle cx="980" cy="110" r="30" fill="#fff"/><circle cx="994" cy="102" r="27" fill="#000"/></mask></defs>
<rect width="1200" height="600" fill="url(#skyFill)"/>
<g fill="#fff">${stars}</g>
<circle cx="980" cy="${night ? 110 : 150}" r="${night ? 80 : 120}" fill="url(#sunGlow)"/>
${night ? `<circle cx="980" cy="110" r="30" fill="${c.sun}" mask="url(#moonCut)"/>` : `<circle cx="980" cy="150" r="42" fill="${c.sun}"/>`}
<g fill="${c.cloud}" opacity="${night ? 0.14 : 0.85}">${cloud(180, 110, 1)}${cloud(620, 70, 0.7)}${cloud(1040, 260, 0.55)}</g>
<path d="M0 500 C120 430 220 450 330 410 S560 380 700 430 S960 380 1200 440 V600 H0z" fill="${c.hills[0]}"/>
<path d="M300 413v-46M298 367h4M840 404v-56M838 348h4" stroke="${c.hills[0]}" stroke-width="3"/>
${night ? `<circle cx="300" cy="364" r="3" fill="#ff4a4a" class="mast-light"/><circle cx="840" cy="345" r="3" fill="#ff4a4a" class="mast-light"/>` : ""}
<path d="M0 520 C160 480 300 500 460 470 S760 470 900 490 S1100 470 1200 485 V600 H0z" fill="${c.hills[1]}"/>
<g fill="${c.towers}">${towers}</g>
<g fill="${night ? c.windows : "#ffffff"}" opacity="${night ? 0.75 : 0.18}">${windows}</g>
${look.ad ? skyAd(look.ad, look.neon || "#ff5a8a", night) : ""}
<rect y="380" width="1200" height="180" fill="url(#haze)"/>
<rect y="556" width="1200" height="44" fill="${c.towers}"/>
</svg>`;
  }
  /** The era's ad on a big billboard above the skyline (T102). */
  const AD_ART = {
    cassette: (n) =>
      `<rect x="-34" y="-20" width="68" height="40" rx="4" fill="#2b2a33"/><rect x="-28" y="-14" width="56" height="16" rx="2" fill="${n}"/><circle cx="-14" cy="-6" r="5" fill="#efe9da"/><circle cx="14" cy="-6" r="5" fill="#efe9da"/><path d="M-20 20l6-12h28l6 12z" fill="#3a3944"/>`,
    disc: (n) =>
      `<circle r="22" fill="#d8dee6"/><circle r="22" fill="url(#discShine)"/><circle r="6" fill="#2b2a33"/><circle r="9" fill="none" stroke="${n}" stroke-width="2"/>`,
    player: (n) =>
      `<rect x="-14" y="-24" width="28" height="44" rx="5" fill="#efe9da"/><rect x="-10" y="-20" width="20" height="16" rx="2" fill="${n}"/><circle cy="9" r="8" fill="#c9c4b6"/><circle cy="9" r="3" fill="#efe9da"/><path d="M14 -10c14 4 14 24 4 34" fill="none" stroke="#efe9da" stroke-width="1.6"/>`,
    phone: (n) =>
      `<rect x="-13" y="-25" width="26" height="50" rx="5" fill="#2b2a33"/><rect x="-10" y="-20" width="20" height="38" rx="2" fill="${n}"/><path d="M-4 -6v12l10-6z" fill="#fff"/><path d="M-8 10h2M-4 8v4M0 7v6M4 9v2" stroke="#fff" stroke-width="1.4"/>`,
  };
  function skyAd(ad, neon, night) {
    const draw = AD_ART[ad.art];
    return `<g class="sky-ad" transform="translate(560 170)"><path d="M-60 70V390M60 70V390M-60 140h120M-60 240h120" stroke="#2b2a33" stroke-width="5"/>
<rect x="-110" y="-46" width="220" height="116" rx="4" fill="#18171f"/><rect x="-104" y="-40" width="208" height="104" fill="${night ? "#221d2c" : "#f4efe2"}"/>
<defs><linearGradient id="discShine"><stop offset="0" stop-color="#fff" stop-opacity=".1"/><stop offset=".5" stop-color="${neon}" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity=".1"/></linearGradient></defs>
<g transform="translate(-54 12)">${draw ? draw(neon) : ""}</g>
<text x="40" y="8" text-anchor="middle" font-family="Verdana, sans-serif" font-weight="700" font-size="15" fill="${night ? neon : "#18171f"}" ${night ? `style="filter: drop-shadow(0 0 4px ${neon})"` : ""}>${esc(ad.text).replace(/ (\S+)$/, '</text><text x="40" y="28" text-anchor="middle" font-family="Verdana, sans-serif" font-weight="700" font-size="15" fill="' + (night ? neon : "#18171f") + '">$1')}</text>
${night ? `<rect x="-110" y="-46" width="220" height="116" rx="4" fill="none" stroke="${neon}" stroke-width="2" opacity=".8"/>` : ""}</g>`;
  }
  // The look of the sky by day and by night; an era can replace any part of it (T102).
  const SKY_LOOK = {
    day: {
      sky: ["#4f9fd0", "#8cc6e3", "#cfe6ee", "#f6d3a0", "#f2a66c"],
      glow: "#fff1c2",
      sun: "#fff4cf",
      cloud: "#ffffff",
      hills: ["#c9a58a", "#b0876f"],
      towers: "#b4c3d1",
      windows: "#f3d25b",
    },
    night: {
      sky: ["#06040b", "#120a20", "#2a0f2c", "#4e1630", "#7a2230"],
      glow: "#e9e4f5",
      sun: "#f1ecdc",
      cloud: "#e9e4f5",
      hills: ["#24122a", "#1b0d20"],
      towers: "#1d1430",
      windows: "#f3d25b",
    },
  };

  return { person, floorIcon, townIcon, sky, SKY_LOOK, shade, hash };
})();
