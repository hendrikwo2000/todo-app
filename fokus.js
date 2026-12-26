"use strict";

/* ====================================================================
   Fokus – die Gewohnheiten von heute

   Bis 18.10.2026 standen sie mit dem Timer im Kalender-Streifen unter einer
   Reiterzeile (Kalender | Gewohnheiten | Timer). Die Reiterzeile gibt es nicht
   mehr - Hendrik: sie stoerte ueber dem Kalender. Der Streifen zeigt immer das
   Raster. Der Timer ist seit demselben Tag eine Zeiterfassung mit eigener Datei
   (zeiterfassung.js); hier steht nichts mehr davon.

   Die GEWOHNHEITEN stehen zum Abhaken dort, wo der Tag steht: am PC (ab 1380 px,
   mit Heute-Spalte) als Abschnitt ganz unten in der Heute-Spalte (#fokHeute),
   am Tablet und Handy als Abschnitt unten in der Kachel "heute" ueber den ToDos
   (#fokOben in #tagOben) - seit 19.12.2026 mit eigener Ueberschrift samt Bilanz
   und immer aufgeklappt (vorher einklappbar, standardmaessig zu). Das Element #fokInhalt zieht je nach Breite zwischen
   beiden um (fokPlatziere); gezeichnet wird immer mit zeichneFokus().

   Alles Weitere - Verlauf, Statistik, anlegen, aendern, ordnen, archivieren -
   steht in den Einstellungen bzw. im Fenster "Gewohnheiten" (gewohnheiten.js).
   Die Karten haben keinen Stift mehr (Hendrik, 19.10.2026: Bearbeiten geht in
   den Einstellungen). Der Link
   "Verlauf & mehr ›" unter den Gewohnheiten ist weg (Hendrik, 18.10.2026: ist
   in den Einstellungen).

   WOHER DIE DATEN KOMMEN
   Seit Oktober 2026 aus dieser App selbst (functions/api/gewohnheiten/*). Bis
   dahin reichte ein Durchreicher die Anfragen an die eigene Fokus-App
   (fokus.it-wolf.org) weiter - die ist in der ToDo-App aufgegangen. Die
   Heute-Liste kommt weiter fertig gerechnet an (gewohnheiten/heute); dieses
   Skript entscheidet nichts selbst, es zeichnet nur. Geschrieben wird ueber
   gewSchreibeTag() in gewohnheiten-daten.js, denselben Weg, den das Fenster
   benutzt - samt Offline-Warteschlange.

   Wer was ruft: kalender.js sagt ueber window.fokusHeute() (Heute-Spalte) und
   window.fokusOben() (Tagesansicht), wann die Gewohnheiten zu sehen sind; die
   Anmeldung kommt ueber window.fokusNeuZeichnen().
   ==================================================================== */

const fokInhalt       = document.getElementById("fokInhalt");
// Der Abschnitt in der Heute-Spalte (PC) und der unten in der Kachel "heute"
// (Tablet, Handy).
const fokHeuteBox     = document.getElementById("fokHeute");
const fokHeuteBilanz  = document.getElementById("fokHeuteBilanz");
const fokObenBox      = document.getElementById("fokOben");
const fokObenKoerper  = document.getElementById("fokObenKoerper");
const fokObenBilanz   = document.getElementById("fokObenBilanz");
// Die Ueberschrift unter Heute: wird grau und zur Zeile "Heute alle Gewohnheiten erledigt",
// sobald nichts mehr offen ist (seit 21.12.2026, wie "Heute keine Termine").
const fokObenGruppe   = document.getElementById("fokObenEinstellungen");
const fokObenTitel    = document.getElementById("fokObenTitel");
// Gerade abgehakte Gewohnheiten bleiben noch kurz stehen (Haken sichtbar, kein Springen der
// Liste unter dem Finger) und verschwinden dann - Abgehaktes steht nicht mehr unter Heute.
const FOK_BLEIBT_MS = 900;
const fokBleibt = new Set();

// Ob die App angemeldet und geladen ist. Bis Oktober 2026 hing hier der
// Fokus-Zugang des Kontos; seit der Fusion bekommt jedes Konto Gewohnheiten.
// Gesetzt beim ersten render() (window.fokusNeuZeichnen).
let fokBereit = false;

