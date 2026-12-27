"use strict";

/* ====================================================================
   Kalender – rechte Haelfte des Bildschirms

   Zeigt alle offenen ToDos MIT Termin aus ALLEN geladenen Listen (eigene
   und geteilte) sowie - falls verknuepft - die Termine aus Google Kalender:
   Tagesliste oben, Monatsraster darunter (am breiten Rechner seit
   09.10.2026 nebeneinander, bis Entwurf D). Ein Tipp auf ein ToDo schliesst
   das Panel und oeffnet es im gewohnten Bearbeiten-Modus auf dem Board -
   der Kalender braucht dadurch keine eigene Speicher-, Wiederholungs- oder
   Unterpunkt-Logik. Google-Termine dagegen bearbeitet er selbst (Titel,
   Dauer, Farbe, Notiz) und legt sie an; dafuer traegt die Verknuepfung den
   Schreib-Scope, siehe functions/_lib/google.js.

   Laeuft NACH app.js und liest dessen Zustand direkt (daten, listen,
   aktiveListe). Eigene Datei nur, damit app.js nicht weiter waechst; die
   einzige Beruehrung in der Gegenrichtung ist window.kalenderNeuZeichnen()
   aus render().

   Der Kalender ist ueberall eine eigene Ansicht (seit Entwurf D, 09.12.2026,
   auch am PC - den Split neben der Liste gibt es nicht mehr). Das Raster
   fuellt sie, ein Tag oeffnet sich als Karte darueber (seit 24.09.2026,
   nach dem Samsung Kalender).

   Bedient wird beides ueber denselben Umschalter "Liste | Kalender" - in der
   Kopfzeile der App, und noch einmal im Kalender an genau derselben Stelle,
   weil der im Umschalt-Modus die Kopfzeile verdeckt. Welche Ansicht zuletzt
   galt, steht in localStorage (ANSICHT_KEY) und wird beim naechsten Start
   wiederhergestellt. Dazu weiterhin: Wisch vom RECHTEN Bildschirmrand nach
   links zum Oeffnen (rechts, weil der linke Rand auf iOS/Android fuer
   "Zurueck" belegt ist), Escape, Hintergrund-Klick und Wisch nach rechts
   zum Schliessen.
   ==================================================================== */

const kalPanel       = document.getElementById("kalenderPanel");
const kalMonatName   = document.getElementById("kalMonatName");
const kalWochentage  = document.getElementById("kalWochentage");
const kalRaster      = document.getElementById("kalRaster");
const kalTagesliste  = document.getElementById("kalTagesliste");
// Die Heute-Spalte als Ganzes: der Tag (kalTagesliste) und darunter die
// Gewohnheiten (fokus.js). Erst ab 1380 px sichtbar.
const kalHeuteSpalte = document.getElementById("kalHeuteSpalte");
const kalFilter      = document.getElementById("kalFilter");
const kalFilterKnopf = document.getElementById("kalFilterKnopf");
const kalLock        = document.getElementById("lock");

// Die beiden Dialoge liegen ausserhalb des Panels (siehe index.html) - unter
// dessen transform waere ein "Vollbild" nur so gross wie der Kalender.
const kalWahl        = document.getElementById("kalWahl");
const kalWahlBox     = kalWahl.querySelector(".kal-wahl-box");
const kalTerminPopup = document.getElementById("kalTerminPopup");
const kalTerminBox   = kalTerminPopup.querySelector(".kal-termin-popup-box");
// Tages-Karte (nur am Handy, siehe oeffneTagKarte): drei Karten auf einem
// Streifen - Vortag, Tag, Folgetag -, damit beim Wischen der Nachbar schon
// dranhaengt. Dazu die Rueckfrage bei Serienterminen und beim Loeschen.
const kalTagPopup    = document.getElementById("kalTagPopup");
const kalTagStreifen = kalTagPopup.querySelector(".kal-tagkarten");
const kalTagKarten   = [...kalTagStreifen.querySelectorAll(".kal-tagkarte")];
const kalTagKarte    = kalTagKarten.find(k => k.dataset.schritt === "0");
// Das Monatsraster genauso: drei Monate auf einem Streifen, #kalRaster ist der
// mittlere.
const kalRasterBahn     = document.getElementById("kalRasterBahn");
const kalRasterStreifen = kalRasterBahn.querySelector(".kal-raster-streifen");
const kalRasterAlle     = [...kalRasterStreifen.querySelectorAll(".kal-raster")];
const kalFrage       = document.getElementById("kalFrage");
const kalFrageBox    = kalFrage.querySelector(".kal-frage-box");

const WOCHENTAGE = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
const MONAT_FORMAT = new Intl.DateTimeFormat("de-DE", { month: "long", year: "numeric" });
const MONAT_NAME   = new Intl.DateTimeFormat("de-DE", { month: "long" });
const TAG_FORMAT   = new Intl.DateTimeFormat("de-DE", { weekday: "long", day: "numeric", month: "long" });
const WOCHENTAG_LANG = new Intl.DateTimeFormat("de-DE", { weekday: "long" });
const TAG_MONAT      = new Intl.DateTimeFormat("de-DE", { day: "numeric", month: "long" });
const TAG_MONAT_JAHR = new Intl.DateTimeFormat("de-DE", { day: "numeric", month: "long", year: "numeric" });
const UHR_FORMAT   = new Intl.DateTimeFormat("de-DE", { hour: "2-digit", minute: "2-digit" });

// Schluessel der Sonder-Auswahl "Ueberfaellig" - steht anstelle eines
// ISO-Datums in kalAuswahl, weil Ueberfaelliges ueber viele Tage verstreut
// liegt und sonst in irgendeinem Vormonat verschwinden wuerde.

// Jeder Balken traegt seinen Titel, auch der eintaegige. Vom 20. bis zum
// 21.08.2026 war das anders (TITEL_AB_TAGEN = 2): bei rund 55 px
// Spaltenbreite blieb von einem Titel nur "Finn H..." uebrig, und der Text
// kostete Zellhoehe. Hendriks Entscheidung nach einem Tag damit: ein
// abgeschnittener Name sagt mehr als ein namenloser Farbbalken - im Raster
// steht sonst nur "da ist was", ohne zu verraten, was.

// Gemerkte Ansicht: "liste" (Streifen zu) oder "kalender". EIN Schluessel fuer
// beide Modi - wer den Streifen am Rechner zuklappt, will ihn beim naechsten
// Laden auch nicht sehen, und am Handy gilt dasselbe. Alte Werte ("tag" aus der
// Dreiteilung, "fokus" aus der Zeit mit der Reiterzeile) werden beim Lesen als
// "kalender" verstanden - alles ausser "liste" heisst Kalender.
const ANSICHT_KEY = "kalAnsicht";

// Den Split (Kalender und Heute-Spalte fest neben der Liste), seine ziehbare
// Breite und die Schalter "Kalender anzeigen"/"Heute anzeigen" gibt es seit
// Entwurf D nicht mehr (Etappe 4, 09.12.2026) - ihre gemerkten Werte raeumen
// wir einmal weg.
try { for (const k of ["pcKalender", "pcHeute", "kalBreite"]) localStorage.removeItem(k); }
catch (e) { /* kein Speicher - dann liegt eben nichts da */ }

let kalOffen = false;
let kalJahr = 0;         // angezeigter Monat
let kalMonatNr = 0;      // 0-basiert, wie bei Date
let kalAuswahl = null;   // ISO-Tag oder null (vor dem ersten Zeichnen)

// Wie viele Zeilen (Balken oder ToDo) eine Tageszelle traegt. 0 = noch nicht
// gemessen; gefuellt wird es aus der echten Zellenhoehe, weil die von der
// Bildschirmhoehe und der Zahl der Wochen abhaengt. (Der Name stammt aus der
// Zeit, als nur das Vollbild so zeichnete.)
let vollbildPlaetze = 0;

// Wie viele Balkenspuren jede Woche beim letzten Zeichnen brauchte, und fuer
// welchen Monat das galt. Solange eine Google-Anfrage laeuft, dient das als
// UNTERgrenze: das Raster faellt nicht erst flach zusammen, um gleich darauf
// wieder aufzugehen. Der Monat gehoert dazu, weil ein anderer Monat andere
// Wochen hat - dessen Spurenzahl waere geraten. Gepruefet wird das in
// zeichneRaster selbst und nicht an den drei Stellen, die den Monat setzen:
// eine Stelle kann man nicht vergessen, drei schon.
let spurenVorher = [];
let spurenVorherMonat = "";

// Wohin das Board gescrollt war, bevor der Kalender die Ansicht uebernahm.
// Unterhalb der Split-Grenze wird das Board ausgeblendet, und display:none
// wirft die Scrollposition weg - also merken wir sie selbst.
let listeScroll = 0;

// Liegt gerade ein eigener Verlaufseintrag fuer die Kalenderansicht? Nur
// unterhalb der Split-Grenze - im Split steht ohnehin beides nebeneinander.
let historieEintrag = false;
// Laeuft das Schliessen gerade AUS popstate heraus? Dann darf setzePanel den
// Eintrag nicht noch einmal zuruecknehmen, sonst schiebt sich der Verlauf
// gegenseitig und der Zurueck-Knopf springt zwei Schritte.
let ausPopstate = false;

// ---------- Google-Kalender (nur lesen) ----------
// Die Verbindung haelt der Server (functions/api/google/), die App bekommt
// fertige Termine und kennt kein Google-Token. `moeglich` bleibt false,
// solange im Pages-Projekt keine Zugangsdaten liegen - dann existiert die
// Funktion fuer den Nutzer gar nicht, statt ins Leere zu laufen.
let googleZustand = { moeglich: false, verbunden: false, email: null, schreiben: false, kalender: [], palette: {} };
let googleTermine = [];      // Termine des geladenen Zeitraums
let googleGeladen = null;    // Schluessel aus Monat + eingeschalteten Kalendern
let googleLaedt = false;
let googleFehler = false;
let googleAus = false;       // geklaert: nicht verknuepft / nicht eingerichtet

function ladeMenge(schluessel) {
  try { return new Set(JSON.parse(localStorage.getItem(schluessel) || "[]")); }
  catch (e) { return new Set(); }
}
function speichereMenge(schluessel, menge) {
  try { localStorage.setItem(schluessel, JSON.stringify([...menge])); } catch (e) { /* voller Speicher */ }
}

// Ausgeschaltete Quellen ("liste:<id>" / "gcal:<id>") und alle je gesehenen.
// Zwei Mengen statt einer: ein NEU auftauchender Google-Kalender soll
// ausgeschaltet starten (ausser dem Hauptkalender), eine spaetere eigene
// Entscheidung darf davon aber nie wieder ueberschrieben werden.
// Je Konto (konto.js): welche Google-Kalender aus sind, gehoert zum Konto,
// nicht zum Browser.
const QUELLEN_AUS_KEY = kontoSchluessel("kalQuellenAus");
const QUELLEN_BEKANNT_KEY = kontoSchluessel("kalQuellenBekannt");
let quellenAus = ladeMenge(QUELLEN_AUS_KEY);
let quellenBekannt = ladeMenge(QUELLEN_BEKANNT_KEY);

// Halb getippter Titel im Anlege-Feld. Das Panel zeichnet sich bei jeder
// Aenderung neu; ohne diesen Zwischenspeicher waere der Text dann weg.
let anlegenText = "";
let todoEingabeOffen = false;
// Steht das Quellen-Menue offen? Bewusst NICHT gemerkt: es ist eine
// Einstellung, die man selten anfasst, und offen liegt es ueber dem Raster.
// Dass etwas abgewaehlt ist, sieht man am gefaerbten Trichter im Kopf.
let filterOffen = false;

// Termin-Formular (eigener Dialog): offen ja/nein, welcher Termin (null =
// neuer), auf welchen Tag er sich bezieht, und die Feldwerte. Auch die liegen
// hier und nicht im DOM - der Dialog baut sich bei jeder Aenderung neu auf,
// ein halb ausgefuelltes Formular waere sonst weg.
let formularOffen = false;
let formularTermin = null;   // das Termin-Objekt, null = neuer Termin
let formularTag = null;      // ISO-Tag, auf den sich ein neuer Termin bezieht
let formularFelder = null;

// Schluessel der Kalenderwochen-Spalte im selben Umschalt-Vorrat wie die
// Listen und Kalender - sie ist zwar keine Datenquelle, wird aber genauso
// an- und abgeschaltet und soll sich genauso merken lassen.
const KW_QUELLE = "kw";

function quelleAn(schluessel) { return !quellenAus.has(schluessel); }

// Listen, die NICHT unter Heute und Ueberfaellig erscheinen sollen (Hendrik, 12.12.2026:
// "einstellbar, ob die Liste auch unter Heute und Ueberfaellig angezeigt werden soll").
// Der Schalter sitzt in Einstellungen > Listen und gilt NUR fuer die Heute-Ansicht (Tag,
// Wochenstreifen, Zahlen) und die Ansicht Ueberfaellig - das Kalender-Raster und die
// Tagesspalte im Kalender folgen weiter dem Trichter (quellenAus). Standard: alle Listen an.
// Je Konto und Geraet im localStorage, wie der Trichter (keine Datenbank-Aenderung); Push
// und WhatsApp-Morgenliste kommen vom Server und kennen den Schalter nicht.
const HEUTE_AUS_KEY = kontoSchluessel("listenNichtInHeute");
let listenNichtInHeute = ladeMenge(HEUTE_AUS_KEY);
window.listeInHeute = boardId => !listenNichtInHeute.has(boardId);
window.setzeListeInHeute = function (boardId, an) {
  if (an) listenNichtInHeute.delete(boardId);
  else listenNichtInHeute.add(boardId);
  speichereMenge(HEUTE_AUS_KEY, listenNichtInHeute);
  render();   // Board, Kalender, Heute und die Zahlen der Seitenleiste neu
};

// Google gibt fuer den Hauptkalender die E-MAIL-ADRESSE als Bezeichnung
// heraus; einen Anzeigenamen liefert die Kalender-Schnittstelle nicht mit.
// Der Name aus dem ToDo-Konto steht naeher an dem, was man erwartet - und
// kostet keine zusaetzliche Google-Berechtigung.
function kalenderName(kal) {
  if (!kal) return "";
  if (kal.primaer && typeof eigenerName === "string" && eigenerName.trim()) return eigenerName;
  return kal.name;
}

function schalteQuelle(schluessel) {
  if (quellenAus.has(schluessel)) quellenAus.delete(schluessel);
  else quellenAus.add(schluessel);
  speichereMenge(QUELLEN_AUS_KEY, quellenAus);
  zeichneKalender();
}

// ---------- Daten ----------
// Flache Liste aller offenen ToDos mit Termin, quer ueber alle Listen.
// Erledigte bleiben draussen (der Kalender beantwortet "was kommt noch").
// `nurHeute`: fuer die Heute- und die Ueberfaellig-Ansicht - Listen, die dort abgeschaltet
// sind, fehlen (siehe listenNichtInHeute). Ohne: Kalender, Trichter gilt.
function kalenderTermine(nurHeute) {
  const listenName = {};
  for (const b of listen) listenName[b.id] = b.name;

  const termine = [];
  for (const boardId in daten) {
    if (!quelleAn("liste:" + boardId)) continue;   // Liste im Filter abgewaehlt
    if (nurHeute && listenNichtInHeute.has(boardId)) continue;   // Liste nicht unter Heute/Ueberfaellig
    const d = daten[boardId] || {};
    const bereiche = {};
    for (const c of (d.categories || [])) bereiche[c.id] = c;
    for (const t of (d.todos || [])) {
      if (t.done || !t.due) continue;
      const cat = bereiche[t.categoryId];
      termine.push({
        id: t.id,
        text: t.text,
        due: t.due,
        vorlauf: typeof t.vorlauf === "number" ? t.vorlauf : null,
        boardId,
        boardName: listenName[boardId] || "",
        bereich: (cat && !istOhneBereich(cat.id)) ? cat.name : "",
        farbe: cat ? (cat.farbe || null) : null,
      });
    }
  }
  termine.sort((a, b) => (a.due === b.due ? 0 : (a.due < b.due ? -1 : 1)));
  return termine;
}

// { "2026-08-11": [termin, ...] }
function nachTagen(termine) {
  const tage = {};
  for (const t of termine) (tage[t.due] = tage[t.due] || []).push(t);
  return tage;
}

// Die ToDos, die unter einem Tag stehen. Heute kommt dazu, was bald faellig
// ist (seit 02.11.2026, imVorlauf in app.js): der Termin heisst "bis", man
// kann vorher daran arbeiten. Alles in EINER Liste nach Termin - Hendriks Wahl
// aus zwei Bildern ("Variante A"); was drueckt, zeigt der rote Balken. Andere
// Tage zeigen nur, was an ihnen faellig ist, wie das Raster.
function todosFuerTag(tage, tag, heute) {
  const eigene = tage[tag] || [];
  if (tag !== heute) return eigene;
  const bald = [];
  for (const d of Object.keys(tage).sort()) {
    if (d <= heute) continue;
    for (const t of tage[d]) if (imVorlauf(t)) bald.push(t);
  }
  return eigene.concat(bald);
}

// "heute", "bis morgen", "bis Di 10.11. · noch 8 Tage" - steht in der
// Heute-Ansicht hinter dem Bereich, weil dort Faelliges und Kommendes
// gemischt stehen. Anfang wie an der Karte (terminText in app.js), dazu die Tage.
function bisText(iso) {
  if (iso <= addDaysStr(1)) return terminText(iso, false);
  const jetzt = new Date();
  const heute0 = new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate());
  // round statt floor: an der Zeitumstellung fehlt oder steht eine Stunde zu viel.
  const tage = Math.round((isoAlsDate(iso) - heute0) / 86400000);
  return `${terminText(iso, false)} · noch ${tage} Tage`;
}

function isoTag(jahr, monat, tag) {
  return `${jahr}-${String(monat + 1).padStart(2, "0")}-${String(tag).padStart(2, "0")}`;
}

// Ortszeit-Datum eines Date-Objekts. toISOString() waere hier falsch: das
// rechnet nach UTC um, und ein Termin um 00:30 landete einen Tag zu frueh.
function isoVonDate(d) {
  return isoTag(d.getFullYear(), d.getMonth(), d.getDate());
}

// ---------- Google-Termine holen ----------
// Zeitraum ist der angezeigte Monat samt Vor- und Folgemonat. Die beiden
// Nachbarn haengen beim Wischen schon im Raster (siehe zeichneRaster) - ohne
// ihre Termine glitte ein halb leerer Monat herein, und die Balken klappten
// erst nach dem Loslassen auf. Bis zum 25.09.2026 war es eine Woche Rand.
// Seit 19.10.2026 wieder eine Woche Rand: die Zellen vor dem Ersten und nach
// dem Letzten zeigen die Tage des Nachbarmonats, und auch das Raster des
// Vor- bzw. Folgemonats hat solche Randtage - die liegen noch einen Monat
// weiter draussen. Mehr als sechs Tage sind es nie.
function zeitraumDesMonats() {
  const von = new Date(kalJahr, kalMonatNr - 1, 1 - 7);
  const bis = new Date(kalJahr, kalMonatNr + 2, 7);
  return { von: isoVonDate(von), bis: isoVonDate(bis) };
}

// Neu aufgetauchte Kalender: der Hauptkalender startet AN, alles andere AUS -
// sonst pflastern Feiertage und Geburtstage den Monat gleich beim ersten
// Verknuepfen zu. Einmal gesehene Kalender fasst die Regel nie wieder an.
function merkeNeueKalender(kalender) {
  let neu = false;
  for (const k of kalender) {
    const schluessel = "gcal:" + k.id;
    if (quellenBekannt.has(schluessel)) continue;
    quellenBekannt.add(schluessel);
    if (!k.primaer) quellenAus.add(schluessel);
    neu = true;
  }
  if (neu) {
    speichereMenge(QUELLEN_BEKANNT_KEY, quellenBekannt);
    speichereMenge(QUELLEN_AUS_KEY, quellenAus);
  }
}

// ---------- Zwischenspeicher fuer Google-Termine ----------
// Beim Oeffnen zeichnete der Kalender erst nur die ToDos; trafen die Termine
// ein, bekamen die Wochen ihre Balkenspuren und der ganze Streifen sprang.
// Der letzte Stand liegt deshalb im Browser und wird sofort gezeichnet, die
// Anfrage an Google laeuft parallel und ersetzt ihn still.
// Je Konto (konto.js) - zwei Tabs mit zwei Konten zeigten sonst die Termine
// des jeweils anderen.
const SPEICHER_KEY = kontoSchluessel("kalTermineSpeicher");
const SPEICHER_EINTRAEGE = 6;   // sechs, nicht drei: der erste Abruf eines
// Monats geht OHNE Kalender-IDs raus (die Liste kennt die App da noch
// nicht), der zweite mit - pro Monat entstehen also zwei Eintraege.

// Die Kontoadresse gehoert in den Schluessel: meldet sich am selben Browser
// jemand anderes an, greift dessen Schluessel gar nicht erst auf fremde
// Termine zu. app.js verschachtelt seinen Zwischenspeicher aus demselben
// Grund pro Konto.
function speicherSchluessel(von, ids) {
  return (eigeneEmail || "?") + "|" + von + "|" + ids.join(",");
}

function speicherAlles() {
  try { return JSON.parse(localStorage.getItem(SPEICHER_KEY) || "{}"); }
  catch (e) { return {}; }
}

function speicherLesen(schluessel) {
  return speicherAlles()[schluessel] || null;
}

function speicherSchreiben(schluessel, daten) {
  try {
    const alles = speicherAlles();
    // Neu einsortieren, damit der zuletzt geholte Monat am Ende steht - die
    // Reihenfolge der Schluessel entscheidet, wer beim Aufraeumen faellt.
    delete alles[schluessel];
    alles[schluessel] = daten;
    const namen = Object.keys(alles);
    // Ein voller Monat sind wenige Kilobyte; der Deckel ist Vorsorge gegen
    // unbegrenztes Wachstum, nicht gegen ein akutes Problem.
    for (const k of namen.slice(0, Math.max(0, namen.length - SPEICHER_EINTRAEGE))) {
      delete alles[k];
    }
    localStorage.setItem(SPEICHER_KEY, JSON.stringify(alles));
  } catch (e) { /* voller Speicher - dann eben ohne Zwischenspeicher */ }
}

/* ---------- Termine ohne Netz anlegen ---------- */
// Seit 26.12.2026. Offline gab es bei Terminen gar kein ＋: das Schreibrecht kam
// nur vom Server, und Anlegen ging direkt an Google. Jetzt merkt sich das Geraet
// den Google-Zustand, und neue Termine warten in einer Warteschlange, bis die
// App wieder Netz hat. Ebenso Aenderungen an bestehenden EINZELterminen: wurde
// der Termin inzwischen bei Google geaendert, fragt die App, welche Fassung gilt
// (Hendriks Wahl). Serientermine aendern und jedes Loeschen bei Google brauchen
// weiter Netz. Wartende neue lassen sich aendern und loeschen. Jeder neue traegt seine Google-Kennung schon mit (neueId): kam eine
// Anfrage an und nur die Antwort verloren, legt der zweite Versuch nichts doppelt an.
const ZUSTAND_KEY = kontoSchluessel("kalGoogleZustand");
const WARTE_KEY = kontoSchluessel("terminWarteschlange");
const ANLEGEN_FRIST_MS = 10000;
let termineLiefernNach = false;

function merkeGoogleZustand() {
  try {
    const { verbunden, schreiben, palette, kalender } = googleZustand;
    localStorage.setItem(ZUSTAND_KEY, JSON.stringify({ email: eigeneEmail, verbunden, schreiben, palette, kalender }));
  } catch (e) { /* voller Speicher - dann offline eben ohne ＋ */ }
}

function stelleGoogleZustandHer() {
  if (googleZustand.verbunden) return;
  let z = null;
  try { z = JSON.parse(localStorage.getItem(ZUSTAND_KEY) || "null"); } catch (e) { /* bleibt null */ }
  if (!z || !z.verbunden || z.email !== eigeneEmail) return;
  googleZustand.verbunden = true;
  googleZustand.schreiben = !!z.schreiben;
  googleZustand.palette = z.palette || {};
  googleZustand.kalender = Array.isArray(z.kalender) ? z.kalender : [];
}

function warteAlle() {
  try {
    const liste = JSON.parse(localStorage.getItem(WARTE_KEY) || "[]");
    return Array.isArray(liste) ? liste : [];
  } catch (e) { return []; }
}
// false = nicht gespeichert (voller oder gesperrter Speicher).
function warteSchreiben(liste) {
  try {
    if (liste.length) localStorage.setItem(WARTE_KEY, JSON.stringify(liste));
    else localStorage.removeItem(WARTE_KEY);
    return true;
  } catch (e) { return false; }
}

function neueTerminId() {
  // Google verlangt 5-1024 Zeichen aus a-v und 0-9 - Hex passt.
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, "0")).join("");
}

// Unter welcher Kennung der Kalender den wartenden Eintrag zeigt.
function warteId(e) {
  return e.art === "aendern" ? e.rumpf.id : "offline:" + e.rumpf.neueId;
}
function warteEntfernen(id) {
  warteSchreiben(warteAlle().filter(e => warteId(e) !== id));
}

// Ein wartender Eintrag in der Form, in der Google Termine liefert.
function wartendAlsTermin(e) {
  const r = e.rumpf;
  const kal = googleZustand.kalender.find(x => x.primaer) || googleZustand.kalender[0];
  let ende = `${r.endDatum}T${r.bisZeit}:00`;
  if (r.ganztags) {
    const d = datumAusIso(r.endDatum);
    d.setDate(d.getDate() + 1);   // wie bei Google: erster Tag danach
    ende = isoVonDate(d);
  }
  return {
    id: warteId(e), wartet: e.art === "aendern" ? "aendern" : "neu", serieId: null,
    titel: r.titel, ganztags: r.ganztags,
    start: r.ganztags ? r.startDatum : `${r.startDatum}T${r.vonZeit}:00`, ende,
    colorId: r.farbe || "", farbe: (googleZustand.palette || {})[r.farbe] || (kal && kal.farbe) || null,
    beschreibung: r.notiz, ort: r.ort, kalenderId: kal ? kal.id : "",
    regel: r.regel || "",
  };
}

// Alles, was der Kalender zeigt: von Google geladen plus noch nicht gesendet.
function alleTermine() {
  const wartend = warteAlle().filter(e => e.email === eigeneEmail).map(wartendAlsTermin);
  if (!wartend.length) return googleTermine;
  // Eine wartende Aenderung tritt an die Stelle des Termins von Google.
  const ersetzt = new Set(wartend.map(t => t.id));
  return googleTermine.filter(t => !ersetzt.has(t.id)).concat(wartend);
}

// Kurz, was in einer Fassung steht - fuer die Frage beim Widerspruch.
function terminKurz(t) {
  const tag = iso => FORM_DATUM.format(datumAusIso(iso));
  const f = felderAusTermin(todayStr(), t);
  const zeit = f.ganztags
    ? (f.startDatum === f.endDatum ? tag(f.startDatum) : `${tag(f.startDatum)} – ${tag(f.endDatum)}`)
    : `${tag(f.startDatum)}, ${f.vonZeit}–${f.bisZeit}`;
  return [`„${f.titel}“`, zeit, f.ort, f.notiz && "Notiz: " + f.notiz.slice(0, 80)].filter(Boolean).join(", ");
}

// Steht bei Google schon genau das, was hier wartet? (Die Aenderung kam an,
// nur die Antwort nicht.)
function stehtSchonDa(google, eintrag) {
  const bild = t => {
    const f = felderAusTermin(todayStr(), t);
    return JSON.stringify([f.titel, f.ganztags, f.startDatum, f.endDatum,
      f.ganztags ? "" : f.vonZeit + f.bisZeit, f.farbe, f.notiz, f.ort]);
  };
  return !eintrag.rumpf.regel && bild(google) === bild(wartendAlsTermin(eintrag));
}

async function liefereTermineNach() {
  if (termineLiefernNach || !navigator.onLine) return;
  const offen = warteAlle().filter(e => e.email === eigeneEmail);
  if (!offen.length) return;
  termineLiefernNach = true;
  let erfolg = 0;
  let verworfen = false;
  let absage = "";
  for (const eintrag of offen) {
    const id = warteId(eintrag);
    // Frisch lesen: inzwischen geaendert oder geloescht?
    const e = warteAlle().find(x => warteId(x) === id);
    if (!e) continue;
    let antwort, d;
    try {
      antwort = await fetch("/api/google/termin", {
        method: e.art === "aendern" ? "PUT" : "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(e.art === "aendern" ? { ...e.rumpf, basis: e.basis } : e.rumpf),
        signal: AbortSignal.timeout(ANLEGEN_FRIST_MS),
      });
      d = await antwort.json().catch(() => ({}));
    } catch (f) { break; }   // weiter kein Netz
    if (antwort.ok && d.ok) {
      erfolg++;
      warteEntfernen(id);
    } else if (antwort.status === 401) {
      break;   // abgemeldet - bleibt liegen
    } else if (d.konflikt && d.google) {
      if (stehtSchonDa(d.google, e)) { erfolg++; warteEntfernen(id); continue; }
      const wahl = await frage("Termin auch bei Google geändert",
        `Bei Google: ${terminKurz(d.google)}. Deine Änderung: ${terminKurz(wartendAlsTermin(e))}.`,
        [{ wert: "meine", text: "Meine Version" }, { wert: "google", text: "Google-Version" }]);
      if (wahl === "google") { verworfen = true; warteEntfernen(id); }
      else if (wahl === "meine") {
        // Der jetzige Google-Stand ist ab hier bekannt - noch einmal senden.
        warteSchreiben(warteAlle().map(x => warteId(x) === id ? { ...x, basis: d.google } : x));
        offen.push(e);
      }
      // Abgebrochen: bleibt liegen, die Frage kommt beim naechsten Mal wieder.
    } else if (d.weg) {
      const wahl = await frage(`„${e.rumpf.titel}“ wurde bei Google gelöscht`, "Deine Änderung wartet noch.",
        [{ wert: "neu", text: "Neu anlegen" }, { wert: "weg", text: "Verwerfen", gefahr: true }]);
      if (wahl === "weg") { verworfen = true; warteEntfernen(id); }
      else if (wahl === "neu") {
        const { id: alt, ...rest } = e.rumpf;
        const neu = { email: e.email, rumpf: { ...rest, neueId: neueTerminId() } };
        warteSchreiben(warteAlle().map(x => warteId(x) === id ? neu : x));
        offen.push(neu);
      }
    } else {
      // Nichts wegwerfen: der Termin bleibt sichtbar, aendern geht weiter.
      absage = d.neuVerknuepfen || d.getrennt
        ? "Termine warten – bitte Google in den Einstellungen neu verbinden."
        : `„${e.rumpf.titel}“ ließ sich nicht nachtragen${d.error ? ": " + d.error : "."}`;
    }
  }
  termineLiefernNach = false;
  if (erfolg || verworfen) {
    googleGeladen = null;
    await ladeGoogle();
  }
  zeichneAlles();
  if (absage) snackInfo(absage);
  else if (erfolg) snackInfo(erfolg === 1 ? "1 Termin nachgetragen" : `${erfolg} Termine nachgetragen`);
}

window.addEventListener("online", liefereTermineNach);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") liefereTermineNach();
});

// Beim Abmelden und Konto-/Daten-Loeschen (app.js), wie bei den Gewohnheiten.
window.terminWartendVergessen = function () {
  try { localStorage.removeItem(WARTE_KEY); } catch (e) { /* egal */ }
};

// Von app.js beim Abmelden gerufen, hier beim Trennen und wenn Google den
// Zugriff nicht mehr kennt. Termine eines Kontos, das nicht mehr haengt,
// duerfen nicht liegen bleiben.
window.kalenderSpeicherLeeren = function () {
  try {
    localStorage.removeItem(SPEICHER_KEY);
    localStorage.removeItem(ZUSTAND_KEY);
  } catch (e) { /* dann eben nicht */ }
};

async function ladeGoogle() {
  // Einmal geklaert, dass nichts verknuepft ist: nicht bei jedem Monatswechsel
  // erneut nachfragen. app.js setzt das nach Verbinden/Trennen zurueck.
  if (googleLaedt || googleAus) return;
  // Ohne Netz bleibt das die Grundlage fuers ＋; der Server ueberschreibt es gleich.
  stelleGoogleZustandHer();
  const ids = googleZustand.kalender.filter(k => quelleAn("gcal:" + k.id)).map(k => k.id);
  const { von, bis } = zeitraumDesMonats();
  const schluessel = `${von}|${ids.join(",")}`;
  if (googleGeladen === schluessel) return;

  // Sofort zeichnen, was beim letzten Mal da war. Der Preis ist ein
  // Sekundenbruchteil mit minimal veraltetem Stand - besser als ein Raster,
  // das sich unter einem aufbaut. `moeglich` und `schreiben` kommen bewusst
  // NICHT von hier: ob geschrieben werden darf, entscheidet der Server, und
  // ein gemerktes schreiben:true boete ein Plus an, das in einen 403 liefe.
  const gemerkt = speicherLesen(speicherSchluessel(von, ids));
  // VOR dem Sofort-Zeichnen: das Zeichnen ruft (ueber die Tagesansicht ueber
  // den ToDos) selbst wieder ladeGoogle(), und ohne den Riegel ginge dieselbe
  // Anfrage zweimal hinaus.
  googleLaedt = true;
  if (gemerkt && !googleTermine.length) {
    googleZustand.verbunden = true;
    googleZustand.palette = gemerkt.palette || {};
    if (Array.isArray(gemerkt.kalender)) googleZustand.kalender = gemerkt.kalender;
    googleTermine = Array.isArray(gemerkt.termine) ? gemerkt.termine : [];
    zeichneAlles();
  }

  try {
    const adresse = `/api/google/termine?von=${von}&bis=${bis}`
      + (ids.length ? `&kalender=${encodeURIComponent(ids.join(","))}` : "");
    const antwort = await fetch(adresse);
    if (antwort.ok) {
      const d = await antwort.json();
      googleZustand.moeglich = !!d.moeglich;
      googleZustand.verbunden = !!d.verbunden;
      googleZustand.email = d.email || null;
      googleZustand.schreiben = !!d.schreiben;
      googleZustand.palette = d.palette || {};
      if (Array.isArray(d.kalender)) {
        googleZustand.kalender = d.kalender;
        merkeNeueKalender(d.kalender);
      }
      // Bei einem Fehler bleibt stehen, was schon da ist - in der Regel der
      // gemerkte Stand. Sonst holte ihn der Zwischenspeicher herauf und die
      // Fehlerantwort raeumte ihn im selben Atemzug wieder weg; genau das
      // Springen, gegen das der Speicher gebaut ist.
      if (!d.fehler) googleTermine = Array.isArray(d.termine) ? d.termine : [];
      googleFehler = !!d.fehler;
      googleGeladen = schluessel;
      googleAus = !d.verbunden;
      if (!d.verbunden) { googleTermine = []; googleZustand.kalender = []; }
      // Bei d.fehler wird NICHT geschrieben: eine Fehlermeldung ist kein
      // Terminstand, und der alte bleibt damit brauchbar.
      if (d.verbunden && !d.fehler) {
        speicherSchreiben(speicherSchluessel(von, ids), {
          termine: googleTermine,
          kalender: googleZustand.kalender,
          palette: googleZustand.palette,
        });
      }
      if (d.verbunden && !d.fehler) {
        merkeGoogleZustand();
        // Auch der Weg beim App-Start: Netz ist da, also Wartendes senden.
        if (d.schreiben) setTimeout(liefereTermineNach);
      }
      // Zugriff bei Google widerrufen: der Endpunkt hat die Kontozeile schon
      // geloescht, hier muss der Zwischenspeicher mit.
      if (!d.verbunden) window.kalenderSpeicherLeeren();
    } else {
      // Serverseitiges Problem (z. B. Tabelle google_konten fehlt noch): nicht
      // bei jedem Neuzeichnen erneut dagegenlaufen.
      googleAus = true;
    }
  } catch (e) {
    googleFehler = true;   // offline oder Server weg - ToDos bleiben sichtbar
    // Als erledigt vermerken, sonst ruft das Neuzeichnen gleich darunter
    // ladeGoogle() sofort wieder auf - offline lief das bis zum 09.10.2026 im
    // Kreis (Anfrage scheitert, zeichnen, Anfrage ...). Neu versucht wird,
    // sobald der Browser wieder online meldet (siehe unten).
    googleGeladen = schluessel;
  }
  googleLaedt = false;
  zeichneAlles();
}

