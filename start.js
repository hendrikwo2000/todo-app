"use strict";

/* ====================================================================
   Erststart (seit 20.12.2026, Hendriks Wunsch nach einem Test mit einem
   frischen, leeren Konto: "komplett leer", "Hilfe zeigt zu viel").

   Zwei Dinge:

   1. Die Startkarte auf "Heute": bis zu drei Knoepfe - ToDo anlegen, Mit Google
      verbinden, Gewohnheit anlegen - im selben Aussehen wie ueberall in der App
      (blaue Pille wie unter "Alle ToDos", Google-Knopf wie im Kalender; Hendrik
      am 20.12.2026: "soll einheitlich sein"). Ein Knopf steht, solange das
      jeweils noch fehlt (kein ToDo da / Google nicht verbunden / keine Gewohnheit
      da) UND er noch nicht benutzt wurde: ein Tipp macht, was draufsteht, und
      zeigt danach per Sprechblase am echten Knopf (Neu bzw. Zahnrad), wo man es
      kuenftig findet. Danach ist der Eintrag fuer immer weg (startGenutzt, pro
      Konto und Geraet), auch wenn nichts angelegt wurde - den Weg kennt man dann.
      kalender.js ruft startkarteEinsetzen() nach jedem Zeichnen von #tagOben;
      fokus.js und der Google-Zustand sind erst spaeter bekannt und melden sich
      ueber startkarteNachziehen().

   2. Die Erst-Tipps: beim ersten Antippen eines Menuepunkts kommt einmal ein
      kurzer Satz als Sprechblase direkt am Menuepunkt ("Ueberfaellig: ...";
      bis 20.12.2026 als Toast unten am Rand). Nur fuer NEUE Konten - die
      Datenbank meldet das mit neuesKonto, wenn sie die Standardliste anlegt
      (functions/api/todos.js). Bestehende Konten sehen nichts davon. Gemerkt
      wird pro Konto und Geraet in localStorage. Hendrik hatte am 12.12.2026
      Tipp-STREIFEN abgelehnt; das hier bleibt nichts stehen, die Blase
      verschwindet nach wenigen Sekunden.
   ==================================================================== */

// ---------- Startkarte ----------
// Welche Eintraege der Karte schon benutzt wurden (pro Konto und Geraet). Ein benutzter
// Eintrag kommt nicht wieder, auch wenn nichts angelegt wurde. "startHinweis" merkt sich,
// dass nach dem Rueckweg von Google noch die Sprechblase am Zahnrad fehlt.
const startGenutztSchluessel = () => kontoSchluessel("startGenutzt");
const startHinweisSchluessel = () => kontoSchluessel("startHinweis");
function startGenutzt() {
  try {
    const a = JSON.parse(localStorage.getItem(startGenutztSchluessel()) || "null");
    return Array.isArray(a) ? a : [];
  } catch (e) { return []; }
}

// Was fehlt noch? (Reihenfolge der Knoepfe: ToDo, Kalender, Gewohnheit.)
function startFehlt() {
  const genutzt = startGenutzt();
  let todo = false;
  try {
    // Ohne Liste gibt es kein ToDo anzulegen; sonst fehlt eins, solange in keiner
    // Liste (auch nicht in einer geteilten) irgendein ToDo steht.
    todo = !!aktiveListe && !gibtEsIrgendeinToDo();
  } catch (e) { /* noch keine Daten - dann kein Knopf */ }
  return {
    todo: todo && !genutzt.includes("todo"),
    // Nur, wenn es Google hier ueberhaupt gibt (Zugangsdaten hinterlegt).
    kalender: !!(googleZustand && googleZustand.moeglich && !googleZustand.verbunden)
      && !genutzt.includes("kalender"),
    gewohnheit: !!window.fokusGewohnheitFehlt?.() && !genutzt.includes("gewohnheit"),
  };
}

// Fuer kalender.js: zeigt die Startkarte den Knopf "Kalender verbinden"? Dann
// entfaellt unter Heute die Termin-Gruppe mit ihrem eigenen "Mit Google verbinden".
window.startkarteKalender = () => startFehlt().kalender;

