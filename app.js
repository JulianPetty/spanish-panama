"use strict";
const VERSION = "v1.0.1";
const KEY = "ssr.v1";
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// ---------- state ----------
const DEFAULTS = {
  cards: {}, susp: {}, introduced: {}, done: {}, extraNew: {}, checks: {}, milestones: {}, lacked: [],
  settings: { newPerDay: 40, autoplay: true, voice: "", rate: 0.9, decks: {}, trip: PLAN.defaultTrip },
};
let S = load();
function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    if (raw) return { ...DEFAULTS, ...raw, settings: { ...DEFAULTS.settings, ...raw.settings } };
  } catch (e) { /* fall through */ }
  return structuredClone(DEFAULTS);
}
function save() { localStorage.setItem(KEY, JSON.stringify(S)); }
if (navigator.storage && navigator.storage.persist) navigator.storage.persist();

let DECK = { decks: [], cards: [] };
let BY_ID = {};
const today = () => SRS.dayKey();

// ---------- dates ----------
const parseDay = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const daysBetween = (a, b) => Math.round((parseDay(b) - parseDay(a)) / SRS.DAY);
function currentWeek() {
  const t = today();
  return PLAN.weeks.find(w => t >= w.from && t <= w.to) || null;
}

// ---------- deck ----------
function deckOn(id) {
  if (id === "mine") return true;
  const v = S.settings.decks[id];
  if (v !== undefined) return v;
  const d = DECK.decks.find(x => x.id === id);
  return d ? d.on : true;
}
function mineCards() {
  const out = [];
  for (const w of S.lacked) {
    if (!w.es) continue;
    const base = { deck: "mine", es: w.es, en: w.en, note: w.note || "" };
    out.push({ ...base, id: "m-" + w.id + "-r", dir: "r" }, { ...base, id: "m-" + w.id + "-p", dir: "p" });
  }
  return out;
}
function allCards() {
  const cards = DECK.cards.concat(mineCards());
  BY_ID = Object.fromEntries(cards.map(c => [c.id, c]));
  return cards;
}
const deckLabel = id => id === "mine" ? "My words" : (DECK.decks.find(d => d.id === id) || {}).label || id;

// New-card order: my words first, then 3 core words : 1 phrase/verb card.
const WORD_STREAM = ["core1", "core2", "core3"];
const PHRASE_STREAM = ["survival", "verbs", "chunks", "travel", "family", "panama"];
// Fixed global order (computed once), so the 3:1 interleave doesn't restart after each answer.
let ORDER = null;
function baseOrder() {
  if (ORDER) return ORDER;
  const pick = decks => decks.flatMap(d => {
    const inDeck = DECK.cards.filter(c => c.deck === d);
    return inDeck.filter(c => c.dir === "r").concat(inDeck.filter(c => c.dir === "p"));
  });
  const words = pick(WORD_STREAM), phrases = pick(PHRASE_STREAM);
  ORDER = [];
  let wi = 0, pi = 0;
  while (wi < words.length || pi < phrases.length) {
    for (let k = 0; k < 3 && wi < words.length; k++) ORDER.push(words[wi++]);
    if (pi < phrases.length) ORDER.push(phrases[pi++]);
  }
  return ORDER;
}
function newCardsOrdered(cards) {
  const fresh = c => !S.cards[c.id] && !S.susp[c.id] && deckOn(c.deck);
  // phrases whose deck is switched off are skipped without shifting the rest
  return cards.filter(c => c.deck === "mine" && fresh(c)).concat(baseOrder().filter(fresh));
}

function newLeftToday() {
  const t = today();
  return Math.max(0, S.settings.newPerDay + (S.extraNew[t] || 0) - (S.introduced[t] || 0));
}