// Von app.js, sobald der Server wieder antwortet - auch ohne "online"-Ereignis.
window.kalenderNetzDa = function () {
  if (googleFehler) {
    googleGeladen = null;
    zeichneAlles();
  }
  liefereTermineNach();
};

// Nach einer gescheiterten Anfrage (offline) erst wieder, wenn das Netz da ist.
window.addEventListener("online", () => {
  if (!googleFehler) return;
  googleGeladen = null;
  zeichneAlles();
});

// An welchen Tagen steht ein Termin? Ganztaegige koennen ueber mehrere Tage
// gehen - Google liefert deren Ende als ersten Tag DANACH, deshalb der Tag
// Abzug. Terminierte haengen an ihrem Starttag; ueber Mitternacht laufende
// bleiben bewusst an einem Tag stehen, alles andere waere fuer eine
// Monatsuebersicht mehr Rauschen als Nutzen.
function tageEinesTermins(t) {
  if (!t.ganztags) {
    const d = new Date(t.start);
    return isNaN(d) ? [] : [isoVonDate(d)];
  }
  const start = new Date(t.start + "T00:00:00");
  if (isNaN(start)) return [];
  const endeRoh = t.ende ? new Date(t.ende + "T00:00:00") : null;
  const ende = (endeRoh && !isNaN(endeRoh) && endeRoh > start)
    ? new Date(endeRoh.getTime() - 86400000) : start;
  const tage = [];
  for (const d = new Date(start); d <= ende && tage.length < 62; d.setDate(d.getDate() + 1)) {
    tage.push(isoVonDate(d));
  }
  return tage;
}

// Ein Eintrag je Termin UND Tag, mit dem Wissen, ob der Termin an diesem Tag
// weitergeht: nur damit kann das Raster einen durchgezogenen Balken ueber
// mehrere Tage zeichnen statt an jedem Tag einen einzelnen Punkt.
function termineNachTagen() {
  const tage = {};
  if (!googleZustand.verbunden) return tage;
  for (const t of alleTermine()) {
    if (!quelleAn("gcal:" + t.kalenderId)) continue;
    const spanne = tageEinesTermins(t);
    spanne.forEach((tag, i) => {
      (tage[tag] = tage[tag] || []).push({
        termin: t,
        weiterLinks: i > 0,
        weiterRechts: i < spanne.length - 1,
      });
    });
  }
  // Innerhalb eines Tages: ganztaegige zuerst, dann nach Uhrzeit.
  for (const tag in tage) {
    tage[tag].sort((a, b) => {
      if (a.termin.ganztags !== b.termin.ganztags) return a.termin.ganztags ? -1 : 1;
      return String(a.termin.start) < String(b.termin.start) ? -1 : 1;
    });
  }
  return tage;
}

// Wie viele Balken-Reihen ("Spuren") eine Tageszelle hoechstens zeigt: der
// gemessene Platz der Zelle - abzueglich EINER Zeile.
// Die bleibt der Rest-Anzeige vorbehalten ("+3"): ohne sie fraessen an einem
// vollen Tag die Termine alle Zeilen auf, und die ToDos verschwaenden
// stillschweigend - ein Tag saehe erledigt aus, obwohl noch etwas ansteht.
// Vor der ersten Messung ein grosszuegiger Wert: zu viele Spuren kosten nur
// einen zweiten Zeichendurchgang, zu wenige zeigten beim ersten Bild zu wenig.
// (Bis zum 09.10.2026 galten im gestapelten Streifen fest zwei Spuren - den
// gibt es nicht mehr, das Raster hat ueberall die volle Hoehe.)
function maxSpuren() {
  return Math.max(1, (vollbildPlaetze || 6) - 1);
}

/**
 * Spurenplan fuers Monatsraster.
 *
 * Jeder Termin bekommt EINE Reihe, die er ueber alle seine Tage behaelt.
 * Vorher wurden die Balken je Tag neu einsortiert - kam an einem Tag ein
 * Einzeltermin dazu, rutschte der mehrtaegige in eine andere Reihe oder fiel
 * ganz aus der Anzeige, und die durchgezogene Linie riss auf.
 *
 * Sortiert wird nach LAENGE zuerst: die langen Termine belegen ihre Spur als
 * Erste, an einem vollen Tag weicht also eher ein Einzeltermin unter das "+".
 * Genau so bleibt die Linie garantiert ungebrochen.
 *
 * Liefert { plan, ueberzaehlig }:
 *   plan[iso][spur] = { termin, weiterLinks, weiterRechts } (Luecken = leer)
 *   ueberzaehlig[iso] = Anzahl Termine, die an dem Tag keine Spur bekamen
 */
function baueSpurenplan() {
  const plan = {};
  const ueberzaehlig = {};
  if (!googleZustand.verbunden) return { plan, ueberzaehlig };

  const sichtbar = alleTermine()
    .filter(t => quelleAn("gcal:" + t.kalenderId))
    .map(t => ({ termin: t, tage: tageEinesTermins(t) }))
    .filter(e => e.tage.length);

  sichtbar.sort((a, b) => {
    if (a.tage.length !== b.tage.length) return b.tage.length - a.tage.length;
    if (a.termin.ganztags !== b.termin.ganztags) return a.termin.ganztags ? -1 : 1;
    return String(a.termin.start) < String(b.termin.start) ? -1 : 1;
  });

  const grenze = maxSpuren();
  const belegt = {};   // iso -> Set der schon vergebenen Spuren
  for (const e of sichtbar) {
    let spur = -1;
    for (let s = 0; s < grenze; s++) {
      if (e.tage.every(tag => !(belegt[tag] && belegt[tag].has(s)))) { spur = s; break; }
    }
    if (spur < 0) {
      for (const tag of e.tage) ueberzaehlig[tag] = (ueberzaehlig[tag] || 0) + 1;
      continue;
    }
    e.tage.forEach((tag, i) => {
      (belegt[tag] = belegt[tag] || new Set()).add(spur);
      const reihen = plan[tag] = plan[tag] || [];
      reihen[spur] = {
        termin: e.termin,
        weiterLinks: i > 0,
        weiterRechts: i < e.tage.length - 1,
      };
    });
  }
  return { plan, ueberzaehlig };
}

// Google liefert Farben als "#7986cb". Vor dem Einsetzen in einen style-Wert
// pruefen: alles andere waere fremder Text in unserem CSS.
// Ist der Termin "rot"? Gemeint ist Googles Tomate (colorId 11) - dieselbe
// Farbe, nach der auch die Morgenliste der ToDo-Erinnerung die roten Termine
// auswaehlt. Ueber die colorId, weil der Hexwert je nach Palette variiert
// (#d50000 in der App von Google, #dc2127 aus der Palette-Schnittstelle); der
// Hexwert deckt Termine ab, die ihre Farbe nur ueber den Kalender haben.
// Mandarine (Orange) und Flamingo (Rosa) zaehlen bewusst nicht dazu.
const ROT_HEX = new Set(["#d50000", "#dc2127"]);
function istRot(termin) {
  return termin.colorId === "11" || ROT_HEX.has(String(termin.farbe || "").toLowerCase());
}

function farbWert(hex) {
  return /^#[0-9a-f]{3,8}$/i.test(String(hex || "")) ? hex : null;
}

function zeitLabel(t) {
  if (t.ganztags) return "Ganztägig";
  const start = new Date(t.start);
  if (isNaN(start)) return "";
  const ende = t.ende ? new Date(t.ende) : null;
  const von = UHR_FORMAT.format(start);
  if (!ende || isNaN(ende)) return von;
  const bis = UHR_FORMAT.format(ende);
  return bis === von ? von : `${von} – ${bis}`;
}

// ---------- Zeichnen ----------
function zeichneKalender() {
  const todos = kalenderTermine();
  const tage = nachTagen(todos);
  const tageTermine = termineNachTagen();
  const heute = todayStr();

  // Monat und Jahr getrennt (seit 18.11.2026, iOS-Look): am PC "November 2026"
  // mit grauem Jahr, am Handy gross nur "November" - das Jahr darueber wollte
  // Hendrik dort nicht. Ein Tipp auf den Namen oeffnet die Monats-/Jahreswahl.
  const monatDatum = new Date(kalJahr, kalMonatNr, 1);
  kalMonatName.innerHTML = `<span class="kal-monat-m">${MONAT_NAME.format(monatDatum)}</span> <span class="kal-monat-j">${kalJahr}</span>`;
  kalMonatName.setAttribute("aria-label", MONAT_FORMAT.format(monatDatum));

  // Ueberfaellig-Chip: nur wenn es welche gibt. Zaehlt AUSSCHLIESSLICH ToDos -
  // ein vergangener Google-Termin ist nicht "ueberfaellig", den kann man nicht
  // nachholen.
  const ueberfaellige = todos.filter(t => t.due < heute);
  zeichneFilter();
  zeichneWahl();
  // Das Raster arbeitet mit dem Spurenplan (feste Reihen), die Tagesliste mit
  // der zeitlichen Sortierung - zwei verschiedene Fragen an dieselben Daten.
  zeichneRaster(tage, baueSpurenplan(), heute);
  // Die Liste im Panel gab es nur in der Heute-Spalte (bis Entwurf D).
  kalTagesliste.replaceChildren();
  zeichneTagKarte(tage, tageTermine, ueberfaellige, heute);
  zeichneHeuteSpalte();
  window.zeichneGeschafft?.();   // "Heute geschafft" unter dem Tag (geschafft.js)
  // Die Tagesansicht ueber den ToDos folgt dem gewaehlten Tag (iPad, kleinere
  // Fenster) - eigene Funktion, weil sie auch bei zugeklapptem Kalender
  // gezeichnet wird.
  zeichneTagOben();

  // Der Zelleninhalt haengt an der Zellenhoehe. Direkt hier
  // nachmessen, nicht per requestAnimationFrame: clientHeight erzwingt den
  // Umbruch selbst, ein eventueller zweiter Durchgang laeuft dadurch noch vor
  // dem Zeichnen (kein Aufblitzen) - und in einem Hintergrund-Tab, wo rAF gar
  // nicht feuert, bliebe die Messung sonst liegen.
  messeVollbild();

  // Laeuft nebenher und zeichnet bei neuen Daten selbst noch einmal; ist der
  // Zeitraum schon geladen (oder gar kein Google verknuepft), kostet der
  // Aufruf nichts.
  ladeGoogle();
}

// Neu zeichnen, was gerade zu sehen ist: bei offenem Kalender alles, bei
// zugeklapptem nur die Tagesansicht ueber den ToDos. Fuer Wege, die von beiden
// Stellen aus angestossen werden koennen (Anlegen, Termin-Formular, Google).
function zeichneAlles() {
  if (kalOffen) zeichneKalender();
  else zeichneTagOben();
}

/* ---------- Tagesansicht ueber den ToDos ---------- */
/*
 * Seit 09.10.2026: ueberall, wo es keine eigene Heute-Spalte gibt (Handy,
 * iPad, Fenster unter 1380 px), steht der Tag ueber den ToDos. Bei offenem
 * Kalender zeigt er den dort gewaehlten Tag, bei zugeklapptem immer heute -
 * ein anderer Tag ohne sichtbaren Kalender daneben waere ein Raetsel. Am
 * Rechner ab 1380 px gibt es ihn nicht: dort steht die Heute-Spalte im Panel,
 * und mit dem Kalender geht auch sie (Hendriks Wahl: Handy und iPad ja,
 * Rechner nein).
 *
 * Gezeichnet wird mit derselben zeichneTagesliste() wie Heute-Spalte und
 * Tages-Karte - Abhaken, Ueberfaelliges, ＋ToDo und ＋Termin kommen damit
 * von selbst mit.
 *
 * Einklappbar am Kopf (Hendriks Wahl gegen einen Schalter in den
 * Einstellungen), gemerkt pro Geraet. Zugeklappt bleibt eine Zeile mit Datum
 * und Anzahl, damit man auch dann sieht, ob etwas ansteht.
 */
const tagObenEl = document.getElementById("tagOben");
const TAG_OBEN_ZU_KEY = "tagObenZu";
let tagObenZu = false;
try { tagObenZu = localStorage.getItem(TAG_OBEN_ZU_KEY) === "1"; }
catch (e) { /* kein Speicher - dann eben aufgeklappt */ }

function zeichneTagOben() {
  if (!tagObenEl) return;
  // Nur ohne Heute-Spalte, nur wenn das Board zu sehen ist (am Handy liegt es
  // bei offenem Kalender gar nicht im Dokumentfluss) und erst mit einer Liste.
  // Entwurf D (seit 09.12.2026, ansichten.js): am Handy steht der Tag nur im
  // Reiter "Heute", im Reiter "ToDos" nicht.
  const zeigen = !kalOffen && !!aktiveListe
    && !window.dVerbirgtTagOben?.();
  tagObenEl.hidden = !zeigen;
  // Trenner zu den Bereichen darunter, mit dem Namen der Liste.
  const trenner = document.getElementById("listenTrenner");
  if (trenner) {
    trenner.hidden = !zeigen;
    const meta = listen.find(b => b.id === aktiveListe);
    document.getElementById("listenTrennerName").textContent = meta ? meta.name : "";
  }
  if (!zeigen) {
    tagObenEl.replaceChildren();
    window.fokusOben?.(false);
    window.dNachTagOben?.();
    return;
  }

  const heute = todayStr();
  // Ohne offenen Kalender heute - ausser am Handy im Reiter "Heute" ist im
  // Wochenstreifen ein anderer Tag gewaehlt (Entwurf D, ansichten.js).
  const tag = kalOffen && kalAuswahl ? kalAuswahl : (window.dTagWahl?.() || heute);
  if (!kalOffen) {
    // Google laedt den angezeigten Monat - den des gezeigten Tages. Beim
    // naechsten Oeffnen springt der Kalender ohnehin auf heute (frischOeffnen).
    const [j, m] = tag.split("-").map(Number);
    kalJahr = j;
    kalMonatNr = m - 1;
    // Auch die Auswahl: ein Termin oeffnet mit kalAuswahl als seinem Tag
    // (baueTerminZeile), und die stuende sonst noch auf dem zuletzt im
    // Kalender angetippten.
    kalAuswahl = tag;
    ladeGoogle();
  }

  const todos = kalenderTermine(true);
  const tage = nachTagen(todos);
  const tageTermine = termineNachTagen();
  const ueberfaellige = todos.filter(t => t.due < heute);
  zeichneTagesliste(tage, tageTermine, ueberfaellige, heute, tagObenEl, false, tag, true);
  // Startkarte (start.js, seit 20.12.2026): die drei grossen Knoepfe, solange noch
  // ein ToDo, der Kalender oder eine Gewohnheit fehlt - ganz oben unter Heute.
  if (tag === heute) window.startkarteEinsetzen?.(tagObenEl);
  // Die Gewohnheiten gehoeren ans Ende der Kachel (#fokOben, fokus.js). Das
  // Zeichnen oben hat das Ziel geleert und sie dabei hinausgeworfen - darum werden
  // sie hier jedes Mal neu hineingereicht. Nur bei "heute": ihre Haken gelten immer
  // fuer heute, unter einem anderen Tag im Wochenstreifen waere ein Haken
  // irrefuehrend (Hendrik, 18.12.2026). Mit false raeumt fokus.js den Abschnitt weg.
  window.fokusOben?.(tag === heute, tagObenEl);
  window.dNachTagOben?.();

  // Im Reiter "Heute" (Entwurf D) ist der Tag der ganze Inhalt - zuklappen
  // gibt es dort nicht, der Kopf ist ausgeblendet.
  const zu = tagObenZu && !window.dHandy?.();
  const kopf = tagObenEl.querySelector(".kal-liste-kopf");
  tagObenEl.classList.toggle("zu", zu);
  if (!kopf) return;
  kopf.setAttribute("role", "button");
  kopf.tabIndex = 0;
  kopf.setAttribute("aria-expanded", String(!zu));
  kopf.title = zu ? "Tag aufklappen" : "Tag zuklappen";
  if (zu) {
    // Zugeklappt sagt die Zusammenfassung alles; ein ＋ oeffnete eine Zeile,
    // die man nicht sieht.
    kopf.querySelector(".kal-kopf-plus")?.remove();
    const summe = document.createElement("span");
    summe.className = "tag-oben-summe";
    summe.textContent = tagObenSumme(todosFuerTag(tage, tag, heute).length
      + (tag === heute ? ueberfaellige.length : 0), (tageTermine[tag] || []).length);
    if (summe.textContent) kopf.appendChild(summe);
  }
  const pfeil = document.createElement("span");
  pfeil.className = "tag-oben-pfeil";
  pfeil.setAttribute("aria-hidden", "true");
  pfeil.textContent = "▾";
  kopf.appendChild(pfeil);
}

// Nur, was da IST: ohne faellige ToDos kein "nichts fällig" (Hendrik, 10.10.:
// weglassen), ohne Termine kein "keine Termine". Ist beides leer, bleibt nur
// das Datum.
function tagObenSumme(todos, termine) {
  const teile = [];
  if (todos) teile.push(todos === 1 ? "1 ToDo" : `${todos} ToDos`);
  if (termine) teile.push(termine === 1 ? "1 Termin" : `${termine} Termine`);
  return teile.length ? "· " + teile.join(", ") : "";
}

function schalteTagOben() {
  tagObenZu = !tagObenZu;
  try { localStorage.setItem(TAG_OBEN_ZU_KEY, tagObenZu ? "1" : "0"); }
  catch (e) { /* voller Speicher - dann eben ungemerkt */ }
  zeichneTagOben();
  // Neu gezeichnet heisst neuer Kopf - der Fokus soll dort bleiben, wo die
  // Tastatur gerade war.
  tagObenEl.querySelector(".kal-liste-kopf")?.focus();
}

// Einmal am Container statt an jedem neu gezeichneten Kopf.
if (tagObenEl) {
  // Knoepfe IM Kopf (das ＋ im ruhigen Zustand) klappen nicht mit.
  tagObenEl.addEventListener("click", e => {
    if (e.target.closest("button")) return;
    if (e.target.closest(".kal-liste-kopf")) schalteTagOben();
  });
  tagObenEl.addEventListener("keydown", e => {
    if (e.target.closest("button")) return;
    if ((e.key === "Enter" || e.key === " ") && e.target.closest(".kal-liste-kopf")) {
      e.preventDefault();
      schalteTagOben();
    }
  });
}

/* ---------- Zellenhoehe messen ---------- */
// Hoehe einer Zeile im Raster: 15px Balken bzw. ToDo-Zeile plus 1px Luecke
// (siehe .kal-balken / .kal-tag-todo im CSS).
const ZEILE_HOCH = 16;
// Riegel gegen ein Hin und Her: waehrend des Nachlaufs wird nicht neu gemessen.
let messLauf = false;

/**
 * Wie viele Zeilen traegt eine Tageszelle? (Der Funktionsname stammt aus der
 * Zeit, als nur das Vollbild so zeichnete; seit 09.10.2026 hat das Raster
 * ueberall die volle Hoehe.)
 *
 * Gemessen statt geraten: die Zellenhoehe haengt am Bildschirm und daran, ob
 * der Monat vier, fuenf oder sechs Wochenzeilen hat. Ein fester Wert waere auf
 * dem einen Geraet zu knapp und auf dem anderen halb leer.
 *
 * Aendert sich der Wert, wird EINMAL neu gezeichnet; der zweite Durchgang
 * misst denselben Wert und bricht ab. Die Zellenhoehe haengt dank
 * grid-auto-rows: 1fr nicht am Inhalt, ein Hin und Her kann also gar nicht
 * entstehen - der Zaehler ist nur der Riegel davor, falls das CSS eines Tages
 * doch anders aussieht.
 */
function messeVollbild() {
  if (!kalOffen || messLauf) return;
  setzeLeistenPlatz();
  const zelle = kalRaster.querySelector(".kal-tag");
  // Ohne Hoehe (das Raster ist ausgeblendet, weil Gewohnheiten oder Timer
  // vorn stehen) gibt es nichts zu messen - es kaeme ein einziger Platz heraus.
  if (!zelle || !zelle.clientHeight) return;
  const zahl = zelle.querySelector(".kal-zahl");
  // Zellenhoehe minus Tageszahl, Innenabstand oben und der 3px Fuss des
  // Balken-/ToDo-Stapels.
  const frei = zelle.clientHeight - ((zahl && zahl.offsetHeight) || 14) - 5 - 3;
  const plaetze = Math.max(1, Math.floor(frei / ZEILE_HOCH));
  if (plaetze === vollbildPlaetze) return;
  vollbildPlaetze = plaetze;
  messLauf = true;
  try { zeichneKalender(); } finally { messLauf = false; }
}

// Das Kalender-Vollbild (⤢ bzw. senkrechter Wisch ueber dem Raster) ist am
// 09.10.2026 entfallen: das Raster hat seitdem in jedem Aufbau die volle
// Hoehe, ein Vollbild haette nur noch die Heute-Spalte weggeraeumt.

// Am Handy liegt die untere Leiste ueber dem Panel. Wie viel sie verdeckt, haengt
// am Geraeterand (Home-Strich) - deshalb gemessen statt geraten, sonst ist die
// letzte Woche abgeschnitten.
function setzeLeistenPlatz() {
  const leiste = document.querySelector(".fusszeile.unten:not([hidden])");
  if (!istKlein() || !leiste) { kalPanel.style.paddingBottom = ""; return; }
  const verdeckt = kalPanel.getBoundingClientRect().bottom - leiste.getBoundingClientRect().top;
  kalPanel.style.paddingBottom = Math.max(0, Math.ceil(verdeckt)) + "px";
}

// Eine Zeile je Quelle: ToDo-Listen zuerst, dann die Google-Kalender.
// Erscheint erst ab zwei Quellen - bei einer Liste ohne Google gibt es nichts
// zu filtern und das Panel bleibt so schlicht wie vorher.
//
// Seit 24.09.2026 ein Menue unter dem Trichter. Vorher schob sich eine
// Pillenreihe zwischen Kopf und Wochentage und drueckte das Raster nach unten.
function zeichneFilter() {
  const quellen = listen.map(b => ({
    schluessel: "liste:" + b.id, name: b.name, art: "liste",
  }));
  if (googleZustand.verbunden) {
    for (const k of googleZustand.kalender) {
      quellen.push({ schluessel: "gcal:" + k.id, farbe: farbWert(k.farbe), art: "gcal",
        name: k.primaer ? "Google Kalender" : kalenderName(k) });
    }
  }
  // Die Kalenderwoche steht am Ende: sie ist eine Anzeige-Einstellung, keine
  // Datenquelle - und sie ist immer da, auch ohne Google.
  quellen.push({ schluessel: KW_QUELLE, name: "Kalenderwochen", art: "kw" });

  // Bei nur einer Quelle gibt es nichts zu waehlen - dann faellt auch der
  // Trichter im Kopf weg.
  const gibtsWas = quellen.length >= 2;
  // Ist irgendetwas abgewaehlt? Dann faerbt sich der Trichter, sonst wuesste
  // man bei zugeklapptem Filter nicht, warum im Raster etwas fehlt.
  const etwasAus = quellen.some(q => !quelleAn(q.schluessel));
  kalFilterKnopf.hidden = !gibtsWas;
  kalFilterKnopf.classList.toggle("aktiv", etwasAus);
  kalFilterKnopf.classList.toggle("offen", filterOffen);
  kalFilterKnopf.setAttribute("aria-expanded", String(filterOffen && gibtsWas));

  const zeigen = gibtsWas && filterOffen;
  kalFilter.hidden = !zeigen;
  kalFilter.innerHTML = "";
  if (!zeigen) return;

  for (const q of quellen) {
    const an = quelleAn(q.schluessel);
    const zeile = document.createElement("button");
    zeile.type = "button";
    zeile.className = "kal-filter-zeile" + (an ? "" : " aus");
    zeile.setAttribute("role", "menuitemcheckbox");
    zeile.setAttribute("aria-checked", String(an));
    zeile.addEventListener("click", () => schalteQuelle(q.schluessel));

    // Dieselben zwei Formen wie im Raster: Punkt fuer eine ToDo-Liste,
    // Balken fuer einen Google-Kalender. Die KW-Zeile traegt keine Marke -
    // sie schaltet keine Eintraege, sondern eine Spalte. Der leere Platzhalter
    // haelt die Namen trotzdem auf einer Linie.
    const marke = document.createElement("span");
    if (q.art === "kw") marke.className = "kal-filter-leer";
    else {
      if (q.art === "gcal") {
        // Kalender-Symbol in der Kalenderfarbe - so ist er von den Listen zu unterscheiden.
        marke.className = "kal-filter-gcal";
        marke.appendChild(formSymbol("kalender"));
        if (q.farbe) marke.style.color = q.farbe;
      } else marke.className = "kal-punkt";
    }
    zeile.appendChild(marke);

    const name = document.createElement("span");
    name.className = "kal-filter-name";
    name.textContent = q.name;
    zeile.appendChild(name);

    const haken = document.createElement("span");
    haken.className = "kal-filter-haken";
    haken.setAttribute("aria-hidden", "true");
    haken.textContent = an ? "✓" : "";
    zeile.appendChild(haken);
    kalFilter.appendChild(zeile);
  }
  setzeFilterPosition();
}

// Seit 19.12.2026 stehen ‹ › Trichter Heute am PC direkt hinter dem Monatsnamen
// (Hendrik) statt am rechten Rand; das Menue haengt weiter rechtsbuendig unter dem
// Trichter, also muss es mit. Am Handy (<= 560 px) sitzen die Knoepfe weiter rechts,
// dort reicht die CSS-Regel (right: 0).
function setzeFilterPosition() {
  if (kalFilter.hidden) return;
  if (window.innerWidth <= 560) { kalFilter.style.left = ""; kalFilter.style.right = ""; return; }
  const rechts = kalFilterKnopf.offsetLeft + kalFilterKnopf.offsetWidth;
  kalFilter.style.right = "auto";
  kalFilter.style.left = Math.max(0, rechts - kalFilter.offsetWidth) + "px";
}
window.addEventListener("resize", () => { if (filterOffen) setzeFilterPosition(); });

/**
 * Kalenderwoche nach ISO 8601 (in Deutschland die uebliche Zaehlung):
 * Woche 1 ist die Woche mit dem ersten Donnerstag des Jahres, die Woche
 * beginnt am Montag.
 *
 * Selbst gerechnet statt aus einem abonnierten Google-Kalender gelesen: die
 * Zahl steht damit immer da - offline, ohne Google-Verknuepfung und ohne von
 * der Beschriftung eines fremden Kalenders abzuhaengen.
 *
 * Der Umweg ueber den DONNERSTAG derselben Woche erledigt den Jahreswechsel:
 * er liegt immer in dem Jahr, zu dem die Woche zaehlt.
 */
function kalenderwoche(datum) {
  const d = new Date(datum.getFullYear(), datum.getMonth(), datum.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + 3);
  const ersterDonnerstag = new Date(d.getFullYear(), 0, 4);
  ersterDonnerstag.setDate(ersterDonnerstag.getDate() - ((ersterDonnerstag.getDay() + 6) % 7) + 3);
  return 1 + Math.round((d - ersterDonnerstag) / (7 * 24 * 60 * 60 * 1000));
}

/* ---------- Monat und Jahr direkt waehlen ---------- */
/**
 * Eigener Dialog mit zwei Walzen: Monat links, Jahr rechts. Was in der Mitte
 * einrastet, gilt sofort - der Kalender dahinter zieht mit, geschlossen wird
 * ueber ✕ oder einen Tipp daneben.
 *
 * Frueher war das ein Block, der sich zwischen Kopfzeile und Raster schob -
 * er zog Raster und Tagesliste nach unten, am Handy bis aus dem Bild heraus.
 * Ein Dialog legt sich darueber und laesst den Kalender stehen, wo er ist.
 *
 * Davor stand hier ein Kachelraster mit Jahres-Pfeilen und einem
 * Zwei-Schritt-Weg (erst Jahr blaettern, dann Monat tippen). Das Rad braucht
 * dafuer nur eine Geste, und lange Monatsnamen passen wieder hinein - im
 * Raster mussten sie auf drei Buchstaben gekuerzt werden.
 */
const MONATE = ["Januar", "Februar", "März", "April", "Mai", "Juni",
                "Juli", "August", "September", "Oktober", "November", "Dezember"];
let wahlOffen = false;
// Entwurfsstand des Rades. Gedreht wird zunaechst nur hier - erst "Übernehmen"
// traegt es in den Kalender. Vorher sprang der Kalender bei jedem
// Vorbeidrehen mit, und wer sich verdrehte, kam nur durch erneutes Drehen
// wieder zurueck: Schliessen war dann keine Rueckname mehr, sondern nur noch
// das Ende einer schon vollzogenen Aenderung.
let wahlJahr = null;
let wahlMonat = null;
// Steht das Rad schon im DOM? Ein Einrasten laesst den Kalender neu zeichnen,
// und der ruft zeichneWahl() mit - ohne dieses Flag baute sich das Rad dabei
// selbst neu auf, verloere seine Scrollposition und loeste damit das naechste
// Scroll-Ereignis aus. Eine Schleife, die man nicht mehr anhalten kann.
let radGebaut = false;
// Zeilenhoehe der Walzen in px. Gehoert zu --rad-zeile in style.css - die
// Rechnung "welcher Wert steht in der Mitte" haengt an genau dieser Zahl.
const RAD_ZEILE = 40;
// Wie weit die Jahreswalze reicht. Termine liegen praktisch nie weiter weg;
// wer doch dorthin will, blaettert mit den Pfeilen im Kopf des Kalenders.
const JAHR_ZURUECK = 5;
const JAHR_VOR = 10;

function schalteWahl() {
  wahlOffen = !wahlOffen;
  // Beim Aufklappen faengt der Entwurf da an, wo der Kalender gerade steht.
  if (wahlOffen) { wahlJahr = kalJahr; wahlMonat = kalMonatNr; }
  zeichneWahl();
}

// Am Rechner haengt die Wahl direkt unter dem Monatsnamen (Hendrik,
// 12.12.2026), am Handy fuellt sie wie bisher den Bildschirm mittig. Die
// Stelle wird bei jedem Oeffnen neu gemessen: der Kalender sitzt je nach
// Fensterbreite und Seitenleiste woanders.
function setzeWahlPosition() {
  if (window.innerWidth <= 560) {
    kalWahl.style.removeProperty("--wahl-x");
    kalWahl.style.removeProperty("--wahl-y");
    return;
  }
  const r = kalMonatName.getBoundingClientRect();
  const breite = Math.min(420, window.innerWidth - 24);
  const x = Math.max(12, Math.min(r.left, window.innerWidth - breite - 12));
  kalWahl.style.setProperty("--wahl-x", Math.round(x) + "px");
  kalWahl.style.setProperty("--wahl-y", Math.round(r.bottom + 6) + "px");
}

function schliesseWahl() {
  if (!wahlOffen) return;
  wahlOffen = false;
  zeichneWahl();
}

function jahrBereich() {
  const jetzt = new Date().getFullYear();
  let von = jetzt - JAHR_ZURUECK, bis = jetzt + JAHR_VOR;
  // Wer ueber die Pfeile weit hinausgeblaettert hat, soll sein Jahr im Rad
  // trotzdem wiederfinden.
  if (kalJahr < von) von = kalJahr;
  if (kalJahr > bis) bis = kalJahr;
  const jahre = [];
  for (let j = von; j <= bis; j++) jahre.push(j);
  return jahre;
}

/**
 * Eine Walze: eine scrollbare Spalte, in der immer ein Wert in der Mitte
 * einrastet (scroll-snap). Ober- und unterhalb steht Luft von zwei Zeilen,
 * sonst kaeme der erste und letzte Wert nie in die Mitte.
 *
 * Gerechnet wird beim Anhalten, nicht bei jedem Scroll-Ereignis: waehrend des
 * Schwungs stuende sonst jeder durchlaufende Monat kurz im Kalender.
 */
function baueWalze(werte, aktiv, beiWahl) {
  const spalte = document.createElement("div");
  spalte.className = "kal-rad-spalte";

  const luft = () => {
    const d = document.createElement("div");
    d.className = "kal-rad-luft";
    return d;
  };
  spalte.appendChild(luft());

  werte.forEach((w, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "kal-rad-wert" + (i === aktiv ? " gewaehlt" : "");
    b.textContent = w.text;
    b.dataset.radIndex = String(i);
    // Ein Tipp uebernimmt SOFORT und scrollt zusaetzlich hin. Nur zu scrollen
    // und auf das Einrasten zu warten waere elegantere Theorie: klickt jemand
    // den Wert an, der schon in der Mitte steht, bewegt sich nichts - und ohne
    // Scroll-Ereignis passierte dann auch nichts. Der Scroll-Handler unten
    // rechnet dasselbe Ergebnis noch einmal aus, das schadet nicht.
    b.addEventListener("click", () => {
      markiereWalze(spalte, i);
      beiWahl(werte[i].wert);
      spalte.scrollTo({ top: i * RAD_ZEILE, behavior: "smooth" });
    });
    spalte.appendChild(b);
  });

  spalte.appendChild(luft());

  let ruhe = null;
  spalte.addEventListener("scroll", () => {
    clearTimeout(ruhe);
    ruhe = setTimeout(() => {
      const i = Math.max(0, Math.min(werte.length - 1,
        Math.round(spalte.scrollTop / RAD_ZEILE)));
      markiereWalze(spalte, i);
      beiWahl(werte[i].wert);
    }, 120);
  });

  // Die Startposition kann hier noch nicht gesetzt werden: die Spalte haengt
  // noch nicht im Dokument, hat also keine Hoehe - und scrollTop bliebe still
  // auf 0. Sie wird deshalb gemerkt und nach dem Einhaengen gesetzt.
  spalte.dataset.radStart = String(aktiv);
  return spalte;
}

function markiereWalze(spalte, index) {
  for (const b of spalte.querySelectorAll(".kal-rad-wert")) {
    b.classList.toggle("gewaehlt", Number(b.dataset.radIndex) === index);
  }
}

// "Uebernehmen" der Monatswahl - unten und als ✓ oben (seit 19.11.2026).
// Werte sichern: schliesseWahl() zeichnet neu, und zeigeMonat() setzt
// kalJahr/kalMonatNr - der Entwurf soll dabei nicht unter der Hand
// ueberschrieben werden.
function uebernimmWahl() {
  const j = wahlJahr, m = wahlMonat;
  schliesseWahl();
  zeigeMonat(j, m);
}

