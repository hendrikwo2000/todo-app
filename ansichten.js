"use strict";

/* ====================================================================
   Entwurf D (Umbau seit 09.12.2026, Hendriks Wahl aus ToDo-Entwurf-Ruhig).
   Etappe 1: das Handy (alles unter der Split-Grenze von kalender.js, also
   auch das iPad hoch, bis Etappe 2 dort die Seitenleiste bringt).

   Die Leiste unten hat vier Felder: Heute | ToDos | Kalender | Neu.
   - Heute: grosser Titel, Datum, Wochenstreifen mit heute in der Mitte; darunter der Tag
     (#tagOben aus kalender.js), "Heute geschafft" und die Gewohnheiten.
   - ToDos: Umschalter Liste | Matrix (seit 01.01.2027; am PC/iPad steht
     "Matrix" in der Seitenleiste). Liste = die Bereiche. Gewaehlt wird im Bereichsfenster (von links, Knopf
     neben dem Titel; bis 18.12.2026 stand dort eine Chip-Reihe).
   - Kalender: der bisherige Kalender (kalender.js), unveraendert.
   - Neu: das bisherige Neu-Fenster (anlegen.js, Hendriks Wahl).
   Einstellungen und die laufende Uhr stehen oben rechts (.kopf-knoepfe),
   nicht mehr in der Leiste.

   kalender.js fragt hier nach (window.dTagWahl, dVerbirgtTagOben)
   und ruft nach jedem Zeichnen des Tages window.dNachTagOben.
   ==================================================================== */

const D_ANSICHT_KEY = "dAnsicht";
let dAnsicht = "heute";          // "heute" | "todos" | "matrix" | "ueber" (Kalender = kalOffen)
try { const a = localStorage.getItem(D_ANSICHT_KEY); if (a === "todos" || a === "matrix") dAnsicht = a; }
catch (e) { /* kein Speicher - dann eben Heute */ }
let dFilter = "alle";            // "alle" | Bereichs-ID
let dTag = null;                 // im Wochenstreifen gewaehlter Tag, null = heute

