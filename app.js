"use strict";

/* ---------- Symbole (seit 18.11.2026, iOS-Look) ----------
   Gezeichnete Linien im Stil der SF Symbols statt Emoji - Emoji sehen auf
   jedem System anders aus und passen nicht zur Leiste. Gleiche Form wie in
   Tageswerte: 24er Raster, runde Enden, Strichstaerke per CSS (.sym). */
const SYMBOL_PFADE = {
  kalender: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  sanduhr: '<path d="M7 3.5h10M7 20.5h10M8 3.5v2.8c0 3 4 4.2 4 5.7s-4 2.7-4 5.7v2.8M16 3.5v2.8c0 3-4 4.2-4 5.7s4 2.7 4 5.7v2.8"/>',
  ordner: '<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.2h7a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',
  etikett: '<path d="M3.5 12.2V5.5a2 2 0 0 1 2-2h6.7l8.3 8.3a2 2 0 0 1 0 2.8l-5.9 5.9a2 2 0 0 1-2.8 0z"/><circle class="voll" cx="8" cy="8" r="1.5"/>',
  checkliste: '<path d="M3.5 6.5l1.6 1.6 2.8-3M3.5 13.5l1.6 1.6 2.8-3M11 7h9.5M11 14h9.5M11 19.5h6"/>',
  stift: '<path d="M15 5l4 4M4 20l1-5L16 4l4 4L9 19z"/>',
  uhr: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.6 1.6M9.8 3h4.4M12 3v3"/>',
  papierkorb: '<path d="M4.5 6.5h15M9.5 6.5V4.5h5v2M6.5 6.5l1 13a1.5 1.5 0 0 0 1.5 1.4h6a1.5 1.5 0 0 0 1.5-1.4l1-13M10 10.5v6.5M14 10.5v6.5"/>',
  kopieren: '<rect x="8.5" y="8.5" width="11" height="12" rx="2.2"/><path d="M15.5 8.5V6a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h2"/>',
  teilen: '<path d="M12 15V3.8M8.2 7.4L12 3.6l3.8 3.8M8 10.5H7.5a2 2 0 0 0-2 2v6.5a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-6.5a2 2 0 0 0-2-2H16"/>',
  kreuz: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  flamme: '<path class="voll" d="M12 21.5c-3.7 0-6.2-2.5-6.2-5.8 0-3.6 2.7-5.4 3.7-8.7.4 1.9 1.7 2.9 2.7 3.3.5-2.6 1.5-5.3 1.1-7.6 3.5 2.3 5 6.2 5 10.2 0 5.9-2.6 8.6-6.3 8.6z"/>',
  zahnrad: '<circle cx="12" cy="12" r="3.2"/><path d="M10.2 4.8l.4-2.3h2.8l.4 2.3 2 .8 1.9-1.4 2 2-1.4 1.9.8 2 2.3.4v2.8l-2.3.4-.8 2 1.4 1.9-2 2-1.9-1.4-2 .8-.4 2.3h-2.8l-.4-2.3-2-.8-1.9 1.4-2-2 1.4-1.9-.8-2-2.3-.4v-2.8l2.3-.4.8-2-1.4-1.9 2-2 1.9 1.4z"/>',
};
function symbolSvg(name, klasse = "") {
  return `<svg class="sym${klasse ? " " + klasse : ""}" viewBox="0 0 24 24" aria-hidden="true">${SYMBOL_PFADE[name] || ""}</svg>`;
}
// Knopf-Inhalt: Symbol, dahinter optional ein Text.
function symbolMitText(name, text) {
  return symbolSvg(name) + (text ? `<span>${escapeHtml(text)}</span>` : "");
}

/* ====================================================================
   ToDo-Liste – Board-Ansicht (Cloud-Version)
   - Eigenes, einklappbares Eingabefeld pro Spalte (Termin per Kalender-Icon)
   - Bereichsname und ToDo werden per Doppelklick bearbeitet
   - Erledigte ToDos unten in jeder Spalte (einklappbar, aufräumbar)
   - Verschieben zwischen Bereichen UND Umsortieren termin-loser ToDos
     per Drag & Drop
   - Heller / dunkler Modus
   Daten liegen in einer Cloudflare-D1-Datenbank und werden bei jeder
   Aenderung ueber /api/todos zurueckgeschrieben, damit alle Geraete
   denselben Stand sehen.
   ==================================================================== */

// ---------- Cloud-Speicher ----------
// Alles laeuft ueber /api/todos (siehe functions/api/todos.js). Die App kennt
// weder Datenbank noch Zugangsdaten - wer angemeldet ist, entscheidet das
// Sitzungs-Cookie, und der Server liefert nur die eigenen Daten aus.
const API_BASE = "/api/todos";

// Mehrere Listen (boards) liegen zugleich im Speicher. `state` zeigt immer auf
// die gerade aktive Liste - so arbeitet der ganze Render- und Bearbeiten-Code
// unveraendert auf state.categories / state.todos weiter, ohne von den Listen
// zu wissen.
let listen = [];           // Metadaten je Liste (Form siehe /api/todos)
let daten = {};            // { [listeId]: { categories, themen, todos } }
let aktiveListe = null;    // id der aktiven Liste (oder null: keine Liste)
let state = { categories: [], themen: [], todos: [], unterpunkte: [] };
let editingId = null;      // id des ToDos, das gerade bearbeitet wird
let editingCat = null;     // id des Bereichs, dessen Name gerade bearbeitet wird
let editingThema = null;   // id des Ueber-Themas, dessen Name gerade bearbeitet wird
let draggedId = null;      // id des ToDos, das gerade gezogen wird
let draggedCat = null;     // id des Bereichs, der gerade umsortiert wird
let draggedThema = null;   // id des Ueber-Themas, das gerade gezogen wird
// Wo gerade ein Eingabefeld aufgeklappt ist: Bereich plus Ziel-Thema. Ein ToDo
// kann frei im Bereich (addingThema null) oder in einem Ueber-Thema entstehen.
let addingCat = null;      // Bereich, dessen Eingabefeld gerade aufgeklappt ist
let addingThema = null;    // Ueber-Thema fuer das offene Eingabefeld (null = frei)
let farbePickerFuer = null; // id des Bereichs, dessen Farbauswahl gerade offen ist
let themaWerkzeugeFuer = null; // id des Bereichs, dessen "+Thema"/Farbe-Zeile offen ist
let werkzeugeFuer = null;  // id des ToDos, das am Finger gerade Bleistift und Muelleimer zeigt

// Feste Palette fuer die Bereichsfarbe (Punkt am Namen + Streifen am
// Bereich). Muss zu FARBEN_ERLAUBT in functions/api/todos.js passen.
const FARBEN = [
  { id: "blau",       name: "Blau"       },
  { id: "tuerkis",    name: "Türkis"     },
  { id: "gruen",      name: "Grün"       },
  { id: "lila",       name: "Lila"       },
  { id: "pink",       name: "Pink"       },
  { id: "grau",       name: "Grau"       },
  { id: "himmelblau", name: "Himmelblau" },
  { id: "limette",    name: "Limette"    },
  { id: "braun",      name: "Braun"      },
  { id: "magenta",    name: "Magenta"    },
  { id: "indigo",     name: "Indigo"     },
  { id: "anthrazit",  name: "Anthrazit"  },
];

// Ab wann ein ToDo vor seinem Termin unter Heute steht (seit 02.11.2026): der
// Termin heisst "bis", man kann vorher daran arbeiten. Standard 14 Tage
// (Hendriks Wahl), am ToDo einstellbar - null dort heisst Standard, damit eine
// spaetere Aenderung des Standards alle nicht eigens eingestellten mitnimmt.
// "Sofort" ist ein Jahrzehnt. Die erlaubten Werte prueft auch der Server
// (VORLAUF_MAX in functions/api/todos.js).
const VORLAUF_STANDARD = 14;
const VORLAEUFE = [
  { tage: 0,    name: "Erst am Tag",     kurz: "am Tag"   },
  { tage: 1,    name: "1 Tag vorher",    kurz: "1 Tag"    },
  { tage: 3,    name: "3 Tage vorher",   kurz: "3 Tage"   },
  { tage: 7,    name: "1 Woche vorher",  kurz: "1 Woche"  },
  { tage: 21,   name: "3 Wochen vorher", kurz: "3 Wochen" },
  { tage: 28,   name: "4 Wochen vorher", kurz: "4 Wochen" },
  { tage: 42,   name: "6 Wochen vorher", kurz: "6 Wochen" },
  { tage: 56,   name: "8 Wochen vorher", kurz: "8 Wochen" },
  { tage: 3650, name: "Sofort",          kurz: "sofort"   },
];

// Eingeklappte Erledigt-Bereiche pro Kategorie (in localStorage gemerkt).
// "Erledigt (n)" startet seit 01.12.2026 abends ZU (Hendrik: "standardmaessig
// nicht ausklappen, nur wenn man draufdrueckt"). Gemerkt wird jetzt, welche
// OFFEN sind - neuer Schluessel, das alte "doneCollapsed" zaehlt nicht mehr.
let doneOffen = {};
try { doneOffen = JSON.parse(localStorage.getItem("doneOffen") || "{}"); }
catch (e) { doneOffen = {}; }

// Eingeklappte Ueber-Themen, Schluessel ist die Themen-id (ebenfalls gemerkt).
let themaCollapsed = {};
try { themaCollapsed = JSON.parse(localStorage.getItem("themaCollapsed") || "{}"); }
catch (e) { themaCollapsed = {}; }

// ---------- DOM-Referenzen ----------
const board        = document.getElementById("board");
const saveStatusEl = document.getElementById("saveStatus");
const themeSwitch      = document.getElementById("themeSwitch");
const themeSwitchLabel = document.getElementById("themeSwitchLabel");
const pushSwitch       = document.getElementById("pushSwitch");
const pushSwitchLabel  = document.getElementById("pushSwitchLabel");
const pushSwitchWrap   = document.getElementById("pushSwitchWrap");
const pushHinweis      = document.getElementById("pushHinweis");
const zoomZeile        = document.getElementById("zoomZeile");
const appAbschnitt     = document.getElementById("appAbschnitt");
const zoomSwitch       = document.getElementById("zoomSwitch");
const zoomSwitchLabel  = document.getElementById("zoomSwitchLabel");
const streifenGewohnheitenSwitch = document.getElementById("streifenGewohnheitenSwitch");
const streifenGewohnheitenLabel  = document.getElementById("streifenGewohnheitenLabel");
const streifenTimerSwitch        = document.getElementById("streifenTimerSwitch");
const streifenTimerLabel         = document.getElementById("streifenTimerLabel");
// Das Zahnrad steckt DREIMAL im Dokument: in der Kopfzeile der App und in den
// beiden Panels (Kalender, Fokus), die die Kopfzeile am Handy verdecken. Alle
// tragen .ein-knopf, alle starten versteckt und erscheinen mit der Anmeldung.
// Seit 15.11.2026 gibt es nur noch das Zahnrad in der Leiste (navigation.js),
// die mit ihm erscheint - vor der Anmeldung stuende sie unter der Anmeldemaske.
const einKnoepfe = [...document.querySelectorAll(".ein-knopf")];

// "‹ Einstellungen" (seit 19.11.2026): Hilfe, "Verlauf & Statistik" und die
// Statistik der Zeiterfassung schliessen beim Oeffnen aus den Einstellungen
// heraus die Einstellungen (zwei Vollbilder uebereinander waeren zu viel).
// Zurueck ging es dann nicht mehr - Hendrik: "wenn ich unter Hilfe bin, komme
// ich nicht wieder in die normalen Einstellungen". Der Knopf links oben im
// Fenster zeigt sich nur, wenn es aus den Einstellungen kam, und stellt sie so
// wieder her, wie man sie verlassen hat (Reiter, offener Abschnitt).
//
// Seit 23.11.2026 (aus Idee B der Liquid-Glass-Entwuerfe) steht der Knopf IMMER
// da, als Glas-Kapsel "‹ Ziel" oben links ueber dem grossen Titel, und ersetzt
// "Fertig": "‹ Einstellungen" stellt die Einstellungen wieder her, "‹ Zeit"
// fuehrt zum Zeit-Fenster darunter zurueck, "‹ Heute" schliesst einfach.
function einstellungenVerlassenFuer(fenster, sonst = "Heute") {
  const ausEinstellungen = !einstellungenPopup.hidden;
  einstellungenPopup.hidden = true;
  setzeZurueck(fenster, ausEinstellungen ? "Einstellungen" : sonst);
}
function setzeZurueck(fenster, ziel) {
  const k = fenster.querySelector(".ein-zurueck");
  if (!k) return;
  k.hidden = false;
  k.dataset.ziel = ziel;
  k.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 6l-6 6 6 6"/></svg><span>${ziel}</span>`;
}
for (const k of document.querySelectorAll(".ein-zurueck")) {
  k.addEventListener("click", () => {
    // Ueber den eigenen Schliessen-Knopf: der raeumt auf, was das Fenster
    // beim Schliessen sonst noch tut.
    k.closest(".admin-popup").querySelector(".ein-schliessen").click();
    if (k.dataset.ziel === "Einstellungen") einstellungenPopup.hidden = false;
  });
}
function zeigeEinstellungenKnopf() {
  for (const b of einKnoepfe) b.hidden = false;
  for (const b of document.querySelectorAll(".kopf-knopf.neu-knopf")) b.hidden = false;
  document.getElementById("fusszeile").hidden = false;
}
const snackbar     = document.getElementById("snackbar");
const einstellungenPopup = document.getElementById("einstellungenPopup");
const ohneZone    = document.getElementById("ohneBereichZone");

// Oeffentlicher Sitekey des Turnstile-Widgets fuer todo.it-wolf.org. Darf im
// Quelltext stehen - der geheime Schluessel liegt als TURNSTILE_SECRET im
// Pages-Projekt und verlaesst den Server nie.
const TURNSTILE_SITEKEY = "0x4AAAAAAD59Ii7T3CeedSfa";
let turnstileId = null;

// Oeffentlicher VAPID-Schluessel fuer Push-Benachrichtigungen - wie der
// Turnstile-Sitekey unbedenklich im Quelltext, der private Schluessel liegt
// als VAPID_PRIVATE_KEY im Pages-Projekt (siehe functions/_lib/webpush.js).
const VAPID_PUBLIC_KEY = "BGDQTQDoRHFvbkqBEc5t_-A_Xa-QyUIzzN56qZigMR5jSCU8wF7HNv1EHOG91lFrQaui2xElzlLLCLkvdKjnypA";

// Werden beim Laden aus der Server-Antwort gesetzt. istAdmin ist nur fuer
// die Optik - /api/admin/* prueft die Rolle selbst nochmal.
let istAdmin = false;
let eigeneEmail = "";
let eigenerName = "";
// Initialen-Kreis im Konto (seit 20.12.2026): gewaehlte Farbe als Nummer in AVATAR_FARBEN (avatar.js),
// null = automatisch nach der Konto-Nummer.
let eigeneFarbe = null;
let eigeneNutzerId = 0;

// ---------- Hilfsfunktionen ----------
function uid() {
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  return "id-" + Date.now() + "-" + Math.random().toString(16).slice(2);
}

// Wie schnell und wie ruhig zwei Beruehrungen sein muessen, um als Doppeltipp
// zu zaehlen. Gilt fuer alles, was am Rechner an `dblclick` haengt.
const DOPPELTIPP = 350;        // ms zwischen den beiden Beruehrungen
const DOPPELTIPP_WACKEL = 24;  // px, die der Finger dabei wandern darf

// Die zuletzt beruehrte Stelle - gemeinsam fuer alle Doppeltipps (ToDo-Karten,
// Titel, Themen-Koepfe). Der Merker gehoert bewusst NICHT ins Element: die
// Einfach-Aktion feuert nach 220 ms und zeichnet dabei neu, das Element unter
// dem Finger ist beim zweiten Tipp also oft schon ein anderes. Ein Schluessel
// ueberlebt das, eine Variable im Handler nicht.
let letzterTipp = { id: null, zeit: 0, x: 0, y: 0 };

// Zaehlt diese Beruehrung als zweite auf derselben Stelle? Merkt sie sich
// gleich als neue "erste", wenn nicht.
function istDoppeltipp(schluessel, t) {
  const jetzt = Date.now();
  const passt = letzterTipp.id === schluessel
    && jetzt - letzterTipp.zeit < DOPPELTIPP
    && Math.abs(t.clientX - letzterTipp.x) < DOPPELTIPP_WACKEL
    && Math.abs(t.clientY - letzterTipp.y) < DOPPELTIPP_WACKEL;
  letzterTipp = passt
    ? { id: null, zeit: 0, x: 0, y: 0 }   // verbraucht, sonst zaehlt ein dritter Tipp weiter
    : { id: schluessel, zeit: jetzt, x: t.clientX, y: t.clientY };
  return passt;
}

/**
 * Doppeltipp fuer ein einzelnes Element - das Gegenstueck zu `dblclick`, das
 * es am Touchscreen nicht gibt. Immer ZUSAETZLICH zum dblclick-Handler
 * registrieren, nicht statt seiner: am Rechner bleibt der Doppelklick der
 * Weg, und ein Touch-Rechner kann beides.
 *
 * Der `schluessel` benennt die Stelle ueber den Neuaufbau hinweg
 * ("bereich:<id>", "thema:<id>", "liste") - siehe letzterTipp oben.
 *
 * `preventDefault()` haelt den Klick zurueck, den der Browser sonst aus der
 * zweiten Beruehrung erzeugt - er liefe in dieselbe Einfach-Aktion (Menue
 * auf, Werkzeuge auf), die der Doppeltipp gerade ueberspringen will.
 *
 * Die ToDo-Karten benutzen das NICHT: sie haengen zentral am Board (siehe
 * "Werkzeuge am Finger" weiter unten), weil dort noch der einfache Tipp eine
 * eigene Aufgabe hat. Sie teilen sich aber denselben Merker.
 */
function doppeltippAuf(el, schluessel, aktion) {
  el.addEventListener("touchend", e => {
    if (e.changedTouches.length !== 1) return;
    if (!istDoppeltipp(schluessel, e.changedTouches[0])) return;
    e.preventDefault();
    aktion();
  });
}

// ---------- Sonder-Bereich "Ohne Bereich" ----------
// Ein Auffangbereich fuer ToDos, die (noch) zu keinem Bereich gehoeren.
// Technisch ein ganz normaler Eintrag in `lists` - kein Schema-Sonderfall -,
// nur an einer deterministischen id erkennbar: "ohnebereich:" + boardId.
// Deterministisch, damit zwei Geraete nie zwei davon anlegen; pro Board
// eindeutig, weil die boardId es ist. Die Spalte erscheint immer ganz links
// und nur, solange sie ToDos enthaelt (oder gerade befuellt wird) - siehe
// synchronisiereOhneBereich(). Kein Umbenennen, kein Loeschen, keine Themen.
const OHNE_PREFIX = "ohnebereich:";
const OHNE_NAME = "Ohne Bereich";
function ohneBereichId(boardId) { return OHNE_PREFIX + boardId; }
function istOhneBereich(catId) { return typeof catId === "string" && catId.startsWith(OHNE_PREFIX); }

// Datum n Tage ab heute als "YYYY-MM-DD".
function addDaysStr(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function todayStr() { return addDaysStr(0); }

function formatDate(iso) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  return `${d}.${m}.${y}`;
}

// Kurzform fuer das Kalender-Icon, z. B. "15.07."
function formatDateShort(iso) {
  if (!iso) return "";
  const [, m, d] = iso.split("-");
  return `${d}.${m}.`;
}

function dueInfo(iso) {
  if (!iso) return null;
  const today = todayStr();
  if (iso < today) return { cls: "overdue", badge: "Überfällig" };
  if (iso === today) return { cls: "today", badge: "Heute" };
  if (iso === addDaysStr(1)) return { cls: "", badge: "Morgen" };
  return { cls: "", badge: "" };
}

// Datum an der Karte (seit 02.11.2026): der Termin heisst "bis" (siehe
// VORLAEUFE), also "bis Di 10.11." statt "10.11.2026" - der Wochentag zum
// Einordnen, das Jahr nur, wenn es nicht dieses ist (wie in der
// Zeiterfassung). Hendriks Wahl aus zwei Bildern ("Vorschlag A"); "noch X
// Tage" steht bewusst nur unter Heute (bisText in kalender.js), das Board
// bleibt ruhig. Erledigte tragen nur das Datum, die Frist ist dann egal.
const WOCHENTAG_KURZ = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
const DATUM_LANG = new Intl.DateTimeFormat("de-DE",
  { weekday: "long", day: "numeric", month: "long", year: "numeric" });
function isoAlsDate(iso) {
  const [j, m, d] = iso.split("-").map(Number);
  return new Date(j, m - 1, d);
}
function datumOhneJahr(iso) {
  return iso.slice(0, 4) === todayStr().slice(0, 4) ? formatDateShort(iso) : formatDate(iso);
}
function tagKurz(iso) { return `${WOCHENTAG_KURZ[isoAlsDate(iso).getDay()]} ${datumOhneJahr(iso)}`; }
function terminText(iso, erledigt) {
  if (erledigt) return datumOhneJahr(iso);
  const heute = todayStr();
  if (iso < heute) return `überfällig seit ${tagKurz(iso)}`;
  if (iso === heute) return "heute";
  if (iso === addDaysStr(1)) return "bis morgen";
  return `bis ${tagKurz(iso)}`;
}

// ---------- App-Icon-Badge (installierte PWA) ----------
// Zaehlt UEBER ALLE Listen (nicht nur die aktive): faellige/ueberfaellige,
// nicht erledigte ToDos. Der Push im Hintergrund (siehe sw.js) setzt dieselbe
// Zahl auch ohne offene App; hier zusaetzlich bei jedem Rendern, damit sie
// sich sofort senkt, sobald man ein ToDo abhakt - waehrend die App offen ist,
// kann kein Push das nachholen.
// Die Zahl haengt am Benachrichtigungs-Schalter: wer die Benachrichtigungen
// abschaltet, will auch den roten Punkt am Icon nicht mehr sehen - fuer ihn
// ist beides dasselbe "die App meldet sich". null = noch nicht geprueft
// (die Pruefung ist asynchron, siehe pruefeBadgeErlaubnis); bis dahin bleibt
// die Zahl unangetastet, statt sie kurz zu setzen und gleich zurueckzunehmen.
let badgeErlaubt = null;
let letzteBadgeZahl = null;
function aktualisiereBadge() {
  if (!("setAppBadge" in navigator)) return;
  if (badgeErlaubt !== true) return;
  const heute = todayStr();
  let n = 0;
  for (const id in daten) {
    for (const t of (daten[id].todos || [])) {
      if (!t.done && t.due && t.due <= heute) n++;
    }
  }
  if (n === letzteBadgeZahl) return;
  letzteBadgeZahl = n;
  if (n > 0) navigator.setAppBadge(n).catch(() => {});
  else navigator.clearAppBadge().catch(() => {});
}

/**
 * Den Schalter-Zustand an die Badge-Zahl melden.
 *
 * Beim Abschalten wird die Zahl SOFORT geloescht - das ist der sichtbare Teil
 * des Wunsches. `letzteBadgeZahl` muss dabei zurueckgesetzt werden, sonst
 * haelt die Sperre gegen doppeltes Setzen die Zahl beim spaeteren Einschalten
 * faelschlich fuer "steht ja schon".
 */
function setzeBadgeErlaubt(an) {
  badgeErlaubt = !!an;
  if (!("setAppBadge" in navigator)) return;
  if (an) { aktualisiereBadge(); return; }
  letzteBadgeZahl = null;
  navigator.clearAppBadge().catch(() => {});
}

// Dringlich = ueberfaellig, heute oder morgen faellig. Steuert die Ampelfarben
// (Streifen am ToDo und Zaehler neben der Bereichs-Ueberschrift).
function isUrgent(iso) { return !!iso && iso <= addDaysStr(1); }

// Steht das ToDo schon vor seinem Termin unter Heute? (seit 02.11.2026, siehe
// VORLAEUFE). Nur in der Heute-Ansicht - Raster, Board, Push und Morgenliste
// bleiben beim Termintag.
function vorlaufVon(t) { return typeof t.vorlauf === "number" ? t.vorlauf : VORLAUF_STANDARD; }
function imVorlauf(t) {
  return !t.done && !!t.due
    && t.due > todayStr() && t.due <= addDaysStr(vorlaufVon(t));
}

// Nativen Kalender-Dialog eines Datumsfelds oeffnen. Das Feld selbst bleibt
// unsichtbar (siehe .date-field im CSS), showPicker braucht es aber im Layout.
function openDatePicker(input) {
  if (typeof input.showPicker === "function") {
    try { input.showPicker(); return; } catch (e) { /* Fallback unten */ }
  }
  input.focus();
  input.click();
}

// ---------- Notizfeld ----------
// Waechst mit dem Inhalt nach unten, statt bei zwei Zeilen zu scrollen: eine
// laengere Notiz soll beim Bearbeiten vollstaendig zu lesen sein, ohne im Feld
// zu blaettern. Erst auf "auto" setzen - sonst kennt scrollHeight nur die
// bisherige, groessere Hoehe und das Feld schrumpft beim Loeschen nie wieder.
//
// Nach oben gedeckelt auf 45% der Fensterhoehe: ein Roman im Notizfeld wuerde
// sonst die Knopfzeile aus dem Bild schieben. Ab da scrollt es doch, aber erst
// dann.
// ohneGrenze (seit 01.12.2026): fuer Felder in einem Fenster, das selbst
// blaettert (Unterpunkte, Kopier-Texte) - dort waere ein zweiter Scrollbalken
// im Feld nur im Weg.
function passeNotizHoeheAn(feld, ohneGrenze = false) {
  if (!feld) return;
  const grenze = ohneGrenze ? Infinity : Math.max(90, Math.round(window.innerHeight * 0.45));
  feld.style.height = "auto";
  // scrollHeight zaehlt Inhalt + Innenabstand, aber NICHT den Rahmen - bei
  // box-sizing:border-box (gilt hier global) frisst der Rahmen sonst zwei
  // Pixel vom Inhalt, und die letzte Zeile bleibt angeschnitten.
  const stil = getComputedStyle(feld);
  const rahmen = (parseFloat(stil.borderTopWidth) || 0) + (parseFloat(stil.borderBottomWidth) || 0);
  const noetig = feld.scrollHeight + rahmen;
  feld.style.height = Math.min(noetig, grenze) + "px";
  feld.style.overflowY = noetig > grenze ? "auto" : "hidden";
}

// Nur den Horcher anhaengen. Die ERSTE Messung macht render() ganz am Ende
// (siehe passeAlleNotizfelderAn): hier haengt das Feld noch nicht im Dokument,
// und scrollHeight ist dort schlicht 0 - das Feld bliebe einzeilig, egal wie
// lang die Notiz ist.
function verdrahteNotizHoehe(feld) {
  if (!feld) return;
  feld.addEventListener("input", () => passeNotizHoeheAn(feld));
}

function passeAlleNotizfelderAn() {
  document.querySelectorAll(".add-note, [data-edit-note]").forEach(passeNotizHoeheAn);
}

// Notiz zum Anzeigen (seit 19.11.2026): mehrere Leerzeilen hintereinander
// werden zu einer - an der Karte und im Fokus-Bildschirm standen sonst grosse
// Loecher. Gespeichert bleibt die Notiz, wie sie getippt wurde.
function notizKompakt(text) {
  return String(text || "").replace(/(?:[ \t]*\r?\n){3,}/g, "\n\n").trim();
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));
}

// ---------- Heller / dunkler Modus ----------
function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  themeSwitch.checked = theme === "dark";
  themeSwitchLabel.textContent = theme === "dark" ? "Dunkel" : "Hell";
  // Browserleiste (Android, Safari) in der Farbe des Grunds - hell grau, dunkel schwarz.
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#000000" : "#f2f2f7");
}

// ---------- Zugang ----------
// Login per Anmeldelink (Code als Ausweg) statt Passwort - Endpunkte in
// functions/api/auth/. Die Sitzung lebt in einem HttpOnly-Cookie, das der
// Browser bei jeder gleichseitigen Anfrage von selbst mitschickt; anders als
// das fruehere Passwort in localStorage kommt kein Skript im Browser mehr
// an das Sitzungstoken heran.
//
// canSave bleibt false, bis der vorhandene Stand wirklich gelesen wurde -
// sonst wuerde die erste Aenderung nach einem Ladefehler das Board leer
// ueberschreiben. Wird auch nach einer erfolgreichen Wiederherstellung aus
// dem lokalen Cache (offline) true, weil dann ebenfalls ein echter,
// nicht-leerer Stand vorliegt.
let canSave = false;
// Beste bekannte Einschaetzung, aus echten fetch-Ergebnissen abgeleitet -
// bewusst nicht navigator.onLine direkt (das meldet z. B. bei einem WLAN
// ohne echtes Internet faelschlich "online").
let serverErreichbar = true;

// ---------- Anmeldemaske ----------
// Normalfall: Adresse eintragen, Mail oeffnen, Link klicken - fertig. Diese
// Maske bleibt dabei stehen; angemeldet wird man durch den Link im anderen
// Tab. Das Codefeld ist der Ausweg fuer den Geraetewechsel.
// Turnstile-Widget nur im Wartelisten-Schritt zeigen. Der Login braucht es
// nicht: dort kommen ohnehin nur bekannte Adressen durch.
//
// Das Skript laedt async - wenn der Nutzer schneller ist, wird spaeter
// nachgeholt. Ohne geladenes Skript bleibt turnstileId null; die Function
// laesst dann durch, solange sie kein Token erwartet.
function zeigeTurnstile(an) {
  const kasten = document.getElementById("lockTurnstile");
  kasten.hidden = !an;
  if (!an) return;
  if (!window.turnstile) {
    // Skript noch unterwegs - gleich nochmal versuchen.
    setTimeout(() => { if (!kasten.hidden) zeigeTurnstile(true); }, 400);
    return;
  }
  if (turnstileId === null) {
    turnstileId = window.turnstile.render(kasten, {
      sitekey: TURNSTILE_SITEKEY,
      theme: "auto",
      // Unsichtbar: das Widget zeigt sich nur, wenn Turnstile jemanden
      // wirklich pruefen will. Der Normalfall - stilles Durchwinken - laeuft
      // ohne einen Pixel Oberflaeche ab. Das ist mehr als reine Optik: ein
      // Kaestchen "Ich bin kein Roboter" ist fuer den Eintragenden eine
      // zusaetzliche Huerde, die er in 99 % der Faelle gar nicht braucht.
      appearance: "interaction-only",
    });
    // Kein Ladehinweis mit Zeitschaltung hier: ein fehlendes iframe ist der
    // Normalfall, kein Fehler. Ob es geklappt hat, zeigt allein das Token -
    // und das wird beim Absenden geprueft.
  } else {
    // Nach einem Absenden ist das Token verbraucht.
    window.turnstile.reset(turnstileId);
  }
}

function turnstileToken() {
  if (turnstileId === null || !window.turnstile) return "";
  return window.turnstile.getResponse(turnstileId) || "";
}

// `wechseln`: ueber "Konto wechseln" in den Einstellungen geoeffnet - die
// Maske beginnt mit der Kontoauswahl, und "Zurueck" fuehrt ohne Wechsel
// wieder raus.
// Die Maske gibt es nur einmal: fragt waehrenddessen noch jemand an (beim Start
// Laden und Speichern zugleich), bekommt er dasselbe Versprechen. Zwei Aufrufe
// ueberschrieben sich sonst die Knoepfe, und einer kaeme nie zurueck.
let anmeldungLaeuft = null;
function login(optionen) {
  if (!anmeldungLaeuft) {
    anmeldungLaeuft = zeigeAnmeldeMaske(optionen).finally(() => { anmeldungLaeuft = null; });
  }
  return anmeldungLaeuft;
}