function zeichneWahl() {
  kalWahl.hidden = !wahlOffen;
  kalMonatName.classList.toggle("offen", wahlOffen);
  if (!wahlOffen) {
    kalWahlBox.replaceChildren();
    radGebaut = false;
    return;
  }
  setzeWahlPosition();
  // Steht das Rad schon, gilt: Finger weg. Der Nutzer scrollt gerade darin.
  if (radGebaut) return;
  radGebaut = true;
  kalWahlBox.replaceChildren();

  // Kopf wie alle Blaetter (seit 19.11.2026): am Finger ✕ und ✓ oben, mit
  // Maus nur der Titel, "Abbrechen | Uebernehmen" unten rechts.
  const k = blattKopf({ titel: "Monat wählen", zu: schliesseWahl, ok: () => uebernimmWahl(), okText: "Übernehmen" });
  k.kopf.classList.add("kal-popup-kopf");
  // Was gerade gewaehlt IST, in Worten. Die Markierung im Rad allein reichte
  // nicht: sie zeigt zwei Walzen getrennt, und welche Kombination daraus
  // gilt, musste man sich zusammenreimen.
  const stand = document.createElement("span");
  stand.className = "kal-wahl-stand";
  k.titel.appendChild(stand);
  kalWahlBox.appendChild(k.kopf);

  const rad = document.createElement("div");
  rad.className = "kal-rad";

  // Das Fenster liegt UEBER den Walzen und zeigt, welche Zeile gilt. Als
  // eigenes Element, weil es sich nicht mitscrollen darf.
  const fenster = document.createElement("div");
  fenster.className = "kal-rad-fenster";
  rad.appendChild(fenster);

  rad.appendChild(baueWalze(
    MONATE.map((name, i) => ({ text: name, wert: i })),
    wahlMonat,
    monat => { wahlMonat = monat; zeigeWahlStand(); }));

  const jahre = jahrBereich();
  rad.appendChild(baueWalze(
    jahre.map(j => ({ text: String(j), wert: j })),
    jahre.indexOf(wahlJahr),
    jahr => { wahlJahr = jahr; zeigeWahlStand(); }));

  kalWahlBox.appendChild(rad);

  const fuss = document.createElement("div");
  fuss.className = "kal-wahl-fuss knopfreihe blatt-fuss";
  const abbrechen = document.createElement("button");
  abbrechen.type = "button";
  abbrechen.className = "btn";
  abbrechen.textContent = "Abbrechen";
  abbrechen.addEventListener("click", schliesseWahl);
  fuss.appendChild(abbrechen);
  const ok = document.createElement("button");
  ok.type = "button";
  ok.className = "btn primary";
  ok.textContent = "Übernehmen";
  ok.addEventListener("click", uebernimmWahl);
  fuss.appendChild(ok);
  kalWahlBox.appendChild(fuss);

  zeigeWahlStand();

  // Jetzt steht das Rad im Dokument und hat Hoehe - erst hier laesst sich der
  // gewaehlte Wert in die Mitte schieben. Ohne Animation: das Rad soll beim
  // Aufklappen dastehen, nicht erst hinfahren.
  for (const spalte of rad.querySelectorAll(".kal-rad-spalte")) {
    spalte.scrollTop = Number(spalte.dataset.radStart) * RAD_ZEILE;
  }
}

// Nur diese eine Zeile nachziehen, nicht das ganze Rad: das steht mitten im
// Scrollen und darf sich nicht unter dem Finger neu aufbauen.
function zeigeWahlStand() {
  const el = kalWahlBox.querySelector(".kal-wahl-stand");
  if (el) el.textContent = `${MONATE[wahlMonat]} ${wahlJahr}`;
}

// Drei Monate auf einem Streifen: der angezeigte in der Mitte (#kalRaster),
// links und rechts seine Nachbarn. Die haengen beim Wischen schon dran und
// gleiten mit dem Finger herein, wie im Samsung Kalender. Bis zum 25.09.2026
// folgte das Raster dem Finger nur gedaempft und sprang beim Loslassen um -
// Hendrik: "nicht fluessig und etwas kantig".
function zeichneRaster(tage, spuren, heute) {
  const kwAn = quelleAn(KW_QUELLE);
  kalWochentage.classList.toggle("ohne-kw", !kwAn);

  kalWochentage.innerHTML = "";
  // Erste Spalte gehoert der Kalenderwoche - im Kopf nur ein leises "KW".
  if (kwAn) {
    const kwKopf = document.createElement("span");
    kwKopf.className = "kal-kw kal-kw-kopf";
    kwKopf.textContent = "KW";
    kalWochentage.appendChild(kwKopf);
  }
  for (const w of WOCHENTAGE) {
    const zelle = document.createElement("span");
    zelle.textContent = w;
    kalWochentage.appendChild(zelle);
  }

  for (const raster of kalRasterAlle) {
    const schritt = Number(raster.dataset.schritt);
    const erster = new Date(kalJahr, kalMonatNr + schritt, 1);
    fuelleRaster(raster, erster.getFullYear(), erster.getMonth(), schritt === 0,
                 tage, spuren, heute, kwAn);
  }
}

// Ein Monat in ein Raster. `mitte` ist der angezeigte - nur er merkt sich die
// Spurenzahl als Untergrenze fuers Nachladen und bestimmt die Hoehe der Bahn.
function fuelleRaster(raster, jahr, monat, mitte, tage, spuren, heute, kwAn) {
  const { plan, ueberzaehlig } = spuren;
  raster.classList.toggle("ohne-kw", !kwAn);
  raster.innerHTML = "";
  // getDay() zaehlt ab Sonntag, das Raster beginnt aber am Montag.
  const ersterWochentag = (new Date(jahr, monat, 1).getDay() + 6) % 7;
  const tageImMonat = new Date(jahr, monat + 1, 0).getDate();
  const wocheVon = tag => Math.floor((ersterWochentag + tag - 1) / 7);
  const zeilen = Math.ceil((ersterWochentag + tageImMonat) / 7);
  // Tagesnummern ausserhalb von 1 bis tageImMonat sind die Randtage der
  // ersten und letzten Zeile (0, -1, ... bzw. tageImMonat + 1, ...): Date
  // rechnet sie in den Nachbarmonat um. nachbarVon: -1 Vormonat, 1 Folgemonat,
  // 0 gehoert zu diesem Monat.
  const isoVon = tag => isoVonDate(new Date(jahr, monat, tag));
  const nachbarVon = tag => (tag < 1 ? -1 : tag > tageImMonat ? 1 : 0);

  // Wie viele Spuren jede WOCHE braucht. Je Woche gerechnet, nicht je Tag:
  // innerhalb einer Zeile muessen die Balken derselben Spur auf gleicher Hoehe
  // liegen, sonst versetzt sich die Linie von Tag zu Tag. Ruhige Wochen
  // bleiben dafuer flach. Die Randtage zaehlen mit: die Zeile ueber dem
  // Monatswechsel steht in beiden Monaten da und muss in beiden gleich hoch sein.
  const spurenJeWoche = [];
  for (let tag = 1 - ersterWochentag; tag <= zeilen * 7 - ersterWochentag; tag++) {
    const reihen = plan[isoVon(tag)] || [];
    const w = wocheVon(tag);
    spurenJeWoche[w] = Math.max(spurenJeWoche[w] || 0, reihen.length);
  }

  // Solange fuer diesen Monat noch keine frische Antwort da ist, mindestens so
  // hoch bleiben wie beim letzten Zeichnen. Nicht nur waehrend googleLaedt:
  // das erste Zeichnen passiert VOR der Anfrage, und genau dort faellt das
  // Raster sonst flach zusammen.
  // Nur fuer den angezeigten Monat: die Nachbarn liegen beim Zeichnen ausser
  // Sicht, und fuer sie gibt es keinen vorherigen Stand.
  if (mitte) {
    const monatSchluessel = jahr + "-" + monat;
    if ((googleLaedt || !googleGeladen) && spurenVorherMonat === monatSchluessel) {
      const bis = Math.max(spurenJeWoche.length, spurenVorher.length);
      for (let w = 0; w < bis; w++) {
        spurenJeWoche[w] = Math.max(spurenJeWoche[w] || 0, spurenVorher[w] || 0);
      }
    }
    spurenVorher = spurenJeWoche.slice();
    spurenVorherMonat = monatSchluessel;
  }

  // Die Zeilen teilen sich die Hoehe des Rasters (grid-auto-rows im CSS). Eine
  // Mindesthoehe je Zeile (--kal-zeilen) brauchte nur der gestapelte Streifen,
  // den es seit 09.10.2026 nicht mehr gibt.
  for (let zeile = 0; zeile < zeilen; zeile++) {
    // Wochenzahl aus dem Montag der Zeile - der darf ruhig im Vor- oder
    // Folgemonat liegen, Date rechnet das von selbst um.
    if (kwAn) {
      const kw = document.createElement("span");
      kw.className = "kal-kw";
      kw.textContent = String(kalenderwoche(new Date(jahr, monat, zeile * 7 - ersterWochentag + 1)));
      raster.appendChild(kw);
    }

    for (let spalte = 0; spalte < 7; spalte++) {
      const tag = zeile * 7 + spalte - ersterWochentag + 1;
      // Vor dem Monatsersten und nach dem Letzten stehen die Tage der
      // Nachbarmonate, blass (seit 19.10.2026, Hendriks Wunsch: so sieht man,
      // ob dort noch Platz ist). Bis dahin blieben die Zellen LEER, weil ein
      // Tag ohne Eintraege frei aussieht und das nur stimmen darf, wenn es
      // stimmt - deshalb tragen die Randtage ihre Termine und ToDos genauso
      // und zeitraumDesMonats() holt sie mit.
      raster.appendChild(baueTagesZelle(tag, spalte, {
        tage, plan, ueberzaehlig, spurenJeWoche, wocheVon, heute, isoVon, nachbarVon,
      }));
    }
  }
}

function baueTagesZelle(tag, spalte, ctx) {
  const { tage, plan, ueberzaehlig, spurenJeWoche, wocheVon, heute, isoVon, nachbarVon } = ctx;
  const iso = isoVon(tag);
  const nachbar = nachbarVon(tag);
  const todosDesTages = tage[iso] || [];
  const reihen = plan[iso] || [];
  const termineImRaster = reihen.filter(Boolean).length;
  const zelle = document.createElement("button");
  zelle.type = "button";
  zelle.className = "kal-tag";
  zelle.dataset.tag = iso;
  // Randtag eines Nachbarmonats: blass gezeichnet (siehe .kal-tag.nachbar),
  // ein Tipp blaettert in dessen Monat (siehe der Klick auf kalRaster).
  if (nachbar) {
    zelle.classList.add("nachbar");
    zelle.dataset.nachbar = String(nachbar);
  }
  if (iso === heute) zelle.classList.add("heute");
  if (iso === kalAuswahl) zelle.classList.add("gewaehlt");
  // Wochen als Streifen (seit 01.12.2026 abends, Hendriks Wahl D): Anfang und
  // Ende der Zeile bekommen die Rundung, Sa/So einen leisen Ton. Vergangene
  // Tage blasser zu zeichnen hat Hendrik am selben Abend wieder abgelehnt
  // ("dass die Vergangenheit ausgegraut ist") - nicht wieder einbauen.
  if (spalte === 0) zelle.classList.add("w-anfang");
  if (spalte === 6) zelle.classList.add("w-ende");
  if (spalte >= 5) zelle.classList.add("wochenende");
  // Rot faerbt nur faelliges ToDo-Datum, nie ein vergangener Termin. HEUTE
  // zaehlt mit: was heute drankommt, ist genauso dringend wie Liegengebliebenes
  // - die Regel im Raster ist damit schlicht "rot = da liegt was an".
  if (todosDesTages.length && iso <= heute) zelle.classList.add("faellig");

  const zahl = document.createElement("span");
  zahl.className = "kal-zahl";
  // Aus dem Datum, nicht aus `tag`: bei einem Randtag ist `tag` 0, -1 ... bzw.
  // groesser als der Monat lang ist.
  zahl.textContent = String(Number(iso.slice(8, 10)));
  zelle.appendChild(zahl);

  // Die Punktreihe unter der Tageszahl (ein Punkt je ToDo, "+" ab vier) ist
  // am 09.10.2026 entfallen: sie stand nur im gestapelten Streifen, ueberall
  // sonst tragen die Zellen ihre ToDos im Klartext (siehe unten).

  // Ein mehrtaegiger Termin bekommt EINEN Balken am Anfang seines Abschnitts
  // in dieser Zeile, der ueber alle seine Tage reicht und den Titel EINMAL
  // traegt - wie im Papierkalender. Technisch ueber die Breite (siehe
  // --spanne im CSS): der Balken laeuft aus seiner Zelle heraus ueber die
  // folgenden. Die decken ihre Spur mit einem unsichtbaren Platzhalter ab,
  // damit die Reihenhoehe stimmt und nichts doppelt gezeichnet wird.
  const stapel = document.createElement("span");
  stapel.className = "kal-balken-stapel";
  for (let s = 0; s < (spurenJeWoche[wocheVon(tag)] || 0); s++) {
    const eintrag = reihen[s];
    const balken = document.createElement("span");

    // Leere Spur oder Fortsetzung eines Balkens, der links begonnen hat.
    // An der Grenze zwischen Randtagen und Monat reisst der Balken ab und
    // beginnt neu: die Randtage sind blass, der Balken ragt ueber seine
    // Zelle hinaus und wuerde sonst auch ueber den Tagen des Monats blass.
    const fortsetzung = eintrag && eintrag.weiterLinks && spalte > 0
      && nachbarVon(tag - 1) === nachbar;
    if (!eintrag || fortsetzung) {
      balken.className = "kal-balken kal-balken-luecke";
      stapel.appendChild(balken);
      continue;
    }

    // Wie viele Tage reicht der Abschnitt in DIESER Zeile noch?
    let spanne = 1;
    while (spalte + spanne <= 6 && nachbarVon(tag + spanne) === nachbar) {
      const naechste = plan[isoVon(tag + spanne)] || [];
      if (!naechste[s] || naechste[s].termin.id !== eintrag.termin.id) break;
      spanne++;
    }

    // Weiter nach rechts, wenn die Zeile oder der Abschnitt (Randtage/Monat) endet.
    const endetVorTermin = spalte + spanne > 6 || nachbarVon(tag + spanne) !== nachbar;
    balken.className = "kal-balken"
      + (eintrag.weiterLinks ? " weiter-links" : "")
      + (eintrag.weiterRechts && endetVorTermin ? " weiter-rechts" : "")
      // Serientermine bleiben im Raster als Text stehen, ohne Farbflaeche
      // (seit 19.10.2026): taegliche und woechentliche Serien fuellten sonst
      // jede Zelle und uebertoenten die Einzeltermine. Siehe .kal-balken.serie.
      // Ausnahme: rote Serien (Tomate) bleiben volle Chips - Rot heisst bei
      // Hendrik "wichtig", das soll auch eine Serie nicht verstecken.
      + (eintrag.termin.serieId && !istRot(eintrag.termin) ? " serie" : "")
      + (eintrag.termin.wartet ? " wartet" : "")
      + (spanne > 1 ? " breit" : "");
    balken.style.setProperty("--spanne", String(spanne));
    // Getoent statt satt (seit 09.10.2026): heller Grund, farbige Kante,
    // dunkle Schrift - alles aus dieser einen Farbe, gemischt im CSS (siehe
    // .kal-balken). Ohne Farbe bleibt es beim Grau aus dem CSS.
    const farbe = farbWert(eintrag.termin.farbe);
    if (farbe) balken.style.setProperty("--balken-farbe", farbe);
    // title und aria-label zusaetzlich zum sichtbaren Text: der ist bei
    // schmalen Spalten abgeschnitten, hier steht er vollstaendig.
    balken.title = eintrag.termin.titel + (eintrag.termin.wartet ? " – wartet auf Netz" : "");
    balken.setAttribute("aria-label", balken.title);
    const text = document.createElement("span");
    text.className = "kal-balken-text";
    text.textContent = eintrag.termin.titel;
    balken.appendChild(text);
    stapel.appendChild(balken);
  }
  zelle.appendChild(stapel);

  // Die ToDos stehen im Klartext unter den Terminen. Wie viele hineinpassen,
  // sagt die gemessene Zellenhoehe abzueglich der Balken, die diese WOCHE
  // braucht (je Woche, nicht je Tag - sonst staende jeder Tag auf anderer
  // Hoehe).
  if (todosDesTages.length || ueberzaehlig[iso]) {
    const frei = Math.max(0, (vollbildPlaetze || 0) - (spurenJeWoche[wocheVon(tag)] || 0));
    // Termine, die schon im Raster keine Spur mehr bekommen haben, zaehlen in
    // dieselbe Restzahl - es geht um die Frage "was steht hier noch?", nicht
    // um die Herkunft.
    const restTermine = ueberzaehlig[iso] || 0;
    // Passt nicht alles, geht der letzte Platz an die "+n"-Zeile: lieber eine
    // ehrliche Restzahl als eine stillschweigend abgeschnittene Liste.
    const passtAlles = !restTermine && todosDesTages.length <= frei;
    const zeige = passtAlles ? todosDesTages.length : Math.max(0, frei - 1);
    const rest = todosDesTages.length - zeige + restTermine;

    const liste = document.createElement("span");
    liste.className = "kal-tag-todos";
    for (const t of todosDesTages.slice(0, zeige)) {
      const zeile = document.createElement("span");
      zeile.className = "kal-tag-todo";
      const punkt = document.createElement("span");
      punkt.className = "kal-punkt" + (t.farbe ? " farbe-" + t.farbe : "");
      zeile.appendChild(punkt);
      const text = document.createElement("span");
      text.className = "kal-tag-todo-text";
      text.textContent = t.text;
      zeile.appendChild(text);
      liste.appendChild(zeile);
    }
    if (rest > 0 && frei > 0) {
      const mehr = document.createElement("span");
      mehr.className = "kal-tag-mehr";
      mehr.textContent = "+" + rest;
      liste.appendChild(mehr);
    }
    zelle.appendChild(liste);
  }

  const termineGesamt = termineImRaster + (ueberzaehlig[iso] || 0);
  if (todosDesTages.length || termineGesamt) {
    const teile = [];
    if (todosDesTages.length) teile.push(todosDesTages.length === 1 ? "1 ToDo" : `${todosDesTages.length} ToDos`);
    if (termineGesamt) teile.push(termineGesamt === 1 ? "1 Termin" : `${termineGesamt} Termine`);
    zelle.title = teile.join(", ");
  }
  return zelle;
}

// Ueberschrift eines Tages in der Tagesliste (seit 19.11.2026 abends): gross
// der Name - "Heute", "Morgen", "Gestern", sonst der Wochentag -, dezent
// daneben das Datum. Hendrik: an anderen Tagen stand das Datum gross da, mit
// dem Monat oben im Kalender also zweimal fett; und gestern/morgen sollten
// heissen wie heute. Bei Heute/Morgen/Gestern bleibt das volle Datum klein
// dabei, sonst "16. November" (mit Jahr, wenn es nicht das laufende ist).
function tagesUeberschrift(tag, heute) {
  const [j, m, t] = tag.split("-").map(Number);
  const d = new Date(j, m - 1, t);
  const [hj, hm, ht] = heute.split("-").map(Number);
  const nah = {
    [heute]: "Heute",
    [isoVonDate(new Date(hj, hm - 1, ht + 1))]: "Morgen",
    [isoVonDate(new Date(hj, hm - 1, ht - 1))]: "Gestern",
  }[tag];
  if (nah) return { gross: nah, klein: TAG_FORMAT.format(d) };
  return { gross: WOCHENTAG_LANG.format(d), klein: (j === hj ? TAG_MONAT : TAG_MONAT_JAHR).format(d) };
}

// Schreibt den Inhalt eines Tages nach `ziel`: am Rechner in die Tagesliste
// neben dem Raster, am Handy in die Tages-Karte (`karte`). Die Karte hat ihren
// eigenen Kopf und unten das runde Plus fuer Termine - Tagestitel und das ＋
// an den Terminen entfallen dort, sonst gaebe es den Weg zweimal. Das ＋ an
// den ToDos bleibt: seit 25.09.2026 ist es in der Karte DER Weg zum ToDo.
//
// `tag` ist der gezeigte Tag (die Nachbarkarten zeigen Vor- und Folgetag),
// `aktiv` nur beim bedienbaren: die Nachbarn bekommen keine Anlege-Zeile.
// Steht in irgendeiner Liste (auch einer geteilten) mindestens ein ToDo, erledigt oder
// nicht? Dieselbe Frage stellt die Startkarte (start.js) fuer "ToDo anlegen".
function gibtEsIrgendeinToDo() {
  return Object.values(daten).some(d => d && Array.isArray(d.todos) && d.todos.length);
}

/* ---------- Vorbeie Termine unter Heute ein- und ausblenden ---------- */
// Startet zu; gilt, solange die App offen ist.
let vorbeiOffen = false;
function baueVorbeiSchalter(anzahl) {
  const knopf = document.createElement("button");
  knopf.type = "button";
  knopf.className = "tag-vorbei";
  knopf.setAttribute("aria-expanded", String(vorbeiOffen));
  knopf.textContent = `${anzahl} ${anzahl === 1 ? "Termin" : "Termine"} vorbei ${vorbeiOffen ? "⌄" : "›"}`;
  knopf.addEventListener("click", () => { vorbeiOffen = !vorbeiOffen; zeichneAlles(); });
  return knopf;
}

/* ---------- Ueberfaelliges verschieben (seit 26.12.2026) ---------- */
function verschiebeFaellige(eintraege, datum) {
  const alt = [];
  const setze = (liste) => {
    const boards = new Set();
    for (const [boardId, id, due] of liste) {
      const t = daten[boardId] && findTodo(id, daten[boardId]);
      if (!t) continue;
      t.due = due;
      boards.add(boardId);
    }
    render();
    boards.forEach(b => save(b));
  };
  const neu = [];
  for (const e of eintraege) {
    const t = daten[e.boardId] && findTodo(e.id, daten[e.boardId]);
    if (!t) continue;
    alt.push([e.boardId, e.id, t.due]);
    neu.push([e.boardId, e.id, datum]);
  }
  if (!neu.length) return;
  setze(neu);
  const wohin = datum === todayStr() ? "auf heute" : datum === addDaysStr(1) ? "auf morgen" : "auf " + datumOhneJahr(datum);
  const was = neu.length === 1 ? `„${eintraege[0].text}“` : `${neu.length} ToDos`;
  showUndo(`${was} ${wohin} verschoben`, () => setze(alt));
}

function verschiebeKnopf(text, aktion) {
  const k = document.createElement("button");
  k.type = "button";
  k.className = "schieb-knopf";
  k.textContent = text;
  if (aktion) k.addEventListener("click", aktion);
  return k;
}

function baueVerschieben(t) {
  const leiste = document.createElement("div");
  leiste.className = "schieb";
  leiste.append(
    verschiebeKnopf("Heute", () => verschiebeFaellige([t], todayStr())),
    verschiebeKnopf("Morgen", () => verschiebeFaellige([t], addDaysStr(1))));
  // Das Datumsfeld liegt unsichtbar UEBER dem Knopf: so oeffnet auch das iPhone
  // den Kalender zuverlaessig.
  const huelle = document.createElement("span");
  huelle.className = "schieb-datum";
  const feld = document.createElement("input");
  feld.type = "date";
  feld.min = todayStr();
  feld.setAttribute("aria-label", "Neues Datum");
  feld.addEventListener("click", () => { try { feld.showPicker?.(); } catch (e) { /* oeffnet selbst */ } });
  feld.addEventListener("change", () => { if (feld.value) verschiebeFaellige([t], feld.value); });
  huelle.append(verschiebeKnopf("Datum …"), feld);
  leiste.appendChild(huelle);
  return leiste;
}

function zeichneTagesliste(tage, tageTermine, ueberfaellige, heute,
                           ziel = kalTagesliste, karte = false, tag = kalAuswahl, aktiv = true) {
  ziel.innerHTML = "";

  // Der Tag ueber den ToDos (#tagOben) - NICHT die Tagesspalte im Kalender und
  // nicht die Tages-Karte. Nur dort gelten die Neuerungen vom 19.12.2026:
  // Ueberfaelliges rot mit "gestern", "Als Nächstes" und die Termine anderer
  // Tage ohne weisse Karte, leerer Tag als graue Ueberschrift.
  const inHeute = ziel === tagObenEl;
  // Unter Heute kommt "Als Naechstes" ganz ans Ende, hinter alles von heute.
  let zumSchluss = [];

  let titel;
  let todosDesTages;
  let termineDesTages = [];
  if (tag) {
    const [j, m, t] = tag.split("-").map(Number);
    titel = TAG_FORMAT.format(new Date(j, m - 1, t));
    todosDesTages = todosFuerTag(tage, tag, heute);
    termineDesTages = tageTermine[tag] || [];
  } else {
    // Sollte nicht vorkommen (jedes Oeffnen waehlt heute), aber ein leerer
    // Bereich ist die ehrlichere Antwort als eine erfundene.
    titel = "";
    todosDesTages = [];
  }

  // Das ＋ an den ToDos: oeffnet die Anlege-Zeile fuer diesen Tag.
  const todoPlus = aktiveListe && aktiv
    ? () => {
        todoEingabeOffen = true;
        zeichneAlles();
        // Direkt ins Feld: am Handy geht damit die Tastatur gleich mit auf.
        const feld = ziel.querySelector(".kal-anlegen-feld");
        if (feld) feld.focus();
      } : null;

  // Ruhig (seit 10.10.2026): ist nichts faellig, gibt es keinen eigenen
  // ToDo-Abschnitt, nur das ＋ rechts in der Datumszeile. Hendrik: die
  // Tagesansicht soll dann "nicht so präsent" sein und weniger Platz nehmen -
  // die Termine bleiben dabei, wie sie sind. Einen Tag lang stand dort noch
  // ein leises "· nichts fällig"; in der schmalen Heute-Spalte brach die Zeile
  // damit dreifach um (Hendrik: "sieht richtig schlecht aus") - nicht wieder
  // einbauen. (Seit 19.12.2026 gilt das nur noch fuer andere Tage als heute:
  // Hendrik will es unter Heute ausdruecklich, kurz in einer Zeile - siehe
  // "Heute nichts fällig" weiter unten.)
  // Nicht in der Tages-Karte am Handy (dort ist das ＋ an "ToDos" DER Weg zum
  // Anlegen) und nicht, solange die Anlege-Zeile offen ist: die gehoert in den
  // ToDo-Abschnitt.
  const ruhig = !karte && !!tag && !todosDesTages.length
    && !(tag === heute && ueberfaellige.length)
    && !(aktiv && todoEingabeOffen);

  if (titel && !karte) {
    const kopf = document.createElement("h3");
    kopf.className = "kal-liste-kopf";
    // Seit 18.11.2026 (iOS-Look): heute steht "Heute" gross als Titel, das
    // Datum klein daneben - statt Datum plus Chip "heute". Seit 19.11.2026
    // abends jeder Tag so (tagesUeberschrift): Morgen, Gestern, sonst der
    // Wochentag gross, das Datum dezent.
    const { gross, klein } = tagesUeberschrift(tag, heute);
    const kopfTitel = document.createElement("span");
    kopfTitel.className = "kal-liste-titel";
    kopfTitel.textContent = gross;
    kopf.appendChild(kopfTitel);
    if (tag === heute) kopf.classList.add("ist-heute");
    const datum = document.createElement("span");
    datum.className = "kal-liste-datum";
    datum.textContent = klein;
    kopf.appendChild(datum);
    if (ruhig && todoPlus) {
      const plus = document.createElement("button");
      plus.type = "button";
      plus.className = "kal-gruppe-plus kal-kopf-plus";
      plus.textContent = "＋";
      plus.title = "ToDo für diesen Tag anlegen";
      plus.setAttribute("aria-label", "ToDo für diesen Tag anlegen");
      plus.addEventListener("click", todoPlus);
      kopf.appendChild(plus);
    }
    ziel.appendChild(kopf);
  }

  // Ein gewaehlter Tag hat feste Abschnitte, jeder mit eigener Ueberschrift -
  // der ToDo-Abschnitt auch dann, wenn er leer ist. Ausnahme seit 10.10.2026:
  // im ruhigen Zustand (siehe `ruhig` oben) steht nur das ＋ in der
  // Datumszeile, und der Abschnitt entfaellt. In der Tages-Karte am Handy
  // bleibt er immer.
  if (tag) {
    // Faelliges ist ROT - Ueberschrift und Zeilenrand. Das ist die Regel aus
    // dem Raster ("rot = da liegt was an"), hier zu Ende gefuehrt: wer den
    // Streifen aufmacht, soll sehen, was drueckt, ohne erst zu lesen.
    const faelligHeute = tag === heute;

    const terminePlus = !karte && googleZustand.verbunden && googleZustand.schreiben
      ? () => oeffneTerminFormular(tag, null) : null;

    // Zeitleiste (seit 18.12.2026, Entwurf C, Hendriks Wahl): HEUTE kennt die
    // Uhrzeit. Termine stehen als senkrechte Linie ganz oben, Vorbeies blass,
    // eine rote Jetzt-Linie, beschriftete Luecken ("1½ Std frei"), beim
    // laufenden Termin Restzeit + Fortschrittsbalken (aus Entwurf B). Darunter
    // "Als Nächstes": der erste Termin des naechsten Tages mit Terminen.
    // Hendrik schaut tagsueber immer wieder rein - darum zuerst der Tag, dann
    // die ToDos. Nur mit Google. Seit 25.12.2026 unter Heute UND in der Tages-Karte
    // am Handy fuer jeden Tag, vergangene eingeschlossen; dort stehen Ganztaegige
    // getrennt darueber (baueGanztags), die Zeitleiste traegt nur Uhrzeiten.
    // Die Spalte im Kalender am Rechner bleibt, wie sie war.
    const getrennt = karte || inHeute;
    const zeitleiste = googleZustand.verbunden && (getrennt
      ? termineDesTages.length > 0 || (inHeute && tag === heute)
      : tag === heute);
    // Gar nichts los (Handy, unter Heute): eine ruhige Zeile statt zweier leerer
    // Abschnitte (Hendrik, 25.12.2026).
    const frei = ruhig && inHeute && istKlein() && googleZustand.verbunden && !termineDesTages.length;
    // Dasselbe in der Tageskarte des Kalenders am Handy: nur "Frei".
    const karteFrei = karte && istKlein() && googleZustand.verbunden && !termineDesTages.length
      && !todosDesTages.length && !(tag === heute && ueberfaellige.length) && !(aktiv && todoEingabeOffen);
    if (karteFrei) {
      const kopf = baueGruppenKopf("Frei", null, null, false, "");
      kopf.classList.add("karte-frei");
      ziel.appendChild(kopf);
    }
    // Am Handy stehen leere Abschnitte gar nicht da (Hendrik, 25.12.2026): ohne
    // ToDos keine ToDo-Ueberschrift, ohne Termine keine Termin-Ueberschrift.
    const handy = (karte || inHeute) && istKlein();
    const ohneToDos = handy && !todosDesTages.length && !(aktiv && todoEingabeOffen);
    const ohneTermine = handy && googleZustand.verbunden && !termineDesTages.length;
    // ToDos, die weiter unten bei "Als Naechstes" stehen (nicht doppelt zeigen).
    let untenGezeigt = new Set();
    // Unter Heute verschwinden vorbeie Termine ganz (seit 26.12.2026). Endet der
    // naechste, wird neu gezeichnet (aktualisiereZeitleisten).
    const jetzt = Date.now();
    const heuteUnten = inHeute && tag === heute;
    const ende = t => t.ende ? new Date(t.ende).getTime() : new Date(t.start).getTime() + 3600000;
    const vorbei = t => heuteUnten && !t.ganztags && ende(t) <= jetzt;
    const offeneEnden = !heuteUnten ? [] : termineDesTages.map(e => e.termin)
      .filter(t => !t.ganztags && ende(t) > jetzt).map(ende);
    if (inHeute) ziel._neuAb = offeneEnden.length ? Math.min(...offeneEnden) : null;
    if (frei && !zeitleiste) {
      const kopf = baueGruppenKopf("Frei", null, null, false, "");
      kopf.classList.add("leer-kopf");
      ziel.appendChild(kopf);
    }
    if (zeitleiste) {
      let termine = termineDesTages.map(e => e.termin);
      const anzahlVorbei = termine.filter(vorbei).length;
      const alleTermineHeute = termine.filter(t => !t.ganztags);
      termine = termine.filter(t => !vorbei(t));
      if (getrennt) {
        const ganz = termine.filter(t => t.ganztags);
        termine = termine.filter(t => !t.ganztags);
        if (ganz.length) ziel.appendChild(baueGanztags(ganz, tag));
        // Ohne Uhrzeiten keine Ueberschrift - ausser am grossen Bildschirm, wo
        // ihr ＋ der Weg zum neuen Termin ist.
        if (termine.length || heuteUnten || (terminePlus && !istKlein())) {
          ziel.appendChild(baueGruppenKopf(heuteUnten ? "Heute" : "Tagesplan", terminePlus, "Termin", false, "",
            termine.length || null));
          if (heuteUnten && !termine.length) {
            // Gar nichts mehr offen (seit 26.12.2026): auch kein ToDo heute faellig
            // oder ueberfaellig, keine Gewohnheit offen - dann sagt die Zeile das.
            const nichtsMehr = !ueberfaellige.length && !(tage[heute] || []).length
              && window.fokusOffen?.() === 0;
            const zeile = document.createElement("p");
            zeile.className = "keine-termine" + (nichtsMehr || anzahlVorbei ? " geschafft-ja" : "")
              + (nichtsMehr ? " nichts-mehr" : "");
            zeile.textContent = nichtsMehr ? "Nichts mehr zu tun"
              : anzahlVorbei ? "Keine Termine mehr" : "Keine Termine";
            ziel.appendChild(zeile);
          }
          if (anzahlVorbei) ziel.appendChild(baueVorbeiSchalter(anzahlVorbei));
          // Aufgeklappt stehen die Vorbeien blass mit in der Zeitleiste.
          const leiste = anzahlVorbei && vorbeiOffen ? alleTermineHeute : termine;
          if (leiste.length) ziel.appendChild(baueZeitleiste(leiste, tag));
        }
      } else {
        ziel.appendChild(baueGruppenKopf("Termine", terminePlus, "Termin", false, "", termine.length));
        if (termine.length) ziel.appendChild(baueZeitleiste(termine, tag));
        else ziel.appendChild(baueLeerZeile("Keine Termine."));
      }
      const naechstes = tag === heute && !karte
        ? baueAlsNaechstes(tageTermine, heute, inHeute, false, inHeute ? tage : null) : null;
      if (naechstes) {
        untenGezeigt = naechstes.gezeigt;
        // Steht heute noch ein Termin an, tritt "Als Naechstes" zurueck.
        if (offeneEnden.length) naechstes[0].classList.add("zurueck");
        if (inHeute) zumSchluss = naechstes; else ziel.append(...naechstes);
      }
    }

    // Liegengebliebenes gehoert an den Anfang des heutigen Tages: es ist
    // faellig, nur eben schon laenger. Bis zum 13.08.2026 lag es allein hinter
    // einem ⚠-Chip ueber dem Raster - wer nur auf "heute" schaute, sah es also
    // nie. Der Chip ist raus, seit es hier steht: derselbe Inhalt zweimal,
    // und die 41 px fehlten dem Tagesbereich. An anderen Tagen hat es nichts
    // zu suchen, dort ist es weder faellig noch entstanden.
    if (faelligHeute && ueberfaellige.length) {
      const kopf = baueGruppenKopf(
        "Überfällig", null, null, false, "", ueberfaellige.length);
      // Unter Heute (seit 19.12.2026, Hendriks Wahl A): Titel, Zahl und Zeitangabe
      // rot, sonst nichts - keine Flaeche, kein Balken (der ist seit 17.12. weg).
      if (inHeute) kopf.classList.add("ueberfaellig");
      ziel.appendChild(kopf);
      for (const t of ueberfaellige) {
        ziel.appendChild(baueEintrag(t, true, true, false, inHeute));
        if (inHeute) ziel.appendChild(baueVerschieben(t));
      }
      if (inHeute && ueberfaellige.length > 1) {
        const alle = document.createElement("div");
        alle.className = "schieb schieb-alle";
        alle.appendChild(verschiebeKnopf("Alle auf heute", () => verschiebeFaellige(ueberfaellige, todayStr())));
        ziel.appendChild(alle);
      }
    }

    const oben = todosDesTages.filter(t => !untenGezeigt.has(t));
    if (!ruhig && !karteFrei && !ohneToDos && (oben.length || !untenGezeigt.size)) {
      // Rot ist heute, was auch auf dem Board rot ist (isUrgent: bis morgen) -
      // das Kommende darunter bleibt ruhig, auch die Ueberschrift, solange
      // nur Kommendes dasteht.
      ziel.appendChild(baueGruppenKopf("ToDos", todoPlus,
        "ToDo", false, "", oben.length));
      if (aktiv && todoEingabeOffen && aktiveListe) ziel.appendChild(baueAnlegeZeile(tag));
      for (const t of oben) {
        ziel.appendChild(baueEintrag(t, false, faelligHeute && isUrgent(t.due), faelligHeute));
      }
      if (!oben.length) ziel.appendChild(baueLeerZeile("Nichts fällig.", "kal-leer-todos"));
    }

    // Nichts fällig (seit 19.12.2026, Hendriks Fassung B): unter Heute steht dann
    // "Heute nichts fällig" als graue Ueberschrift, darunter in einer Karte das
    // naechste ToDo mit Datum. Gibt es keins, steht nur die Ueberschrift. Das
    // hebt die Regel vom 10.10. auf ("nichts fällig" nicht wieder einbauen - es
    // brach in der schmalen Spalte dreifach um); Hendrik wollte es ausdruecklich,
    // jetzt kurz in einer Zeile. Andere Tage bleiben im ruhigen Zustand ohne
    // ToDo-Abschnitt.
    // Gibt es noch gar kein ToDo (neues Konto), ist "nichts fällig" selbstverstaendlich
    // und steht nicht da (Hendrik, 20.12.2026) - dort zeigt die Startkarte den Weg.
    if (ruhig && !handy && inHeute && faelligHeute && gibtEsIrgendeinToDo()) {
      const kopf = baueGruppenKopf("Heute nichts fällig", null, null, false, "");
      kopf.classList.add("leer-kopf");
      ziel.appendChild(kopf);
      const naechst = naechstesToDo(tage, heute);
      if (naechst) {
        const etikett = document.createElement("div");
        etikett.className = "kal-naechstes-etikett";
        etikett.textContent = "Nächstes ToDo";
        ziel.append(etikett, baueEintrag(naechst, true, false));
      }
    }

    // Termine stehen unter den ToDos: der Streifen beantwortet zuerst "was
    // muss ich heute tun", und die Termin-Ueberschrift samt Leerzeile schob
    // diese Antwort vorher jedes Mal nach unten aus dem Blick.
    //
    // EIN Abschnitt wie bei Samsung (seit 25.09.2026): erst die ganztaegigen
    // - sie rahmen den Tag, statt in ihm zu liegen -, dann die mit Uhrzeit.
    // Die ganztaegigen tragen ein Kalender-Symbol in der Zeitspalte. Bis dahin
    // hatten sie eine eigene Ueberschrift und davor eine leere Spalte - Hendrik:
    // "am Anfang viel Platz".
    // Mit Zeitleiste steht der Termin-Abschnitt schon oben.
    // Unter Heute steht die Termin-Gruppe nur, wenn Google verbunden ist (Hendrik, 20.12.2026):
    // vorher blieb nach dem Antippen von "Mit Google verbinden" auf der Startkarte (und Abbrechen
    // bei Google) ein zweiter Verbinden-Knopf stehen - der Weg dorthin sind Neu, Kalender und
    // Einstellungen. In den Tagen des Kalenders bleibt die Gruppe samt Knopf wie sie war.
    if (!zeitleiste && !ohneTermine && !(inHeute && !googleZustand.verbunden)) {
    const ganztags = termineDesTages.filter(e => e.termin.ganztags);
    const mitZeit  = termineDesTages.filter(e => !e.termin.ganztags);

    ziel.appendChild(baueGruppenKopf("Termine", terminePlus, "Termin", false, "", termineDesTages.length));
    // Symbol und Startzeit stehen wie bei Samsung nur einmal - beim ersten
    // ganztaegigen bzw. beim ersten Termin einer Uhrzeit.
    ganztags.forEach((e, i) => ziel.appendChild(baueTerminZeile(e.termin, i === 0)));
    let letzteZeit = "";
    for (const e of mitZeit) {
      const zeit = startZeit(e.termin);
      ziel.appendChild(baueTerminZeile(e.termin, zeit !== letzteZeit));
      letzteZeit = zeit;
    }
    if (!termineDesTages.length) {
      ziel.appendChild(baueLeerZeile(googleZustand.verbunden
        ? "Keine Termine." : "Kein Google-Kalender verbunden."));
      // Gleich der Weg zum Verbinden dazu (Hendrik, 18.10.2026), statt erst den
      // Umweg ueber die Einstellungen. Nur, wenn es Google hier ueberhaupt gibt
      // (Zugangsdaten hinterlegt - sonst liefe der Knopf in einen Fehler) und nur
      // im bedienbaren Tag, nicht in den Nachbarkarten.
      if (!googleZustand.verbunden && googleZustand.moeglich && aktiv) {
        ziel.appendChild(baueGoogleVerbinden());
      }
    }
    }
  }

  // Im Blatt am Handy stehen die Termine oben (Entwurf vom 25.12.2026).
  if (karte && istKlein()) {
    const koepfe = [...ziel.querySelectorAll(":scope > .kal-gruppe")];
    const termine = koepfe.find(el => el.textContent.startsWith("Termine"));
    if (termine) {
      const block = [termine];
      while (block[block.length - 1].nextElementSibling) block.push(block[block.length - 1].nextElementSibling);
      ziel.prepend(...block);
    }
  }

  ziel.append(...zumSchluss);

  // Eine Zeile statt einer stillen Luecke, wenn Google gerade nicht mag -
  // sonst sieht ein Tag leer aus, obwohl nur die Termine fehlen.
  // Ohne Netz sagt das schon die Pille am Titel.
  if (googleFehler && googleZustand.verbunden && serverErreichbar) {
    const hinweis = document.createElement("p");
    hinweis.className = "kal-leer kal-google-fehler";
    hinweis.textContent = "Google-Termine gerade nicht erreichbar.";
    ziel.appendChild(hinweis);
  }

  // Gruppen wie in einer iOS-Liste (seit 18.11.2026): alles zwischen zwei
  // Ueberschriften kommt in eine weisse Gruppe mit Haarlinien. Nicht in der
  // Tages-Karte - die ist selbst schon die weisse Flaeche.
  if (!karte) gruppiereTagesliste(ziel);
}

