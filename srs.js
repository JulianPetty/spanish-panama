// Anki-style spaced repetition, simplified for a 5-week sprint.
// Card state: { s: "learn"|"review", step, due (ms), ivl (days), ease, reps, lapses }
// Missing state = new card. Suspended ids live in a separate set.
const SRS = (() => {
  const MIN = 60 * 1000, DAY = 24 * 60 * MIN;
  const LEARN_STEPS = [1, 10];        // minutes
  const RELEARN_STEPS = [10];         // minutes
  const GRAD_IVL = 1, EASY_IVL = 4;   // days
  const MAX_IVL = 60;
  const DAY_START_HOUR = 4;           // a "day" rolls over at 4am

  function dayKey(t = Date.now()) {
    const d = new Date(t - DAY_START_HOUR * 3600 * 1000);
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function endOfDay(t = Date.now()) {
    const d = new Date(t - DAY_START_HOUR * 3600 * 1000);
    d.setHours(24 + DAY_START_HOUR, 0, 0, 0);
    return d.getTime();
  }
  // Review due time: the start (4am) of the study day N days from now.
  // A review card is due when due < endOfDay(now).
  function dueInDays(days, now) {
    const d = new Date(endOfDay(now));
    d.setDate(d.getDate() + Math.max(0, Math.round(days) - 1));
    return d.getTime();
  }
  const fuzz = ivl => ivl < 3 ? ivl : Math.round(ivl * (0.95 + Math.random() * 0.1));
  const clampIvl = ivl => Math.min(MAX_IVL, Math.max(1, Math.round(ivl)));

  // Returns the next state for grade g (1 Again, 2 Hard, 3 Good, 4 Easy)
  function next(st, g, now = Date.now()) {
    const c = st ? { ...st } : { s: "learn", step: 0, ivl: 0, ease: 2.5, reps: 0, lapses: 0, relearn: false };
    c.reps = (c.reps || 0) + 1;
    if (c.s === "learn") {
      const steps = c.relearn ? RELEARN_STEPS : LEARN_STEPS;
      if (g === 1) { c.step = 0; c.due = now + steps[0] * MIN; }
      else if (g === 2) { const cur = steps[Math.min(c.step, steps.length - 1)]; c.due = now + Math.round(cur * 1.5) * MIN; }
      else if (g === 3) {
        c.step += 1;
        if (c.step >= steps.length) {
          c.s = "review";
          c.ivl = c.relearn ? clampIvl(c.ivl) : GRAD_IVL;
          c.relearn = false;
          c.due = dueInDays(c.ivl, now);
        } else c.due = now + steps[c.step] * MIN;
      } else {
        c.s = "review";
        c.ivl = c.relearn ? clampIvl(c.ivl + 1) : EASY_IVL;
        c.relearn = false;
        c.due = dueInDays(c.ivl, now);
      }
      return c;
    }
    // review
    if (g === 1) {
      c.lapses += 1;
      c.ease = Math.max(1.3, c.ease - 0.2);
      c.ivl = clampIvl(c.ivl * 0.25);
      c.s = "learn"; c.relearn = true; c.step = 0;
      c.due = now + RELEARN_STEPS[0] * MIN;
    } else if (g === 2) {
      c.ease = Math.max(1.3, c.ease - 0.15);
      c.ivl = clampIvl(fuzz(Math.max(c.ivl + 1, c.ivl * 1.2)));
      c.due = dueInDays(c.ivl, now);
    } else if (g === 3) {
      c.ivl = clampIvl(fuzz(Math.max(c.ivl + 1, c.ivl * c.ease)));
      c.due = dueInDays(c.ivl, now);
    } else {
      c.ease += 0.15;
      c.ivl = clampIvl(fuzz(Math.max(c.ivl + 2, c.ivl * c.ease * 1.3)));
      c.due = dueInDays(c.ivl, now);
    }
    return c;
  }

  function label(st, now = Date.now()) {
    if (st.s === "review") return st.ivl + "d";
    const ms = st.due - now;
    if (ms < 60 * MIN) return Math.max(1, Math.round(ms / MIN)) + "m";
    if (ms < DAY) return Math.round(ms / (60 * MIN)) + "h";
    return (st.ivl || Math.round(ms / DAY)) + "d";
  }

  return { next, label, dayKey, endOfDay, MIN, DAY };
})();