function buildQueue() {
  const cards = allCards(), now = Date.now(), eod = SRS.endOfDay(now);
  const learn = [], review = [];
  for (const c of cards) {
    const st = S.cards[c.id];
    if (!st || S.susp[c.id]) continue;
    if (st.s === "learn" && st.due <= now) learn.push(c);
    else if (st.s === "review" && st.due < eod) review.push(c);
  }
  learn.sort((a, b) => S.cards[a.id].due - S.cards[b.id].due);
  review.sort((a, b) => S.cards[a.id].due - S.cards[b.id].due);
  const fresh = newCardsOrdered(cards).slice(0, newLeftToday());
  // learning cards coming up within 20 minutes (shown if nothing else is left)
  const ahead = cards.filter(c => { const st = S.cards[c.id]; return st && !S.susp[c.id] && st.s === "learn" && st.due > now && st.due - now < 20 * SRS.MIN; })
    .sort((a, b) => S.cards[a.id].due - S.cards[b.id].due);
  return { learn, review, fresh, ahead };
}

// ---------- speech ----------
let voices = [];
function loadVoices() {
  voices = (window.speechSynthesis ? speechSynthesis.getVoices() : []).filter(v => v.lang && v.lang.toLowerCase().startsWith("es"));
  const sel = $("#voiceSel");
  if (!sel) return;
  const rank = v => (/es[-_](mx|us|419|co)/i.test(v.lang) ? 0 : /es[-_]es/i.test(v.lang) ? 2 : 1);
  voices.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
  sel.innerHTML = voices.length ? voices.map(v => `<option value="${esc(v.name)}">${esc(v.name)} (${esc(v.lang)})</option>`).join("") : `<option>Default Spanish voice</option>`;
  if (S.settings.voice) sel.value = S.settings.voice;
}
function speak(text) {
  if (!window.speechSynthesis || !text) return;
  speechSynthesis.cancel();
  const clean = text.replace(/\(.*?\)/g, "").replace(/[…]/g, "").replace(/ \/ /g, ". ").replace(/ — /g, ". ").replace(/·/g, ",");
  const u = new SpeechSynthesisUtterance(clean);
  const v = voices.find(v => v.name === S.settings.voice) || voices[0];
  if (v) u.voice = v;
  u.lang = v ? v.lang : "es-MX";
  u.rate = S.settings.rate;
  speechSynthesis.speak(u);
}
if (window.speechSynthesis) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }

// ---------- navigation ----------
const TITLES = { today: "Hoy", study: "Tarjetas", phrases: "Frases", plan: "Plan", lacked: "Mis palabras", settings: "Ajustes" };
function show(view) {
  document.querySelectorAll(".view").forEach(v => v.classList.toggle("active", v.id === "view-" + view));
  document.querySelectorAll(".tabs button").forEach(b => b.classList.toggle("active", b.dataset.view === view));
  $("#title").textContent = TITLES[view];
  window.scrollTo(0, 0);
  if (view === "today") renderToday();
  if (view === "study") startStudy();
  if (view === "phrases") renderPhrases();
  if (view === "plan") renderPlan();
  if (view === "lacked") renderLacked();
  if (view === "settings") renderSettings();
}
document.querySelectorAll(".tabs button").forEach(b => b.onclick = () => show(b.dataset.view));
$("#settingsBtn").onclick = () => show("settings");

function toast(msg) {
  const t = $("#toast"); t.textContent = msg; t.classList.remove("hidden");
  clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.add("hidden"), 2200);
}