const dKopf = document.getElementById("dKopf");
const dTitel = document.getElementById("dTitel");
const dDatum = document.getElementById("dDatum");
const dWoche = document.getElementById("dWoche");
// Bereichsfenster (nur Handy): das Fenster steht in index.html, der Knopf dazu
// wird in dAktualisieren links vor den Titel gesetzt (der Titel wird bei jedem
// Zeichnen neu befuellt, der Knopf bleibt dabei dieselbe Schaltflaeche).
const dFenster = document.getElementById("dFenster");
const dFensterListe = document.getElementById("dFensterListe");
const dFensterKnopf = document.createElement("button");
dFensterKnopf.type = "button";
dFensterKnopf.className = "d-fenster-knopf";
dFensterKnopf.title = "Bereiche";
dFensterKnopf.setAttribute("aria-label", "Bereiche");
dFensterKnopf.setAttribute("aria-haspopup", "dialog");
dFensterKnopf.setAttribute("aria-expanded", "false");
dFensterKnopf.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="3.5"/><path d="M9.5 4.5v15"/></svg>';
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
// Etappe 4 entfernt), D gilt also ueberall (Klasse d-handy - Name aus Etappe 1).
const D_SEITE_AB = 700;
// Ueber matchMedia statt window.innerWidth: innerWidth laesst den Browser vor
// jeder Antwort die Stile neu berechnen, mitten im Neuzeichnen (27.12.2026).
const D_BREIT = window.matchMedia(`(min-width: ${D_SEITE_AB}px)`);
function dKlein() { return !D_BREIT.matches; }
// Laeuft gerade render()? Siehe dNachTagOben.
let dImRender = false;
window.dTagWahl = () => (dAnsicht === "heute" ? dTag : null);
window.dVerbirgtTagOben = () => dAnsicht !== "heute";
try {
  const a = localStorage.getItem(D_ANSICHT_KEY);
  if (a === "ueber" && !dKlein()) dAnsicht = "ueber";
  const f = localStorage.getItem("dFilter");
  // "gew" (Gewohnheiten als Filter) gibt es nirgends mehr: am PC/iPad seit 12.12.2026, am Handy
  // (Chip) seit 18.12.2026 - ein alter Merker fuehrt sonst in eine Ansicht ohne Eintrag davor.
  if (f && f !== "gew") dFilter = f;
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
  wechsel("d-matrix", dAnsicht === "matrix");
  // Ein einzelner Bereich: sein Spaltenkopf (Name, ＋ ToDo, Kopieren) ist der Titel.
  wechsel("d-ein-bereich", dAnsicht === "todos" && dFilter !== "alle");
  // Das Bereichsfenster gibt es nur am Handy im Reiter ToDos - sonst zu.
  if (dFenster.classList.contains("offen") && (!klein || dAnsicht !== "todos" || kal)) dFensterSchliessen(false);
  if (dHeuteKnopf) {
    const an = String(!kal && dAnsicht === "heute");
    if (dHeuteKnopf.getAttribute("aria-pressed") !== an) dHeuteKnopf.setAttribute("aria-pressed", an);
  }
  if (dListeKnopf) {
    const an = String(!kal && (dAnsicht === "todos" || dAnsicht === "matrix"));
    if (dListeKnopf.getAttribute("aria-pressed") !== an) dListeKnopf.setAttribute("aria-pressed", an);
  }
  // Seitenleiste: der gewaehlte Eintrag
  const schluessel = kal ? "kalender" : dAnsicht !== "todos" ? dAnsicht
    : dFilter === "alle" ? "alle" : "b:" + dFilter;
  for (const n of document.querySelectorAll("#dSeite .d-nav[data-d]")) {
    const an = n.dataset.d === schluessel;
    if (n.classList.contains("an") !== an) n.classList.toggle("an", an);
    if (an) n.setAttribute("aria-current", "page"); else n.removeAttribute("aria-current");
  }
  dKopf.hidden = false;
  dTitel.hidden = false;
  for (const k of dUmschalter.children) {
    const an = String(k.dataset.a === dAnsicht);
    if (k.getAttribute("aria-selected") !== an) k.setAttribute("aria-selected", an);
  }

  if (dAnsicht === "matrix") {
    // Wie unter "ToDos" der Listenname mit Wechsler, am PC/iPad "Matrix".
    const meta = typeof listen !== "undefined" && window.lwKnopf ? listen.find(b => b.id === aktiveListe) : null;
    dTitel.replaceChildren(!klein ? "Matrix" : meta ? window.lwKnopf(meta.name, "lw-titelknopf") : "ToDos");
  } else if (dAnsicht === "ueber") {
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
    // Der Titel ist der Listenname mit Pfeil und oeffnet die Listenwahl (listenwahl.js).
    // Ohne Liste (noch nicht geladen): wie frueher.
    const aktive = typeof listen !== "undefined" && window.lwKnopf ? listen.find(b => b.id === aktiveListe) : null;
    dTitel.replaceChildren(aktive ? window.lwKnopf(aktive.name, "lw-titelknopf") : dKlein() ? "ToDos" : "Alle ToDos");
    // Am Handy links vom Titel der Knopf zum Bereichsfenster.
    if (dKlein()) dTitel.prepend(dFensterKnopf);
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
  // Heute steht in der Mitte (3 davor, 3 danach), Pfeile blaettern um 7 Tage -
  // auf allen Geraeten (seit 01.01.2027; vorher ab 700 px Montag bis Sonntag).
  const abstand = Math.round((dAusIso(tag) - dAusIso(heute)) / 864e5);
  const start = dPlus(heute, 7 * Math.round(abstand / 7) - 3);
  let tageTodos = {}, tageTermine = {};
  try {
    tageTodos = nachTagen(kalenderTermine(true));
    tageTermine = termineNachTagen();
  } catch (e) { /* noch keine Daten - dann eben ohne Punkte */ }
  const knoepfe = [];
  for (let i = 0; i < 7; i++) {
    const d = dPlus(start, i);
    const b = document.createElement("button");
    b.type = "button";
    b.className = "d-wtag" + (d === heute ? " heute" : "") + (d === tag ? " gewaehlt" : "");
    b.setAttribute("aria-label", dLang(d));
    b.setAttribute("aria-pressed", String(d === tag));
    const wt = document.createElement("span");
    wt.className = "d-wt";
    wt.textContent = D_WT[dWtNr(d)];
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

// ---------- Filter pruefen ----------
// Seit 18.12.2026 gibt es am Handy keine Chip-Reihe mehr (dafuer das Bereichsfenster
// weiter unten). Uebrig ist die Pruefung, ob der gemerkte Filter noch gilt.
function dFilterPruefen() {
  if (typeof state !== "object" || !state.categories) return;
  // Gewaehlter Bereich geloescht (oder andere Liste): zurueck auf Alle. Ein alter
  // Merker "gew" (Chip Gewohnheiten, bis 18.12.2026) fliegt hier ebenfalls raus.
  if (dFilter !== "alle" && !state.categories.some(c => c.id === dFilter)) dFilter = "alle";
}

// Fuer app.js: ist kein einzelner Bereich gewaehlt?
window.dAlleBereiche = () => dFilter === "alle";
let dAlleZuletzt = true;
let dKleinZuletzt = null;

function dFilterAnwenden() {
  // Erledigte und leere Bereiche haengen davon ab - beim Wechsel neu zeichnen.
  // Ebenso beim Wechsel schmal/breit (Fenster ziehen, iPad drehen).
  if ((dFilter === "alle") !== dAlleZuletzt || dKlein() !== dKleinZuletzt) {
    dAlleZuletzt = dFilter === "alle";
    dKleinZuletzt = dKlein();
    setTimeout(render);
  }
  const bereich = dAnsicht === "todos" && dFilter !== "alle" ? dFilter : null;
  const regel = bereich
    ? `html.d-todos #board .column:not([data-cat="${CSS.escape(bereich)}"]) { display: none; }`
    : "";
  // Nur bei Aenderung schreiben - auch derselbe Text liesse alle Stile verfallen.
  if (dFilterStil.textContent !== regel) dFilterStil.textContent = regel;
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
  // In einer Karte wie dort: als einzelne Kaesten stiessen sie aneinander.
  const karte = document.createElement("div");
  karte.className = "tag-gruppe";
  for (const t of l) karte.append(baueEintrag(t, true, true), baueVerschieben(t));
  ziel.replaceChildren(karte);
  if (l.length > 1) {
    const alle = document.createElement("div");
    alle.className = "schieb schieb-alle";
    alle.appendChild(verschiebeKnopf("Alle auf heute", () => verschiebeFaellige(l, todayStr())));
    ziel.appendChild(alle);
  }
}

// ---------- Matrix (seit 01.01.2027) ----------
// Eisenhower in vier Feldern, nur die offenen ToDos der aktiven Liste.
// "Wichtig" setzt man selbst (Schalter im Neu-/Bearbeiten-Fenster), "eilig"
// ist das Datum: ueberfaellig oder in hoechstens D_EILIG_TAGE Tagen faellig
// (Hendrik, 01.01.2027). Die rote Markierung (isUrgent) bleibt bei morgen.
const D_EILIG_TAGE = 3;
const D_FELDER = [
  ["Sofort machen", "wichtig · eilig", true, true],
  ["Einplanen", "wichtig · nicht eilig", true, false],
  ["Kurz erledigen", "eilig · nicht wichtig", false, true],
  ["Irgendwann", "nicht wichtig · nicht eilig", false, false],
];
function dMatrixZeichnen() {
  const ziel = document.getElementById("dMatrix");
  if (dAnsicht !== "matrix" || typeof state !== "object" || !state.todos) { ziel.replaceChildren(); return; }
  const bereiche = new Map(state.categories.map(c => [c.id, c]));
  // Nach Termin, ohne Termin hinten.
  const offene = state.todos.filter(t => !t.done)
    .sort((a, b) => (a.due || "9999").localeCompare(b.due || "9999"));
  ziel.replaceChildren(...D_FELDER.map(([name, unter, wichtig, eilig]) => {
    const hier = offene.filter(t => !!t.wichtig === wichtig && (!!t.due && t.due <= addDaysStr(D_EILIG_TAGE)) === eilig);
    const feld = document.createElement("section");
    feld.className = "d-feld";
    const kopf = document.createElement("h2");
    const klein = document.createElement("small");
    klein.textContent = unter;
    const zahl = document.createElement("span");
    zahl.textContent = hier.length;
    kopf.append(name, klein, zahl);
    // Dieselben Zeilen wie unter Heute (kalender.js): Abhaken, Uhr, Antippen.
    const karte = document.createElement("div");
    karte.className = "tag-gruppe";
    for (const t of hier) {
      const c = bereiche.get(t.categoryId);
      karte.append(baueEintrag({
        id: t.id, text: t.text, due: t.due, wichtig: !!t.wichtig, boardId: aktiveListe,
        bereich: c && !istOhneBereich(c.id) ? c.name : "", farbe: c ? c.farbe : null,
      }, true, eilig));
    }
    if (!hier.length) {
      const leer = document.createElement("p");
      leer.className = "d-feld-leer";
      leer.textContent = "Nichts";
      karte.append(leer);
    }
    feld.append(kopf, karte);
    return feld;
  }));
}
const dUmschalter = document.getElementById("dUmschalter");
dUmschalter.addEventListener("click", e => {
  const k = e.target.closest("[data-a]");
  if (k && k.dataset.a !== dAnsicht) dAnsichtSetzen(k.dataset.a);
});

// ---------- Seitenleiste ----------
// Die Bereiche der aktiven Liste in der Reihenfolge, die der Nutzer gewaehlt hat
// (Seitenleiste und Bereichsfenster).
function dBereicheInReihenfolge() {
  return (typeof bereichsReihenfolge !== "undefined" && bereichsReihenfolge.length)
    ? bereichsReihenfolge.map(id => state.categories.find(c => c.id === id)).filter(Boolean)
    : state.categories;
}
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

  const knoepfe = [];
  for (const c of dBereicheInReihenfolge()) {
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
  // Die Bereiche gehoeren zur aktiven Liste: ihr Name steht an der Ueberschrift, und die
  // Ueberschrift ist ein Knopf der Listenwahl (listenwahl.js) - am PC ist bei einem einzelnen
  // Bereich der grosse Titel weg, hier kommt man trotzdem an die Listen.
  const bereicheTitel = document.getElementById("dBereicheTitel");
  if (bereicheTitel) {
    const meta = typeof listen !== "undefined" ? listen.find(b => b.id === aktiveListe) : null;
    const text = meta ? `Bereiche · ${meta.name}` : "Bereiche";
    const schluessel = (meta && window.lwKnopf ? "k:" : "t:") + text;
    if (bereicheTitel.dataset.lw !== schluessel) {
      bereicheTitel.dataset.lw = schluessel;
      if (meta && window.lwKnopf) bereicheTitel.replaceChildren(window.lwKnopf(text, "lw-seitenknopf"));
      else bereicheTitel.textContent = text;
    }
  }
}

// ---------- Bereichsfenster (nur Handy) ----------
// Von links, wie in der Claude-App (Hendrik, 18.12.2026: die scrollbare Chip-Reihe
// gefiel ihm nicht). Der Knopf sitzt links neben dem Titel im Reiter ToDos.
// Inhalt: "Alle ToDos" und die Bereiche der aktiven Liste - dieselben Zeilen
// (.d-nav) wie die Seitenleiste am PC, mit Zahl und rotem Punkt bei Ueberfaelligem.
// Ein Tipp waehlt den Bereich und schliesst das Fenster.
function dFensterZeichnen() {
  if (typeof state !== "object" || !state.categories) return;
  const heute = todayStr();
  const offene = state.todos.filter(t => !t.done);
  const eintraege = [dFensterEintrag("alle", null, "Alle ToDos", offene.length, false)];
  for (const c of dBereicheInReihenfolge()) {
    const n = offene.filter(t => t.categoryId === c.id);
    // "Ohne Bereich" nur, wenn darin etwas liegt; echte Bereiche immer (wie die Seitenleiste).
    if (istOhneBereich(c.id) && !n.length) continue;
    eintraege.push(dFensterEintrag(c.id, istOhneBereich(c.id) ? "ohne" : (c.farbe || "grau"), c.name, n.length,
      n.some(t => t.due && t.due < heute)));
  }
  dFensterListe.replaceChildren(...eintraege);
  const meta = typeof listen !== "undefined" ? listen.find(b => b.id === aktiveListe) : null;
  document.getElementById("dFensterTitel").textContent = meta ? `Bereiche · ${meta.name}` : "Bereiche";
}
function dFensterEintrag(schluessel, farbe, name, zahl, ueber) {
  const an = dAnsicht === "todos" && dFilter === schluessel;
  const b = document.createElement("button");
  b.type = "button";
  b.className = "d-nav" + (an ? " an" : "");
  b.dataset.f = schluessel;
  if (an) b.setAttribute("aria-current", "page");
  if (farbe === null) {
    // "Alle ToDos": das Haken-Symbol aus der Seitenleiste
    b.insertAdjacentHTML("beforeend", '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="M8.3 12.2l2.5 2.5 4.9-5.1"/></svg>');
  } else {
    const p = document.createElement("span");
    p.className = "d-nav-punkt";
    p.style.background = farbe === "ohne" ? "var(--muted)" : `var(--farbe-${farbe})`;
    b.append(p);
  }
  const text = document.createElement("span");
  text.textContent = name;
  b.append(text);
  if (ueber) {
    const u = document.createElement("i");
    u.className = "d-ueber-punkt";
    u.title = "Enthält Überfälliges";
    b.append(u);
  }
  const z = document.createElement("span");
  z.className = "d-nzahl";
  z.textContent = zahl || "";
  b.append(z);
  return b;
}
function dFensterOeffnen() {
  dFensterZeichnen();
  dFenster.classList.add("offen");
  dFensterKnopf.setAttribute("aria-expanded", "true");
  // Tastatur und Sprachausgabe: auf den gewaehlten Eintrag
  (dFensterListe.querySelector(".an") || dFensterListe.firstElementChild)?.focus({ preventScroll: true });
}
function dFensterSchliessen(fokus) {
  if (!dFenster.classList.contains("offen")) return;
  dFenster.classList.remove("offen");
  dFensterKnopf.setAttribute("aria-expanded", "false");
  if (fokus) dFensterKnopf.focus({ preventScroll: true });
}
dFensterKnopf.addEventListener("click", dFensterOeffnen);
dFenster.addEventListener("click", e => {
  if (e.target.closest(".d-fenster-schleier")) return dFensterSchliessen(true);
  const b = e.target.closest(".d-nav[data-f]");
  if (!b) return;
  dWaehle("todos", b.dataset.f);
  dFensterSchliessen(false);
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && dFenster.classList.contains("offen")) dFensterSchliessen(true);
});
// Wischen nach links schliesst - wie in der Claude-App.
let dFensterX = null, dFensterY = null;
dFenster.addEventListener("touchstart", e => { dFensterX = e.touches[0].clientX; dFensterY = e.touches[0].clientY; }, { passive: true });
dFenster.addEventListener("touchend", e => {
  if (dFensterX === null) return;
  const dx = e.changedTouches[0].clientX - dFensterX;
  const dy = e.changedTouches[0].clientY - dFensterY;
  dFensterX = null;
  if (dx < -50 && Math.abs(dx) > Math.abs(dy) * 1.5) dFensterSchliessen(true);
}, { passive: true });

// Ein Eintrag der Seitenleiste: Ansicht + Filter setzen.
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
  if (d === "heute" || d === "ueber" || d === "matrix") return dWaehle(d);
  if (d === "alle") return dWaehle("todos", d);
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

// "Heute geschafft" gehoert am Tablet und PC ans Ende von Heute, vor die
// Gewohnheiten. Sonst - und am Handy seit 26.12.2026 immer (Hendrik: zu viel) -
// ist der Block aus der Seite genommen; dGeschafft haelt ihn fest.
function dGeschafftPlatzieren() {
  const g = dGeschafft;
  const tagOben = document.getElementById("tagOben");
  if (!g) return;
  if (dAnsicht === "heute" && !istKlein() && tagOben && !tagOben.hidden) {
    const gew = tagOben.querySelector("#fokOben");
    if (gew) tagOben.insertBefore(g, gew);
    else tagOben.appendChild(g);
  } else {
    g.remove();
  }
  window.zeichneGeschafft?.();
}

// Von kalender.js nach jedem Zeichnen des Tages (auch, wenn er gerade nicht
// zu sehen ist) und hier nach jedem Wechsel.
function dNachTagOben() {
  dFilterPruefen();      // prueft, ob der gewaehlte Bereich noch existiert
  dAktualisieren();
  // Mitten in render() steht noch das alte Board: dann nur, was den Neuaufbau
  // betrifft (Klassen, Filter, die Hoehe des Tags). Der Rest folgt genau einmal
  // danach (seit 27.12.2026, vorher alles zweimal).
  if (dImRender) {
    dFilterAnwenden();
    dGeschafftPlatzieren();
    return;
  }
  dWocheZeichnen();
  dFilterAnwenden();
  dUeberZeichnen();
  dMatrixZeichnen();
  dSeiteZeichnen();
  if (dFenster.classList.contains("offen")) dFensterZeichnen();   // Zahlen nachziehen, solange es offen ist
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

// Nach jedem Zeichnen der Liste (app.js, render) Seitenleiste und
// Zahlen nachziehen - zeichneTagOben laeuft dabei nicht in jedem Fall.
const dRenderAlt = render;
render = function () {
  dImRender = true;
  try { dRenderAlt.apply(this, arguments); }
  finally { dImRender = false; }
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