// Wie viele Gewohnheiten heute noch offen sind - fuer "Fuer heute fertig" unter
// Heute. null = noch unbekannt (dann gilt der Tag nicht als fertig).
let fokOffenZuletzt = null;
window.fokusOffen = function () {
  if (!fokBereit) return null;
  if (!fokErlaubt()) return 0;
  if (!fokListe || fokListe.heute !== todayStr()) return null;
  return fokListe.gewohnheiten.filter(g => !["erledigt", "ruht", "ueberschritten"].includes(g.zustand)).length;
};
// Ob die Gewohnheiten gerade als Abschnitt in der Heute-Spalte stehen (PC,
// Streifen offen, Gewohnheiten eingeschaltet) bzw. unter der Tagesansicht
// (Tablet, Handy, Tagesansicht zu sehen).
let fokHeuteAn = false;
let fokObenAn = false;
// Die Kachel "heute" (#tagOben), in die der Abschnitt gehoert. Sie wird bei jedem
// Zeichnen geleert, dabei fliegt der Abschnitt raus - kalender.js reicht sie bei
// jedem Zeichnen neu herein (fokusOben), fokPlatziere haengt ihn wieder an.
let fokObenHost = null;
// Der Abschnitt in der Kachel war bis 19.12.2026 einklappbar (Merker "fokObenOffen"
// im localStorage, jetzt ungenutzt). Seitdem hat er eine eigene Ueberschrift und
// ist immer aufgeklappt.
// Am PC (Heute-Spalte) zuklappbar, Standard offen (seit 01.12.2026 abends).
const FOK_HEUTE_ZU_KEY = "fokHeuteZu";
let fokHeuteZu = false;
try { fokHeuteZu = localStorage.getItem(FOK_HEUTE_ZU_KEY) === "1"; }
catch (e) { /* kein Speicher - dann eben offen */ }
const fokHeuteKopf = document.getElementById("fokHeuteKopf");
let fokListe = null;        // Antwort von gewohnheiten/heute
let fokLaedt = false;
let fokFehler = "";

// ---------- Anzeige ----------
// Der Schalter "Anzeige" im Reiter Gewohnheiten (app.js). Ohne Antwort von
// dort: an. (Der Schalter im Reiter Timer gehoert zu zeiterfassung.js.)
function fokErlaubt() {
  const b = window.fokusBereiche?.() || { gewohnheiten: true };
  return b.gewohnheiten !== false;
}

// Wohnen die Gewohnheiten gerade in der Heute-Spalte (PC) statt unter der
// Tagesansicht? Seit Entwurf D (09.12.2026) nie - die Heute-Spalte ist immer zu.
function fokAmTag() {
  return false;
}

// Geladen und noch keine einzige (auch keine archivierte zaehlt - `aktive` sind die
// nicht archivierten).
function fokOhneGewohnheit() {
  return !!fokListe && fokListe.aktive === 0;
}

// Fuer die Startkarte (start.js): fehlt noch die erste Gewohnheit? Nur, wenn es
// Gewohnheiten hier ueberhaupt gibt (angemeldet, Schalter in den Einstellungen an).
window.fokusGewohnheitFehlt = () => fokBereit && fokErlaubt() && fokOhneGewohnheit();

// Die Gewohnheiten-Liste (#fokInhalt) an ihren Platz bringen: am PC in die
// Heute-Spalte, sonst in den Abschnitt unter der Tagesansicht. Dasselbe Element
// zieht um, damit alle Verweise darauf (und das Zeichnen) unveraendert bleiben.
function fokPlatziere() {
  const amTag = fokAmTag();
  const ziel = amTag ? fokHeuteBox : fokObenKoerper;
  if (fokInhalt.parentElement !== ziel) ziel.appendChild(fokInhalt);
  // Ohne Gewohnheit steht auch in der Heute-Spalte nichts (siehe unten).
  fokHeuteBox.hidden = !(amTag && fokHeuteAn) || fokOhneGewohnheit();
  // Ans Ende der Kachel "heute" - dort steht er nach dem Zeichnen der Kachel.
  if (fokObenHost && fokObenBox.parentElement !== fokObenHost) fokObenHost.appendChild(fokObenBox);
  // Solange es noch keine Gewohnheit gibt, steht dort gar nichts: der leere Kasten
  // sah schlecht aus (Hendrik, 20.12.2026). Die erste legt die Startkarte auf Heute an.
  fokObenBox.hidden = amTag || !fokObenAn || fokOhneGewohnheit();
  // Unter der Tagesansicht steht die Liste immer da, solange der Abschnitt steht
  // (seit 19.12.2026 nicht mehr einklappbar); in der Heute-Spalte nur aufgeklappt.
  fokInhalt.hidden = amTag ? !(fokHeuteAn && !fokHeuteZu) : !fokObenAn;
  fokHeuteKopf.setAttribute("aria-expanded", String(!fokHeuteZu));
  fokHeuteBox.classList.toggle("zu", fokHeuteZu);
}

