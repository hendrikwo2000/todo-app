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
const dListenChips = document.getElementById("dListenChips");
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

// Etappe 2 (09.12.2026): ab D_SEITE_AB steht links die Seitenleiste (#dSeite)
// statt der Leiste unten. Dort gibt es zusaetzlich die Ansicht "ueber"
// (Ueberfaellig); "Alle ToDos", ein Bereich und "Gewohnheiten" sind
// dAnsicht "todos" mit dem passenden dFilter - wie die Chips am Handy.
// Den Split (Kalender fest daneben) gibt es nicht mehr (Etappe 2, Code in
// Etappe 4 entfernt), D gilt also ueberall (dHandy - Name aus Etappe 1).
const D_SEITE_AB = 700;
function dKlein() { return window.innerWidth < D_SEITE_AB; }
function dHandy() { return true; }
window.dHandy = dHandy;
window.dTagWahl = () => (dAnsicht === "heute" ? dTag : null);
window.dVerbirgtTagOben = () => dAnsicht !== "heute";
try {
  const a = localStorage.getItem(D_ANSICHT_KEY);
  if (a === "ueber" && !dKlein()) dAnsicht = "ueber";
  const f = localStorage.getItem("dFilter");
  if (f) dFilter = f;
} catch (e) { /* kein Speicher */ }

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
  const klein = dKlein();
  const kal = h.classList.contains("kal-offen");
  const wechsel = (k, an) => { if (h.classList.contains(k) !== an) h.classList.toggle(k, an); };
  wechsel("d-handy", true);
  wechsel("d-klein", klein);
  wechsel("d-gross", !klein);
  wechsel("d-heute", dAnsicht === "heute");
  wechsel("d-todos", dAnsicht === "todos");
  wechsel("d-ueber", dAnsicht === "ueber");
  wechsel("d-gew-filter", dAnsicht === "todos" && dFilter === "gew");
  // Ein einzelner Bereich: sein Spaltenkopf (Name, ＋ ToDo, Kopieren) ist der Titel.
  wechsel("d-ein-bereich", dAnsicht === "todos" && dFilter !== "alle" && dFilter !== "gew");
  if (dHeuteKnopf) {
    const an = String(!kal && dAnsicht === "heute");
    if (dHeuteKnopf.getAttribute("aria-pressed") !== an) dHeuteKnopf.setAttribute("aria-pressed", an);
  }
  if (dListeKnopf) {
    const an = String(!kal && dAnsicht === "todos");
    if (dListeKnopf.getAttribute("aria-pressed") !== an) dListeKnopf.setAttribute("aria-pressed", an);
  }
  // Seitenleiste: der gewaehlte Eintrag
  const schluessel = kal ? "kalender" : dAnsicht !== "todos" ? dAnsicht
    : dFilter === "alle" ? "alle" : dFilter === "gew" ? "gew" : "b:" + dFilter;
  for (const n of document.querySelectorAll("#dSeite .d-nav[data-d]")) {
    const an = n.dataset.d === schluessel;
    if (n.classList.contains("an") !== an) n.classList.toggle("an", an);
    if (an) n.setAttribute("aria-current", "page"); else n.removeAttribute("aria-current");
  }
  dKopf.hidden = false;
  dTitel.hidden = false;

  if (dAnsicht === "ueber") {
    dTitel.replaceChildren("Überfällig");
    const zahl = document.createElement("span");
    zahl.className = "d-anzahl";
    zahl.textContent = dUeberfaellige().length;
    dTitel.append(zahl);
  } else if (dAnsicht === "heute") {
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
    // Am Handy "ToDos" (Filter per Chips), an der Seitenleiste der Eintrag.
    dTitel.replaceChildren(dKlein() ? "ToDos" : dFilter === "gew" ? "Gewohnheiten" : "Alle ToDos");
    if (dFilter === "gew" && !dKlein()) return;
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
  if (dAnsicht !== "heute") return;
  const heute = todayStr();
  const tag = dTag || heute;
  const mo = dPlus(tag, -dWtNr(tag));
  let tageTodos = {}, tageTermine = {};
  try {
    tageTodos = nachTagen(kalenderTermine(true));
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
  // Dezente Pfeile links und rechts: eine Woche zurueck / vor (Hendrik,
  // 09.12.2026). Wischen bleibt daneben erhalten.
  const pfeil = (richtung) => {
    const p = document.createElement("button");
    p.type = "button";
    p.className = "d-wpfeil";
    const text = richtung < 0 ? "Woche früher" : "Woche später";
    p.title = text;
    p.setAttribute("aria-label", text);
    p.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${richtung < 0 ? "M14.5 6l-6 6 6 6" : "M9.5 6l6 6-6 6"}"/></svg>`;
    p.addEventListener("click", () => {
      const ziel = dPlus(tag, 7 * richtung);
      dTagWaehlen(ziel === heute ? null : ziel);
    });
    return p;
  };
  dWoche.replaceChildren(pfeil(-1), ...knoepfe, pfeil(1));
}
function dPunkt(art) { const p = document.createElement("i"); p.className = "d-punkt d-punkt-" + art; return p; }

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

// ---------- Listenwahl am Handy ----------
// Seit 12.12.2026 (Hendriks Wahl): Chips ueber den Bereichs-Chips im Reiter ToDos statt der
// kleinen Pille unter dem Titel. Nur ab zwei Listen. Ein Tipp wechselt die aktive Liste
// (wechsleListe, app.js); Anlegen, Teilen und Loeschen bleiben in den Einstellungen.
function dListenChipsZeichnen() {
  const zeigen = dKlein() && dAnsicht === "todos" && typeof listen !== "undefined" && listen.length > 1;
  if (!zeigen) { if (dListenChips.childElementCount) dListenChips.replaceChildren(); return; }
  const links = dListenChips.scrollLeft;
  dListenChips.replaceChildren(...listen.map(b => {
    const k = document.createElement("button");
    k.type = "button";
    const aktiv = b.id === aktiveListe;
    k.className = "d-chip d-liste-chip" + (aktiv ? " an" : "");
    k.setAttribute("aria-pressed", String(aktiv));
    const n = document.createElement("span");
    n.textContent = b.name;
    k.append(n);
    if (!b.istEigen && b.besitzerName) {
      const von = document.createElement("span");
      von.className = "d-von";
      von.textContent = b.besitzerName;
      k.append(von);
      k.title = `von ${b.besitzerName}`;
    }
    k.addEventListener("click", () => { if (b.id !== aktiveListe) wechsleListe(b.id); });
    return k;
  }));
  dListenChips.scrollLeft = links;
}

// ---------- Chips im Reiter ToDos ----------
function dChipsZeichnen() {
  dListenChipsZeichnen();
  if (typeof state !== "object" || !state.categories) return;
  // Gewaehlter Bereich geloescht (oder andere Liste): zurueck auf Alle.
  if (dFilter !== "alle" && dFilter !== "gew" && !state.categories.some(c => c.id === dFilter)) dFilter = "alle";
  if (!dKlein() || dAnsicht !== "todos") return;
  const heute = todayStr();
  const offene = state.todos.filter(t => !t.done);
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
    u.className = "d-ueber-punkt";
    u.title = "Enthält Überfälliges";
    b.append(u);
  }
  b.addEventListener("click", () => dWaehle("todos", schluessel));
  return b;
}