// ---------- today ----------
function streak() {
  const ok = d => (S.done[d] || 0) >= 10 || (S.checks[d] && (S.checks[d].cards || S.checks[d].min));
  let n = 0, d = new Date(parseDay(today()));
  if (!ok(today())) d.setDate(d.getDate() - 1);
  for (;;) {
    const k = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    if (!ok(k)) break;
    n++; d.setDate(d.getDate() - 1);
  }
  return n;
}
function renderToday() {
  const t = today(), trip = S.settings.trip || PLAN.defaultTrip;
  const dayN = daysBetween(PLAN.start, t) + 1, total = daysBetween(PLAN.start, trip);
  const left = daysBetween(t, trip);
  const w = currentWeek();
  $("#daysLeft").textContent = Math.max(0, left);
  if (dayN < 1) { $("#dayLabel").textContent = "Starts " + PLAN.start; }
  else if (left > 0) { $("#dayLabel").textContent = `Day ${dayN} of ${total}`; }
  else { $("#dayLabel").textContent = "On the trip"; }
  if (w) {
    $("#weekLabel").textContent = `Week ${w.n}: ${w.name}`;
    $("#weekFocus").textContent = w.focus;
    $("#weekMilestone").textContent = w.milestone;
    $(".milestone").classList.remove("hidden");
  } else {
    $("#weekLabel").textContent = left > 0 ? "Rest before the flight" : "¡Úsalo! Use it.";
    $("#weekFocus").textContent = PLAN.restNote;
    $(".milestone").classList.add("hidden");
  }

  const q = buildQueue();
  const cards = allCards();
  const learned = cards.filter(c => S.susp[c.id] || (S.cards[c.id] && S.cards[c.id].s === "review")).length;
  $("#statDue").textContent = q.learn.length + q.review.length;
  $("#statNew").textContent = q.fresh.length;
  $("#statDone").textContent = S.done[t] || 0;
  $("#statKnown").textContent = learned;
  const seen = cards.filter(c => S.susp[c.id] || S.cards[c.id]).length;
  $("#deckProgress").style.width = (100 * seen / cards.length).toFixed(1) + "%";
  const remainingNew = cards.length - seen;
  const daysToGo = Math.max(1, daysBetween(t, PLAN.weeks[4].to));
  const needed = Math.ceil(remainingNew / daysToGo);
  $("#deckProgressLabel").textContent = `${seen} of ${cards.length} cards started. ` +
    (remainingNew > 0 ? `To see every card by Jan 19: ~${needed} new/day (skipping known ones counts).` : "Every card seen. Just reviews now.");
  const s = streak();
  $("#streak").textContent = s ? `🔥 ${s}-day streak` : "Start your streak";
  const any = q.learn.length + q.review.length + q.fresh.length;
  $("#studyBtn").textContent = any ? `Study (${any})` : "Nothing due";

  const ch = S.checks[t] || {};
  $("#checklist").innerHTML = PLAN.routine.map(r => `
    <li><label><input type="checkbox" data-k="${r.key}" ${ch[r.key] ? "checked" : ""}>
      <span><b>${esc(r.label)}</b> <small>${esc(r.time)}</small><br><small class="muted">${esc(r.what)}</small></span></label></li>`).join("");
  $("#checklist").querySelectorAll("input").forEach(i => i.onchange = () => {
    S.checks[t] = { ...(S.checks[t] || {}), [i.dataset.k]: i.checked }; save(); renderToday();
  });
  $("#minDayBtn").classList.toggle("on", !!ch.min);
  $("#minDayBtn").textContent = ch.min ? "✓ Minimum day logged. Still counts." : "Busy day? Minimum: cards + one 10-min video";

  const links = (w ? w.links : ["easy", "esp", "tvn"]).map(k => PLAN.resources[k]).filter(Boolean);
  $("#todayLinks").innerHTML = links.map(r => `<li><a href="${esc(r.url)}" target="_blank" rel="noopener"><b>${esc(r.name)}</b></a><br><small class="muted">${esc(r.note)}</small></li>`).join("");
}
$("#studyBtn").onclick = () => show("study");
$("#minDayBtn").onclick = () => { const t = today(); S.checks[t] = { ...(S.checks[t] || {}), min: !(S.checks[t] || {}).min }; save(); renderToday(); };