// Die Tagesbilanz ("2 von 5") steht am Abschnitt - am PC in der Heute-Spalte,
// sonst im Kopf des einklappbaren Abschnitts, damit man sie zugeklappt sieht.
function fokSetzeBilanz(text) {
  fokHeuteBilanz.textContent = text;
  fokObenBilanz.textContent = text;
}

// ---------- Zugriff auf die API ----------
// Ueber gewApi() aus gewohnheiten-daten.js: eine Anfrage, die nie wirft.
function fokApi(pfad, optionen) {
  return gewApi("/api/" + pfad, optionen);
}

// ---------- Laden ----------
async function ladeFokus() {
  if (fokLaedt) return;
  fokLaedt = true;
  const g = await fokApi("gewohnheiten/heute?heute=" + todayStr());
  fokLaedt = false;
  uebernimmListe(g);
  zeichneFokus();
}

/**
 * Die Antwort von gewohnheiten/heute uebernehmen. Ohne Netz gilt die zuletzt
 * gesehene Liste von HEUTE - eine von gestern waere falsch (anderer Rhythmus,
 * andere Haken) -, mit dem obendrauf, was seitdem offline abgehakt wurde.
 */
function uebernimmListe(antwort) {
  if (antwort.ok) {
    fokFehler = "";
    fokListe = antwort.daten;
    gewMerke(GEW_HEUTE_SCHLUESSEL, antwort.daten);
    legeWartendesUeber();
    return;
  }
  const gemerkt = antwort.status === 0 ? gewLies(GEW_HEUTE_SCHLUESSEL) : null;
  if (gemerkt && gemerkt.heute === todayStr()) {
    fokFehler = "";
    fokListe = gemerkt;
    legeWartendesUeber();
    return;
  }
  fokFehler = antwort.daten.error || "Die Gewohnheiten lassen sich gerade nicht laden.";
}

// Offline Abgehaktes auf die Karten legen - sonst spraenge eine Karte beim
// naechsten Laden zurueck, solange ihr Eintrag noch nicht beim Server ist.
function legeWartendesUeber() {
  if (!fokListe) return;
  for (const g of fokListe.gewohnheiten) {
    const e = gewWartetHeute(g.id);
    if (e) setzeKarteOertlich(g, e.menge, e.loeschen);
  }
}

// Eine Karte ohne Server umstellen - dieselbe Rechnung wie log.js. "ruht" ist
// eine Obergrenze ohne Eintrag (siehe ruhtHeute in functions/_lib/heute.js).
function setzeKarteOertlich(g, menge, loeschen) {
  if (loeschen) { g.menge = 0; g.zustand = g.obergrenze ? "ruht" : "offen"; return; }
  g.menge = g.typ === "binaer" ? (menge >= 1 ? 1 : 0) : menge;
  g.zustand = gewStatusVon(g, g.menge, g.ziel);
}

// Nur die Liste, nach einem Haken. Die Antwort von log.js hat den neuen Stand
// schon geliefert - hier geht es um das Drumherum: bei "X Mal die Woche"
// verschwindet die Gewohnheit mit dem erreichten Ziel ganz aus der Liste.
async function ladeListe() {
  uebernimmListe(await fokApi("gewohnheiten/heute?heute=" + todayStr()));
  zeichneFokus();
}

// ---------- Zeichnen ----------
function fokKnopf(text, klasse, aufruf) {
  const k = document.createElement("button");
  k.type = "button";
  k.className = "btn " + klasse;
  k.textContent = text;
  k.onclick = aufruf;
  return k;
}

/**
 * "3 Tage" hinter der Flamme. Die Einheit kommt vom Server
 * (`straehneEinheit`), statt dass hier geraten wird: fast immer "Tage", nur
 * "X Mal die Woche" im Reihen-Modus zaehlt Wochen (flammenEinheit in
 * functions/_lib/tag.js).
 */
function flammenText(n, einheit) {
  return gewMitEinheit(n, einheit || "Tage");
}