function gruppiereTagesliste(ziel) {
  let gruppe = null;
  for (const el of [...ziel.children]) {
    if (el.matches(".kal-liste-kopf, .kal-gruppe, .naechstes, .gz, .keine-termine, .tag-vorbei, .schieb-alle")) { gruppe = null; continue; }
    if (!gruppe) {
      gruppe = document.createElement("div");
      gruppe.className = "tag-gruppe";
      ziel.insertBefore(gruppe, el);
    }
    gruppe.appendChild(el);
  }
}

/* ---------- Termin-Formular ---------- */
/*
 * Aufbau nach dem Samsung Kalender (seit 24.09.2026, Vorlage von Hendrik):
 * Titel mit Farbpunkt, Ganztaegig als Schalter, Von -> Bis NEBENEINANDER,
 * darunter je eine Zeile mit Symbol fuer Ort, Wiederholung und Notizen, unten
 * Abbrechen und Speichern. Ein bestehender Termin oeffnet seit 25.09.2026 im
 * selben Formular als Ansicht (siehe baueFuss) - die fruehere Zwischenmaske
 * ist darin aufgegangen.
 * Kalenderkonto, Erinnerung, Videokonferenz, Anhang und Teilnehmer aus der
 * Vorlage sind bewusst nicht dabei ("brauche ich nicht").
 */

function zeitAus(iso) {
  const d = new Date(iso);
  return isNaN(d) ? "09:00" : uhrVon(d);
}

// Datum im Formular so, wie Samsung es zeigt: "Mi., 16. Sept.". Die nativen
// Felder zeigten je nach Browser 16.09.2026 - und fuer zwei Zeitpunkte
// nebeneinander ist das Jahr am Handy zu breit.
const FORM_DATUM = new Intl.DateTimeFormat("de-DE", { weekday: "short", day: "numeric", month: "short" });
const BIS_DATUM  = new Intl.DateTimeFormat("de-DE", { day: "numeric", month: "numeric", year: "numeric" });
const STUNDE = 60 * 60 * 1000;

function datumAusIso(iso) {
  const [j, m, t] = String(iso).split("-").map(Number);
  return new Date(j, m - 1, t);
}

// Datum + Uhrzeit als Zeitpunkt in Ortszeit.
function zeitpunkt(datum, zeit) {
  const d = datumAusIso(datum);
  const [h, min] = String(zeit || "00:00").split(":").map(Number);
  d.setHours(h || 0, min || 0, 0, 0);
  return d;
}

function uhrVon(d) {
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function tagePlus(iso, n) {
  const d = datumAusIso(iso);
  d.setDate(d.getDate() + n);
  return isoVonDate(d);
}

// Math.round, weil ein Tag mit Zeitumstellung 23 oder 25 Stunden hat.
function tageZwischen(von, bis) {
  return Math.round((datumAusIso(bis) - datumAusIso(von)) / 86400000);
}

/**
 * Beginn aendern - das Ende rueckt sofort mit, die Dauer bleibt. Hendriks
 * Wunsch: Beginn auf 9 Uhr, und das Ende steht gleich auf 10, nicht erst nach
 * dem Speichern. (Der Server zog ein Ende vor dem Beginn schon immer gerade,
 * nur sah man es im Formular nicht.)
 */
function setzeBeginn(f, datum, zeit) {
  if (f.ganztags) {
    const tage = Math.max(0, tageZwischen(f.startDatum, f.endDatum));
    f.startDatum = datum;
    f.endDatum = tagePlus(datum, tage);
    return;
  }
  let dauer = zeitpunkt(f.endDatum, f.bisZeit) - zeitpunkt(f.startDatum, f.vonZeit);
  if (!(dauer > 0)) dauer = STUNDE;
  f.startDatum = datum;
  f.vonZeit = zeit;
  const ende = new Date(zeitpunkt(datum, zeit).getTime() + dauer);
  f.endDatum = isoVonDate(ende);
  f.bisZeit = uhrVon(ende);
}

// Ende aendern. Laege es danach nicht HINTER dem Beginn, wird daraus Beginn
// plus eine Stunde - dieselbe Regel, die der Server beim Speichern anwendet.
function setzeEnde(f, datum, zeit) {
  f.endDatum = datum;
  f.bisZeit = zeit;
  if (f.ganztags) {
    if (f.endDatum < f.startDatum) f.endDatum = f.startDatum;
    return;
  }
  if (zeitpunkt(f.endDatum, f.bisZeit) <= zeitpunkt(f.startDatum, f.vonZeit)) {
    const ende = new Date(zeitpunkt(f.startDatum, f.vonZeit).getTime() + STUNDE);
    f.endDatum = isoVonDate(ende);
    f.bisZeit = uhrVon(ende);
  }
}

/* ---------- Wiederholung ---------- */
// So, wie das Formular sie kennt:
//   art        "keine" | "tag" | "woche" | "monat" | "jahr" | "fremd"
//   intervall  jede n-te Woche usw.
//   laufzeit   "immer" | "anzahl" | "bis"
// "fremd" ist eine Regel aus Google, die sich hier nicht abbilden laesst
// (etwa "jeden 3. Mittwoch"). Sie bleibt unangetastet, bis man etwas anderes
// waehlt.
const WDH_FREQ = { tag: "DAILY", woche: "WEEKLY", monat: "MONTHLY", jahr: "YEARLY" };
const WDH_NAMEN = {
  tag:   ["Jeden", "Tag", "Tage"],
  woche: ["Jede", "Woche", "Wochen"],
  monat: ["Jeden", "Monat", "Monate"],
  jahr:  ["Jedes", "Jahr", "Jahre"],
};

function keineWiederholung() {
  return { art: "keine", intervall: 1, laufzeit: "immer", anzahl: 10, bis: "" };
}

// UNTIL aus Google als Kalendertag: bei ganztaegigen steht dort ein Datum,
// bei terminierten ein UTC-Zeitpunkt - der gehoert zum Tag in Ortszeit.
function untilAlsIso(until) {
  if (/^\d{8}$/.test(until)) return `${until.slice(0, 4)}-${until.slice(4, 6)}-${until.slice(6, 8)}`;
  const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(until);
  return m ? isoVonDate(new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]))) : "";
}

// RRULE -> Formular. BYDAY bei woechentlichen und BYMONTHDAY bei monatlichen
// Serien sind erlaubt, solange es EIN Wert ist: so legt Googles eigene
// Oberflaeche ganz gewoehnliche Serien an, und es sagt nichts anderes als der
// Starttag.
function regelAlsWiederholung(zeile) {
  const w = keineWiederholung();
  if (!zeile) return w;
  const teile = {};
  for (const stueck of zeile.replace(/^RRULE:/, "").split(";")) {
    const [k, v] = stueck.split("=");
    teile[k] = v;
  }
  const art = Object.keys(WDH_FREQ).find(a => WDH_FREQ[a] === teile.FREQ);
  const bekannt = new Set(["FREQ", "INTERVAL", "COUNT", "UNTIL", "WKST"]);
  if (art === "woche" && /^[A-Z]{2}$/.test(teile.BYDAY || "")) bekannt.add("BYDAY");
  if (art === "monat" && /^\d{1,2}$/.test(teile.BYMONTHDAY || "")) bekannt.add("BYMONTHDAY");
  if (!art || Object.keys(teile).some(k => !bekannt.has(k))) return { ...w, art: "fremd" };
  w.art = art;
  w.intervall = Math.min(99, Math.max(1, Number(teile.INTERVAL) || 1));
  if (teile.COUNT) { w.laufzeit = "anzahl"; w.anzahl = Number(teile.COUNT) || 10; }
  else if (teile.UNTIL) { w.laufzeit = "bis"; w.bis = untilAlsIso(teile.UNTIL); }
  return w;
}

// Formular -> RRULE ("" = keine). UNTIL bei ganztaegigen als Datum, sonst als
// UTC-Zeitpunkt am ENDE des gewaehlten Tages in Ortszeit: ein Termin am
// letzten Tag zaehlt so noch mit, einer am Tag danach nicht mehr.
function baueRegel(w, ganztags) {
  if (!WDH_FREQ[w.art]) return "";
  let zeile = "RRULE:FREQ=" + WDH_FREQ[w.art];
  if (w.intervall > 1) zeile += ";INTERVAL=" + w.intervall;
  if (w.laufzeit === "anzahl") zeile += ";COUNT=" + w.anzahl;
  else if (w.laufzeit === "bis" && w.bis) {
    if (ganztags) zeile += ";UNTIL=" + w.bis.replace(/-/g, "");
    else {
      const ende = zeitpunkt(w.bis, "23:59");
      ende.setSeconds(59);
      zeile += ";UNTIL=" + ende.toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
    }
  }
  return zeile;
}

// Vorgabe fuer "Bis", passend zum Rhythmus: bei "jedes Jahr" waere ein Monat
// spaeter nur ein einziger Termin.
function standardBis(art, start) {
  const monate = { tag: 1, woche: 3, monat: 12, jahr: 60 }[art] || 1;
  const d = datumAusIso(start);
  d.setMonth(d.getMonth() + monate);
  return isoVonDate(d);
}

function wdhRhythmus(w) {
  const [jede, eins, mehr] = WDH_NAMEN[w.art];
  return w.intervall > 1 ? `alle ${w.intervall} ${mehr}` : `${jede.toLowerCase()} ${eins}`;
}

function wdhEnde(w) {
  if (w.laufzeit === "anzahl") return `, ${w.anzahl}-mal`;
  if (w.laufzeit === "bis" && w.bis) return `, bis ${BIS_DATUM.format(datumAusIso(w.bis))}`;
  return "";
}

// Fuer die Zeile im Formular: "Alle 2 Wochen, 10-mal".
function wiederholungText(w) {
  if (w.art === "keine") return "Nicht wiederholen";
  if (w.art === "fremd") return "Eigene Regel aus Google";
  const text = wdhRhythmus(w) + wdhEnde(w);
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// Fuer den Satz oben auf der Wiederholen-Seite.
function wiederholungSatz(w) {
  if (w.art === "keine") return "Dieser Termin wird nicht wiederholt.";
  if (w.art === "fremd") {
    return "Diese Serie folgt einer Regel aus Google, die sich hier nicht einstellen lässt. "
      + "Sie bleibt, wie sie ist – außer du wählst hier etwas anderes.";
  }
  return `Dieser Termin wird ${wdhRhythmus(w)} wiederholt${wdhEnde(w)}.`;
}

// Formularwerte aus einem bestehenden Termin - oder Vorgaben fuer einen neuen.
function felderAusTermin(tag, t) {
  // Was nicht von Google kommt, sondern nur zum Formular gehoert: welche Seite
  // offen ist, ob die Palette aufgeklappt ist, und die Wiederholung.
  // regelAlt ist die Regel beim Oeffnen ("" = keine). null heisst: der Termin
  // gehoert zu einer Serie, deren Regel noch geladen wird (ladeRegel).
  const zusatz = {
    seite: "formular", farbWahl: false, speichert: false,
    wiederholung: keineWiederholung(), wdhAngefasst: false,
    regelAlt: t && t.serieId ? null : "", regelFehlt: false,
  };
  if (!t) {
    return { ...zusatz, titel: "", ganztags: true, startDatum: tag, endDatum: tag,
             vonZeit: "09:00", bisZeit: "10:00", farbe: "", notiz: "", ort: "" };
  }
  if (t.ganztags) {
    // Google liefert das Ende ganztaegiger Termine als ersten Tag DANACH -
    // im Formular gehoert der letzte echte Tag hin.
    let ende = t.start;
    if (t.ende) {
      const d = new Date(t.ende + "T00:00:00");
      d.setDate(d.getDate() - 1);
      ende = isoVonDate(d);
      if (ende < t.start) ende = t.start;
    }
    return { ...zusatz, titel: t.titel, ganztags: true, startDatum: t.start, endDatum: ende,
             vonZeit: "09:00", bisZeit: "10:00", farbe: t.colorId || "",
             notiz: t.beschreibung || "", ort: t.ort || "" };
  }
  const start = new Date(t.start);
  const ende = t.ende ? new Date(t.ende) : null;
  return {
    ...zusatz,
    titel: t.titel, ganztags: false,
    startDatum: isNaN(start) ? tag : isoVonDate(start),
    endDatum: (ende && !isNaN(ende)) ? isoVonDate(ende) : (isNaN(start) ? tag : isoVonDate(start)),
    vonZeit: zeitAus(t.start), bisZeit: t.ende ? zeitAus(t.ende) : "10:00",
    farbe: t.colorId || "", notiz: t.beschreibung || "", ort: t.ort || "",
  };
}

/**
 * Termin anlegen oder bearbeiten - im eigenen Dialog, am Handy ueber den
 * ganzen Bildschirm.
 *
 * Vorher klappte das Formular in der Tagesliste auf. Dort teilte es sich die
 * Hoehe mit Raster und Liste, und am Handy war die Haelfte davon nicht zu
 * sehen: man tippte den Titel, scrollte zu den Datumsfeldern, scrollte
 * weiter zum Anlegen-Knopf. Neu und Bearbeiten teilen sich denselben Dialog.
 */
function oeffneTerminFormular(tag, termin) {
  // Steht gerade ein bestehender Termin mit Aenderungen offen und man tippt auf
  // einen anderen, gilt die Aenderung (wie beim Klick daneben) - sie wird im
  // Hintergrund gespeichert, das neue Fenster geht sofort auf.
  // Bei einer SERIE kommt erst die Rueckfrage nach dem Umfang, am geaenderten Termin;
  // erst nach der Antwort geht der angetippte auf. Bricht man ab, bleibt man beim
  // geaenderten Termin (nichts geht verloren) und tippt noch einmal oder macht ✕.
  // Rueckgabe false = noch nicht geoeffnet (anlegen.js faehrt dann nicht fort).
  if (serieAendertSich()) {
    speichereTermin(formularTermin).then(() => { if (!formularOffen) oeffneTerminFormular(tag, termin); });
    return false;
  }
  sichereOffenenTermin();
  formularOffen = true;
  formularTermin = termin || null;
  formularTag = tag;
  formularFelder = felderAusTermin(tag, termin);
  if (termin && termin.wartet && termin.regel) {
    formularFelder.regelAlt = termin.regel;
    formularFelder.wiederholung = regelAlsWiederholung(termin.regel);
  }
  formularFelder.ausgang = terminSchnappschuss(formularFelder);
  // Ein bestehender Termin oeffnet als ANSICHT (seit 25.09.2026, statt der
  // frueheren Zwischenmaske) - eine reine Ansicht, geaendert wird ueber
  // "Bearbeiten" (siehe baueTerminAnsicht). Ohne Schreibrecht bei Google gibt
  // es nur die Ansicht ("lesen").
  formularFelder.modus = !termin ? "neu"
    : (googleZustand.verbunden && googleZustand.schreiben ? "ansicht" : "lesen");
  todoEingabeOffen = false;
  zeichneAlles();
  zeichneTerminPopup();
  if (termin && termin.serieId) ladeRegel(formularFelder, termin.serieId);
  const feld = kalTerminBox.querySelector(".kal-form-titel");
  // Bei einem NEUEN Termin von selbst ins Feld springen - auch am Handy, damit
  // die Tastatur gleich offen ist (seit 23.11.2026, Hendriks Wunsch; vorher nur
  // am Rechner, weil die Tastatur den halben Dialog aus dem Bild schob). Beim
  // blossen Ansehen saehe ein blinkender Cursor nach Bearbeiten aus.
  // Beim Wechsel ToDo | Termin fokussiert anlegenZumTermin selbst, nach dem letzten Zeichnen.
  if (feld && formularFelder.modus === "neu" && !window.blattWechsel) feld.focus();
}

// Was sich im Formular aendern kann (ohne die Wiederholung - deren Regel wird erst
// nachgeladen, sie zaehlt ueber f.wdhAngefasst). Der Stand beim Oeffnen steht in
// f.ausgang; terminGeaendert sagt, ob seitdem etwas anders ist.
function terminSchnappschuss(f) {
  return JSON.stringify([f.titel, f.ganztags, f.startDatum, f.endDatum, f.vonZeit, f.bisZeit, f.farbe, f.notiz, f.ort]);
}
function terminGeaendert(f) {
  return !!f && (f.wdhAngefasst || terminSchnappschuss(f) !== f.ausgang);
}
function sichereOffenenTermin() {
  const f = formularFelder;
  if (!formularOffen || !f || f.modus !== "bearbeiten" || !formularTermin) return;
  // Eine Serie fragt beim Speichern nach dem Umfang - das geht nicht still im
  // Hintergrund, dafuer ist serieAendertSich da (oeffneTerminFormular).
  if (formularTermin.serieId) return;
  if (terminGeaendert(f) && f.titel.trim()) speichereTermin(formularTermin, f);
}
// Steht ein SERIENTERMIN mit Aenderungen (und Titel) offen? Dann fragt das Speichern
// "Nur diesen / diesen und folgende / alle" - das muss vor dem Wechsel kommen, am
// geaenderten Termin, nicht erst ueber dem naechsten (19.12.2026, beim Pruefen gefunden).
function serieAendertSich() {
  const f = formularFelder;
  return !!(formularOffen && f && f.modus === "bearbeiten" && formularTermin && formularTermin.serieId
    && terminGeaendert(f) && f.titel.trim());
}

// Die Regel einer Serie holen. Google liefert sie bei den aufgeloesten
// Einzelterminen nicht mit - nur der Stammtermin kennt sie.
async function ladeRegel(f, serieId) {
  let regel = null;
  try {
    const antwort = await fetch("/api/google/termin?serie=" + encodeURIComponent(serieId));
    if (antwort.ok) regel = (await antwort.json()).regel || "";
  } catch (e) { /* bleibt null */ }
  // Inzwischen geschlossen oder ein anderer Termin offen: nichts mehr tun.
  if (formularFelder !== f) return;
  if (regel === null) {
    // Ohne Regel bleibt die Wiederholung gesperrt - gespeichert wird dann
    // ohne sie, also unveraendert.
    f.regelFehlt = true;
  } else {
    f.regelAlt = regel;
    f.wiederholung = regelAlsWiederholung(regel);
  }
  // Nur die eine Zeile nachziehen: wer gerade den Titel tippt, soll dabei
  // nicht den Cursor verlieren.
  aktualisiereWdhZeile();
}

function schliesseTerminFormular() {
  if (!formularOffen) return;
  formularOffen = false;
  formularTermin = null;
  formularTag = null;
  formularFelder = null;
  zeichneTerminPopup();
  zeichneAlles();
}

// Baut den Dialog neu. Bewusst NICHT aus zeichneKalender() heraus: das laeuft
// auch bei jedem Sync vom Server, und ein Formular, das einem beim Tippen
// unter den Fingern neu entsteht, verliert Fokus und Cursorposition.
function zeichneTerminPopup() {
  // Erst den Fokus abgeben: verschwindet ein fokussiertes Feld einfach aus der Seite,
  // laesst iOS die Leiste ueber der Tastatur stehen.
  // Nur beim Schliessen: beim Neuzeichnen folgt gleich das neue Feld.
  if (!formularOffen && kalTerminBox.contains(document.activeElement)) document.activeElement.blur();
  kalTerminPopup.hidden = !formularOffen;
  // Aus dem Neu-Fenster: dieselbe Lage und Groesse wie dort (style.css).
  kalTerminPopup.classList.toggle("wie-neu", !!(formularOffen && formularFelder && formularFelder.ausNeu));
  kalTerminBox.innerHTML = "";
  if (!formularOffen) return;
  const f = formularFelder;
  // Eine sichtbare Ueberschrift gibt es nicht mehr (Samsung hat keine) - der
  // Name des Dialogs steht fuer Screenreader trotzdem da.
  kalTerminBox.setAttribute("aria-label", formularTermin ? "Termin bearbeiten" : "Neuer Termin");
  kalTerminBox.appendChild(f.seite === "wiederholung"
    ? baueWiederholungSeite(f)
    : baueTerminFormular(formularTag, formularTermin));
  // Erst jetzt hat das Notizfeld eine Hoehe, an der es wachsen kann.
  const notiz = kalTerminBox.querySelector(".kal-form-notiz");
  if (notiz) passeNotizHoeheAn(notiz);
}

// Linien-Symbole wie in der Vorlage. Feste Zeichenketten, kein fremder Text -
// deshalb darf hier innerHTML stehen.
const FORM_SYMBOLE = {
  uhr:   '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  ort:   '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0C18.5 15.4 12 21 12 21z"/><circle cx="12" cy="10" r="2.3"/>',
  wdh:   '<path d="M4.5 11V9.5A3.5 3.5 0 0 1 8 6h11.5l-3-3M19.5 13v1.5a3.5 3.5 0 0 1-3.5 3.5H4.5l3 3"/>',
  notiz: '<rect x="5.5" y="3.5" width="13" height="17" rx="2"/><path d="M9 9h6M9 13h6M9 17h3"/>',
  // Fuer ganztaegige Termine in der Tagesliste, nach dem Samsung-Vorbild.
  kalender: '<rect x="4" y="5.5" width="16" height="14.5" rx="2.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4M8.5 14h7M8.5 17h4"/>',
};

function formSymbol(name) {
  const span = document.createElement("span");
  span.className = "kal-form-symbol";
  span.setAttribute("aria-hidden", "true");
  span.innerHTML = `<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" `
    + `stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${FORM_SYMBOLE[name]}</svg>`;
  return span;
}

/**
 * Datum oder Uhrzeit als grosser Text, das native Feld liegt darueber.
 * Am Finger faengt es den Tipp selbst ab (unsichtbar, volle Flaeche) - nur so
 * oeffnet iOS seinen Picker zuverlaessig. Mit der Maus liegt es ohne
 * Trefferflaeche da und wird per showPicker geoeffnet; ein unsichtbares
 * Datumsfeld naehme einen Mausklick sonst als Klick in ein Segment, und es
 * passierte scheinbar nichts. Dasselbe Muster wie .date-field am ToDo.
 *
 * `teil` markiert die vier Felder des Zeitraums: die zieht
 * aktualisiereZeitraum() an Ort und Stelle nach, statt den Dialog neu zu
 * bauen - am Rechner schloesse ein Neubau den Uhrzeit-Picker, sobald die
 * Stunde gewaehlt ist, und die Minute bliebe unerreichbar.
 */
function baueWahlFeld(typ, wert, text, beiAenderung, klasse, name, teil) {
  const feld = document.createElement("label");
  feld.className = "kal-form-wahl " + klasse;
  if (teil) feld.dataset.teil = teil;
  const anzeige = document.createElement("span");
  anzeige.className = "kal-form-wahl-text";
  anzeige.textContent = text;
  const eingabe = document.createElement("input");
  eingabe.type = typ;
  eingabe.value = wert;
  // Ohne required bieten manche Picker "Loeschen" an - ein Termin ohne Datum
  // ist aber keiner.
  eingabe.required = true;
  eingabe.setAttribute("aria-label", name);
  eingabe.addEventListener("change", () => { if (eingabe.value) beiAenderung(eingabe.value); });
  feld.addEventListener("click", e => {
    if (e.target === eingabe) return;
    e.preventDefault();
    openDatePicker(eingabe);
  });
  feld.append(anzeige, eingabe);
  return feld;
}

function aktualisiereZeitraum() {
  const f = formularFelder;
  if (!f) return;
  const werte = {
    "start-datum": [f.startDatum, FORM_DATUM.format(datumAusIso(f.startDatum))],
    "start-uhr":   [f.vonZeit, f.vonZeit],
    "ende-datum":  [f.endDatum, FORM_DATUM.format(datumAusIso(f.endDatum))],
    "ende-uhr":    [f.bisZeit, f.bisZeit],
  };
  for (const feld of kalTerminBox.querySelectorAll(".kal-form-wahl[data-teil]")) {
    const [wert, text] = werte[feld.dataset.teil];
    feld.querySelector(".kal-form-wahl-text").textContent = text;
    const eingabe = feld.querySelector("input");
    if (eingabe.value !== wert) eingabe.value = wert;
  }
}

// Text der Wiederholungs-Zeile. Im Formular ist sie ein Knopf, gesperrt,
// solange die Regel einer Serie noch geladen wird; in der Ansicht reiner Text
// - und weg, wenn sich doch nichts wiederholt.
function fuelleWdhZeile(zeile, f) {
  const laedt = f.regelAlt === null;
  zeile.querySelector(".kal-form-wdh-text").textContent = laedt
    ? (f.regelFehlt ? "Serientermin" : "Wird geladen …")
    : wiederholungText(f.wiederholung);
  if (zeile.tagName === "BUTTON") zeile.disabled = laedt;
  else zeile.hidden = !laedt && f.wiederholung.art === "keine";
}

function aktualisiereWdhZeile() {
  const f = formularFelder;
  const zeile = kalTerminBox.querySelector(".kal-form-wdh");
  if (f && zeile) fuelleWdhZeile(zeile, f);
}

// Farbe des Hauptkalenders - die gilt, solange der Termin keine eigene hat.
function hauptkalenderFarbe() {
  const k = googleZustand.kalender.find(x => x.primaer) || googleZustand.kalender[0];
  return farbWert(k && k.farbe);
}

// Das Formular zum Anlegen und Bearbeiten. Ein bestehender Termin landet hier
// erst nach "Bearbeiten" - vorher zeigt ihn baueTerminAnsicht().
function baueTerminFormular(tag, termin) {
  const f = formularFelder;
  if (f.modus === "ansicht" || f.modus === "lesen") return baueTerminAnsicht(f, termin);
  const box = document.createElement("div");
  // Seit 19.11.2026 gruppiert wie das Neu-Fenster der ToDos: Titel und Notiz
  // als eine Gruppe oben, darunter die Zeilen als zweite Gruppe (Hendrik:
  // "ganz oben Titel und Notiz, 1 zu 1 wie bei ToDo"). Vorher stand die
  // Notiz als letzte Zeile unten.
  box.className = "kal-form kal-form-gruppiert";
  // Die Zeilen scrollen in einem eigenen Bereich, die Knopfreihe steht fest
  // darunter. Bis zum 26.09.2026 klebte sie nur per position:sticky im
  // mitscrollenden Inhalt - bei einer langen Notiz stand sie dann mitten im
  // Text (Hendriks Screenshot).
  const inhalt = document.createElement("div");
  inhalt.className = "kal-form-inhalt";
  box.appendChild(inhalt);

  // Aus dem Neu-Fenster heraus (anlegen.js): derselbe Kopf und derselbe
  // Umschalter ToDo | Termin wie dort - es soll EIN Fenster sein.
  // Sonst (seit 19.11.2026) derselbe Blatt-Kopf wie in allen Fenstern: am
  // Finger ✕ und ✓ oben (unten steht dort nichts mehr), mit Maus ohne Titel
  // unsichtbar - die Knoepfe stehen dann unten rechts.
  if (f.ausNeu) inhalt.appendChild(baueNeuKopf(f));
  else {
    // Das Termin-Fenster hat denselben Kopf wie das ToDo-Bearbeiten-Fenster (seit
    // 19.12.2026, Hendrik: die Knoepfe sollen gleich aussehen): ✕ links, rechts - bei
    // einem bestehenden Termin - Teilen und Papierkorb, dann die Kapsel "Speichern"
    // (neu: "Anlegen"), unten nichts. ✕ verwirft.
    const neuTermin = !termin;
    const k = blattKopf({
      titel: istKlein() ? (neuTermin ? "Neu" : "Termin") : "",
      zu: schliesseTerminFormular,
      ok: () => speichereTermin(termin),
      okText: neuTermin ? "Anlegen" : "Speichern",
      pille: { text: neuTermin ? "Anlegen" : "Speichern", aktion: () => speichereTermin(termin) },
      ...(termin ? {
        teilen: () => teileTermin(f),
        loeschen: () => loescheTerminBeiGoogle(termin),
        loeschenText: "Termin löschen",
      } : {}),
    });
    k.ok.disabled = !!f.speichert;
    if (k.pille) k.pille.disabled = !!f.speichert;
    inhalt.appendChild(k.kopf);
  }
  box.classList.add("kal-form-oben");   // alle Knoepfe oben (am PC/iPad, design-d.css)

  const textGruppe = document.createElement("div");
  textGruppe.className = "anlegen-gruppe kal-form-textgruppe";
  const gruppe = document.createElement("div");
  gruppe.className = "anlegen-gruppe kal-form-gruppe";

  // --- Titel mit Farbpunkt ---
  const titelZeile = document.createElement("div");
  titelZeile.className = "kal-form-titelzeile";
  const titel = document.createElement("input");
  titel.type = "text";
  titel.className = "kal-form-titel anlegen-titel";
  titel.enterKeyHint = "done";   // Taste heisst "Fertig": schliesst nur die Tastatur
  // Wie #anlegenTitel: sonst bietet iOS "Kontakt autom. ausfüllen" an und baut beim
  // Wechsel ToDo | Termin die Leiste ueber der Tastatur um.
  titel.autocomplete = "off";
  titel.placeholder = f.ausNeu ? "Was steht an?" : "Titel";
  titel.setAttribute("aria-label", "Titel des Termins");
  titel.value = f.titel;
  titel.addEventListener("input", () => {
    f.titel = titel.value;
    titelZeile.classList.remove("fehlt");
  });
  titelZeile.appendChild(titel);

  // Die Farbe als Punkt neben dem Titel, wie bei Samsung. Ein Tipp oeffnet
  // die Palette als kleines Menue direkt darunter (seit 25.09.2026 - vorher
  // klappte sie als Reihe ins Formular und schob alles darunter nach unten).
  const punkt = document.createElement("button");
  punkt.type = "button";
  punkt.className = "kal-form-farbpunkt";
  faerbePunkt(punkt, f);
  punkt.title = "Farbe wählen";
  punkt.setAttribute("aria-label", "Farbe wählen");
  punkt.setAttribute("aria-haspopup", "menu");
  punkt.setAttribute("aria-expanded", String(f.farbWahl));
  punkt.addEventListener("click", () => { f.farbWahl = !f.farbWahl; zeichneTerminPopup(); });
  titelZeile.appendChild(punkt);

  // Googles eigene Palette - eine eigene Farbskala waere im Google-Kalender
  // hinterher nicht wiederzuerkennen. Mit der Wahl geht das Menue wieder zu;
  // ein Tipp daneben schliesst es ebenfalls (siehe Verdrahtung unten).
  if (f.farbWahl) {
    const wahl = document.createElement("div");
    wahl.className = "kal-farbwahl";
    wahl.setAttribute("role", "menu");
    wahl.setAttribute("aria-label", "Farbe");
    const knopfFarbe = (id, farbe, name) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "kal-farbe" + (String(f.farbe) === String(id) ? " gewaehlt" : "") + (id ? "" : " kal-farbe-standard");
      b.title = name;
      b.setAttribute("role", "menuitemradio");
      b.setAttribute("aria-checked", String(String(f.farbe) === String(id)));
      b.setAttribute("aria-label", name);
      if (farbe) b.style.background = farbe;
      b.addEventListener("click", () => { f.farbe = id; f.farbWahl = false; zeichneTerminPopup(); });
      return b;
    };
    wahl.appendChild(knopfFarbe("", hauptkalenderFarbe(), "Farbe des Kalenders"));
    for (const [id, wert] of Object.entries(googleZustand.palette || {})) {
      wahl.appendChild(knopfFarbe(id, farbWert(wert), "Farbe " + id));
    }
    titelZeile.appendChild(wahl);
  }
  textGruppe.appendChild(titelZeile);

  // --- Notiz, direkt unter dem Titel ---
  const notiz = document.createElement("textarea");
  notiz.className = "anlegen-notiz kal-form-notiz";
  notiz.rows = 2;
  notiz.placeholder = "Notiz";
  notiz.setAttribute("aria-label", "Notiz");
  notiz.value = f.notiz;
  notiz.addEventListener("input", () => { f.notiz = notiz.value; passeNotizHoeheAn(notiz); });
  textGruppe.appendChild(notiz);
  inhalt.appendChild(textGruppe);

  // --- Ganztaegig ---
  const ganz = document.createElement("label");
  ganz.className = "kal-form-reihe";
  const ganzText = document.createElement("span");
  ganzText.className = "kal-form-reihe-text";
  ganzText.textContent = "Ganztägig";
  const schalter = document.createElement("input");
  schalter.type = "checkbox";
  schalter.className = "kal-schalter";
  schalter.setAttribute("role", "switch");
  schalter.checked = f.ganztags;
  // Hier darf neu gebaut werden: die Uhrzeitfelder kommen oder gehen.
  schalter.addEventListener("change", () => { f.ganztags = schalter.checked; zeichneTerminPopup(); });
  ganz.append(formSymbol("uhr"), ganzText, schalter);
  gruppe.appendChild(ganz);

  // --- Von -> Bis nebeneinander ---
  const zeitraum = document.createElement("div");
  zeitraum.className = "kal-form-zeitraum";
  const seite = (datum, zeit, beiDatum, beiZeit, wer, teil) => {
    const block = document.createElement("div");
    block.className = "kal-form-zeitpunkt";
    block.appendChild(baueWahlFeld("date", datum, FORM_DATUM.format(datumAusIso(datum)),
      beiDatum, "kal-form-datum", wer + " – Datum", teil + "-datum"));
    if (!f.ganztags) {
      block.appendChild(baueWahlFeld("time", zeit, zeit, beiZeit, "kal-form-uhr",
        wer + " – Uhrzeit", teil + "-uhr"));
    }
    return block;
  };
  const pfeil = document.createElement("span");
  pfeil.className = "kal-form-pfeil";
  pfeil.setAttribute("aria-hidden", "true");
  pfeil.textContent = "→";
  zeitraum.append(
    seite(f.startDatum, f.vonZeit,
      v => { setzeBeginn(f, v, f.vonZeit); aktualisiereZeitraum(); },
      v => { setzeBeginn(f, f.startDatum, v); aktualisiereZeitraum(); }, "Beginn", "start"),
    pfeil,
    seite(f.endDatum, f.bisZeit,
      v => { setzeEnde(f, v, f.bisZeit); aktualisiereZeitraum(); },
      v => { setzeEnde(f, f.endDatum, v); aktualisiereZeitraum(); }, "Ende", "ende"));
  gruppe.appendChild(zeitraum);

  // --- Ort ---
  const ort = document.createElement("label");
  ort.className = "kal-form-reihe";
  const ortFeld = document.createElement("input");
  ortFeld.type = "text";
  ortFeld.enterKeyHint = "done";   // Taste heisst "Fertig": schliesst nur die Tastatur
  ortFeld.className = "kal-form-eingabe";
  ortFeld.placeholder = "Ort";
  ortFeld.setAttribute("aria-label", "Ort");
  ortFeld.value = f.ort;
  ortFeld.addEventListener("input", () => { f.ort = ortFeld.value; });
  ort.append(formSymbol("ort"), ortFeld);
  gruppe.appendChild(ort);

  // --- Wiederholung: fuehrt auf die eigene Seite ---
  const wdh = document.createElement("button");
  wdh.type = "button";
  wdh.className = "kal-form-reihe kal-form-wdh";
  const wdhText = document.createElement("span");
  wdhText.className = "kal-form-reihe-text kal-form-wdh-text";
  const weiter = document.createElement("span");
  weiter.className = "kal-form-weiter";
  weiter.setAttribute("aria-hidden", "true");
  weiter.textContent = "›";
  wdh.append(formSymbol("wdh"), wdhText, weiter);
  wdh.addEventListener("click", () => { f.seite = "wiederholung"; zeichneTerminPopup(); });
  gruppe.appendChild(wdh);
  inhalt.appendChild(gruppe);

  box.appendChild(baueFuss(f, termin));
  fuelleWdhZeile(wdh, f);
  // Bestehender Termin: ohne Aenderung gibt es nichts zu speichern - die Knoepfe
  // sind grau, bis sich etwas unterscheidet (auch wieder, wenn man es zuruecknimmt).
  if (termin) {
    const pruefe = () => {
      const aus = !!f.speichert || !terminGeaendert(f);
      for (const b of box.querySelectorAll(".kopf-ok, .d-speichern, .kal-fuss-knopf.primaer")) b.disabled = aus;
    };
    box.addEventListener("input", pruefe);
    box.addEventListener("change", pruefe);
    pruefe();
  }
  return box;
}