// Die Knoepfe tragen dieselben Klassen wie ihre Gegenstuecke in der App: "＋ ToDo anlegen"
// unter "Alle ToDos" (btn primary), "Mit Google verbinden" im Kalender und in den
// Einstellungen (btn google-btn).
function baueStartKnopf(art) {
  const k = document.createElement("button");
  k.type = "button";
  k.dataset.start = art;
  if (art === "todo") {
    k.className = "btn primary";
    k.textContent = "＋ ToDo anlegen";
  } else if (art === "kalender") {
    k.className = "btn google-btn";
    k.innerHTML = `<span class="google-g" aria-hidden="true">${GOOGLE_G_SVG}</span>Mit Google verbinden`;
  } else {
    k.className = "btn";
    k.textContent = "＋ Gewohnheit anlegen";
  }
  k.addEventListener("click", () => startBenutzt(art));
  return k;
}

// Der erste sichtbare Treffer (Neu und Zahnrad gibt es je nach Geraet mehrfach, nur einer ist da).
function startSichtbar(auswahl) {
  return [...document.querySelectorAll(auswahl)]
    .find(e => e.getClientRects().length && getComputedStyle(e).visibility !== "hidden") || null;
}

// Tipp auf einen Eintrag: erst tun, was draufsteht, dann zeigen, wo es sonst steht. Der
// Eintrag ist ab jetzt weg.
function startBenutzt(art) {
  try { localStorage.setItem(startGenutztSchluessel(), JSON.stringify([...new Set([...startGenutzt(), art])])); }
  catch (e) { /* ohne Speicher kommt der Eintrag eben wieder */ }
  if (art === "kalender") {
    // Ein echter Seitenwechsel zu Google: die Blase kommt nach dem Rueckweg (unten in dieser Datei).
    try { localStorage.setItem(startHinweisSchluessel(), "kalender"); } catch (e) { /* dann ohne */ }
    location.href = kontoAdresse("/api/google/start");
    return;
  }
  if (art === "todo") {
    oeffneAnlegen();
    startNachSchliessen(document.getElementById("anlegenPopup"), () =>
      zeigeHinweisAm(startSichtbar(".neu-knopf"), "Hier legst du künftig neue ToDos an.", { leuchten: true }));
  } else {
    window.gewOeffneNeu?.();
    startNachSchliessen(document.getElementById("gewDialog"), () =>
      zeigeHinweisAm(startSichtbar(".ein-knopf"),
        "Weitere Gewohnheiten legst du in den Einstellungen an, im Reiter „Gewohnheiten“.", { leuchten: true }));
  }
  setTimeout(() => window.startkarteNachziehen?.(), 0);   // den benutzten Eintrag wegnehmen
}

// Wartet, bis das Fenster wieder zu ist (hidden), und tut dann `danach`. Ging es gar nicht erst
// auf (keine Liste o. ae.), kommt `danach` gleich.
function startNachSchliessen(fenster, danach) {
  if (!fenster || fenster.hidden) { setTimeout(danach, 400); return; }
  const w = new MutationObserver(() => {
    if (!fenster.hidden) return;
    w.disconnect();
    setTimeout(danach, 400);
  });
  w.observe(fenster, { attributes: true, attributeFilter: ["hidden"] });
}

// Die Karte an den Anfang von #tagOben setzen (oder weglassen). Gleiche Lage wie
// beim letzten Mal: nichts neu bauen, sonst flackert sie bei jedem Zeichnen.
function startkarteEinsetzen(host) {
  const fehlt = startFehlt();
  const arten = ["todo", "kalender", "gewohnheit"].filter(a => fehlt[a]);
  const alt = host.querySelector(":scope > #startkarte");
  const signatur = arten.join(",");
  if (alt && alt.dataset.arten === signatur) return;
  alt?.remove();
  if (!arten.length) return;
  const karte = document.createElement("div");
  karte.id = "startkarte";
  karte.className = "startkarte";
  karte.dataset.arten = signatur;
  karte.setAttribute("role", "group");
  karte.setAttribute("aria-label", "Zum Start");
  const titel = document.createElement("p");
  titel.className = "startkarte-titel";
  titel.textContent = "Zum Start";
  karte.appendChild(titel);
  for (const a of arten) karte.appendChild(baueStartKnopf(a));
  host.prepend(karte);
}
window.startkarteEinsetzen = startkarteEinsetzen;

// fokus.js (Gewohnheiten geladen) und kalender.js (Google-Zustand da) rufen das,
// wenn sich ein Teil der Antwort geaendert hat - ohne die ganze Tagesansicht
// neu zu zeichnen.
window.startkarteNachziehen = function () {
  const host = document.getElementById("tagOben");
  if (!host || host.hidden) return;
  if (window.dTagWahl?.()) return;          // ein anderer Tag im Wochenstreifen: keine Karte
  if (!document.documentElement.classList.contains("d-heute")) return;
  startkarteEinsetzen(host);
};