function mengeText(g) {
  const einheit = g.einheit ? " " + g.einheit : "";
  if (g.obergrenze) return `${g.menge} von höchstens ${g.ziel}${einheit}`;
  return `${g.menge} von ${g.ziel}${einheit}`;
}

function zeichneKarte(g) {
  const karte = document.createElement("div");
  karte.className = `fok-gew ${g.zustand}` + (g.typ === "menge" ? " mit-menge" : "");

  // Name und Flamme sind zusammen EIN Knopf: ein Tipp oeffnet den Verlauf
  // (Fenster "Gewohnheiten") und springt dort zum Kalender genau dieser
  // Gewohnheit. Ein Tipp auf einen Tag traegt nach, der Stift neben ihrem Namen
  // bearbeitet sie. Hendrik am 10.11.2026: ueber das Zahnrad waren es fuer einen
  // nachgetragenen Tag sieben Tipps, fuers Bearbeiten fuenf. Das kleine ›
  // verraet, dass der Name etwas tut - einen Stift an jeder Karte wollte er im
  // Oktober nicht mehr. Die ganze linke Flaeche statt nur des Namens, damit der
  // Finger sie sicher trifft. Innen nur <span>s: ein <div> darf nicht in einen
  // <button>.
  const haupt = document.createElement("button");
  haupt.type = "button";
  haupt.className = "fok-gew-haupt";
  haupt.title = "Kalender und Bearbeiten";
  haupt.onclick = () => window.gewFensterOeffnen?.("verlauf", g.id);

  const name = document.createElement("span");
  name.className = "fok-gew-name";
  const nameText = document.createElement("span");
  nameText.textContent = g.name;
  const pfeil = document.createElement("span");
  pfeil.className = "fok-gew-pfeil";
  pfeil.setAttribute("aria-hidden", "true");
  pfeil.textContent = "›";
  name.append(nameText, pfeil);
  haupt.appendChild(name);

  const zeile = document.createElement("span");
  zeile.className = "fok-gew-zeile";

  if (g.typ === "menge") {
    const t = document.createElement("span");
    t.textContent = mengeText(g);
    zeile.appendChild(t);
  }
  if (g.wochenziel) {
    const w = document.createElement("span");
    w.textContent = `${g.wochenErledigt} von ${g.wochenziel} diese Woche`;
    zeile.appendChild(w);
  }

  const flamme = document.createElement("span");
  flamme.className = "fok-flammen-zahl" + (g.straehne > 0 ? " aktiv" : "");
  flamme.textContent = g.straehne > 0
    ? flammenText(g.straehne, g.straehneEinheit)
    : "keine Flamme";
  zeile.appendChild(flamme);

  // Offline abgehakt und noch nicht beim Server. Die Karte zeigt schon den
  // neuen Stand - ohne diesen Hinweis saehe sie aus, als waere alles im Kasten.
  if (gewWartetHeute(g.id)) {
    const wartet = document.createElement("span");
    wartet.className = "fok-wartet";
    wartet.textContent = "↻ nicht gespeichert";
    zeile.appendChild(wartet);
  }

  haupt.appendChild(zeile);
  karte.appendChild(haupt);

  if (g.typ === "menge") {
    const feld = document.createElement("div");
    feld.className = "fok-menge";

    const minus = document.createElement("button");
    minus.type = "button";
    minus.textContent = "−";
    minus.setAttribute("aria-label", `${g.name}: Menge um 1 verringern`);
    // Bei 0 gar nicht erst schicken: bei einer Obergrenze legte die 0 sonst
    // einen erledigten Tag an, obwohl man nur "nichts" verringert hat.
    minus.onclick = () => { if (g.menge > 0) setzeTag(g, g.menge - 1); };
    feld.appendChild(minus);

    const eingabe = document.createElement("input");
    eingabe.type = "number";
    eingabe.min = "0";
    eingabe.max = String(GEW_MAX_MENGE);
    eingabe.step = "1";
    eingabe.value = String(g.menge);
    eingabe.setAttribute("aria-label", `${g.name}: Menge für heute`);
    // change statt input: sonst schiesst jeder Tastendruck eine Anfrage ab.
    eingabe.onchange = () => setzeTag(g, Number(eingabe.value));
    feld.appendChild(eingabe);

    const plus = document.createElement("button");
    plus.type = "button";
    plus.textContent = "+";
    plus.setAttribute("aria-label", `${g.name}: Menge um 1 erhöhen`);
    plus.onclick = () => setzeTag(g, g.menge + 1);
    feld.appendChild(plus);

    karte.appendChild(feld);
  }

  // Ein Tipp = Ziel erreicht (oder wieder auf null). Bei einer Obergrenze ist
  // "geschafft" das Gegenteil: nicht die Grenze ausreizen, sondern gar nichts
  // davon gemacht zu haben - der Haken springt deshalb auf 0.
  const haken = document.createElement("button");
  haken.type = "button";
  haken.className = "fok-haken" + (g.zustand === "erledigt" ? " an" : "");
  haken.textContent = "✓";
  haken.title = g.zustand === "erledigt" ? "Wieder öffnen"
    : g.obergrenze ? "Heute nichts davon"
    : "Als erledigt markieren";
  haken.setAttribute("aria-label", `${g.name}: ${haken.title}`);
  haken.onclick = async () => {
    if (g.zustand !== "erledigt") {
      // Die Karte verschwindet gleich aus Heute - darum der Weg zurueck, falls es ein
      // Versehen war (seit 21.12.2026). Aus "ruht" (Obergrenze ohne Eintrag) geht es
      // zurueck durch Loeschen des Eintrags, sonst auf die vorherige Menge.
      const vorher = g.menge;
      const warRuht = g.zustand === "ruht";
      if (!await setzeTag(g, g.typ !== "menge" ? 1 : (g.obergrenze ? 0 : g.ziel))) return;
      showUndo(`„${g.name}“ erledigt`, () => setzeTag(g, warRuht ? 0 : vorher, warRuht));
      return;
    }
    // Der einzige Tipp hier, der etwas wegnimmt: aus "50 von 60" wird eine 0.
    // Statt einer Rueckfrage, die den haeufigen Fall (versehentlich abgehakt)
    // mit einem zweiten Tipp belastet, gibt es den Weg zurueck hinterher -
    // wie bisher in der Fokus-App. Weil die 0 bei einer Obergrenze selbst
    // schon gruen ist, braucht das Wiederoeffnen dort das Loeschen.
    const vorher = g.menge;
    if (!await setzeTag(g, 0, g.obergrenze)) return;
    showUndo(`„${g.name}“ wieder offen`, () => setzeTag(g, vorher));
  };
  karte.appendChild(haken);

  return karte;
}

