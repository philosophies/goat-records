// Story pack: setups and payoffs (T97). Follow-up beats that bring an earlier choice back weeks later,
// added to existing stories. Each entry names the story, the beat and the choices that now lead on,
// and the new beat (see src/data/stories.js for beats and choices; src/data/story-staff.js for the
// extra `story` fields of staff and label stories). Artist and staff follow-ups wait at least eight
// weeks, the gap a person keeps between stories.
(function (root) {
  "use strict";

  const ch = (label, effects = {}, story = {}) => ({ label, ...effects, story });
  const payoff = (arc, beat, choices, next) => ({ arc, from: { beat, choices }, beat: next });

  const STORY_PAYOFFS = [
    // ---------------- Artists ----------------
    payoff("first-hit", "crowd", [0], {
      id: "old-friends",
      after: 9,
      title: "{name}'s old friends",
      body: "The friends who stayed have become {name}'s session band. They want a credit on the next record.",
      choices: [
        ch("Credit them on the sleeve", { morale: 6 }, { loyalty: 4 }),
        ch("Pay them, no credit", { cost: 600, morale: -2 }),
      ],
    }),
    payoff("first-hit", "crowd", [1], {
      id: "the-entourage",
      after: 8,
      title: "{name}'s entourage bill",
      body: "{name}'s new team has run up a hotel bill in the label's name.",
      choices: [
        ch("Pay it and have a word", { cost: 1200, morale: 2 }),
        ch("Make {name} pay it", { morale: -6, trust: 2 }),
      ],
    }),
    payoff("debut-nerves", "release-week", [0], {
      id: "party-photos",
      after: 8,
      title: "The release-party photos",
      body: "Photos from {name}'s release party are all over the music blogs. Half the guests were rival artists.",
      choices: [
        ch("Lean into the gossip", { fans: 6, attention: 6 }),
        ch("Keep {name} out of it", { morale: 2, trust: 2 }),
      ],
    }),
    payoff("debut-nerves", "release-week", [1], {
      id: "new-songs",
      after: 9,
      title: "{name} has new songs",
      body: "{name} took the push to heart: a notebook full of songs, some of the best they have written.",
      choices: [
        ch("Book studio time", { cost: 1000, morale: 8 }, { xp: 2 }),
        ch("Save them for later", { morale: -2 }),
      ],
    }),
    payoff("legal-trouble", "the-ruling", [1], {
      id: "the-appeal",
      after: 9,
      title: "The producer appeals",
      body: "The producer is appealing, and the papers are quoting {name}'s gloating back at them.",
      choices: [
        ch("Settle the appeal quietly", { cost: 2500, trust: 3 }),
        ch("Let {name} fight it alone", { morale: -6, trust: -2 }),
      ],
    }),
    payoff("collab-offer", "the-return", [0], {
      id: "the-video",
      after: 8,
      title: "The big name wants a video",
      body: "The verse worked. The big name wants to shoot a video with {name}, on the label's budget.",
      choices: [
        ch("Shoot it", { cost: 3000, fans: 10, attention: 10 }),
        ch("The song can stand alone", { morale: -2 }),
      ],
    }),
    payoff("comeback-trail", "small-room", [1], {
      id: "residency",
      after: 8,
      title: "A residency for {name}",
      body: "The tiny venue offers {name} a monthly residency. The queue now starts at lunchtime.",
      choices: [
        ch("Take the residency", { fans: 8, morale: 6, energy: -10 }),
        ch("Move on to bigger rooms", { attention: 6 }),
      ],
    }),
    payoff("tour-burnout", "after", [0], {
      id: "back-rested",
      after: 9,
      title: "{name} is back",
      body: "{name} came back from the month off rested, with a new sound they want to try.",
      choices: [ch("Let them try it", { morale: 10 }, { xp: 2 }), ch("Stick to what sells", { morale: -4 })],
    }),

    // ---------------- The label ----------------
    payoff("street-team", "posters", [0], {
      id: "the-mural",
      after: 8,
      title: "The mural",
      body: "The best wall from the poster campaign is now a mural of {label}'s goat. A gallery wants to sell prints.",
      choices: [
        ch("Sell the prints", { cash: 1500, labelFame: 2 }),
        ch("Leave it on the wall", { reputation: 2 }),
      ],
    }),
    payoff("street-team", "posters", [1], {
      id: "the-intern",
      after: 6,
      title: "A letter from the street team",
      body: "The street team wrote to say they miss working for {label}. The oldest one wants a job.",
      choices: [ch("Hire them as an intern", { cost: 400, reputation: 2 }), ch("Wish them well", {})],
    }),
    payoff("the-landlord", "the-deal", [0], {
      id: "block-party",
      after: 8,
      title: "The block party",
      body: "The building's birthday show turned into a block party. The local paper wants it every year.",
      choices: [
        ch("Make it every year", { cost: 600, labelFame: 4 }),
        ch("Once was enough", { reputation: 1 }),
      ],
    }),
    payoff("the-landlord", "the-deal", [2], {
      id: "the-sale",
      after: 9,
      title: "The building is sold",
      body: "The landlord sold to the coffee chain. Its manager offers a cheap lease if {label} plays the café on Fridays.",
      choices: [
        ch("Play the Fridays", { cash: 600, labelFame: 3 }),
        ch("Find a new building", { cost: 1500, reputation: 1 }),
      ],
    }),
    payoff("rival-diss", "round-two", [1], {
      id: "billboard-war",
      after: 8,
      title: "The billboard war",
      body: "{rival} painted a moustache on your billboard. The city is laughing at both labels.",
      choices: [
        ch("Laugh along with them", { labelFame: 3 }, { rival: 6 }),
        ch("Send {rivalCeo} the cleaning bill", { cost: 800, reputation: -1 }, { rival: -8 }),
      ],
    }),
    payoff("merger-talk", "the-terms", [0], {
      id: "first-tour",
      after: 10,
      title: "The joint venture's first tour",
      body: "The first tour from the joint venture with {rival} is half sold. {rivalCeo} wants more marketing money.",
      choices: [
        ch("Pay your half", { cost: 4000, labelFame: 4 }, { rival: 4 }),
        ch("Let the tour find its level", {}, { rival: -4 }),
      ],
    }),
    payoff("expose", "the-piece", [0], {
      id: "the-calls",
      after: 8,
      title: "Artists are calling",
      body: "Since the fairer contracts, managers from other labels keep calling {label}.",
      choices: [
        ch("Take every meeting", { labelFame: 3, reputation: 2 }),
        ch("Stay focused on the roster", {}, { confidence: 1 }),
      ],
    }),
    payoff("expose", "the-piece", [1], {
      id: "part-two",
      after: 10,
      title: "Part two",
      body: "The reporter is back with a second piece about {label}, this time with names.",
      choices: [
        ch("Give the reporter an interview", { reputation: 1 }),
        ch("Say nothing again", { reputation: -3 }),
      ],
    }),

    // ---------------- Staff and directors ----------------
    payoff("hologram-tour", "the-test", [0], {
      id: "the-run",
      after: 10,
      title: "The hologram run",
      body: "On the strength of the test, {name} has pencilled holograms into three cities.",
      choices: [
        ch("Back the run", { cost: 5000, labelFame: 6 }, { director: 6 }),
        ch("Pull out", {}, { director: -6, confidence: -1 }),
      ],
    }),
    payoff("wellness", "the-survey", [0], {
      id: "the-quiet-room",
      after: 9,
      title: "The quiet room works",
      body: "Artists say the quiet room is where the last record's best ideas came from. {name} is proud.",
      choices: [
        ch("Name the room after {name}", { reputation: 1, rosterMorale: 3 }, { director: 4 }),
        ch("Just say thanks", {}, { director: 1 }),
      ],
    }),
    payoff("van-trouble", "the-fix", [0], {
      id: "the-choir",
      after: 8,
      title: "The choir calls",
      body: "The church choir from the minibus saw the story and wants to sing on a {label} record.",
      choices: [
        ch("Book the choir", { cost: 800, labelFame: 3 }, { loyalty: 2 }),
        ch("Send them signed records", { reputation: 1 }),
      ],
    }),
    payoff("planted-rumour", "the-duet", [0], {
      id: "duet-charts",
      after: 9,
      title: "The duet charts",
      body: "The duet that started as a rumour is in the charts. {name} would like a bonus.",
      choices: [
        ch("Pay the bonus", { cost: 1500 }, { loyalty: 6 }),
        ch("The chart is the reward", {}, { loyalty: -4 }),
      ],
    }),
    payoff("wardrobe-bill", "the-look", [0], {
      id: "sold-out",
      after: 8,
      title: "The merch sold out",
      body: "{name}'s line sold out in a weekend. A department store wants to carry it.",
      choices: [
        ch("Sign with the store", { cash: 5000, labelFame: 2 }, { loyalty: 3 }),
        ch("Keep it rare", { reputation: 2 }),
      ],
    }),
  ];

  const data = { STORY_PAYOFFS };
  root.GoatData = Object.assign(root.GoatData || {}, data);
  if (typeof module !== "undefined" && module.exports) module.exports = data;
})(typeof globalThis !== "undefined" ? globalThis : this);