// ---------- study ----------
let cur = null, sinceNew = 0, undo = null;
function pickNext() {
  const q = buildQueue();
  if (q.learn.length) return { c: q.learn[0], q };
  if (q.review.length && (sinceNew < 3 || !q.fresh.length)) return { c: q.review[0], q };
  if (q.fresh.length) return { c: q.fresh[0], q, isNew: true };
  if (q.review.length) return { c: q.review[0], q };
  if (q.ahead.length) return { c: q.ahead[0], q };
  return { c: null, q };
}
function startStudy() { nextCard(); }
function nextCard(forced) {
  let { c, q, isNew } = pickNext();
  if (forced) { c = forced.c; isNew = forced.isNew; }
  cur = c ? { c, isNew: !!isNew } : null;
  $("#studyCounts").innerHTML = `<span class="n-new">${q.fresh.length} new</span> · <span class="n-learn">${q.learn.length} learning</span> · <span class="n-rev">${q.review.length} review</span>` + (undo ? ` · <button class="link" id="undoBtn">Undo</button>` : "");
  if (undo) $("#undoBtn").onclick = doUndo;
  const empty = !c;
  $("#flash").classList.toggle("hidden", empty);
  document.querySelector(".study-actions").classList.toggle("hidden", empty);
  $("#studyEmpty").classList.toggle("hidden", !empty);
  if (empty) {
    const t = today();
    if ((S.done[t] || 0) > 0) { S.checks[t] = { ...(S.checks[t] || {}), cards: true }; save(); }
    $("#emptyMsg").textContent = (S.done[t] || 0) ? `${S.done[t]} cards today. Now go listen to something.` : "No cards due right now.";
    return;
  }
  const isProd = c.dir === "p";
  $("#flashTag").textContent = (cur.isNew ? "NEW · " : "") + deckLabel(c.deck) + (isProd ? " · say it in Spanish" : "");
  $("#flashFront").innerHTML = isProd ? `<div class="en-front">${esc(c.en)}</div>${c.note ? `<div class="note">${esc(c.note)}</div>` : ""}` : `<div class="es-front">${esc(c.es)}</div>`;
  $("#flashBack").innerHTML = backHTML(c);
  $("#flashBack").classList.add("hidden");
  $("#speakBtn").classList.toggle("hidden", isProd);
  $("#showBtn").classList.remove("hidden");
  $("#grades").classList.add("hidden");
  $("#knowBtn").classList.toggle("hidden", !cur.isNew);
  if (!isProd && S.settings.autoplay) speak(c.es);
}
function backHTML(c) {
  if (c.dir === "p") return `<div class="es-back">${esc(c.es)}</div>`;
  let h = `<div class="en-back">${esc(c.en)}</div>`;
  if (c.conj) h += `<div class="conj">${esc(c.conj)}</div>`;
  if (c.ex_es) h += `<div class="ex"><span class="ex-es" data-say="${esc(c.ex_es)}">${esc(c.ex_es)}</span>${c.ex_en ? `<br><small>${esc(c.ex_en)}</small>` : ""}</div>`;
  if (c.note && c.deck !== "mine") h += `<div class="note">${esc(c.note)}</div>`;
  return h;
}
function reveal() {
  if (!cur) return;
  $("#flashBack").classList.remove("hidden");
  $("#showBtn").classList.add("hidden");
  $("#grades").classList.remove("hidden");
  $("#speakBtn").classList.remove("hidden");
  const st = S.cards[cur.c.id];
  for (const g of [1, 2, 3, 4]) $("#iv" + g).textContent = SRS.label(SRS.next(st, g));
  if (cur.c.dir === "p" && S.settings.autoplay) speak(cur.c.es);
  const ex = $("#flashBack .ex-es");
  if (ex) ex.onclick = e => { e.stopPropagation(); speak(ex.dataset.say); };
}
function grade(g) {
  if (!cur || $("#grades").classList.contains("hidden")) return;
  const id = cur.c.id, t = today();
  undo = { id, prev: S.cards[id], isNew: cur.isNew, t };
  S.cards[id] = SRS.next(S.cards[id], g);
  if (cur.isNew) { S.introduced[t] = (S.introduced[t] || 0) + 1; sinceNew = 0; } else sinceNew++;
  S.done[t] = (S.done[t] || 0) + 1;
  save(); nextCard();
}
function doUndo() {
  if (!undo) return;
  const { id, prev, isNew, t, susp } = undo;
  if (susp) delete S.susp[id];
  else {
    if (prev) S.cards[id] = prev; else delete S.cards[id];
    if (isNew) S.introduced[t] = Math.max(0, (S.introduced[t] || 1) - 1);
    S.done[t] = Math.max(0, (S.done[t] || 1) - 1);
  }
  undo = null; save();
  const c = BY_ID[id];
  nextCard(c ? { c, isNew: !prev } : null);
}
$("#showBtn").onclick = reveal;
$("#flash").onclick = e => { if (e.target.closest("#speakBtn")) return; if (!$("#showBtn").classList.contains("hidden")) reveal(); };
$("#speakBtn").onclick = e => { e.stopPropagation(); if (cur) speak(cur.c.es); };
$("#grades").querySelectorAll("button").forEach(b => b.onclick = () => grade(+b.dataset.g));
$("#knowBtn").onclick = () => {
  if (!cur) return;
  S.susp[cur.c.id] = 1; undo = { id: cur.c.id, susp: true }; save();
  toast("Skipped. Won't show again."); nextCard();
};
$("#endStudy").onclick = () => show("today");
$("#backToday").onclick = () => show("today");
$("#moreNewBtn").onclick = () => { const t = today(); S.extraNew[t] = (S.extraNew[t] || 0) + 10; save(); nextCard(); };
document.addEventListener("keydown", e => {
  if (!$("#view-study").classList.contains("active")) return;
  if (e.key === " " || e.key === "Enter") { e.preventDefault(); if (!$("#showBtn").classList.contains("hidden")) reveal(); else grade(3); }
  if ("1234".includes(e.key)) grade(+e.key);
});