function dFilterAnwenden() {
  const bereich = dAnsicht === "todos" && dFilter !== "alle" && dFilter !== "gew" ? dFilter : null;
  dFilterStil.textContent = bereich
    ? `html.d-todos #board .column:not([data-cat="${CSS.escape(bereich)}"]) { display: none; }`
    : "";
  // Gewohnheiten als Filter: der Abschnitt zieht von der Heute-Kachel nach #dGew.
  if (dAnsicht === "todos" && dFilter === "gew") window.fokusOben?.(true, dGew);
}

// ---------- Ansicht "Ueberfaellig" (nur PC/iPad) ----------
function dUeberfaellige() {
  const heute = todayStr();
  try { return kalenderTermine(true).filter(t => t.due < heute).sort((a, b) => a.due.localeCompare(b.due)); }
  catch (e) { return []; }
}
function dUeberZeichnen() {
  const ziel = document.getElementById("dUeber");
  if (dAnsicht !== "ueber") { ziel.replaceChildren(); return; }
  const l = dUeberfaellige();
  if (!l.length) {
    const p = document.createElement("p");
    p.className = "d-leer";
    p.textContent = "Nichts überfällig.";
    ziel.replaceChildren(p);
    return;
  }
  // Dieselben Zeilen wie unter Heute (kalender.js) - Abhaken, Uhr, Antippen inklusive.
  ziel.replaceChildren(...l.map(t => baueEintrag(t, true, true)));
}