// Kopf "Neu" und Umschalter ToDo | Termin fuer einen Termin, der aus dem
// Neu-Fenster kommt (seit 19.11.2026). "ToDo" fuehrt zurueck ins Neu-Fenster
// (anlegen.js) und nimmt Titel und Notiz mit - wie das Umschalten dort.
function baueNeuKopf(f) {
  const teile = document.createDocumentFragment();
  // Derselbe Blatt-Kopf wie im Neu-Fenster (seit 19.11.2026, app.js): am
  // Finger ✕ und ✓ oben, mit Maus nur "Neu".
  const k = blattKopf({
    titel: "Neu",
    zu: schliesseTerminFormular,
    ok: () => speichereTermin(formularTermin),
    okText: "Anlegen",
    pille: { text: "Anlegen", aktion: () => speichereTermin(formularTermin) },
  });
  k.ok.disabled = !!f.speichert;
  if (k.pille) k.pille.disabled = !!f.speichert;
  teile.appendChild(k.kopf);
  if (!aktiveListe) return teile;   // ohne Liste gibt es kein ToDo zum Umschalten
  const reiter = document.createElement("div");
  reiter.className = "anlegen-reiter";
  // Gleicher Schluessel wie #anlegenReiter: schalter.js laesst die Linse beim
  // Wechsel zwischen den beiden Fenstern hinueber gleiten.
  reiter.dataset.schalter = "anlegen";
  reiter.setAttribute("role", "tablist");
  reiter.setAttribute("aria-label", "Was anlegen?");
  for (const [art, text] of [["todo", "ToDo"], ["termin", "Termin"]]) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "anlegen-reiter-knopf";
    b.setAttribute("role", "tab");
    b.setAttribute("aria-selected", String(art === "termin"));
    b.textContent = text;
    if (art === "todo") {
      b.addEventListener("click", () => {
        const mit = { titel: f.titel, notiz: f.notiz, ...(f.neuVorgabe || {}) };
        // Das ToDo-Fenster faehrt nicht noch einmal ein (html.d-wechsel, design-d.css).
        document.documentElement.classList.add("d-wechsel");
        anlegenWechsel(() => {
          window.anlegenZuToDo?.(mit);   // erst das neue Fenster, dann das alte zu
          schliesseTerminFormular();
        });
      });
    }
    reiter.appendChild(b);
  }
  teile.appendChild(reiter);
  return teile;
}

// Farbe des Punkts: die eigene Farbe des Termins oder die des Kalenders. Ohne
// beides ein gestrichelter Ring wie in der Palette.
function faerbePunkt(punkt, f) {
  const hex = f.farbe ? farbWert((googleZustand.palette || {})[f.farbe]) : hauptkalenderFarbe();
  if (hex) punkt.style.background = hex;
  else punkt.classList.add("leer");
}

/**
 * Die ANSICHT eines bestehenden Termins (seit 25.09.2026, zweiter Anlauf am
 * selben Tag). Hendriks Wunsch: sie soll nach Ansehen aussehen, nicht nach
 * Bearbeiten - also eine reine Ansicht, geaendert wird ueber "Bearbeiten".
 *
 * Aufbau wie das Formular (Titel, Zeitraum, Zeilen mit Symbol), aber:
 *   - Titel und Zeiten als Text, kein Feld und kein Picker
 *   - kein Ganztaegig-Schalter; bei ganztaegigen steht "Ganztaegig" unter dem
 *     Datum, bei eintaegigen nur EIN Datum statt zweimal desselben
 *   - Ort, Wiederholung und Notiz nur, wenn es sie gibt
 *   - Ort als Link zu Google Maps, Links in der Notiz klickbar
 */
function baueTerminAnsicht(f, termin) {
  const box = document.createElement("div");
  // Seit 19.11.2026 gruppiert wie das Formular: Titel (und Notiz) als Gruppe
  // oben, Zeitraum, Ort und Wiederholung als zweite Gruppe darunter.
  box.className = "kal-form kal-form-ansicht kal-form-gruppiert";
  // Die Zeilen scrollen in einem eigenen Bereich, die Knopfreihe steht fest
  // darunter. Bis zum 26.09.2026 klebte sie nur per position:sticky im
  // mitscrollenden Inhalt - bei einer langen Notiz stand sie dann mitten im
  // Text (Hendriks Screenshot).
  const inhalt = document.createElement("div");
  inhalt.className = "kal-form-inhalt";
  box.appendChild(inhalt);
  // Kopf wie alle Blaetter (seit 19.11.2026): Loeschen ist der Papierkorb oben
  // (vorher ein Knopf unten links), am Finger dazu ✕ und "Bearbeiten" wie in
  // Apples Kalender.
  // Ins Bearbeiten fuehren der Stift oben und ein Tipp auf Titel, Farbe, Zeit usw.
  // (siehe zumBearbeiten unten). Der Kopf: ✕, Teilen, Papierkorb, Stift.
  const schreibt = f.modus === "ansicht";
  inhalt.appendChild(blattKopf({
    titel: istKlein() ? "Termin" : "",
    zu: schliesseTerminFormular,
    zuText: "Schließen",
    teilen: () => teileTermin(f),
    loeschen: schreibt ? () => loescheTerminBeiGoogle(termin) : null,
    loeschenText: "Termin löschen",
    bearbeiten: schreibt ? () => { f.modus = "bearbeiten"; zeichneTerminPopup(); } : null,
  }).kopf);
  box.classList.add("kal-form-oben");

  const titelZeile = document.createElement("div");
  titelZeile.className = "kal-form-titelzeile";
  const titel = document.createElement("h2");
  titel.className = "kal-ansicht-titel";
  titel.textContent = f.titel || "(ohne Titel)";
  const punkt = document.createElement("span");
  punkt.className = "kal-form-farbpunkt";
  punkt.setAttribute("aria-hidden", "true");
  faerbePunkt(punkt, f);
  titelZeile.append(titel, punkt);
  const textGruppe = document.createElement("div");
  textGruppe.className = "anlegen-gruppe kal-form-textgruppe";
  textGruppe.appendChild(titelZeile);
  // --- Notiz, nur wenn es eine gibt: Text mit klickbaren Links ---
  // Nur http/https (siehe textMitLinks), Zeilenumbrueche aus Google bleiben.
  const notizText = f.notiz.trim() ? beschreibungAlsText(f.notiz) : "";
  if (notizText) {
    const text = document.createElement("div");
    text.className = "kal-form-notiztext";
    text.appendChild(textMitLinks(notizText));
    textGruppe.appendChild(text);
  }
  inhalt.appendChild(textGruppe);
  const gruppe = document.createElement("div");
  gruppe.className = "anlegen-gruppe kal-form-gruppe";

  // --- Zeitraum als Text ---
  const zeitraum = document.createElement("div");
  zeitraum.className = "kal-form-zeitraum";
  const seite = (datum, zeit) => {
    const block = document.createElement("div");
    block.className = "kal-form-zeitpunkt";
    const d = document.createElement("span");
    d.className = "kal-ansicht-datum";
    d.textContent = FORM_DATUM.format(datumAusIso(datum));
    block.appendChild(d);
    if (zeit) {
      const z = document.createElement("span");
      z.className = "kal-ansicht-uhr";
      z.textContent = zeit;
      block.appendChild(z);
    }
    return block;
  };
  if (f.ganztags && f.startDatum === f.endDatum) {
    zeitraum.classList.add("einzeln");
    zeitraum.appendChild(seite(f.startDatum, ""));
  } else {
    const pfeil = document.createElement("span");
    pfeil.className = "kal-form-pfeil";
    pfeil.setAttribute("aria-hidden", "true");
    pfeil.textContent = "→";
    zeitraum.append(seite(f.startDatum, f.ganztags ? "" : f.vonZeit), pfeil,
                    seite(f.endDatum, f.ganztags ? "" : f.bisZeit));
  }
  if (f.ganztags) {
    const hinweis = document.createElement("span");
    hinweis.className = "kal-ansicht-ganztags";
    hinweis.textContent = "Ganztägig";
    zeitraum.appendChild(hinweis);
  }
  gruppe.appendChild(zeitraum);

  // --- Ort, nur wenn es einen gibt: Link zu Google Maps ---
  // Bewusst der Web-Link und kein geo:-Schema: am Handy uebernimmt ihn die
  // Karten-App von selbst, am Rechner oeffnet er die Karte im Browser.
  if (f.ort.trim()) {
    const ort = document.createElement("div");
    ort.className = "kal-form-reihe kal-form-anzeige";
    const link = document.createElement("a");
    link.className = "kal-form-link";
    link.href = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(f.ort);
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.title = "Auf Google Maps zeigen";
    link.textContent = f.ort;
    ort.append(formSymbol("ort"), link);
    gruppe.appendChild(ort);
  }

  // --- Wiederholung, nur bei einer Serie ---
  // Die Regel kommt erst nach (ladeRegel) - bis dahin "Wird geladen ...".
  if (termin && (termin.serieId || (termin.wartet && termin.regel))) {
    const wdh = document.createElement("div");
    wdh.className = "kal-form-reihe kal-form-anzeige kal-form-wdh";
    const wdhText = document.createElement("span");
    wdhText.className = "kal-form-reihe-text kal-form-wdh-text";
    wdh.append(formSymbol("wdh"), wdhText);
    gruppe.appendChild(wdh);
    fuelleWdhZeile(wdh, f);
  }
  inhalt.appendChild(gruppe);

  // Ein Tipp auf Titel, Farbe, Zeit, Ort, Notiz ... wechselt ins Bearbeiten (seit
  // 19.12.2026, Hendriks Wunsch: ohne extra auf "Bearbeiten" zu druecken). Links
  // (Ort, Notiz) bleiben Links, und wer Text markiert, um ihn zu kopieren, landet
  // nicht im Bearbeiten. Titel, Notiz und Ort springen dabei gleich ins Feld.
  if (schreibt) {
    const zumBearbeiten = e => {
      if (e.target.closest("a")) return;
      if (String(window.getSelection && window.getSelection()).trim()) return;
      const ziel = e.target.closest(".kal-ansicht-titel, .kal-form-farbpunkt") ? ".kal-form-titel"
        : e.target.closest(".kal-form-notiztext") ? ".kal-form-notiz"
        : (e.target.closest(".kal-form-anzeige") && !e.target.closest(".kal-form-wdh")) ? ".kal-form-eingabe"
        : "";
      f.modus = "bearbeiten";
      zeichneTerminPopup();
      const feld = ziel ? kalTerminBox.querySelector(ziel) : null;
      if (feld) feld.focus();
    };
    for (const g of [textGruppe, gruppe]) {
      g.classList.add("antippbar");
      g.addEventListener("click", zumBearbeiten);
    }
  }

  box.appendChild(baueFuss(f, termin));
  return box;
}

/* ---------- Fuss des Formulars ---------- */
// Welche Knoepfe unten stehen (Hendriks Wahl, 25.09.2026; seit 19.12.2026 ohne
// "Bearbeiten" - ein Tipp in die Ansicht wechselt, und bei einem bestehenden
// Termin sitzen die Knoepfe am PC/iPad oben im Kopf wie beim ToDo):
//   Ansicht / ohne Schreibrecht   Schliessen
//   neu / bearbeiten              Abbrechen | Speichern
function baueFuss(f, termin) {
  const fuss = document.createElement("div");
  fuss.className = "kal-form-fuss knopfreihe blatt-fuss";
  const knopf = (text, klasse, aktion) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "kal-fuss-knopf" + (klasse ? " " + klasse : "");
    b.textContent = text;
    b.addEventListener("click", aktion);
    fuss.appendChild(b);
    return b;
  };
  if (f.modus === "ansicht" || f.modus === "lesen") {
    // Loeschen steht seit 19.11.2026 als Papierkorb im Kopf.
    knopf("Schließen", "primaer", schliesseTerminFormular);
  } else {
    // Abbrechen schliesst - wie Speichern (Hendriks Wunsch, 26.09.2026). Einen
    // Tag lang fuehrte es beim Bearbeiten zurueck in die Ansicht.
    knopf("Abbrechen", "", schliesseTerminFormular);
    knopf(f.modus === "neu" ? "Anlegen" : "Speichern", "primaer", () => speichereTermin(termin)).disabled = f.speichert;
  }
  return fuss;
}

function zurueckZumFormular() {
  if (!formularFelder) return;
  formularFelder.seite = "formular";
  zeichneTerminPopup();
}

/**
 * Die Wiederholen-Seite, nach der Vorlage: ein Satz, was gerade gilt, darunter
 * die Rhythmen mit Zahl und - sobald sich etwas wiederholt - die Laufzeit.
 *
 * Diese Seite baut sich NICHT neu, solange sie offen ist: jede Aenderung zieht
 * nur Satz, Worte und Sichtbarkeit an Ort und Stelle nach. Sonst verloere eine
 * Zahl beim Tippen nach jeder Ziffer den Fokus.
 */
function baueWiederholungSeite(f) {
  const w = f.wiederholung;
  const seite = document.createElement("div");
  seite.className = "kal-wdh";

  const kopf = document.createElement("div");
  kopf.className = "kal-wdh-kopf";
  const zurueck = document.createElement("button");
  zurueck.type = "button";
  zurueck.className = "kal-wdh-zurueck";
  zurueck.setAttribute("aria-label", "Zurück zum Termin");
  zurueck.textContent = "‹";
  zurueck.addEventListener("click", zurueckZumFormular);
  const ueberschrift = document.createElement("h3");
  ueberschrift.textContent = "Wiederholen";
  kopf.append(zurueck, ueberschrift);
  seite.appendChild(kopf);

  const satz = document.createElement("p");
  satz.className = "kal-wdh-satz";
  seite.appendChild(satz);

  const laufzeit = document.createElement("div");
  laufzeit.className = "kal-wdh-laufzeit";

  const nachziehen = () => {
    satz.textContent = wiederholungSatz(w);
    laufzeit.hidden = !WDH_FREQ[w.art];
  };
  const angefasst = () => { f.wdhAngefasst = true; nachziehen(); };

  const radio = (name, an, beiWahl) => {
    const r = document.createElement("input");
    r.type = "radio";
    r.name = name;
    r.checked = an;
    r.addEventListener("change", () => { if (r.checked) beiWahl(); });
    return r;
  };
  const zeile = () => {
    const z = document.createElement("label");
    z.className = "kal-wdh-zeile";
    return z;
  };
  const zahlFeld = (wert, max) => {
    const z = document.createElement("input");
    z.type = "number";
    z.className = "kal-wdh-zahl";
    z.inputMode = "numeric";
    z.min = "1";
    z.max = String(max);
    z.value = String(wert);
    return z;
  };
  const ganzeZahl = (roh, max) => Math.min(max, Math.max(1, Math.round(Number(roh)) || 1));

  // --- Rhythmus ---
  const gruppe = document.createElement("div");
  gruppe.className = "kal-wdh-gruppe";
  const keine = zeile();
  keine.append(radio("kal-wdh-art", w.art === "keine", () => { w.art = "keine"; angefasst(); }),
               document.createTextNode("Nicht wiederholen"));
  gruppe.appendChild(keine);

  for (const art of ["tag", "woche", "monat", "jahr"]) {
    const [jede, eins, mehr] = WDH_NAMEN[art];
    const z = zeile();
    const vor = document.createElement("span");
    const nach = document.createElement("span");
    const zahl = zahlFeld(w.art === art ? w.intervall : 1, 99);
    zahl.setAttribute("aria-label", `Wie oft: ${mehr}`);
    // "Jeden 1 Tag" liest sich schief - ab 2 heisst es "Alle 2 Tage".
    const beschrifte = n => { vor.textContent = n > 1 ? "Alle" : jede; nach.textContent = n > 1 ? mehr : eins; };
    beschrifte(Number(zahl.value));
    const knopf = radio("kal-wdh-art", w.art === art, () => {
      w.art = art;
      w.intervall = ganzeZahl(zahl.value, 99);
      angefasst();
    });
    // Ein Tipp in die Zahl waehlt die Zeile gleich mit - wer "3" tippt, meint
    // diesen Rhythmus.
    const nimm = () => {
      if (!knopf.checked) knopf.checked = true;
      w.art = art;
      w.intervall = ganzeZahl(zahl.value, 99);
      angefasst();
    };
    zahl.addEventListener("focus", nimm);
    zahl.addEventListener("input", () => {
      beschrifte(ganzeZahl(zahl.value, 99));
      if (zahl.value) nimm();   // leer waehrend des Tippens: noch nichts uebernehmen
    });
    zahl.addEventListener("change", () => { zahl.value = String(ganzeZahl(zahl.value, 99)); nimm(); });
    z.append(knopf, vor, zahl, nach);
    gruppe.appendChild(z);
  }
  seite.appendChild(gruppe);

  // --- Laufzeit ---
  const titel = document.createElement("p");
  titel.className = "kal-wdh-ueberschrift";
  titel.textContent = "Laufzeit";
  laufzeit.appendChild(titel);
  const gruppe2 = document.createElement("div");
  gruppe2.className = "kal-wdh-gruppe";

  const anzahlExtra = document.createElement("span");
  anzahlExtra.className = "kal-wdh-extra";
  const anzahl = zahlFeld(w.anzahl, 999);
  anzahl.setAttribute("aria-label", "Anzahl der Termine");
  anzahl.addEventListener("input", () => {
    if (!anzahl.value) return;
    w.anzahl = ganzeZahl(anzahl.value, 999);
    angefasst();
  });
  anzahl.addEventListener("change", () => { anzahl.value = String(ganzeZahl(anzahl.value, 999)); w.anzahl = Number(anzahl.value); angefasst(); });
  anzahlExtra.append(anzahl, document.createTextNode("Termine"));

  const bisFeld = baueWahlFeld("date", w.bis || f.startDatum,
    w.bis ? BIS_DATUM.format(datumAusIso(w.bis)) : "", v => {
      w.bis = v < f.startDatum ? f.startDatum : v;
      bisFeld.querySelector(".kal-form-wahl-text").textContent = BIS_DATUM.format(datumAusIso(w.bis));
      bisFeld.querySelector("input").value = w.bis;
      angefasst();
    }, "kal-wdh-bis", "Wiederholen bis");
  bisFeld.querySelector("input").min = f.startDatum;

  const zeigeExtras = () => {
    anzahlExtra.hidden = w.laufzeit !== "anzahl";
    bisFeld.hidden = w.laufzeit !== "bis";
  };
  const laufzeitWahl = (wert, text, extra) => {
    const z = zeile();
    z.append(radio("kal-wdh-laufzeit", w.laufzeit === wert, () => {
      w.laufzeit = wert;
      if (wert === "bis" && !w.bis) {
        w.bis = standardBis(w.art, f.startDatum);
        bisFeld.querySelector(".kal-form-wahl-text").textContent = BIS_DATUM.format(datumAusIso(w.bis));
        bisFeld.querySelector("input").value = w.bis;
      }
      zeigeExtras();
      angefasst();
    }), document.createTextNode(text));
    if (extra) z.appendChild(extra);
    gruppe2.appendChild(z);
  };
  laufzeitWahl("immer", "Für immer");
  laufzeitWahl("anzahl", "Bestimmte Anzahl", anzahlExtra);
  laufzeitWahl("bis", "Bis", bisFeld);
  zeigeExtras();
  laufzeit.appendChild(gruppe2);
  seite.appendChild(laufzeit);

  nachziehen();
  return seite;
}

async function terminAnfrage(methode, rumpf) {
  try {
    const antwort = await fetch("/api/google/termin", {
      method: methode,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(rumpf),
      // Haengt das Netz, nach der Frist in die Warteschlange. Doppelt entsteht
      // nichts: neue tragen ihre neueId, Aenderungen sind wiederholbar.
      ...(methode !== "DELETE" ? { signal: AbortSignal.timeout(ANLEGEN_FRIST_MS) } : {}),
    });
    if (antwort.ok) return true;
    const d = await antwort.json().catch(() => ({}));
    snackInfo(d.neuVerknuepfen
      ? "Dafür einmal in den Einstellungen trennen und neu verbinden."
      : (d.error || "Google hat die Änderung nicht angenommen."));
  } catch (e) {
    if (methode !== "DELETE") return "offline";
    snackInfo("Keine Verbindung zu Google.");
  }
  return false;
}

// `fAuftrag`: die Felder, die gespeichert werden sollen - Standard ist das offene
// Formular. Mit Angabe laeuft es im Hintergrund (Wechsel auf einen anderen Termin);
// Fenster und Knoepfe werden dann nur angefasst, wenn dieses Formular noch offen ist.
// danachAnsicht (seit 20.12.2026 abends, Hendrik): nach dem Speichern bleibt das Fenster offen und zeigt wieder die
// Ansicht dieses einen Termins, statt zu schliessen - so beim Tipp auf die freie Flaeche unten im Bearbeiten-Fenster
// (siehe dort). Bei einer Serie schliesst es wie bisher: "dieser und folgende" kann die Kennung des Termins aendern.
async function speichereTermin(termin, fAuftrag, danachAnsicht = false) {
  const f = fAuftrag || formularFelder;
  if (!f || f.speichert) return;
  const offen = () => formularFelder === f;
  if (!f.titel.trim()) {
    // Vorher passierte hier einfach nichts - man tippte auf Speichern, und
    // der Dialog blieb stumm stehen.
    if (offen()) {
      const zeile = kalTerminBox.querySelector(".kal-form-titelzeile");
      if (zeile) zeile.classList.add("fehlt");
      const feld = kalTerminBox.querySelector(".kal-form-titel");
      if (feld) feld.focus();
    }
    snackInfo("Bitte einen Titel eingeben.");
    return;
  }
  const w = f.wiederholung;
  if (w.laufzeit === "bis" && (!w.bis || w.bis < f.startDatum)) w.bis = f.startDatum;
  const regelNeu = baueRegel(w, f.ganztags);
  // Die Regel geht nur mit, wenn sie wirklich neu ist. Eine unangetastete
  // Serie - auch eine, deren Regel das Formular gar nicht abbilden kann -
  // bleibt so bei Google stehen, wie sie ist.
  const regelGeaendert = termin
    ? f.wdhAngefasst && w.art !== "fremd" && f.regelAlt !== null && regelNeu !== f.regelAlt
    : !!regelNeu;

  const rumpf = {
    titel: f.titel.trim(), ganztags: f.ganztags,
    startDatum: f.startDatum, endDatum: f.endDatum, vonZeit: f.vonZeit, bisZeit: f.bisZeit,
    farbe: f.farbe, notiz: f.notiz, ort: f.ort,
    zeitzone: Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Berlin",
  };
  if (regelGeaendert) rumpf.regel = regelNeu;

  if (termin && termin.wartet) {
    if (termineLiefernNach) { snackInfo("Wird gerade gesendet – gleich noch einmal."); return; }
    const liste = warteAlle();
    const eintrag = liste.find(e => warteId(e) === termin.id);
    if (eintrag) {
      // Kennung (und bei Aenderungen der bekannte Google-Stand) bleiben.
      const { neueId, id, regel } = eintrag.rumpf;
      eintrag.rumpf = { ...rumpf, neueId, id: eintrag.art === "aendern" ? id : undefined,
                        regel: regelGeaendert ? regelNeu : regel };
      if (!warteSchreiben(liste)) { snackInfo("Konnte nicht gespeichert werden."); return; }
    }
    // Nicht mehr da = inzwischen gesendet: dann steht er bei Google.
    if (offen()) schliesseTerminFormular(); else zeichneAlles();
    snackInfo(eintrag ? "Termin geändert." : "Der Termin wurde inzwischen gesendet.");
    liefereTermineNach();
    return;
  }
  if (!termin) rumpf.neueId = f.neueId || (f.neueId = neueTerminId());
  if (termin) {
    rumpf.id = termin.id;
    if (termin.serieId) {
      // Eine geaenderte Wiederholung gilt fuer die Serie, nie fuer einen
      // einzelnen Tag daraus - "Nur diesen Termin" entfaellt dann.
      const umfang = await frageUmfang("Änderung speichern", !regelGeaendert, false);
      if (!umfang) return;
      rumpf.serieId = termin.serieId;
      rumpf.umfang = umfang;
    }
  }

  // Gegen den Doppeltipp: eine zweite Anfrage legte den Termin zweimal an.
  f.speichert = true;
  // Alle Wege zum Speichern sperren: Knopf unten, ✓ und die Kapsel "Speichern" oben.
  const knoepfe = offen() ? [...kalTerminBox.querySelectorAll(".kal-fuss-knopf.primaer, .kopf-ok, .d-speichern")] : [];
  for (const b of knoepfe) b.disabled = true;
  const ok = await terminAnfrage(termin ? "PUT" : "POST", rumpf);
  f.speichert = false;
  if (ok === "offline") {
    if (termin && termin.serieId) {
      for (const b of knoepfe) b.disabled = false;
      snackInfo("Serientermine lassen sich nur mit Netz ändern.");
      return;
    }
    const eintrag = termin
      ? { art: "aendern", email: eigeneEmail, rumpf, basis: termin }
      : { email: eigeneEmail, rumpf };
    if (!warteSchreiben([...warteAlle(), eintrag])) {
      for (const b of knoepfe) b.disabled = false;
      snackInfo("Keine Verbindung zu Google.");
      return;
    }
    if (offen()) schliesseTerminFormular(); else zeichneAlles();
    snackInfo("Ohne Verbindung gemerkt – wird nachgetragen");
    return;
  }
  if (!ok) { for (const b of knoepfe) b.disabled = false; return; }
  if (offen()) {
    if (danachAnsicht && termin && !termin.serieId) {
      f.modus = "ansicht";
      f.ausgang = terminSchnappschuss(f);
      f.wdhAngefasst = false;
      zeichneTerminPopup();
    } else schliesseTerminFormular();
  }
  // Frisch holen statt von Hand nachzupflegen: so steht im Panel genau das,
  // was bei Google steht - bei einer Serie auch alle anderen Tage.
  googleGeladen = null;
  await ladeGoogle();
  snackInfo(termin ? "Termin geändert." : "Termin angelegt.");
}

// Loeschen steht unten in der Ansicht eines Termins (bis 25.09.2026 in der
// Zwischenmaske). Die Rueckfrage bleibt: bei Google ist Loeschen endgueltig.
async function loescheTerminBeiGoogle(termin) {
  if (termin.wartet === "neu") {
    const ja = await frage(`„${termin.titel}“ löschen?`, "Der Termin wurde noch nicht an Google gesendet.",
      [{ wert: "ja", text: "Löschen", gefahr: true }]);
    if (!ja) return;
    if (termineLiefernNach) { snackInfo("Wird gerade gesendet – gleich noch einmal."); return; }
    warteEntfernen(termin.id);
    schliesseTerminFormular();
    snackInfo("Termin gelöscht.");
    return;
  }
  const rumpf = { id: termin.id };
  if (termin.serieId) {
    const umfang = await frageUmfang(`„${termin.titel}“ löschen`, true, true);
    if (!umfang) return;
    rumpf.serieId = termin.serieId;
    rumpf.umfang = umfang;
  } else {
    const ja = await frage(`„${termin.titel}“ löschen?`, "Der Termin wird auch bei Google gelöscht.",
      [{ wert: "ja", text: "Löschen", gefahr: true }]);
    if (!ja) return;
  }
  const ok = await terminAnfrage("DELETE", rumpf);
  if (!ok) return;
  warteEntfernen(termin.id);   // eine noch wartende Aenderung ist damit hinfaellig
  schliesseTerminFormular();
  googleGeladen = null;
  await ladeGoogle();
  snackInfo("Termin gelöscht.");
}