// ---------- phrases ----------
let phraseFilter = "all";
function renderPhrases() {
  const chips = [["all", "All"], ...PLAN.phraseDecks.map(d => [d, deckLabel(d)])];
  $("#phraseChips").innerHTML = chips.map(([id, l]) => `<button class="chip ${phraseFilter === id ? "on" : ""}" data-d="${id}">${esc(l)}</button>`).join("");
  $("#phraseChips").querySelectorAll("button").forEach(b => b.onclick = () => { phraseFilter = b.dataset.d; renderPhrases(); });
  const q = $("#phraseSearch").value.trim().toLowerCase();
  const decks = phraseFilter === "all" ? PLAN.phraseDecks : [phraseFilter];
  let html = "";
  const pool = q ? DECK.cards.filter(c => c.dir === "r") : DECK.cards.filter(c => c.dir === "r" && decks.includes(c.deck));
  for (const d of (q ? [...PLAN.phraseDecks, "core1", "core2", "core3"] : decks)) {
    const items = pool.filter(c => c.deck === d && (!q || (c.es + " " + c.en).toLowerCase().includes(q)));
    if (!items.length) continue;
    html += `<h3 class="sec">${esc(deckLabel(d))}</h3><div class="card list">` + items.slice(0, q ? 40 : 999).map(c => `
      <button class="phrase" data-say="${esc(c.es)}">
        <span class="p-es">${esc(c.es)}</span><span class="p-en">${esc(c.en)}</span>
        ${c.conj ? `<span class="p-note">${esc(c.conj)}</span>` : ""}${c.note ? `<span class="p-note">${esc(c.note)}</span>` : ""}
        ${c.ex_es && d === "chunks" ? `<span class="p-note">${esc(c.ex_es)}</span>` : ""}
      </button>`).join("") + `</div>`;
  }
  $("#phraseList").innerHTML = html || `<p class="muted center">No matches.</p>`;
  $("#phraseList").querySelectorAll(".phrase").forEach(b => b.onclick = () => speak(b.dataset.say));
}
$("#phraseSearch").oninput = renderPhrases;

