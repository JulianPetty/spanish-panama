// Plan content. Edit here; app.js renders it.
const PLAN = {
  start: "2026-12-15",
  defaultTrip: "2027-01-21",
  weeks: [
    { n: 1, name: "Reactivate", from: "2026-12-15", to: "2026-12-21",
      focus: "Flashcards start (band 1 + survival phrases). Language Transfer audio to wake up grammar. Slow, clear listening.",
      milestone: "Follow slow, clear Spanish videos at about 70%.",
      decks: ["survival", "core1"], links: ["lt", "ds", "edict"] },
    { n: 2, name: "Build the core", from: "2026-12-22", to: "2026-12-28",
      focus: "Band 2 words, verbs and chunks, travel phrases. Write and rehearse your 2-minute story.",
      milestone: "Introduce yourself and talk 2 minutes about your life. Keep sessions short over the holidays.",
      decks: ["core2", "verbs", "chunks", "travel"], links: ["ds", "easy", "esp"] },
    { n: 3, name: "Start talking", from: "2026-12-29", to: "2027-01-04",
      focus: "First tutor sessions (3 this week). Shadowing. Band 3 words.",
      milestone: "Hold a 20-minute conversation with pauses but no switch to English.",
      decks: ["core3", "family"], links: ["italki", "easy", "esp"] },
    { n: 4, name: "Natural speed", from: "2027-01-05", to: "2027-01-11",
      focus: "Native-speed interviews and podcasts, 3 tutor sessions, family-topic practice.",
      milestone: "Understand the gist of a native-speed interview on second listen.",
      decks: [], links: ["easy", "sah", "isp", "italki"] },
    { n: 5, name: "Dress rehearsal", from: "2027-01-12", to: "2027-01-19",
      focus: "Daily role-plays of real trip scenes (tutor or Claude voice). Light review only.",
      milestone: "Handle a restaurant, a taxi, and a family dinner conversation.",
      decks: ["panama"], links: ["claude", "italki", "tvn"] },
  ],
  restNote: "Last two days before the flight: rest and light listening only. On the trip: speak first, ask people to slow down, add new words here every night.",

  routine: [
    { key: "cards", label: "Flashcards", time: "15 min", what: "Due cards, then new ones. Tap “I already know this” on anything instant." },
    { key: "listen", label: "Focused listening", time: "20–30 min", what: "One video at your level. Rewatch hard parts; Spanish subtitles only on pass 2." },
    { key: "speak", label: "Speaking", time: "15–20 min", what: "Shadowing, narrate your day out loud, or a tutor / Claude voice conversation." },
    { key: "passive", label: "Passive listening", time: "spare time", what: "Podcast or music while driving, cooking, working out." },
  ],
  habits: [
    "Talk to yourself in Spanish during routine tasks (“Ahora voy a hacer café…”).",
    "Missing a word? Describe it (“la cosa que usas para…”).",
    "Log every word you reached for in the Words tab.",
  ],

  resources: {
    lt: { name: "Language Transfer: Complete Spanish", url: "https://www.languagetransfer.org/", note: "Free audio app. 3–5 lessons a day, weeks 1–2.", stage: "Grammar" },
    ds: { name: "Dreaming Spanish", url: "https://www.dreamingspanish.com/", note: "Start at Intermediate; drop to Beginner if under 70%. Free tier.", stage: "Listening" },
    easy: { name: "Easy Spanish (YouTube)", url: "https://www.youtube.com/@EasySpanish", note: "Street interviews at natural speed, dual subtitles.", stage: "Listening" },
    esp: { name: "Españolistos (podcast)", url: "https://espanolistos.com/", note: "Clear Latin American Spanish, all in Spanish. Passive listening.", stage: "Podcast" },
    isp: { name: "Intermediate Spanish Podcast", url: "https://podcasts.apple.com/us/podcast/intermediate-spanish-podcast-espa%C3%B1ol-intermedio/id1479285354", note: "B1–B2, free transcripts.", stage: "Podcast" },
    sah: { name: "Spanish After Hours (YouTube)", url: "https://www.youtube.com/@SpanishAfterHours", note: "Feels like chatting with a friend.", stage: "Listening" },
    italki: { name: "italki tutor", url: "https://www.italki.com/", note: "Community tutor, Latin American, ~$5–20/hr. 3 sessions/week from week 3.", stage: "Speaking" },
    claude: { name: "Claude voice mode", url: "https://claude.ai/", note: "Role-plays below. Unlimited low-pressure reps.", stage: "Speaking" },
    edict: { name: "SpanishDict", url: "https://www.spanishdict.com/", note: "Dictionary with audio and conjugations.", stage: "Reference" },
    wns: { name: "Why Not Spanish? (YouTube)", url: "https://www.youtube.com/@WhyNotSpanish", note: "Backup: intermediate grammar explained.", stage: "Backup" },
    conj: { name: "ConjuGato (iOS)", url: "https://apps.apple.com/us/app/id1388189747", note: "Backup: free conjugation drills.", stage: "Backup" },
    refold: { name: "Refold Spanish hub", url: "https://refold.la/resources/spanish", note: "Backup: more content sorted by level.", stage: "Backup" },
    tvn: { name: "TVN Noticias (YouTube)", url: "https://www.youtube.com/@tvnnoticias", note: "Optional: Panamanian news for the last days and the flight.", stage: "Optional: Panama" },
  },

  roleplays: [
    { scene: "Meeting your tía", prompt: "Speak only in Spanish. You are my tía meeting me for the first time at your house. Ask me about my life, my work, and my trip. Keep sentences natural and at a normal pace. At the end, list my 3 most important mistakes in English." },
    { scene: "Family dinner", prompt: "Speak only in Spanish. You are several relatives at a family dinner: an uncle who asks a lot of questions, a cousin who jokes, and a grandmother who keeps offering more food. Keep it natural. At the end, list my 3 most important mistakes in English." },
    { scene: "Restaurant", prompt: "Speak only in Spanish. You are a waiter at a local restaurant. Greet me, take my order, answer questions about the menu, and bring the check. Speak at normal speed. At the end, list my 3 most important mistakes in English." },
    { scene: "Taxi", prompt: "Speak only in Spanish. You are a chatty taxi driver. I need to get somewhere; agree on a price first, then make small talk about where I'm from and what I think of the country. At the end, list my 3 most important mistakes in English." },
    { scene: "Market / shopping", prompt: "Speak only in Spanish. You are a vendor at a market selling fruit, coffee, and souvenirs. Let me ask prices, bargain a little, and pay. At the end, list my 3 most important mistakes in English." },
    { scene: "Asking directions", prompt: "Speak only in Spanish. I'm lost in a small town and stop you on the street. Give directions naturally, using landmarks and blocks (cuadras). Make me ask you to repeat once. At the end, list my 3 most important mistakes in English." },
    { scene: "Hotel check-in", prompt: "Speak only in Spanish. You are a hotel receptionist. Check me in, mention breakfast time, the wifi password, and one problem with the room. At the end, list my 3 most important mistakes in English." },
    { scene: "My 2-minute story", prompt: "Speak only in Spanish. Ask me to tell you about myself: who I am, where I live, what I do, and my plans. Then ask 5 natural follow-up questions, one at a time. At the end, rewrite my story in simple, correct Spanish I can memorize, and list my 3 most important mistakes in English." },
  ],

  grammar: [
    ["Verb + infinitive", "Conjugate one easy verb, leave the main verb alone: quiero ir, puedo ayudar, tengo que salir, necesito comprar, me gusta caminar."],
    ["Future with “ir a”", "Voy a visitar a mi familia. Replaces the future tense."],
    ["Past: 10 forms as words", "fui, hice, tuve, dije, estuve, vi, comí, llegué, pude, quise (+ fue, hizo, tuvo, dijo)."],
    ["Ser vs estar", "Ser = what something is. Estar = location and how it is right now. Mixing them up won't block understanding."],
    ["Tú vs usted", "Usted with older relatives and strangers until they switch to tú with you."],
  ],

  // Phrases tab browses these decks
  phraseDecks: ["survival", "family", "travel", "chunks", "verbs", "panama"],
};