/* ---------- Termin teilen als Kalenderdatei (.ics) ---------- */
// Seit 19.12.2026 (Hendrik: "als richtige Kalenderdatei, damit man das direkt mit
// WhatsApp teilen kann"). Am iPhone/iPad/Android oeffnet das Teilen-Blatt des
// Geraets (navigator.share mit Datei) - dort ist WhatsApp dabei; wo der Browser
// keine Dateien teilen kann (PC), laedt es die Datei herunter.
// Geteilt wird das, was im Fenster steht, als EIN Termin: bei einer Serie nur dieser
// Tag, ohne Wiederholungsregel (die gehoert zur ganzen Serie und waere hier geraten).

// Text fuer ein Feld: Backslash, Semikolon, Komma und Zeilenumbrueche escapen (RFC 5545).
function icsText(t) {
  return String(t).replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/;/g, "\\;").replace(/,/g, "\\,");
}
// Zeilen sind hoechstens 75 Oktette lang, Fortsetzung mit einem Leerzeichen davor.
function icsFalte(zeile) {
  const kodierer = new TextEncoder();
  if (kodierer.encode(zeile).length <= 74) return zeile;
  const teile = [];
  let aktuell = "", laenge = 0;
  for (const zeichen of zeile) {
    const l = kodierer.encode(zeichen).length;
    if (laenge + l > 74) { teile.push(aktuell); aktuell = ""; laenge = 0; }
    aktuell += zeichen;
    laenge += l;
  }
  teile.push(aktuell);
  return teile.join("\r\n ");
}
function icsUtc(d) {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function baueIcs(f, id) {
  const jetzt = new Date();
  const zeilen = [
    // PRODID muss laut Standard dastehen, der Inhalt ist frei: neutral, ohne Namen
    // der App (Hendrik, 19.12.2026). Empfaenger sehen es in ihrem Kalender ohnehin nicht.
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Kalender//DE", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    // Gleiche Kennung im selben Format wie Googles eigener Export (<id>@google.com):
    // wer die Datei zweimal einspielt, bekommt den Termin nicht doppelt. Ohne
    // Google-Kennung eine zufaellige.
    "UID:" + icsText(id ? id + "@google.com" : (crypto.randomUUID ? crypto.randomUUID() : String(jetzt.getTime()))),
    "DTSTAMP:" + icsUtc(jetzt),
  ];
  if (f.ganztags) {
    // Ganztaegig: DTEND ist der erste Tag NACH dem Termin (im Formular steht der letzte).
    const ende = datumAusIso(f.endDatum || f.startDatum);
    ende.setDate(ende.getDate() + 1);
    zeilen.push("DTSTART;VALUE=DATE:" + f.startDatum.replace(/-/g, ""),
                "DTEND;VALUE=DATE:" + isoVonDate(ende).replace(/-/g, ""));
  } else {
    const start = zeitpunkt(f.startDatum, f.vonZeit);
    let ende = zeitpunkt(f.endDatum || f.startDatum, f.bisZeit);
    if (ende <= start) ende = new Date(start.getTime() + STUNDE);
    zeilen.push("DTSTART:" + icsUtc(start), "DTEND:" + icsUtc(ende));
  }
  zeilen.push("SUMMARY:" + icsText(f.titel.trim() || "Termin"));
  if (f.ort.trim()) zeilen.push("LOCATION:" + icsText(f.ort.trim()));
  const notiz = f.notiz.trim() ? beschreibungAlsText(f.notiz).trim() : "";
  if (notiz) zeilen.push("DESCRIPTION:" + icsText(notiz));
  zeilen.push("END:VEVENT", "END:VCALENDAR");
  return zeilen.map(icsFalte).join("\r\n") + "\r\n";
}

function icsDateiname(f) {
  const roh = (f.titel || "").trim().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 40);
  return (roh || "Termin") + ".ics";
}

async function teileTermin(f) {
  const datei = new File([baueIcs(f, formularTermin && formularTermin.id)], icsDateiname(f), { type: "text/calendar" });
  try {
    if (navigator.canShare && navigator.canShare({ files: [datei] })) {
      await navigator.share({ files: [datei] });
      return;
    }
  } catch (e) {
    if (e && e.name === "AbortError") return;   // Teilen-Blatt weggetippt
    // Sonst (nicht erlaubt, nicht unterstuetzt): wie am PC als Download.
  }
  const url = URL.createObjectURL(datei);
  const a = document.createElement("a");
  a.href = url;
  a.download = datei.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  snackInfo("Kalenderdatei geladen – zum Teilen an die Nachricht anhängen.");
}

/* ---------- Rueckfrage ---------- */
/**
 * Kleiner Dialog mit Knoepfen, liefert als Promise den gewaehlten Wert - oder
 * null fuer Abbrechen, Tipp daneben, Escape und Zurueck-Taste. Eigenes Element
 * ganz oben (#kalFrage), weil es sich ueber das Formular legt.
 */
let frageAufloesen = null;

function frage(titel, text, optionen) {
  // Eine noch offene Frage gilt als abgebrochen, bevor die naechste kommt.
  if (frageAufloesen) beantworteFrage(null);
  return new Promise(aufloesen => {
    frageAufloesen = aufloesen;
    kalFrageBox.replaceChildren();
    const kopf = document.createElement("p");
    kopf.className = "kal-frage-titel";
    kopf.textContent = titel;
    kalFrageBox.appendChild(kopf);
    if (text) {
      const erklaerung = document.createElement("p");
      erklaerung.className = "kal-frage-text";
      erklaerung.textContent = text;
      kalFrageBox.appendChild(erklaerung);
    }
    // Eine Wahl: Abbrechen | Wahl nebeneinander wie in allen Fenstern (seit
    // 19.11.2026). Mehrere (Serientermin: welche?): untereinander wie ein
    // Aktionsblatt, Abbrechen zuletzt.
    const einzeln = optionen.length === 1;
    const knoepfe = document.createElement("div");
    knoepfe.className = einzeln ? "kal-frage-knoepfe knopfreihe" : "kal-frage-knoepfe";
    const abbrechen = document.createElement("button");
    abbrechen.type = "button";
    abbrechen.className = "btn";
    abbrechen.textContent = "Abbrechen";
    abbrechen.addEventListener("click", () => beantworteFrage(null));
    if (einzeln) knoepfe.appendChild(abbrechen);
    for (const o of optionen) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "btn" + (o.gefahr ? " gefahr" : "");
      b.textContent = o.text;
      b.addEventListener("click", () => beantworteFrage(o.wert));
      knoepfe.appendChild(b);
    }
    if (!einzeln) knoepfe.appendChild(abbrechen);
    kalFrageBox.appendChild(knoepfe);
    kalFrage.hidden = false;
    if (!("ontouchstart" in window)) (einzeln ? knoepfe.lastChild : knoepfe.firstChild).focus();
  });
}

function beantworteFrage(wert) {
  const aufloesen = frageAufloesen;
  frageAufloesen = null;
  kalFrage.hidden = true;
  kalFrageBox.replaceChildren();
  if (aufloesen) aufloesen(wert);
}

// Die drei Wege bei einer Serie - wie bei Samsung und Google.
function frageUmfang(titel, mitDiesem, gefahr) {
  const optionen = [];
  if (mitDiesem) optionen.push({ wert: "dieser", text: "Nur diesen Termin", gefahr });
  optionen.push({ wert: "folgende", text: "Diesen und alle folgenden", gefahr },
                { wert: "alle", text: "Alle Termine der Serie", gefahr });
  return frage(titel, "Dieser Termin gehört zu einer Serie.", optionen);
}

/**
 * Anlege-Zeile unter dem gewaehlten Tag.
 *
 * Das ToDo landet in der gerade AKTIVEN Liste und dort ohne Bereich - der
 * Kalender kennt keinen Bereich, und "Ohne Bereich" ist genau der Auffang
 * dafuer; zuordnen laesst es sich danach auf dem Board wie jedes andere.
 *
 * Die Zeile schliesst sich nach dem Anlegen. Sie blieb einmal offen, damit man
 * mehrere hintereinander eintippen kann - nur gab es dann gar keinen Weg mehr
 * heraus: Escape leerte das Feld, schloss es aber nicht, und einen Abbrechen-
 * Knopf gab es nicht. Wer mehrere anlegen will, tippt wieder auf das ＋.
 */
function baueAnlegeZeile(tag) {
  const zeile = document.createElement("div");
  zeile.className = "kal-anlegen";

  const feld = document.createElement("input");
  feld.type = "text";
  feld.className = "kal-anlegen-feld";
  feld.enterKeyHint = "done";   // Taste heisst "Fertig": schliesst nur die Tastatur
  feld.placeholder = "Für diesen Tag anlegen …";
  feld.value = anlegenText;
  zeile.appendChild(feld);

  // Beim Neuzeichnen (jedes Anlegen rendert das Panel neu) den Tippstand
  // halten - sonst verliert man den halb geschriebenen Titel, sobald
  // irgendwo anders etwas passiert.
  feld.addEventListener("input", () => { anlegenText = feld.value; });

  const knoepfe = document.createElement("div");
  knoepfe.className = "kal-anlegen-knoepfe";

  const alsToDo = document.createElement("button");
  alsToDo.type = "button";
  alsToDo.className = "btn klein primary";
  alsToDo.textContent = "Anlegen";
  alsToDo.addEventListener("click", () => legeToDoAn(tag, feld.value));
  knoepfe.appendChild(alsToDo);

  const abbrechen = document.createElement("button");
  abbrechen.type = "button";
  abbrechen.className = "btn klein";
  abbrechen.textContent = "Abbrechen";
  abbrechen.addEventListener("click", schliesseAnlegeZeile);
  knoepfe.appendChild(abbrechen);

  zeile.appendChild(knoepfe);
  feld.addEventListener("keydown", e => {
    // Enter legt nichts an (seit 26.12.2026), wie im Fenster "Neu".
    if (e.key === "Enter") { e.preventDefault(); feld.blur(); }
    else if (e.key === "Escape") { e.stopPropagation(); schliesseAnlegeZeile(); }
  });
  return zeile;
}

// Escape stoppt oben die Weitergabe: sonst faenge der Panel-Handler den
// Tastendruck mit ab und schloesse gleich den ganzen Kalender.
function schliesseAnlegeZeile() {
  todoEingabeOffen = false;
  anlegenText = "";
  zeichneAlles();
}

function legeToDoAn(tag, text) {
  if (!text.trim() || !aktiveListe) return;
  const bereich = ohneBereichId(aktiveListe);
  if (!state.categories.some(c => c.id === bereich)) {
    state.categories.unshift({ id: bereich, name: OHNE_NAME });
  }
  anlegenText = "";
  todoEingabeOffen = false;
  addTodoTo(bereich, null, text, tag, null);   // rendert und speichert selbst
}

// Das Symbol steht vor der Beschriftung: ToDos und Termine unterscheiden sich
// dadurch schon am Rand, bevor man das Wort gelesen hat. Vorher sahen beide
// Ueberschriften gleich aus (dieselbe graue Kapitaelchen-Zeile) und die
// Abschnitte liefen ineinander.
// anzahl (seit 01.12.2026 abends, Hendriks Wahl B): die Zahl steht grau rechts
// statt rot im Titel - die roten Kanten an den Zeilen zeigen das Draengende schon.
function baueGruppenKopf(text, beimPlus, einzahl, faellig, symbol, anzahl = null) {
  const kopf = document.createElement("p");
  kopf.className = "kal-gruppe" + (faellig ? " faellig" : "");
  const beschriftung = document.createElement("span");
  beschriftung.className = "kal-gruppe-text";
  if (symbol) {
    const zeichen = document.createElement("span");
    zeichen.className = "kal-gruppe-symbol";
    zeichen.setAttribute("aria-hidden", "true");
    zeichen.textContent = symbol;
    beschriftung.appendChild(zeichen);
  }
  beschriftung.appendChild(document.createTextNode(text));
  kopf.appendChild(beschriftung);
  if (anzahl) {
    const zahl = document.createElement("span");
    zahl.className = "kal-gruppe-anzahl";
    zahl.textContent = String(anzahl);
    kopf.appendChild(zahl);
  }
  if (beimPlus) {
    const plus = document.createElement("button");
    plus.type = "button";
    plus.className = "kal-gruppe-plus";
    plus.textContent = "＋";
    plus.title = `${einzahl || text} für diesen Tag anlegen`;
    plus.addEventListener("click", beimPlus);
    kopf.appendChild(plus);
  }
  return kopf;
}

function baueLeerZeile(text, extra = "") {
  const p = document.createElement("p");
  p.className = "kal-leer" + (extra ? " " + extra : "");
  p.textContent = text;
  return p;
}

// Dasselbe Google-G wie in den Einstellungen (index.html, #googleVerbinden).
const GOOGLE_G_SVG = '<svg viewBox="0 0 48 48" width="14" height="14">'
  + '<path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.6 2.6 30.2 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.8 6.1C12.3 13.2 17.7 9.5 24 9.5z"/>'
  + '<path fill="#4285F4" d="M46.1 24.6c0-1.6-.1-3.1-.4-4.6H24v9.1h12.4c-.5 2.9-2.2 5.3-4.7 6.9l7.3 5.7c4.3-3.9 6.8-9.7 6.8-16.6z"/>'
  + '<path fill="#FBBC05" d="M10.4 28.6c-.5-1.4-.8-2.9-.8-4.6s.3-3.2.8-4.6l-7.8-6.1C.9 16.5 0 20.1 0 24s.9 7.5 2.6 10.7l7.8-6.1z"/>'
  + '<path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.3-5.7c-2 1.4-4.7 2.3-8.6 2.3-6.3 0-11.7-3.7-13.6-9.2l-7.8 6.1C6.5 42.6 14.6 48 24 48z"/>'
  + '</svg>';

// "Mit Google verbinden" im Tag, wenn noch kein Kalender verbunden ist. Wie in
// den Einstellungen ein echter Seitenwechsel zu Google (kein fetch: der
// Zustimmungsdialog braucht ihn); zurueck kommt der Browser auf "/?google=...".
function baueGoogleVerbinden() {
  const k = document.createElement("button");
  k.type = "button";
  k.className = "btn klein google-btn kal-google-verbinden";
  k.innerHTML = `<span class="google-g" aria-hidden="true">${GOOGLE_G_SVG}</span>Mit Google verbinden`;
  k.addEventListener("click", () => { location.href = kontoAdresse("/api/google/start"); });
  return k;
}

// Startzeit fuer die linke Spalte der Termin-Zeile ("12:15").
function startZeit(t) {
  if (t.ganztags) return "";
  const d = new Date(t.start);
  return isNaN(d) ? "" : UHR_FORMAT.format(d);
}

/**
 * Google-Termin in der Tagesliste, aufgebaut wie bei Samsung (seit
 * 25.09.2026): links die Startzeit, dann ein Balken in der Farbe des Termins,
 * rechts der Titel und darunter "12:15 – 13:15". Ohne Kasten drumherum -
 * vorher war es eine Karte mit Farbrand und Pfeil.
 *
 * `zeitZeigen` ist false, wenn der Termin davor zur selben Zeit beginnt: dann
 * steht die Zeit wie bei Samsung nur einmal. Ganztaegige tragen statt der Zeit
 * ein Kalender-Symbol, ebenfalls nur beim ersten. Ein Tipp oeffnet den Termin im
 * Formular als Ansicht (siehe oeffneTerminFormular).
 *
 * `tagText` (seit 19.12.2026, nur "Als Nächstes" unter Heute): der Tag des
 * Termins ("Morgen", "Di 22.12.") steht klein und grau in der Zeitspalte ueber
 * der Uhrzeit bzw. dem Kalender-Symbol - statt einer eigenen grauen Zeile
 * darueber. Die Spalte ist dann breiter (style.css/design-d.css, .mit-tag).
 */
function baueTerminZeile(t, zeitZeigen, tagText = "") {
  const kal = googleZustand.kalender.find(k => k.id === t.kalenderId);
  // Farbe kommt fertig aufgeloest vom Server (eigene Termin-Farbe schlaegt
  // Kalender-Farbe); der Rueckgriff auf den Kalender faengt nur aeltere
  // Antworten ohne das Feld ab.
  const farbe = farbWert(t.farbe) || farbWert(kal && kal.farbe);

  const zeile = document.createElement("button");
  zeile.type = "button";
  zeile.className = "kal-termin-zeile" + (t.wartet ? " wartet" : "");
  // Zarte Flaeche in der Terminfarbe (style.css, [style*="--termin-farbe"]);
  // ohne Farbe bleibt die Zeile flach.
  if (farbe) zeile.style.setProperty("--termin-farbe", farbe);
  zeile.addEventListener("click", () => oeffneTerminFormular(kalAuswahl, t));

  const zeit = document.createElement("span");
  zeit.className = "kal-termin-zeit";
  if (tagText) {
    zeit.classList.add("mit-tag");
    const marke = document.createElement("span");
    marke.className = "kal-termin-zeit-tag";
    marke.textContent = tagText;
    zeit.appendChild(marke);
  }
  if (!zeitZeigen) { /* dieselbe Zeit wie darueber - bleibt leer */ }
  else if (t.ganztags) zeit.appendChild(formSymbol("kalender"));
  else if (tagText) {
    const uhr = document.createElement("span");
    uhr.textContent = startZeit(t);
    zeit.appendChild(uhr);
  } else zeit.textContent = startZeit(t);
  zeile.appendChild(zeit);

  const balken = document.createElement("span");
  balken.className = "kal-termin-balken";
  if (farbe) balken.style.background = farbe;
  zeile.appendChild(balken);

  const text = document.createElement("span");
  text.className = "kal-termin-text";
  const titel = document.createElement("span");
  titel.className = "kal-termin-titel";
  titel.textContent = t.titel;
  text.appendChild(titel);

  // Herkunft nur bei WEITEREN Kalendern. Beim eigenen Hauptkalender stuende
  // hier der eigene Name - der sagt nichts, was man nicht schon weiss.
  const herkunft = (kal && !kal.primaer) ? kalenderName(kal) : "";
  // Ganztaegige tragen schon das Kalender-Symbol in der Zeitspalte - "Ganztaegig"
  // noch einmal darunter kostete bei zwei Terminen zwei Zeilen (Hendrik,
  // 19.10.2026). Sie sind damit einzeilig; fuer Screenreader sagt es das
  // aria-label. Der Rest (Zeitspanne, fremder Kalender) bleibt unveraendert.
  const dauerText = [t.ganztags ? "" : zeitLabel(t), herkunft, t.wartet ? "wartet auf Netz" : ""].filter(Boolean).join(" · ");
  if (dauerText) {
    const dauer = document.createElement("span");
    dauer.className = "kal-termin-dauer";
    dauer.textContent = dauerText;
    text.appendChild(dauer);
  }
  if (t.ganztags) zeile.setAttribute("aria-label", [t.titel, "ganztägig", herkunft, t.wartet ? "wartet auf Netz" : ""].filter(Boolean).join(", "));

  zeile.appendChild(text);
  return zeile;
}

/* ---------- Ganztaegige, getrennt vom Tagesplan (seit 25.12.2026) ---------- */
// Hendriks Wahl nach Mockups: je Termin eine schmale Zeile; bei mehrtaegigen
// "Tag 3 von 6", der Strich unten in der Terminfarbe waechst mit.
function baueGanztags(termine, tag) {
  const box = document.createElement("div");
  box.className = "gz";
  const kopf = document.createElement("p");
  kopf.className = "gz-kopf";
  kopf.textContent = "Ganztägig";
  box.appendChild(kopf);
  const tage = (von, bis) => Math.round((Date.parse(bis) - Date.parse(von)) / 864e5);
  for (const t of termine) {
    const kal = googleZustand.kalender.find(k => k.id === t.kalenderId);
    const farbe = farbWert(t.farbe) || farbWert(kal && kal.farbe) || "var(--accent)";
    // Googles Ende ist bei Ganztaegigen ausschliesslich.
    const dauer = t.ende ? Math.max(1, tage(t.start, t.ende)) : 1;
    const nummer = Math.min(dauer, Math.max(1, tage(t.start, tag) + 1));
    const zeile = document.createElement("button");
    zeile.type = "button";
    zeile.className = "gz-zeile" + (t.wartet ? " wartet" : "");
    zeile.addEventListener("click", () => oeffneTerminFormular(tag, t));
    const titel = document.createElement("span");
    titel.className = "gz-titel";
    titel.textContent = t.titel;
    zeile.appendChild(titel);
    if (dauer > 1) {
      const zaehler = document.createElement("span");
      zaehler.className = "gz-tag";
      zaehler.textContent = `Tag ${nummer} von ${dauer}`;
      zeile.appendChild(zaehler);
    }
    if (t.wartet) {
      const marke = document.createElement("span");
      marke.className = "gz-tag";
      marke.textContent = "wartet auf Netz";
      zeile.appendChild(marke);
    }
    const balken = document.createElement("span");
    balken.className = "gz-balken";
    balken.setAttribute("aria-hidden", "true");
    balken.style.background = farbe;
    balken.style.width = (nummer / dauer) * 100 + "%";
    zeile.appendChild(balken);
    box.appendChild(zeile);
  }
  return box;
}

/* ---------- Zeitleiste (heute seit 18.12.2026, andere Tage seit 25.12.2026) ---------- */
/*
 * Entwurf C aus ToDo/entwuerfe/Heute/ (Hendriks Wahl), beim laufenden Termin
 * mit dem Fortschrittsbalken aus Entwurf B. Die Box (.zl) kennt ihre Termine
 * (box._termine) und zeichnet sich im Minutentakt selbst neu - nur sie, nicht
 * der ganze Tag: eine offene Anlege-Zeile oder ein Ziehen darunter bleibt
 * unberuehrt.
 */
const ZL_FREI_AB_MIN = 30; // kuerzere Luecken sind keine "freie Zeit"

function zlDauer(min) {
  min = Math.max(1, Math.round(min));
  if (min < 60) return `${min} Min`;
  const h = Math.floor(min / 60), m = min % 60;
  if (m === 0) return `${h} Std`;
  if (m === 30) return `${h}½ Std`;
  return `${h} Std ${m} Min`;
}

function baueZeitleiste(termine, tag) {
  const box = document.createElement("div");
  box.className = "zl";
  box._termine = termine;
  box._tag = tag;
  fuelleZeitleiste(box);
  return box;
}

function fuelleZeitleiste(box) {
  const jetzt = new Date();
  const termine = box._termine || [];
  const ganz = termine.filter(t => t.ganztags);
  const mitZeit = termine.filter(t => !t.ganztags)
    .map(t => ({ t, s: new Date(t.start), e: new Date(t.ende || t.start) }))
    .filter(x => !isNaN(x.s));
  const teile = [];
  // An anderen Tagen gibt es kein "jetzt": keine Linie, nichts blass, keine
  // Restzeit - nur Reihenfolge und freie Zeit.
  const fremd = box._tag !== isoVonDate(jetzt);

  for (const t of ganz) teile.push(zlZeile(t, "ganztags", null));

  let jetztGesetzt = fremd;
  let naechsterGesetzt = fremd;
  let spaetestesEnde = null; // ueberlappende Termine: Luecke erst nach dem laengsten
  mitZeit.forEach((x, i) => {
    let zustand = "kommt";
    if (fremd) zustand = "kommt";
    else if (x.e <= jetzt) zustand = "vorbei";
    else if (x.s <= jetzt) zustand = "laeuft";
    else if (!naechsterGesetzt) { zustand = "naechster"; naechsterGesetzt = true; }
    // Die Jetzt-Linie steht vor dem ersten, das noch kommt. Laeuft gerade
    // etwas, zeigt dessen Balken die Stelle - dann keine Linie.
    if (zustand === "laeuft") jetztGesetzt = true;
    if (!jetztGesetzt && x.s > jetzt) { teile.push(zlJetzt(jetzt)); jetztGesetzt = true; }
    teile.push(zlZeile(x.t, zustand, x, jetzt));
    spaetestesEnde = spaetestesEnde && spaetestesEnde > x.e ? spaetestesEnde : x.e;
    const folge = mitZeit[i + 1];
    if (folge && (fremd || folge.s > jetzt)) {
      const von = fremd || spaetestesEnde > jetzt ? spaetestesEnde : jetzt;
      const min = (folge.s - von) / 60000;
      if (min >= ZL_FREI_AB_MIN) teile.push(zlFrei(min));
    }
  });
  if (!jetztGesetzt && mitZeit.length) teile.push(zlJetzt(jetzt));
  box.replaceChildren(...teile);
}

function zlZeile(t, zustand, x, jetzt) {
  const kal = googleZustand.kalender.find(k => k.id === t.kalenderId);
  const farbe = farbWert(t.farbe) || farbWert(kal && kal.farbe) || "var(--accent)";
  const zeile = document.createElement("button");
  zeile.type = "button";
  zeile.className = "zl-zeile zl-" + zustand + (t.wartet ? " wartet" : "");
  zeile.style.setProperty("--zl-farbe", farbe);
  zeile.addEventListener("click", () => oeffneTerminFormular(kalAuswahl, t));

  const zeit = document.createElement("span");
  zeit.className = "zl-zeit";
  if (t.ganztags) zeit.appendChild(formSymbol("kalender"));
  else zeit.textContent = startZeit(t);
  zeile.appendChild(zeit);

  const punkt = document.createElement("span");
  punkt.className = "zl-punkt";
  punkt.setAttribute("aria-hidden", "true");
  zeile.appendChild(punkt);

  const text = document.createElement("span");
  text.className = "zl-text";
  const titel = document.createElement("span");
  titel.className = "zl-titel";
  titel.textContent = t.titel;
  text.appendChild(titel);

  const herkunft = (kal && !kal.primaer) ? kalenderName(kal) : "";
  const unten = [t.ganztags ? "" : zeitLabel(t), herkunft, t.wartet ? "wartet auf Netz" : ""].filter(Boolean).join(" · ");
  let hinweis = "";
  if (zustand === "laeuft") hinweis = "noch " + zlDauer((x.e - jetzt) / 60000);
  if (zustand === "naechster") hinweis = "in " + zlDauer((x.s - jetzt) / 60000);
  if (unten || hinweis) {
    const dauer = document.createElement("span");
    dauer.className = "zl-dauer";
    dauer.textContent = unten;
    if (hinweis) {
      const b = document.createElement("b");
      b.className = "zl-hinweis";
      b.textContent = (unten ? " · " : "") + hinweis;
      dauer.appendChild(b);
    }
    text.appendChild(dauer);
  }
  if (zustand === "laeuft") {
    const balken = document.createElement("span");
    balken.className = "zl-balken";
    const fuell = document.createElement("i");
    const anteil = Math.min(1, Math.max(0, (jetzt - x.s) / (x.e - x.s || 1)));
    fuell.style.width = Math.round(anteil * 100) + "%";
    balken.appendChild(fuell);
    text.appendChild(balken);
  }
  zeile.appendChild(text);
  const art = { vorbei: "vorbei", laeuft: "läuft gerade", ganztags: "ganztägig" }[zustand];
  zeile.setAttribute("aria-label", [t.titel, t.ganztags ? "" : zeitLabel(t), art, hinweis, t.wartet ? "wartet auf Netz" : ""].filter(Boolean).join(", "));
  return zeile;
}

function zlJetzt(jetzt) {
  const el = document.createElement("div");
  el.className = "zl-jetzt";
  el.setAttribute("aria-hidden", "true");
  const zeit = document.createElement("span");
  zeit.className = "zl-zeit";
  zeit.textContent = UHR_FORMAT.format(jetzt);
  const linie = document.createElement("span");
  linie.className = "zl-jetzt-linie";
  el.append(zeit, linie);
  return el;
}

function zlFrei(min) {
  const el = document.createElement("div");
  el.className = "zl-frei";
  const zeit = document.createElement("span");
  zeit.className = "zl-zeit";
  const strich = document.createElement("span");
  strich.className = "zl-strich";
  strich.setAttribute("aria-hidden", "true");
  const text = document.createElement("span");
  text.className = "zl-frei-text";
  text.textContent = zlDauer(min) + " frei";
  el.append(zeit, strich, text);
  return el;
}

// "Als Nächstes" unter der Zeitleiste: die Termine des naechsten Tages,
// an dem etwas Neues ansteht - ohne die mehrtaegigen, die schon laufen und
// damit unter Heute stehen (seit 26.12.2026). Gesucht wird - morgen, sonst uebermorgen usw. (Hendrik, 18.12.2026).
// Sucht hoechstens 14 Tage weit und nur in dem, was von Google geladen ist.
//
// `unterHeute` (seit 19.12.2026, nur #tagOben): keine weisse Karte, der Tag steht
// in der Zeitspalte ueber der Uhrzeit ("Morgen", sonst "Di 22.12."), die graue
// Zeile darueber entfaellt. `ohneKopf`: leerer Tag - die Ueberschrift "Heute
// keine Termine" steht schon da, dann heisst die kleine Zeile ueber dem Termin
// "Nächster Termin" statt eine zweite Ueberschrift "Als Nächstes" zu setzen.
function baueAlsNaechstes(tageTermine, heute, unterHeute = false, ohneKopf = false, todoTage = null) {
  const [j, m, d] = heute.split("-").map(Number);
  for (let n = 1; n <= 14; n++) {
    const datum = new Date(j, m - 1, d + n);
    const tag = isoVonDate(datum);
    const liste = (tageTermine[tag] || []).filter(e => !e.weiterLinks).map(e => e.termin);
    // Unter Heute zaehlen auch die ToDos, die an dem Tag faellig sind (seit
    // 26.12.2026). `gezeigt` sagt dem Aufrufer, welche er oben weglassen soll.
    const todos = (todoTage && todoTage[tag]) || [];
    if (!liste.length && !todos.length) continue;
    const gezeigt = new Set(todos);
    const fertig = (bloecke) => Object.assign(bloecke, { gezeigt, termine: liste, todos, tag, n, datum });
    // Ein Tipp oeffnet den Termin unter SEINEM Tag, nicht unter heute.
    const zeileFuer = (t, tagText = "") => {
      const neu = baueTerminZeile(t, true, tagText).cloneNode(true);
      neu.addEventListener("click", () => oeffneTerminFormular(tag, t));
      return neu;
    };
    const kopf = baueGruppenKopf("Als Nächstes", null, null, false, "");
    kopf.classList.add("zl-naechstes-kopf");
    const box = document.createElement("div");
    box.className = "zl-naechstes";
    if (unterHeute && istKlein()) {
      // Handy (Hendrik, 26.12.2026): dieselben schlichten Zeilen wie im
      // Tagesplan, ohne getoente Flaeche (vorher farbige Karten).
      const wann = n === 1 ? "Morgen"
        : `${WOCHENTAG_KURZ[datum.getDay()]} ${datum.getDate()}.${datum.getMonth() + 1}.`;
      const block = document.createElement("div");
      block.className = "naechstes";
      const etikett = document.createElement("div");
      etikett.className = "naechstes-etikett";
      etikett.textContent = "Als Nächstes · " + wann;
      // Klasse "zl" nur fuers Aussehen: ohne _termine laesst der Minutentakt
      // die Liste in Ruhe.
      const zeilen = document.createElement("div");
      zeilen.className = "zl";
      zeilen.append(...liste.map(t => {
        const zeile = zlZeile(t, t.ganztags ? "ganztags" : "kommt", null).cloneNode(true);
        zeile.addEventListener("click", () => oeffneTerminFormular(tag, t));
        return zeile;
      }));
      block.append(etikett);
      if (liste.length) block.append(zeilen);
      block.append(...todos.map(t => baueEintrag(t, false, false)));
      return fertig([block]);
    }
    let tagText = "";
    if (unterHeute) {
      tagText = n === 1 ? "Morgen"
        : `${WOCHENTAG_KURZ[datum.getDay()]} ${datum.getDate()}.${datum.getMonth() + 1}.`;
      if (ohneKopf) {
        const etikett = document.createElement("div");
        etikett.className = "zl-naechstes-tag";
        etikett.textContent = "Nächster Termin";
        box.appendChild(etikett);
      }
    } else {
      const { gross, klein } = tagesUeberschrift(tag, heute);
      const tagZeile = document.createElement("div");
      tagZeile.className = "zl-naechstes-tag";
      tagZeile.textContent = gross === "Morgen" ? "Morgen" : `${gross}, ${klein}`;
      box.appendChild(tagZeile);
    }
    // Der Tag steht nur an der ersten Zeile.
    box.append(...liste.map((t, i) => zeileFuer(t, i === 0 ? tagText : "")));
    box.append(...todos.map(t => baueEintrag(t, true, false)));
    return fertig(ohneKopf ? [box] : [kopf, box]);
  }
  return null;
}

// Das naechste offene ToDo mit Datum nach heute (seit 19.12.2026): steht unter
// "Heute nichts fällig". `tage` ist nachTagen() der ToDos - Listen, die unter
// Heute abgeschaltet sind, fehlen dort schon (kalenderTermine(true)).
function naechstesToDo(tage, heute) {
  const tag = Object.keys(tage).sort().find(d => d > heute);
  return tag ? tage[tag][0] : null;
}

// Minutentakt: nur die Zeitleisten neu, und nur, wenn man sie sieht.
function aktualisiereZeitleisten() {
  if (document.hidden) return;
  document.querySelectorAll(".zl").forEach(box => { if (box._termine) fuelleZeitleiste(box); });
  // Unter Heute ist eben ein Termin zu Ende: er soll verschwinden.
  if (tagObenEl && tagObenEl._neuAb && Date.now() >= tagObenEl._neuAb && !todoEingabeOffen) zeichneTagOben();
}
setInterval(aktualisiereZeitleisten, 30000);
document.addEventListener("visibilitychange", aktualisiereZeitleisten);

/* ---------- Links in Ort und Notiz ---------- */

// Klickbare Links aus einem Text: alles, was mit http:// oder https://
// anfaengt. Bewusst nur diese beiden Schemata - "javascript:" waere hier ein
// offenes Scheunentor, und der Text kommt von fremden Kalendern.
// Der Rest bleibt Text (textContent), nie Markup.
function textMitLinks(roh) {
  const stueck = document.createDocumentFragment();
  const muster = /https?:\/\/[^\s<>"']+/g;
  let zuletzt = 0;
  let treffer;
  while ((treffer = muster.exec(roh)) !== null) {
    if (treffer.index > zuletzt) {
      stueck.appendChild(document.createTextNode(roh.slice(zuletzt, treffer.index)));
    }
    // Satzzeichen am Ende gehoeren zum Satz, nicht zur Adresse.
    let adresse = treffer[0].replace(/[.,;:!?)\]]+$/, "");
    const a = document.createElement("a");
    a.href = adresse;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.textContent = adresse;
    stueck.appendChild(a);
    zuletzt = treffer.index + adresse.length;
  }
  if (zuletzt < roh.length) stueck.appendChild(document.createTextNode(roh.slice(zuletzt)));
  return stueck;
}