// ---------- Seitenleiste ----------
function dSeiteZeichnen() {
  if (typeof state !== "object" || !state.categories) return;
  const heute = todayStr();
  const offene = state.todos.filter(t => !t.done);
  const setze = (k, n) => { const e = document.querySelector(`#dSeite [data-zahl="${k}"]`); if (e) e.textContent = n || ""; };
  let tagZahl = 0;
  try { tagZahl = (nachTagen(kalenderTermine(true))[heute] || []).length; } catch (e) { /* noch keine Daten */ }
  const ueber = dUeberfaellige().length;
  setze("heute", tagZahl + ueber);
  setze("ueber", ueber);
  setze("alle", offene.length);
  document.querySelector('#dSeite [data-d="ueber"]')?.classList.toggle("rot", ueber > 0);
  const gewKnopf = document.getElementById("dNavGew");
  if (gewKnopf) gewKnopf.hidden = !(typeof fokErlaubt === "function" && fokErlaubt());

  const reihe = (typeof bereichsReihenfolge !== "undefined" && bereichsReihenfolge.length)
    ? bereichsReihenfolge.map(id => state.categories.find(c => c.id === id)).filter(Boolean)
    : state.categories;
  const knoepfe = [];
  for (const c of reihe) {
    const n = offene.filter(t => t.categoryId === c.id).length;
    // "Ohne Bereich" nur, wenn darin etwas liegt; echte Bereiche immer.
    if (istOhneBereich(c.id) && !n) continue;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "d-nav";
    b.dataset.d = "b:" + c.id;
    const p = document.createElement("span");
    p.className = "d-nav-punkt";
    p.style.background = istOhneBereich(c.id) ? "var(--muted)" : `var(--farbe-${c.farbe || "grau"})`;
    const name = document.createElement("span");
    name.textContent = c.name;
    const z = document.createElement("span");
    z.className = "d-nzahl";
    z.textContent = n || "";
    b.append(p, name, z);
    knoepfe.push(b);
  }
  document.getElementById("dSeiteBereiche").replaceChildren(...knoepfe);
  dListenNameSetzen();
}

// Ein Eintrag der Seitenleiste (oder ein Chip): Ansicht + Filter setzen.
function dWaehle(ansicht, filter) {
  if (filter) {
    dFilter = filter;
    try { localStorage.setItem("dFilter", filter); } catch (e) { /* egal */ }
  }
  if (kalOffen) schliesseKalender();
  dAnsichtSetzen(ansicht);
}

document.getElementById("dSeite").addEventListener("click", e => {
  const n = e.target.closest(".d-nav[data-d]");
  if (!n) return;
  const d = n.dataset.d;
  if (d === "kalender") { if (!kalOffen) oeffneKalender(); return; }
  if (d === "heute" || d === "ueber") return dWaehle(d);
  if (d === "alle" || d === "gew") return dWaehle("todos", d);
  if (d.startsWith("b:")) return dWaehle("todos", d.slice(2));
});

// ToDo mit der Maus auf einen Bereich der Seitenleiste ziehen = dorthin
// verschieben (Etappe 3 nachgeholt). Am Container, weil dSeiteZeichnen die
// Knoepfe bei jedem render() neu baut. Ins neue Bereich ohne Thema; auf den
// eigenen Bereich passiert nichts. Am Finger (iPad) geht das nicht - das
// Ziehen dort (fingerZug in app.js) kennt die Seitenleiste nicht.
const dSeiteBereiche = document.getElementById("dSeiteBereiche");
function dZielBereich(e) {
  if (!draggedId) return null;
  const n = e.target.closest('.d-nav[data-d^="b:"]');
  if (!n) return null;
  const t = findTodo(draggedId);
  const id = n.dataset.d.slice(2);
  if (!t || t.categoryId === id || !state.categories.some(c => c.id === id)) return null;
  return { n, id };
}
function dZielWeg() { dSeiteBereiche.querySelectorAll(".drop-ziel").forEach(x => x.classList.remove("drop-ziel")); }
dSeiteBereiche.addEventListener("dragover", e => {
  const z = dZielBereich(e);
  dZielWeg();
  if (!z) return;
  e.preventDefault();
  e.dataTransfer.dropEffect = "move";
  z.n.classList.add("drop-ziel");
});
dSeiteBereiche.addEventListener("dragleave", e => { if (!dSeiteBereiche.contains(e.relatedTarget)) dZielWeg(); });
dSeiteBereiche.addEventListener("drop", e => {
  const z = dZielBereich(e);
  dZielWeg();
  if (!z) return;
  e.preventDefault();
  const id = draggedId;
  versteckeOhneZone();
  verschiebeToDo(id, z.id, null, null);
});

