"use strict";

/* ====================================================================
   Entwurf D (Umbau seit 09.12.2026, Hendriks Wahl aus ToDo-Entwurf-Ruhig).
   Etappe 1: das Handy (alles unter der Split-Grenze von kalender.js, also
   auch das iPad hoch, bis Etappe 2 dort die Seitenleiste bringt).

   Die Leiste unten hat vier Felder: Heute | ToDos | Kalender | Neu.
   - Heute: grosser Titel, Datum, Wochenstreifen Mo-So; darunter der Tag
     (#tagOben aus kalender.js), "Heute geschafft" und die Gewohnheiten.
   - ToDos: nur die Bereiche, oben Chips zum Filtern (Alle, je Bereich,
     Gewohnheiten).
   - Kalender: der bisherige Kalender (kalender.js), unveraendert.
   - Neu: das bisherige Neu-Fenster (anlegen.js, Hendriks Wahl).
   Einstellungen und die laufende Uhr stehen oben rechts (.kopf-knoepfe),
   nicht mehr in der Leiste.

   kalender.js fragt hier nach (window.dHandy, dTagWahl, dVerbirgtTagOben)
   und ruft nach jedem Zeichnen des Tages window.dNachTagOben.
   ==================================================================== */

const D_ANSICHT_KEY = "dAnsicht";
let dAnsicht = "heute";          // "heute" | "todos" (Kalender = kalOffen)
try { if (localStorage.getItem(D_ANSICHT_KEY) === "todos") dAnsicht = "todos"; }
catch (e) { /* kein Speicher - dann eben Heute */ }
let dFilter = "alle";            // "alle" | Bereichs-ID | "gew"
let dTag = null;                 // im Wochenstreifen gewaehlter Tag, null = heute

const dKopf = document.getElementById("dKopf");
const dTitel = document.getElementById("dTitel");
const dDatum = document.getElementById("dDatum");
const dWoche = document.getElementById("dWoche");
const dChips = document.getElementById("dChips");
const dGew = document.getElementById("dGew");
// Fest gehalten: zeichneTagOben leert #tagOben samt "Heute geschafft" - danach
// faende getElementById den losgeloesten Block nicht mehr.
const dGeschafft = document.getElementById("geschafftHeute");
const dHeuteKnopf = document.querySelector(".fusszeile .fuss-heute");
const dListeKnopf = document.querySelector(".fusszeile .fuss-ansicht[data-ansicht='liste']");

// Filter der Bereiche als eigene Regel: render() (app.js) baut die Spalten bei
// jeder Aenderung neu, eine Klasse an der Spalte ginge dabei verloren.
const dFilterStil = document.createElement("style");
dFilterStil.id = "dFilterStil";
document.head.appendChild(dFilterStil);

const D_WT = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
const D_WT_LANG = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];
const D_MONATE = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli",
  "August", "September", "Oktober", "November", "Dezember"];

function dHandy() { return !istSplit(); }
window.dHandy = dHandy;
window.dTagWahl = () => (dHandy() && dAnsicht === "heute" ? dTag : null);
window.dVerbirgtTagOben = () => dHandy() && dAnsicht === "todos";