// Google liefert Beschreibungen teils als HTML. Tags fliegen raus, aber
// Zeilenumbrueche bleiben erhalten: eine Liste, die zu einem einzigen Absatz
// zusammenlaeuft, ist im Dialog schlechter lesbar als im Kalender selbst.
function beschreibungAlsText(roh) {
  return roh
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|tr|h[1-6])>/gi, "\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// Eine ToDo-Zeile der Tagesliste: Haken zum Erledigen + der Eintrag selbst,
// der wie gehabt zum ToDo auf dem Board springt. Der Rahmen gehoert der Zeile,
// nicht mehr dem Eintrag - sonst saehe der Haken aus, als stuende er neben der
// Karte statt darin.
// mitBis: in der Heute-Ansicht steht der Termin als "bis …" dahinter (bisText).
// relativ: Ueberfaelliges unter Heute nennt "gestern" / "vor N Tagen" (faelligKapsel).
function baueEintrag(t, mitDatum, faellig, mitBis = false, relativ = false) {
  const zeile = document.createElement("div");
  zeile.className = "kal-todo-zeile" + (faellig ? " faellig" : "");
  // Fuer die Uhr, die man auf die Zeile zieht (zeiterfassung.js, ztZielAus).
  zeile.dataset.id = t.id;
  zeile.dataset.board = t.boardId;

  // Der Kalender bearbeitet sonst nichts, aber Abhaken ist die eine Sache, die
  // man beim Blick auf "was ist heute faellig" tatsaechlich tun will. Laeuft
  // ueber toggleDone in app.js - mit boardId, denn die Tagesliste zeigt ToDos
  // aus allen Listen, nicht nur aus der gerade aktiven.
  const haken = document.createElement("label");
  haken.className = "kal-haken";
  haken.title = "Als erledigt abhaken";
  const kasten = document.createElement("input");
  kasten.type = "checkbox";
  kasten.className = "check";
  kasten.checked = !!t.done;
  kasten.addEventListener("change", () => hakeAbMitAnimation(zeile, t.id, t.boardId));
  haken.appendChild(kasten);
  zeile.appendChild(haken);

  const knopf = document.createElement("button");
  knopf.type = "button";
  knopf.className = "kal-eintrag";
  knopf.addEventListener("click", () => springeZuToDo(t.boardId, t.id));
  // Der farbige Punkt vor dem Titel ist seit 19.11.2026 weg: die Farbe traegt
  // jetzt der Bereichsname darunter (doppelt war es nur unruhig).

  const text = document.createElement("span");
  text.className = "kal-eintrag-text";

  const titel = document.createElement("span");
  titel.className = "kal-eintrag-titel";
  titel.textContent = t.text;
  text.appendChild(titel);

  // Herkunft: Listenname nur, wenn es NICHT die gerade aktive Liste ist -
  // sonst steht bei jedem Eintrag dieselbe Selbstverstaendlichkeit.
  // Der Bereich in seiner Farbe (seit 19.11.2026, Hendrik: "wenn das ToDo
  // einen Bereich hat, den Bereich in der gewaehlten Farbe"). Die Farbe nur aus
  // der festen Palette (FARBEN in app.js), nie als freier Text in einen Stil.
  // Seit 01.12.2026 abends (Hendriks Wahl B): der Bereich als kleiner Farbpunkt
  // mit grauem Namen, die Faelligkeit rechts als Kapsel - die rechte Kante
  // ueberfliegt man und weiss, was drueckt. "noch N Tage" bleibt im Text.
  const teile = [];
  if (t.boardId !== aktiveListe && t.boardName) teile.push(t.boardName);
  if (t.bereich) {
    const bereich = document.createElement("span");
    bereich.className = "kal-eintrag-bereich";
    if (t.farbe && FARBEN.some(f => f.id === t.farbe)) {
      const punkt = document.createElement("span");
      punkt.className = "kal-eintrag-punkt";
      punkt.style.setProperty("--bereich-farbe", `var(--farbe-${t.farbe})`);
      bereich.appendChild(punkt);
    }
    bereich.append(t.bereich);
    teile.push(bereich);
  }
  if (mitBis && t.due) {
    const heute0 = isoAlsDate(todayStr());
    const tage = Math.round((isoAlsDate(t.due) - heute0) / 86400000);
    if (tage > 1) teile.push(`noch ${tage} Tage`);
  }
  if (teile.length) {
    const meta = document.createElement("span");
    meta.className = "kal-eintrag-meta";
    teile.forEach((teil, i) => {
      if (i) meta.appendChild(document.createTextNode(" › "));
      meta.append(teil);
    });
    text.appendChild(meta);
  }

  knopf.appendChild(text);
  if ((mitDatum || mitBis) && t.due) knopf.appendChild(faelligKapsel(t.due, relativ));
  zeile.appendChild(knopf);
  return zeile;
}

// Die Kapsel rechts: ueberfaellig und morgen rot, heute orange (wie am Board),
// spaeter grau mit Datum.
// `relativ` (seit 19.12.2026, nur unter Heute): Ueberfaelliges sagt "gestern"
// bzw. "vor 4 Tagen" statt des Datums - ab 7 Tagen steht wieder das Datum da,
// "vor 12 Tagen" rechnet niemand im Kopf nach. Das volle Datum bleibt im Tooltip.
function faelligKapsel(iso, relativ = false) {
  const heute = todayStr();
  const k = document.createElement("span");
  k.className = "kal-faellig";
  if (iso < heute) {
    k.classList.add("rot");
    const tage = Math.round((isoAlsDate(heute) - isoAlsDate(iso)) / 86400000);
    k.textContent = relativ && tage === 1 ? "gestern"
      : relativ && tage < 7 ? `vor ${tage} Tagen`
      : datumOhneJahr(iso);
    k.title = terminText(iso, false);
  }
  else if (iso === heute) { k.classList.add("orange"); k.textContent = "heute"; }
  else if (iso === addDaysStr(1)) { k.classList.add("rot"); k.textContent = "morgen"; }
  else { k.textContent = datumOhneJahr(iso); k.title = `bis ${tagKurz(iso)}`; }
  return k;
}

// ---------- Springen ----------
// Der Kalender bearbeitet selbst nichts: er holt die richtige Liste nach
// vorne und uebergibt an den Bearbeiten-Modus des Boards. Das kurze
// Aufblinken zeigt, wo man gelandet ist.
function springeZuToDo(boardId, todoId) {
  // Am PC/iPad (ab 700 px) bleibt der Kalender mit seiner Tagesspalte stehen:
  // das Detailfenster legt sich rechts darueber (seit 10.12.2026).
  const imKalender = kalOffen && document.documentElement.classList.contains("d-gross");
  // Sonst liegt der Kalender als eigene Ansicht ueber dem Board und muss weichen,
  // sonst landet die Bearbeitung unsichtbar dahinter.
  if (!imKalender) schliesseKalender();
  if (boardId !== aktiveListe) wechsleListe(boardId);
  startEdit(todoId);
  if (imKalender) return;
  const karte = document.querySelector(`.todo[data-id="${todoId}"]`);
  if (!karte) return;
  karte.scrollIntoView({ behavior: "smooth", block: "center" });
  karte.classList.add("kal-treffer");
  setTimeout(() => karte.classList.remove("kal-treffer"), 1600);
}

// ---------- Auswahl / Navigation ----------
function waehleTag(iso) {
  // Am Handy oeffnet EIN Tipp den Tag als Karte - auch einen leeren (seit
  // 26.09.2026, Hendriks Wunsch). Zwei Tage lang markierte der erste Tipp
  // nur, und erst der zweite oeffnete; ein leerer Tag sprang dabei gleich in
  // "Neuer Termin". In der Karte steht fuer beides ein ＋.
  if (tagKarteOffen && istKlein() && iso === kalAuswahl) { schliesseTagKarte(); return; }
  kalAuswahl = iso;
  schliesseEingaben();
  aktualisiereAuswahl();
  oeffneTagKarte();
}

/**
 * Nur die Auswahl umhaengen, statt den ganzen Kalender neu zu zeichnen.
 *
 * Am Raster aendert ein Tageswechsel genau eine Klasse - alles andere
 * (Wochentage, Punkte, Balken, Zeilenzahl) bleibt, wie es ist. Es KOMPLETT neu
 * zu bauen hatte am Rechner eine haessliche Nebenwirkung: die angeklickte
 * Zelle verschwand mitsamt ihrem :hover aus dem Dokument, und der Ersatz
 * darunter bekam ihn erst beim naechsten Mausruck wieder. Fuer den Nutzer sah
 * das aus, als bliebe der Hover am alten Tag haengen.
 *
 * Die Tagesliste muss neu, die ist ja die eigentliche Antwort auf den Tipp.
 */
function aktualisiereAuswahl() {
  for (const zelle of kalRaster.querySelectorAll(".kal-tag")) {
    zelle.classList.toggle("gewaehlt", zelle.dataset.tag === kalAuswahl);
  }
  zeichneTagOben();
}

/* ---------- Tages-Karte (Handy) ---------- */
/**
 * Am Handy fuellt das Raster die Ansicht (seit 24.09.2026, nach dem Samsung
 * Kalender); ein Tag zeigt seinen Inhalt in einer Karte darueber. Drin steht
 * dasselbe wie in der Tagesliste am Rechner - es ist dieselbe Funktion -, und
 * unten das runde Plus fuer einen Termin. Ein ToDo legt das kleine ＋ an der
 * Ueberschrift "ToDos" an; das grosse Feld unten ist am 25.09.2026 gefallen
 * (Hendrik: "benutze ich so gut wie nie").
 *
 * Links und rechts schauen Vor- und Folgetag hervor; Wisch oder ein Tipp auf
 * einen Nachbarn blaettert (siehe blaettere). Geschlossen wird mit einem Tipp
 * daneben, Escape oder der Zurueck-Taste (siehe schliesseObersteEbene).
 */
let tagKarteOffen = false;

// Am Handy ist die Tages-Karte seit 25.12.2026 ein Blatt von unten: halbhoch
// ueber dem Raster, hochziehen macht es gross, herunterziehen schliesst es.
// Das Raster darueber bleibt bedienbar (ein Tipp wechselt den Tag).
let blattHoehe = null;   // px, null = Startmass (44 % der Hoehe)
function istKlein() { return document.documentElement.classList.contains("d-klein"); }

// Unterkante an die Leiste setzen und das Raster so weit hochschieben, dass die
// Woche des gewaehlten Tages direkt ueber dem Blatt bleibt. `translate` statt
// `transform`: transform gehoert dem Monatswisch (setzeStreifen).
function setzeBlatt() {
  if (!tagKarteOffen || !istKlein()) { kalRasterStreifen.style.translate = ""; return; }
  const leiste = document.querySelector(".fusszeile.unten:not([hidden])");
  const unten = leiste ? Math.max(0, window.innerHeight - leiste.getBoundingClientRect().top) : 0;
  kalTagPopup.style.setProperty("--blatt-unten", unten + "px");
  if (blattHoehe === null) kalTagPopup.style.removeProperty("--blatt-h");
  else kalTagPopup.style.setProperty("--blatt-h", blattHoehe + "px");
  const zelle = [...kalRaster.querySelectorAll(".kal-tag")].find(z => z.dataset.tag === kalAuswahl);
  if (!zelle) { kalRasterStreifen.style.translate = ""; return; }
  // Lage der Zelle ohne die laufende Verschiebung.
  const bahn = kalRasterBahn.getBoundingClientRect();
  const zelleUnten = bahn.top + (zelle.getBoundingClientRect().bottom
    - kalRasterStreifen.getBoundingClientRect().top);
  // Endmass des halben Blatts, nicht die gerade sichtbare Lage (es gleitet noch).
  const blattOben = window.innerHeight - unten - (blattHoehe ?? window.innerHeight * 0.44);
  // Hoechstens so weit, dass die Woche noch unter den Wochentagen steht.
  const weg = Math.max(0, Math.min(Math.ceil(zelleUnten - blattOben),
    Math.floor(zelleUnten - zelle.offsetHeight - bahn.top)));
  kalRasterStreifen.style.translate = weg ? `0 ${-weg}px` : "";
}

// Am PC und iPad quer (ab 1000 px) ist die Tagesspalte rechts IMMER offen, solange der
// Kalender offen ist (Hendrik, 12.12.2026: "im Kalender immer rechts ein Fenster, Standard
// heute, nach Monatswechsel der Erste"). Der Kalender ist dort dadurch 380 px schmaler als
// das Fenster - vorher fuellte er den ganzen Platz neben der Seitenleiste. Ein ✕ gibt es
// dann nicht mehr, Escape schliesst den Kalender samt Spalte. Darunter (iPad hochkant, Handy)
// bleibt alles wie vorher: dort nimmt die offene Spalte die Seitenleiste weg bzw. liegt als Karte.
const TAGSPALTE_FEST_AB = 1000;
function tagSpalteFest() { return kalOffen && window.innerWidth >= TAGSPALTE_FEST_AB; }
const KARTE_WOCHENTAG = new Intl.DateTimeFormat("de-DE", { weekday: "long" });

function oeffneTagKarte() {
  if (!kalAuswahl) return;
  tagKarteOffen = true;
  kalTagPopup.hidden = false;
  // Am PC/iPad ist sie eine Spalte rechts (design-d.css): ab 1000 px rueckt der Kalender.
  document.documentElement.classList.add("d-tag-offen");
  kalTagKarte.querySelector(".kal-tagkarte-liste").scrollTop = 0;
  zeichneKalender();   // zeichnet die Karten mit
}

function schliesseTagKarte() {
  if (!tagKarteOffen) return;
  tagKarteOffen = false;
  kalTagPopup.hidden = true;
  blattHoehe = null;
  kalTagPopup.style.removeProperty("--blatt-h");
  kalTagPopup.classList.remove("zieht");
  kalRasterStreifen.style.translate = "";
  document.documentElement.classList.remove("d-tag-offen");
  // Eine halb getippte ToDo-Zeile gehoert zu diesem Tag - beim naechsten
  // Oeffnen waere sie Altlast.
  todoEingabeOffen = false;
  anlegenText = "";
}

// Alle drei Karten neu fuellen: Kopf, Liste, Plus. Die Karten selbst stehen
// fest im HTML und bleiben - so behaelt die Liste ihre Scrollposition, wenn
// im Hintergrund etwas synchronisiert.
function zeichneTagKarte(tage, tageTermine, ueberfaellige, heute) {
  if (!tagKarteOffen || !kalAuswahl) return;
  // Das runde ＋ oeffnet das Neu-Fenster. Mit Schreibrecht bei Google geht dort ToDo
  // UND Termin, ohne nur ToDo (der Termin-Reiter zeigt dann den Weg zum Verbinden,
  // anlegen.js) - darum gibt es das ＋ auch ohne Google, solange es eine Liste gibt
  // (Testbericht F25, 19.12.2026). Vorher fuehrte es ohne Schreibrecht in einen 403.
  const plus = !!aktiveListe || (googleZustand.verbunden && googleZustand.schreiben);
  for (const karte of kalTagKarten) {
    const schritt = Number(karte.dataset.schritt);
    const iso = tagePlus(kalAuswahl, schritt);
    const datum = datumAusIso(iso);

    const kopf = karte.querySelector(".kal-tagkarte-kopf");
    kopf.replaceChildren();
    const zahl = document.createElement("span");
    zahl.className = "kal-tagkarte-zahl";
    zahl.textContent = String(datum.getDate());
    const wochentag = document.createElement("span");
    wochentag.className = "kal-tagkarte-wochentag";
    wochentag.textContent = KARTE_WOCHENTAG.format(datum);
    const unter = document.createElement("span");
    unter.className = "kal-tagkarte-unter";
    unter.textContent = MONAT_FORMAT.format(datum);
    if (iso === heute) {
      const chip = document.createElement("span");
      chip.className = "kal-heute-chip";
      chip.textContent = "heute";
      unter.appendChild(chip);
    }
    kopf.append(zahl, wochentag, unter);
    // Die Spalte am PC/iPad hat kein Schleier zum Wegklicken: ein ✕ (am Handy
    // per CSS ausgeblendet).
    if (schritt === 0 && !tagSpalteFest()) {
      const zu = document.createElement("button");
      zu.type = "button";
      zu.className = "kal-tagkarte-zu";
      zu.title = "Schließen";
      zu.setAttribute("aria-label", "Tag schließen");
      zu.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>';
      zu.addEventListener("click", schliesseTagKarte);
      kopf.appendChild(zu);
    }

    zeichneTagesliste(tage, tageTermine, ueberfaellige, heute,
                      karte.querySelector(".kal-tagkarte-liste"), true, iso, schritt === 0);
    karte.querySelector(".kal-tagkarte-fuss").hidden = !plus;
  }
  setzeBlatt();
}

// Halb ausgefuelltes Formular und offene Eingabe gehoeren zu EINEM Tag - beim
// Wechsel woandershin waeren sie nur noch Altlast.
function schliesseEingaben() {
  wahlOffen = false;
  formularOffen = false;
  formularTermin = null;
  formularTag = null;
  formularFelder = null;
  if (frageAufloesen) beantworteFrage(null);
  todoEingabeOffen = false;
  anlegenText = "";
  kalWahl.hidden = true;
  kalTerminPopup.hidden = true;
}

// Beim Monatswechsel IMMER einen Tag waehlen: im aktuellen Monat heute, in
// jedem anderen den Ersten (seit 09.10.2026, Hendriks Wahl). Vorher wurde der
// erste Tag mit einem ToDo gewaehlt - Google-Termine zaehlten dabei nicht mit,
// und in einem Monat ohne ToDos blieb der Tagesbereich leer, obwohl das
// Raster voller Termine stand.
//
// `tag` (ein Randtag des Nachbarmonats, auf den getippt wurde) geht vor: der
// Tag wird gewaehlt, am Handy oeffnet sich wie bei jedem Tipp seine Karte.
function zeigeMonat(jahr, monat, tag) {
  kalJahr = jahr;
  kalMonatNr = monat;
  if (tag) {
    kalAuswahl = tag;
    schliesseEingaben();
    oeffneTagKarte();   // zeichnet selbst
    return;
  }
  const heute = todayStr();
  const imMonat = heute.startsWith(`${jahr}-${String(monat + 1).padStart(2, "0")}`);
  // Am Handy gibt es neben dem Raster keine Tagesliste, die leer aussehen
  // koennte - ein von selbst gewaehlter Erster waere dort nur eine
  // Markierung ohne Grund. Heute bleibt gewaehlt, wenn er im Monat liegt.
  kalAuswahl = imMonat ? heute : null;
  // Feste Spalte (ab 1000 px): in jedem anderen Monat der Erste.
  if (!kalAuswahl && tagSpalteFest()) kalAuswahl = `${jahr}-${String(monat + 1).padStart(2, "0")}-01`;
  // Die Tagesspalte am PC/iPad bleibt beim Blaettern stehen - nur ohne gewaehlten Tag nicht.
  if (!kalAuswahl) schliesseTagKarte();
  if (kalAuswahl && tagSpalteFest() && !tagKarteOffen) { oeffneTagKarte(); return; }   // zeichnet selbst
  zeichneKalender();
}

function monatVerschieben(schritt, tag) {
  const d = new Date(kalJahr, kalMonatNr + schritt, 1);
  zeigeMonat(d.getFullYear(), d.getMonth(), tag);
}

// Einen Kalendertag weiter oder zurueck. Laeuft der neue Tag aus dem Monat
// heraus, blaettert das Raster mit - sonst zeigte es einen Monat, in dem der
// gewaehlte Tag gar nicht vorkommt.
function wechsleTag(schritt) {
  if (!kalAuswahl) return;
  const [j, m, t] = kalAuswahl.split("-").map(Number);
  const d = new Date(j, m - 1, t + schritt);
  kalAuswahl = isoVonDate(d);
  schliesseEingaben();
  if (d.getFullYear() !== kalJahr || d.getMonth() !== kalMonatNr) {
    kalJahr = d.getFullYear();
    kalMonatNr = d.getMonth();
  }
  zeichneKalender();
}

function springeZuHeute() {
  const heute = new Date();
  kalJahr = heute.getFullYear();
  kalMonatNr = heute.getMonth();
  // Der Tag wird immer gewaehlt, auch wenn unten gerade Fokus steht: sobald
  // jemand dorthin zurueckschaltet, soll der heutige Tag dastehen.
  kalAuswahl = todayStr();
  zeichneKalender();
}

// ---------- Oeffnen / Schliessen ----------
/**
 * Einzige Stelle, an der sich der Zustand des Panels niederschlaegt: Klassen,
 * Umschalter und der gemerkte Zustand haengen alle hier dran. Die vier
 * Aufrufer (Umschalter, Escape, Wisch, Wiederherstellen) setzen vorher
 * kalOffen und muessen sich sonst um nichts kuemmern.
 *
 * `sofort` laesst die Animation weg - beim Wiederherstellen nach dem Laden
 * soll der Kalender einfach dastehen und nicht erst hereinfahren.
 */
function setzePanel(offen, sofort) {
  // Board und Kalender loesen einander ab, statt sich zu ueberlagern -
  // dahinter liegt dann nichts mehr, was abgedunkelt oder gegen Scrollen
  // gesperrt werden muesste. Ob sich daran gerade etwas aendert, muss VOR
  // dem Umschalten der Klasse feststehen.
  const alsAnsicht = offen;
  const wechselt = alsAnsicht !== document.documentElement.classList.contains("kal-ansicht");
  if (wechselt && alsAnsicht) listeScroll = window.scrollY;

  kalPanel.style.transform = offen ? "translateX(0)" : "";
  kalPanel.setAttribute("aria-hidden", offen ? "false" : "true");
  document.documentElement.classList.toggle("kal-offen", offen);
  document.documentElement.classList.toggle("kal-ansicht", alsAnsicht);
  // Zurueck zur Liste: dorthin, wo man sie verlassen hat.
  if (wechselt && !alsAnsicht) window.scrollTo(0, listeScroll);
  // Genau eines der beiden Segmente gilt: 📋 wenn der Streifen zu ist, sonst
  // 📅. WAS unten steht, sagen die Reiter dort - die Pille beantwortet nur
  // noch "Streifen auf oder zu".
  // Die Leiste (.fuss-ansicht, seit 15.11.2026 statt der Pille 📋|📅): die
  // aktive Ansicht faerbt sich blau.
  for (const seg of document.querySelectorAll(".fuss-ansicht")) {
    const gilt = offen ? seg.dataset.ansicht === "kalender" : seg.dataset.ansicht === "liste";
    seg.setAttribute("aria-pressed", String(gilt));
  }
  // Der Zurueck-Knopf soll am Handy zur Liste fuehren statt die App zu
  // verlassen - fuer eine PWA vom Startbildschirm ist das der Unterschied
  // zwischen "eine Ansicht zurueck" und "weg".
  if (alsAnsicht && !historieEintrag) {
    historieEintrag = true;
    history.pushState({ kalender: true }, "");
  } else if (!alsAnsicht && historieEintrag) {
    historieEintrag = false;
    if (!ausPopstate) history.back();
  }
  // In den Kalender hinein ausdruecklich nach ganz oben: die Seite wird
  // schlagartig kurz (.app weg), und Safari auf dem iPhone kappt die alte
  // Scrollposition, ohne alles Feststehende neu zu setzen - die Fusszeile
  // stand dann zu hoch (Hendrik, Homescreen-App, 15.11.2026). Siehe
  // kalAnsichtNachOben unten.
  // ERST NACH pushState: der Browser merkt sich beim pushState die
  // Scrollposition des Listen-Eintrags und stellt sie beim Zurueck wieder her.
  // Stand hier vorher schon 0, landete die Liste beim Zurueck ganz oben statt
  // dort, wo man sie verlassen hat (im Test gefunden).
  if (wechselt && alsAnsicht) window.scrollTo(0, 0);

  try { localStorage.setItem(ANSICHT_KEY, offen ? "kalender" : "liste"); }
  catch (e) { /* voller Speicher - dann eben ungemerkt */ }

  // Die Tagesansicht ueber den ToDos zeigt bei offenem Kalender den gewaehlten
  // Tag, bei zugeklapptem heute - sie haengt also an genau diesem Zustand.
  zeichneTagOben();
  // Erst jetzt steht fest, wie viel die Leiste verdeckt - beim Zeichnen davor
  // galt der Kalender noch als zu. setTimeout: kalOffen wird erst danach gesetzt.
  if (offen) setTimeout(messeVollbild, 0);
}

// In der Kalenderansicht (Handy) gibt es auf Seitenebene nichts zu scrollen -
// alles steht fest, Raster und Karten blaettern in sich. Steht die Seite
// trotzdem verschoben, wandert auf dem iPhone alles Feststehende mit nach oben,
// allen voran die Fusszeile (Hendrik, Homescreen-App, 15.11.2026). Bekannte
// Ausloeser: das Kappen beim Wechsel (siehe setzePanel) und die Tastatur - iOS
// schiebt die Seite fuer ein Eingabefeld hoch und laesst sie beim Zuklappen
// oft dort stehen. Darum nach dem Verlassen eines Feldes und wenn das
// sichtbare Fenster wieder waechst zurueck auf 0 - aber nie, solange ein Feld
// den Fokus hat: dann gehoert die Verschiebung der Tastatur.
// Kurz = es gibt auf Seitenebene nichts zu scrollen: der Kalender (.app weg) oder, am
// Handy (d-klein), eine Heute-/ToDo-Seite, deren Inhalt samt Platz fuer die Leiste auf
// den Bildschirm passt. Dort ist die Seite durch die Mindesthoehe (style.css, nur iOS-
// Homescreen-App) ein paar Punkte hoeher als der Bildschirm und soll trotzdem stehen.
function kalSeiteIstKurz() {
  const html = document.documentElement;
  if (html.classList.contains("kal-ansicht")) return true;
  if (!html.classList.contains("d-klein")) return false;
  const app = document.querySelector(".app");
  return !!app && app.offsetHeight <= window.innerHeight;
}
function kalAnsichtNachOben() {
  const kurz = kalSeiteIstKurz();
  document.documentElement.classList.toggle("seite-kurz", kurz);
  if (!kurz) return;
  const fokus = document.activeElement;
  if (fokus && fokus.matches && fokus.matches("input, textarea, select, [contenteditable]")) return;
  if (window.scrollY !== 0 || window.scrollX !== 0) window.scrollTo(0, 0);
}
document.addEventListener("focusout", () => setTimeout(kalAnsichtNachOben, 60));
window.visualViewport?.addEventListener("resize", kalAnsichtNachOben);
// Beim Scrollen nicht mehr bei JEDEM Scroll-Ereignis nach oben zurueckspringen (Hendrik, 20.12.2026:
// "unter Heute spinnt er beim Scrollen, wenn da nicht viel ist, alles wackelt"): auf einer kurzen
// Seite ist die Homescreen-App ein paar Punkte hoeher als der Bildschirm (Mindesthoehe, style.css);
// wer dort wischt, schob die Seite, scrollTo(0,0) holte sie im selben Atemzug zurueck, der Finger
// schob wieder - ein schnelles Zittern. Jetzt wird erst zurueckgesetzt, wenn Ruhe ist.
let kalScrollRuhe = null;
function kalNachObenSpaeter() {
  clearTimeout(kalScrollRuhe);
  kalScrollRuhe = setTimeout(kalAnsichtNachOben, 160);
}
window.addEventListener("scroll", kalNachObenSpaeter, { passive: true });

// Und auf einer kurzen Seite (html.seite-kurz) wird ein senkrechter Zug gar nicht erst zum
// Scrollen: dort gibt es nichts zu scrollen, die paar Punkte Luft sollen nicht nachgeben.
// Ausgenommen sind Zuege, die in einer wirklich scrollbaren Flaeche beginnen (Listen in
// Fenstern, Zeit-Rad ...), und alles mit mehr als einem Finger. Kleine Bewegungen (ein Tipp
// mit zittrigem Finger) bleiben unberuehrt.
let kalFinger = null;   // {x, y, sperren} der laufenden Beruehrung, sonst null
function kalHatScrollbarenVorfahr(el) {
  for (; el && el !== document.documentElement; el = el.parentElement) {
    const oy = getComputedStyle(el).overflowY;
    if ((oy === "auto" || oy === "scroll") && el.scrollHeight > el.clientHeight + 1) return true;
  }
  return false;
}
document.addEventListener("touchstart", e => {
  const t = e.touches[0];
  kalFinger = e.touches.length === 1 && document.documentElement.classList.contains("seite-kurz")
    ? { x: t.clientX, y: t.clientY, sperren: !kalHatScrollbarenVorfahr(e.target) }
    : null;
}, { passive: true });
document.addEventListener("touchmove", e => {
  if (!kalFinger || !kalFinger.sperren || e.touches.length !== 1 || !e.cancelable) return;
  const t = e.touches[0];
  const dy = Math.abs(t.clientY - kalFinger.y);
  if (dy > 6 && dy > Math.abs(t.clientX - kalFinger.x)) e.preventDefault();
}, { passive: false });
document.addEventListener("touchend", () => { kalFinger = null; kalNachObenSpaeter(); }, { passive: true });
document.addEventListener("touchcancel", () => { kalFinger = null; kalNachObenSpaeter(); }, { passive: true });
// Wechsel zwischen Heute und ToDos (oder abhaken, loeschen): die Seite wird kuerzer oder
// laenger, ohne dass jemand scrollt - dann muss die Scrollposition trotzdem nachgezogen werden.
if (window.ResizeObserver) {
  const kalAppEl = document.querySelector(".app");
  if (kalAppEl) new ResizeObserver(kalAnsichtNachOben).observe(kalAppEl);
}

// Zurueck-Knopf des Browsers: eine Ansicht zurueck, nicht aus der App heraus.
// Der Eintrag ist zu diesem Zeitpunkt schon vom Browser abgeraeumt, deshalb
// darf setzePanel kein history.back() nachschieben.
window.addEventListener("popstate", () => {
  if (!historieEintrag) return;
  // Erst die oberste Ebene (Rueckfrage, Formular, Detail, Karte ...): am Handy
  // ist die Zurueck-Taste DER Weg, so etwas zu schliessen. Der Kalender
  // bleibt dabei offen - also den Eintrag, den der Browser gerade abgeraeumt
  // hat, gleich wieder setzen.
  if (schliesseObersteEbene()) {
    history.pushState({ kalender: true }, "");
    return;
  }
  ausPopstate = true;
  historieEintrag = false;
  // schliesseKalender() statt nur setzePanel(false): sonst blieb kalOffen
  // stehen, und der 📅-Knopf oeffnete den Kalender danach nicht mehr - er
  // hielt ihn fuer offen (gefunden am 24.09.2026).
  schliesseKalender();
  ausPopstate = false;
});

/**
 * Die Heute-Spalte im Panel (ab 1380 px) und die Gewohnheiten darin. Bis
 * 18.10.2026 hiess das zeichneUnten() und schaltete den unteren Teil des
 * Streifens zwischen Raster und Fokus (Reiterzeile Kalender | Gewohnheiten |
 * Timer) um - die Reiterzeile gibt es nicht mehr (Hendrik: stoerte ueber dem
 * Kalender), der Streifen zeigt immer das Raster.
 *
 * Die Tagesliste im Panel gibt es nur als eigene Heute-Spalte. Darunter steht der
 * Tag ueber den ToDos (zeichneTagOben) bzw. am Handy in der Tages-Karte. Die
 * Gewohnheiten stehen am PC als Abschnitt ganz unten in der Spalte, solange der
 * Streifen offen ist; ob es sie gibt (angemeldet, Schalter), prueft fokus.js.
 */
// Die Gewohnheiten unten in der Heute-Spalte gelten immer fuer heute. Das
// "heute" an ihrer Ueberschrift bleibt deshalb nur dort stehen, wo die Spalte
// darueber einen anderen Tag zeigt (CSS: .fok-heute.tag-ist-heute). Wird bei
// jedem Wechsel des gewaehlten Tages gebraucht, auch ohne volles Neuzeichnen.
function setzeGewohnheitenChip() {
  document.getElementById("fokHeute")
    ?.classList.toggle("tag-ist-heute", kalAuswahl === todayStr());
}

function zeichneHeuteSpalte() {
  // Seit Entwurf D (09.12.2026) immer zu: Heute ist eine eigene Ansicht.
  kalHeuteSpalte.hidden = true;
  setzeGewohnheitenChip();
  window.fokusHeute?.(false);
}

// Gemerkte Ansicht wiederherstellen, einmalig. Haengt am ersten Zeichnen und
// nicht am Laden der Datei: erst danach steht fest, dass jemand angemeldet ist
// und Daten da sind. Vorher waere der Kalender leer und laege ausserdem hinter
// der Anmeldemaske.
let ansichtHergestellt = false;
function stelleAnsichtHer() {
  if (ansichtHergestellt) return;
  if (kalLock && !kalLock.classList.contains("hidden")) return;   // spaeter nochmal
  ansichtHergestellt = true;
  const gemerkt = localStorage.getItem(ANSICHT_KEY);
  // Ohne gemerkten Zustand entscheidet der Platz: am Rechner steht der
  // Streifen gleich daneben, am Handy naehme er der Liste den Bildschirm weg.
  // Alte Werte ("tag", "fokus") heissen "kalender" - alles ausser "liste".
  const auf = gemerkt ? gemerkt !== "liste" : false;
  if (!auf) { setzePanel(false, true); return; }
  frischOeffnen();
  kalOffen = true;
  if (tagSpalteFest() && kalAuswahl) oeffneTagKarte();
  setzePanel(true, true);
  zeichneHeuteSpalte();
}

// Jedes Oeffnen startet beim heutigen Tag.
function frischOeffnen() {
  vollbildPlaetze = 0;
  // Auch das Quellen-Menue startet zu - offen laege es ueber dem Raster.
  filterOffen = false;
  springeZuHeute();
}

function oeffneKalender() {
  if (!kalOffen) frischOeffnen();
  else zeichneKalender();
  kalOffen = true;
  if (tagSpalteFest() && !tagKarteOffen && kalAuswahl) oeffneTagKarte();
  setzePanel(true);
  zeichneHeuteSpalte();
}

window.kalenderIstOffen = () => kalOffen;

function schliesseKalender() {
  if (!kalOffen) return;
  schliesseEingaben();
  schliesseTagKarte();
  kalOffen = false;
  setzePanel(false);
}

// ---------- Wischgeste ----------
const RAND = 24;        // Zone am rechten Bildschirmrand, in der das Ziehen beginnt
const SCHWELLE = 8;     // ab hier entscheidet sich waagerecht gegen senkrecht
const AUF_ANTEIL = 0.65;  // beim Oeffnen: so weit muss das Panel herein sein
const ZU_ANTEIL = 0.35;   // beim Schliessen: so weit muss es hinausgezogen sein

let geste = null;   // { x, y, achse, modus, breite, versatz }

/* Nach einem Wisch ueber dem Raster schiebt der Browser noch einen Klick nach.
   Der waehlte bisher einen Tag aus - und zwar den FALSCHEN: beim Blaettern
   folgt das Raster dem Finger nur gedaempft (MITGABE 0.35), der Finger wandert
   also relativ zu den Zellen und liegt am Ende ueber dem Nachbartag. Bei einem
   Wisch, der die Umblaetter-Schwelle nicht erreicht hat, sprang die Auswahl
   deshalb scheinbar grundlos einen Tag weiter.
   Der Riegel wird gesetzt, sobald aus der Beruehrung ein Wisch geworden ist,
   und beim naechsten Aufsetzen wieder geloest. Ein echter Tipp (unter der
   8-px-Schwelle) laeuft nie hier vorbei. */
let klickSchlucken = false;

// Keine Geste, solange ein Dialog offen ist oder gerade etwas gezogen wird -
// sonst kaempft der Kalender mit dem Drag & Drop des Boards.
function darfGeste() {
  if (!einstellungenPopup.hidden) return false;
  // Das Fenster "Gewohnheiten" hat seine eigene Wischgeste (Monat im
  // Verlauf) - der Rand-Wisch des Streifens darf da nicht mitziehen. Ebenso
  // nicht hinter den Fenstern der Zeiterfassung.
  if (window.gewEinFensterOffen?.()) return false;
  if (window.zeitFensterOffen?.()) return false;
  if (formularOffen || wahlOffen) return false;
  if (kalLock && !kalLock.classList.contains("hidden")) return false;
  if (draggedId || draggedCat || draggedThema) return false;
  return true;
}