function zeigeAnmeldeMaske({ wechseln = false } = {}) {
  return new Promise(resolve => {
    const overlay  = document.getElementById("lock");
    const form     = document.getElementById("lockForm");
    const email    = document.getElementById("lockEmail");
    const code     = document.getElementById("lockCode");
    const name     = document.getElementById("lockName");
    const msg      = document.getElementById("lockMsg");
    const umschalt = document.getElementById("lockSwitch");
    const erfolg   = document.getElementById("lockErfolg");
    const button   = form.querySelector("button[type=submit]");
    const zurueck  = document.getElementById("lockZurueck");
    const titel    = document.getElementById("lockTitle");
    const kontenBox   = document.getElementById("lockKonten");
    const kontenListe = document.getElementById("lockKontenListe");
    let schritt = "email";
    let aktuelleEmail = "";
    let wartetAufLink = null;
    // Konten dieses Browsers (Mehrkonten, konto.js) - gefuellt, sobald im
    // Browser ueberhaupt ein Konto angemeldet ist (seit 21.12.2026 fuer alle,
    // vorher nur mit Admin darunter). Dann beginnt die Maske mit der Auswahl,
    // und ein neues Konto kommt dazu, statt die anderen abzumelden.
    let konten = [];
    let mitAuswahl = false;

    const schliessen = () => {
      hoerAufZuWarten();
      overlay.classList.add("hidden");
      resolve();
    };

    const setzeMeldung = (text, gut) => {
      msg.textContent = text;
      msg.classList.toggle("ok", !!gut);
    };

    // Waehrend die Maske auf den Anmeldelink wartet, regelmaessig nachsehen,
    // ob inzwischen eine Sitzung besteht. Wer den Link im selben Browser
    // oeffnet, ist danach in einem zweiten Tab angemeldet - ohne diese
    // Abfrage bliebe dieser hier auf der Anmeldemaske stehen und man muesste
    // doch wieder den Code abtippen, obwohl der Link laengst geklickt wurde.
    const hoerAufZuWarten = () => {
      clearInterval(wartetAufLink);
      wartetAufLink = null;
    };

    // Angemeldet - per Code hier oder per Link in einem anderen Tab. Kam das
    // Konto zu anderen dazu (Mehrkonten, konto.js), zeigt dieser Tab ab jetzt
    // das neue; das geht nur ueber Neuladen, weil Speicherschluessel und
    // App-Zustand am Konto haengen. Sonst wie immer: Maske zu, weiter.
    const fertig = (daten) => {
      hoerAufZuWarten();
      if (daten && daten.mehrere && daten.konto) {
        kontoWaehlen(daten.konto);
        location.reload();
        return;
      }
      // Tab meinte ein Konto, das es nicht mehr gibt, und jetzt ist nur noch
      // eins da: zurueck zum Normalfall, sonst fragte er weiter nach dem alten.
      if (kontoDesTabs()) {
        kontoVergessen();
        location.reload();
        return;
      }
      overlay.classList.add("hidden");
      resolve();
    };

    // Nach genau der Adresse fragen, auf deren Mail die Maske wartet: mit
    // mehreren Konten ist ja schon jemand angemeldet, ein blosses "gilt eine
    // Sitzung?" waere sofort wahr.
    const warteAufLink = () => {
      hoerAufZuWarten();
      wartetAufLink = setInterval(async () => {
        try {
          const res = await fetch("/api/auth/status?email=" + encodeURIComponent(aktuelleEmail),
            { cache: "no-store" });
          const daten = await res.json();
          if (!daten.angemeldet) return;
          fertig(daten);
        } catch (e) { /* offline oder kurz gestoert - beim naechsten Mal wieder */ }
      }, 3000);
    };

    // Kontoauswahl: alle Konten des Browsers zum Anklicken, darunter
    // "+ Konto hinzufuegen". Kommt ueber "Konto wechseln" - oder von selbst,
    // wenn das Konto dieses Tabs woanders abgemeldet wurde und noch andere
    // da sind. Das Konto, das der Tab gerade zeigt, ist markiert; ein Klick
    // darauf ist dasselbe wie "Zurueck".
    const zeigeAuswahl = () => {
      schritt = "auswahl";
      hoerAufZuWarten();
      erfolg.hidden = true;
      form.hidden = false;
      titel.textContent = wechseln ? "Konto wechseln" : "ToDo-Liste";
      document.getElementById("lockHint").textContent = "Wähle ein Konto oder füge eins hinzu.";
      kontenListe.innerHTML = "";
      for (const k of konten) {
        const knopf = document.createElement("button");
        knopf.type = "button";
        knopf.className = "lock-konto";
        const n = document.createElement("span");
        n.className = "lock-konto-name";
        n.textContent = k.name || k.email;
        if (k.aktiv) {
          const pille = document.createElement("span");
          pille.className = "pille";
          pille.textContent = "aktuell";
          n.appendChild(pille);
        }
        const m = document.createElement("span");
        m.className = "lock-konto-mail";
        m.textContent = k.email;
        // Initialen-Kreis in der Farbe des Kontos (seit 20.12.2026), wie im Konto-Kopf der Einstellungen.
        const kreis = document.createElement("span");
        kreis.className = "konto-avatar";
        kreis.setAttribute("aria-hidden", "true");
        kreis.textContent = avatarInitialen(k.name, k.email);
        kreis.style.background = avatarFarbe(k.id, k.farbe);
        const text = document.createElement("span");
        text.className = "lock-konto-text";
        text.append(n, m);
        knopf.append(kreis, text);
        knopf.addEventListener("click", () => {
          if (!k.aktiv) wechsleKonto(k.id, konten.length);
          else if (wechseln) schliessen();
          else location.reload();
        });
        kontenListe.appendChild(knopf);
      }
      kontenBox.hidden = false;
      name.hidden = true;
      email.hidden = true;
      code.hidden = true;
      button.hidden = true;
      zeigeTurnstile(false);
      umschalt.hidden = true;
      zurueck.hidden = !wechseln;
      zurueck.onclick = schliessen;
      setzeMeldung("");
      overlay.classList.remove("hidden");
    };

    const zeigeEmailSchritt = () => {
      schritt = "email";
      hoerAufZuWarten();
      erfolg.hidden = true;
      form.hidden = false;
      kontenBox.hidden = true;
      button.hidden = false;
      titel.textContent = wechseln ? "Konto wechseln" : "ToDo-Liste";
      // Mit Kontoauswahl kommt das neue Konto dazu, statt die anderen
      // abzumelden - das soll man hier lesen koennen.
      const dazu = mitAuswahl || wechseln;
      document.getElementById("lockHint").textContent = dazu
        ? "Weiteres Konto anmelden – die anderen bleiben angemeldet."
        : "Mit deiner E-Mail-Adresse anmelden.";
      name.hidden = true;
      email.hidden = false;
      code.hidden = true;
      zeigeTurnstile(false);
      button.textContent = "Anmeldelink anfordern";
      // Wer ein weiteres Konto anmeldet, hat schon Zugang - die Warteliste
      // waere hier nur ein Abzweig ins Leere.
      umschalt.hidden = dazu;
      umschalt.textContent = "Noch keinen Zugang? Eintragen";
      // Zurueck fuehrt zur Auswahl, wenn es eine gibt; sonst (Wechseln ohne
      // geladene Liste) ganz raus.
      zurueck.hidden = !dazu;
      zurueck.onclick = mitAuswahl ? zeigeAuswahl : schliessen;
      setzeMeldung("");
      overlay.classList.remove("hidden");
      email.focus();
    };

    // Dritter Schritt: Warteliste. Kein eigener Bildschirm, sondern dieselbe
    // Maske mit einem zusaetzlichen Namensfeld - wer hier landet, kam gerade
    // von "Diese Adresse ist nicht freigeschaltet" und soll nicht erst
    // woandershin navigieren muessen.
    const zeigeWartelisteSchritt = () => {
      schritt = "warteliste";
      hoerAufZuWarten();
      erfolg.hidden = true;
      form.hidden = false;
      document.getElementById("lockHint").textContent =
        "Trag dich ein — du bekommst eine Mail, sobald du freigeschaltet bist.";
      name.hidden = false;
      email.hidden = false;
      code.hidden = true;
      kontenBox.hidden = true;
      button.hidden = false;
      button.textContent = "Eintragen";
      zeigeTurnstile(true);
      umschalt.hidden = false;
      umschalt.textContent = "Zurück zur Anmeldung";
      setzeMeldung("");
      name.focus();
    };

    const zeigeCodeSchritt = () => {
      schritt = "code";
      // Der Hinweis auf die Wartezeit ist wichtiger, als er aussieht: die
      // Zustellung haengt an Gmail und dauert bei einer frisch eingerichteten
      // Sendedomain gern mal eine halbe Minute. Ohne den Hinweis wirkt das wie
      // ein Fehler, und man fordert unnoetig einen zweiten Code an.
      document.getElementById("lockHint").textContent =
        `Mail an ${aktuelleEmail} geschickt — kann eine halbe Minute dauern. ` +
        `Klick dort auf „Jetzt anmelden“, dann geht es hier von selbst weiter.`;
      kontenBox.hidden = true;
      warteAufLink();
      name.hidden = true;
      email.hidden = true;
      code.hidden = false;
      code.value = "";
      zeigeTurnstile(false);
      button.textContent = "Anmelden";
      // Auf dem Code-Schritt waere der Umschalter nur verwirrend - hier geht
      // es nicht mehr um die Frage, ob man einen Zugang hat.
      umschalt.hidden = true;
      setzeMeldung("");
      code.focus();
    };

    // Meldung des Servers uebernehmen, wenn es eine gibt - der weiss genauer,
    // was schiefging als jeder pauschale Text hier.
    const serverMeldung = async (res, standard) => {
      try {
        const daten = await res.json();
        if (daten && daten.error) return daten.error;
      } catch (e) { /* keine JSON-Antwort */ }
      return standard;
    };

    umschalt.onclick = () => {
      if (schritt === "warteliste") zeigeEmailSchritt();
      else zeigeWartelisteSchritt();
    };

    document.getElementById("lockErfolgZurueck").onclick = zeigeEmailSchritt;

    form.onsubmit = async e => {
      e.preventDefault();
      setzeMeldung("");
      button.disabled = true;
      const beschriftung = button.textContent;
      button.textContent = schritt === "code" ? "Prüfe …" : "Moment …";
      try {
        if (schritt === "email") {
          aktuelleEmail = email.value.trim();
          if (!aktuelleEmail) return;
          const res = await fetch("/api/auth/request-code", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: aktuelleEmail }),
          });
          if (!res.ok) {
            const text = await serverMeldung(res, "Code konnte nicht verschickt werden.");
            // Unbekannte Adresse: direkt in den Wartelisten-Modus wechseln,
            // statt es dem Nutzer als Sackgasse zu praesentieren. Die Adresse
            // bleibt stehen, es fehlt nur noch der Name. Auch beim Konto
            // hinzufuegen (Konto wechseln): bis 21.12.2026 blieb man dort mit
            // der Absage im Adressfeld stehen und kam nie zum Namen.
            if (res.status === 404) {
              zeigeWartelisteSchritt();
              setzeMeldung(text + " Trag dich ein, dann schalte ich dich frei.");
            } else {
              setzeMeldung(text);
              email.focus();
            }
            return;
          }
          zeigeCodeSchritt();
        } else if (schritt === "warteliste") {
          const wunschName = name.value.trim();
          const wunschEmail = email.value.trim();
          if (!wunschName || !wunschEmail) {
            setzeMeldung("Bitte Name und Adresse ausfüllen.");
            return;
          }
          // Erst hier zaehlt es: liegt kein Token vor, ist die Pruefung
          // entweder noch unterwegs oder blockiert. Beides erklaeren, statt
          // den Server eine kryptische Absage schicken zu lassen.
          const bot = turnstileToken();
          if (turnstileId !== null && !bot) {
            // Zwei ganz verschiedene Faelle, die sich nur daran unterscheiden
            // lassen, ob das Widget Platz einnimmt: entweder Turnstile will
            // wirklich etwas von einem (dann steht da ein Kaestchen und man
            // muss es anklicken), oder es kommt gar nicht durch.
            const sichtbar = document.getElementById("lockTurnstile").offsetHeight > 10;
            setzeMeldung(sichtbar
              ? "Bitte bestätige oben noch kurz, dass du kein Bot bist."
              : "Die Bot-Prüfung ist noch nicht durch — kurz warten und nochmal. " +
                "Bleibt es dabei, blockiert sie vermutlich ein Werbeblocker.");
            return;
          }
          const res = await fetch("/api/waitlist", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: wunschName, email: wunschEmail, turnstile: bot }),
          });
          if (!res.ok) {
            setzeMeldung(await serverMeldung(res, "Eintragen hat nicht geklappt."));
            return;
          }
          const daten = await res.json().catch(() => ({}));
          // Formular weg, Bestaetigung her. Vorher blieb die Maske stehen und
          // nur eine kleine gruene Zeile darunter aenderte sich - zu wenig
          // fuer den Abschluss eines Vorgangs.
          document.getElementById("lockErfolgText").textContent =
            daten.message ||
            `Wir haben deine Anfrage für ${wunschEmail} bekommen. ` +
            `Sobald du freigeschaltet bist, kommt eine Mail.`;
          zeigeTurnstile(false);
          form.hidden = true;
          erfolg.hidden = false;
          name.value = "";
          if (turnstileId !== null && window.turnstile) window.turnstile.reset(turnstileId);
        } else {
          const eingegeben = code.value.trim();
          if (!/^\d{6}$/.test(eingegeben)) { setzeMeldung("Sechsstelligen Code eingeben."); return; }
          const res = await fetch("/api/auth/verify-code", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: aktuelleEmail, code: eingegeben }),
          });
          if (!res.ok) {
            // 409: Browser hat schon die Hoechstzahl an Konten - das sagt der
            // Server genauer als jeder Text hier.
            setzeMeldung(res.status === 409
              ? await serverMeldung(res, "Zu viele Konten angemeldet.")
              : "Falscher oder abgelaufener Code.");
            code.value = "";
            code.focus();
            return;
          }
          const daten = await res.json().catch(() => ({}));
          fertig({ mehrere: daten.zusaetzlich, konto: daten.konto });
        }
      } finally {
        button.disabled = false;
        // Nur zuruecksetzen, wenn der Schrittwechsel die Beschriftung nicht
        // ohnehin schon neu gesetzt hat.
        if (button.textContent === "Moment …" || button.textContent === "Prüfe …") {
          button.textContent = beschriftung;
        }
      }
    };

    if (wechseln) email.value = "";
    // onclick statt addEventListener: login() laeuft oefter, die Knoepfe
    // sollen trotzdem nur einen Handler haben.
    document.getElementById("lockKontoNeu").onclick = zeigeEmailSchritt;

    (async () => {
      // Erst nachsehen, welche Konten schon da sind - davon haengt ab, ob die
      // Maske mit der Auswahl oder mit dem Adressfeld beginnt. Ohne Sitzung
      // im Browser antwortet der Endpunkt sofort, ohne Datenbank.
      const geladen = await ladeBrowserKonten();
      konten = geladen.konten;
      mitAuswahl = konten.length > 0;
      if (mitAuswahl) zeigeAuswahl();
      else zeigeEmailSchritt();

      // /api/auth/link leitet bei einem abgelaufenen oder schon benutzten Link
      // hierher zurueck. Ohne Hinweis stuende man wieder vor der Maske und
      // wuesste nicht, warum der Klick nichts gebracht hat.
      const grund = new URLSearchParams(location.search).get("login");
      if (grund) {
        setzeMeldung(grund === "abgelaufen"
          ? "Der Link ist abgelaufen oder wurde schon benutzt. Fordere einen neuen an."
          : grund === "zuviele"
            ? "In diesem Browser sind schon zu viele Konten angemeldet – melde erst eins ab."
            : "Die Anmeldung über den Link hat nicht geklappt.");
        // Aus der Adresszeile nehmen, damit ein Neuladen den Hinweis nicht
        // wiederholt.
        history.replaceState(null, "", location.pathname);
      }
    })();
  });
}

// Alles, was dieses Geraet von den Daten des Kontos zwischenspeichert. Gerufen
// beim Abmelden, nach "Konto loeschen" und nach "Daten loeschen" - bei den
// beiden letzten bis 20.12.2026 NICHT (Konto loeschen liess alles liegen).
function leereKontoSpeicher() {
  // Termine duerfen nicht liegen bleiben - der Neustart danach wirft nur den
  // Speicher im Arbeitsspeicher weg, nicht den localStorage.
  window.kalenderSpeicherLeeren?.();
  window.terminWartendVergessen?.();
  // Ebenso Gewohnheiten und offline gemerkte Haken (gewohnheiten-daten.js).
  window.gewVergiss?.();
  // Noch offene Erst-Tipps (start.js) gehoeren nicht dem naechsten Konto.
  window.startVergiss?.();
  // Und der Spiegel der ToDos samt gemerkter Liste: ohne das zeigte die App
  // offline noch Listen, ToDos und Adresse des alten Kontos
  // (Testbericht F39, 19.12.2026).
  try {
    localStorage.removeItem(CACHE_KEY);
    localStorage.removeItem(AKTIVE_LISTE_KEY);
  } catch (e) { /* kein Speicher - dann liegt auch nichts */ }
}

// Abmelden: Sitzung serverseitig loeschen, dann die Seite neu laden. Der
// Neustart ist Absicht - er wirft den Board-Zustand aus dem Speicher, statt
// die fremden ToDos bis zum naechsten Login sichtbar zu lassen.
async function logout() {
  leereKontoSpeicher();
  try {
    const res = await fetch("/api/auth/logout", { method: "POST" });
    nachKontoWeg(await res.json().catch(() => ({})));
  } catch (e) {
    // Auch wenn der Aufruf scheitert, neu laden - dann greift spaetestens
    // die Sitzungspruefung beim naechsten Abruf.
  }
  location.reload();
}

// ---------- Mehrere Konten im Browser (konto.js) ----------
// Nach Abmelden oder Loeschen: welches Konto der Tab beim Neuladen zeigt. Der
// Server meldet, wie viele uebrig sind und welches vorne steht. Bleibt
// hoechstens eins, ist es wieder der Normalfall ohne Kontowahl.
function nachKontoWeg(antwort) {
  if (antwort && antwort.uebrig > 1 && antwort.naechstes) kontoWaehlen(antwort.naechstes);
  else kontoVergessen();
}

// Dieser Tab zeigt ab jetzt ein anderes, schon angemeldetes Konto. Andere
// Tabs bleiben, wie sie sind - nur neue Tabs starten mit diesem.
function wechsleKonto(id, anzahlKonten) {
  if (anzahlKonten > 1) kontoWaehlen(id);
  else kontoVergessen();
  location.reload();
}

async function ladeBrowserKonten() {
  try {
    const res = await fetch("/api/auth/konten", { cache: "no-store" });
    const d = await res.json();
    return { konten: Array.isArray(d.konten) ? d.konten : [] };
  } catch (e) {
    return { konten: [] };
  }
}

// Einstellungen -> Konto: drei Wege - Konto wechseln, Abmelden, Konto
// loeschen. "Konto wechseln" steht immer da, wer angemeldet ist (seit 21.12.2026,
// Hendrik; bis dahin nur mit einem Admin im Browser); die Auswahl selbst
// steckt in der Anmeldemaske (login({ wechseln: true })). Abmelden trifft mit
// mehreren Konten nur das dieses Tabs - das sagt die Rueckfrage.
async function zeigeKontenInEinstellungen() {
  document.getElementById("kontoWechseln").hidden = false;
  const { konten } = await ladeBrowserKonten();
  document.getElementById("kontoAbmeldenText").textContent = konten.length > 1
    ? "Nur dieses Konto – die anderen in diesem Browser bleiben angemeldet."
    : "Du bekommst beim nächsten Mal wieder einen Anmeldelink per Mail.";
}

// Tab-Titel mit Kontoname, sobald mehrere Konten im Spiel sind - der Name
// vorne, weil schmale Tabs hinten abschneiden. fokus.js setzt den Titel nach
// dem Timer auf window.seitenTitel zurueck.
function setzeSeitentitel() {
  if (!kontoDesTabs()) return;
  window.seitenTitel = `${eigenerName || eigeneEmail} · ToDo-Liste`;
  document.title = window.seitenTitel;
}

// Angemeldet, aber kein todo_zugang. Hier hilft kein zweiter Versuch,
// deshalb ein eigener Kasten statt einer Zeile in der Anmeldemaske - siehe
// #lockGesperrt in index.html.
function zeigeGesperrt(text) {
  document.getElementById("lockForm").hidden = true;
  document.getElementById("lockErfolg").hidden = true;
  document.getElementById("lockGesperrt").hidden = false;
  document.getElementById("lockGesperrtText").textContent =
    text || "Dieses Konto ist für die ToDo-Liste nicht freigeschaltet.";
  document.getElementById("lock").classList.remove("hidden");
}
document.getElementById("lockAbmelden").addEventListener("click", logout);

// ---------- Einstellungen ----------
// Ein Dialog mit mehreren Ansichten: Hauptansicht (Listen + Konto),
// Zugriff-verwalten, Abmelde-, Zugang-aufgeben- und Loesch-Rueckfrage.
const einAnsichten = {
  haupt:          document.getElementById("einstellungenHaupt"),
  mitglieder:     document.getElementById("mitgliederAnsicht"),
  abmelden:       document.getElementById("kontoAbmeldenFrage"),
  loeschen:       document.getElementById("kontoLoeschenFrage"),
  datenLoeschen:  document.getElementById("datenLoeschenFrage"),
  googleTrennen:  document.getElementById("googleTrennenFrage"),
};
function zeigeEinAnsicht(name) {
  for (const [k, el] of Object.entries(einAnsichten)) el.hidden = k !== name;
}

// Akkordeon der Hauptansicht: je Oeffnen klappen die anderen Abschnitte zu -
// die <details> werden nie neu gerendert, darum reicht eine einmalige
// Verdrahtung auf das native "toggle"-Event (deckt auch Tastaturbedienung
// ab, nicht nur Klicks). Das Konto oben und die Abschnitte beider Reiter
// bilden EIN Akkordeon (darum kein ">" im Selektor).
document.querySelectorAll("#einstellungenHaupt details.ein-abschnitt").forEach(det => {
  det.addEventListener("toggle", () => {
    if (det.open) {
      document.querySelectorAll("#einstellungenHaupt details.ein-abschnitt").forEach(other => {
        if (other !== det) other.open = false;
      });
    }
  });
});

// Bei jedem Oeffnen ist alles zu (Hendriks Wunsch vom 18.10.2026: kein
// Abschnitt soll von sich aus offenstehen). Davor startete "Meine Listen"
// offen, weil es laut Erst-Hinweis der haeufigste Grund fuers Zahnrad war.
function resetAkkordeon() {
  document.querySelectorAll("#einstellungenHaupt details.ein-abschnitt").forEach(det => {
    det.open = false;
  });
}

// Die drei Reiter unter den globalen Einstellungen: "ToDo" (Google, Listen),
// "Gewohnheiten" (Anzeige, Flamme, Gewohnheiten, Verlauf & Statistik) und
// "Timer" (Anzeige, Standarddauer, Fokuszeit - eigener Reiter seit 18.10.2026). Die Reiterzeile
// steht im HTML, hier wird nur umgeschaltet. Beim Oeffnen immer "ToDo": dort
// liegen die Listen, der haeufigste Grund fuers Zahnrad.
const EIN_REITER = { todo: "einReiterTodo", gewohnheiten: "einReiterGewohnheiten", timer: "einReiterTimer" };
function zeigeEinReiter(name) {
  if (!EIN_REITER[name]) name = "todo";
  for (const [k, id] of Object.entries(EIN_REITER)) {
    document.getElementById(id).hidden = k !== name;
  }
  for (const seg of document.querySelectorAll("#einstellungenHaupt .ein-reiter-seg")) {
    seg.setAttribute("aria-selected", String(seg.dataset.einReiter === name));
  }
}
// Nur die Reiter der Einstellungen: dieselbe Klasse hat die Reiterzeile im
// Fenster "Gewohnheiten", und die gehoert gewohnheiten.js.
for (const seg of document.querySelectorAll("#einstellungenHaupt .ein-reiter-seg")) {
  seg.addEventListener("click", () => zeigeEinReiter(seg.dataset.einReiter));
}

// ---------- Google-Kalender ----------
// Nur der Verbindungs-Zustand; die Termine selbst holt kalender.js. Der
// ganze Abschnitt bleibt unsichtbar, solange im Pages-Projekt keine
// Google-Zugangsdaten hinterlegt sind (moeglich=false) - eine Funktion
// anzubieten, die dann in einen 500er laeuft, waere schlechter als keine.
let googleVerbunden = false;
let googleAdresse = "";

async function aktualisiereGoogleAbschnitt() {
  const abschnitt = document.getElementById("googleAbschnitt");
  let stand = { moeglich: false, verbunden: false, email: null };
  try {
    const antwort = await fetch("/api/google/status");
    if (antwort.ok) stand = await antwort.json();
  } catch (e) { /* offline: Abschnitt bleibt aus */ }

  abschnitt.hidden = !stand.moeglich;
  googleVerbunden = !!stand.verbunden;
  googleAdresse = stand.email || "";
  if (!stand.moeglich) return;

  document.getElementById("googleVerbinden").hidden = googleVerbunden;
  document.getElementById("googleTrennen").hidden = !googleVerbunden;
  // Die Texte sagen, was die App wirklich darf: Termine lesen UND anlegen, aendern,
  // loeschen - letzteres nur auf Klick (Google-Pruefung, Testbericht F28, 19.12.2026).
  // Eine aeltere Verknuepfung ohne Schreibrecht (schreiben === false) bekommt ihren
  // eigenen Satz - sonst stuende dort etwas, das mit ihr gar nicht geht.
  document.getElementById("googleText").textContent = googleVerbunden
    ? (stand.schreiben === false
      ? `Verbunden${googleAdresse ? " als " + googleAdresse : ""}. Deine Termine erscheinen im Kalender. Mit dieser älteren Verbindung kannst du noch keine anlegen – trenne sie und verbinde neu.`
      : `Verbunden${googleAdresse ? " als " + googleAdresse : ""}. Deine Termine erscheinen im Kalender. Anlegen, ändern und löschen kannst du sie hier – bei Google geschieht das nur auf deinen Klick.`)
    : "Zeigt deine Google-Termine im Kalender an und legt neue für dich an. Bei Google wird nur etwas geändert, wenn du es hier auslöst.";
  document.getElementById("subGoogle").textContent = googleVerbunden ? "verbunden" : "nicht verbunden";
}

// ---------- Anzeige: Gewohnheiten und Timer ----------
// Ob die Gewohnheiten (unter dem Tag) und der Timer-Knopf zu sehen sind - zwei
// Schalter, jeder fuer sich (seit der Fusion mit der Fokus-App, Oktober 2026;
// davor war es EIN Schalter "Fokus im Kalender" fuer beide; bis 18.10.2026 hiess
// der Abschnitt "Kalender-Streifen", weil beides Reiter im Streifen waren,
// Hendrik fand die Reiterzeile ueber dem Kalender stoerend). Reine
// Anzeige-Entscheidung, deshalb
// pro Geraet in localStorage und nicht in der Datenbank: wer am Rechner die
// Gewohnheiten mitlaufen laesst, will sie am Handy nicht zwangslaeufig auch.
// Standard ist AN. Wer den alten Schalter aus hatte, startet mit beiden aus.
const STREIFEN_KEYS = { gewohnheiten: "streifenGewohnheiten", timer: "streifenTimer" };
const altesFokusPanelAus = localStorage.getItem("fokusPanel") === "aus";
function liesStreifenSchalter(key) {
  const wert = localStorage.getItem(key);
  return wert ? wert !== "aus" : !altesFokusPanelAus;
}
const streifenAn = {
  gewohnheiten: liesStreifenSchalter(STREIFEN_KEYS.gewohnheiten),
  timer: liesStreifenSchalter(STREIFEN_KEYS.timer),
};
// fokus.js (Gewohnheiten) und zeiterfassung.js (Knopf ⏱) fragen hier nach,
// was angezeigt werden soll.
window.fokusBereiche = () => ({ ...streifenAn });

function zeigeStreifenSchalter() {
  streifenGewohnheitenSwitch.checked = streifenAn.gewohnheiten;
  streifenGewohnheitenLabel.textContent = streifenAn.gewohnheiten ? "An" : "Aus";
  streifenTimerSwitch.checked = streifenAn.timer;
  streifenTimerLabel.textContent = streifenAn.timer ? "An" : "Aus";
}

function schalteStreifen(welcher, an) {
  streifenAn[welcher] = an;
  localStorage.setItem(STREIFEN_KEYS[welcher], an ? "an" : "aus");
  zeigeStreifenSchalter();
  // Die Gewohnheiten raeumen selbst um (zeichneHeuteSpalte und zeichneTagOben in
  // kalender.js), der Knopf ⏱ wird von zeiterfassung.js ein- bzw. ausgeblendet.
  window.kalenderNeuZeichnen?.();
  window.zeitEinstellungGeaendert?.();
}

// ---------- Zoom mit zwei Fingern ----------
// Standard AUS (siehe die Viewport-Zeile in index.html): die Geste rutscht am
// Handy staendig zwischen Ziehen und Wischen dazwischen, und eine schief
// gezoomte App bekommt man nur mit Muehe wieder gerade. Der Schalter gilt pro
// Geraet, wie die Darstellung.
const ZOOM_KEY = "zoom";
let zoomAn = localStorage.getItem(ZOOM_KEY) === "an";
const VIEWPORT_BASIS = "width=device-width, initial-scale=1, viewport-fit=cover";

function wendeZoomAn() {
  const meta = document.querySelector('meta[name="viewport"]');
  if (meta) {
    meta.setAttribute("content", zoomAn
      ? VIEWPORT_BASIS
      : VIEWPORT_BASIS + ", maximum-scale=1, user-scalable=no");
  }
  // Der zweite Riegel, fuer Browser, die den Viewport-Eintrag nur halb ernst
  // nehmen: touch-action an der Wurzel nimmt der Seite das Zoomen, laesst aber
  // jedes Scrollen zu. Kinder mit eigenem touch-action (das Kalenderraster)
  // bleiben davon unberuehrt.
  document.documentElement.classList.toggle("ohne-zoom", !zoomAn);
  zoomZeile.hidden = !istTouchGeraet();
  zoomSwitch.checked = zoomAn;
  zoomSwitchLabel.textContent = zoomAn ? "An" : "Aus";
}

function istTouchGeraet() {
  return !!(window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
}

// Safari am iPhone hat user-scalable=no seit iOS 10 stillschweigend ignoriert.
// Dort bleibt nur, die Zwei-Finger-Geste selbst abzufangen - diese Ereignisse
// gibt es ausschliesslich in Safari, ueberall sonst laeuft die Zeile leer.
for (const name of ["gesturestart", "gesturechange", "gestureend"]) {
  document.addEventListener(name, e => { if (!zoomAn) e.preventDefault(); }, { passive: false });
}

zoomSwitch.addEventListener("change", () => {
  zoomAn = zoomSwitch.checked;
  localStorage.setItem(ZOOM_KEY, zoomAn ? "an" : "aus");
  wendeZoomAn();
});
wendeZoomAn();

// Kurztext in jeder Kopfzeile, auch zugeklappt sichtbar - Antwort auf "ich
// finde Dinge nicht wieder": man sieht schon vor dem Aufklappen, was
// ungefaehr drinsteckt.
function aktualisiereEinSubtexte() {
  document.getElementById("subListen").textContent = listen.length === 1 ? "1 Liste" : `${listen.length} Listen`;

  zeigeStreifenSchalter();
  zeichneKontoKopf();
}

// Kopf des Konto-Abschnitts in den Einstellungen (seit 20.12.2026): Initialen-Kreis in der Farbe des
// Kontos, darunter Name und Mailadresse. Ohne Namen steht "Konto" da. Wird nach dem Laden und nach jeder
// Aenderung von Name oder Farbe gerufen (kontoBearbeitenFenster weiter unten).
function zeichneKontoKopf() {
  const kreis = document.getElementById("kontoAvatar");
  kreis.textContent = avatarInitialen(eigenerName, eigeneEmail);
  kreis.style.background = avatarFarbe(eigeneNutzerId, eigeneFarbe);
  document.getElementById("kontoKopfName").textContent = eigenerName || "Konto";
  document.getElementById("kontoKopfMail").textContent = eigeneEmail;
}

function oeffneEinstellungen() {
  zeichneListen();
  resetAkkordeon();
  zeigeEinReiter("todo");
  document.getElementById("kontoMsg").textContent = "";
  document.getElementById("datenMsg").textContent = "";
  // Verwaltung nur fuer Admins - der Abschnitt bleibt sonst ausgeblendet.
  document.getElementById("adminAbschnitt").hidden = !istAdmin;
  document.getElementById("kontoAdminBadge").hidden = !istAdmin;
  // Admins loeschen sich nicht selbst: der einzige Admin darf es nicht (der
  // Server sperrt das), und wer es doch will, wird erst im Dashboard
  // herabgestuft. Der Knopf waere also nur eine Sackgasse.
  document.getElementById("kontoLoeschenStart").hidden = istAdmin;

  zeigeEinAnsicht("haupt");
  einstellungenPopup.hidden = false;
  zeigeKontenInEinstellungen();
  aktualisierePushSchalter();
  aktualisiereGoogleAbschnitt();
  // Gewohnheiten und Fokus-Timer (gewohnheiten-dialoge.js).
  window.gewEinstellungenZeigen?.();
}

/**
 * Die Einstellungen gleich auf einem Reiter oeffnen, auf Wunsch mit einem
 * Abschnitt schon aufgeklappt (data-abschnitt am <details>). Seit 10.11.2026:
 * ein Tipp auf die Ueberschrift "Gewohnheiten" unter heute landet im Reiter
 * Gewohnheiten (fokus.js), alle Abschnitte zu - die aufgeklappte Liste wollte
 * Hendrik nach dem Ausprobieren nicht. Der Reiter wird nach oben geholt, damit
 * er am Handy nicht unter den globalen Zeilen ausserhalb des Bildes liegt.
 */
function oeffneEinstellungenBei(reiter, abschnitt) {
  oeffneEinstellungen();
  zeigeEinReiter(reiter);
  const det = abschnitt
    ? document.querySelector(`#einstellungenHaupt details.ein-abschnitt[data-abschnitt="${abschnitt}"]`)
    : null;
  if (det) det.open = true;
  const blaettern = einstellungenPopup.querySelector(".ein-blaettern");
  const box = einstellungenPopup.querySelector(".ein-reiterbox");
  blaettern.scrollTop += box.getBoundingClientRect().top - blaettern.getBoundingClientRect().top - 8;
}
window.oeffneEinstellungenBei = oeffneEinstellungenBei;

// Kleiner Knopf fuer die Listen-Zeilen.
function machBtn(text, fn, extra) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "btn klein" + (extra ? " " + extra : "");
  b.textContent = text;
  b.addEventListener("click", fn);
  return b;
}