// ---------- Datum ----------
function dAusIso(iso) { const [j, m, t] = iso.split("-").map(Number); return new Date(j, m - 1, t); }
function dIso(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function dPlus(iso, n) { const d = dAusIso(iso); d.setDate(d.getDate() + n); return dIso(d); }
function dWtNr(iso) { return (dAusIso(iso).getDay() + 6) % 7; }   // Mo = 0
function dLang(iso) { const d = dAusIso(iso); return `${D_WT_LANG[d.getDay()]}, ${d.getDate()}. ${D_MONATE[d.getMonth()]}`; }
function dGrossTitel(iso) {
  const heute = todayStr();
  if (iso === heute) return "Heute";
  if (iso === dPlus(heute, 1)) return "Morgen";
  if (iso === dPlus(heute, -1)) return "Gestern";
  return D_WT_LANG[dAusIso(iso).getDay()];
}

// ---------- Zustand -> Klassen, Titel, Leiste ----------
function dAktualisieren() {
  const h = document.documentElement;
  const handy = dHandy();
  const kal = h.classList.contains("kal-offen");
  h.classList.toggle("d-handy", handy);
  h.classList.toggle("d-heute", handy && dAnsicht === "heute");
  h.classList.toggle("d-todos", handy && dAnsicht === "todos");
  h.classList.toggle("d-gew-filter", handy && dAnsicht === "todos" && dFilter === "gew");
  if (dHeuteKnopf) {
    const an = String(handy && !kal && dAnsicht === "heute");
    if (dHeuteKnopf.getAttribute("aria-pressed") !== an) dHeuteKnopf.setAttribute("aria-pressed", an);
  }
  if (dListeKnopf) {
    const an = String(!kal && (!handy || dAnsicht === "todos"));
    if (dListeKnopf.getAttribute("aria-pressed") !== an) dListeKnopf.setAttribute("aria-pressed", an);
  }
  dKopf.hidden = !handy;
  dTitel.hidden = !handy;
  if (!handy) return;

  if (dAnsicht === "heute") {
    const tag = dTag || todayStr();
    dTitel.textContent = dGrossTitel(tag);
    dDatum.replaceChildren(dLang(tag));
    if (dTag) {
      const zurueck = document.createElement("button");
      zurueck.type = "button";
      zurueck.className = "d-zu-heute";
      zurueck.textContent = "Zu heute";
      zurueck.addEventListener("click", () => dTagWaehlen(null));
      dDatum.append(zurueck);
    }
  } else {
    const offen = (typeof state === "object" && state.todos) ? state.todos.filter(t => !t.done).length : 0;
    dTitel.replaceChildren("ToDos");
    const zahl = document.createElement("span");
    zahl.className = "d-anzahl";
    zahl.textContent = offen;
    dTitel.append(zahl);
  }
}

// Die Leiste setzt aria-pressed beim Oeffnen/Schliessen des Kalenders selbst
// (kalender.js, setzePanel) - danach hier geradeziehen.
new MutationObserver(dAktualisieren).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

// ---------- Wochenstreifen ----------
function dWocheZeichnen() {
  if (!dHandy() || dAnsicht !== "heute") return;
  const heute = todayStr();
  const tag = dTag || heute;
  const mo = dPlus(tag, -dWtNr(tag));
  let tageTodos = {}, tageTermine = {};
  try {
    tageTodos = nachTagen(kalenderTermine());
    tageTermine = termineNachTagen();
  } catch (e) { /* noch keine Daten - dann eben ohne Punkte */ }
  const knoepfe = [];
  for (let i = 0; i < 7; i++) {
    const d = dPlus(mo, i);
    const b = document.createElement("button");
    b.type = "button";
    b.className = "d-wtag" + (d === heute ? " heute" : "") + (d === tag ? " gewaehlt" : "");
    b.setAttribute("aria-label", dLang(d));
    b.setAttribute("aria-pressed", String(d === tag));
    const wt = document.createElement("span");
    wt.className = "d-wt";
    wt.textContent = D_WT[i];
    const nr = document.createElement("span");
    nr.className = "d-nr";
    nr.textContent = dAusIso(d).getDate();
    const punkte = document.createElement("span");
    punkte.className = "d-punkte";
    // Ein Punkt fuer faellige ToDos, einer fuer Termine - nur, was da ist.
    if ((tageTodos[d] || []).some(t => !t.done)) punkte.append(dPunkt("todo"));
    if ((tageTermine[d] || []).length) punkte.append(dPunkt("termin"));
    b.append(wt, nr, punkte);
    b.addEventListener("click", () => dTagWaehlen(d === heute ? null : d));
    knoepfe.push(b);
  }
  dWoche.replaceChildren(...knoepfe);
}
function dPunkt(art) { const p = document.createElement("i"); p.className = "d-punkt " + art; return p; }

function dTagWaehlen(tag) {
  dTag = tag;
  zeichneTagOben();      // ruft dNachTagOben -> Titel, Streifen
}

// Wischen ueber den Streifen blaettert eine Woche weiter oder zurueck.
let dWischX = null;
dWoche.addEventListener("touchstart", e => { dWischX = e.touches[0].clientX; }, { passive: true });
dWoche.addEventListener("touchend", e => {
  if (dWischX === null) return;
  const dx = e.changedTouches[0].clientX - dWischX;
  dWischX = null;
  if (Math.abs(dx) < 50) return;
  const tag = dPlus(dTag || todayStr(), dx < 0 ? 7 : -7);
  dTagWaehlen(tag === todayStr() ? null : tag);
});

// ---------- Chips im Reiter ToDos ----------
function dChipsZeichnen() {
  if (!dHandy() || dAnsicht !== "todos" || typeof state !== "object" || !state.categories) return;
  const heute = todayStr();
  const offene = state.todos.filter(t => !t.done);
  // Gewaehlter Bereich geloescht (oder andere Liste): zurueck auf Alle.
  if (dFilter !== "alle" && dFilter !== "gew" && !state.categories.some(c => c.id === dFilter)) dFilter = "alle";
  const chips = [dChip("alle", null, "Alle", offene.length, false)];
  const reihe = (typeof bereichsReihenfolge !== "undefined" && bereichsReihenfolge.length)
    ? bereichsReihenfolge.map(id => state.categories.find(c => c.id === id)).filter(Boolean)
    : state.categories;
  for (const c of reihe) {
    const n = offene.filter(t => t.categoryId === c.id);
    if (!n.length) continue;
    chips.push(dChip(c.id, istOhneBereich(c.id) ? null : (c.farbe || "grau"), c.name, n.length,
      n.some(t => t.due && t.due < heute)));
  }
  if (typeof fokErlaubt === "function" && fokErlaubt()) chips.push(dChip("gew", "gew", "Gewohnheiten", "", false));
  dChips.replaceChildren(...chips);
}
function dChip(schluessel, farbe, name, zahl, ueber) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "d-chip" + (dFilter === schluessel ? " an" : "");
  b.setAttribute("aria-pressed", String(dFilter === schluessel));
  if (farbe === "gew") {
    b.insertAdjacentHTML("beforeend", '<svg class="d-chip-symbol" viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M12 21.5c-3.7 0-6.2-2.5-6.2-5.8 0-3.6 2.7-5.4 3.7-8.7.4 1.9 1.7 2.9 2.7 3.3.5-2.6 1.5-5.3 1.1-7.6 3.5 2.3 5 6.2 5 10.2 0 5.9-2.6 8.6-6.3 8.6z"/></svg>');
  } else if (farbe) {
    const p = document.createElement("span");
    p.className = "d-chip-punkt";
    p.style.background = `var(--farbe-${farbe})`;
    b.append(p);
  }
  const n = document.createElement("span");
  n.textContent = name;
  b.append(n);
  if (zahl !== "") {
    const z = document.createElement("span");
    z.className = "d-zahl";
    z.textContent = zahl;
    b.append(z);
  }
  if (ueber) {
    const u = document.createElement("i");
    u.className = "d-ueber";
    u.title = "Enthält Überfälliges";
    b.append(u);
  }
  b.addEventListener("click", () => {
    dFilter = schluessel;
    dNachTagOben();
    window.scrollTo(0, 0);
  });
  return b;
}

