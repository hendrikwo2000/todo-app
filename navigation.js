"use strict";

/* ====================================================================
   Die Leiste ToDos | Kalender | ＋ | Zeit | Einstellungen (seit 15.11.2026).
   Ein einziges Element (#fusszeile in index.html - der Name stammt aus der
   ersten Fassung, die es nur am Handy gab).

   Seit 19.11.2026 steht sie nur noch UNTEN, am Handy und am iPad (alles unter
   1000 px, der Split-Grenze in kalender.js). Am PC gibt es sie nicht mehr:
   Hendrik hat den Kalender dort immer an, Kalender und Heute schalten die
   Einstellungen, und Uhr, ＋ und Zahnrad stehen als eigene Knoepfe in der
   Kopfzeile (.kopf-knoepfe in index.html). Vorher hing navigation.js die
   Leiste am PC/iPad in die Kopfzeile bzw. in die Zeile oben im Kalender um.
   Die Knoepfe sind an ihren Klassen verdrahtet (.fuss-ansicht in
   kalender.js, .timer-knopf in zeiterfassung.js, .ein-knopf in app.js,
   .neu-knopf in anlegen.js) - die Kopfzeilen-Knoepfe am PC tragen dieselben.

   Zweite Aufgabe: Einstellungen und Zeit sind unten wie eigene Ansichten -
   ihre Fenster lassen die Leiste stehen (style.css), das Feld leuchtet, und
   ein Tipp auf ein anderes Feld schliesst sie (Hendrik: "wenn man auf
   Einstellungen geht, verschwindet die Fusszeile, soll nicht so sein").
   ==================================================================== */

const navLeiste = document.getElementById("fusszeile");
navLeiste.classList.add("unten");

// Kopfzeile am PC: sobald die Seite gescrollt ist, wird sie zur schmalen,
// durchscheinenden Leiste (style.css, html.kopf-klein; seit 19.11.2026).
// Dazu (seit 23.11.2026, Liquid Glass): die schwebende Leiste unten wird beim
// Runterscrollen schmaler (nur Symbole, html.leiste-klein) und beim
// Hochscrollen wieder voll - wie die Tab-Leiste in iOS 26.
let navLetztesY = window.scrollY;
function navKopfKlein() {
  const y = window.scrollY;
  document.documentElement.classList.toggle("kopf-klein", y > 4);
  if (Math.abs(y - navLetztesY) < 8) return;
  document.documentElement.classList.toggle("leiste-klein", y > navLetztesY && y > 60);
  navLetztesY = y;
}
window.addEventListener("scroll", navKopfKlein, { passive: true });
navKopfKlein();

// ---------- Fenster der Leiste ----------
// Einstellungen samt den Fenstern, die man aus ihnen oeffnet (Hilfe, Verlauf
// & Statistik der Gewohnheiten), und Zeit samt Statistik.
function navSchliesseEinstellungen(auchHauptfenster) {
  if (auchHauptfenster) einstellungenPopup.hidden = true;
  gewFensterSchliessen();
  hilfeSchliessen();
}

function navSchliesseZeit(auchHauptfenster) {
  if (auchHauptfenster && !document.getElementById("timerPopup").hidden) ztSchliesse();
  ztSchliesseStatistik();
}

// In der Einfangphase, also VOR dem eigentlichen Knopf: wer auf "Zeit" tippt,
// waehrend die Einstellungen offen sind, bekommt erst die Einstellungen zu und
// dann das Zeit-Fenster - sonst laegen beide uebereinander. Ein Tipp auf das
// eigene Feld schliesst nur die Unterfenster (Hilfe, Statistik); das Hauptfenster
// oeffnet bzw. schliesst der Knopf danach selbst (Zeit: zweiter Tipp = zu).
//
// Seit 20.12.2026 gilt das fuer ALLE Menuepunkte, nicht nur fuer die Leiste unten:
// auch die Seitenleiste (PC/iPad) und die Knoepfe der Kopfzeile (PC). Vorher blieb
// dort das Zeit-Fenster offen, wenn man die Einstellungen oeffnete (Hendrik).
const NAV_KNOEPFE = ".fuss-knopf, .kopf-knopf, #dSeite .d-nav, #dSeite .d-neu-knopf, #dSeite .d-zahnrad, #dSeite .lw-anker";
document.addEventListener("click", e => {
  const knopf = e.target instanceof Element ? e.target.closest(NAV_KNOEPFE) : null;
  if (!knopf) return;
  const einstellungen = knopf.classList.contains("ein-knopf");
  const zeit = knopf.classList.contains("timer-knopf");
  navSchliesseEinstellungen(!einstellungen);
  navSchliesseZeit(!zeit);
}, true);

// ---------- Offene Fenster: die Seite dahinter steht still ----------
// Ein senkrechter Wisch darf nur das bewegen, was IM obersten Fenster noch
// scrollen kann. Alles andere (Schleier, Fenster ohne Ueberlaenge, Liste am
// Anschlag) wird verworfen - overflow: hidden und overscroll-behavior reichen
// Safari dafuer nicht.
const FENSTER = ".d-fenster.offen, .admin-popup:not([hidden]), .kal-popup:not([hidden]), .lw-huelle";
// Was als Spalte NEBEN der Liste steht (PC/iPad), sperrt nichts.
function fensterSperrt(f) {
  if (f.matches(".d-detail")) return false;
  return !(document.documentElement.classList.contains("d-gross")
    && f.matches("#anlegenPopup, #kalTerminPopup, #kalTagPopup"));
}
let fensterZug = null;
document.addEventListener("touchstart", e => {
  const t = e.touches[0];
  fensterZug = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null;
}, { passive: true, capture: true });
document.addEventListener("touchmove", e => {
  if (!fensterZug || e.touches.length !== 1 || !e.cancelable) return;
  const t = e.touches[0];
  const dx = t.clientX - fensterZug.x, dy = t.clientY - fensterZug.y;
  fensterZug.x = t.clientX;
  fensterZug.y = t.clientY;
  if (Math.abs(dy) <= Math.abs(dx)) return;
  if (![...document.querySelectorAll(FENSTER)].some(fensterSperrt)) return;
  const fenster = e.target.closest?.(FENSTER);
  // Unter dem Finger etwas, das in DIESE Richtung noch scrollen kann?
  for (let el = fenster && e.target; el && el !== fenster.parentElement; el = el.parentElement) {
    const rest = dy > 0 ? el.scrollTop : el.scrollHeight - el.clientHeight - el.scrollTop;
    if (rest > 1 && /auto|scroll/.test(getComputedStyle(el).overflowY)) return;
  }
  e.preventDefault();
}, { passive: false });