// Einstellungen > ToDo > Listen. Seit 12.12.2026 (zweite Runde, Hendrik: "extrem unuebersichtlich"):
// EIN Abschnitt, je Liste eine Karte mit Name, Untertitel, dem Schalter "In Heute zeigen" und
// einem "···"-Menue fuer Teilen, Zugriff, Umbenennen und Loeschen. Keine zweite Seite mehr.
// Eigene Listen zuerst, dann die mit mir geteilten.
function zeichneListen() {
  schliesseListenMenue();
  const eigene = listen.filter(b => b.istEigen);
  const geteilt = listen.filter(b => !b.istEigen);
  document.getElementById("listenKarten").replaceChildren(...[...eigene, ...geteilt].map(baueListenKarte));

  // "＋ neue Liste" sperren, sobald zwei eigene Listen bestehen.
  const voll = eigene.length >= 2;
  document.getElementById("neueListe").disabled = voll;
  const hinweis = document.getElementById("neueListeHinweis");
  hinweis.hidden = !voll;
  if (voll) hinweis.textContent = "Mehr als zwei eigene Listen gehen (noch) nicht.";

  aktualisiereEinSubtexte();
}

// Untertitel unter dem Listennamen: wem sie gehoert, mit wem sie geteilt ist, ob sie gerade offen ist.
function listenUntertitel(b) {
  const teile = [];
  if (b.istEigen) {
    teile.push("Eigene Liste");
    if (b.mitglieder > 0) teile.push(`geteilt mit ${b.mitglieder}`);
    else if (b.geteilt) teile.push("Link erstellt");
  } else {
    teile.push(b.besitzerName ? `Geteilt von ${b.besitzerName}` : "Mit dir geteilt");
  }
  if (b.id === aktiveListe) teile.push("geöffnet");
  return teile.join(" · ");
}

function baueListenKarte(b) {
  const karte = document.createElement("div");
  karte.className = "ein-gruppe lz-gruppe lz-karte";

  const kopf = document.createElement("div");
  kopf.className = "ein-abschnitt ein-zeile lz-zeile";
  const text = document.createElement("div");
  text.className = "lz-text";
  const name = document.createElement("span");
  name.className = "ein-kopf-text";
  name.textContent = b.name;
  const sub = document.createElement("span");
  sub.className = "lz-sub";
  sub.textContent = listenUntertitel(b);
  text.append(name, sub);

  const huelle = document.createElement("div");
  huelle.className = "lz-mehr-huelle";
  const mehr = document.createElement("button");
  mehr.type = "button";
  mehr.className = "lz-mehr";
  mehr.title = "Mehr";
  mehr.setAttribute("aria-haspopup", "menu");
  mehr.setAttribute("aria-expanded", "false");
  mehr.setAttribute("aria-label", `Mehr zu ${b.name}`);
  mehr.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="5.5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="18.5" cy="12" r="1.9"/></svg>';
  const menue = baueListenMenue(b);
  mehr.addEventListener("click", () => schalteListenMenue(mehr, menue));
  huelle.append(mehr, menue);
  kopf.append(text, huelle);

  karte.append(kopf, baueHeuteSchalter(b));
  return karte;
}

// Die Zeile mit dem Schalter (kalender.js: listeInHeute / setzeListeInHeute). Ein Tipp irgendwo in der Zeile schaltet.
function baueHeuteSchalter(b) {
  const zeile = document.createElement("div");
  zeile.className = "ein-abschnitt ein-zeile lz-schalter-zeile";
  const t = document.createElement("span");
  t.className = "ein-kopf-text";
  t.textContent = "In Heute zeigen";
  const label = document.createElement("label");
  label.className = "switch";
  const eingabe = document.createElement("input");
  eingabe.type = "checkbox";
  eingabe.checked = !!window.listeInHeute?.(b.id);
  eingabe.setAttribute("aria-label", `${b.name}: in Heute zeigen`);
  const spur = document.createElement("span");
  spur.className = "switch-track";
  spur.appendChild(Object.assign(document.createElement("span"), { className: "switch-thumb" }));
  label.append(eingabe, spur);
  eingabe.addEventListener("change", () => window.setzeListeInHeute?.(b.id, eingabe.checked));
  zeile.addEventListener("click", e => { if (!e.target.closest(".switch")) eingabe.click(); });
  zeile.append(t, label);
  return zeile;
}

// Das ···-Menue einer Karte. Teilen, Zugriff und Umbenennen gehen nur bei eigenen Listen,
// bei geteilten bleibt "Verknuepfung loesen". Loeschen steht rot und durch einen Strich abgesetzt.
function baueListenMenue(b) {
  const menue = document.createElement("div");
  menue.className = "listen-menue lz-menue";
  menue.setAttribute("role", "menu");
  menue.hidden = true;
  const punkt = (text, fn, gefahr) => {
    const k = document.createElement("button");
    k.type = "button";
    k.setAttribute("role", "menuitem");
    k.className = "menue-eintrag" + (gefahr ? " lz-gefahr" : "");
    k.textContent = text;
    k.addEventListener("click", () => { schliesseListenMenue(); fn(); });
    return k;
  };
  const trenner = () => Object.assign(document.createElement("div"), { className: "menue-trenner" });
  if (b.istEigen) {
    menue.append(punkt(b.geteilt ? "Link kopieren" : "Teilen", () => teileListe(b)));
    if (b.mitglieder > 0 || b.geteilt) menue.append(punkt("Zugriff verwalten", () => oeffneMitglieder(b)));
    menue.append(punkt("Umbenennen", () => benenneListeUm(b)), trenner(),
      punkt("Liste löschen", () => loescheListe(b), true));
  } else {
    menue.append(punkt("Verknüpfung lösen", () => verlasseListe(b), true));
  }
  return menue;
}

// Hoechstens ein ···-Menue ist offen. schliesseListenMenue meldet, ob es eins zugemacht hat
// (Escape verbraucht den Tastendruck dann, das Fenster bleibt).
let offenesListenMenue = null;
function schliesseListenMenue() {
  if (!offenesListenMenue) return false;
  offenesListenMenue.menue.hidden = true;
  offenesListenMenue.knopf.setAttribute("aria-expanded", "false");
  offenesListenMenue = null;
  return true;
}
function schalteListenMenue(knopf, menue) {
  const warOffen = offenesListenMenue && offenesListenMenue.menue === menue;
  schliesseListenMenue();
  if (warOffen) return;
  menue.hidden = false;
  knopf.setAttribute("aria-expanded", "true");
  offenesListenMenue = { knopf, menue };
  menue.scrollIntoView({ block: "nearest" });
}
document.addEventListener("click", e => {
  if (offenesListenMenue && !e.target.closest(".lz-mehr-huelle")) schliesseListenMenue();
});

// ---------- Listen-Aktionen ----------
async function teileListe(b) {
  try {
    const res = await fetch("/api/listen/teilen", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: b.id }),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok || !d.token) { snackInfo(d.error || "Teilen hat nicht geklappt."); return; }
    b.token = d.token;
    b.geteilt = true;
    const url = `${location.origin}/?beitreten=${d.token}`;
    if (await kopiere(url)) snackInfo("Link kopiert – jetzt verschicken.");
    else await textEingabe({
      titel: "Link teilen",
      text: "Kopiere den Link und verschick ihn:",
      wert: url, okText: "Fertig", icon: "🔗", readonly: true,
    });
    zeichneListen();
  } catch (e) { snackInfo("Server nicht erreichbar."); }
}

// Kern des Umbenennens: Server rufen, dann den lokalen Zustand nachziehen.
// Wird von den Einstellungen und von der Listenwahl am Titel (listenwahl.js) genutzt.
async function benenneListeMit(b, name) {
  name = (name || "").trim();
  if (!name || name === b.name) return;
  try {
    const res = await fetch("/api/listen/umbenennen", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: b.id, name }),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) { snackInfo(d.error || "Umbenennen hat nicht geklappt."); return; }
    b.name = name;
    if (b.id === aktiveListe) window.dNachTagOben?.();   // Titelknopf und Seitenleiste (ansichten.js)
    zeichneListen();
  } catch (e) { snackInfo("Server nicht erreichbar."); }
}

async function benenneListeUm(b) {
  const name = await textEingabe({
    titel: "Liste umbenennen",
    wert: b.name,
    platzhalter: "z. B. Meine ToDos",
    okText: "Speichern",
  });
  if (name === null) return;
  benenneListeMit(b, name);
}

// fragen = false: die Rueckfrage kam schon (die Listenwahl am Titel fragt in der Zeile selbst, listenwahl.js).
async function loescheListe(b, fragen = true) {
  if (fragen) {
    const ok = await bestaetigen({
      titel: "Liste löschen?",
      text: `Liste „${b.name}“ mit allen Bereichen und ToDos löschen? `
        + `Das gilt auch für Personen, mit denen du geteilt hast.`,
      okText: "Löschen",
    });
    if (!ok) return;
  }
  try {
    const res = await fetch("/api/listen/loeschen", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: b.id }),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) { snackInfo(d.error || "Löschen hat nicht geklappt."); return; }
    loeschePending(b.id);
    entferneListeLokal(b.id);
    snackInfo("Liste gelöscht.");
  } catch (e) { snackInfo("Server nicht erreichbar."); }
}

async function verlasseListe(b, fragen = true) {
  if (fragen) {
    const ok = await bestaetigen({
      titel: "Verknüpfung lösen?",
      text: `Verknüpfung zu „${b.name}“ lösen? `
        + `Die Liste selbst bleibt für die anderen bestehen.`,
      okText: "Lösen",
      icon: "🔗",
    });
    if (!ok) return;
  }
  try {
    const res = await fetch("/api/listen/verlassen", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: b.id }),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) { snackInfo(d.error || "Hat nicht geklappt."); return; }
    entferneListeLokal(b.id);
    snackInfo("Verknüpfung gelöst.");
  } catch (e) { snackInfo("Server nicht erreichbar."); }
}

// Eine Liste aus dem lokalen Zustand nehmen und, falls sie aktiv war, auf eine
// andere umschalten (oder auf "keine Liste").
function entferneListeLokal(id) {
  listen = listen.filter(b => b.id !== id);
  delete daten[id];
  if (aktiveListe === id) {
    aktiveListe = listen.length ? listen[0].id : null;
    if (aktiveListe) localStorage.setItem(AKTIVE_LISTE_KEY, aktiveListe);
    else localStorage.removeItem(AKTIVE_LISTE_KEY);
    editingId = editingCat = addingCat = null;
  }
  zeigeAktiveListe();
  zeichneListen();
  render();
  // Die letzte Liste ist weg (geloescht oder verlassen): gleich die Standardliste neu
  // anlegen, damit die Startseite nie leer ohne Liste dasteht - dieselbe Regel wie
  // beim Start (Server, todos.js). Nicht offline: anlegen braucht den Server.
  if (!listen.length && canSave && serverErreichbar) neueListeAnlegen("Meine ToDos");
}

// vorgabe: der Name steht schon fest (Listenwahl am Titel, listenwahl.js) - dann kein Fenster.
async function neueListeAnlegen(vorgabe) {
  const name = typeof vorgabe === "string" ? vorgabe.trim() : await textEingabe({
    titel: "Neue Liste",
    platzhalter: "z. B. Meine ToDos",
    okText: "Anlegen",
    icon: "＋",
  });
  if (!name) return;
  try {
    const res = await fetch("/api/listen/neu", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) { snackInfo(d.error || "Anlegen hat nicht geklappt."); return; }
    listen.push(d);
    daten[d.id] = { categories: [], themen: [], todos: [], unterpunkte: [] };
    aktiveListe = d.id;
    localStorage.setItem(AKTIVE_LISTE_KEY, d.id);
    editingId = editingCat = addingCat = null;
    zeigeAktiveListe();
    zeichneListen();
    render();
  } catch (e) { snackInfo("Server nicht erreichbar."); }
}

// ---------- Zugriff verwalten (Mitglieder) ----------
let mitgliederListeId = null;

async function oeffneMitglieder(b) {
  mitgliederListeId = b.id;
  document.getElementById("mitgliederTitel").textContent = `„${b.name}“ – Zugriff`;
  document.getElementById("mitgliederListe").innerHTML = "";
  document.getElementById("mitgliederLeer").hidden = true;
  document.getElementById("alleEntfernen").hidden = true;
  zeigeLinkZustand(b);
  zeigeEinAnsicht("mitglieder");
  try {
    const res = await fetch(`/api/listen/mitglieder?id=${encodeURIComponent(b.id)}`, { cache: "no-store" });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) { snackInfo(d.error || "Konnte nicht laden."); zeigeEinAnsicht("haupt"); return; }
    zeichneMitglieder(d.mitglieder || []);
  } catch (e) { snackInfo("Server nicht erreichbar."); zeigeEinAnsicht("haupt"); }
}

/**
 * Zeigt in der Zugriff-Ansicht, ob die Liste gerade einen Teilen-Link hat,
 * und blendet den Loesch-Knopf entsprechend ein. Getrennt vom Mitglieder-
 * Zeichnen, weil beides unabhaengig voneinander gilt: es kann einen Link ohne
 * Mitglieder geben und Mitglieder ohne Link.
 */
function zeigeLinkZustand(b) {
  const info = document.getElementById("mitgliederLinkInfo");
  const knopf = document.getElementById("linkLoeschen");
  info.textContent = b && b.geteilt
    ? "Der Teilen-Link ist aktiv – wer ihn hat, kann beitreten."
    : "Kein Teilen-Link. Über „Teilen“ legst du einen neuen an.";
  knopf.hidden = !(b && b.geteilt);
}

function zeichneMitglieder(leute) {
  const box = document.getElementById("mitgliederListe");
  box.innerHTML = "";
  document.getElementById("mitgliederLeer").hidden = leute.length > 0;
  document.getElementById("alleEntfernen").hidden = leute.length === 0;
  for (const p of leute) {
    const row = document.createElement("div");
    row.className = "listen-zeile mitglied";
    const kopf = document.createElement("div");
    kopf.className = "lz-kopf";
    const n = document.createElement("span");
    n.className = "lz-name";
    n.textContent = p.name || p.email;
    const m = document.createElement("span");
    m.className = "lz-von";
    m.textContent = p.email;
    kopf.appendChild(n);
    kopf.appendChild(m);
    row.appendChild(kopf);
    const kn = document.createElement("div");
    kn.className = "lz-knoepfe";
    kn.appendChild(machBtn("Entfernen", () => entfernePerson(p), "gefahr"));
    row.appendChild(kn);
    box.appendChild(row);
  }
}

async function entfernePerson(p) {
  try {
    const res = await fetch("/api/listen/mitglieder", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: mitgliederListeId, userId: p.id }),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) { snackInfo(d.error || "Entfernen hat nicht geklappt."); return; }
    const b = listen.find(x => x.id === mitgliederListeId);
    if (b && typeof b.mitglieder === "number") b.mitglieder = Math.max(0, b.mitglieder - 1);
    if (b) oeffneMitglieder(b);   // Liste neu laden
  } catch (e) { snackInfo("Server nicht erreichbar."); }
}

async function alleEntfernen() {
  const ok = await bestaetigen({
    titel: "Alle entfernen?",
    text: "Allen Personen den Zugriff auf diese Liste nehmen? "
      + "Der Teilen-Link bleibt bestehen – wer ihn hat, kann erneut beitreten. "
      + "Den löschst du getrennt.",
    okText: "Entfernen",
  });
  if (!ok) return;
  try {
    const res = await fetch("/api/listen/mitglieder", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: mitgliederListeId, alle: true }),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) { snackInfo(d.error || "Hat nicht geklappt."); return; }
    const b = listen.find(x => x.id === mitgliederListeId);
    if (b) b.mitglieder = 0;
    zeichneListen();
    if (b) oeffneMitglieder(b);   // in der Ansicht bleiben, jetzt ohne Personen
    snackInfo("Alle Zugriffe entzogen.");
  } catch (e) { snackInfo("Server nicht erreichbar."); }
}

/**
 * Den Teilen-Link totlegen. Wer schon beigetreten ist, BLEIBT drin - dafuer
 * gibt es die Knoepfe darueber. Beides in einem Zug zu erledigen nahm einem
 * die Wahl: wer nur aufraeumen wollte, musste den Link neu verschicken.
 */
async function linkLoeschen() {
  const b = listen.find(x => x.id === mitgliederListeId);
  const drin = b && b.mitglieder > 0;
  const ok = await bestaetigen({
    titel: "Teilen-Link löschen?",
    text: "Der Link führt danach ins Leere, niemand kann mehr darüber beitreten."
      + (drin ? " Wer schon Zugriff hat, behält ihn." : "")
      + " Einen neuen Link kannst du jederzeit erstellen – es ist dann ein anderer.",
    okText: "Löschen",
  });
  if (!ok) return;
  try {
    const res = await fetch("/api/listen/teilen", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: mitgliederListeId, loeschen: true }),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) { snackInfo(d.error || "Hat nicht geklappt."); return; }
    if (b) { b.geteilt = false; b.token = null; }
    zeichneListen();
    zeigeLinkZustand(b);
    snackInfo("Teilen-Link gelöscht.");
  } catch (e) { snackInfo("Server nicht erreichbar."); }
}

// ---------- Einer geteilten Liste beitreten ----------
// Ausgeloest durch ?beitreten=<token> in der Adresse (der Teilen-Link). Laeuft
// erst NACH loadState, also ist die Anmeldung an dieser Stelle schon erledigt.
async function evtlBeitreten() {
  const token = new URLSearchParams(location.search).get("beitreten");
  if (!token) return;
  // Aus der Adresszeile nehmen, damit ein Neuladen nicht erneut beitritt.
  history.replaceState(null, "", location.pathname);
  try {
    const res = await fetch("/api/listen/beitreten", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) { snackInfo(d.error || "Der Link hat nicht funktioniert."); return; }
    // Frisch laden, damit die neue Liste samt Daten da ist, dann hinschalten.
    await loadState();
    if (d.id && daten[d.id]) {
      aktiveListe = d.id;
      localStorage.setItem(AKTIVE_LISTE_KEY, d.id);
      zeigeAktiveListe();
    }
    snackInfo(d.schon ? "Diese Liste hattest du schon." : `„${d.name}“ hinzugefügt.`);
  } catch (e) { snackInfo("Server nicht erreichbar."); }
}

// ---------- Konto loeschen ----------
async function kontoLoeschen() {
  const feld = document.getElementById("kontoLoeschenEmail");
  const msg = document.getElementById("kontoMsg");
  const eingabe = feld.value.trim().toLowerCase();
  // Auch der Server prueft das nochmal - hier nur, um den Fehler sofort zu
  // zeigen statt nach einer Serverrunde.
  if (eingabe !== eigeneEmail.toLowerCase()) {
    msg.textContent = "Die Adresse stimmt nicht.";
    feld.focus();
    return;
  }
  const knopf = document.getElementById("kontoLoeschenJa");
  knopf.disabled = true;
  try {
    const res = await fetch("/api/auth/account", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: eingabe }),
    });
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      msg.textContent = d.error || "Löschen hat nicht geklappt.";
      knopf.disabled = false;
      return;
    }
    // Konto ist weg - ein eventueller alter Pending-Eintrag darf beim
    // naechsten Anmelden (egal ob dieselbe oder eine andere Adresse) nicht
    // wieder auftauchen.
    const pendingAlle = pendingLesen();
    delete pendingAlle[eigeneEmail];
    pendingSchreiben(pendingAlle);
    // Zwischenspeicher dieses Kontos weg, BEVOR nachKontoWeg den Tab auf ein
    // anderes Konto stellt (die Schluessel haengen am Konto).
    leereKontoSpeicher();
    nachKontoWeg(await res.json().catch(() => ({})));
    location.reload();
  } catch (e) {
    msg.textContent = "Server nicht erreichbar.";
    knopf.disabled = false;
  }
}

// ---------- Daten loeschen, Konto behalten (seit 20.12.2026) ----------
// Wie "Konto loeschen" mit abgetippter Adresse, aber das Konto bleibt: der Server raeumt
// alles weg, was man angelegt hat (api/auth/daten.js), dieses Geraet seinen
// Zwischenspeicher samt noch nicht gesendeter Aenderungen. Nach dem Neuladen legt der
// Server die Standardliste neu an und meldet "neuesKonto" - Startkarte und Erst-Tipps
// laufen wieder an (start.js).
async function datenLoeschen() {
  const feld = document.getElementById("datenLoeschenEmail");
  const msg = document.getElementById("datenMsg");
  const eingabe = feld.value.trim().toLowerCase();
  if (eingabe !== eigeneEmail.toLowerCase()) {
    msg.textContent = "Die Adresse stimmt nicht.";
    feld.focus();
    return;
  }
  const knopf = document.getElementById("datenLoeschenJa");
  knopf.disabled = true;
  try {
    const res = await fetch("/api/auth/daten", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: eingabe }),
    });
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      msg.textContent = d.error || "Löschen hat nicht geklappt.";
      knopf.disabled = false;
      return;
    }
    // Noch nicht gesendete Offline-Aenderungen gehoeren zu Listen, die es nicht mehr gibt.
    const pendingAlle = pendingLesen();
    delete pendingAlle[eigeneEmail];
    pendingSchreiben(pendingAlle);
    leereKontoSpeicher();
    location.reload();
  } catch (e) {
    msg.textContent = "Server nicht erreichbar.";
    knopf.disabled = false;
  }
}

// ---------- Kleine Helfer ----------
// Kurzhinweis in der Snackbar ohne Rueckgaengig-Knopf.
function snackInfo(text, dauer = 3500) {
  clearTimeout(undoTimer);
  snackbar.innerHTML = "";
  const s = document.createElement("span");
  s.textContent = text;
  snackbar.appendChild(s);
  snackbar.classList.add("show");
  undoTimer = setTimeout(hideSnackbar, dauer);
}

// In die Zwischenablage kopieren. Kann scheitern (unsicherer Kontext, keine
// Freigabe) - dann faengt der Aufrufer das mit dem Eingabe-Dialog ab.
async function kopiere(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch (e) { return false; }
}

// Eigener Eingabe-Dialog als Ersatz fuer das nackte prompt() des Browsers.
// Gibt ein Promise zurueck: der getrimmte Text bei "OK"/Enter, null bei
// Abbrechen/Escape/Klick daneben. Mit readonly wird nur ein Text zum Kopieren
// angezeigt (dann ohne Abbrechen-Knopf). Baut denselben Kasten wie die anderen
// Dialoge, damit die Optik einheitlich bleibt.
function textEingabe(optionen) {
  const o = optionen || {};
  const okText = o.okText || "OK";
  const icon = o.icon || "✏️";
  const readonly = !!o.readonly;
  return new Promise(resolve => {
    const overlay = document.createElement("div");
    overlay.className = "admin-popup eingabe-popup";
    const box = document.createElement("div");
    box.className = "admin-popup-box";
    overlay.appendChild(box);

    const ic = document.createElement("div");
    ic.className = "admin-popup-icon";
    ic.textContent = icon;
    box.appendChild(ic);

    const h = document.createElement("h2");
    h.textContent = o.titel || "";
    box.appendChild(h);

    if (o.text) {
      const p = document.createElement("p");
      p.textContent = o.text;
      box.appendChild(p);
    }

    const feld = document.createElement("input");
    feld.type = "text";
    feld.className = "eingabe-feld";
    feld.value = o.wert || "";
    feld.placeholder = o.platzhalter || "";
    feld.setAttribute("autocomplete", "off");
    if (readonly) feld.readOnly = true;
    box.appendChild(feld);

    // Seit 19.11.2026 wie in allen Fenstern: Abbrechen links, die Aktion
    // rechts, beide gleich gross (Apple HIG: der Vorzug zeigt sich am Stil,
    // nicht an der Groesse). Vorher stand die Aktion breit da und Abbrechen
    // als kleiner Link darunter.
    const reihe = document.createElement("div");
    reihe.className = "knopfreihe";
    let ab = null;
    if (!readonly) {
      ab = document.createElement("button");
      ab.type = "button";
      ab.className = "btn";
      ab.textContent = "Abbrechen";
      reihe.appendChild(ab);
    }
    const ok = document.createElement("button");
    ok.type = "button";
    ok.className = "btn primary";
    ok.textContent = okText;
    reihe.appendChild(ok);
    box.appendChild(reihe);

    let fertig = false;
    const schliess = (ergebnis) => {
      if (fertig) return;
      fertig = true;
      document.removeEventListener("keydown", aufTaste, true);
      if (overlay.contains(document.activeElement)) document.activeElement.blur();
      overlay.remove();
      resolve(ergebnis);
    };
    const nimm = () => schliess(readonly ? "" : feld.value.trim());
    // In der Capture-Phase abfangen und stoppen, damit Escape/Enter nicht auch
    // den Dialog dahinter (Einstellungen) schliesst oder abschickt.
    const aufTaste = e => {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); schliess(null); }
      else if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); nimm(); }
    };
    document.addEventListener("keydown", aufTaste, true);
    ok.addEventListener("click", nimm);
    if (ab) ab.addEventListener("click", () => schliess(null));
    overlay.addEventListener("click", e => { if (e.target === overlay) schliess(null); });

    document.body.appendChild(overlay);
    feld.focus();
    feld.select();
  });
}

// Fenster "Bereich" (seit 23.11.2026): Name und Farbe an einer Stelle - fuer
// neue Bereiche (das ＋ im Neu- und im Bearbeiten-Fenster) und bestehende (ein
// Klick auf den Bereichsnamen). Hendrik: "da moechte ich auch die Farbe vom
// Bereich einstellen, somit kann beim Klick auf Bereich das Thema und Farbe
// weg". Vorher: Klick auf den Namen klappte Farbpunkt + "＋ Thema" auf,
// Doppelklick benannte um, Loeschen stand im Umbenennen-Modus.
// Promise: id des Bereichs, null bei Abbrechen/Loeschen. Loeschen nur bei einem
// bestehenden Bereich (mit der Rueckfrage aus deleteCategory).
function bereichFenster(cat = null) {
  return new Promise(resolve => {
    let farbe = cat ? (cat.farbe || "") : "";
    const overlay = document.createElement("div");
    overlay.className = "admin-popup eingabe-popup bereich-fenster";
    const box = document.createElement("div");
    box.className = "admin-popup-box";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-label", cat ? "Bereich bearbeiten" : "Neuer Bereich");
    box.innerHTML = `
      <h2 class="bereich-titel-alt">${cat ? "Bereich bearbeiten" : "Neuer Bereich"}</h2>
      <div class="bereich-kopf">
        <input type="text" class="eingabe-feld" autocomplete="off" aria-label="Name"
               placeholder="Name, z. B. Haushalt oder Arbeit">
        <button type="button" class="bereich-farbe-zeile" aria-haspopup="true" aria-expanded="false">
          <span>Farbe</span>
          <span class="bereich-farbe-wert"><span class="bereich-farbe-punkt"></span><span class="bereich-farbe-name"></span><span class="bereich-farbe-pfeil" aria-hidden="true">›</span></span>
        </button>
        <div class="bereich-farben" role="radiogroup" aria-label="Farbe" hidden>
          ${FARBEN.map(f => `<button type="button" class="farbe-swatch farbe-${f.id}" data-farbe="${f.id}" role="radio" title="${f.name}" aria-label="${f.name}"></button>`).join("")}
          <button type="button" class="farbe-swatch farbe-keine" data-farbe="" role="radio" title="Keine Farbe" aria-label="Keine Farbe">✕</button>
        </div>
      </div>
      <div class="bereich-mitte">
      <details class="bereich-rahmen">
        <summary>Text zum Kopieren</summary>
        <div class="anlegen-reiter rahmen-wahl" role="tablist" aria-label="Text gilt für" data-schalter="rahmen-wahl" hidden>
          <button type="button" class="anlegen-reiter-knopf" role="tab" data-rahmen-fuer="bereich">Ganzer Bereich</button>
          <button type="button" class="anlegen-reiter-knopf" role="tab" data-rahmen-fuer="themen">Je Thema</button>
        </div>
        <p class="bereich-rahmen-hinweis"></p>
        <div class="rahmen-bereich">
          <label class="bereich-rahmen-feld">Davor
            <textarea class="eingabe-feld rahmen-vor" rows="2" placeholder="z. B. Zu der ToDo App:"></textarea>
          </label>
          <label class="bereich-rahmen-feld">Danach
            <textarea class="eingabe-feld rahmen-nach" rows="3" placeholder="z. B. Alle Änderungen kurz lokal testen und dann committen und pushen."></textarea>
          </label>
        </div>
        <div class="rahmen-themen" hidden></div>
      </details>
      ${cat ? `<button type="button" class="bereich-loeschen">Bereich löschen</button>` : ""}
      </div>
      <div class="knopfreihe">
        <button type="button" class="btn bereich-ab">Abbrechen</button>
        <button type="button" class="btn primary bereich-ok">${cat ? "Fertig" : "Anlegen"}</button>
      </div>`;
    overlay.appendChild(box);
    // Kopf wie im Termin-Fenster (seit 19.12.2026): am PC/iPad (ab 700 px) ✕ links, Titel, blaue
    // Kapsel rechts, unten nichts. Am Handy bleibt der alte Aufbau (Titel oben, Abbrechen | Anlegen
    // unten) - dort blendet design-d.css den neuen Kopf aus.
    box.prepend(blattKopf({
      titel: cat ? "Bereich bearbeiten" : "Neuer Bereich",
      zu: () => schliess(null),
      ok: () => nimm(),
      okText: cat ? "Fertig" : "Anlegen",
      pille: { text: cat ? "Speichern" : "Anlegen", aktion: () => nimm() },
    }).kopf);
    const feld = box.querySelector(".eingabe-feld");
    feld.value = cat ? cat.name : "";
    // Kopier-Rahmen (seit 01.12.2026): aufgeklappt, sobald schon Text drin ist.
    // Hat der Bereich Themen, gilt der Text ENTWEDER fuer den ganzen Bereich
    // ODER je Thema (Hendrik: "nicht beides"). Gespeichert wird nur die
    // gewaehlte Seite, die andere wird geleert.
    const rahmenVor = box.querySelector(".rahmen-vor");
    const rahmenNach = box.querySelector(".rahmen-nach");
    rahmenVor.value = (cat && cat.promptVor) || "";
    rahmenNach.value = (cat && cat.promptNach) || "";
    const rahmenThemen = cat ? themenIn(cat.id) : [];
    const themenBox = box.querySelector(".rahmen-themen");
    for (const th of rahmenThemen) {
      const satz = document.createElement("fieldset");
      satz.className = "rahmen-thema";
      satz.dataset.thema = th.id;
      satz.innerHTML = `
        <legend>${escapeHtml(th.name)}</legend>
        <label class="bereich-rahmen-feld">Davor
          <textarea class="eingabe-feld rahmen-vor" rows="2"></textarea>
        </label>
        <label class="bereich-rahmen-feld">Danach
          <textarea class="eingabe-feld rahmen-nach" rows="2"></textarea>
        </label>`;
      satz.querySelector(".rahmen-vor").value = th.promptVor || "";
      satz.querySelector(".rahmen-nach").value = th.promptNach || "";
      themenBox.appendChild(satz);
    }
    let rahmenFuer = rahmenThemen.some(hatKopierRahmen) ? "themen" : "bereich";
    const rahmenWahl = box.querySelector(".rahmen-wahl");
    const rahmenHinweis = box.querySelector(".bereich-rahmen-hinweis");
    const zeigeRahmen = () => {
      for (const k of rahmenWahl.children) k.setAttribute("aria-selected", String(k.dataset.rahmenFuer === rahmenFuer));
      box.querySelector(".rahmen-bereich").hidden = rahmenFuer !== "bereich";
      themenBox.hidden = rahmenFuer !== "themen";
      rahmenHinweis.textContent = rahmenFuer === "themen"
        ? "Jedes Thema mit Text bekommt einen Kopier-Knopf. Er kopiert die offenen ToDos dieses Themas samt seinem Text."
        : "Steht er da, kopiert ein Knopf im Bereich alle offenen ToDos samt diesem Text – z. B. als Auftrag an Claude.";
      passeRahmenFelderAn();
    };
    // Die Felder wachsen mit dem Text wie die Notiz (seit 01.12.2026) - messen
    // geht nur an sichtbaren, also auch beim Aufklappen und Umschalten.
    const rahmenDetails = box.querySelector(".bereich-rahmen");
    const passeRahmenFelderAn = () => {
      if (!rahmenDetails.open || !box.isConnected) return;
      for (const f of box.querySelectorAll(".bereich-rahmen textarea")) {
        if (f.offsetParent) passeNotizHoeheAn(f, true);
      }
    };
    box.querySelector(".bereich-rahmen").addEventListener("input", e => {
      if (e.target.matches("textarea")) passeNotizHoeheAn(e.target, true);
    });
    rahmenDetails.addEventListener("toggle", passeRahmenFelderAn);
    rahmenWahl.hidden = !rahmenThemen.length;
    rahmenWahl.addEventListener("click", e => {
      const k = e.target.closest("[data-rahmen-fuer]");
      if (!k) return;
      rahmenFuer = k.dataset.rahmenFuer;
      zeigeRahmen();
    });
    zeigeRahmen();
    // Seit 01.12.2026 immer zugeklappt (Hendrik) - auch wenn schon Text drin
    // ist; vorher klappte es dann von selbst auf.

    // Farbe als Zeile "Farbe ● Gruen ›", die Auswahl als kleines Popup darunter
    // (seit 01.12.2026, Hendriks Wahl statt der zwei Reihen Punkte im Fenster).
    // Eine Wahl schliesst es, ein Klick daneben oder Escape auch.
    const farbZeile = box.querySelector(".bereich-farbe-zeile");
    const farbPopup = box.querySelector(".bereich-farben");
    const farbPopupZu = () => {
      if (farbPopup.hidden) return false;
      farbPopup.hidden = true;
      farbZeile.setAttribute("aria-expanded", "false");
      return true;
    };
    const zeigeFarbe = () => {
      for (const s of farbPopup.querySelectorAll("[data-farbe]")) {
        const an = s.dataset.farbe === farbe;
        s.classList.toggle("aktiv", an);
        s.setAttribute("aria-checked", String(an));
      }
      const f = FARBEN.find(x => x.id === farbe);
      box.querySelector(".bereich-farbe-punkt").className = "bereich-farbe-punkt " + (f ? `farbe-swatch farbe-${f.id}` : "ohne");
      box.querySelector(".bereich-farbe-name").textContent = f ? f.name : "Keine";
    };
    zeigeFarbe();
    farbZeile.addEventListener("click", () => {
      if (farbPopupZu()) return;
      farbPopup.hidden = false;
      farbZeile.setAttribute("aria-expanded", "true");
      (farbPopup.querySelector(".aktiv") || farbPopup.querySelector("[data-farbe]")).focus();
    });
    farbPopup.addEventListener("click", e => {
      const s = e.target.closest("[data-farbe]");
      if (!s) return;
      farbe = s.dataset.farbe;
      zeigeFarbe();
      farbPopupZu();
      farbZeile.focus();
    });
    box.addEventListener("click", e => {
      if (!farbPopup.contains(e.target) && !farbZeile.contains(e.target)) farbPopupZu();
    });

    let fertig = false;
    let draussenAb = () => {};
    const schliess = (ergebnis) => {
      if (fertig) return;
      fertig = true;
      draussenAb();
      document.removeEventListener("keydown", aufTaste, true);
      if (overlay.contains(document.activeElement)) document.activeElement.blur();
      overlay.remove();
      resolve(ergebnis);
    };
    const nimm = () => {
      const name = feld.value.trim();
      if (!name) { feld.focus(); return; }
      const jeThema = rahmenFuer === "themen";
      const promptVor = jeThema ? null : (rahmenVor.value.trim() || null);
      const promptNach = jeThema ? null : (rahmenNach.value.trim() || null);
      // Themen-Texte: bei "Je Thema" aus den Feldern, sonst geleert. Frisch
      // nachgeschlagen aus demselben Grund wie der Bereich gleich darunter.
      for (const th of rahmenThemen) {
        const echt = state.themen.find(x => x.id === th.id);
        if (!echt) continue;
        const satz = themenBox.querySelector(`[data-thema="${th.id}"]`);
        echt.promptVor = jeThema ? (satz.querySelector(".rahmen-vor").value.trim() || null) : null;
        echt.promptNach = jeThema ? (satz.querySelector(".rahmen-nach").value.trim() || null) : null;
      }
      let id;
      // Frisch nachschlagen: ein Abgleich im Hintergrund (anderes Geraet,
      // Neuladen) ersetzt die Bereichs-Objekte, waehrend das Fenster offen
      // ist - dann landete die Aenderung im alten Objekt und ging verloren.
      const ziel = cat ? (state.categories.find(c => c.id === cat.id) || cat) : null;
      if (ziel) {
        ziel.name = name;
        ziel.farbe = farbe || null;
        ziel.promptVor = promptVor;
        ziel.promptNach = promptNach;
        id = ziel.id;
      } else {
        id = uid();
        state.categories.push({ id, name, farbe: farbe || null, promptVor, promptNach });
      }
      render();
      save();
      schliess(id);
    };
    const aufTaste = e => {
      if (e.key === "Escape") {
        e.preventDefault(); e.stopPropagation();
        // Erst das Farb-Popup, dann das Fenster.
        if (farbPopupZu()) farbZeile.focus(); else schliess(null);
      }
      else if (e.key === "Enter" && e.target === feld) { e.preventDefault(); e.stopPropagation(); nimm(); }
    };
    document.addEventListener("keydown", aufTaste, true);
    box.querySelector(".bereich-ok").addEventListener("click", nimm);
    box.querySelector(".bereich-ab").addEventListener("click", () => schliess(null));
    const loeschen = box.querySelector(".bereich-loeschen");
    if (loeschen) loeschen.addEventListener("click", () => { schliess(null); deleteCategory(cat.id); });
    overlay.addEventListener("click", e => { if (e.target === overlay) schliess(null); });

    document.body.appendChild(overlay);
    draussenAb = klickDraussenSchliesst(overlay, () => schliess(null));
    // Ein neuer Bereich beginnt beim Namen; beim Bearbeiten nicht - sonst ginge
    // am Handy die Tastatur auf, obwohl man meist nur die Farbe aendert.
    if (!cat) feld.focus();
  });
}
window.bereichFenster = bereichFenster;