// ---------- Erst-Tipps ----------
// Was ein Menuepunkt kann, in einem Satz. Die Auswahl deckt PC/iPad (Seitenleiste,
// Kopfzeile) und Handy (Leiste unten, Kopfzeile) ab.
const TIPP_TEXTE = {
  heute: "Heute: alles, was heute ansteht – ToDos, Termine und Gewohnheiten.",
  ueber: "Überfällig: hier stehen ToDos, deren „bis“-Termin schon vorbei ist.",
  kalender: "Kalender: dein Monat mit Terminen und fälligen ToDos.",
  alle: "ToDos: deine Bereiche mit allen offenen ToDos.",
  zeit: "Zeit: hier buchst du Zeit auf deine ToDos und siehst die Statistik.",
  neu: "Neu: hier legst du ein ToDo oder einen Termin an.",
  einstellungen: "Einstellungen: Darstellung, Listen, Gewohnheiten, Google und Hilfe.",
};
const TIPP_ORTE = [
  ["heute", '#dSeite .d-nav[data-d="heute"], .fusszeile .fuss-heute'],
  ["ueber", '#dSeite .d-nav[data-d="ueber"]'],
  ["kalender", '#dSeite .d-nav[data-d="kalender"], .fusszeile .fuss-ansicht[data-ansicht="kalender"]'],
  ["alle", '#dSeite .d-nav[data-d="alle"], .fusszeile .fuss-ansicht[data-ansicht="liste"]'],
  ["zeit", ".timer-knopf"],
  ["neu", ".neu-knopf"],
  ["einstellungen", ".ein-knopf"],
];

const tippSchluessel = () => kontoSchluessel("tippsOffen");
function tippsOffen() {
  try {
    const a = JSON.parse(localStorage.getItem(tippSchluessel()) || "null");
    return Array.isArray(a) ? a : [];
  } catch (e) { return []; }
}

// Von app.js, sobald der Server die Standardliste angelegt hat: ein neues Konto.
// Hoechstens einmal je Seitenaufruf - ein zweiter Aufruf soll nichts zuruecksetzen.
let startTippsGesetzt = false;
window.startNeuesKonto = function () {
  if (startTippsGesetzt) return;
  startTippsGesetzt = true;
  try {
    localStorage.setItem(tippSchluessel(), JSON.stringify(Object.keys(TIPP_TEXTE)));
    // Ein neues (oder leer geraeumtes) Konto sieht die Startkarte wieder von vorn.
    localStorage.removeItem(startGenutztSchluessel());
  } catch (e) { /* ohne Speicher eben keine Tipps */ }
};
// Beim Abmelden und Loeschen (app.js): was an Tipps und Startkarte noch offen war, gehoert
// nicht dem naechsten Konto.
window.startVergiss = function () {
  try {
    for (const k of [tippSchluessel(), startGenutztSchluessel(), startHinweisSchluessel()]) localStorage.removeItem(k);
  } catch (e) { /* dann bleibt es */ }
};
// app.js war evtl. vor dieser Datei fertig.
if (window.neuesKontoAngelegt) window.startNeuesKonto();

// Einfangphase: vor den eigenen Klick-Handlern der Knoepfe. Die Blase kommt einen
// Atemzug spaeter, damit eine Meldung, die der Klick selbst ausloest, sie nicht
// verdraengt (und sie die Meldung nicht). Sie haengt direkt am angetippten Menuepunkt.
document.addEventListener("click", e => {
  const offen = tippsOffen();
  if (!offen.length || !(e.target instanceof Element)) return;
  for (const [art, auswahl] of TIPP_ORTE) {
    const ziel = e.target.closest(auswahl);
    if (!offen.includes(art) || !ziel) continue;
    try { localStorage.setItem(tippSchluessel(), JSON.stringify(offen.filter(a => a !== art))); }
    catch (err) { /* dann kommt er eben nochmal */ }
    setTimeout(() => zeigeHinweisAm(ziel, TIPP_TEXTE[art]), 150);
    return;
  }
}, true);

