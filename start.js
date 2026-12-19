"use strict";

/* ====================================================================
   Erststart (seit 20.12.2026, Hendriks Wunsch nach einem Test mit einem
   frischen, leeren Konto: "komplett leer", "Hilfe zeigt zu viel").

   Zwei Dinge:

   1. Die Startkarte auf "Heute": drei grosse Knoepfe - ToDo anlegen, Kalender
      verbinden, Gewohnheit anlegen. Jeder steht nur, solange das jeweils noch
      fehlt (kein ToDo da / Google nicht verbunden / keine Gewohnheit da);
      sind alle drei erledigt, gibt es die Karte nicht mehr. Hendriks Wahl
      "solange etwas fehlt" gegen "nur solange Heute leer ist" und "nur bis zum
      ersten ToDo".
      kalender.js ruft startkarteEinsetzen() nach jedem Zeichnen von #tagOben;
      fokus.js und der Google-Zustand sind erst spaeter bekannt und melden sich
      ueber startkarteNachziehen().

   2. Die Erst-Tipps: beim ersten Antippen eines Menuepunkts kommt einmal ein
      kurzer Satz als Toast ("Ueberfaellig: ..."). Nur fuer NEUE Konten - die
      Datenbank meldet das mit neuesKonto, wenn sie die Standardliste anlegt
      (functions/api/todos.js). Bestehende Konten sehen nichts davon. Gemerkt
      wird pro Konto und Geraet in localStorage. Hendrik hatte am 12.12.2026
      Tipp-STREIFEN abgelehnt; das hier bleibt nichts stehen, der Toast
      verschwindet nach wenigen Sekunden.
   ==================================================================== */

// ---------- Startkarte ----------
const START_SYMBOLE = {
  todo: '<path d="M12 5v14M5 12h14"/>',
  kalender: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  gewohnheit: '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 12.3l2.5 2.5 4.5-5"/>',
};
const START_KNOEPFE = {
  todo: { name: "ToDo anlegen", sub: "Was willst du erledigen?" },
  kalender: { name: "Kalender verbinden", sub: "Dein Google-Kalender neben den ToDos" },
  gewohnheit: { name: "Gewohnheit anlegen", sub: "Etwas, das du jeden Tag abhaken willst" },
};

// Was fehlt noch? (Reihenfolge der Knoepfe: ToDo, Kalender, Gewohnheit.)
function startFehlt() {
  let todo = false;
  try {
    // Ohne Liste gibt es kein ToDo anzulegen; sonst fehlt eins, solange in keiner
    // Liste (auch nicht in einer geteilten) irgendein ToDo steht.
    todo = !!aktiveListe && !Object.values(daten).some(d => d && Array.isArray(d.todos) && d.todos.length);
  } catch (e) { /* noch keine Daten - dann kein Knopf */ }
  return {
    todo,
    // Nur, wenn es Google hier ueberhaupt gibt (Zugangsdaten hinterlegt).
    kalender: !!(googleZustand && googleZustand.moeglich && !googleZustand.verbunden),
    gewohnheit: !!window.fokusGewohnheitFehlt?.(),
  };
}

// Fuer kalender.js: zeigt die Startkarte den Knopf "Kalender verbinden"? Dann
// entfaellt unter Heute die Termin-Gruppe mit ihrem eigenen "Mit Google verbinden".
window.startkarteKalender = () => startFehlt().kalender;

function baueStartKnopf(art) {
  const t = START_KNOEPFE[art];
  const k = document.createElement("button");
  k.type = "button";
  k.className = "startkarte-knopf";
  k.dataset.start = art;
  k.innerHTML = '<span class="startkarte-symbol" aria-hidden="true"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" '
    + 'stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + START_SYMBOLE[art] + '</svg></span>'
    + '<span class="startkarte-text"><span class="startkarte-name"></span><span class="startkarte-sub"></span></span>'
    + '<span class="startkarte-pfeil" aria-hidden="true">›</span>';
  k.querySelector(".startkarte-name").textContent = t.name;
  k.querySelector(".startkarte-sub").textContent = t.sub;
  k.addEventListener("click", () => {
    if (art === "todo") oeffneAnlegen();
    else if (art === "kalender") location.href = kontoAdresse("/api/google/start");
    else window.gewOeffneNeu?.();
  });
  return k;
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
  try { localStorage.setItem(tippSchluessel(), JSON.stringify(Object.keys(TIPP_TEXTE))); }
  catch (e) { /* ohne Speicher eben keine Tipps */ }
};
// Beim Abmelden (app.js): was an Tipps noch offen war, gehoert nicht dem naechsten Konto.
window.startVergiss = function () {
  try { localStorage.removeItem(tippSchluessel()); } catch (e) { /* dann bleibt es */ }
};
// app.js war evtl. vor dieser Datei fertig.
if (window.neuesKontoAngelegt) window.startNeuesKonto();

// Einfangphase: vor den eigenen Klick-Handlern der Knoepfe. Der Toast kommt einen
// Atemzug spaeter, damit eine Meldung, die der Klick selbst ausloest, ihn nicht
// verdraengt (und er sie nicht).
document.addEventListener("click", e => {
  const offen = tippsOffen();
  if (!offen.length || !(e.target instanceof Element)) return;
  for (const [art, auswahl] of TIPP_ORTE) {
    if (!offen.includes(art) || !e.target.closest(auswahl)) continue;
    try { localStorage.setItem(tippSchluessel(), JSON.stringify(offen.filter(a => a !== art))); }
    catch (err) { /* dann kommt er eben nochmal */ }
    setTimeout(() => snackInfo(TIPP_TEXTE[art], 5500), 150);
    return;
  }
}, true);