function zeichneFokus() {
  if (!fokHeuteAn && !fokObenAn) return;
  fokPlatziere();

  fokInhalt.replaceChildren();
  fokSetzeKopf(false);

  if (fokFehler) {
    // Die Meldung steht im Inhaltsbereich; mit dem Knopf kommt man zu einem
    // neuen Versuch.
    const p = document.createElement("p");
    p.className = "fok-hinweis";
    p.textContent = fokFehler;
    const nochmal = fokKnopf("Nochmal versuchen", "klein", ladeFokus);
    fokInhalt.append(p, nochmal);
    fokSetzeBilanz("");
    return;
  }

  if (!fokListe) {
    const p = document.createElement("p");
    p.className = "fok-hinweis";
    p.textContent = "Lädt …";
    fokInhalt.appendChild(p);
    return;
  }

  // Die Startkarte auf Heute (start.js) richtet sich danach, ob es schon eine Gewohnheit gibt.
  window.startkarteNachziehen?.();

  // Aendert sich, ob noch etwas offen ist, haengt daran "Fuer heute fertig" (kalender.js).
  const offen = window.fokusOffen();
  if (offen !== fokOffenZuletzt) {
    fokOffenZuletzt = offen;
    setTimeout(() => window.kalenderNeuZeichnen?.());
  }

  // Selbst gerechnet statt erledigt/gesamt vom Server: nach einem Haken ohne
  // Netz stimmen die Serverzahlen nicht mehr. Ruhende Obergrenzen zaehlen
  // nicht mit - dieselbe Regel wie in heute.js.
  const zaehlend = fokListe.gewohnheiten.filter(g => g.zustand !== "ruht");
  const erledigt = zaehlend.filter(g => g.zustand === "erledigt").length;
  // Was noch zu sehen ist: alles ausser Abgehaktem (seit 21.12.2026, Hendrik: "wenn man
  // Gewohnheiten abhakt, sollen die nicht mehr unter Heute stehen"). Ruhende Obergrenzen
  // bleiben stehen, sie sind nicht abgehakt. Wieder oeffnen: Rueckgaengig nach dem Haken
  // oder der Verlauf (Tipp auf die Ueberschrift).
  const sichtbar = fokListe.gewohnheiten.filter(g => g.zustand !== "erledigt" || fokBleibt.has(g.id));
  // Alles geschafft: die Ueberschrift selbst sagt es, grau, ohne Karte - wie "Heute keine Termine".
  const alleFertig = zaehlend.length > 0 && !sichtbar.length;
  fokSetzeBilanz(zaehlend.length && !alleFertig
    ? (erledigt === zaehlend.length ? "alles erledigt" : `${erledigt} von ${zaehlend.length}`)
    : "");

  // Noch gar keine Gewohnheit - der Fall fuer jedes neue Konto. Der Abschnitt ist dann
  // ganz weg (fokPlatziere), den Weg zur ersten zeigt die Startkarte auf Heute.
  if (fokListe.aktive === 0) return;

  if (!fokListe.gewohnheiten.length) {
    const p = document.createElement("p");
    p.className = "fok-hinweis";
    p.textContent = fokListe.wochenFertig.length
      ? "Heute ist nichts mehr dran."
      : "Heute ist keine Gewohnheit dran.";
    fokInhalt.appendChild(p);
  } else {
    for (const g of sichtbar) fokInhalt.appendChild(zeichneKarte(g));
  }

  // Der einzige Grund, aus dem eine Gewohnheit heute lautlos fehlt.
  if (fokListe.wochenFertig.length) {
    const p = document.createElement("p");
    p.className = "fok-woche-fertig";
    p.textContent = `Diese Woche schon geschafft: ${fokListe.wochenFertig.join(", ")}`;
    fokInhalt.appendChild(p);
  }
  fokSetzeKopf(alleFertig);
}