function dFilterAnwenden() {
  const bereich = dHandy() && dAnsicht === "todos" && dFilter !== "alle" && dFilter !== "gew" ? dFilter : null;
  dFilterStil.textContent = bereich
    ? `html.d-todos #board .column:not([data-cat="${CSS.escape(bereich)}"]) { display: none; }`
    : "";
  // Gewohnheiten als Filter: der Abschnitt zieht von der Heute-Kachel nach #dGew.
  if (dHandy() && dAnsicht === "todos" && dFilter === "gew") window.fokusOben?.(true, dGew);
}

// "Heute geschafft" gehoert am Handy ans Ende von Heute, vor die Gewohnheiten;
// am PC zurueck in die Heute-Spalte (vor #fokHeute).
function dGeschafftPlatzieren() {
  const g = dGeschafft;
  const tagOben = document.getElementById("tagOben");
  if (!g) return;
  if (dHandy() && dAnsicht === "heute" && tagOben && !tagOben.hidden) {
    const gew = tagOben.querySelector("#fokOben");
    if (gew) tagOben.insertBefore(g, gew);
    else tagOben.appendChild(g);
  } else if (g.closest("#tagOben") || !g.isConnected) {
    const spalte = document.getElementById("kalHeuteSpalte");
    spalte?.insertBefore(g, document.getElementById("fokHeute"));
  }
  window.zeichneGeschafft?.();
}

// Von kalender.js nach jedem Zeichnen des Tages (auch, wenn er gerade nicht
// zu sehen ist) und hier nach jedem Wechsel.
function dNachTagOben() {
  dAktualisieren();
  dWocheZeichnen();
  dChipsZeichnen();
  dFilterAnwenden();
  dGeschafftPlatzieren();
}
window.dNachTagOben = dNachTagOben;

function dAnsichtSetzen(a) {
  dAnsicht = a;
  try { localStorage.setItem(D_ANSICHT_KEY, a); }
  catch (e) { /* voller Speicher - dann eben ungemerkt */ }
  if (a === "heute") dTag = null;
  zeichneTagOben();     // ruft dNachTagOben
  window.scrollTo(0, 0);
}

// ---------- Leiste ----------
// "Heute": Kalender zu (falls offen), dann der Tag. "ToDos" schliesst den
// Kalender schon in kalender.js - hier nur die Ansicht umstellen. Beides nach
// dem Listener in kalender.js, der zuerst laeuft (er ist frueher registriert).
dHeuteKnopf?.addEventListener("click", () => {
  if (kalOffen) schliesseKalender();
  dAnsichtSetzen("heute");
});
dListeKnopf?.addEventListener("click", () => {
  if (!dHandy()) return;
  dAnsichtSetzen("todos");
});

// Fensterbreite ueber die Split-Grenze: neu einordnen.
let dWarHandy = dHandy();
window.addEventListener("resize", () => {
  if (dHandy() === dWarHandy) return;
  dWarHandy = dHandy();
  zeichneTagOben();
});

dAktualisieren();