// Seitenfenster ohne Schleier (PC/iPad ab 700 px, design-d.css "Seitenfenster rechts schieben den
// Inhalt"): die Ueberlagerung nimmt keine Klicks an, ein Klick daneben trifft die App selbst. Fuer
// Bereich, Ueber-Thema, Gewohnheit und Zeit-Eintrag gilt dann dasselbe wie mit Schleier: abbrechen,
// nichts speichern (Hendrik, 19.12.2026; ✕ verwirft ebenso). Es zaehlt nur, wenn auch das Druecken
// draussen begann; Klicks im Fenster und in Fenstern darueber (Rueckfrage, Eingabe) zaehlen nicht.
// Erst nach dem Klick zu, damit sein Ziel nicht vorher neu gezeichnet wird. Mit Schleier
// (pointer-events auto) tut der Handler nichts - dort faengt der Schleier selbst den Klick.
// Gibt eine Funktion zurueck, die den Fang wieder abhaengt.
function klickDraussenSchliesst(fenster, zu) {
  let druck = false;
  const draussen = z => z instanceof Element && z.isConnected && !fenster.contains(z)
    && !z.closest(".admin-popup, .kal-popup, .eingabe-popup, [role=dialog], [role=alertdialog]");
  const runter = e => { druck = !fenster.hidden && fenster.isConnected && draussen(e.target); };
  const klick = e => {
    const begann = druck;
    druck = false;
    if (!begann || fenster.hidden || !fenster.isConnected) return;
    if (getComputedStyle(fenster).pointerEvents !== "none" || !draussen(e.target)) return;
    setTimeout(() => { if (!fenster.hidden && fenster.isConnected) zu(); });
  };
  document.addEventListener("pointerdown", runter, true);
  document.addEventListener("click", klick, true);
  return () => {
    document.removeEventListener("pointerdown", runter, true);
    document.removeEventListener("click", klick, true);
  };
}
window.klickDraussenSchliesst = klickDraussenSchliesst;

// Fenster "Neues Über-Thema" (seit 19.12.2026): am PC/iPad ein Fenster rechts wie das Bereich-
// Fenster (✕ links, Titel, Kapsel "Anlegen"), am Handy wie bisher die mittige Eingabe mit zwei
// Knoepfen. Die allgemeine textEingabe() bleibt fuer alles andere. Promise: der getrimmte Name,
// null bei Abbrechen, Escape, ✕ oder Klick daneben.
function themaNameFenster() {
  return new Promise(resolve => {
    const overlay = document.createElement("div");
    overlay.className = "admin-popup eingabe-popup thema-fenster";
    const box = document.createElement("div");
    box.className = "admin-popup-box";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-label", "Neues Über-Thema");
    box.innerHTML = `
      <div class="admin-popup-icon">＋</div>
      <h2 class="bereich-titel-alt">Neues Über-Thema</h2>
      <p class="thema-hinweis">Eine Gruppe innerhalb dieses Bereichs.</p>
      <input type="text" class="eingabe-feld" autocomplete="off" aria-label="Name" placeholder="z. B. Urlaub">
      <div class="knopfreihe">
        <button type="button" class="btn thema-ab">Abbrechen</button>
        <button type="button" class="btn primary thema-ok">Anlegen</button>
      </div>`;
    overlay.appendChild(box);
    box.prepend(blattKopf({
      titel: "Neues Über-Thema",
      zu: () => schliess(null),
      ok: () => nimm(),
      okText: "Anlegen",
      pille: { text: "Anlegen", aktion: () => nimm() },
    }).kopf);
    const feld = box.querySelector(".eingabe-feld");

    let fertig = false;
    let draussenAb = () => {};
    const schliess = (ergebnis) => {
      if (fertig) return;
      fertig = true;
      draussenAb();
      document.removeEventListener("keydown", aufTaste, true);
      if (overlay.contains(document.activeElement)) document.activeElement.blur();
      overlay.remove();
      resolve(ergebnis);
    };
    const nimm = () => {
      const name = feld.value.trim();
      if (!name) { feld.focus(); return; }
      schliess(name);
    };
    // Capture + stoppen, damit Escape/Enter nicht auch das Fenster dahinter schliesst oder abschickt.
    const aufTaste = e => {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); schliess(null); }
      else if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); nimm(); }
    };
    document.addEventListener("keydown", aufTaste, true);
    box.querySelector(".thema-ok").addEventListener("click", nimm);
    box.querySelector(".thema-ab").addEventListener("click", () => schliess(null));
    overlay.addEventListener("click", e => { if (e.target === overlay) schliess(null); });

    document.body.appendChild(overlay);
    draussenAb = klickDraussenSchliesst(overlay, () => schliess(null));
    feld.focus();
  });
}

// Eigener Rueckfrage-Dialog als Ersatz fuer das nackte confirm() des Browsers.
// Gibt ein Promise<boolean> zurueck. Selber Kasten wie textEingabe(), nur ohne
// Eingabefeld und mit "gefahr"-Knopf statt "primary" (`neutral: true` nimmt
// "primary", fuer eine Rueckfrage ohne etwas Zerstoerendes, z. B. Umbuchen).
function bestaetigen(optionen) {
  const o = optionen || {};
  const okText = o.okText || "Löschen";
  const icon = o.icon || "🗑️";
  return new Promise(resolve => {
    const overlay = document.createElement("div");
    overlay.className = "admin-popup eingabe-popup";
    const box = document.createElement("div");
    box.className = "admin-popup-box";
    overlay.appendChild(box);

    const ic = document.createElement("div");
    ic.className = "admin-popup-icon";
    ic.textContent = icon;
    box.appendChild(ic);

    const h = document.createElement("h2");
    h.textContent = o.titel || "";
    box.appendChild(h);

    if (o.text) {
      const p = document.createElement("p");
      p.textContent = o.text;
      box.appendChild(p);
    }

    // Abbrechen links, die Aktion rechts, gleich gross (seit 19.11.2026).
    const reihe = document.createElement("div");
    reihe.className = "knopfreihe";
    const ab = document.createElement("button");
    ab.type = "button";
    ab.className = "btn";
    // abText (seit 01.12.2026): der linke Knopf ist dann ein eigener Weg und
    // liefert "ab" - Escape und Klick daneben bleiben false (= nichts tun).
    ab.textContent = o.abText || "Abbrechen";
    const ok = document.createElement("button");
    ok.type = "button";
    ok.className = o.neutral ? "btn primary" : "btn gefahr";
    ok.textContent = okText;
    reihe.append(ab, ok);
    box.appendChild(reihe);

    let fertig = false;
    const schliess = (ergebnis) => {
      if (fertig) return;
      fertig = true;
      document.removeEventListener("keydown", aufTaste, true);
      if (overlay.contains(document.activeElement)) document.activeElement.blur();
      overlay.remove();
      resolve(ergebnis);
    };
    const aufTaste = e => {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); schliess(false); }
      else if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); schliess(true); }
    };
    document.addEventListener("keydown", aufTaste, true);
    ok.addEventListener("click", () => schliess(true));
    ab.addEventListener("click", () => schliess(o.abText ? "ab" : false));
    overlay.addEventListener("click", e => { if (e.target === overlay) schliess(false); });

    document.body.appendChild(overlay);
    ok.focus();
  });
}

// ---------- Kopf fuer Blaetter (seit 19.11.2026, Hendriks Wahl "Apple je Geraet") ----------
// Am Finger (Handy, iPad): ✕ links, Titel mittig, rechts Papierkorb und ✓ -
// unten steht dort nichts mehr (.blatt-fuss ist ausgeblendet). Mit Maus (PC):
// nur Titel und Papierkorb, Abbrechen und die Aktion stehen unten rechts wie
// am Mac. Welche Seite gilt, entscheidet allein das CSS (hover/pointer).
// Die Knoepfe bekommen ihre Aufgabe vom Aufrufer; zurueck kommen die Knoepfe,
// damit er sie sperren oder ausblenden kann. Fuer die Fenster im HTML steht
// derselbe Aufbau dort von Hand (index.html, .blatt-kopf).
const BLATT_HAKEN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const BLATT_KREUZ = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>';

// teilen: Teilen-Knopf links vom Papierkorb. pille {text, aktion}: die blaue Kapsel
// "Speichern" oben rechts - sie zeigt nur das CSS, und nur im Fenster rechts am PC/iPad
// (design-d.css, wie im ToDo-Bearbeiten-Fenster); am Handy steht dort das ✓.
function blattKopf({ titel = "", zu, zuText = "Abbrechen", ok, okText = "Fertig", loeschen, loeschenText = "Löschen", textKnopf, teilen, teilenText = "Teilen", pille, bearbeiten } = {}) {
  const kopf = document.createElement("div");
  kopf.className = "blatt-kopf";
  const links = document.createElement("div");
  links.className = "blatt-links";
  const mitte = document.createElement("span");
  mitte.className = "blatt-titel";
  mitte.textContent = titel;
  const rechts = document.createElement("div");
  rechts.className = "blatt-rechts";
  const knopf = (klasse, name, inhalt, aktion) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = klasse;
    b.setAttribute("aria-label", name);
    b.title = name;
    b.innerHTML = inhalt;
    b.addEventListener("click", aktion);
    return b;
  };
  const teile = { kopf, titel: mitte };
  if (zu) links.appendChild(teile.zu = knopf("kopf-rund kopf-abbrechen", zuText, BLATT_KREUZ, zu));
  if (teilen) rechts.appendChild(teile.teilen = knopf("kopf-korb kopf-teilen", teilenText, symbolSvg("teilen"), teilen));
  if (loeschen) rechts.appendChild(teile.loeschen = knopf("kopf-korb", loeschenText, symbolSvg("papierkorb"), loeschen));
  if (bearbeiten) rechts.appendChild(teile.bearbeiten = knopf("kopf-korb kopf-stift", "Bearbeiten", symbolSvg("stift"), bearbeiten));
  if (textKnopf) {
    teile.text = knopf("kopf-text", textKnopf.text, escapeHtml(textKnopf.text), textKnopf.aktion);
    rechts.appendChild(teile.text);
  }
  if (pille) rechts.appendChild(teile.pille = knopf("d-speichern", pille.text, escapeHtml(pille.text), pille.aktion));
  if (ok) rechts.appendChild(teile.ok = knopf("kopf-rund kopf-ok", okText, BLATT_HAKEN, ok));
  // Ohne Titel, Papierkorb und Teilen hat der Kopf mit Maus nichts zu zeigen.
  if (!titel && !loeschen && !teilen && !pille) kopf.classList.add("nur-finger");
  kopf.append(links, mitte, rechts);
  return teile;
}

// Die Kopf-Knoepfe der Fenster im HTML (✕, ✓) loesen den Knopf unten aus, den
// data-klickt nennt - so bleibt es bei EINER Logik je Aktion. click() auf einen
// gesperrten Knopf tut nichts, das Sperren waehrend des Speicherns gilt also mit.
document.addEventListener("click", e => {
  const k = e.target.closest?.("[data-klickt]");
  if (k) document.getElementById(k.dataset.klickt)?.click();
});

// ---------- Aktive Liste ----------
// `state` auf die aktive Liste zeigen lassen. Der Titel (Listenname mit Pfeil) kommt aus
// ansichten.js (dAktualisieren), die Listenwahl aus listenwahl.js.
function zeigeAktiveListe() {
  state = (aktiveListe && daten[aktiveListe]) || { categories: [], themen: [], todos: [], unterpunkte: [] };
  if (!Array.isArray(state.categories)) state.categories = [];
  if (!Array.isArray(state.themen)) state.themen = [];
  if (!Array.isArray(state.todos)) state.todos = [];
  if (!Array.isArray(state.unterpunkte)) state.unterpunkte = [];
}

// Zwischen den Listen umschalten. Laufende Bearbeitungen der alten Liste
// verwerfen, damit sie nicht in der neuen landen.
function wechsleListe(id) {
  if (!daten[id]) return;
  aktiveListe = id;
  localStorage.setItem(AKTIVE_LISTE_KEY, id);
  editingId = editingCat = addingCat = null;
  zeigeAktiveListe();
  render();
}

// ---------- Lokaler Cache & Offline-Sync ----------
// Zwei getrennte localStorage-Schluessel: CACHE_KEY spiegelt schlicht die
// letzte erfolgreiche Serverantwort (Lesegrundlage fuer den Offline-Start),
// PENDING_KEY haelt Listen mit noch nicht gespeicherten Aenderungen fest -
// verschachtelt pro Konto (eigeneEmail), damit auf einem gemeinsam
// genutzten Geraet ein Kontowechsel keine fremden, ungesicherten
// Aenderungen verwirft oder verliert.
//
// CACHE_KEY und die aktive Liste haengen am Konto des Tabs (konto.js) - mit
// zwei Konten in zwei Tabs ueberschrieben sich sonst die Spiegel gegenseitig.
// PENDING_KEY braucht das nicht, der ist schon nach Adresse verschachtelt.
const CACHE_KEY = kontoSchluessel("todoCache");
const PENDING_KEY = "todoPending";
const AKTIVE_LISTE_KEY = kontoSchluessel("aktiveListe");

function ladeCacheLokal() {
  try {
    const roh = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
    if (!roh || !Array.isArray(roh.listen) || typeof roh.daten !== "object") return null;
    return roh;
  } catch (e) { return null; }
}

function speichereCacheLokal() {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({
      listen, daten, eigeneEmail, eigenerName, eigeneFarbe, eigeneNutzerId, istAdmin,
    }));
  } catch (e) { /* z. B. voller Speicher - der Cache ist nur ein Fallback */ }
}

// Noch nicht hochgeladene Aenderungen haben Vorrang vor jedem anderen,
// zwangslaeufig aelteren Stand (frischer GET oder lokaler Cache-Spiegel) -
// sonst wuerde genau der Rettungsmechanismus die eigene Bearbeitung wieder
// verschwinden lassen. Setzt eigeneEmail voraus, muss also NACH dessen
// Zuweisung aufgerufen werden.
function mischePendingEin() {
  const pending = pendingFuerKonto();
  for (const boardId of Object.keys(pending)) {
    if (daten[boardId]) {
      const p = pending[boardId];
      // Unterpunkte kennen erst Eintraege seit 19.10.2026 - aeltere behalten
      // die vom Server, statt sie zu leeren.
      daten[boardId] = { categories: p.categories, themen: p.themen || [], todos: p.todos,
                         unterpunkte: p.unterpunkte || daten[boardId].unterpunkte || [] };
      // Auf welchem Stand die Aenderung beruht: so erkennt der Server, dass
      // inzwischen jemand anderes gespeichert hat, und es wird gemischt statt
      // ueberschrieben. Aeltere Eintraege ohne diese Angaben speichern wie frueher.
      if (p.basis) basis[boardId] = p.basis;
      const meta = listen.find(b => b.id === boardId);
      if (meta && typeof p.stand === "number") meta.stand = p.stand;
    }
  }
}

function pendingLesen() {
  try { return JSON.parse(localStorage.getItem(PENDING_KEY) || "{}") || {}; }
  catch (e) { return {}; }
}

function pendingSchreiben(map) {
  try { localStorage.setItem(PENDING_KEY, JSON.stringify(map)); }
  catch (e) { /* z. B. voller Speicher - der Cache ist nur ein Fallback */ }
}

function pendingFuerKonto() {
  return pendingLesen()[eigeneEmail] || {};
}

// Aktuellen Stand von `boardId` als noch nicht gespeichert vormerken -
// immer der komplette Inhalt, nie ein Diff, weil PUT /api/todos ohnehin nur
// den kompletten Inhalt kennt (siehe save()). Basis und Stand reisen mit: kommt
// die Aenderung erst Stunden spaeter beim Server an, braucht das Mischen den
// Stand, auf dem sie beruht (siehe "Mehrere Geraete" unten).
function setzePending(boardId, boardName) {
  if (!eigeneEmail) return;
  const map = pendingLesen();
  if (!map[eigeneEmail]) map[eigeneEmail] = {};
  const inhalt = daten[boardId] || { categories: [], themen: [], todos: [] };
  const meta = listen.find(b => b.id === boardId);
  map[eigeneEmail][boardId] = {
    categories: inhalt.categories,
    themen: inhalt.themen || [],
    todos: inhalt.todos,
    unterpunkte: inhalt.unterpunkte || [],
    basis: basis[boardId] || null,
    stand: meta && typeof meta.stand === "number" ? meta.stand : null,
    name: boardName,
    seit: new Date().toISOString(),
  };
  pendingSchreiben(map);
}

function loeschePending(boardId) {
  if (!eigeneEmail) return;
  const map = pendingLesen();
  if (map[eigeneEmail] && map[eigeneEmail][boardId]) {
    delete map[eigeneEmail][boardId];
    pendingSchreiben(map);
  }
}

// ---------- Mehrere Geraete: Stand, Basis, Mischen (seit 19.10.2026) ----------
// Gespeichert wird immer der komplette Inhalt einer Liste. Damit ein lange
// offener Tab nicht still loescht, was ein anderes Geraet inzwischen angelegt
// hat, schickt save() den Stand mit, auf dem der Inhalt beruht (listen[].stand).
// Ist er veraltet, antwortet der Server mit 409 und dem aktuellen Inhalt; dann
// wird dreiseitig gemischt: Basis (letzter gemeinsamer Stand) gegen hier gegen
// dort. Was nur eine Seite geaendert hat, gilt; aendern beide dasselbe Feld,
// gewinnt dieses Geraet (es speichert zuletzt) - Hendriks Wahl "Feld fuer Feld".
const basis = {};   // { [listeId]: letzter bekannter Serverinhalt }

function kopie(x) { return JSON.parse(JSON.stringify(x)); }

function inhaltFuerServer(boardId) {
  const d = daten[boardId] || {};
  return {
    categories: d.categories || [],
    themen: d.themen || [],
    todos: d.todos || [],
    unterpunkte: d.unterpunkte || [],
  };
}

// undefined und null sind fuer den Server dasselbe (er speichert beides als
// NULL) - ohne diese Gleichsetzung saehe jedes frisch angelegte ToDo wie
// "geaendert" aus und ueberstimmte die andere Seite.
function gleicherWert(a, b) {
  return JSON.stringify(a === undefined ? null : a) === JSON.stringify(b === undefined ? null : b);
}
function gleichesObjekt(a, b) {
  const felder = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of felder) if (!gleicherWert(a[k], b[k])) return false;
  return true;
}

// Eine Sammlung (Bereiche, Themen, ToDos oder Unterpunkte) nach id mischen.
// Geloescht bleibt geloescht - ausser die andere Seite hat den Eintrag
// inzwischen geaendert; dann ueberlebt er, Datenverlust ist der teurere Fehler.
// Reihenfolge: die hiesige, Neues von dort haengt hinten an.
function mischeSammlung(basisListe, hier, dort) {
  const nachId = arr => new Map((arr || []).map(x => [x.id, x]));
  const B = nachId(basisListe), H = nachId(hier), D = nachId(dort);
  const eins = id => {
    const b = B.get(id), h = H.get(id), d = D.get(id);
    if (h && d) {
      if (!b) return { ...d, ...h };
      const x = {};
      for (const k of new Set([...Object.keys(b), ...Object.keys(h), ...Object.keys(d)])) {
        x[k] = gleicherWert(h[k], b[k]) ? d[k] : h[k];
      }
      return x;
    }
    if (h) return b && gleichesObjekt(h, b) ? null : h;   // dort geloescht
    if (d) return b && gleichesObjekt(d, b) ? null : d;   // hier geloescht
    return null;
  };
  const ergebnis = [];
  for (const x of hier || []) { const m = eins(x.id); if (m) ergebnis.push(m); }
  for (const x of dort || []) if (!H.has(x.id)) { const m = eins(x.id); if (m) ergebnis.push(m); }
  return ergebnis;
}

function mischeDreiWege(basisInhalt, hier, dort) {
  const b = basisInhalt || {};
  const erg = {
    categories: mischeSammlung(b.categories, hier.categories, dort.categories),
    themen: mischeSammlung(b.themen, hier.themen, dort.themen),
    todos: mischeSammlung(b.todos, hier.todos, dort.todos),
    unterpunkte: mischeSammlung(b.unterpunkte, hier.unterpunkte, dort.unterpunkte),
  };
  // Unterpunkte eines ToDos, das beim Mischen wegfiel, gehen mit.
  const todoIds = new Set(erg.todos.map(t => t.id));
  erg.unterpunkte = erg.unterpunkte.filter(u => todoIds.has(u.todoId));
  return erg;
}

// Inhalt einer Liste austauschen, OHNE das Objekt zu ersetzen - `state` zeigt
// bei der aktiven Liste auf genau dieses Objekt (siehe zeigeAktiveListe).
function ersetzeInhalt(boardId, inhalt) {
  const d = daten[boardId] || (daten[boardId] = {});
  d.categories = inhalt.categories;
  d.themen = inhalt.themen;
  d.todos = inhalt.todos;
  d.unterpunkte = inhalt.unterpunkte;
}

// Antwort auf ein 409: den Stand von dort einmischen. Gibt zurueck, ob sich
// hier sichtbar etwas geaendert hat (dann lohnt Neuzeichnen und ein Hinweis).
function uebernimmFremdenStand(boardId, antwort) {
  const dort = antwort.inhalt;
  const hier = inhaltFuerServer(boardId);
  const gemischt = mischeDreiWege(basis[boardId], hier, dort);
  const anders = JSON.stringify(gemischt) !== JSON.stringify(hier);
  ersetzeInhalt(boardId, gemischt);
  basis[boardId] = kopie(dort);
  const meta = listen.find(b => b.id === boardId);
  if (meta) meta.stand = antwort.stand;
  return anders;
}

// Die Pille aus dem tatsaechlichen Zustand ableiten. serverErreichbar statt
// navigator.onLine: Letzteres kennt nur den Netzwerkadapter, nicht ob unser
// Server antwortet (WLAN ohne Internet meldet sich faelschlich "online").
function aktualisiereOfflineAnzeige() {
  const zeigt = saveStatusEl.classList.contains("offline");
  if (zeigt === !serverErreichbar) return;
  setStatus("", "");
  // Die Google-Zeile im Kalender haengt daran (kalender.js).
  window.kalenderNeuZeichnen?.();
}

let synchronisiereLaeuft = false;
async function versucheAusstehendeZuSynchronisieren() {
  if (synchronisiereLaeuft || !navigator.onLine) return;
  const pending = pendingFuerKonto();
  const ids = Object.keys(pending);
  if (!ids.length) return;
  synchronisiereLaeuft = true;
  // Sequenziell, nicht parallel: schlaegt eine Liste mit 401 fehl, zeigt
  // save() genau einmal das Login-Overlay - danach ist die Sitzung fuer
  // alle weiteren Listen in dieser Schleife wieder gueltig.
  const synchronisiert = [];
  for (const id of ids) {
    const name = (pending[id] && pending[id].name) || "Liste";
    const ergebnis = await save(id);
    if (ergebnis === "ok") synchronisiert.push(name);
  }
  synchronisiereLaeuft = false;
  if (synchronisiert.length) {
    snackInfo("Offline-Änderungen synchronisiert: " + synchronisiert.join(", "));
  }
  // Die uebrigen Listen koennen inzwischen anderswo geaendert worden sein.
  ladeFrischNach();
}

// ---------- Laden & Speichern ----------
// Kein Server erreichbar (kein Netz, oder eine Fehlerantwort): aus dem
// lokalen Cache wiederherstellen statt das Board leerzuraeumen - inklusive
// eigener, in dieser Offline-Phase gemachter Aenderungen (mischePendingEin).
// Gibt es gar keinen Cache (z. B. allererster Besuch offline), bleibt nur
// die ehrliche Leermeldung in render().
function wiederherstellenAusCache() {
  const cache = ladeCacheLokal();
  if (!cache) { listen = []; daten = {}; aktiveListe = null; return; }
  listen = cache.listen;
  daten = cache.daten;
  eigeneEmail = cache.eigeneEmail || "";
  eigenerName = cache.eigenerName || "";
  eigeneFarbe = Number.isInteger(cache.eigeneFarbe) ? cache.eigeneFarbe : null;
  eigeneNutzerId = Number(cache.eigeneNutzerId) || 0;
  istAdmin = !!cache.istAdmin;
  canSave = true;
  zeichneKontoKopf();
  setzeSeitentitel();
  zeigeEinstellungenKnopf();
  // Der Spiegel ist der letzte gemeinsame Stand mit dem Server - fuer Listen
  // mit ausstehenden Aenderungen ersetzt mischePendingEin() das gleich.
  for (const id of Object.keys(daten)) basis[id] = kopie(daten[id]);
  mischePendingEin();
  const gemerkt = localStorage.getItem(AKTIVE_LISTE_KEY);
  aktiveListe = (gemerkt && listen.some(b => b.id === gemerkt))
    ? gemerkt
    : (listen.length ? listen[0].id : null);
}

// So lange wartet der Start auf GET /api/todos, bevor er den lokalen Stand
// zeigt. Bis 23.11.2026 ohne Frist: bei schlechtem Netz (Funkloch, Bahn) blieb
// die Seite weiss, bis die Antwort kam oder das Betriebssystem aufgab - auch
// wenn der Service Worker die Huelle laengst aus dem Cache geliefert hatte.
// Kommt die Antwort nach der Frist doch noch, setzt spaeteStartAntwort() sie
// ein.
const START_FRIST_MS = 5000;
const FRIST_ABGELAUFEN = new Error("Frist abgelaufen");

function mitFrist(versprechen, ms) {
  return new Promise((ok, fehler) => {
    const uhr = setTimeout(() => fehler(FRIST_ABGELAUFEN), ms);
    versprechen.then(
      (wert) => { clearTimeout(uhr); ok(wert); },
      (grund) => { clearTimeout(uhr); fehler(grund); });
  });
}

async function loadState() {
  while (true) {
    let res;
    const anfrage = fetch(API_BASE, { cache: "no-store" });
    try {
      // Frist nur mit lokalem Stand: ohne ihn gibt es nichts Besseres zu
      // zeigen als zu warten - und die Anmeldemaske kommt erst mit der
      // (401-)Antwort.
      res = ladeCacheLokal() ? await mitFrist(anfrage, START_FRIST_MS) : await anfrage;
    } catch (e) {
      serverErreichbar = false;
      wiederherstellenAusCache();
      setStatus("Offline", "offline");
      zeigeAktiveListe();
      if (e === FRIST_ABGELAUFEN) spaeteStartAntwort(anfrage, aenderungen);
      return;
    }
    if (res.status === 401) { await login(); continue; }
    if (res.status === 403) {
      // Angemeldet, aber kein todo_zugang (z. B. gerade selbst aufgegeben) -
      // ein zweiter Anmeldeversuch mit derselben
      // Sitzung wuerde daran nichts aendern, deshalb eigener Kasten statt
      // der Anmeldemaske.
      const daten = await res.json().catch(() => ({}));
      zeigeGesperrt(daten.error);
      return;
    }
    if (!res.ok) {
      serverErreichbar = false;
      wiederherstellenAusCache();
      setStatus("Offline", "offline");
      zeigeAktiveListe();
      return;
    }
    serverErreichbar = true;

    const antwort = (await res.json()) || {};
    canSave = true;
    // Erst jetzt anzeigen: vorher stuenden die Knoepfe auch auf dem
    // Sperrbildschirm.
    zeigeEinstellungenKnopf();
    zeigeAppAbschnitt();
    uebernimmServerAntwort(antwort);
    zeigeAktiveListe();
    return;
  }
}

// Die Start-Antwort kam erst nach START_FRIST_MS - die App zeigt da schon den
// lokalen Stand mit "Offline". Dieselben Vorsichtsregeln wie
// in ladeFrischNach: wurde inzwischen hier etwas geaendert, gespeichert oder
// getippt, nicht ueberschreiben, sondern den ueblichen Weg gehen (erst
// Liegengebliebenes hochladen, dann frisch nachladen). Eine Fehlerantwort
// (401, 5xx) bleibt liegen - darum kuemmert sich der naechste Speicher- oder
// Nachladeversuch, wie offline auch.
async function spaeteStartAntwort(anfrage, zaehlerVorher) {
  let antwort;
  try {
    const res = await anfrage;
    if (!res.ok) return;
    antwort = await res.json();
  } catch (e) { return; }
  if (!antwort || !Array.isArray(antwort.listen)) return;

  serverErreichbar = true;
  aktualisiereOfflineAnzeige();
  zeigeAppAbschnitt();
  if (aenderungen !== zaehlerVorher || saving || synchronisiereLaeuft || tipptGerade()) {
    aktualisiereOfflineAnzeige();
    versucheAusstehendeZuSynchronisieren();
    ladeFrischNach();
    return;
  }
  const warAktiv = aktiveListe;
  uebernimmServerAntwort(antwort);
  if (aktiveListe !== warAktiv) editingId = editingCat = addingCat = null;
  zeigeAktiveListe();
  zeichneListen();
  render();
  aktualisiereOfflineAnzeige();
  versucheAusstehendeZuSynchronisieren();
}

// Der Server antwortet wieder: Hinweise weg. Bis 26.12.2026 blieb "Server nicht
// erreichbar" nach einem Start ohne Netz stehen, bis man etwas speicherte.
function meldeServerWiederDa() {
  const war = !serverErreichbar;
  serverErreichbar = true;
  aktualisiereOfflineAnzeige();
  if (!war) return;
  zeigeAppAbschnitt();
  window.kalenderNetzDa?.();
}