// Senkrecht ueber dem Raster zu wischen schaltete bis zum 09.10.2026 das
// Vollbild. Das gibt es nicht mehr (das Raster hat ueberall die volle Hoehe),
// eine senkrechte Bewegung ueber dem Raster verwirft die Geste jetzt einfach.

function setzeVersatz(v) {
  geste.versatz = v;
  kalPanel.style.transform = `translateX(${v}px)`;
}

/**
 * Welche Geste gehoert der Stelle, an der der Finger aufsetzt?
 *
 *   "monat" ueber dem Raster, "tag" ueber der Tagesliste, sonst "zu".
 *
 * "monat" und "tag" blaettern waagerecht. Ueber der Tagesliste bleibt
 * senkrecht das Scrollen.
 *
 * Aufgeteilt statt einheitlich, weil ein Wisch ueber dem Raster etwas anderes
 * bedeutet als einer ueber der Kopfzeile - und weil das Schliessen per Wisch
 * sonst ganz verloren ginge.
 */
function gestenZone(ziel) {
  if (!ziel || !ziel.closest) return "zu";
  // In einem Eingabefeld zieht man Text, nicht den Kalender.
  if (ziel.closest("input, textarea, select")) return null;
  // Die Tages-Karte blaettert den Tag, wie die Tagesliste am Rechner.
  // (Als Spalte am PC/iPad blaettert sie nicht - dort wechselt man den Tag im Raster.)
  if (ziel.closest("#kalTagPopup")) return document.documentElement.classList.contains("d-gross") ? null : "tag";
  if (ziel.closest("#kalRasterBahn, #kalWochentage")) return "monat";
  if (ziel.closest("#kalTagesliste")) return "tag";
  return "zu";
}

/* ---------- Karussell: Monat und Tag gleiten ---------- */
// Seit 25.09.2026 haengt beim Wischen der Nachbar schon dran: das Raster
// liegt als Streifen aus drei Monaten da, die Tages-Karte als Streifen aus
// drei Tagen. Der Streifen folgt dem Finger 1:1 und gleitet beim Loslassen
// zum Nachbarn weiter oder zurueck. Erst wenn er angekommen ist, wird neu
// gezeichnet - der Nachbar, der eben hereinglitt, IST danach die Mitte, und
// der Streifen springt im selben Zug zurueck auf null. Zu sehen ist davon
// nichts.
//
// Vorher folgte der Inhalt dem Finger nur gedaempft (35 %) und sprang beim
// Loslassen um - Hendrik: "nicht fluessig und etwas kantig".

// Abstand zwischen zwei Nachbarn. Gehoert zu den Werten in style.css
// (.kal-raster[data-schritt] und .kal-tagkarte[data-schritt]).
const RASTER_LUECKE = 16;
const KARTEN_LUECKE = 12;
const GLEIT_ZEIT = 260;   // ms
// Ab welchem Anteil der Breite ein Wisch umblaettert - oder ab welchem Tempo
// (px/ms) in dieselbe Richtung, auch wenn der Weg kurz war.
const BLAETTER_ANTEIL = 0.22;
const BLAETTER_TEMPO = 0.45;

// Die Tagesliste am Rechner hat keinen Nachbarn zum Dranhaengen: sie folgt
// dem Finger nur ein Stueck und blaettert beim Loslassen um, wie bisher.
const MITGABE = 0.35;
const BLAETTER_WEG = 55;   // px

// Schliesst eine laufende Gleitbewegung sofort ab - ein neuer Finger oder
// ein zweiter Klick wartet nicht auf ihr Ende.
let gleitEnde = null;

function streifenFuer(modus) {
  if (modus === "monat") return kalRasterStreifen;
  if (modus === "tag" && tagKarteOffen) return kalTagStreifen;
  return null;
}

function schrittweite(modus) {
  return modus === "monat"
    ? kalRasterBahn.clientWidth + RASTER_LUECKE
    : kalTagKarte.offsetWidth + KARTEN_LUECKE;
}

function setzeStreifen(el, x, dauer) {
  el.style.transition = dauer ? `transform ${dauer}ms cubic-bezier(.22, .8, .3, 1)` : "none";
  el.style.transform = x ? `translateX(${x}px)` : "";
  // Tages-Karten: die Nachbarn sind abgedunkelt. Wie weit der Streifen
  // gewandert ist (--anteil, 0 bis 1), hellt die hereinkommende Karte auf und
  // dunkelt die abgehende ab - im selben Takt wie das Gleiten (--gleit-dauer).
  // So ist am Ende, wenn neu gezeichnet und zurueckgesetzt wird, schon alles
  // so hell, wie es danach bleibt, und nichts springt.
  if (el === kalTagStreifen) {
    const breite = kalTagKarte.offsetWidth + KARTEN_LUECKE;
    el.style.setProperty("--anteil", String(breite ? Math.min(1, Math.abs(x) / breite) : 0));
    el.style.setProperty("--gleit-dauer", (dauer || 0) + "ms");
  }
}

// Gleitet `el` nach x und ruft danach `fertig`. Auf transitionend allein ist
// kein Verlass: es bleibt aus, wenn der Streifen schon dort steht, bei
// reduzierter Bewegung oder in einem Tab, der gerade nicht zeichnet. Der
// Zeitgeber ist das Netz darunter.
function gleite(el, x, fertig) {
  if (gleitEnde) gleitEnde();
  const dauer = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : GLEIT_ZEIT;
  let zeitgeber = null;
  const ende = () => {
    if (gleitEnde !== ende) return;
    gleitEnde = null;
    clearTimeout(zeitgeber);
    el.removeEventListener("transitionend", ende);
    if (fertig) fertig();
  };
  gleitEnde = ende;
  el.addEventListener("transitionend", ende);
  zeitgeber = setTimeout(ende, dauer + 80);
  setzeStreifen(el, x, dauer);
}

// Einen Monat bzw. Tag weiter - mit Gleiten, wo es einen Streifen gibt.
// `tag` nur beim Monat: der Randtag, auf den getippt wurde (siehe zeigeMonat).
function blaettere(modus, schritt, tag) {
  const umschalten = () => {
    if (modus === "monat") monatVerschieben(schritt, tag);
    else {
      wechsleTag(schritt);
      kalTagKarte.querySelector(".kal-tagkarte-liste").scrollTop = 0;
    }
  };
  const el = streifenFuer(modus);
  if (!el) { umschalten(); return; }
  gleite(el, -schritt * schrittweite(modus), () => {
    umschalten();
    setzeStreifen(el, 0, 0);
  });
}

// Waehrend des Ziehens.
function zieheBlaettern(g, dx) {
  const el = streifenFuer(g.modus);
  if (el) { setzeStreifen(el, dx, 0); return; }
  kalTagesliste.style.transition = "none";
  kalTagesliste.style.transform = dx ? `translateX(${dx * MITGABE}px)` : "";
}

// Beim Loslassen: weiter zum Nachbarn oder zurueck. Nach links wischen heisst
// vorwaerts - wie beim Umblaettern.
function loesseBlaettern(g) {
  const dx = g.achse === "x" ? (g.dx || 0) : 0;
  const el = streifenFuer(g.modus);
  if (!el) {
    kalTagesliste.style.transition = "transform .18s";
    kalTagesliste.style.transform = "";
    if (Math.abs(dx) >= BLAETTER_WEG) wechsleTag(dx < 0 ? 1 : -1);
    return;
  }
  if (!dx) return;
  const tempo = g.tempo || 0;
  const weit = Math.abs(dx) > schrittweite(g.modus) * BLAETTER_ANTEIL
    || (Math.abs(tempo) > BLAETTER_TEMPO && Math.sign(tempo) === Math.sign(dx));
  if (weit) blaettere(g.modus, dx < 0 ? 1 : -1);
  else gleite(el, 0);
}

// Bewegen und Loslassen haengen am beruehrten Element, nicht am Dokument: zeichnet
// die App mitten im Wisch neu (etwa wenn die Google-Termine eintreffen), ist die
// Zelle unter dem Finger aus dem Dokument - ihr touchend kam dort nie an, und das
// Raster blieb halb verschoben stehen.
let gestenZiel = null;
function hoereAuf(ziel) {
  if (gestenZiel) {
    gestenZiel.removeEventListener("touchmove", gesteBewegen);
    gestenZiel.removeEventListener("touchend", gesteBeenden);
    gestenZiel.removeEventListener("touchcancel", gesteBeenden);
  }
  gestenZiel = ziel;
  if (!ziel) return;
  ziel.addEventListener("touchmove", gesteBewegen, { passive: false });
  ziel.addEventListener("touchend", gesteBeenden);
  ziel.addEventListener("touchcancel", gesteBeenden);
}

document.addEventListener("touchstart", e => {
  // Laeuft noch eine Geste (zweiter Finger), wird sie zu Ende gebracht statt
  // verworfen - sonst bliebe der Streifen stehen, wo er gerade ist.
  gesteBeenden();
  klickSchlucken = false;   // neue Beruehrung, alter Riegel hat sich erledigt
  // Gleitet noch etwas vom letzten Wisch, gilt es als angekommen - sonst
  // griffe der Finger in einen Streifen, der gerade umgebaut wird.
  if (gleitEnde) gleitEnde();
  if (e.touches.length !== 1) return;
  const t = e.touches[0];
  if (!kalOffen) {
    if (!darfGeste()) return;
    if (window.innerWidth - t.clientX > RAND) return;
    geste = { x: t.clientX, y: t.clientY, achse: null, modus: "auf" };
  } else {
    // Die Karte liegt ausserhalb des Panels (wie alle Dialoge), gehoert fuer
    // die Geste aber dazu.
    const inKarte = tagKarteOffen && kalTagPopup.contains(e.target);
    if (!kalPanel.contains(e.target) && !inKarte) return;
    const zone = gestenZone(e.target);
    if (!zone) return;
    geste = { x: t.clientX, y: t.clientY, achse: null, modus: zone };
  }
  geste.breite = kalPanel.getBoundingClientRect().width || 320;
  geste.versatz = geste.modus === "auf" ? geste.breite : 0;
  hoereAuf(e.target);
}, { passive: true });

function gesteBewegen(e) {
  if (!geste) return;
  const t = e.touches[0];
  const dx = t.clientX - geste.x;
  const dy = t.clientY - geste.y;

  if (!geste.achse) {
    if (Math.abs(dx) < SCHWELLE && Math.abs(dy) < SCHWELLE) return;
    if (Math.abs(dx) <= Math.abs(dy)) {
      // Ueberwiegend senkrecht: Scrollen, das gehoert dem Browser. (Ueber dem
      // Raster schaltete das bis zum 09.10.2026 das Vollbild.)
      geste = null;
      return;
    } else {
      geste.achse = "x";
      kalPanel.classList.remove("animiert");
      if (geste.modus === "auf") {
        // Wie beim Knopf: jedes Oeffnen startet beim heutigen Tag, sonst haengt
        // das Panel noch im Monat, in dem man zuletzt geblaettert hat.
        frischOeffnen();
        kalPanel.setAttribute("aria-hidden", "false");
      }
    }
  }

  e.preventDefault();   // ab hier gehoert die Bewegung dem Panel
  // Ab hier ist es ein Wisch und kein Tipp mehr - der nachgeschobene Klick
  // darf keinen Tag mehr waehlen (siehe klickSchlucken).
  if (geste.modus === "monat" || geste.modus === "tag") klickSchlucken = true;

  if (geste.modus === "monat" || geste.modus === "tag") {
    // Tempo fuer den kurzen Schnipser: wer schnell wischt, will umblaettern,
    // auch wenn der Weg kurz war.
    const jetzt = e.timeStamp;
    if (geste.zeit) geste.tempo = (dx - (geste.dx || 0)) / Math.max(1, jetzt - geste.zeit);
    geste.zeit = jetzt;
    geste.dx = dx;
    zieheBlaettern(geste, dx);
    return;
  }
  const roh = geste.modus === "auf" ? geste.breite + dx : dx;
  setzeVersatz(Math.min(geste.breite, Math.max(0, roh)));
}

function gesteBeenden() {
  if (!geste) return;
  const g = geste;
  if (g.modus === "monat" || g.modus === "tag") {
    geste = null;
    loesseBlaettern(g);
    return;
  }
  geste = null;
  if (g.achse !== "x") return;
  const auf = g.modus === "auf"
    ? g.versatz < g.breite * AUF_ANTEIL
    : g.versatz < g.breite * ZU_ANTEIL;
  if (auf) {
    // Ohne den bereits gesetzten Zustand: der Inhalt steht schon, nur der
    // Rest des Weges wird animiert.
    kalOffen = true;
    setzePanel(true);
  } else {
    kalOffen = false;
    setzePanel(false);
  }
}

// ---------- Verdrahtung ----------
// Die Felder ToDos/Kalender der Leiste (seit 15.11.2026, navigation.js; vorher
// die Pille 📋|📅, zweimal im Dokument): "ToDos" raeumt den Kalender weg,
// "Kalender" oeffnet ihn. Ein Tipp auf die schon gewaehlte Ansicht tut nichts.
for (const seg of document.querySelectorAll(".fuss-ansicht")) {
  seg.addEventListener("click", () => {
    if (seg.dataset.ansicht === "liste") { schliesseKalender(); return; }
    if (kalOffen) return;
    oeffneKalender();
  });
}

kalMonatName.addEventListener("click", schalteWahl);
// Auch die Pfeile blaettern mit Gleiten - derselbe Weg wie der Wisch.
document.getElementById("kalZurueck").addEventListener("click", () => blaettere("monat", -1));
document.getElementById("kalVor").addEventListener("click", () => blaettere("monat", 1));
// "Heute" ist ein Tipp auf einen Tag wie jeder andere. Umschalten muss er
// nicht mehr: er sitzt im Kalender-Kopf, den es im Fokus-Modus gar nicht gibt.
document.getElementById("kalHeute").addEventListener("click", springeZuHeute);

/* ---------- Monatswechsel am Rechner: Mausrad und Pfeiltasten ---------- */
// Seit 19.10.2026 (Hendrik: am PC sei Blaettern per Mausrad ueber dem Kalender
// am einfachsten). Beides laeuft ueber blaettere(), also mit demselben Gleiten
// wie Wisch und Pfeile.

// Liegt etwas ueber oder vor dem Raster, das die Tasten bzw. das Rad selbst
// braucht? Dieselben Ebenen wie in darfGeste(), nur ohne die Frage nach dem
// Split: Rad und Tasten gibt es gerade im Split.
function ebeneOffen() {
  // Die Tagesspalte am PC/iPad steht neben dem Raster und blockiert nichts.
  const tagKarteSperrt = tagKarteOffen && !document.documentElement.classList.contains("d-gross");
  if (formularOffen || wahlOffen || tagKarteSperrt || filterOffen || frageAufloesen) return true;
  if (!einstellungenPopup.hidden) return true;
  const hilfe = document.getElementById("hilfeFenster");
  if (hilfe && !hilfe.hidden) return true;
  if (window.gewEinFensterOffen?.() || window.zeitFensterOffen?.()) return true;
  if (kalLock && !kalLock.classList.contains("hidden")) return true;
  return !!(draggedId || draggedCat || draggedThema);
}

// Ein Rasten am Mausrad = ein Monat. Das Trackpad liefert dagegen dutzende
// kleine Schritte (und Traegheit hinterher): deshalb wird aufsummiert, erst ab
// RAD_SCHWELLE blaettert es, und nach jedem Monat ruht das Rad kurz. Eine
// Pause von RAD_RUHE ohne Ereignis beginnt eine neue Bewegung.
const RAD_SCHWELLE = 50;    // px (ein Rasten sind meist 100)
const RAD_SPERRE = 380;     // ms nach einem Wechsel
const RAD_RUHE = 200;       // ms ohne Ereignis = neue Bewegung
let radSumme = 0;
let radLetzte = 0;
let radGesperrtBis = 0;

document.getElementById("kalOben").addEventListener("wheel", e => {
  // Strg+Rad zoomt die Seite, das Quellen-Menue scrollt selbst.
  if (!kalOffen || e.ctrlKey || e.target.closest("#kalFilter") || ebeneOffen()) return;
  // Zeilen- und Seitenmodus (Firefox, manche Maeuse) auf Pixel umrechnen.
  const faktor = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
  const dy = e.deltaY * faktor;
  const dx = e.deltaX * faktor;
  const delta = Math.abs(dy) >= Math.abs(dx) ? dy : dx;
  if (!delta) return;
  // Das Raster scrollt nicht - die Seite dahinter darf nicht mitwandern.
  e.preventDefault();

  const jetzt = e.timeStamp;
  if (jetzt - radLetzte > RAD_RUHE) radSumme = 0;
  radLetzte = jetzt;
  if (jetzt < radGesperrtBis) return;
  radSumme += delta;
  if (Math.abs(radSumme) < RAD_SCHWELLE) return;
  const schritt = radSumme > 0 ? 1 : -1;   // nach unten = naechster Monat
  radSumme = 0;
  radGesperrtBis = jetzt + RAD_SPERRE;
  blaettere("monat", schritt);
}, { passive: false });

// Pfeil links/rechts blaettert den Monat - aber nur, wenn die Taste sonst
// niemand braucht: nicht in Eingabefeldern, am Ziehgriff (der hat eigene
// Pfeiltasten), mit Modifikator (Alt+Pfeil ist "Zurueck" im Browser) oder
// hinter einem offenen Fenster.
document.addEventListener("keydown", e => {
  if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
  if (!kalOffen || e.defaultPrevented) return;
  if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
  const ziel = e.target;
  if (ziel && ziel.closest && ziel.closest("input, textarea, select, [contenteditable], [role='separator'], [role='slider']")) return;
  if (ebeneOffen()) return;
  e.preventDefault();
  blaettere("monat", e.key === "ArrowRight" ? 1 : -1);
});
kalFilterKnopf.addEventListener("click", () => {
  filterOffen = !filterOffen;
  zeichneFilter();
});
// Ein Tipp neben das Menue schliesst es, wie bei jedem Menue. Der Tipp selbst
// geht trotzdem durch: wer daneben auf einen Tag tippt, will den Tag. In der
// Einfangphase, damit das Menue schon zu ist, wenn der Tag reagiert.
document.addEventListener("click", e => {
  if (!filterOffen) return;
  if (kalFilter.contains(e.target) || kalFilterKnopf.contains(e.target)) return;
  filterOffen = false;
  zeichneFilter();
}, true);
kalRaster.addEventListener("click", e => {
  if (klickSchlucken) { klickSchlucken = false; return; }
  const zelle = zelleUnter(e.clientX, e.clientY) || e.target.closest(".kal-tag");
  if (!zelle) return;
  // Ein Randtag blaettert in seinen Monat und waehlt ihn dort (seit
  // 19.10.2026, Hendriks Wahl gegen "Tag oeffnen, Monat bleibt").
  if (zelle.dataset.nachbar) blaettere("monat", Number(zelle.dataset.nachbar), zelle.dataset.tag);
  else waehleTag(zelle.dataset.tag);
});

// Welcher Tag liegt unter dieser Stelle? Nach der LAGE gefragt, nicht nach
// dem angetippten Element: der Balken eines mehrtaegigen Termins haengt an
// der Zelle seines ersten Tages und ragt ueber die folgenden hinaus. Wer ihn
// ueber dem 19. antippte, landete deshalb beim 18. (gemeldet 26.09.2026).
// Ohne Koordinaten (Enter auf einer Zelle per Tastatur) greift der Aufrufer
// auf das Element selbst zurueck.
function zelleUnter(x, y) {
  if (!x && !y) return null;
  for (const zelle of kalRaster.querySelectorAll(".kal-tag")) {
    const r = zelle.getBoundingClientRect();
    if (x >= r.left && x < r.right && y >= r.top && y < r.bottom) return zelle;
  }
  return null;
}
// Klick neben den Kasten schliesst - am Handy fuellt er den Bildschirm, dort
// bleibt nur die ✕ im Kopf.
kalWahl.addEventListener("click", e => { if (e.target === kalWahl) schliesseWahl(); });
// Ein Klick neben das Fenster speichert, wenn ein bestehender Termin gerade
// bearbeitet wird (seit 23.11.2026, Hendriks Wunsch: vorher ging das Fenster zu
// und die Aenderung war weg) - und seit 24.11.2026 auch beim NEUEN Termin
// (Hendrik: "beim Termin soll ein Klick daneben auch speichern"; vorher schloss
// es dort nur, aus Angst vor einem Versehen bei Google). Beim NEUEN Termin
// schliesst ein Klick daneben ohne Titel nur; beim Bearbeiten bleibt das
// Fenster ohne Titel offen (speichereTermin sagt, was fehlt). Beim Ansehen
// schliesst es nur. Abbrechen, ✕ und Escape verwerfen weiter.
// Es zaehlt nur, wenn auch das Druecken draussen begann: wer im Titelfeld Text
// markiert und die Maus daneben loslaesst, legt sonst ungewollt einen Termin an.
let kalTerminDruckDraussen = false;
// Enter bzw. "Fertig" speichert nichts, es schliesst nur die Tastatur - wie im
// Fenster "Neu".
kalTerminBox.addEventListener("keydown", e => {
  if (e.key !== "Enter" || e.isComposing || !(e.target instanceof HTMLInputElement)) return;
  e.preventDefault();
  e.target.blur();
});
kalTerminPopup.addEventListener("pointerdown", e => { kalTerminDruckDraussen = e.target === kalTerminPopup; });
kalTerminPopup.addEventListener("click", e => {
  if (e.target !== kalTerminPopup || !kalTerminDruckDraussen) return;
  kalTerminDruckDraussen = false;
  const f = formularFelder;
  if (f && f.modus === "bearbeiten") speichereTermin(formularTermin);
  else if (f && f.modus === "neu" && f.titel.trim()) speichereTermin(formularTermin);
  else schliesseTerminFormular();
});
// Ein Tipp auf die FREIE Flaeche unten im Bearbeiten-Fenster eines bestehenden Termins (seit 20.12.2026 abends,
// Hendrik: "in eine leere Flaeche klicke, also unten") speichert und zeigt wieder die Ansicht dieses einen
// Termins - ohne Aenderung gleich die Ansicht, ohne Anfrage. "Frei" heisst: der Grund des Fensters selbst, UNTER
// der letzten Gruppe; Luecken zwischen den Gruppen und Klicks auf Felder, Zeilen oder Knoepfe zaehlen nicht (ein
// Tipp neben ein Feld soll nichts speichern). Neue Termine und die Seite "Wiederholung" sind ausgenommen. Das
// Klicken ausserhalb des Fensters bleibt wie oben beschrieben: speichern und schliessen.
kalTerminBox.addEventListener("click", e => {
  const f = formularFelder;
  if (!formularOffen || !f || f.modus !== "bearbeiten" || f.seite === "wiederholung" || !formularTermin) return;
  const inhalt = kalTerminBox.querySelector(".kal-form-inhalt");
  if (!inhalt || (e.target !== inhalt && e.target !== inhalt.parentElement)) return;
  const letztes = inhalt.lastElementChild;
  if (letztes && e.clientY <= letztes.getBoundingClientRect().bottom + 4) return;
  if (!terminGeaendert(f)) { f.modus = "ansicht"; zeichneTerminPopup(); return; }
  speichereTermin(formularTermin, f, true);
});
// Ohne Schleier (PC/iPad ab 700 px, seit 19.12.2026 abends auch unter 1200 px: das Fenster
// steht als Spalte daneben, die Ueberlagerung nimmt keine Klicks an) trifft ein Klick
// daneben die App selbst - das faengt dieser Handler ab und tut dasselbe wie oben:
// Bearbeiten speichert (nur wenn sich etwas geaendert hat, sonst schliesst es),
// neu mit Titel legt an, sonst schliesst es. Ausgenommen: Klicks im Fenster, in einem
// Fenster darueber (Rueckfrage, Eingabe) und auf einen anderen Termin - der oeffnet sich
// selbst und sichert dabei das alte (oeffneTerminFormular). Erst nach dem Klick, damit
// das angeklickte Ziel nicht vorher neu gezeichnet wird.
function terminKlickDraussen(z) {
  if (!(z instanceof Element) || !z.isConnected) return false;
  if (kalTerminBox.contains(z)) return false;
  return !z.closest(".admin-popup, .kal-popup, .eingabe-popup, [role=dialog], [role=alertdialog]");
}
let terminDruckAnApp = false;
document.addEventListener("pointerdown", e => { terminDruckAnApp = formularOffen && terminKlickDraussen(e.target); }, true);
document.addEventListener("click", e => {
  const begann = terminDruckAnApp;
  terminDruckAnApp = false;
  if (!begann || !formularOffen || kalTerminPopup.hidden) return;
  if (getComputedStyle(kalTerminPopup).pointerEvents !== "none") return;   // mit Schleier: der Handler oben
  if (!terminKlickDraussen(e.target) || e.target.closest(".kal-termin-zeile")) return;
  if (document.querySelector(".eingabe-popup")) return;   // ein Fenster darueber (Bereich, Thema) faengt den Klick selbst
  const f0 = formularFelder;
  setTimeout(() => {
    const f = formularFelder;
    // Hat der Klick selbst ein anderes Formular aufgemacht ("Neu"), bleibt es.
    if (!formularOffen || !f || f !== f0) return;
    if (f.modus === "bearbeiten") {
      if (terminGeaendert(f)) speichereTermin(formularTermin); else schliesseTerminFormular();
    } else if (f.modus === "neu" && f.titel.trim()) speichereTermin(formularTermin);
    else schliesseTerminFormular();
  });
}, true);
// Ein Tipp neben das Farbmenue schliesst nur das Menue - in der Einfangphase,
// damit ein Tipp auf den Hintergrund nicht gleich das ganze Formular zumacht.
// Anderswo im Formular geht der Tipp danach normal weiter.
kalTerminPopup.addEventListener("click", e => {
  const f = formularFelder;
  if (!f || !f.farbWahl) return;
  if (e.target.closest(".kal-farbwahl, .kal-form-farbpunkt")) return;
  f.farbWahl = false;
  const wahl = kalTerminBox.querySelector(".kal-farbwahl");
  if (wahl) wahl.remove();
  const punkt = kalTerminBox.querySelector(".kal-form-farbpunkt");
  if (punkt) punkt.setAttribute("aria-expanded", "false");
  if (e.target === kalTerminPopup) e.stopPropagation();
}, true);
// Neben die Karte getippt heisst: auf den Streifen oder das Popup selbst -
// alles andere ist eine Karte.
kalTagPopup.addEventListener("click", e => {
  if (e.target === kalTagPopup || e.target === kalTagStreifen) schliesseTagKarte();
});
kalFrage.addEventListener("click", e => { if (e.target === kalFrage) beantworteFrage(null); });
// Nach einem Wisch in der Karte schiebt der Browser noch einen Klick nach -
// der darf weder einen Eintrag oeffnen noch (neben den Karten) die Karte
// schliessen. Deshalb am Streifen und in der Einfangphase.
kalTagStreifen.addEventListener("click", e => {
  if (!klickSchlucken) return;
  klickSchlucken = false;
  e.stopPropagation();
  e.preventDefault();
}, true);
// Das runde ＋ der Tageskarte (seit 19.11.2026, Hendrik): dasselbe Neu-Fenster
// wie das ＋ der Leiste, aber mit "Termin" vorgewaehlt, dem Tag der Karte und
// ohne "Neuer Bereich". Das kleine ＋ an "ToDos" in der Karte ist weg (CSS).
kalTagKarte.querySelector(".kal-tagkarte-plus")
  .addEventListener("click", () => {
    if (kalAuswahl) oeffneAnlegen({ art: "termin", tag: kalAuswahl, ohneBereich: true });
  });
// Drei Stufen wie die anderen Blaetter (blatt.js): Mitte, oben, zu. Ein Wisch
// geht immer nur eine Stufe weiter - von oben also nie gleich zu. Die Liste
// darin scrollt nur, wenn das Blatt nicht mitgehen soll: ganz oben ausgefahren,
// oder beim Ziehen nach unten mitten in der Liste.
const BLATT_SCHUBS = 0.5;   // px je ms
let blattZug = null;
function blattMitte() { return Math.round(window.innerHeight * 0.44); }   // wie 44vh in design-d.css
function blattMax() {
  const unten = parseFloat(kalTagPopup.style.getPropertyValue("--blatt-unten")) || 0;
  const oben = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--oben")) || 0;
  return window.innerHeight - unten - Math.max(14, oben) - 40;
}
kalTagKarte.addEventListener("touchstart", e => {
  blattZug = istKlein() && e.touches.length === 1
    ? { x: e.touches[0].clientX, y: e.touches[0].clientY, hoehe: kalTagKarte.offsetHeight,
        vonOben: kalTagKarte.offsetHeight > (blattMitte() + blattMax()) / 2,
        achse: null, letztesY: e.touches[0].clientY, zeit: e.timeStamp, tempo: 0 }
    : null;
}, { passive: true });
kalTagKarte.addEventListener("touchmove", e => {
  const z = blattZug;
  if (!z) return;
  const x = e.touches[0].clientX, y = e.touches[0].clientY;
  const dx = x - z.x, dy = y - z.y;
  if (!z.achse) {
    if (Math.abs(dx) < 4 && Math.abs(dy) < 4) return;
    const liste = e.target.closest(".kal-tagkarte-liste");
    if (Math.abs(dx) > Math.abs(dy)) z.achse = "x";
    else if (liste && !(dy < 0 && z.hoehe < blattMax() - 1) && !(dy > 0 && liste.scrollTop <= 0)) z.achse = "liste";
    else { z.achse = "blatt"; kalTagPopup.classList.add("zieht"); }
  }
  if (z.achse !== "blatt") return;
  e.preventDefault();
  klickSchlucken = true;
  z.tempo = (y - z.letztesY) / Math.max(1, e.timeStamp - z.zeit);
  z.letztesY = y;
  z.zeit = e.timeStamp;
  let h = z.hoehe - dy;
  // Von oben nur bis zur Mitte, darunter gibt das Blatt kaum noch nach.
  if (z.vonOben && h < blattMitte()) h = blattMitte() - (blattMitte() - h) * 0.12;
  blattHoehe = Math.round(Math.min(blattMax(), Math.max(0, h)));
  setzeBlatt();
}, { passive: false });
function blattLoslassen(e) {
  const z = blattZug;
  blattZug = null;
  if (!z || z.achse !== "blatt") return;
  kalTagPopup.classList.remove("zieht");
  const tempo = e.timeStamp - z.zeit > 90 ? 0 : z.tempo;   // stillgehalten = kein Schubs
  const hoch = tempo < -BLATT_SCHUBS, runter = tempo > BLATT_SCHUBS;
  const halb = (blattMitte() + blattMax()) / 2;
  if (z.vonOben) blattHoehe = runter || blattHoehe < halb ? null : blattMax();
  else if (hoch || blattHoehe > halb) blattHoehe = blattMax();
  else if (runter || blattHoehe < blattMitte() * 0.7) { schliesseTagKarte(); return; }
  else blattHoehe = null;   // Mitte
  setzeBlatt();
}
kalTagKarte.addEventListener("touchend", blattLoslassen);
kalTagKarte.addEventListener("touchcancel", blattLoslassen);
// Ein Tipp auf eine hervorschauende Nachbarkarte blaettert dorthin.
for (const karte of kalTagKarten) {
  const schritt = Number(karte.dataset.schritt);
  if (schritt) karte.addEventListener("click", () => blaettere("tag", schritt));
}

// Schliesst die oberste offene Ebene und sagt, ob es eine gab. Escape und die
// Zurueck-Taste arbeiten sich damit von innen nach aussen: Rueckfrage,
// Formular (von der Wiederholen-Seite erst zurueck ins Formular, aus dem
// Farbmenue erst das Menue), Monatswahl, Filter, zuletzt die Tages-Karte.
function schliesseObersteEbene() {
  // Ganz oben liegen, wenn offen, die Fenster der Zeiterfassung (zeiterfassung.js),
  // darunter das Fenster "Gewohnheiten" samt seinen Dialogen (gewohnheiten.js) -
  // alle stehen ueber dem Streifen. Escape fangen sie selbst ab; hierher kommt
  // vor allem die Zurueck-Taste am Handy.
  if (window.hilfeSchliesseOberste?.()) return true;   // Hilfe (hilfe.js)
  if (window.bearbeitenSchliesseOberste?.()) return true;   // ToDo bearbeiten (bearbeiten.js)
  if (window.zeitSchliesseOberste?.()) return true;
  if (window.gewSchliesseOberste?.()) return true;
  if (frageAufloesen) { beantworteFrage(null); return true; }
  if (formularOffen) {
    const f = formularFelder;
    if (f && f.seite === "wiederholung") zurueckZumFormular();
    else if (f && f.farbWahl) { f.farbWahl = false; zeichneTerminPopup(); }
    else schliesseTerminFormular();
    return true;
  }
  if (wahlOffen) { schliesseWahl(); return true; }
  if (filterOffen) { filterOffen = false; zeichneFilter(); return true; }
  if (tagKarteOffen && !tagSpalteFest()) { schliesseTagKarte(); return true; }
  return false;
}

// Escape arbeitet sich von innen nach aussen: erst der offene Dialog, erst
// zuletzt das Panel. Sonst raeumte ein Tastendruck alles auf einmal weg.
document.addEventListener("keydown", e => {
  if (e.key !== "Escape" || !kalOffen) return;
  if (schliesseObersteEbene()) return;
  schliesseKalender();
});

// Gedrehtes Handy, geaenderte Fenstergroesse: die Zellen sind dann anders
// hoch, und die gemessene Zeilenzahl stimmt nicht mehr. Ein Monatswechsel
// misst von selbst nach (zeichneKalender), eine Drehung nicht.
function nachGroessenwechsel() {
  if (!kalOffen) return;
  messeVollbild();
  // Fenster ueber die Grenze von 1000 px gezogen: die Spalte muss jetzt stehen.
  if (tagSpalteFest() && !tagKarteOffen && kalAuswahl) oeffneTagKarte();
}

window.addEventListener("resize", nachGroessenwechsel);

// Aus render() aufgerufen: haelt das offene Panel auf Stand, wenn sich am
// Board etwas aendert (Abhaken, Sync vom Server). Zugeklappt zeichnet es nur
// die Tagesansicht ueber den ToDos (Handy, iPad).
window.kalenderNeuZeichnen = function () {
  stelleAnsichtHer();
  zeichneAlles();
};

// Nach Verbinden/Trennen in den Einstellungen: alles zu Google vergessen und
// beim naechsten Zeichnen frisch holen (siehe app.js).
window.kalenderGoogleVergessen = function () {
  window.kalenderSpeicherLeeren();
  // Vergessen heisst vergessen: sonst hielte die Untergrenze das Raster auf
  // der Hoehe von Terminen, die es nach dem Trennen gar nicht mehr gibt.
  spurenVorher = [];
  googleZustand = { moeglich: false, verbunden: false, email: null, schreiben: false, kalender: [], palette: {} };
  googleTermine = [];
  googleGeladen = null;
  googleAus = false;
  googleFehler = false;
  // Ein offener Termin ist nach dem Trennen einer, den es nicht mehr gibt -
  // Speichern und Loeschen liefen ins Leere.
  if (formularOffen && formularTermin) schliesseTerminFormular();
  zeichneAlles();
};