// ---------- plan ----------
function renderPlan() {
  const t = today();
  $("#weeksList").innerHTML = PLAN.weeks.map(w => {
    const now = t >= w.from && t <= w.to;
    return `<div class="week ${now ? "now" : ""}">
      <div class="row-between"><b>Week ${w.n}: ${esc(w.name)}</b><small class="muted">${fmt(w.from)}–${fmt(w.to)}</small></div>
      <p>${esc(w.focus)}</p>
      <label class="toggle"><input type="checkbox" data-w="${w.n}" ${S.milestones[w.n] ? "checked" : ""}> ${esc(w.milestone)}</label>
    </div>`;
  }).join("") + `<p class="muted">${esc(PLAN.restNote)}</p>`;
  $("#weeksList").querySelectorAll("input").forEach(i => i.onchange = () => { S.milestones[i.dataset.w] = i.checked; save(); if (i.checked) toast("¡Eso! Milestone hit."); });

  $("#routineInfo").innerHTML = PLAN.routine.map(r => `<p><b>${esc(r.label)}</b> <small class="muted">${esc(r.time)}</small><br>${esc(r.what)}</p>`).join("") +
    `<p><b>Minimum day:</b> flashcards + one 10-minute video. Never skip a day.</p><p><b>Speaking habits</b></p><ol>${PLAN.habits.map(h => `<li>${esc(h)}</li>`).join("")}</ol>`;

  $("#roleplays").innerHTML = PLAN.roleplays.map((r, i) => `<details class="rp"><summary>${esc(r.scene)}</summary><p>${esc(r.prompt)}</p><button class="ghost small" data-i="${i}">Copy prompt</button></details>`).join("");
  $("#roleplays").querySelectorAll("button").forEach(b => b.onclick = async () => {
    try { await navigator.clipboard.writeText(PLAN.roleplays[b.dataset.i].prompt); toast("Copied. Paste it into Claude."); } catch { toast("Copy failed. Long-press the text instead."); }
  });

  const groups = {};
  for (const r of Object.values(PLAN.resources)) (groups[r.stage] = groups[r.stage] || []).push(r);
  $("#resources").innerHTML = Object.entries(groups).map(([g, rs]) => `<h3 class="sec">${esc(g)}</h3>` + rs.map(r =>
    `<p><a href="${esc(r.url)}" target="_blank" rel="noopener"><b>${esc(r.name)}</b></a><br><small class="muted">${esc(r.note)}</small></p>`).join("")).join("");

  $("#grammar").innerHTML = PLAN.grammar.map(([h, b]) => `<p><b>${esc(h)}.</b> ${esc(b)}</p>`).join("");
}
const fmt = s => parseDay(s).toLocaleDateString("en-US", { month: "short", day: "numeric" });