// Eine Antwort von GET /api/todos einsetzen - beim Start (loadState) und beim
// Zurueckkommen in einen lange offenen Tab (ladeFrischNach).
function uebernimmServerAntwort(antwort) {
  letztesNachladen = Date.now();
  istAdmin = antwort.admin === true;
  eigeneEmail = antwort.email || "";
  eigenerName = antwort.name || "";
  eigeneFarbe = Number.isInteger(antwort.farbe) ? antwort.farbe : null;
  eigeneNutzerId = Number(antwort.nutzerId) || 0;
  // Kopf des Konto-Abschnitts: Initialen-Kreis, Name, darunter die Adresse.
  zeichneKontoKopf();
  setzeSeitentitel();

  listen = Array.isArray(antwort.listen) ? antwort.listen : [];
  daten = antwort.daten && typeof antwort.daten === "object" ? antwort.daten : {};
  // Jede Liste bekommt eine saubere Huelle - auch eine ohne Bereiche.
  for (const b of listen) {
    const d = daten[b.id] || (daten[b.id] = { categories: [], themen: [], todos: [], unterpunkte: [] });
    if (!Array.isArray(d.categories)) d.categories = [];
    if (!Array.isArray(d.themen)) d.themen = [];
    if (!Array.isArray(d.todos)) d.todos = [];
    if (!Array.isArray(d.unterpunkte)) d.unterpunkte = [];
  }
  // Letzter gemeinsamer Stand mit dem Server, Grundlage fuers Mischen.
  for (const k of Object.keys(basis)) delete basis[k];
  for (const id of Object.keys(daten)) basis[id] = kopie(daten[id]);

  // Noch nicht hochgeladene Aenderungen aus einer vorigen Offline-Phase
  // haben Vorrang vor diesem frischen, aber aelteren Serverstand - sonst
  // wuerde der gerade gelungene GET sie stillschweigend ueberschreiben.
  // Das eigentliche Nachreichen uebernimmt
  // versucheAusstehendeZuSynchronisieren() nicht-blockierend nach dem
  // ersten render() (siehe init()).
  mischePendingEin();
  speichereCacheLokal();

  // Aktive Liste: die gemerkte, sonst die erste, sonst keine.
  const gemerkt = localStorage.getItem(AKTIVE_LISTE_KEY);
  aktiveListe = (gemerkt && listen.some(b => b.id === gemerkt))
    ? gemerkt
    : (listen.length ? listen[0].id : null);

  // Der Server hat gerade die Standardliste angelegt: neues Konto. start.js schaltet
  // dann die einmaligen Erst-Tipps frei (die Datei ist evtl. noch nicht geladen -
  // darum auch das Merkzeichen, das sie beim Laden selbst nachsieht).
  if (antwort.neuesKonto) {
    window.neuesKontoAngelegt = true;
    window.startNeuesKonto?.();
  }
}

// ---------- Frischer Stand beim Zurueckkommen (seit 19.10.2026) ----------
// Die ToDos kamen frueher nur beim Start vom Server. Ein Tab, der seit dem
// Morgen offen stand, kannte nichts, was das Handy seitdem angelegt hatte.
// Jetzt holt die App den Stand neu, sobald man zurueckkommt (Tab, Fenster
// oder Handy-App wieder vorne) - Hendriks Wahl, kein Takt im Hintergrund.
// Nie mitten im Tippen: render() baute das offene Feld neu und der Text waere
// weg. Dann wird es nach ein paar Sekunden erneut versucht. Das Netz unter
// allem bleibt der Stand-Abgleich in save() - auch wenn hier etwas durchrutscht,
// geht nichts mehr verloren.
let aenderungen = 0;       // zaehlt jeden save()-Aufruf, siehe ladeFrischNach
let letztesNachladen = 0;
let nachladenTimer = null;

function tipptGerade() {
  const el = document.activeElement;
  const feld = el && el.matches && el.matches(
    "input:not([type=checkbox]):not([type=radio]):not([type=button]), textarea, select, [contenteditable]");
  return !!(feld || editingId || editingCat || editingThema || addingCat || draggedId || draggedCat);
}

// Ein offenes Fenster zeigt Werte vom bisherigen Stand - "Fertig" schriebe sie
// sonst ueber den frischen. Die Detailspalte am PC (.d-detail) zieht selbst nach.
function fensterOffen() {
  return !!document.querySelector(".admin-popup:not([hidden]):not(.d-detail)");
}

// Hier wird gerade an etwas gearbeitet: jetzt keinen fremden Stand einsetzen.
function beschaeftigt() {
  return saving || synchronisiereLaeuft || tipptGerade() || fensterOffen();
}

async function ladeFrischNach() {
  clearTimeout(nachladenTimer);
  if (!canSave || document.hidden) return;
  // Erst muss Liegengebliebenes raus - das laeuft beim Zurueckkommen ohnehin
  // an und ruft danach selbst wieder hierher.
  if (!synchronisiereLaeuft && Object.keys(pendingFuerKonto()).length) return;
  if (beschaeftigt()) { nachladenTimer = setTimeout(ladeFrischNach, 2000); return; }
  // visibilitychange und focus kommen oft im selben Moment.
  if (Date.now() - letztesNachladen < 3000) return;
  letztesNachladen = Date.now();
  const zaehlerVorher = aenderungen;
  let antwort;
  try {
    const res = await fetch(API_BASE, { cache: "no-store" });
    if (!res.ok) return;
    antwort = await res.json();
  } catch (e) { return; }
  if (!antwort || !Array.isArray(antwort.listen)) return;
  meldeServerWiederDa();
  // Waehrend der Abfrage hier etwas geaendert: diese Antwort ist ueberholt,
  // gleich neu holen.
  if (aenderungen !== zaehlerVorher || beschaeftigt()) {
    letztesNachladen = 0;
    nachladenTimer = setTimeout(ladeFrischNach, 2000);
    return;
  }
  setzeFrischenStandEin(antwort);
}

// Gezeichnet wird nur, wenn sich wirklich etwas geaendert hat.
function setzeFrischenStandEin(antwort) {
  const vorher = JSON.stringify([listen, daten]);
  const warAktiv = aktiveListe;
  uebernimmServerAntwort(antwort);
  // IMMER neu verbinden, auch ohne Neuigkeiten: `daten` sind jetzt neue
  // Objekte, und `state` zeigte sonst weiter auf die alten - ein danach
  // angelegtes ToDo landete dort und wurde nie gespeichert (im Test gefunden).
  zeigeAktiveListe();
  if (JSON.stringify([listen, daten]) === vorher) return;   // nichts Neues
  if (aktiveListe !== warAktiv) editingId = editingCat = addingCat = null;
  zeichneListen();
  render();
}

let saving = false;
// Listen, die gespeichert werden wollten, waehrend schon gespeichert wurde.
// Frueher ein einziges Ja/Nein, das danach immer die AKTIVE Liste speicherte -
// hakte man in der Heute-Spalte ein ToDo einer anderen Liste ab, ging dessen
// Speichern so verloren.
const nachzuholen = new Set();
// boardId: Standard ist die aktive Liste, aber dieselbe Funktion reicht nach
// einem Reconnect auch andere, offline geaenderte Listen nach (siehe
// versucheAusstehendeZuSynchronisieren) - eine einzige Stelle, die den
// Pending-Zustand pflegt, statt einer zweiten, parallelen Implementierung.
// Rueckgabe "ok" | "verboten" | "fehler" | undefined (uebersprungen).
async function save(boardId = aktiveListe) {
  aenderungen++;
  if (!canSave || !boardId) return;
  if (saving) { nachzuholen.add(boardId); return; }
  saving = true;
  setStatus("Speichere …", "");
  const boardMeta = listen.find(b => b.id === boardId);
  const boardName = boardMeta ? boardMeta.name : "Liste";
  let ergebnis = "fehler";
  let fremdeUebernommen = false;
  try {
    let res, gesendet;
    // Bis zu dreimal: abgelehnt (409) heisst, ein anderes Geraet war schneller -
    // dessen Stand einmischen und mit dem gemischten Inhalt erneut versuchen.
    for (let versuch = 0; ; versuch++) {
      gesendet = inhaltFuerServer(boardId);
      const meta = listen.find(b => b.id === boardId);
      const body = JSON.stringify({
        boardId,
        // Fehlt bei einer frisch angelegten Liste bis zum ersten Speichern -
        // der Server prueft dann nicht (wie bei alten App-Versionen).
        stand: meta && typeof meta.stand === "number" ? meta.stand : undefined,
        ...gesendet,
      });
      const senden = () => fetch(API_BASE, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body,
      });
      res = await senden();
      // Sitzung inzwischen abgelaufen (z. B. ein sehr lange offener Tab) -
      // einmal neu anmelden und den Speicherversuch wiederholen.
      if (res.status === 401) {
        await login();
        res = await senden();
      }
      if (res.status !== 409 || versuch >= 2) break;
      const d = await res.json().catch(() => null);
      if (!d || !d.inhalt) break;
      if (uebernimmFremdenStand(boardId, d)) fremdeUebernommen = true;
    }
    if (fremdeUebernommen) {
      render();
      snackInfo("Änderungen von einem anderen Gerät übernommen.");
    }
    if (res.status === 403) {
      // Kein Zugriff mehr - Liste wurde geloescht oder die Freigabe entzogen.
      // Der Server ist erreichbar, nur der Zugriff fehlt: erneutes
      // Versuchen wuerde nie klappen, also aufraeumen statt pending zu
      // lassen.
      serverErreichbar = true;
      loeschePending(boardId);
      setStatus("Nicht gespeichert", "err");
      snackInfo(boardName + ": kein Zugriff mehr, nicht gespeichert.");
      ergebnis = "verboten";
    } else if (!res.ok) {
      throw new Error("HTTP " + res.status);
    } else {
      serverErreichbar = true;
      setStatus("Gespeichert ✓", "ok");
      // Das Gesendete ist jetzt der gemeinsame Stand mit dem Server.
      const d = await res.json().catch(() => ({}));
      const meta = listen.find(b => b.id === boardId);
      if (meta && typeof d.stand === "number") meta.stand = d.stand;
      basis[boardId] = kopie(gesendet);
      loeschePending(boardId);
      speichereCacheLokal();
      ergebnis = "ok";
    }
  } catch (e) {
    // Netzwerkfehler oder Server-Fehler: nicht verloren, sondern lokal
    // vormerken - wird beim naechsten Reconnect automatisch nachgereicht.
    serverErreichbar = false;
    setStatus("Nicht gespeichert", "err");
    setzePending(boardId, boardName);
    speichereCacheLokal();
  } finally {
    saving = false;
    aktualisiereOfflineAnzeige();
    if (nachzuholen.size) {
      const naechste = nachzuholen.values().next().value;
      nachzuholen.delete(naechste);
      save(naechste);
    }
  }
  return ergebnis;
}

let statusTimer = null;
// Ohne Server steht hier immer nur "Offline" - der EINE Hinweis dafuer (seit
// 26.12.2026, Hendriks Wahl; vorher Text am Titel, Kasten und Google-Zeile).
function setStatus(text, cls) {
  if (!serverErreichbar) { text = "Offline"; cls = "offline"; }
  saveStatusEl.textContent = text;
  saveStatusEl.className = "save-status" + (cls ? " " + cls : "");
  clearTimeout(statusTimer);
  if (cls === "ok") {
    statusTimer = setTimeout(() => { saveStatusEl.textContent = ""; }, 1800);
  }
}

// ---------- Aktionen: ToDos ----------
// Der Inhalt-Parameter ist fuer den Kalender da: der zeigt ToDos aus ALLEN
// Listen und muss sie auch abhaken koennen, ohne die aktive Liste zu wechseln.
// Ohne Angabe gilt wie bisher die aktive Liste (state zeigt auf
// daten[aktiveListe], siehe render()).
function findTodo(id, inhalt = state) { return (inhalt.todos || []).find(t => t.id === id); }

// Alle Unterpunkte eines ToDos, in gespeicherter Reihenfolge (das GET liefert
// sie schon sortiert, die Reihenfolge bleibt beim Filtern erhalten).
function unterpunkteVon(todoId, inhalt = state) {
  return (inhalt.unterpunkte || []).filter(u => u.todoId === todoId);
}

function addUnterpunkt(todoId, text) {
  text = (text || "").trim();
  if (!text) return;
  state.unterpunkte.push({ id: uid(), todoId, text, done: false });
  // Ein frisch hinzugefuegter Punkt ist immer offen - war das ToDo bereits
  // erledigt (z. B. nachtraeglich noch einen Punkt ergaenzt), darf es das
  // nicht bleiben, sonst waere die Checkliste auf der Karte unsichtbar (die
  // blendet sich ja gerade bei erledigten ToDos aus). toggleDone() rendert
  // und speichert schon selbst, deshalb hier nicht doppelt.
  const t = findTodo(todoId);
  if (t && t.done) toggleDone(t.id);
  else { render(); save(); }
  const feld = document.querySelector(`[data-neuer-unterpunkt="${todoId}"]`);
  if (feld) feld.focus();
}

function deleteUnterpunkt(id) {
  state.unterpunkte = state.unterpunkte.filter(x => x.id !== id);
  render();
  save();
}

// Abhaken eines Unterpunkts kann das ToDo automatisch mitziehen: letzter
// offener Punkt abgehakt -> ToDo erledigt; Punkt an einem erledigten ToDo
// wieder geoeffnet -> ToDo wieder offen. Beide Faelle laufen ueber
// toggleDone() (nicht direkt t.done setzen), damit z. B. eine Wiederholung
// beim Automatik-Abhaken genauso ausgeloest wird wie beim manuellen.
// boardId (seit 19.11.2026): der Fokus-Bildschirm der Zeiterfassung hakt auch
// Unterpunkte eines ToDos aus einer anderen als der aktiven Liste ab.
function toggleUnterpunkt(id, boardId = aktiveListe) {
  const inhalt = daten[boardId] || state;
  const u = (inhalt.unterpunkte || []).find(x => x.id === id);
  if (!u) return;
  u.done = !u.done;
  // Wann abgehakt - fuer "Heute geschafft" in der Heute-Spalte (geschafft.js).
  // Nur beim eigenen Haken, nicht beim Nachziehen durch das Haupt-Haekchen
  // (toggleDone): da zaehlt das ToDo selbst.
  u.erledigtAm = u.done ? new Date().toISOString() : null;
  const t = findTodo(u.todoId, inhalt);
  if (t) {
    const geschwister = unterpunkteVon(u.todoId, inhalt);
    const alleFertig = geschwister.length > 0 && geschwister.every(x => x.done);
    if (u.done && alleFertig && !t.done) { toggleDone(t.id, boardId); return; }
    if (!u.done && t.done) { toggleDone(t.id, boardId); return; }
  }
  render();
  save(boardId);
}

// Naechste freie Sortiernummer fuer termin-lose, offene ToDos einer Gruppe.
// Gruppe = Bereich + Ueber-Thema (null = frei), denn jede Gruppe wird fuer
// sich sortiert; so landet ein neues ToDo hinten in genau seiner Gruppe.
function nextOrder(catId, themaId, inhalt = state) {
  const tid = themaId || null;
  const orders = (inhalt.todos || [])
    .filter(t => t.categoryId === catId && (t.themaId || null) === tid
                 && !t.done && !t.due && typeof t.order === "number")
    .map(t => t.order);
  return orders.length ? Math.max(...orders) + 1 : 0;
}

// unterpunkte (seit 01.12.2026): Texte aus dem Neu-Fenster - in DERSELBEN
// Speicherung wie das ToDo, zwei schnelle save() hintereinander koennten sich
// sonst um den Stand (409) streiten.
function addTodoTo(categoryId, themaId, text, due, note, unterpunkte = []) {
  text = (text || "").trim();
  if (!text) return false;
  const todo = {
    id: uid(),
    categoryId: categoryId,
    themaId: themaId || null,
    text: text,
    due: due || null,
    note: (note && note.trim()) ? note.trim() : null,
    done: false,
    createdAt: new Date().toISOString(),
    completedAt: null,
  };
  if (!todo.due) todo.order = nextOrder(categoryId, todo.themaId);
  state.todos.push(todo);
  for (const u of unterpunkte) {
    const t = (u || "").trim();
    if (t) state.unterpunkte.push({ id: uid(), todoId: todo.id, text: t, done: false });
  }
  addingCat = null;   // Eingabe nach dem Hinzufuegen wieder einklappen
  addingThema = null;
  render();
  save();
  return true;
}

// Neue ToDos legt seit 15.11.2026 das Anlegen-Fenster an (＋ in der Leiste,
// anlegen.js) - vorher klappte "＋ ToDo" oben das Eingabefeld im Bereich
// "Ohne Bereich" auf (addTodoOhneBereich, entfernt).

// boardId ist der Weg des Kalenders: er zeigt ToDos aus allen Listen und hakt
// sie dort ab, wo sie liegen - ohne die aktive Liste umzuschalten. Ohne Angabe
// bleibt alles wie bisher.
function toggleDone(id, boardId = aktiveListe) {
  const inhalt = daten[boardId];
  if (!inhalt) return;
  const t = findTodo(id, inhalt);
  if (!t) return;
  t.done = !t.done;
  t.completedAt = t.done ? new Date().toISOString() : null;
  // Wieder geoeffnete termin-lose ToDos ans Ende ihrer offenen Gruppe setzen.
  if (!t.done && !t.due && typeof t.order !== "number") t.order = nextOrder(t.categoryId, t.themaId, inhalt);
  // Haupt-Haekchen manuell gesetzt (oder durch den letzten Unterpunkt ausgeloest,
  // siehe toggleUnterpunkt): alle Unterpunkte ziehen nach. Beim OEFFNEN dagegen
  // KEINE Kaskade - man will das ToDo zurueckholen, nicht den Haken-Fortschritt
  // verlieren (siehe Kommentar in toggleUnterpunkt).
  if (t.done) {
    (inhalt.unterpunkte || []).forEach(u => { if (u.todoId === t.id) u.done = true; });
    // Laeuft die Zeiterfassung auf genau diesem ToDo, haelt sie an (Hendriks
    // Wahl, 18.10.2026) - wer fertig ist, arbeitet nicht mehr daran.
    window.zeitBeiAbhaken?.(t.id);
  }
  render();
  save(boardId);
}

// Abhaken mit kurzer Rueckmeldung (seit 19.11.2026, wie in Apples
// Erinnerungen): der Haken steht, die Zeile streicht sich durch und gleitet
// weg, erst dann springt das ToDo nach "Erledigt". Vorher sprang es sofort.
// Nur beim Abhaken; Wieder-Oeffnen bleibt ohne Verzoegerung. Ein zweiter Tipp
// waehrend der Animation zaehlt nicht (sonst waere es gleich wieder offen).
const ABHAKEN_MS = 320;
const abhakenLaeuft = new Set();
const wenigBewegung = window.matchMedia("(prefers-reduced-motion: reduce)");
function hakeAbMitAnimation(zeile, id, boardId = aktiveListe) {
  if (abhakenLaeuft.has(id)) return;
  const t = findTodo(id, daten[boardId] || state);
  if (!t || t.done || wenigBewegung.matches) { toggleDone(id, boardId); return; }
  abhakenLaeuft.add(id);
  zeile.classList.add("abhaken");
  setTimeout(() => {
    abhakenLaeuft.delete(id);
    // Inzwischen anderswo erledigt (anderes Geraet, Fokus-Bildschirm)?
    const jetzt = findTodo(id, daten[boardId] || state);
    if (jetzt && !jetzt.done) toggleDone(id, boardId);
    else render();
  }, ABHAKEN_MS);
}

function deleteTodo(id) {
  const idx = state.todos.findIndex(x => x.id === id);
  if (idx < 0) return;
  const removed = state.todos[idx];
  const removedUnterpunkte = unterpunkteVon(id);
  state.todos.splice(idx, 1);
  state.unterpunkte = state.unterpunkte.filter(u => u.todoId !== id);
  if (editingId === id) editingId = null;
  render();
  save();
  showUndo(`„${removed.text}“ gelöscht`, () => {
    state.todos.splice(Math.min(idx, state.todos.length), 0, removed);
    state.unterpunkte.push(...removedUnterpunkte);
    render();
    save();
  });
}

// ---------- Rückgängig-Hinweis (Snackbar) ----------
let undoTimer = null;
function showUndo(message, undoFn) {
  clearTimeout(undoTimer);
  snackbar.innerHTML = "";
  const span = document.createElement("span");
  span.textContent = message;
  const btn = document.createElement("button");
  btn.className = "snack-undo";
  btn.textContent = "Rückgängig";
  btn.addEventListener("click", () => { clearTimeout(undoTimer); hideSnackbar(); undoFn(); });
  snackbar.appendChild(span);
  snackbar.appendChild(btn);
  snackbar.classList.add("show");
  undoTimer = setTimeout(hideSnackbar, 5000);
}
function hideSnackbar() { snackbar.classList.remove("show"); }

// Bewusst OHNE Fokus und ohne Markierung: der Doppelklick soll die Notiz
// lesbar machen, nicht sofort die Handy-Tastatur hochziehen und den Titel
// blau markieren (ein Fehlgriff loeschte damit den ganzen Text). Wer tippen
// will, tippt das Feld an. Die Auswahl, die der Doppelklick selbst im Text
// erzeugt hat, raeumen wir mit weg - sie ueberlebt das Neuzeichnen sonst
// sichtbar.
function startEdit(id) {
  // Seit 19.11.2026 ein eigenes Fenster (bearbeiten.js) statt der Zeile in
  // der Karte. editingId bleibt gesetzt, solange es offen ist: so wartet das
  // Nachladen vom Server (tipptGerade), bis man fertig ist.
  editingId = id;
  if (werkzeugeFuer) zeigeWerkzeuge(null);
  window.oeffneBearbeiten?.(id);
  const auswahl = window.getSelection && window.getSelection();
  if (auswahl && auswahl.removeAllRanges) auswahl.removeAllRanges();
}

// ---------- Aktionen: Bereiche ----------
// Neue Bereiche legt seit 15.11.2026 das Anlegen-Fenster an (anlegen.js, seit
// 23.11.2026 ueber das kleine ＋ in der Zeile "Bereich") - addCategory mit
// eigenem Dialog ist entfallen.

// Bereichsname per Doppelklick direkt in der Ueberschrift bearbeiten.
function startRenameCategory(catId) {
  editingCat = catId;
  render();
  const input = document.querySelector(`[data-edit-cat="${catId}"]`);
  if (input) { input.focus(); input.select(); }
}

function saveCategoryName(catId) {
  const cat = state.categories.find(c => c.id === catId);
  const input = document.querySelector(`[data-edit-cat="${catId}"]`);
  if (!cat || !input) return;
  const name = input.value.trim();
  editingCat = null;
  if (!name || name === cat.name) { render(); return; }
  cat.name = name;
  render();
  save();
}

function cancelRenameCategory() {
  editingCat = null;
  render();
}

async function deleteCategory(catId) {
  const cat = state.categories.find(c => c.id === catId);
  if (!cat) return;
  const count = state.todos.filter(t => t.categoryId === cat.id).length;
  const msg = count
    ? `Bereich „${cat.name}“ und ${count} darin enthaltene ToDo(s) wirklich löschen?`
    : `Bereich „${cat.name}“ wirklich löschen?`;
  const ok = await bestaetigen({ titel: "Bereich löschen?", text: msg, okText: "Löschen" });
  if (!ok) return;
  state.todos = state.todos.filter(t => t.categoryId !== cat.id);
  state.themen = state.themen.filter(th => th.categoryId !== cat.id);
  state.categories = state.categories.filter(c => c.id !== cat.id);
  render();
  save();
}

// ---------- Aktionen: Ueber-Themen ----------
// Ein Ueber-Thema ist eine benannte Gruppe innerhalb eines Bereichs. Anlegen,
// umbenennen und loeschen laufen bewusst wie bei den Bereichen, nur eine Ebene
// tiefer - so muss man sich keine zweite Bedienlogik merken.
function themenIn(catId) {
  return state.themen.filter(th => th.categoryId === catId);
}

async function addThema(catId) {
  const name = await themaNameFenster();
  if (!name) return null;
  const id = uid();
  state.themen.push({ id, categoryId: catId, name: name });
  render();
  save();
  // Das Neu-Fenster (anlegen.js) waehlt das neue Thema gleich aus.
  return id;
}

// Themen-Name per Doppelklick direkt in der Ueberschrift bearbeiten.
function startRenameThema(themaId) {
  editingThema = themaId;
  render();
  const input = document.querySelector(`[data-edit-thema-name="${themaId}"]`);
  if (input) { input.focus(); input.select(); }
}

function saveThemaName(themaId) {
  const th = state.themen.find(x => x.id === themaId);
  const input = document.querySelector(`[data-edit-thema-name="${themaId}"]`);
  if (!th || !input) return;
  const name = input.value.trim();
  editingThema = null;
  if (!name || name === th.name) { render(); return; }
  th.name = name;
  render();
  save();
}

function cancelRenameThema() {
  editingThema = null;
  render();
}

// Thema loeschen loest nur die Gruppierung: die ToDos bleiben und rutschen frei
// in den Bereich (thema_id -> null). Bewusst weniger drastisch als beim Bereich,
// wo die ToDos mitgehen - ein Thema ist ja nur eine Klammer um sie herum.
async function deleteThema(themaId) {
  const th = state.themen.find(x => x.id === themaId);
  if (!th) return;
  const drin = state.todos.filter(t => t.themaId === themaId);
  if (drin.length) {
    const anzahl = drin.length;
    const ok = await bestaetigen({
      titel: "Thema auflösen?",
      text: `Thema „${th.name}“ auflösen? Die ${anzahl} ToDo(s) darin `
        + `rücken zurück in den Bereich, gelöscht wird nichts.`,
      okText: "Auflösen",
      icon: "🧩",
    });
    if (!ok) return;
    for (const t of drin) {
      t.themaId = null;
      // Termin-lose neu einreihen, damit sie nicht auf einer fremden Order sitzen.
      if (!t.done && !t.due) t.order = nextOrder(t.categoryId, null);
    }
  }
  state.themen = state.themen.filter(x => x.id !== themaId);
  if (editingThema === themaId) editingThema = null;
  if (addingThema === themaId) { addingThema = null; addingCat = null; }
  render();
  save();
}

function toggleDoneCollapse(catId) {
  if (doneOffen[catId]) delete doneOffen[catId]; else doneOffen[catId] = true;
  try { localStorage.setItem("doneOffen", JSON.stringify(doneOffen)); }
  catch (e) { /* gilt dann nur bis zum Neuladen */ }
  render();
}

function openAdd(catId, themaId) { addingCat = catId; addingThema = themaId || null; render(); }
function closeAdd() { addingCat = null; addingThema = null; render(); }

// Aktuell offene Eingabe uebernehmen (Enter ODER Klick aus dem Feld heraus).
function commitAddFromDOM() {
  if (!addingCat) return;
  const widget = document.querySelector(".col-add.open");
  if (!widget) return;
  const text = widget.querySelector(".add-text").value;
  const due = widget.querySelector(".add-date").value;
  const note = widget.querySelector(".add-note").value;
  if (text.trim()) addTodoTo(addingCat, addingThema, text, due, note);
  else closeAdd();
}

// ---------- Drag & Drop: Umsortieren ----------
function getDragAfterElement(container, y) {
  const els = [...container.querySelectorAll('.todo.undated:not(.dragging)')];
  let closest = { offset: -Infinity, element: null };
  for (const child of els) {
    const box = child.getBoundingClientRect();
    const offset = y - box.top - box.height / 2;
    if (offset < 0 && offset > closest.offset) closest = { offset, element: child };
  }
  return closest.element;
}

// Reihenfolge der termin-losen ToDos aus der aktuellen DOM-Anordnung uebernehmen.
function persistOrderFromDOM(openList) {
  const ids = [...openList.querySelectorAll(".todo.undated")].map(li => li.dataset.id);
  ids.forEach((id, i) => { const t = findTodo(id); if (t) t.order = i; });
}

// ---------- Board-Anordnung: Bereiche rutschen nach oben ----------
// Das Board besteht aus senkrechten Streifen (.board-spalte). Jeder Bereich
// kommt der Reihe nach in den gerade KUERZESTEN Streifen. So bleibt unter einem
// kurzen Bereich keine Luecke, nur weil nebenan ein hoher steht (seit
// 18.10.2026; vorher brach das Board per flex-wrap in Reihen um, und jede Reihe
// war so hoch wie ihr hoechster Bereich).
// Wie viele Streifen es gibt, entscheidet allein die Breite des Boards.
const BEREICH_MINBREITE = 340;   // schmaler wird ein Bereich nur, damit zwei nebeneinander passen
const BEREICH_NOTBREITE = 280;   // ... und so schmal darf er dafuer werden (Wert aus der flex-wrap-Zeit)
const BEREICH_ABSTAND = 16;      // gehoert zu gap in .board und .board-spalte (style.css)
let bereichsReihenfolge = [];    // Bereichs-Ids in Lesereihenfolge, setzt render()
let auslegung = { n: 0, breite: 0 };

function spaltenAnzahl(breite, bereiche) {
  let n = Math.floor((breite + BEREICH_ABSTAND) / (BEREICH_MINBREITE + BEREICH_ABSTAND));
  if (n < 2 && breite >= 2 * BEREICH_NOTBREITE + BEREICH_ABSTAND) n = 2;
  return Math.max(1, Math.min(n, bereiche));
}

// Verteilt die Bereiche, die gerade im Board stehen (lose oder in alten
// Streifen), neu auf die Streifen. Die Lesereihenfolge kommt aus
// bereichsReihenfolge, nicht aus dem DOM - der ist nach dem ersten Verteilen
// nicht mehr die Reihenfolge.
function ordneBereiche() {
  const nachId = new Map([...board.querySelectorAll(".column")].map(c => [c.dataset.cat, c]));
  if (!nachId.size) return;
  const reihe = bereichsReihenfolge.filter(id => nachId.has(id));
  const breite = board.clientWidth;
  // Breite 0: das Board ist gerade ausgeblendet (Handy mit offenem Kalender).
  // Einspaltig ablegen; der Beobachter unten legt neu aus, sobald es wieder da ist.
  const n = breite ? spaltenAnzahl(breite, reihe.length) : 1;

  // Beim Umhaengen verliert ein Eingabefeld den Fokus (Fenster ziehen,
  // Bereich ziehen) - merken und danach zurueckgeben.
  const fokus = document.activeElement;
  const hatteFokus = fokus && fokus !== document.body && board.contains(fokus);
  const auswahl = hatteFokus && fokus.selectionStart != null ? [fokus.selectionStart, fokus.selectionEnd] : null;

  board.querySelectorAll(":scope > .board-spalte").forEach(s => s.remove());
  const streifen = Array.from({ length: n }, () => {
    const s = document.createElement("div");
    s.className = "board-spalte";
    board.appendChild(s);
    return s;
  });

  // Erst alle in den ersten Streifen: alle Streifen sind gleich breit, die
  // Bereiche haben dort also schon ihre endgueltige Breite und lassen sich
  // messen. Gemessen wird komplett VOR dem Umhaengen.
  reihe.forEach(id => streifen[0].appendChild(nachId.get(id)));
  if (n > 1) {
    passeAlleNotizfelderAn();   // offene Notizfelder erst auf ihre Hoehe bringen
    const hoehen = reihe.map(id => nachId.get(id).getBoundingClientRect().height);
    const summen = new Array(n).fill(0);
    reihe.forEach((id, i) => {
      let k = 0;
      for (let j = 1; j < n; j++) if (summen[j] < summen[k]) k = j;   // bei Gleichstand der linke
      summen[k] += hoehen[i] + BEREICH_ABSTAND;
      streifen[k].appendChild(nachId.get(id));
    });
  }

  if (erledigtBlock) streifen[n - 1].appendChild(erledigtBlock);

  if (hatteFokus && document.activeElement !== fokus) {
    fokus.focus({ preventScroll: true });
    if (auswahl) { try { fokus.setSelectionRange(auswahl[0], auswahl[1]); } catch (e) { /* Feldtyp ohne Auswahl */ } }
  }
  auslegung = { n, breite };
}

// Das Board aendert seine Breite, ohne dass render() laeuft: Fenster ziehen,
// Kalender auf- oder zuklappen, breiter ziehen. Nur neu verteilen, wenn sich die
// Streifenzahl aendert oder die Breite spuerbar - kleine Schwankungen (eine
// Bildlaufleiste kommt oder geht) wuerden die Bereiche sonst grundlos springen
// lassen. Waehrend ein Bereich gezogen wird, steuert das Ziehen die Anordnung.
let neuAuslegenTimer = null;
function pruefeAuslegung() {
  const breite = board.clientWidth;
  if (!breite || !bereichsReihenfolge.length || draggedCat) return;
  const n = spaltenAnzahl(breite, bereichsReihenfolge.length);
  if (n === auslegung.n && Math.abs(breite - auslegung.breite) < 40) return;
  ordneBereiche();
}
new ResizeObserver(() => {
  clearTimeout(neuAuslegenTimer);
  neuAuslegenTimer = setTimeout(pruefeAuslegung, 120);
}).observe(board);