// Ueberschrift und Karte je nach Stand: normal "Gewohnheiten ›" mit Karte darunter, bei
// `fertig` die graue Zeile, und die Karte nur noch, wenn sie etwas zu sagen hat (der Satz
// "Diese Woche schon geschafft").
function fokSetzeKopf(fertig) {
  fokObenGruppe.classList.toggle("leer-kopf", fertig);
  fokObenTitel.textContent = fertig ? "Heute alle Gewohnheiten erledigt" : "Gewohnheiten";
  fokObenKoerper.hidden = fertig && !fokInhalt.childElementCount;
}

// Eine gerade abgehakte Karte noch kurz zeigen, dann aus der Liste nehmen.
function fokBleibtKurz(id) {
  fokBleibt.add(id);
  setTimeout(() => { fokBleibt.delete(id); zeichneFokus(); }, FOK_BLEIBT_MS);
}

// ---------- Schreiben ----------
// Gibt zurueck, ob es geklappt hat - der Haken braucht das fuer "Rueckgaengig".
async function setzeTag(g, menge, loeschen) {
  const war = g.zustand;
  const r = await gewSchreibeTag(g, todayStr(), menge, loeschen === true);
  if (!r.ok) return false;
  // Sofort sichtbar aus der Antwort; die frische Liste holt der Hoerer unten.
  if (r.offline) {
    setzeKarteOertlich(g, menge, loeschen === true);
  } else {
    g.menge = r.menge;
    g.ziel = r.ziel ?? g.ziel;
    // Eine geloeschte Obergrenze ist im Streifen "ruht", nicht "offen" -
    // dieselbe Unterscheidung wie in heute.js.
    g.zustand = r.status === "offen" && g.obergrenze ? "ruht" : r.status;
    g.straehne = r.straehne;
  }
  // Neu abgehakt: noch einen Moment stehen lassen, bevor sie verschwindet.
  if (g.zustand === "erledigt" && war !== "erledigt") fokBleibtKurz(g.id);
  zeichneFokus();
  return true;
}

// ---------- Zeigen / Verstecken ----------
/**
 * Von kalender.js (zeichneHeuteSpalte) gerufen: `an` heisst, die Heute-Spalte steht
 * da (ab 1380 px, Streifen offen). Ob die Gewohnheiten darin erscheinen, haengt
 * zusaetzlich an der Anmeldung und am Schalter in den Einstellungen. Beim
 * Einschalten wird die Liste frisch geholt.
 */
window.fokusHeute = function (an) {
  const neu = !!an && fokBereit && fokErlaubt();
  const war = fokHeuteAn;
  fokHeuteAn = neu;
  fokPlatziere();
  if (!neu) return;
  zeichneFokus();
  if (!war) ladeFokus();
};

