// Play checks shared by the fuzz run and the balance runs. A tracker is made once per run and
// asked after every week; it returns the problems it saw that week, as plain sentences.
const STUCK_WEEKS = 12,
  QUEUE_MAX = 40,
  // A day count or a daily rate. "Today", "Monday" and "birthday" are fine.
  DAY_WORDS =
    /\b(\d+|one|two|three|four|five|six|seven|a|per|each|every|some|few|tour|show)\s+days?\b|\bdaily\b|\bday\s+\d+\b/i;

/** Words a CEO player reads this week: the waiting card, notifications and new headlines. */
function visibleText(s, seenNews) {
  const out = [];
  const add = (where, text) => text && out.push([where, String(text)]);
  if (s.event) {
    add("card", s.event.title);
    add("card", s.event.body || s.event.text);
    for (const o of s.event.options || []) add("card option", o.label || o.text);
  }
  for (const q of s.eventQueue || []) add("queued card", q.title);
  for (const n of s.notifications || []) {
    add("notice", n.title);
    add("notice", n.body);
  }
  for (const line of (s.news || []).slice(0, 10)) if (!seenNews.has(line)) add("headline", line);
  return out;
}

function numbers(s) {
  const bad = [];
  for (const k of ["cash", "fame", "reputation", "week"]) if (!Number.isFinite(s[k])) bad.push(k);
  for (const a of s.artists || [])
    for (const k of ["talent", "fans", "energy", "morale"])
      if (a[k] !== undefined && !Number.isFinite(a[k])) bad.push(`${a.name}'s ${k}`);
  for (const p of s.albums || [])
    for (const k of ["quality", "sales", "revenue"])
      if (p[k] !== undefined && !Number.isFinite(p[k])) bad.push(`${p.title}'s ${k}`);
  const c = s.company;
  if (c?.board && !Number.isFinite(c.board.confidence ?? 0)) bad.push("board confidence");
  return bad;
}

/** Makes a tracker for one run. */
function tracker() {
  const albums = new Map(),
    news = new Set();
  return function check(s) {
    const problems = [];
    const bad = numbers(s);
    if (bad.length) problems.push(`week ${s.week}: not a number: ${bad.join(", ")}`);
    if ((s.eventQueue || []).length > QUEUE_MAX)
      problems.push(`week ${s.week}: ${s.eventQueue.length} cards are waiting`);
    for (const p of (s.albums || []).filter((x) => !x.released)) {
      const d = p.production || {};
      if (d.cooldown !== undefined && !(Number.isInteger(d.cooldown) && d.cooldown >= 0))
        problems.push(`week ${s.week}: ${p.title} waits ${d.cooldown} weeks, not a whole number`);
      // Waiting on the player is fine; an album the week should move on must move within the limit.
      const waiting = d.review || d.releaseReady || p.party;
      const mark = JSON.stringify(d);
      const seen = albums.get(p.id);
      if (!seen || seen.mark !== mark || waiting) albums.set(p.id, { mark, since: s.week });
      else if (s.week - seen.since > STUCK_WEEKS)
        problems.push(`week ${s.week}: ${p.title} has not moved for ${s.week - seen.since} weeks`);
    }
    if (s.company)
      for (const [where, text] of visibleText(s, news))
        if (DAY_WORDS.test(text)) problems.push(`week ${s.week}: a ${where} counts days: "${text}"`);
    for (const line of (s.news || []).slice(0, 10)) news.add(line);
    return problems;
  };
}

module.exports = { tracker, numbers, DAY_WORDS, STUCK_WEEKS };