// Vor welchem Bereich soll der gezogene landen? Gibt dessen Id zurueck, null =
// ans Ende, undefined = nichts aendern (Zeiger steht auf dem gezogenen selbst).
// Gesucht wird erst der Streifen unter dem Zeiger, darin der erste Bereich, dessen
// Mitte unter dem Zeiger liegt. Unter dem letzten Bereich des Streifens heisst:
// direkt hinter ihm in der Lesereihenfolge. Welcher Streifen es danach WIRKLICH
// wird, entscheidet die Anordnung selbst - die Lesereihenfolge ist, was zaehlt.
function einfuegeStelle(x, y) {
  const gezogen = board.querySelector(".column.col-dragging");
  if (!gezogen) return undefined;
  const g = gezogen.getBoundingClientRect();
  if (x >= g.left && x <= g.right && y >= g.top && y <= g.bottom) return undefined;

  let streifen = null, abstand = Infinity;
  for (const s of board.querySelectorAll(":scope > .board-spalte")) {
    const r = s.getBoundingClientRect();
    const d = x < r.left ? r.left - x : (x > r.right ? x - r.right : 0);
    if (d < abstand) { abstand = d; streifen = s; }
  }
  if (!streifen) return undefined;

  const kinder = [...streifen.querySelectorAll(":scope > .column:not(.col-dragging)")];
  const davor = kinder.find(c => {
    const r = c.getBoundingClientRect();
    return y < r.top + r.height / 2;
  });
  if (davor) return davor.dataset.cat;

  const letzter = kinder[kinder.length - 1];
  if (!letzter) return undefined;
  const rest = bereichsReihenfolge.filter(id => id !== draggedCat);
  const i = rest.indexOf(letzter.dataset.cat);
  if (i < 0) return undefined;
  return i + 1 < rest.length ? rest[i + 1] : null;
}

// Bereichs-Reihenfolge aus der Lesereihenfolge uebernehmen.
function persistColumnOrder() {
  const ids = bereichsReihenfolge;
  state.categories.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
  // "Ohne Bereich" bleibt immer ganz vorne, egal wohin eine Spalte gezogen
  // wurde (stabiler Sort, die uebrigen Bereiche behalten ihre Reihenfolge).
  state.categories.sort((a, b) => (istOhneBereich(a.id) ? 0 : 1) - (istOhneBereich(b.id) ? 0 : 1));
}

// ---------- Sortierung ----------
function sortOpen(a, b) {
  // 1) ToDos mit Termin zuerst (nach Datum), 2) termin-lose nach manueller Reihenfolge.
  const ag = a.due ? 0 : 1, bg = b.due ? 0 : 1;
  if (ag !== bg) return ag - bg;
  if (ag === 0) {
    if (a.due !== b.due) return a.due < b.due ? -1 : 1;
    return (a.createdAt || "") < (b.createdAt || "") ? -1 : 1;
  }
  const ao = typeof a.order === "number" ? a.order : Infinity;
  const bo = typeof b.order === "number" ? b.order : Infinity;
  if (ao !== bo) return ao - bo;
  return (a.createdAt || "") < (b.createdAt || "") ? -1 : 1;
}
function sortDone(a, b) {
  return (a.completedAt || "") < (b.completedAt || "") ? 1 : -1;
}

// Ob auf dem Konto (ueber alle eigenen UND geteilten Listen) irgendwo schon
// mal ein ToDo angelegt wurde. Der Erste-ToDo-Hinweis (grosser Knopf,
// Kalender-Tipp) soll nur einmal im Leben des Kontos auftauchen, nicht bei
// jedem neuen oder leergeraeumten Bereich - deshalb hier ueber "daten" (alle
// geladenen Listen), nicht nur ueber den aktiven Bereich.
function kontoHatJeToDoGehabt() {
  return Object.values(daten).some(d => d.todos && d.todos.length);
}

// ---------- Hinweise (einmalige Tipps unter dem Kopf) ----------
// "pointer: coarse" statt User-Agent-Sniffing: zuverlaessiger fuer "ist das
// primaere Eingabegeraet ein Finger" als eine Breitenpruefung allein.
function istMobil() {
  return matchMedia("(pointer: coarse)").matches;
}
// Schon als App gestartet (Home-Bildschirm-Icon)? Dann erledigt sich der Tipp
// von selbst. navigator.standalone ist Safaris eigene, nicht standardisierte
// Variante davon.
function istStandalone() {
  return matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
}

// Die Anleitung "Als App installieren" steht dauerhaft in den Einstellungen (vorher
// ein ausblendbarer Streifen oben, seit 12.12.2026 hier). Nur am Touchscreen im
// Browser; der Tipp zu den Listen ist ganz weg (veraltet).
function zeigeAppAbschnitt() {
  appAbschnitt.hidden = !(istMobil() && !istStandalone());
}

// ---------- Rendern ----------
// Haelt den Sonder-Bereich "Ohne Bereich" im Gleichlauf mit seinen ToDos: legt
// ihn an, sobald ein bereichsloses ToDo existiert (oder das Eingabefeld dort
// gerade offen ist), und raeumt ihn weg, sobald das letzte weg ist. Zentral aus
// render() aufgerufen - deckt Anlegen, Loeschen, Wegziehen, Zuordnen und
// Rueckgaengig in einem Zug ab, statt an jeder einzelnen Stelle.
function synchronisiereOhneBereich() {
  if (!aktiveListe) return;
  const id = ohneBereichId(aktiveListe);
  const hatTodos = state.todos.some(t => t.categoryId === id);
  const wirdBefuellt = addingCat === id;   // offenes Eingabefeld haelt die Spalte
  const idx = state.categories.findIndex(c => c.id === id);
  if ((hatTodos || wirdBefuellt) && idx < 0) state.categories.unshift({ id, name: OHNE_NAME });
  else if (!hatTodos && !wirdBefuellt && idx >= 0) state.categories.splice(idx, 1);
}

function render() {
  aktualisiereBadge();
  // Offenes Kalender-Panel mitziehen (siehe kalender.js). Zugeklappt und
  // solange die Datei noch nicht geladen ist, kostet der Aufruf nichts.
  if (window.kalenderNeuZeichnen) window.kalenderNeuZeichnen();
  // Dasselbe fuer die Gewohnheiten (fokus.js) und die Zeiterfassung
  // (zeiterfassung.js): der erste Aufruf heisst "angemeldet, Daten da" - erst ab
  // dann gibt es Gewohnheiten und den Knopf ⏱. Spaeter zieht die Zeiterfassung
  // ihr offenes Fenster nach (ein ToDo kann umbenannt oder erledigt sein).
  if (window.fokusNeuZeichnen) window.fokusNeuZeichnen();
  if (window.zeitNeuZeichnen) window.zeitNeuZeichnen();
  synchronisiereOhneBereich();
  if (addingCat && !state.categories.some(c => c.id === addingCat)) { addingCat = null; addingThema = null; }
  if (addingThema && !state.themen.some(th => th.id === addingThema)) addingThema = null;
  if (editingCat && !state.categories.some(c => c.id === editingCat)) editingCat = null;
  if (editingThema && !state.themen.some(th => th.id === editingThema)) editingThema = null;
  board.innerHTML = "";
  bereichsReihenfolge = [];

  // Noch gar keine Liste: erst eine anlegen, dann gibt es Bereiche.
  if (!aktiveListe) {
    const wrap = document.createElement("div");
    wrap.className = "empty leer-liste";
    const p = document.createElement("p");
    if (!canSave) {
      // Weder Server noch lokaler Cache verfuegbar - vermutlich der
      // allererste Besuch ohne Internet. Der "Anlegen"-Knopf braucht
      // zwingend eine Verbindung und waere hier nur eine Enttaeuschung.
      p.textContent = "Keine Internetverbindung, und auf diesem Gerät liegt noch nichts Gespeichertes. Bitte einmal mit Internet öffnen.";
      wrap.appendChild(p);
    } else {
      p.textContent = "Du hast noch keine Liste.";
      const btn = document.createElement("button");
      btn.className = "btn primary";
      btn.textContent = "＋ Erste Liste anlegen";
      btn.addEventListener("click", neueListeAnlegen);
      wrap.appendChild(p);
      wrap.appendChild(btn);
    }
    board.appendChild(wrap);
    return;
  }

  if (!state.categories.length) {
    const wrap = document.createElement("div");
    wrap.className = "empty leer-liste";
    const p = document.createElement("p");
    p.textContent = "Noch keine ToDos.";
    const btn = document.createElement("button");
    btn.className = "btn primary";
    btn.textContent = "＋ ToDo anlegen";
    btn.addEventListener("click", () => oeffneAnlegen());   // anlegen.js
    wrap.appendChild(p);
    wrap.appendChild(btn);
    board.appendChild(wrap);
    return;
  }

  // "Ohne Bereich" immer ganz links, egal wie die echten Bereiche sortiert sind.
  // Array.sort ist stabil, die Reihenfolge der uebrigen Bereiche bleibt also.
  const spalten = state.categories.slice()
    .sort((a, b) => (istOhneBereich(a.id) ? 0 : 1) - (istOhneBereich(b.id) ? 0 : 1));
  bereichsReihenfolge = spalten.map(cat => cat.id);
  // Erst in EINEN vorlaeufigen Streifen, nicht lose ins Board: ordneBereiche
  // misst gleich die Boardbreite, und dafuer rechnet der Browser die Seite
  // einmal komplett durch. Lose standen die Bereiche in dem Moment NEBENeinander
  // (.board ist eine Flex-Zeile), die Seite war kurz viel niedriger, und der
  // Browser kappte die Scrollposition darauf. Chrome holt sie danach zurueck,
  // Safari auf dem iPhone nicht - dort sprang jedes Neuzeichnen (Bearbeiten,
  // OK, Abhaken, Bereich antippen) nach oben. Untereinander im Streifen ist die
  // Seite mindestens so hoch wie danach, gekappt wird nichts.
  const vorlaeufig = document.createElement("div");
  vorlaeufig.className = "board-spalte";
  board.appendChild(vorlaeufig);
  spalten.forEach(cat => vorlaeufig.appendChild(renderColumn(cat)));
  erledigtBlock = erledigtGesammelt() ? baueErledigtGesammelt() : null;
  ordneBereiche();   // vor dem Fokussieren: Umhaengen kostet den Fokus

  // Eingabefeld der gerade offenen Stelle fokussieren (frei oder in einem Thema).
  if (addingCat) {
    const input = document.querySelector(".col-add.open .add-text");
    if (input) input.focus();
  }

  // Erst jetzt, mit allem im Dokument, lassen sich die Notizfelder messen.
  passeAlleNotizfelderAn();
}

/* ---------- ToDos am Handy aufgeraeumt (seit 26.12.2026) ----------
 * In "Alle ToDos" steht EIN "Erledigt (n)" fuer alles am Ende, und Bereiche
 * ohne offene ToDos ruecken darunter - nur Kopf mit ＋. Ist ein einzelner
 * Bereich gewaehlt (ansichten.js), sieht er aus wie vorher.
 */
let erledigtBlock = null;   // ordneBereiche haengt ihn nach jedem Umlegen wieder an
function erledigtGesammelt() {
  return document.documentElement.classList.contains("d-klein") && (window.dAlleBereiche?.() ?? true);
}

function baueErledigtGesammelt() {
  const done = state.todos.filter(t => t.done).sort(sortDone);
  if (!done.length) return null;
  const offen = !!doneOffen["*"];
  const section = document.createElement("div");
  section.className = "done-section erledigt-alle";
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "done-toggle" + (offen ? "" : " collapsed");
  toggle.innerHTML = `<span class="arrow">▾</span> Erledigt (${done.length})`;
  toggle.addEventListener("click", () => toggleDoneCollapse("*"));
  section.appendChild(toggle);
  if (offen) {
    const liste = document.createElement("ul");
    liste.className = "todo-list done";
    done.forEach(t => liste.appendChild(renderTodo(t)));
    section.appendChild(liste);
  }
  return section;
}

function renderColumn(cat) {
  const istOhne = istOhneBereich(cat.id);
  const inCat = state.todos.filter(t => t.categoryId === cat.id);
  const open = inCat.filter(t => !t.done);           // pro Gruppe sortiert, nicht global
  const done = inCat.filter(t => t.done).sort(sortDone);
  const themen = istOhne ? [] : themenIn(cat.id);    // "Ohne Bereich" kennt keine Themen

  const col = document.createElement("section");
  col.className = "column" + (istOhne ? " ohne-bereich" : "");
  col.dataset.cat = cat.id;
  if (!istOhne && cat.farbe) col.dataset.farbe = cat.farbe;
  const gesammelt = erledigtGesammelt();
  if (gesammelt && !open.length && kontoHatJeToDoGehabt() && editingCat !== cat.id && addingCat !== cat.id) {
    col.classList.add("leer-bereich");
  }

  // --- Kopf --- ("Ohne Bereich" bekommt keinen: kein Kasten, keine
  // Ueberschrift, die ToDos stehen frei auf dem Board. Der Drag-Hinweis
  // wandert stattdessen als Tooltip auf die Spalte selbst.)
  if (istOhne) {
    col.title = "ToDos ohne Bereich — zieh eins in einen Bereich oder ordne es beim Bearbeiten zu";
  } else {
    const head = document.createElement("div");
    head.className = "col-head";
    col.appendChild(head);

    if (editingCat === cat.id) {
      // Loeschen gibt es nur hier: wer den Bereich anfasst, hat ihn per
      // Doppelklick bewusst geoeffnet. Die Farbauswahl sitzt seit der
      // Klick-Werkzeugzeile (siehe baueAddKnopfzeile) nicht mehr hier.
      head.className = "col-head editing";
      head.innerHTML = `
        <input type="text" class="cat-edit" data-edit-cat="${cat.id}"
               value="${escapeHtml(cat.name)}" autocomplete="off">
        <div class="col-actions">
          <button type="button" class="act del" title="Bereich löschen" data-act="del">${symbolSvg("papierkorb")}</button>
        </div>`;
      const input = head.querySelector(".cat-edit");
      input.addEventListener("keydown", e => {
        if (e.key === "Enter") saveCategoryName(cat.id);
        else if (e.key === "Escape") { e.stopPropagation(); cancelRenameCategory(); }
      });
      head.querySelector('[data-act="del"]').addEventListener("click", () => deleteCategory(cat.id));
    } else {
      // Ampel am Zaehler: 0 = grau, offene ToDos = blau, etwas Dringendes = rot.
      // Zaehlt alle offenen des Bereichs, auch die in Ueber-Themen.
      const countCls = ampelKlasse(open);
      head.innerHTML = `
        <h2 class="col-title">
          <span class="name">${escapeHtml(cat.name)}</span>
          <span class="col-count ${countCls}">${open.length}</span>
        </h2>`;

      // Spalte am Titel anfassen und umsortieren; ein Klick oeffnet seit
      // 23.11.2026 das Fenster "Bereich" (Name, Farbe, Loeschen) - die
      // aufklappende Zeile mit Farbpunkt und "＋ Thema" und das Umbenennen per
      // Doppelklick sind darin aufgegangen.
      const title = head.querySelector(".col-title");
      title.draggable = true;
      title.title = "Klick: Name & Farbe · ziehen: verschieben";
      title.addEventListener("click", () => bereichFenster(cat));
      title.addEventListener("dragstart", e => {
        draggedCat = cat.id;
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", "cat:" + cat.id);
        col.classList.add("col-dragging");
      });
      title.addEventListener("dragend", () => {
        draggedCat = null;
        col.classList.remove("col-dragging");
        render();
      });

      // Rechts oben das ＋ fuer ein neues ToDo in diesem Bereich.
      if (!(addingCat === cat.id && addingThema === null)) {
        head.appendChild(baueAddKnopfzeile(cat));
      }
    }
  }

  // --- Koerper: alles unter dem Kopf ---
  // Seit 18.11.2026 (iOS-Look, Hendriks Wahl "getoente Gruppe"): der Kopf steht
  // frei ueber dem Bereich, nur der Koerper traegt den Farbton, die ToDos darin
  // sind Zeilen mit Haarlinien statt eigener Karten. Die Spalte selbst bleibt
  // Ablage und Messobjekt (ordneBereiche, verdrahteDropZone) wie bisher.
  const koerper = document.createElement("div");
  koerper.className = "col-koerper";
  col.appendChild(koerper);

  // --- Das aufgeklappte Eingabefeld fuer ein freies ToDo ---
  // "Ohne Bereich" bekommt keine eigene Werkzeugzeile - der globale "＋ ToDo"
  // im Header legt genau dort an, eine zweite waere redundant.
  if (addingCat === cat.id && addingThema === null) koerper.appendChild(baueAddWidget(cat, null));

  // --- Freie ToDos (ohne Ueber-Thema), direkt in der Spalte ---
  const frei = open.filter(t => !t.themaId).sort(sortOpen);
  const freieUl = document.createElement("ul");
  freieUl.className = "todo-list frei";
  freieUl.dataset.thema = "";
  frei.forEach(t => freieUl.appendChild(renderTodo(t)));
  koerper.appendChild(freieUl);

  // Leer-Hinweis nur, wenn im Bereich wirklich gar nichts Offenes und kein
  // Thema steht - sonst tragen die Themen die Struktur. Der grosse Knopf
  // erscheint nur vorm allerersten ToDo auf dem ganzen Konto - danach reicht
  // das kleine "＋ ToDo" oben, sonst naggt der Knopf bei jedem neuen oder
  // leergeraeumten Bereich erneut.
  if (!open.length && !themen.length) {
    if (!kontoHatJeToDoGehabt()) {
      const wrap = document.createElement("div");
      wrap.className = "empty-cta";
      const empty = document.createElement("p");
      empty.className = "empty";
      empty.textContent = "Keine offenen ToDos.";
      const btn = document.createElement("button");
      btn.className = "btn primary";
      btn.textContent = "＋ ToDo anlegen";
      btn.addEventListener("click", () => oeffneAnlegen({ bereich: cat.id }));   // anlegen.js
      wrap.appendChild(empty);
      wrap.appendChild(btn);
      koerper.appendChild(wrap);
    } else {
      const empty = document.createElement("p");
      empty.className = "empty";
      empty.textContent = "Keine offenen ToDos.";
      koerper.appendChild(empty);
    }
  }

  // --- Ueber-Themen als eigene Gruppen darunter ---
  themen.forEach(th => koerper.appendChild(renderThemaGruppe(cat, th, open)));

  // --- Erledigte ToDos (einklappbar) ---
  if (done.length && !gesammelt) {
    const section = document.createElement("div");
    section.className = "done-section";
    const collapsed = !doneOffen[cat.id];

    const dhead = document.createElement("div");
    dhead.className = "done-head";

    const toggle = document.createElement("button");
    toggle.className = "done-toggle" + (collapsed ? " collapsed" : "");
    toggle.innerHTML = `<span class="arrow">▾</span> Erledigt (${done.length})`;
    toggle.addEventListener("click", () => toggleDoneCollapse(cat.id));
    dhead.appendChild(toggle);

    section.appendChild(dhead);

    if (!collapsed) {
      const doneList = document.createElement("ul");
      doneList.className = "todo-list done";
      done.forEach(t => doneList.appendChild(renderTodo(t)));
      section.appendChild(doneList);
    }
    koerper.appendChild(section);
  }

  // --- Drag & Drop: die Spalte selbst ist die "frei"-Ablage. Ueber-Themen
  //     fangen ihre eigenen Drops mit stopPropagation ab (verdrahteDropZone),
  //     sonst wuerde ein Ablegen im Thema auch die Spalte als "frei" treffen. ---
  verdrahteDropZone(col, cat, null, freieUl);
  // Themen koennen nur in echte Bereiche gezogen werden - "Ohne Bereich"
  // kennt grundsaetzlich keine Themen (siehe Kopf dieser Funktion).
  if (!istOhne) verdrahteThemaDropZone(col, cat);

  return col;
}

// Ablagezone fuer das Verschieben eines GANZEN Themas (samt seiner ToDos) in
// einen anderen Bereich oder zum Umsortieren innerhalb des eigenen. Getrennt
// von verdrahteDropZone (die ist fuer einzelne ToDos, haengt an draggedId) -
// beide sitzen auf demselben col-Element, stoeren sich aber nicht: jede
// prueft ihre eigene Zustandsvariable und steigt sonst sofort aus, bevor sie
// das Event stoppen wuerde.
function verdrahteThemaDropZone(col, cat) {
  col.addEventListener("dragover", e => {
    if (!draggedThema) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    col.classList.add("drop-target");
  });
  col.addEventListener("dragleave", e => {
    if (!draggedThema) return;
    if (!col.contains(e.relatedTarget)) col.classList.remove("drop-target");
  });
  col.addEventListener("drop", e => {
    if (!draggedThema) return;
    e.preventDefault();
    col.classList.remove("drop-target");
    const th = state.themen.find(x => x.id === draggedThema);
    if (!th) return;
    const vorId = getThemaAfter(col, e.clientY, draggedThema);
    verschiebeThema(th, cat.id, vorId);
    render();
    save();
  });
}

// Welches Thema in der Spalte kommt (der Mausposition nach) direkt NACH der
// Ablagestelle? null = ganz ans Ende. exceptId blendet das gerade gezogene
// Thema aus (sonst stoerte seine alte Position den Vergleich beim
// Umsortieren innerhalb derselben Spalte). Gleiches Prinzip wie
// getDragAfterElement/getColumnAfter weiter oben, nur ohne deren
// Mehrzeilen-Sonderfall - Themen stehen immer einspaltig untereinander.
function getThemaAfter(col, y, exceptId) {
  const gruppen = [...col.querySelectorAll(".thema-gruppe")]
    .filter(g => g.dataset.thema !== exceptId);
  let closest = { offset: -Infinity, id: null };
  for (const g of gruppen) {
    const box = g.getBoundingClientRect();
    const offset = y - box.top - box.height / 2;
    if (offset < 0 && offset > closest.offset) closest = { offset, id: g.dataset.thema };
  }
  return closest.id;
}

// Thema in einen (moeglicherweise anderen) Bereich einsortieren, an der
// Stelle vor vorThemaId (null = ans Ende). Fuer die gespeicherte Position
// zaehlt nur die relative Reihenfolge INNERHALB derselben categoryId (siehe
// functions/api/todos.js) - dazwischenliegende Themen anderer Bereiche
// stoeren die Zaehlung nicht. Die ToDos des Themas ziehen im categoryId mit
// um, sonst erkennt der Speicherpfad sie beim naechsten Speichern als
// verwaist (categoryId passt nicht mehr zum Thema) und loest thema_id
// stillschweigend auf NULL auf - die ToDos blieben dann im ALTEN Bereich
// zurueck statt dem Thema zu folgen.
function verschiebeThema(th, zielCatId, vorThemaId) {
  const ohneIhn = state.themen.filter(x => x.id !== th.id);
  th.categoryId = zielCatId;
  let einfuegeAn = ohneIhn.length;
  if (vorThemaId) {
    const idx = ohneIhn.findIndex(x => x.id === vorThemaId);
    if (idx !== -1) einfuegeAn = idx;
  }
  ohneIhn.splice(einfuegeAn, 0, th);
  state.themen = ohneIhn;
  state.todos.forEach(t => { if (t.themaId === th.id) t.categoryId = zielCatId; });
}

// Baut eine Ueber-Thema-Gruppe: Klapp-Kopf (umbenennen/aufloesen/＋) und darunter
// die offenen ToDos des Themas. `open` sind alle offenen ToDos des Bereichs.
function renderThemaGruppe(cat, th, open) {
  const offen = open.filter(t => t.themaId === th.id).sort(sortOpen);
  // Ein leeres Thema klappt nicht: eingeklappt saehe es genauso aus wie
  // ausgeklappt, und wer einmal auf den Namen tippt, versteckt sich sonst
  // unbemerkt einen Pfeil, der nichts mehr aufmacht. Ein gemerktes "zu" aus
  // vollen Zeiten wird dabei ignoriert (nicht geloescht) - kommt ein ToDo
  // hinein, steht es wieder so da, wie man es verlassen hat.
  const leer = !offen.length;
  const collapsed = !leer && !!themaCollapsed[th.id];

  const gruppe = document.createElement("div");
  gruppe.className = "thema-gruppe";
  gruppe.dataset.thema = th.id;

  const head = document.createElement("div");
  if (editingThema === th.id) {
    // Wie beim Bereich: Aufloesen gibt es nur im Bearbeiten-Modus.
    head.className = "thema-head editing";
    head.innerHTML = `
      <input type="text" class="thema-edit" data-edit-thema-name="${th.id}"
             value="${escapeHtml(th.name)}" autocomplete="off">
      <button type="button" class="act del" title="Thema auflösen" data-act="del-thema">${symbolSvg("papierkorb")}</button>`;
    const input = head.querySelector(".thema-edit");
    input.addEventListener("keydown", e => {
      if (e.key === "Enter") saveThemaName(th.id);
      else if (e.key === "Escape") { e.stopPropagation(); cancelRenameThema(); }
    });
    head.querySelector('[data-act="del-thema"]').addEventListener("click", () => deleteThema(th.id));
  } else {
    head.className = "thema-head" + (collapsed ? " collapsed" : "");
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "thema-toggle";
    toggle.innerHTML =
      (leer ? "" : `<span class="arrow">▾</span>`) +
      `<span class="thema-name">${escapeHtml(th.name)}</span>` +
      `<span class="thema-count ${ampelKlasse(offen)}">${offen.length}</span>`;
    toggle.title = leer
      ? "Doppelklick: umbenennen · ziehen: verschieben"
      : "Klick: ein-/ausklappen · Doppelklick: umbenennen · ziehen: verschieben";
    toggle.draggable = true;
    // Timer trennt Einfach- (einklappen) von Doppelklick (umbenennen), wie am Titel.
    let klickTimer = null;
    toggle.addEventListener("click", () => {
      clearTimeout(klickTimer);
      if (leer) return;
      klickTimer = setTimeout(() => toggleThemaCollapse(th.id), 220);
    });
    const themaUmbenennen = () => {
      clearTimeout(klickTimer);
      startRenameThema(th.id);
    };
    toggle.addEventListener("dblclick", themaUmbenennen);
    doppeltippAuf(toggle, "thema:" + th.id, themaUmbenennen);
    toggle.addEventListener("dragstart", e => {
      draggedThema = th.id;
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", "thema:" + th.id);
      gruppe.classList.add("thema-dragging");
    });
    toggle.addEventListener("dragend", () => {
      draggedThema = null;
      gruppe.classList.remove("thema-dragging");
      document.querySelectorAll(".column.drop-target").forEach(c => c.classList.remove("drop-target"));
      render();
    });
    head.appendChild(toggle);

    const plus = document.createElement("button");
    plus.type = "button";
    // Seit 23.11.2026 sichtbar (vorher ausgeblendet) und wie das ＋ im
    // Bereichskopf: Neu-Fenster mit Bereich UND Thema vorgewaehlt.
    plus.className = "thema-add kopf-plus";
    plus.title = `Neues ToDo in „${th.name}“`;
    plus.setAttribute("aria-label", plus.title);
    plus.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5.5v13M5.5 12h13"/></svg>`;
    plus.addEventListener("click", () => oeffneAnlegen({ bereich: cat.id, thema: th.id }));
    // Kopier-Knopf am Thema, wenn das Thema einen eigenen Kopier-Rahmen hat
    // (Fenster Bereich > Text zum Kopieren > Je Thema). Kopiert nur die
    // offenen ToDos dieses Themas. Hat der Bereich selbst einen Rahmen, gibt es
    // nur den Knopf am Bereich (entweder - oder).
    if (!hatKopierRahmen(cat) && hatKopierRahmen(th) && !leer) {
      const kopier = baueKopierKnopf(cat, th.id);
      kopier.classList.add("thema-kopier");
      head.appendChild(kopier);
    }
    head.appendChild(plus);
  }
  gruppe.appendChild(head);

  if (!collapsed) {
    const ul = document.createElement("ul");
    ul.className = "todo-list thema-list";
    ul.dataset.thema = th.id;
    offen.forEach(t => ul.appendChild(renderTodo(t)));
    gruppe.appendChild(ul);

    if (addingCat === cat.id && addingThema === th.id) {
      gruppe.appendChild(baueAddWidget(cat, th.id));
    }
    // Kein eigener Hinweis mehr fuer ein leeres Thema - das ＋ am Thema-Namen
    // (oben im head) deckt das Anlegen bereits ab.
    verdrahteDropZone(gruppe, cat, th.id, ul);
  } else {
    // Eingeklappt trotzdem als Ablage nutzbar (ohne Live-Umsortieren).
    verdrahteDropZone(gruppe, cat, th.id, null);
  }

  return gruppe;
}

// Ampel-Klasse fuer einen Zaehler offener ToDos: grau/blau/rot.
function ampelKlasse(offene) {
  return !offene.length ? "zero" : (offene.some(t => isUrgent(t.due)) ? "urgent" : "normal");
}

function toggleThemaCollapse(themaId) {
  themaCollapsed[themaId] = !themaCollapsed[themaId];
  localStorage.setItem("themaCollapsed", JSON.stringify(themaCollapsed));
  render();
}

// Rechts oben im Bereichskopf ein rundes ＋ (seit 23.11.2026 auf allen Geraeten,
// Hendrik: "im Bereich rechts oben + und auch bei dem Thema, ist einfacher").
// Es oeffnet das Neu-Fenster mit diesem Bereich vorgewaehlt. Farbe und neue
// Themen gibt es seitdem im Fenster "Bereich" bzw. am ＋ der Thema-Zeile im
// Neu-/Bearbeiten-Fenster - die aufklappende Werkzeugzeile ist entfallen.
// Kopier-Knopf (seit 01.12.2026): nur an Bereichen mit Kopier-Rahmen
// (Fenster "Bereich" > "Text zum Kopieren"). Kopiert die offenen ToDos samt
// Rahmen, siehe kopiereBereich. themaId: nur dieses Ueber-Thema.
function baueKopierKnopf(cat, themaId = null) {
  const knopf = document.createElement("button");
  knopf.type = "button";
  knopf.className = "kopier-knopf";
  const th = themaId ? state.themen.find(x => x.id === themaId) : null;
  knopf.title = th ? `Offene ToDos aus „${th.name}“ kopieren` : `Offene ToDos aus „${cat.name}“ kopieren`;
  knopf.setAttribute("aria-label", knopf.title);
  knopf.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8.5" y="8.5" width="11" height="12" rx="2.2"/><path d="M15.5 8.5V6a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h2"/></svg>`;
  knopf.addEventListener("click", e => { e.stopPropagation(); kopiereBereich(cat, themaId); });
  return knopf;
}

// Fuer Bereiche und (seit 01.12.2026 abends) Themen - beide tragen promptVor/promptNach.
function hatKopierRahmen(x) { return !!(x && (x.promptVor || x.promptNach)); }

// Text fuer die Zwischenablage: Rahmen davor, die offenen ToDos nummeriert
// (in Board-Reihenfolge, Themen als Zwischenzeile), je mit Notiz und offenen
// Unterpunkten eingerueckt, Rahmen danach. Hendrik kopiert das als Auftrag in
// Claude - deshalb schlichter Text, keine Zeichen, die erst stoeren.
function bereichAlsText(cat, themaId = null) {
  const offen = state.todos.filter(t => t.categoryId === cat.id && !t.done);
  const gruppen = [];
  const frei = offen.filter(t => !t.themaId).sort(sortOpen);
  if (!themaId && frei.length) gruppen.push({ name: "", todos: frei });
  for (const th of themenIn(cat.id)) {
    if (themaId && th.id !== themaId) continue;
    const drin = offen.filter(t => t.themaId === th.id).sort(sortOpen);
    if (drin.length) gruppen.push({ name: th.name, todos: drin });
  }
  const zeilen = [];
  let nr = 0;
  const mitTitel = !themaId && gruppen.some(g => g.name);
  for (const g of gruppen) {
    if (mitTitel && g.name) { if (zeilen.length) zeilen.push(""); zeilen.push(g.name + ":"); }
    for (const t of g.todos) {
      nr++;
      zeilen.push(...todoKopierZeilen(t, nr));
    }
  }
  // Der Rahmen kommt vom Thema, wenn nur ein Thema kopiert wird.
  const rahmen = (themaId && state.themen.find(x => x.id === themaId)) || cat;
  return { text: mitKopierRahmen(rahmen, zeilen), anzahl: nr };
}

// Die Zeilen EINES ToDos im Kopiertext: Nummer und Text, darunter eingerueckt
// die Notiz und die offenen Unterpunkte. Eine Stelle fuer Bereich, Thema und
// einzelnes ToDo, damit alle drei denselben Aufbau liefern.
function todoKopierZeilen(t, nr) {
  const zeilen = [`${nr}. ${t.text}`];
  if (t.note) for (const z of t.note.split(/\r?\n/)) if (z.trim()) zeilen.push("   " + z.trimEnd());
  // Mehrzeilige Unterpunkte (seit Runde 5): Folgezeilen unter den Text
  // eingerueckt, nicht unter den Strich.
  for (const u of unterpunkteVon(t.id)) if (!u.done) zeilen.push(`   - ${u.text.split(/\r?\n/).map(z => z.trimEnd()).join("\n     ")}`);
  return zeilen;
}

// Rahmen davor, die Zeilen, Rahmen danach - leere Rahmen entfallen.
function mitKopierRahmen(rahmen, zeilen) {
  const teile = [];
  if (rahmen?.promptVor) teile.push(rahmen.promptVor);
  teile.push(zeilen.join("\n"));
  if (rahmen?.promptNach) teile.push(rahmen.promptNach);
  return teile.join("\n\n");
}

// Kopiertext fuer ein einzelnes ToDo (seit 07.12.2026, Hendrik: "auch einzelne
// ToDos kopieren, mit dem Text"). Rahmen wie beim Bereich: vom Thema, wenn das
// Thema einen eigenen hat, sonst vom Bereich - Bereich und Thema tragen nie
// beide einen (siehe Umschalter im Fenster Bereich). Ohne Rahmen: nur das ToDo.
function todoAlsText(t) {
  const th = t.themaId ? state.themen.find(x => x.id === t.themaId) : null;
  const cat = state.categories.find(c => c.id === t.categoryId);
  const rahmen = hatKopierRahmen(th) ? th : cat;
  return mitKopierRahmen(rahmen, todoKopierZeilen(t, 1));
}

async function kopiereTodo(t) {
  const text = todoAlsText(t);
  if (await kopiere(text)) {
    snackInfo("ToDo kopiert.");
  } else {
    // Ohne Zwischenablage-Freigabe: Text zum Selbst-Kopieren zeigen.
    textEingabe({ titel: "Zum Kopieren", wert: text, readonly: true, icon: "📋" });
  }
}