/**
 * Von kalender.js (zeichneTagOben) gerufen: `an` heisst, die Tagesansicht ueber den
 * ToDos steht da (Tablet, Handy, Fenster unter 1380 px, Board sichtbar), und `host`
 * ist ihre Kachel (#tagOben), frisch gezeichnet. Der Abschnitt gehoert ans Ende
 * dieser Kachel und steht und faellt mit ihr.
 */
window.fokusOben = function (an, host) {
  fokObenHost = an ? (host || fokObenHost) : null;
  const neu = !!an && fokBereit && fokErlaubt();
  const war = fokObenAn;
  fokObenAn = neu;
  fokPlatziere();
  if (!neu) return;
  zeichneFokus();
  if (!war) ladeFokus();
};

// Ein Tipp auf "Gewohnheiten ›" (Kopf in der Kachel bzw. Ueberschrift in der
// Heute-Spalte) oeffnet das Fenster "Gewohnheiten" gleich im Verlauf - dem
// Kalender, in dem sich vergangene Tage nachtragen lassen (Hendrik am
// 24.11.2026: "auf Gewohnheiten klicken, direkt zum Nachtragen"; seine Wahl
// Verlauf statt Statistik, dort laesst sich nichts eintragen). Bis dahin fuehrte
// der Tipp in die Einstellungen auf den Reiter Gewohnheiten (10.11.2026); die
// Verwaltung (neu anlegen, Flamme, Anzeige) bleibt ueber das Zahnrad erreichbar,
// neu anlegen auch ueber "＋ Gewohnheit anlegen" in der Liste. Klappen tut nur
// der Rest des Kopfes.
for (const id of ["fokObenEinstellungen", "fokHeuteEinstellungen"]) {
  document.getElementById(id).addEventListener("click", () => {
    window.gewFensterOeffnen?.("verlauf");
  });
}
// Das ＋ neben der Ueberschrift unter Heute gab es nur am 20.12.2026 kurz.
// (In der Heute-Spalte am PC gibt es keins - dort steht der Abschnitt neben dem Kalender,
// angelegt wird unter Heute oder in den Einstellungen.)
// Seit 20.12.2026 weg (Hendrik): das ＋ sitzt jetzt im Kopf des Fensters Gewohnheiten (gewohnheiten.js, #gewKopfNeu).

// Ein Tipp auf den Kopf (ab "heute" bis zum Pfeil) klappt den Abschnitt in der
// Kachel auf und zu; die Wahl bleibt pro Geraet gemerkt.
fokHeuteKopf.addEventListener("click", () => {
  fokHeuteZu = !fokHeuteZu;
  try { localStorage.setItem(FOK_HEUTE_ZU_KEY, fokHeuteZu ? "1" : "0"); }
  catch (e) { /* voller Speicher - dann eben ungemerkt */ }
  fokPlatziere();
});

// Zurueck in der App ist der wahrscheinlichste Moment, in dem wieder Netz da
// ist - das "online"-Ereignis kommt nicht in jedem Browser zuverlaessig. Und an
// einem anderen Geraet kann inzwischen etwas abgehakt worden sein.
document.addEventListener("visibilitychange", async () => {
  if (document.hidden) return;
  if (!fokBereit) return;
  await gewLiefereNach();
  ladeFokus();
});

// Aenderungen von anderswo (Fenster, Dialoge, nachgelieferte Offline-Eintraege,
// Einstellungen): die Liste frisch holen, solange sie zu sehen ist. Verborgen
// genuegt es nicht - beim naechsten Zeigen laedt fokusHeute()/fokusOben() ohnehin neu.
gewBeiAenderung(() => {
  if (fokBereit && (fokHeuteAn || fokObenAn)) ladeListe();
});

/**
 * Aus render() in app.js, wie window.kalenderNeuZeichnen. Der erste Aufruf
 * heisst: angemeldet, Daten da - ab jetzt gibt es Gewohnheiten. Der Anstoss an
 * den Streifen laeuft nicht in eine Schleife: beim naechsten Mal steigt die
 * Funktion oben aus.
 */
window.fokusNeuZeichnen = function () {
  if (fokBereit) return;
  fokBereit = true;
  // Was beim letzten Mal ohne Netz liegen geblieben ist, geht jetzt raus.
  gewLiefereNach();
  ladeFokus();
  window.kalenderNeuZeichnen?.();
};