// "Heute geschafft" gehoert am Handy ans Ende von Heute, vor die Gewohnheiten;
// am PC zurueck in die Heute-Spalte (vor #fokHeute).
function dGeschafftPlatzieren() {
  const g = dGeschafft;
  const tagOben = document.getElementById("tagOben");
  if (!g) return;
  if (dAnsicht === "heute" && tagOben && !tagOben.hidden) {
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
  dChipsZeichnen();      // prueft auch, ob der gewaehlte Bereich noch existiert
  dAktualisieren();
  dWocheZeichnen();
  dFilterAnwenden();
  dUeberZeichnen();
  dSeiteZeichnen();
  dAktualisieren();      // die Seitenleiste ist neu - gewaehlten Eintrag markieren
  dGeschafftPlatzieren();
  // Detailfenster (bearbeiten.js): gewaehlte Zeile markieren, Felder nachziehen.
  window.bearbeitenNachRender?.();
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
dListeKnopf?.addEventListener("click", () => dAnsichtSetzen("todos"));

// Fensterbreite ueber die Grenze der Seitenleiste: neu einordnen. Am Handy
// gibt es keine Ansicht "Ueberfaellig" - dort steht es oben in Heute.
let dWarKlein = dKlein();
window.addEventListener("resize", () => {
  if (dKlein() === dWarKlein) return;
  dWarKlein = dKlein();
  if (dWarKlein && dAnsicht === "ueber") dAnsicht = "heute";
  zeichneTagOben();
});

// ---------- Listen-Wechsel im Kopf der Seitenleiste ----------
// Gleiche Liste wie das Menue am Titel (app.js, aktualisiereMenue), aber immer
// sichtbar - bei einer einzigen Liste fand Hendrik den Wechsel sonst nicht.
// Darunter "Listen verwalten" (Einstellungen > ToDo > Listen).
const dListenKnopf = document.getElementById("dListenKnopf");
const dListenMenue = document.getElementById("dListenMenue");
function dListenNameSetzen() {
  if (typeof listen === "undefined") return;
  const meta = listen.find(b => b.id === aktiveListe);
  const name = meta ? meta.name : "ToDo-Liste";
  const ziel = document.getElementById("dListenName");
  if (ziel.textContent !== name) ziel.textContent = name;
}
function dListenMenueZu() {
  dListenMenue.hidden = true;
  dListenKnopf.setAttribute("aria-expanded", "false");
}
dListenKnopf.addEventListener("click", () => {
  if (!dListenMenue.hidden) return dListenMenueZu();
  const eintraege = listen.map(b => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.setAttribute("role", "menuitem");
    btn.className = "menue-eintrag" + (b.id === aktiveListe ? " aktiv" : "");
    const n = document.createElement("span");
    n.textContent = b.name;
    btn.append(n);
    if (!b.istEigen && b.besitzerName) {
      const von = document.createElement("span");
      von.className = "menue-von";
      von.textContent = `von ${b.besitzerName}`;
      btn.append(von);
    }
    btn.addEventListener("click", () => { dListenMenueZu(); if (b.id !== aktiveListe) wechsleListe(b.id); });
    return btn;
  });
  const verwalten = document.createElement("button");
  verwalten.type = "button";
  verwalten.setAttribute("role", "menuitem");
  verwalten.className = "menue-eintrag d-listen-verwalten";
  verwalten.textContent = "Listen verwalten …";
  verwalten.addEventListener("click", () => { dListenMenueZu(); oeffneEinstellungenBei("todo", "listen"); });
  dListenMenue.replaceChildren(...eintraege, verwalten);
  dListenMenue.hidden = false;
  dListenKnopf.setAttribute("aria-expanded", "true");
});
document.addEventListener("click", e => {
  if (dListenMenue.hidden || e.target.closest(".d-listen-wahl")) return;
  dListenMenueZu();
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && !dListenMenue.hidden) { dListenMenueZu(); dListenKnopf.focus(); }
});

// Nach jedem Zeichnen der Liste (app.js, render) Seitenleiste, Chips und
// Zahlen nachziehen - zeichneTagOben laeuft dabei nicht in jedem Fall.
const dRenderAlt = render;
render = function () {
  dRenderAlt.apply(this, arguments);
  dNachTagOben();
};

// Umschalten ToDo | Termin im Neu-Fenster (anlegen.js, kalender.js): zwei
// Fenster, die sich als eins ausgeben. Beim Wechsel setzen sie html.d-wechsel,
// damit das zweite nicht noch einmal einfaehrt (design-d.css). Die Klasse darf
// erst fallen, wenn beide zu sind - fiele sie vorher, startete die Einfahrt
// beim Entfernen von "animation: none" von selbst.
{
  const dPaar = ["anlegenPopup", "kalTerminPopup"].map(id => document.getElementById(id));
  const dBeobachter = new MutationObserver(() => {
    if (dPaar.every(p => p.hidden)) document.documentElement.classList.remove("d-wechsel");
  });
  for (const p of dPaar) dBeobachter.observe(p, { attributes: true, attributeFilter: ["hidden"] });
}

dAktualisieren();