async function kopiereBereich(cat, themaId = null) {
  const { text, anzahl } = bereichAlsText(cat, themaId);
  if (!anzahl) { snackInfo("Keine offenen ToDos zum Kopieren."); return; }
  if (await kopiere(text)) {
    snackInfo(anzahl === 1 ? "1 ToDo kopiert." : `${anzahl} ToDos kopiert.`);
  } else {
    // Ohne Zwischenablage-Freigabe: Text zum Selbst-Kopieren zeigen.
    textEingabe({ titel: "Zum Kopieren", wert: text, readonly: true, icon: "📋" });
  }
}

function baueAddKnopfzeile(cat) {
  const zeile = document.createElement("div");
  zeile.className = "col-tools";
  if (hatKopierRahmen(cat)) zeile.appendChild(baueKopierKnopf(cat));
  const todoBtn = document.createElement("button");
  todoBtn.type = "button";
  todoBtn.className = "col-add-btn kopf-plus";
  todoBtn.title = `Neues ToDo in „${cat.name}“`;
  todoBtn.setAttribute("aria-label", todoBtn.title);
  todoBtn.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5.5v13M5.5 12h13"/></svg>`;
  todoBtn.addEventListener("click", () => oeffneAnlegen({ bereich: cat.id }));   // anlegen.js
  zeile.appendChild(todoBtn);
  return zeile;
}

// Das aufgeklappte Eingabefeld. Ziel ist Bereich + Ueber-Thema (themaId null =
// frei). Gleiches Feld fuer beide Faelle - nur das Ziel unterscheidet sich.
function baueAddWidget(cat, themaId) {
  // Beim allerersten ToDo auf dem ganzen Konto kurz erklaeren, wofuer das
  // Kalender-Icon da ist - danach kennt man's, auch in einem neuen Bereich.
  const istErstesTodo = !kontoHatJeToDoGehabt();
  const add = document.createElement("div");
  add.className = "col-add open";
  add.innerHTML = `
    <div class="add-line">
      <input type="text" class="add-text" placeholder="z. B. Wäsche waschen" autocomplete="off">
      <span class="date-field">
        <button type="button" class="add-icon add-cal">${symbolSvg("kalender")}</button>
        <input type="date" class="add-date" tabindex="-1" aria-label="Termin">
      </span>
      <button type="button" class="add-icon date-clear" title="Termin entfernen" hidden>✕</button>
    </div>
    ${istErstesTodo ? `<p class="add-hint">Kalender antippen, um ein Datum zu setzen — optional.</p>` : ""}
    <textarea class="add-note" placeholder="Notiz (optional) …" rows="2"></textarea>
    <div class="add-knoepfe">
      <button type="button" class="btn klein primary add-ok">Anlegen</button>
    </div>`;

  const textInput = add.querySelector(".add-text");
  const dateInput = add.querySelector(".add-date");
  const noteInput = add.querySelector(".add-note");
  const calBtn    = add.querySelector(".add-cal");
  const clearBtn  = add.querySelector(".date-clear");
  const okBtn     = add.querySelector(".add-ok");
  verdrahteNotizHoehe(noteInput);

  const syncDateUi = () => updateDateButton(calBtn, clearBtn, dateInput.value);
  syncDateUi();

  textInput.addEventListener("keydown", e => {
    if (e.key === "Enter") addTodoTo(cat.id, themaId, textInput.value, dateInput.value, noteInput.value);
    else if (e.key === "Escape") { e.stopPropagation(); closeAdd(); }
  });

  // Notizfeld: Strg/Cmd+Enter uebernimmt, Escape bricht ab (Enter = Zeilenumbruch).
  noteInput.addEventListener("keydown", e => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) addTodoTo(cat.id, themaId, textInput.value, dateInput.value, noteInput.value);
    else if (e.key === "Escape") { e.stopPropagation(); closeAdd(); }
  });

  calBtn.addEventListener("click", () => openDatePicker(dateInput));
  clearBtn.addEventListener("click", () => { dateInput.value = ""; syncDateUi(); textInput.focus(); });
  dateInput.addEventListener("change", syncDateUi);
  // Enter tut dasselbe und bleibt der schnellere Weg. Der Knopf ist fuer alle
  // da, die nicht raten sollen, wie man die Eingabe abschliesst - besonders am
  // Handy, wo die Tastatur die Zeile ohnehin verdeckt.
  okBtn.addEventListener("click", () =>
    addTodoTo(cat.id, themaId, textInput.value, dateInput.value, noteInput.value));

  return add;
}

// Eine Drop-/Sortierzone verdrahten. Ziehen hierher setzt Bereich + Ueber-Thema
// (themaId null = frei in der Spalte); termin-lose ToDos der GLEICHEN Gruppe
// lassen sich innerhalb live umsortieren. Fuer Themen-Gruppen wird das Event
// gestoppt, damit es nicht zusaetzlich die Spalte (frei) trifft.
/**
 * Ein ToDo in einen Bereich (und optional ein Ueber-Thema) verschieben.
 *
 * Gemeinsamer Kern fuer Maus-Drop UND Finger-Drop - vorher steckte er nur im
 * dragover/drop-Paar und war fuer Touch nicht erreichbar.
 * `ul` ist die Liste, in der sortiert wird; ohne sie (oder bei einem Wechsel
 * der Gruppe) reiht sich das ToDo hinten ein.
 */
function verschiebeToDo(id, catId, themaId, ul) {
  const t = findTodo(id);
  if (!t) return;
  const tid = themaId || null;
  const wechsel = t.categoryId !== catId || (t.themaId || null) !== tid;
  if (wechsel) {
    t.categoryId = catId;
    t.themaId = tid;
    if (!t.due && !t.done) t.order = nextOrder(catId, tid);
    render(); save();
  } else if (!t.due && !t.done && ul) {
    persistOrderFromDOM(ul);
    render(); save();
  }
}

/**
 * Ein ToDo aus seinem Bereich loesen - es landet in "Ohne Bereich" der
 * aktiven Liste.
 *
 * Ausgeloest durch Ablegen NEBEN den Spalten oder auf der Ablage ganz oben.
 * Vorher gab es den Weg zurueck nur ueber das Dropdown im Bearbeiten-Dialog:
 * hinein per Drag, heraus nur ueber ein Menue.
 */
function loeseAusBereich(id) {
  const t = findTodo(id);
  if (!t || !aktiveListe) return;
  const ohne = ohneBereichId(aktiveListe);
  if (t.categoryId === ohne) return;
  if (!state.categories.some(c => c.id === ohne)) {
    state.categories.unshift({ id: ohne, name: OHNE_NAME });
  }
  verschiebeToDo(id, ohne, null, null);
}

function verdrahteDropZone(zone, cat, themaId, ul) {
  const tid = themaId || null;

  zone.addEventListener("dragover", e => {
    if (!draggedId) return;
    const dragged = findTodo(draggedId);
    if (!dragged) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (tid !== null) e.stopPropagation();

    const gleicheGruppe = dragged.categoryId === cat.id
      && (dragged.themaId || null) === tid && !dragged.due && !dragged.done;
    if (gleicheGruppe && ul) {
      const draggingEl = ul.querySelector(".todo.dragging");
      if (draggingEl) {
        const after = getDragAfterElement(ul, e.clientY);
        if (after == null) ul.appendChild(draggingEl);
        else ul.insertBefore(draggingEl, after);
      }
      zone.classList.remove("drop-target");
    } else {
      zone.classList.add("drop-target");
    }
  });

  zone.addEventListener("dragleave", e => {
    if (!zone.contains(e.relatedTarget)) zone.classList.remove("drop-target");
  });

  zone.addEventListener("drop", e => {
    if (!draggedId) return;
    e.preventDefault();
    if (tid !== null) e.stopPropagation();
    zone.classList.remove("drop-target");
    const id = draggedId || e.dataTransfer.getData("text/plain");
    if (id) verschiebeToDo(id, cat.id, tid, ul);
  });
}

// Kalender-Icon zeigt den gewaehlten Termin an; das ✕ raeumt ihn wieder weg.
function updateDateButton(calBtn, clearBtn, value) {
  const has = !!value;
  calBtn.classList.toggle("active", has);
  calBtn.innerHTML = symbolMitText("kalender", has ? formatDateShort(value) : "Datum");
  calBtn.title = has ? `Termin ${formatDate(value)} – zum Ändern klicken` : "Termin wählen";
  clearBtn.hidden = !has;
}

// Checkliste auf der Karte selbst - direkt abhakbar, nicht nur im
// Bearbeiten-Dialog (sonst waere Abhaken einzelner Punkte im Alltag
// umstaendlich, z. B. beim Einkaufen). Blendet sich aus, sobald das ToDo
// selbst erledigt ist, wie die Notiz auch. null, wenn keine Punkte da sind -
// dann haengt renderTodo nichts an.
// Seit 01.12.2026 abends zugeklappt (Hendriks Wahl U1): auf der Karte steht nur
// "1 von 4 ›", ein Tipp klappt die Liste auf - gemerkt pro ToDo und Geraet.
const UP_OFFEN_KEY = "unterpunkteOffen";
let upOffen = new Set();
try { upOffen = new Set(JSON.parse(localStorage.getItem(UP_OFFEN_KEY) || "[]")); }
catch (e) { /* kein Speicher - dann alle zu */ }
function merkeUpOffen() {
  // Nur ToDos, die es noch gibt (sonst waechst die Liste ewig).
  const ids = new Set(Object.values(daten).flatMap(d => (d.todos || []).map(t => t.id)));
  try { localStorage.setItem(UP_OFFEN_KEY, JSON.stringify([...upOffen].filter(id => ids.has(id)))); }
  catch (e) { /* gilt dann nur bis zum Neuladen */ }
}

function baueUnterpunkteAnzeige(t) {
  const liste = unterpunkteVon(t.id);
  if (!liste.length) return null;
  const offen = upOffen.has(t.id);
  const huelle = document.createElement("div");
  huelle.className = "unterpunkte-huelle";
  const schalter = document.createElement("button");
  schalter.type = "button";
  schalter.className = "unterpunkte-schalter";
  schalter.setAttribute("aria-expanded", String(offen));
  const fertig = liste.filter(u => u.done).length;
  schalter.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.5 12.2l2.4 2.4 4.6-5"/></svg><span>${fertig} von ${liste.length}</span><span class="unterpunkte-pfeil" aria-hidden="true">›</span>`;
  schalter.title = offen ? "Unterpunkte zuklappen" : "Unterpunkte aufklappen";
  schalter.addEventListener("click", e => {
    e.stopPropagation();
    if (upOffen.has(t.id)) upOffen.delete(t.id); else upOffen.add(t.id);
    merkeUpOffen();
    render();
  });
  // Kein Doppelklick-Bearbeiten, wenn man zweimal schnell auf- und zuklappt.
  schalter.addEventListener("dblclick", e => e.stopPropagation());
  huelle.appendChild(schalter);
  if (!offen) return huelle;
  const box = document.createElement("ul");
  box.className = "unterpunkte";
  huelle.appendChild(box);
  liste.forEach(u => {
    const zeile = document.createElement("li");
    zeile.className = "unterpunkt" + (u.done ? " is-done" : "");

    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.className = "check";
    cb.checked = u.done;
    cb.addEventListener("change", () => toggleUnterpunkt(u.id));
    const cbTap = document.createElement("label");
    cbTap.className = "check-tap";
    cbTap.appendChild(cb);
    zeile.appendChild(cbTap);

    const text = document.createElement("span");
    text.textContent = u.text;
    zeile.appendChild(text);

    box.appendChild(zeile);
  });
  return huelle;
}

function renderTodo(t) {
  const li = document.createElement("li");
  // Streifen-Ampel: blau ohne Termin, gelb mit Termin, rot wenn dringend.
  const stripe = t.done ? "" : (isUrgent(t.due) ? " urgent" : (t.due ? " dated" : ""));
  li.className = "todo" + (t.done ? " is-done" : stripe);
  li.dataset.id = t.id;

  // Die Bearbeiten-Zeile in der Karte gibt es seit 19.11.2026 nicht mehr -
  // bearbeitet wird im Fenster (bearbeiten.js).

  if (!t.done && !t.due) li.classList.add("undated");
  // Am Finger haengen die Werkzeuge an dieser Klasse statt an :hover - beim
  // Neubau muss sie deshalb mitkommen, sonst waeren sie nach jedem Sync weg
  // (siehe "Werkzeuge am Finger" weiter unten).
  if (werkzeugeFuer === t.id) li.classList.add("werkzeuge-offen");

  // --- Drag & Drop: ToDo ist ziehbar ---
  li.draggable = true;
  li.addEventListener("dragstart", e => {
    draggedId = t.id;
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", t.id);
    li.classList.add("dragging");
    zeigeOhneZone(t.id);
  });
  li.addEventListener("dragend", () => {
    draggedId = null;
    li.classList.remove("dragging");
    document.querySelectorAll(".column.drop-target").forEach(c => c.classList.remove("drop-target"));
    versteckeOhneZone();
    render();  // Live-Vorschau wieder mit den Daten abgleichen
  });

  // --- Checkbox ---
  // Eigenes <label> vergroessert die Tippflaeche unsichtbar (.check-tap in
  // style.css) - bei einer echten Checkbox der einzige Weg dafuer ganz ohne
  // eigene Klick-Weiterleitung per JS.
  const cb = document.createElement("input");
  cb.type = "checkbox";
  cb.className = "check";
  cb.checked = t.done;
  cb.title = t.done ? "Wieder als offen markieren" : "Als erledigt abhaken";
  cb.addEventListener("change", () => hakeAbMitAnimation(li, t.id));
  const cbTap = document.createElement("label");
  cbTap.className = "check-tap";
  cbTap.appendChild(cb);
  li.appendChild(cbTap);

  // --- Text + Termin (Doppelklick = bearbeiten) ---
  // Der Doppeltipp am Handy haengt nicht hier, sondern zentral am Board
  // (siehe "Doppeltipp" weiter unten): dblclick feuert dort nicht.
  const main = document.createElement("div");
  main.className = "todo-main";
  main.title = "Doppelklick zum Bearbeiten";
  main.addEventListener("dblclick", () => startEdit(t.id));
  // Am PC/iPad (Entwurf D, Etappe 3) oeffnet schon EIN Klick das
  // Detailfenster rechts (bearbeiten.js). Am Finger kommt der Tipp ueber
  // touchend am Board, hier also nur die Maus.
  main.addEventListener("click", e => {
    if (!document.documentElement.classList.contains("d-gross")) return;
    if (e.target.closest("input, textarea, button, label, select, a")) return;
    // Wer Text markiert hat, wollte markieren, nicht oeffnen.
    const auswahl = window.getSelection && String(window.getSelection());
    if (auswahl) return;
    startEdit(t.id);
  });

  const txt = document.createElement("div");
  txt.className = "todo-text";
  txt.textContent = t.text;
  main.appendChild(txt);

  if (t.due) {
    const info = dueInfo(t.due);
    const due = document.createElement("span");
    due.className = "due" + (!t.done && info && info.cls ? " " + info.cls : "");
    // Seit 18.11.2026 ohne 📅 davor (iOS-Look: keine Emoji) - die Farbe und der
    // Streifen an der Zeile sagen schon, dass es ein Datum ist.
    due.textContent = terminText(t.due, t.done);
    due.title = DATUM_LANG.format(isoAlsDate(t.due));
    main.appendChild(due);
  }

  if (t.note && !t.done) {
    const note = document.createElement("div");
    note.className = "todo-note";
    note.textContent = notizKompakt(t.note);
    main.appendChild(note);
  }
  if (!t.done) {
    const liste = baueUnterpunkteAnzeige(t);
    if (liste) main.appendChild(liste);
  }
  li.appendChild(main);

  // --- Aktionen ---
  // Erledigte oeffnet man wieder, indem man den Haken rausnimmt.
  const actions = document.createElement("div");
  actions.className = "actions";

  // Bearbeiten als eigener Knopf, obwohl Doppelklick und Doppeltipp auf die
  // Zeile es auch koennen: der Knopf sagt, DASS es geht - eine Geste, die man
  // nicht kennt, findet man nicht.
  // Die Uhr (seit 19.11.2026, Hendrik: "die Zeiterfassung soll einfacher
  // gehen ... am ToDo eine Uhr?"): startet die Zeit auf genau diesem ToDo, der
  // Fokus-Bildschirm geht auf. Nur mit eingeschalteter Zeiterfassung (Schalter
  // "Anzeige" im Reiter Timer) und nur an offenen ToDos. Laeuft die Uhr schon
  // darauf, ist sie blau und holt den Fokus-Bildschirm zurueck.
  // Kopieren (seit 07.12.2026): nur an offenen ToDos, ganz links - die
  // harmloseste Aktion zuerst, der Papierkorb bleibt am weitesten aussen.
  // Text: kopiereTodo (Rahmen vom Thema oder Bereich, wie beim Bereichs-Knopf).
  if (!t.done) {
    const kopieren = document.createElement("button");
    kopieren.className = "act kopieren";
    kopieren.title = "ToDo kopieren";
    kopieren.innerHTML = symbolSvg("kopieren");
    kopieren.setAttribute("aria-label", "ToDo kopieren");
    kopieren.addEventListener("click", e => { e.stopPropagation(); kopiereTodo(t); });
    actions.appendChild(kopieren);
  }
  if (!t.done && window.zeitErlaubt?.()) {
    const uhr = document.createElement("button");
    const laeuft = !!window.zeitLaeuftAuf?.(t.id);
    uhr.className = "act uhr" + (laeuft ? " laeuft" : "");
    uhr.title = laeuft ? "Uhr läuft – Fokus zeigen" : "Zeit starten";
    uhr.innerHTML = symbolSvg("uhr");
    uhr.setAttribute("aria-label", uhr.title);
    uhr.addEventListener("click", e => { e.stopPropagation(); window.zeitStarteAuf?.(t.id); });
    actions.appendChild(uhr);
  }

  const edit = document.createElement("button");
  edit.className = "act edit";
  edit.title = "Bearbeiten";
  edit.innerHTML = symbolSvg("stift");
  edit.setAttribute("aria-label", "Bearbeiten");
  edit.addEventListener("click", () => startEdit(t.id));
  actions.appendChild(edit);

  const del = document.createElement("button");
  del.className = "act del";
  del.title = "Endgültig löschen";
  del.innerHTML = symbolSvg("papierkorb");
  del.setAttribute("aria-label", "Endgültig löschen");
  del.addEventListener("click", () => deleteTodo(t.id));
  actions.appendChild(del);

  li.appendChild(actions);
  // Wie viele Knoepfe beim Wischen am Finger herauskommen (style.css, Breite
  // der Wisch-Knoepfe mal Anzahl).
  li.style.setProperty("--aktionen", actions.children.length);
  return li;
}

// ---------- Ereignisse ----------
themeSwitch.addEventListener("change", () => {
  const next = themeSwitch.checked ? "dark" : "light";
  localStorage.setItem("theme", next);
  applyTheme(next);
});

zeigeStreifenSchalter();
streifenGewohnheitenSwitch.addEventListener("change",
  () => schalteStreifen("gewohnheiten", streifenGewohnheitenSwitch.checked));
streifenTimerSwitch.addEventListener("change",
  () => schalteStreifen("timer", streifenTimerSwitch.checked));

// Der ehemalige Abmelden-Knopf oeffnet jetzt die Einstellungen. Beide
// Zahnraeder (Kopfzeile und Kalender) tun dasselbe.
for (const b of einKnoepfe) b.addEventListener("click", oeffneEinstellungen);
document.getElementById("neueListe").addEventListener("click", neueListeAnlegen);

document.getElementById("kontoAbmelden")
  .addEventListener("click", () => zeigeEinAnsicht("abmelden"));
document.getElementById("kontoAbmeldenJa").addEventListener("click", logout);
document.getElementById("kontoWechseln").addEventListener("click", () => {
  einstellungenPopup.hidden = true;
  login({ wechseln: true });
});
document.getElementById("kontoAbmeldenZurueck")
  .addEventListener("click", () => zeigeEinAnsicht("haupt"));

// ---------- Konto bearbeiten: Name und Farbe (seit 20.12.2026 abends) ----------
// Hendrik: in den Einstellungen sollen unter "Konto" nur die Knoepfe stehen; "Bearbeiten" oeffnet ein
// Fenster, in dem man Name und Farbe aendert - die Farbe wie im Fenster Bereich (Zeile "Farbe ● Orange ›",
// die Auswahl als kleines Popup darunter). Aufbau und Schliessen wie bereichFenster: Abbrechen, ✕, Escape
// und ein Klick daneben verwerfen, Fertig/Speichern/Enter im Namen speichern. Gespeichert wird nur, was
// sich geaendert hat: eine nie gewaehlte Farbe bleibt "automatisch" (NULL), auch wenn man nur den Namen
// aendert. Der Server (PATCH /api/auth/account) bereinigt und kuerzt den Namen; was er zurueckgibt, gilt.
function kontoBearbeitenFenster() {
  const startFarbe = avatarFarbNummer(eigeneNutzerId, eigeneFarbe);
  let farbe = startFarbe;
  const overlay = document.createElement("div");
  overlay.className = "admin-popup eingabe-popup bereich-fenster konto-fenster";
  const box = document.createElement("div");
  box.className = "admin-popup-box";
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-label", "Konto bearbeiten");
  box.innerHTML = `
    <h2 class="bereich-titel-alt">Konto bearbeiten</h2>
    <div class="konto-fenster-vorschau"><span class="konto-avatar konto-avatar-gross" aria-hidden="true"></span></div>
    <div class="bereich-kopf">
      <input type="text" class="eingabe-feld" maxlength="80" autocomplete="name" enterkeyhint="done"
             aria-label="Dein Name" placeholder="Dein Name">
      <button type="button" class="bereich-farbe-zeile" aria-haspopup="true" aria-expanded="false">
        <span>Farbe</span>
        <span class="bereich-farbe-wert"><span class="bereich-farbe-punkt"></span><span class="bereich-farbe-name"></span><span class="bereich-farbe-pfeil" aria-hidden="true">›</span></span>
      </button>
      <div class="bereich-farben" role="radiogroup" aria-label="Farbe" hidden>
        ${AVATAR_FARBEN.map((f, n) => `<button type="button" class="farbe-swatch" data-farbe="${n}" role="radio" title="${f.name}" aria-label="${f.name}" style="background:${f.wert}"></button>`).join("")}
      </div>
    </div>
    <div class="knopfreihe">
      <button type="button" class="btn bereich-ab">Abbrechen</button>
      <button type="button" class="btn primary bereich-ok">Fertig</button>
    </div>`;
  overlay.appendChild(box);
  // Kopf wie bei den anderen Fenstern: am PC/iPad ✕ links, Titel, blaue Kapsel; am Handy blendet
  // design-d.css ihn aus (Titel oben, Abbrechen | Fertig unten).
  box.prepend(blattKopf({
    titel: "Konto bearbeiten",
    zu: () => schliess(),
    ok: () => nimm(),
    okText: "Fertig",
    pille: { text: "Speichern", aktion: () => nimm() },
  }).kopf);

  const feld = box.querySelector(".eingabe-feld");
  feld.value = eigenerName;
  const vorschau = box.querySelector(".konto-avatar");
  const farbZeile = box.querySelector(".bereich-farbe-zeile");
  const farbPopup = box.querySelector(".bereich-farben");
  const farbPopupZu = () => {
    if (farbPopup.hidden) return false;
    farbPopup.hidden = true;
    farbZeile.setAttribute("aria-expanded", "false");
    return true;
  };
  const zeige = () => {
    vorschau.textContent = avatarInitialen(feld.value.trim() || eigenerName, eigeneEmail);
    vorschau.style.background = AVATAR_FARBEN[farbe].wert;
    for (const s of farbPopup.querySelectorAll("[data-farbe]")) {
      const an = Number(s.dataset.farbe) === farbe;
      s.classList.toggle("aktiv", an);
      s.setAttribute("aria-checked", String(an));
    }
    box.querySelector(".bereich-farbe-punkt").style.background = AVATAR_FARBEN[farbe].wert;
    box.querySelector(".bereich-farbe-name").textContent = AVATAR_FARBEN[farbe].name;
  };
  zeige();
  feld.addEventListener("input", zeige);
  farbZeile.addEventListener("click", () => {
    if (farbPopupZu()) return;
    farbPopup.hidden = false;
    farbZeile.setAttribute("aria-expanded", "true");
    (farbPopup.querySelector(".aktiv") || farbPopup.querySelector("[data-farbe]")).focus();
  });
  farbPopup.addEventListener("click", e => {
    const s = e.target.closest("[data-farbe]");
    if (!s) return;
    farbe = Number(s.dataset.farbe);
    zeige();
    farbPopupZu();
    farbZeile.focus();
  });
  box.addEventListener("click", e => {
    if (!farbPopup.contains(e.target) && !farbZeile.contains(e.target)) farbPopupZu();
  });

  let fertig = false;
  let laeuft = false;
  let draussenAb = () => {};
  const schliess = () => {
    if (fertig) return;
    fertig = true;
    draussenAb();
    document.removeEventListener("keydown", aufTaste, true);
    if (overlay.contains(document.activeElement)) document.activeElement.blur();
    overlay.remove();
  };
  const nimm = async () => {
    if (laeuft) return;
    const name = feld.value.replace(/\s+/g, " ").trim();
    if (!name) { feld.focus(); return; }
    const aenderung = {};
    if (name !== eigenerName) aenderung.name = name;
    if (farbe !== startFarbe) aenderung.farbe = farbe;
    if (!Object.keys(aenderung).length) { schliess(); return; }
    laeuft = true;
    try {
      const res = await fetch("/api/auth/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(aenderung),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        snackInfo(d.error || "Das ließ sich nicht speichern.");
        laeuft = false;
        return;
      }
      if ("name" in aenderung) eigenerName = d.name || name;
      if ("farbe" in aenderung) eigeneFarbe = farbe;
      zeichneKontoKopf();
      setzeSeitentitel();
      speichereCacheLokal();
      snackInfo("Gespeichert.");
      schliess();
    } catch (e) {
      snackInfo("Server nicht erreichbar.");
      laeuft = false;
    }
  };
  const aufTaste = e => {
    if (e.key === "Escape") {
      e.preventDefault(); e.stopPropagation();
      // Erst das Farb-Popup, dann das Fenster.
      if (farbPopupZu()) farbZeile.focus(); else schliess();
    } else if (e.key === "Enter" && e.target === feld) {
      e.preventDefault(); e.stopPropagation(); nimm();
    }
  };
  document.addEventListener("keydown", aufTaste, true);
  box.querySelector(".bereich-ok").addEventListener("click", nimm);
  box.querySelector(".bereich-ab").addEventListener("click", schliess);
  overlay.addEventListener("click", e => { if (e.target === overlay) schliess(); });

  document.body.appendChild(overlay);
  draussenAb = klickDraussenSchliesst(overlay, schliess);
  // Beim Namen nicht gleich die Tastatur aufklappen: oft will man nur die Farbe aendern.
}
document.getElementById("kontoBearbeiten").addEventListener("click", kontoBearbeitenFenster);

document.getElementById("datenLoeschenStart").addEventListener("click", () => {
  const feld = document.getElementById("datenLoeschenEmail");
  feld.value = "";
  document.getElementById("datenMsg").textContent = "";
  document.getElementById("datenLoeschenJa").disabled = false;
  zeigeEinAnsicht("datenLoeschen");
  feld.focus();
});
document.getElementById("datenLoeschenJa").addEventListener("click", datenLoeschen);
document.getElementById("datenLoeschenZurueck")
  .addEventListener("click", () => zeigeEinAnsicht("haupt"));
document.getElementById("datenLoeschenEmail").addEventListener("keydown", e => {
  if (e.key === "Enter") { e.preventDefault(); datenLoeschen(); }
});

document.getElementById("kontoLoeschenStart").addEventListener("click", () => {
  const feld = document.getElementById("kontoLoeschenEmail");
  feld.value = "";
  document.getElementById("kontoMsg").textContent = "";
  zeigeEinAnsicht("loeschen");
  feld.focus();
});
document.getElementById("kontoLoeschenJa").addEventListener("click", kontoLoeschen);
document.getElementById("kontoLoeschenZurueck")
  .addEventListener("click", () => zeigeEinAnsicht("haupt"));
document.getElementById("kontoLoeschenEmail").addEventListener("keydown", e => {
  if (e.key === "Enter") { e.preventDefault(); kontoLoeschen(); }
});

document.getElementById("mitgliederZurueck").addEventListener("click", () => zeigeEinAnsicht("haupt"));
document.getElementById("alleEntfernen").addEventListener("click", alleEntfernen);
document.getElementById("linkLoeschen").addEventListener("click", linkLoeschen);

document.getElementById("einstellungenZu")
  .addEventListener("click", () => { einstellungenPopup.hidden = true; });
einstellungenPopup.addEventListener("click", e => {
  if (e.target === einstellungenPopup) einstellungenPopup.hidden = true;
});

// Hat Escape hier etwas geschlossen, ist der Tastendruck verbraucht: kalender.js
// haengt am selben Knoten (und kommt danach), es klappte sonst im selben Druck noch
// den Kalender zu. Dasselbe gilt fuer die Eingabefelder oben und unten: ihr Escape
// stoppt die Weitergabe, sonst wuerde "Feld abbrechen" auch den Kalender schliessen.
document.addEventListener("keydown", e => {
  if (e.key !== "Escape") return;
  // Ein offenes ···-Menue in den Listen-Einstellungen geht zuerst zu, das Fenster bleibt.
  if (schliesseListenMenue()) { e.stopImmediatePropagation(); return; }
  let verbraucht = false;
  if (!einstellungenPopup.hidden) { einstellungenPopup.hidden = true; verbraucht = true; }
  if (farbePickerFuer) { farbePickerFuer = null; render(); verbraucht = true; }
  if (themaWerkzeugeFuer) { themaWerkzeugeFuer = null; farbePickerFuer = null; render(); verbraucht = true; }
  if (verbraucht) e.stopImmediatePropagation();
});

// Spalten umsortieren: Board ist die Ablagezone fuer Bereichs-Drags.
board.addEventListener("dragover", e => {
  if (!draggedCat) return;
  e.preventDefault();
  e.dataTransfer.dropEffect = "move";
  const vor = einfuegeStelle(e.clientX, e.clientY);
  if (vor === undefined) return;
  const rest = bereichsReihenfolge.filter(id => id !== draggedCat);
  const i = vor === null ? rest.length : rest.indexOf(vor);
  if (i < 0) return;
  rest.splice(i, 0, draggedCat);
  // "Ohne Bereich" bleibt vorne (stabiler Sort), auch waehrend des Ziehens.
  rest.sort((a, b) => (istOhneBereich(a) ? 0 : 1) - (istOhneBereich(b) ? 0 : 1));
  if (rest.every((id, k) => id === bereichsReihenfolge[k])) return;   // nichts neu
  bereichsReihenfolge = rest;
  ordneBereiche();
});
board.addEventListener("drop", e => {
  if (!draggedCat) return;
  e.preventDefault();
  persistColumnOrder();
  render();
  save();
});

// Klick ausserhalb des offenen Eingabe-/Bearbeiten-Felds = Aenderung uebernehmen.
document.addEventListener("mousedown", e => {
  if (addingCat) {
    const widget = document.querySelector(".col-add.open");
    if (widget && !widget.contains(e.target)) { commitAddFromDOM(); return; }
  }
  if (editingCat) {
    // Auf den ganzen Kopf pruefen, nicht nur auf das Eingabefeld: sonst wuerde
    // ein Klick auf den Loeschen-Knopf erst neu rendern und ginge dabei verloren.
    const head = document.querySelector(".col-head.editing");
    if (head && !head.contains(e.target)) saveCategoryName(editingCat);
  }
  if (editingThema) {
    // Wie beim Bereich: ganzen Thema-Kopf pruefen (Aufloesen-Knopf inklusive).
    const head = document.querySelector(".thema-head.editing");
    if (head && !head.contains(e.target)) saveThemaName(editingThema);
  }
  if (farbePickerFuer) {
    // Punkt UND Popup pruefen: ein Klick auf den Punkt selbst soll ihn
    // zumachen duerfen (der eigene Toggle-Handler regelt das), nicht schon
    // dieser Aussen-Check.
    const popup = document.querySelector(`.farbe-popup[data-farbe-fuer="${farbePickerFuer}"]`);
    const punkt = document.querySelector(`.farbe-punkt[data-farbe-fuer="${farbePickerFuer}"]`);
    const drin = (popup && popup.contains(e.target)) || (punkt && punkt.contains(e.target));
    if (!drin) { farbePickerFuer = null; render(); }
  }
  if (themaWerkzeugeFuer) {
    const head = document.querySelector(`.column[data-cat="${themaWerkzeugeFuer}"] .col-head`);
    if (head && !head.contains(e.target)) { themaWerkzeugeFuer = null; farbePickerFuer = null; render(); }
  }
});

/* ====================================================================
   Ziehen mit dem Finger

   Auf Touch gibt es das native Drag & Drop des Browsers nicht - dort loest
   ein Wisch ueber eine Karte nur eine Textmarkierung aus. Deshalb hier
   nachgebaut: langes Druecken startet den Zug, ein mitgefuehrter "Geist"
   haengt am Finger, und das Ziel wird per elementFromPoint unter dem Finger
   gesucht.

   Die Schwellen sind der ganze Trick: Vor Ablauf des Timers gilt jede
   Bewegung ueber WACKEL Pixel als Scrollen und bricht den Zug ab - sonst
   liesse sich die Liste nicht mehr scrollen, ohne versehentlich etwas zu
   verschieben.
   ==================================================================== */
