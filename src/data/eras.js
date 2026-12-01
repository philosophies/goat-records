// Music eras (3.0, design 7.4): the industry changes across a CEO run.
(function (root) {
  "use strict";

  // The four eras in order. `from` is the usual first year; each run moves every change one or two
  // years earlier or later (ERA_RULES). Stream multipliers:
  //   sales      weekly album sales            singles    the lead single's sales lift
  //   touring    tour ticket revenue           licensing  sync and publishing income
  //   catalog    streaming and catalog income  marketing  ad campaign prices
  // `strongest` is the stream an early investment lifts. `events` reweights company events by id.
  const ERAS = [
    {
      id: "tapes",
      name: "Tapes and CDs",
      from: 1,
      sales: 1.2,
      singles: 0.8,
      touring: 1.0,
      licensing: 0.8,
      catalog: 0.8,
      marketing: 1.0,
      strongest: "sales",
      events: {},
      text: "Fans buy the whole album in a shop. Albums sell best; singles and old records matter less.",
    },
    {
      id: "piracy",
      name: "The piracy years",
      from: 5,
      sales: 0.7,
      singles: 1.0,
      touring: 1.3,
      licensing: 1.1,
      catalog: 0.9,
      marketing: 0.9,
      strongest: "touring",
      events: { "album-leak": 3, "market-slump": 1.5, "tour-documentary": 1.5, "festival-slot": 1.5 },
      text: "Albums leak before release and sales fall. Fans still pay to see a show.",
    },
    {
      id: "downloads",
      name: "Download stores",
      from: 9,
      sales: 0.9,
      singles: 1.3,
      touring: 1.1,
      licensing: 1.2,
      catalog: 1.0,
      marketing: 1.1,
      strongest: "singles",
      events: { "distribution-deal": 2, "remix-contest": 1.5, "trailer-sync": 1.5 },
      text: "Fans buy songs one at a time. A strong lead single carries an album.",
    },
    {
      id: "streaming",
      name: "Streaming",
      from: 13,
      sales: 0.8,
      singles: 1.1,
      touring: 1.2,
      licensing: 1.2,
      catalog: 1.4,
      marketing: 1.2,
      strongest: "catalog",
      events: { "streaming-exclusive": 2, "stream-payout-cut": 2, "viral-performance": 1.5 },
      text: "Every song ever made is a tap away. Old records earn again; attention is expensive.",
    },
  ];

  // Which era stream each company revenue line follows (company COMPANY_REVENUE ids).
  const ERA_REVENUE = {
    downloads: "singles",
    streams: "catalog",
    merch: "touring",
    distribution: "sales",
    radio: "singles",
    sync: "licensing",
    publishing: "licensing",
    catalog: "catalog",
    acquisitions: "catalog",
  };

  const ERA_RULES = {
    // Each change of era moves by one of these many years; no era is shorter than minYears.
    shifts: [-2, -1, 1, 2],
    minYears: 2,
    // Weeks of warning before a change.
    announce: 13,
    // Investing early: cost per company phase; lifts the coming era's strongest stream for `weeks`.
    invest: { costPerPhase: 2500, bonus: 0.15, weeks: 52 },
  };

  // How the street looks in each era (T102): the sky by day and night (any part of the default
  // look can be replaced), the colour of neon signs and of the interface's trim, and the ad on the
  // big billboard over the skyline.
  const ERA_LOOKS = {
    tapes: {
      neon: "#ff5a8a",
      accent: "#a3121a",
      day: { sky: ["#3f8ec9", "#86c0e0", "#f2d0b0", "#f4a37a", "#e8766a"], hills: ["#c99a86", "#ad7f70"] },
      night: { sky: ["#0a0614", "#1d0b2a", "#3c1240", "#6a1a48", "#9a2a4a"] },
      ad: { art: "cassette", text: "NEW ON TAPE" },
    },
    piracy: {
      neon: "#9be35a",
      accent: "#5b7a1e",
      day: {
        sky: ["#7f99a8", "#a9bcc2", "#cfd3c4", "#d9c99e", "#c7a477"],
        hills: ["#a39a82", "#8a8170"],
        towers: "#a7aea8",
      },
      night: { sky: ["#05080a", "#0c1514", "#15221c", "#223024", "#3a3a24"], windows: "#c8f07a" },
      ad: { art: "disc", text: "OUT NOW ON CD" },
    },
    downloads: {
      neon: "#4ab8ff",
      accent: "#1f5fa8",
      day: { sky: ["#2f8be0", "#6ab8f0", "#b8e0f8", "#e6f4fb", "#f6e9c8"], towers: "#b9cfe0" },
      night: { sky: ["#030611", "#07112a", "#0d1d44", "#1a2d5c", "#2f3f6e"], windows: "#bfe6ff" },
      ad: { art: "player", text: "DOWNLOAD IT TODAY" },
    },
    streaming: {
      neon: "#c45aff",
      accent: "#6a2bb0",
      day: { sky: ["#5a7fd6", "#8aa8e6", "#c8c6ee", "#f0c4d8", "#f59a9a"], hills: ["#b993a6", "#9d7891"] },
      night: { sky: ["#05030d", "#0f0824", "#1e0f3e", "#36145a", "#5a1a6a"], windows: "#ffd2f4" },
      ad: { art: "phone", text: "STREAM IT NOW" },
    },
  };
  const data = { ERAS, ERA_REVENUE, ERA_RULES, ERA_LOOKS };
  root.GoatData = Object.assign(root.GoatData || {}, data);
  if (typeof module !== "undefined" && module.exports) module.exports = data;
})(typeof globalThis !== "undefined" ? globalThis : this);