// ---------- lacked words ----------
function renderLacked() {
  const list = [...S.lacked].reverse();
  $("#lackedList").innerHTML = list.length ? `<div class="card list">` + list.map(w => `
    <div class="lw">
      <div><b>${esc(w.en)}</b> → ${w.es ? `<span class="p-es">${esc(w.es)}</span>` : `<button class="link" data-fill="${w.id}">add Spanish</button>`}
      ${w.note ? `<br><small class="muted">${esc(w.note)}</small>` : ""}<br><small class="muted">${esc(w.date)}${w.es ? " · flashcard" : ""}</small></div>
      <button class="icon-btn" data-del="${w.id}" aria-label="Delete">✕</button>
    </div>`).join("") + `</div>` : `<p class="muted center">Nothing yet. That changes the first time you talk to someone.</p>`;
  $("#lackedList").querySelectorAll("[data-del]").forEach(b => b.onclick = () => {
    if (!confirm("Delete this word?")) return;
    S.lacked = S.lacked.filter(w => w.id !== b.dataset.del); save(); renderLacked();
  });
  $("#lackedList").querySelectorAll("[data-fill]").forEach(b => b.onclick = () => {
    const w = S.lacked.find(x => x.id === b.dataset.fill);
    const es = prompt(`Spanish for "${w.en}":`);
    if (es && es.trim()) { w.es = es.trim(); save(); renderLacked(); toast("Added to your flashcards."); }
  });
}
$("#lackedForm").onsubmit = e => {
  e.preventDefault();
  const en = $("#lackedEn").value.trim(), es = $("#lackedEs").value.trim(), note = $("#lackedNote").value.trim();
  if (!en) return;
  S.lacked.push({ id: Date.now().toString(36), en, es, note, date: today() });
  save(); e.target.reset(); renderLacked();
  toast(es ? "Added. It's a flashcard now." : "Saved. Add the Spanish later.");
};

// ---------- settings ----------
function renderSettings() {
  const st = S.settings;
  $("#newPerDay").value = st.newPerDay; $("#newPerDayVal").textContent = st.newPerDay;
  $("#autoplay").checked = st.autoplay;
  $("#rate").value = st.rate; $("#rateVal").textContent = st.rate + "x";
  $("#tripDate").value = st.trip;
  loadVoices();
  $("#deckToggles").innerHTML = DECK.decks.map(d => `<label class="toggle"><input type="checkbox" data-d="${d.id}" ${deckOn(d.id) ? "checked" : ""}> ${esc(d.label)} <small class="muted">${d.count}</small></label>`).join("");
  $("#deckToggles").querySelectorAll("input").forEach(i => i.onchange = () => { st.decks[i.dataset.d] = i.checked; save(); });
  $("#version").textContent = VERSION;
}
$("#newPerDay").oninput = e => { S.settings.newPerDay = +e.target.value; $("#newPerDayVal").textContent = e.target.value; save(); };
$("#autoplay").onchange = e => { S.settings.autoplay = e.target.checked; save(); };
$("#rate").oninput = e => { S.settings.rate = +e.target.value; $("#rateVal").textContent = e.target.value + "x"; save(); };
$("#voiceSel").onchange = e => { S.settings.voice = e.target.value; save(); };
$("#testVoice").onclick = () => speak("Hola, mucho gusto. ¿Puede hablar más despacio, por favor?");
$("#tripDate").onchange = e => { if (e.target.value) { S.settings.trip = e.target.value; save(); } };
$("#exportBtn").onclick = async () => {
  const blob = new Blob([JSON.stringify(S)], { type: "application/json" });
  const name = `spanish-progress-${today()}.json`;
  const file = new File([blob], name, { type: "application/json" });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e.name === "AbortError") return; }
  }
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click();
};
$("#importFile").onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const data = JSON.parse(await f.text());
    if (!data.cards || !data.settings) throw new Error("not a backup");
    if (!confirm("Replace current progress with this backup?")) return;
    S = { ...DEFAULTS, ...data, settings: { ...DEFAULTS.settings, ...data.settings } }; save(); toast("Backup restored."); renderSettings();
  } catch { toast("That file isn't a valid backup."); }
  e.target.value = "";
};
$("#resetBtn").onclick = () => {
  if (!confirm("Erase ALL progress? Export a backup first if unsure.")) return;
  if (!confirm("Really erase everything?")) return;
  S = structuredClone(DEFAULTS); save(); toast("Reset."); show("today");
};

// ---------- boot ----------
fetch("deck/deck.json").then(r => r.json()).then(d => { DECK = d; allCards(); show("today"); })
  .catch(() => { $("#weekLabel").textContent = "Couldn't load the deck. Reconnect and reopen."; });
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