const LANGES_DRUECKEN = 400;   // ms, bis der Zug beginnt
const WACKEL = 10;             // px, die vorher noch als Scrollen durchgehen
const RANDSCROLL = 70;         // px am Bildschirmrand, ab denen mitgescrollt wird

let fingerZug = null;

// Ablage oben einblenden - nur sinnvoll, solange das ToDo ueberhaupt in einem
// Bereich liegt.
// Seit 01.12.2026 abends schwebt die Ablage ueber dem Board (position:
// fixed), statt oben eingeschoben zu werden - vorher rutschte beim Ziehen alles
// nach unten (Hendrik). Breite und Hoehe nach dem Board und der Kopfzeile.
function zeigeOhneZone(id) {
  const t = findTodo(id);
  const zeigen = !!(t && aktiveListe && t.categoryId !== ohneBereichId(aktiveListe));
  if (zeigen) {
    const b = board.getBoundingClientRect();
    const kopf = document.querySelector(".topbar")?.getBoundingClientRect();
    const oben = Math.max(8, kopf ? kopf.bottom + 8 : 8);
    ohneZone.style.left = Math.max(8, b.left) + "px";
    ohneZone.style.width = Math.min(b.width, window.innerWidth - 16) + "px";
    ohneZone.style.top = oben + "px";
  }
  ohneZone.hidden = !zeigen;
}
function versteckeOhneZone() {
  ohneZone.hidden = true;
  ohneZone.classList.remove("drop-target");
}

/**
 * Was liegt unter dem Finger?
 * { art: "gruppe"|"spalte"|"ohne", catId, themaId, ul }
 * "ohne" heisst: keine Spalte getroffen - also aus dem Bereich loesen.
 */
function zielUnter(x, y) {
  const el = document.elementFromPoint(x, y);
  if (!el) return { art: "ohne" };
  if (el.closest("#ohneBereichZone")) return { art: "ohne" };

  const gruppe = el.closest(".thema-gruppe");
  if (gruppe) {
    const spalte = gruppe.closest(".column");
    if (spalte) {
      return {
        art: "gruppe", catId: spalte.dataset.cat, themaId: gruppe.dataset.thema,
        ul: gruppe.querySelector("ul.thema-list"),
      };
    }
  }
  const spalte = el.closest(".column");
  if (spalte) {
    return {
      art: "spalte", catId: spalte.dataset.cat, themaId: null,
      ul: spalte.querySelector("ul.todo-list.frei"),
    };
  }
  return { art: "ohne" };
}

function starteFingerZug(x, y) {
  if (!fingerZug) return;
  // Hat inzwischen die Kalender-Wischgeste uebernommen (Zug vom rechten
  // Bildschirmrand, siehe kalender.js), gehoert die Bewegung ihr - sonst
  // haetten beide gleichzeitig den Finger.
  if (typeof geste !== "undefined" && geste) { abbrechenFingerZug(); return; }
  const { karte } = fingerZug;
  fingerZug.aktiv = true;
  draggedId = fingerZug.id;
  karte.classList.add("dragging");
  document.body.classList.add("zieht");

  const box = karte.getBoundingClientRect();
  const geist = karte.cloneNode(true);
  geist.classList.add("todo-geist");
  geist.classList.remove("dragging");
  geist.style.width = box.width + "px";
  fingerZug.versatzX = x - box.left;
  fingerZug.versatzY = y - box.top;
  document.body.appendChild(geist);
  fingerZug.geist = geist;
  bewegeFingerZug(x, y);

  zeigeOhneZone(fingerZug.id);
  if (navigator.vibrate) navigator.vibrate(15);
}

function bewegeFingerZug(x, y) {
  const { geist } = fingerZug;
  geist.style.left = (x - fingerZug.versatzX) + "px";
  geist.style.top = (y - fingerZug.versatzY) + "px";

  // Am oberen/unteren Rand mitscrollen, sonst kommt man auf einem langen
  // Board nie bis zur Zielspalte.
  if (y < RANDSCROLL) window.scrollBy(0, -10);
  else if (y > window.innerHeight - RANDSCROLL) window.scrollBy(0, 10);

  const ziel = zielUnter(x, y);
  fingerZug.ziel = ziel;

  document.querySelectorAll(".drop-target").forEach(el => el.classList.remove("drop-target"));
  ohneZone.classList.toggle("drop-target", ziel.art === "ohne" && !ohneZone.hidden);

  if (ziel.art === "ohne") return;
  const dragged = findTodo(fingerZug.id);
  const gleicheGruppe = dragged && dragged.categoryId === ziel.catId
    && (dragged.themaId || null) === (ziel.themaId || null) && !dragged.due && !dragged.done;

  // In der eigenen Gruppe umsortieren: die Karte wandert live mit, genau wie
  // beim Ziehen mit der Maus.
  if (gleicheGruppe && ziel.ul) {
    const after = getDragAfterElement(ziel.ul, y);
    if (after == null) ziel.ul.appendChild(fingerZug.karte);
    else ziel.ul.insertBefore(fingerZug.karte, after);
  } else {
    const zone = ziel.art === "gruppe"
      ? fingerZug.karte.ownerDocument.querySelector(`.thema-gruppe[data-thema="${ziel.themaId}"]`)
      : fingerZug.karte.ownerDocument.querySelector(`.column[data-cat="${CSS.escape(ziel.catId)}"]`);
    if (zone) zone.classList.add("drop-target");
  }
}

function beendeFingerZug() {
  const zug = fingerZug;
  const ziel = zug.ziel || { art: "ohne" };
  raeumeFingerZugAuf();
  if (ziel.art === "ohne") loeseAusBereich(zug.id);
  else verschiebeToDo(zug.id, ziel.catId, ziel.themaId, ziel.ul);
  render();   // Live-Vorschau wieder mit den Daten abgleichen
}

function raeumeFingerZugAuf() {
  if (!fingerZug) return;
  clearTimeout(fingerZug.timer);
  if (fingerZug.geist) fingerZug.geist.remove();
  fingerZug.karte.classList.remove("dragging");
  document.body.classList.remove("zieht");
  document.querySelectorAll(".drop-target").forEach(el => el.classList.remove("drop-target"));
  versteckeOhneZone();
  draggedId = null;
  fingerZug = null;
}

function abbrechenFingerZug() {
  const war = fingerZug && fingerZug.aktiv;
  raeumeFingerZugAuf();
  if (war) render();
}

board.addEventListener("touchstart", e => {
  if (fingerZug) abbrechenFingerZug();
  if (e.touches.length !== 1 || editingId || addingCat) return;
  const karte = e.target.closest(".todo");
  if (!karte || !karte.dataset.id) return;
  // Haken, Muelleimer, Eingabefelder: dort will man tippen, nicht ziehen.
  if (e.target.closest("input, textarea, button, label, select, a")) return;

  const t = e.touches[0];
  fingerZug = {
    id: karte.dataset.id, karte, startX: t.clientX, startY: t.clientY, aktiv: false,
  };
  fingerZug.timer = setTimeout(() => starteFingerZug(t.clientX, t.clientY), LANGES_DRUECKEN);
}, { passive: true });

document.addEventListener("touchmove", e => {
  if (!fingerZug) return;
  const t = e.touches[0];
  if (!fingerZug.aktiv) {
    // Noch im Wartefenster: eine groessere Bewegung ist Scrollen, kein Zug.
    if (Math.abs(t.clientX - fingerZug.startX) > WACKEL
        || Math.abs(t.clientY - fingerZug.startY) > WACKEL) abbrechenFingerZug();
    return;
  }
  e.preventDefault();   // Board steht still, solange etwas am Finger haengt
  bewegeFingerZug(t.clientX, t.clientY);
}, { passive: false });

document.addEventListener("touchend", e => {
  if (!fingerZug) return;
  if (fingerZug.aktiv) {
    // Verhindert, dass aus dem Loslassen ein Klick auf die Karte wird
    // (der wuerde das ToDo abhaken).
    e.preventDefault();
    beendeFingerZug();
  } else {
    abbrechenFingerZug();
  }
});
document.addEventListener("touchcancel", abbrechenFingerZug);

// ---------- Am Finger: Tipp = bearbeiten, nach links wischen = Werkzeuge ----------
// Seit 19.11.2026 wie in Apples Erinnerungen und Mail (Hendriks Wahl): ein
// Tipp auf ein ToDo oeffnet das Bearbeiten-Fenster, nach links wischen holt
// rechts die Knoepfe Uhr, Bearbeiten und Loeschen hervor. Vorher zeigte ein
// Tipp die Werkzeuge und erst ein Doppeltipp oeffnete das Bearbeiten.
// Am Rechner bleibt alles beim Alten (:hover zeigt die Werkzeuge, Doppelklick
// bearbeitet); das Aussehen der Wisch-Knoepfe steht in style.css unter
// @media (hover: none).
//
// Genau eine Zeile ist offen (werkzeugeFuer). Ein Tipp irgendwo klappt sie
// erst wieder zu, statt gleich etwas anderes zu tun. Langes Druecken bleibt
// das Ziehen (fingerZug oben): bewegt sich der Finger vorher, ist es keins.
// Der rechte Rand gehoert der Kalender-Geste (RAND in kalender.js).
//
// Sitzt am Board statt an jeder Zeile: die Karten werden bei jedem render()
// neu gebaut, ein Handler pro Karte muesste dabei jedes Mal mit.

// Setzt die Klasse direkt am DOM statt ueber render(): ein kompletter Neubau
// des Boards fuer eingeblendete Knoepfe waere zu viel, und er wuerde nebenbei
// jede offene Eingabe einkassieren. renderTodo() liest die Variable beim
// naechsten echten Neubau selbst aus.
function zeigeWerkzeuge(id) {
  werkzeugeFuer = id;
  for (const el of board.querySelectorAll(".todo")) {
    el.classList.toggle("werkzeuge-offen", !!id && el.dataset.id === id);
  }
}

// Die Knoepfe sind seit 24.11.2026 runde Kapseln mit Abstand (iOS 26) statt
// eckiger Farbfelder: je Knopf 46 px + 6 px Luft, links 6 px und rechts 10 px
// Rand - die Zahlen gehoeren zu den Wisch-Knoepfen in style.css.
const WISCH_KNOPF = 52;      // px je Knopf samt Abstand
const WISCH_RAND_ZU = 10;    // px Rand rechts und links der Knoepfe zusammen (6 + 10, abzueglich eines Abstands)
const WISCH_SCHWELLE = 8;    // px, ab denen sich waagerecht gegen senkrecht entscheidet
const WISCH_RAND = 24;       // px am rechten Rand: dort beginnt die Kalender-Geste
const WISCH_SCHWUNG = 0.3;   // px/ms: so schnell geflickt entscheidet das Tempo, nicht die Stelle
let wisch = null;            // { id, karte, x, y, achse, offen, breite, pos, bewegt, spur }

// Zug ueber das Ende hinaus: je weiter, desto zaeher - Apples Gummiband. "spanne"
// ist die Strecke, der sich der Zug asymptotisch naehert.
function gummiband(ueberhang, spanne = 90) {
  return spanne * (1 - 1 / (ueberhang * 0.55 / spanne + 1));
}

board.addEventListener("touchstart", e => {
  wisch = null;
  if (e.touches.length !== 1 || editingId || addingCat) return;
  const karte = e.target.closest(".todo");
  if (!karte || !karte.dataset.id) return;
  if (e.target.closest("input, textarea, select, a, .actions")) return;
  const t = e.touches[0];
  const offen = karte.classList.contains("werkzeuge-offen");
  if (!offen && window.innerWidth - t.clientX <= WISCH_RAND) return;
  const aktionen = karte.querySelector(".actions");
  wisch = {
    id: karte.dataset.id, karte, x: t.clientX, y: t.clientY, achse: null, offen,
    breite: aktionen && aktionen.children.length ? aktionen.children.length * WISCH_KNOPF + WISCH_RAND_ZU : 0,
    pos: offen ? -1 : 0, bewegt: false,
    spur: [{ t: e.timeStamp, x: t.clientX }],   // die letzten Fingerpositionen fuer das Tempo
  };
}, { passive: true });

document.addEventListener("touchmove", e => {
  if (!wisch) return;
  if (fingerZug && fingerZug.aktiv) { wisch = null; return; }
  const t = e.touches[0];
  const dx = t.clientX - wisch.x;
  const dy = t.clientY - wisch.y;
  if (!wisch.achse) {
    if (Math.abs(dx) < WISCH_SCHWELLE && Math.abs(dy) < WISCH_SCHWELLE) return;
    wisch.bewegt = true;
    if (Math.abs(dy) >= Math.abs(dx) || !wisch.breite) { wisch.achse = "y"; return; }
    wisch.achse = "x";
    wisch.karte.classList.add("wischt");
  }
  if (wisch.achse !== "x") return;
  e.preventDefault();   // die Seite bleibt stehen, solange gewischt wird
  let pos = Math.min(0, (wisch.offen ? -wisch.breite : 0) + dx);
  // Ueber die Knoepfe hinaus geht es nur zaeh weiter, wie bei iOS.
  if (pos < -wisch.breite) pos = -wisch.breite - gummiband(-wisch.breite - pos);
  wisch.pos = pos;
  wisch.karte.style.setProperty("--wisch", pos + "px");
  wisch.spur.push({ t: e.timeStamp, x: t.clientX });
  if (wisch.spur.length > 6) wisch.spur.shift();
}, { passive: false });

board.addEventListener("touchend", e => {
  const w = wisch;
  wisch = null;
  if (editingId || addingCat) return;
  if (e.changedTouches.length !== 1) return;
  // Ein Zug ist kein Tipp.
  if (fingerZug && fingerZug.aktiv) return;
  if (w && w.achse === "x") {
    e.preventDefault();
    w.karte.classList.remove("wischt");
    w.karte.style.removeProperty("--wisch");
    // Ein schneller Strich entscheidet nach Richtung, ein langsamer nach der
    // Stelle: halb offen oder weiter heisst offen.
    const spur = w.spur.filter(p => e.timeStamp - p.t < 120);
    let tempo = 0;
    if (spur.length >= 2 && spur[spur.length - 1].t > spur[0].t) {
      tempo = (spur[spur.length - 1].x - spur[0].x) / (spur[spur.length - 1].t - spur[0].t);
    }
    const offen = Math.abs(tempo) > WISCH_SCHWUNG ? tempo < 0 : w.pos < -w.breite / 2;
    zeigeWerkzeuge(offen ? w.id : null);
    return;
  }
  // Gescrollt, nicht getippt.
  if (w && w.bewegt) return;
  // Der Bereich unter dem Text (Haken, Knoepfe, Unterpunkte) hat eigene Aufgaben.
  const main = e.target.closest(".todo-main");
  if (!main || e.target.closest("input, textarea, button, label, select, a")) return;
  const karte = main.closest(".todo");
  if (!karte || !karte.dataset.id) return;
  // Haelt den nachgeschobenen Klick vom Browser zurueck.
  e.preventDefault();
  // Ist irgendwo eine Zeile offen, klappt der Tipp sie nur zu.
  if (werkzeugeFuer) { zeigeWerkzeuge(null); return; }
  startEdit(karte.dataset.id);
});
document.addEventListener("touchcancel", () => {
  if (!wisch) return;
  wisch.karte.classList.remove("wischt");
  wisch.karte.style.removeProperty("--wisch");
  wisch = null;
});

// Daneben getippt heisst: fertig. Ohne das bliebe die zuletzt angetippte Zeile
// den ganzen Tag mit offenen Werkzeugen stehen. Der Handler am Board oben
// laeuft vorher und hat den Fall "auf einer Karte" da schon entschieden.
document.addEventListener("touchend", e => {
  if (!werkzeugeFuer) return;
  if (e.target.closest(".todo")) return;
  zeigeWerkzeuge(null);
});

// ---------- Ablage "aus dem Bereich loesen" fuer die Maus ----------
ohneZone.addEventListener("dragover", e => {
  if (!draggedId) return;
  e.preventDefault();
  e.dataTransfer.dropEffect = "move";
  ohneZone.classList.add("drop-target");
});
ohneZone.addEventListener("dragleave", () => ohneZone.classList.remove("drop-target"));
ohneZone.addEventListener("drop", e => {
  if (!draggedId) return;
  e.preventDefault();
  const id = draggedId || e.dataTransfer.getData("text/plain");
  versteckeOhneZone();
  if (id) loeseAusBereich(id);
});

// Neben den Spalten loslassen loest ebenfalls aus dem Bereich. Der Aufhaenger
// ist die ganze App-Flaeche, nicht nur das Board: unter der kuerzesten Spalte
// bleibt sonst kaum eine Flaeche uebrig, die man treffen koennte.
const appFlaeche = document.querySelector(".app");
appFlaeche.addEventListener("dragover", e => {
  if (!draggedId || e.target.closest(".column")) return;
  e.preventDefault();
  e.dataTransfer.dropEffect = "move";
});
appFlaeche.addEventListener("drop", e => {
  if (!draggedId || e.target.closest(".column")) return;
  e.preventDefault();
  const id = draggedId;
  versteckeOhneZone();
  if (id) loeseAusBereich(id);
});

// ---------- Start ----------
applyTheme(
  localStorage.getItem("theme") ||
  (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")
);

// ---------- Offline: App-Shell-Cache & Sync-Ausloeser ----------
// Cached nur die statischen Dateien (siehe sw.js) - die ToDo-Daten selbst
// laufen weiter ueber localStorage (Lokaler Cache & Offline-Sync oben).
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}

// ---------- Push-Benachrichtigungen ----------
// PushManager existiert im Safari-Tab auf dem iPhone gar nicht (erst ab
// iOS 16.4, und nur fuer eine vom Home-Bildschirm gestartete, installierte
// App) - der Schalter in den Einstellungen blendet sich dann aus und zeigt
// stattdessen den Hinweis.
function base64UrlZuBytes(base64url) {
  const pad = "=".repeat((4 - (base64url.length % 4)) % 4);
  const base64 = (base64url + pad).replace(/-/g, "+").replace(/_/g, "/");
  const roh = atob(base64);
  const bytes = new Uint8Array(roh.length);
  for (let i = 0; i < roh.length; i++) bytes[i] = roh.charCodeAt(i);
  return bytes;
}

const pushUnterstuetzt = () => "serviceWorker" in navigator && "PushManager" in window;

async function aktuelleSubscription() {
  if (!pushUnterstuetzt()) return null;
  const reg = await navigator.serviceWorker.ready;
  return await reg.pushManager.getSubscription();
}

/**
 * Darf am App-Icon eine Zahl stehen? Genau dann, wenn Benachrichtigungen
 * wirklich laufen - dieselbe Bedingung wie beim Schalter.
 *
 * Laeuft einmal beim Start und danach bei jeder Aenderung am Schalter. Ohne
 * Push-Unterstuetzung (Safari-Tab am iPhone) gibt es keinen Schalter, den man
 * umlegen koennte - dann bleibt die Zahl erlaubt, sonst haette dort niemand je
 * eine.
 */
async function pruefeBadgeErlaubnis() {
  if (!("setAppBadge" in navigator)) return;
  if (!pushUnterstuetzt()) { setzeBadgeErlaubt(true); return; }
  // Ohne erteilte Erlaubnis kann gar kein Abo laufen. Das vorweg zu pruefen
  // spart den Umweg ueber serviceWorker.ready - der kommt bei einem Service
  // Worker, der sich nicht installieren laesst, NIE zurueck, und die Zahl
  // haenge dann fuer immer in der Schwebe.
  if (Notification.permission !== "granted") { setzeBadgeErlaubt(false); return; }
  const sub = await Promise.race([
    aktuelleSubscription().catch(() => null),
    new Promise(r => setTimeout(() => r("unklar"), 4000)),
  ]);
  // Bleibt der Service Worker stumm, entscheidet die erteilte Erlaubnis
  // allein: eine Zahl zu viel ist besser als eine, die nie wiederkommt.
  setzeBadgeErlaubt(sub === "unklar" ? true : !!sub);
}
pruefeBadgeErlaubnis();

// Bei jedem Oeffnen der Einstellungen den Schalter auf den echten Stand
// bringen - eine Berechtigung kann sich auch ausserhalb der App aendern
// (z. B. in den iOS-Systemeinstellungen entzogen).
async function aktualisierePushSchalter() {
  if (!pushUnterstuetzt()) {
    pushSwitchWrap.hidden = true;
    pushHinweis.hidden = false;
    pushHinweis.textContent = "Auf dem iPhone nur verfügbar, wenn die App vom Home-Bildschirm aus geöffnet ist.";
    return;
  }
  pushSwitchWrap.hidden = false;
  pushHinweis.hidden = true;
  const sub = await aktuelleSubscription().catch(() => null);
  const an = !!sub && Notification.permission === "granted";
  pushSwitch.checked = an;
  pushSwitchLabel.textContent = an ? "An" : "Aus";
  // Die Erlaubnis kann sich auch ausserhalb der App geaendert haben - dann
  // zieht die Zahl am Icon hier mit.
  setzeBadgeErlaubt(an);
}

async function schaltePushUm() {
  if (pushSwitch.checked) {
    try {
      const erlaubnis = await Notification.requestPermission();
      if (erlaubnis !== "granted") { pushSwitch.checked = false; return; }
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: base64UrlZuBytes(VAPID_PUBLIC_KEY),
      });
      const roh = sub.toJSON();
      const res = await fetch("/api/push/abonnieren", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint: roh.endpoint, keys: roh.keys }),
      });
      if (!res.ok) {
        await sub.unsubscribe().catch(() => {});
        pushSwitch.checked = false;
        snackInfo("Anmelden hat nicht geklappt.");
        return;
      }
      pushSwitchLabel.textContent = "An";
      setzeBadgeErlaubt(true);
    } catch (e) {
      pushSwitch.checked = false;
      snackInfo("Benachrichtigungen ließen sich nicht aktivieren.");
    }
  } else {
    try {
      const sub = await aktuelleSubscription();
      if (sub) {
        await fetch("/api/push/abbestellen", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        });
        await sub.unsubscribe();
      }
    } catch (e) { /* Schalter bleibt trotzdem aus */ }
    pushSwitchLabel.textContent = "Aus";
    // Auch im Fehlerfall: der Schalter steht auf Aus, also gehoert die Zahl weg.
    setzeBadgeErlaubt(false);
  }
}
if (pushSwitch) pushSwitch.addEventListener("change", schaltePushUm);

// Verbinden verlaesst die Seite Richtung Google (kein fetch - der
// Zustimmungsdialog braucht einen echten Seitenwechsel). Zurueck kommt der
// Browser auf "/?google=...", siehe unten.
document.getElementById("googleVerbinden").addEventListener("click", () => {
  location.href = kontoAdresse("/api/google/start");
});

// Trennen erst nach Rueckfrage: der Klick liegt direkt unter dem
// Verbunden-Text, und der Weg zurueck fuehrt durch den ganzen
// Google-Zustimmungsdialog.
document.getElementById("googleTrennen")
  .addEventListener("click", () => zeigeEinAnsicht("googleTrennen"));
document.getElementById("googleTrennenZurueck")
  .addEventListener("click", () => zeigeEinAnsicht("haupt"));

document.getElementById("googleTrennenJa").addEventListener("click", async () => {
  zeigeEinAnsicht("haupt");
  try {
    await fetch("/api/google/trennen", { method: "POST" });
    snackInfo("Google-Kalender getrennt.");
  } catch (e) {
    snackInfo("Trennen hat nicht geklappt - bitte nochmal versuchen.");
    return;
  }
  if (window.kalenderGoogleVergessen) window.kalenderGoogleVergessen();
  aktualisiereGoogleAbschnitt();
});

// Rueckmeldung der Google-Verknuepfung aus der Adresse holen und diese
// wieder saeubern - sonst klebt "?google=verbunden" an jedem Neuladen und der
// Hinweis erschiene immer wieder.
(function googleRueckmeldung() {
  const wert = new URLSearchParams(location.search).get("google");
  if (!wert) return;
  const texte = {
    verbunden: "Google-Kalender verbunden.",
    abgebrochen: "Verbindung abgebrochen.",
    abgelehnt: "Verbindung abgelehnt - bitte noch einmal versuchen.",
    unvollstaendig: "Bitte im Google-Dialog beide Berechtigungen ankreuzen (Liste der Kalender und Termine), sonst kann die App deinen Kalender nicht lesen. Dann noch einmal verbinden.",
    "kein-dauerzugriff": "Google hat keinen dauerhaften Zugriff erteilt. Bitte in den Google-Kontoeinstellungen den Zugriff für diese App entfernen und erneut verbinden.",
    "keine-sitzung": "Anmeldung abgelaufen - bitte neu anmelden und noch einmal verbinden.",
    "nicht-eingerichtet": "Google-Verknüpfung ist auf diesem Server nicht eingerichtet.",
    fehlgeschlagen: "Google-Verbindung fehlgeschlagen.",
  };
  const url = new URL(location.href);
  url.searchParams.delete("google");
  history.replaceState(null, "", url.pathname + url.search + url.hash);
  if (window.kalenderGoogleVergessen) window.kalenderGoogleVergessen();
  setTimeout(() => snackInfo(texte[wert] || "Google: unbekannte Rückmeldung."), 400);
})();

// Der Deckel haengt an der Fensterhoehe - nach dem Drehen des Handys stimmt
// er sonst bis zum naechsten Tastendruck nicht mehr.
window.addEventListener("resize", passeAlleNotizfelderAn);

window.addEventListener("offline", () => {
  serverErreichbar = false;
  aktualisiereOfflineAnzeige();
});
window.addEventListener("online", () => {
  // Optimistisch, aber nicht blind: der naechste echte Speicherversuch in
  // versucheAusstehendeZuSynchronisieren() korrigiert serverErreichbar
  // zurueck auf false, falls das Netz nur zum Schein da ist.
  serverErreichbar = true;
  aktualisiereOfflineAnzeige();
  versucheAusstehendeZuSynchronisieren();
  ladeFrischNach();
});
// Nicht jedes Geraet meldet "online", und direkt danach steht das Netz oft noch
// nicht: solange der Server fehlt und die App vorne ist, alle paar Sekunden fragen.
setInterval(() => {
  if (!serverErreichbar) ladeFrischNach();
}, 10000);
// Zurueck in der App: erst Liegengebliebenes hochladen, dann den Stand der
// anderen Geraete holen (siehe ladeFrischNach). focus deckt den PC ab, an dem
// der Tab die ganze Zeit sichtbar war und nur ein anderes Programm vorne lag.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible") return;
  versucheAusstehendeZuSynchronisieren();
  ladeFrischNach();
});
window.addEventListener("focus", ladeFrischNach);

// ---------- Rueckkehr nach der Anmeldung (?weiter=) ----------
/**
 * Tageswerte (werte.it-wolf.org) hat keine eigene Anmeldemaske. Wer
 * dort nicht angemeldet ist, wird hierher geschickt und soll danach von selbst
 * zurueckkommen - dafuer haengt es `?weiter=<seine Adresse>` an.
 *
 * Der Wert wandert sofort in den sessionStorage und aus der Adresszeile heraus.
 * Zwei Gruende: ein Neuladen soll die Weiterleitung nicht wiederholen, und der
 * Anmeldelink aus der Mail landet auf "/" ganz ohne Parameter. Der gemerkte
 * Wert ueberlebt beides - wird der Link im selben Tab geoeffnet, steht er noch
 * da; wird er in einem zweiten geoeffnet, leitet der wartende erste Tab weiter,
 * sobald die Status-Abfrage die frische Sitzung sieht.
 *
 * NUR EIGENE ZIELE. Ohne diese Pruefung waere das eine offene Weiterleitung:
 * ein Link "todo.it-wolf.org/?weiter=https://boese.example" saehe
 * vertrauenswuerdig aus und landete nach der Anmeldung woanders.
 */
const WEITER_SCHLUESSEL = "weiterNachAnmeldung";

function istEigenesZiel(wert) {
  try {
    const url = new URL(wert);
    if (url.protocol !== "https:") return false;
    return url.hostname === "it-wolf.org" || url.hostname.endsWith(".it-wolf.org");
  } catch (e) {
    return false;
  }
}

(function merkeWeiter() {
  const url = new URL(location.href);
  const wert = url.searchParams.get("weiter");
  if (!wert) return;
  url.searchParams.delete("weiter");
  history.replaceState(null, "", url.pathname + url.search + url.hash);
  if (istEigenesZiel(wert)) sessionStorage.setItem(WEITER_SCHLUESSEL, wert);
})();

/**
 * True, wenn weitergeleitet wurde - dann lohnt es nicht mehr, diese Seite
 * fertig aufzubauen.
 *
 * `canSave` allein reicht als Beleg fuer "angemeldet" nicht: es wird auch beim
 * Wiederherstellen aus dem Offline-Cache gesetzt. Erst zusammen mit
 * `serverErreichbar` heisst es, dass der Bootstrap wirklich durchlief.
 */
function evtlWeiterleiten() {
  const ziel = sessionStorage.getItem(WEITER_SCHLUESSEL);
  if (!ziel) return false;
  // In jedem Fall vergessen, auch wenn gleich nicht weitergeleitet wird -
  // sonst haengt der Wunsch an der Sitzung und schiebt einen spaeter aus dem
  // Nichts von der ToDo-Liste weg.
  sessionStorage.removeItem(WEITER_SCHLUESSEL);
  if (!canSave || !serverErreichbar || !istEigenesZiel(ziel)) return false;
  location.replace(ziel);
  return true;
}

// /api/auth/link bei vollem Browser (Mehrkonten): man ist ja angemeldet, die
// Anmeldemaske mit ihrem Hinweis kommt also gar nicht - ohne diese Zeile
// passierte nach dem Klick auf den Link scheinbar einfach nichts.
function meldeZuvieleKonten() {
  const url = new URL(location.href);
  if (url.searchParams.get("login") !== "zuviele") return;
  url.searchParams.delete("login");
  history.replaceState(null, "", url.pathname + url.search + url.hash);
  snackInfo("In diesem Browser sind schon zu viele Konten angemeldet – melde erst eins ab.");
}

// ---------- Start mit dem gespeicherten Stand (seit 27.12.2026) ----------
// Liegt auf dem Geraet ein Stand, steht er sofort da, und der vom Server wird
// eingesetzt, sobald er kommt. Vorher blieb die Seite bis zur Antwort leer
// (hoechstens START_FRIST_MS). Ohne gespeicherten Stand, mit ?beitreten= oder
// ?weiter= entscheidet wie bisher erst die Antwort, was zu sehen ist.
function kannSofortStarten() {
  return !!ladeCacheLokal()
    && !new URLSearchParams(location.search).has("beitreten")
    && !sessionStorage.getItem(WEITER_SCHLUESSEL);
}

async function starteSofort() {
  const zaehlerVorher = aenderungen;
  // Gilt als "gerade nachgeladen": focus/visibilitychange fragen nicht doppelt.
  const gestartet = letztesNachladen = Date.now();
  const anfrage = fetch(API_BASE, { cache: "no-store" }).catch(() => null);
  // render() braucht die Skripte, die nach diesem hier kommen.
  if (document.readyState === "loading") {
    await new Promise(ok => document.addEventListener("DOMContentLoaded", ok, { once: true }));
  }
  wiederherstellenAusCache();
  zeigeAktiveListe();
  render();

  let res;
  try {
    res = await mitFrist(anfrage, START_FRIST_MS);
  } catch (e) {   // Frist um: "Offline" zeigen und weiter warten
    serverErreichbar = false;
    aktualisiereOfflineAnzeige();
    res = await anfrage;
  }
  if (res && res.status === 401) {
    // Sitzung abgelaufen: anmelden, dann frisch starten. Ein Speichern aus dem
    // Moment davor kommt vorher noch durch.
    await login();
    while (saving || nachzuholen.size) await new Promise(ok => setTimeout(ok, 100));
    location.reload();
    return;
  }
  if (res && res.status === 403) {
    const d = await res.json().catch(() => ({}));
    zeigeGesperrt(d.error);
    return;
  }
  const antwort = res && res.ok ? await res.json().catch(() => null) : null;
  meldeZuvieleKonten();
  if (!antwort || !Array.isArray(antwort.listen)) {
    serverErreichbar = false;
    aktualisiereOfflineAnzeige();
    versucheAusstehendeZuSynchronisieren();
    return;
  }
  meldeServerWiederDa();
  zeigeAppAbschnitt();
  // Inzwischen hat ein neuerer Abruf uebernommen (sehr langsames Netz).
  if (letztesNachladen !== gestartet) { versucheAusstehendeZuSynchronisieren(); return; }
  if (aenderungen !== zaehlerVorher || beschaeftigt()) {
    // Hier ist schon etwas passiert: nicht darueberschreiben, sondern neu
    // holen, sobald nichts mehr offen ist.
    letztesNachladen = 0;
    versucheAusstehendeZuSynchronisieren();
    ladeFrischNach();
    return;
  }
  setzeFrischenStandEin(antwort);
  versucheAusstehendeZuSynchronisieren();
}

(async function init() {
  if (kannSofortStarten()) return starteSofort();
  await loadState();
  meldeZuvieleKonten();
  if (evtlWeiterleiten()) return;   // ?weiter=<url> aus dem Dashboard
  await evtlBeitreten();   // ?beitreten=<token> aus dem Teilen-Link einloesen
  render();
  aktualisiereOfflineAnzeige();
  versucheAusstehendeZuSynchronisieren();
  // Die Hilfe geht beim ersten Start nicht mehr von selbst auf (20.12.2026, Hendrik:
  // "da steht zu viel"): neue Konten haben gleich eine Liste, die Startkarte auf
  // "Heute" und die Erst-Tipps (start.js) fuehren hinein.
})();