// ---------- Sprechblase am Knopf ----------
// Ein kurzer Satz mit Pfeil direkt an einem Element (statt unten am Bildschirmrand wie
// die Snackbar): rechts daneben bei den Menuepunkten der Seitenleiste, sonst darueber
// (untere Haelfte: Fuss der Seitenleiste, Leiste am Handy) oder darunter. Verschwindet nach ein paar Sekunden
// oder beim naechsten Tipp irgendwohin; faengt selbst keinen Tipp ab. `leuchten` hebt das
// Element dazu kurz hervor. Ist das Element nicht zu sehen, kommt der Satz als Toast.
let hinweisBlase = null;
let hinweisZeit = 0;
let hinweisZiel = null;

function entferneHinweis() {
  clearTimeout(hinweisZeit);
  hinweisBlase?.remove();
  hinweisBlase = null;
  hinweisZiel?.classList.remove("hinweis-leuchtet");
  hinweisZiel = null;
}

function zeigeHinweisAm(ziel, text, opt = {}) {
  entferneHinweis();
  const dauer = opt.dauer || 5500;
  if (!ziel || !ziel.isConnected || !ziel.getClientRects().length) { snackInfo(text, dauer); return; }

  const blase = document.createElement("div");
  blase.className = "hinweisblase";
  blase.setAttribute("role", "status");
  blase.textContent = text;
  document.body.appendChild(blase);

  const r = ziel.getBoundingClientRect();
  // Layout-Masse (offsetWidth), nicht getBoundingClientRect: die Blase startet leicht verkleinert.
  const b = { width: blase.offsetWidth, height: blase.offsetHeight };
  const breite = document.documentElement.clientWidth;
  const hoehe = document.documentElement.clientHeight;
  const RAND = 10, ABSTAND = 12;
  const mitteX = r.left + r.width / 2, mitteY = r.top + r.height / 2;
  const klemme = (v, lo, hi) => Math.max(lo, Math.min(v, hi));
  let platz, links, oben;
  // Neu und Zahnrad stehen unten in der Seitenleiste Seite an Seite: rechts daneben laege die
  // Blase auf dem Nachbarn, also darueber.
  if (breite >= 700 && mitteX < 300 && !ziel.closest(".d-fuss")) {
    platz = "rechts";
    links = r.right + ABSTAND;
    oben = klemme(mitteY - b.height / 2, RAND, hoehe - b.height - RAND);
    blase.style.setProperty("--pfeil-y", (mitteY - oben) + "px");
  } else {
    platz = mitteY > hoehe / 2 ? "oben" : "unten";
    links = klemme(mitteX - b.width / 2, RAND, breite - b.width - RAND);
    oben = platz === "oben" ? r.top - b.height - ABSTAND : r.bottom + ABSTAND;
    blase.style.setProperty("--pfeil-x", (mitteX - links) + "px");
  }
  blase.dataset.platz = platz;
  blase.style.left = links + "px";
  blase.style.top = oben + "px";
  blase.classList.add("zeigt");   // die Masse oben haben das Aussehen schon berechnet: es blendet also ein

  if (opt.leuchten) { ziel.classList.add("hinweis-leuchtet"); hinweisZiel = ziel; }
  hinweisBlase = blase;
  hinweisZeit = setTimeout(entferneHinweis, dauer);
  // Der Tipp, der die Blase ausgeloest hat, ist schon vorbei; erst der naechste raeumt sie weg.
  setTimeout(() => {
    if (hinweisBlase === blase) document.addEventListener("pointerdown", entferneHinweis, { once: true, capture: true });
  }, 300);
}
window.zeigeHinweisAm = zeigeHinweisAm;

// Rueckweg von Google (startBenutzt("kalender")): jetzt zeigen, wo der Kalender kuenftig steht.
try {
  if (localStorage.getItem(startHinweisSchluessel()) === "kalender") {
    localStorage.removeItem(startHinweisSchluessel());
    // Der Text richtet sich danach, ob es geklappt hat: wer bei Google abgebrochen hat, hat noch
    // keinen Kalender, der "kuenftig in den Einstellungen" stuende (Hendrik, 20.12.2026).
    setTimeout(() => {
      const verbunden = typeof googleZustand !== "undefined" && googleZustand.verbunden;
      zeigeHinweisAm(startSichtbar(".ein-knopf"), verbunden
        ? "Deinen Google-Kalender findest du künftig in den Einstellungen."
        : "Verbinden kannst du Google jederzeit in den Einstellungen.", { leuchten: true });
    }, 2600);
  }
} catch (e) { /* ohne Speicher eben keine Blase */ }
