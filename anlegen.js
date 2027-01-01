"use strict";

/* ====================================================================
   Anlegen-Fenster (seit 15.11.2026). Ein Popup fuer alles Neue, geoeffnet vom
   ＋ der Leiste (navigation.js) - am Handy unten, darueber oben rechts.
   Markup #anlegenPopup in index.html, Aussehen in style.css
   ("Anlegen-Fenster").

   Ausserdem oeffnet "＋ ToDo" im Kopf eines Bereichs (ab Tablet-Breite) das
   Fenster mit diesem Bereich vorgewaehlt.

   Hendriks Wahlen (in drei Runden am selben Tag):
   - ein Popup "wie bei Bereich", ToDo immer vorgewaehlt;
   - Umschalter ToDo | Termin - "ich verwende viel ToDo und Termin, Bereich
     kaum": ein neuer Bereich ist nur noch der kleine Link unten;
   - ToDo: Titel, Bereich, Thema (sobald ein echter Bereich gewaehlt ist), bis;
   - ein neuer Bereich bzw. ein neues Thema entsteht seit 23.11.2026 gleich in
     der Zeile ueber ein kleines ＋ (Hendrik: "am Handy im Bereich und vielleicht
     auch bei Thema ein kleines Plus") - es fragt per textEingabe nach dem Namen
     und waehlt das Neue aus; der Link "Neuer Bereich" unten und der eigene
     Bereich-Modus des Fensters sind damit entfallen. Aus dem Kalender heraus
     (vorgabe.ohneBereich) gibt es das ＋ am Bereich weiterhin nicht - Hendriks
     Wahl vom 19.11.: dort ergibt ein neuer Bereich keinen Sinn.
   - Termin: seit 19.11.2026 gleich mit ALLEN Feldern (Hendrik: "wenn ich auf
     Termin gehe, sollen direkt alle Optionen sein, und ganz oben Titel und
     Notiz, 1 zu 1 wie bei ToDo"). Dafuer uebernimmt das volle
     Termin-Formular (kalender.js) an genau derselben Stelle, mit demselben
     Kopf und Umschalter (f.ausNeu, Klasse .wie-neu) - "ToDo" dort fuehrt
     hierher zurueck. Vorher gab es hier eine Kurzform und "Mehr".
   Termin gibt es nur mit Schreibrecht bei Google (sonst endete es in einem
   403 - dieselbe Bedingung wie am runden Plus der Tages-Karte); ohne bleibt
   nur ToDo und der Umschalter verschwindet.

   Vorbelegung: steht der Kalender offen, gilt sein gewaehlter Tag fuer den
   Termin; in der Kalenderansicht am Handy zusaetzlich als "bis" des ToDos.

   Braucht aus app.js: state, aktiveListe, addTodoTo, addThema, textEingabe,
   ohneBereichId, istOhneBereich, OHNE_NAME, themenIn, uid, render, save,
   snackInfo, todayStr. Aus kalender.js: kalOffen, kalAuswahl, googleZustand,
   oeffneTerminFormular, formularFelder, zeichneTerminPopup, kalTerminBox.
   ==================================================================== */

const anlegenPopup       = document.getElementById("anlegenPopup");
const anlegenForm        = document.getElementById("anlegenForm");
const anlegenReiter      = document.getElementById("anlegenReiter");
const anlegenTitel       = document.getElementById("anlegenTitel");
const anlegenNotiz       = document.getElementById("anlegenNotiz");
const anlegenKopfTitel   = document.getElementById("anlegenKopfTitel");
const anlegenBereich     = document.getElementById("anlegenBereich");
const anlegenBereichPlus = document.getElementById("anlegenBereichPlus");
const anlegenThemaZeile  = document.getElementById("anlegenThemaZeile");
const anlegenThema       = document.getElementById("anlegenThema");
const anlegenThemaPlus   = document.getElementById("anlegenThemaPlus");
const anlegenBis         = document.getElementById("anlegenBis");
const anlegenBisWeg      = document.getElementById("anlegenBisWeg");
const anlegenWichtig     = document.getElementById("anlegenWichtig");
const anlegenUpListe     = document.getElementById("anlegenUnterpunkte");
const anlegenUpNeu       = document.getElementById("anlegenUnterpunktNeu");

// Unterpunkte, die mit dem neuen ToDo entstehen (seit 01.12.2026) - nur Texte,
// angelegt werden sie erst mit dem ToDo.
let anlegenPunkte = [];

// Wechsel ToDo | Termin am Handy: erst das neue Fenster mit Fokus, dann das alte
// zu - so bleibt die Tastatur durchgehend offen. War sie zu, bleibt sie zu.
let wechselOhneTastatur = false;
function anlegenWechsel(umschalten) {
  wechselOhneTastatur = istKlein() && !document.activeElement?.matches("input, textarea");
  window.blattWechsel = true;
  try { umschalten(); }
  finally { wechselOhneTastatur = false; window.blattWechsel = false; }
}

// Was beim Oeffnen mitkam (seit 19.11.2026): tag = Tag aus der Tageskarte
// (Termin-Beginn bzw. "bis"), ohneBereich = kein ＋ am Bereich (aus dem
// Kalender heraus ergibt ein neuer Bereich keinen Sinn - Hendriks Wahl).
let anlegenVorgabe = {};

function anlegenTerminMoeglich() {
  return !!(googleZustand.verbunden && googleZustand.schreiben);
}

// Der Tag, an dem ein Termin vorbelegt startet: mit offenem Kalender dessen
// Auswahl, sonst heute.
function anlegenStartTag() {
  return anlegenVorgabe.tag || (kalOffen && kalAuswahl) || todayStr();
}

// vorgabe.bereich: der Bereich, aus dem heraus geoeffnet wurde ("＋ ToDo" im
// Bereichskopf) - dann ist er vorgewaehlt. vorgabe.titel/.notiz: was schon
// getippt war (Rueckweg aus dem Termin-Formular). vorgabe.art = "termin":
// gleich der Termin (das runde ＋ der Tageskarte), vorgabe.tag/.ohneBereich
// siehe anlegenVorgabe.
let anlegenOeffnungen = 0;   // zaehlt die Oeffnungen - der Klick-daneben-Fang unten merkt damit, ob der Klick selbst es neu aufgemacht hat
function oeffneAnlegen(vorgabe = {}) {
  anlegenOeffnungen++;
  const todo = !!aktiveListe;
  const termin = anlegenTerminMoeglich();
  if (!todo && !termin) return;
  anlegenVorgabe = { tag: vorgabe.tag || null, ohneBereich: !!vorgabe.ohneBereich };
  // Ohne Liste gibt es nur Termine - dann gleich ins Termin-Formular. Ebenso,
  // wenn der Termin vorgewaehlt sein soll und es ihn gibt.
  if (!todo || (vorgabe.art === "termin" && termin)) {
    anlegenZumTermin(vorgabe.titel || "", vorgabe.notiz || "");
    return;
  }

  anlegenTitel.value = vorgabe.titel || "";
  anlegenNotiz.value = vorgabe.notiz || "";
  anlegenPunkte = [];
  anlegenUpNeu.value = "";
  anlegenWichtig.checked = false;
  zeichneAnlegenPunkte();
  anlegenBereichPlus.hidden = anlegenVorgabe.ohneBereich;
  fuelleAnlegenBereiche();
  if (vorgabe.bereich && !istOhneBereich(vorgabe.bereich)
      && state.categories.some(c => c.id === vorgabe.bereich)) {
    anlegenBereich.value = vorgabe.bereich;
  }
  // In der Kalenderansicht am Handy hat ein neues ToDo den gewaehlten Tag als
  // "bis" (wie das ＋ an "ToDos" in der Tages-Karte); sonst keins.
  const kalAnsicht = kalOffen;
  setzeAnlegenBis(anlegenVorgabe.tag || (kalAnsicht ? anlegenStartTag() : ""));
  waehleAnlegenArt("todo");
  // Vom ＋ einer Thema-Zeile auf dem Board: das Thema gleich mit (seit 23.11.2026).
  if (vorgabe.thema) zeigeAnlegenThema(vorgabe.thema);
  anlegenPopup.hidden = false;
  passeNotizHoeheAn(anlegenNotiz);
  passeNotizHoeheAn(anlegenUpNeu, true);
  // Termin gewuenscht (Kalender, ＋ der Tageskarte), aber ohne Google geht keiner: dasselbe
  // Fenster, mit dem Reiter "Termin" und dem Weg zum Verbinden (seit 20.12.2026).
  if (vorgabe.art === "termin" && !termin && googleZustand.moeglich) waehleAnlegenArt("termin");
  else if (!wechselOhneTastatur) anlegenTitel.focus();
}

// Die vorgemerkten Unterpunkte als Zeilen wie im Bearbeiten-Fenster (Kreis,
// Text, Papierkorb) - nur ohne Abhaken, das ToDo gibt es ja noch nicht.
function zeichneAnlegenPunkte() {
  // Jeder Punkt ist ein Objekt { text } - das Feld haelt sein Objekt fest, so
  // passt es auch, solange das Neuzeichnen noch aussteht.
  const zeilen = anlegenPunkte.map(punkt => {
    const zeile = document.createElement("div");
    zeile.className = "bearbeiten-up anlegen-up";
    const kreis = document.createElement("span");
    kreis.className = "check-tap";
    kreis.innerHTML = '<span class="check anlegen-up-kreis" aria-hidden="true"></span>';
    const feld = document.createElement("textarea");
    feld.rows = 1;
    feld.className = "bearbeiten-up-text";
    feld.value = punkt.text;
    feld.setAttribute("aria-label", "Unterpunkt");
    feld.addEventListener("input", () => { punkt.text = feld.value; passeNotizHoeheAn(feld, true); });
    // Leer verlassen = weg.
    feld.addEventListener("change", () => {
      if (feld.value.trim()) return;
      anlegenPunkte = anlegenPunkte.filter(p => p !== punkt);
      setTimeout(zeichneAnlegenPunkte);
    });
    const weg = document.createElement("button");
    weg.type = "button";
    weg.className = "bearbeiten-up-weg";
    weg.title = "Unterpunkt entfernen";
    weg.setAttribute("aria-label", "Unterpunkt entfernen");
    weg.innerHTML = symbolSvg("papierkorb");
    weg.addEventListener("click", () => { anlegenPunkte = anlegenPunkte.filter(p => p !== punkt); zeichneAnlegenPunkte(); });
    zeile.append(kreis, feld, weg);
    return zeile;
  });
  anlegenUpListe.replaceChildren(...zeilen);
  anlegenUpListe.hidden = !zeilen.length;
  if (!anlegenPopup.hidden) for (const f of anlegenUpListe.querySelectorAll("textarea")) passeNotizHoeheAn(f, true);
}

// Was im Feld "Unterpunkt hinzufuegen" steht, wird ein vorgemerkter Punkt.
function anlegenPunktDazu() {
  const text = anlegenUpNeu.value.replace(/[ \t]+$/gm, "").trim();
  if (!text) return false;
  anlegenPunkte.push({ text });
  anlegenUpNeu.value = "";
  passeNotizHoeheAn(anlegenUpNeu, true);
  return true;
}

// Vom Termin-Formular zurueck ("ToDo" in dessen Umschalter, kalender.js).
window.anlegenZuToDo = mit => oeffneAnlegen(mit || {});

function schliesseAnlegen() {
  if (anlegenPopup.hidden) return false;
  anlegenPopup.hidden = true;
  anlegenTitel.blur();
  return true;
}

// Termin im Neu-Fenster, aber ohne Google (oder ohne Schreibrecht): der Schalter ToDo |
// Termin ist trotzdem da (Hendrik, 20.12.2026), und unter "Termin" steht statt des
// Formulars ein kurzer Satz mit dem Weg zum Verbinden.
const anlegenGoogleHinweis = document.getElementById("anlegenGoogleHinweis");
const anlegenGoogleText = document.getElementById("anlegenGoogleText");
const anlegenGoogleKnopf = document.getElementById("anlegenGoogleKnopf");
anlegenGoogleKnopf.innerHTML = '<span class="google-g" aria-hidden="true">' + GOOGLE_G_SVG + '</span>Mit Google verbinden';
anlegenGoogleKnopf.addEventListener("click", () => {
    if (window.gastSperre?.("Melde dich an, um deinen Google Kalender zu verbinden.")) return;
    location.href = kontoAdresse("/api/google/start");
  });

function waehleAnlegenArt(art) {
  // Termin: das volle Formular uebernimmt (kalender.js), mit dem, was schon
  // getippt ist.
  if (art === "termin" && anlegenTerminMoeglich()) {
    anlegenWechsel(() => anlegenZumTermin(anlegenTitel.value, anlegenNotiz.value, true));
    return;
  }
  // Der Umschalter: ToDo | Termin. Termin gibt es, sobald Google hier moeglich ist -
  // mit Schreibrecht als Formular, sonst als Hinweis (siehe oben).
  const hinweis = art === "termin";
  anlegenForm.classList.toggle("anlegen-ohne-google", hinweis);
  anlegenGoogleHinweis.hidden = !hinweis;
  for (const k of anlegenReiter.children) {
    k.setAttribute("aria-selected", String(k.dataset.art === art));
    if (k.dataset.art === "termin") k.hidden = !(anlegenTerminMoeglich() || googleZustand.moeglich);
  }
  anlegenReiter.hidden = [...anlegenReiter.children].filter(k => !k.hidden).length < 2;
  if (hinweis) {
    anlegenKopfTitel.textContent = "Neu";
    anlegenGoogleText.textContent = googleZustand.verbunden
      ? "Dein Google-Kalender ist nur zum Ansehen verbunden. Verbinde ihn neu, dann kannst du hier Termine anlegen."
      : "Termine landen in deinem Google-Kalender. Verbinde ihn einmal, dann kannst du sie hier anlegen.";
    anlegenGoogleKnopf.hidden = !googleZustand.moeglich;
    anlegenGoogleKnopf.focus();
    return;
  }
  anlegenKopfTitel.textContent = "Neu";
  anlegenTitel.placeholder = "Was ist zu tun?";
  for (const z of anlegenForm.querySelectorAll("[data-fuer]")) z.hidden = z.dataset.fuer !== art;
  zeigeAnlegenThema();
  if (!wechselOhneTastatur) anlegenTitel.focus();
}

// Ins volle Termin-Formular, an derselben Stelle und im selben Kopf.
// wechsel: vom ToDo-Reiter aus - das Termin-Fenster faehrt dann nicht noch
// einmal ein (html.d-wechsel, design-d.css; aufgeraeumt in ansichten.js).
function anlegenZumTermin(titel, notiz, wechsel = false) {
  if (wechsel) document.documentElement.classList.add("d-wechsel");
  else schliesseAnlegen();
  // false: ein Serientermin mit Aenderungen fragt erst nach dem Umfang (kalender.js);
  // das Formular ist dann noch das alte und darf nicht mit den Neu-Werten befuellt werden.
  if (oeffneTerminFormular(anlegenStartTag(), null) === false || !formularFelder) return;
  Object.assign(formularFelder, {
    titel: titel.trim(), notiz: notiz || "", ausNeu: true,
    // Fuer den Rueckweg zu "ToDo": Tag und "ohne ＋ am Bereich" bleiben.
    neuVorgabe: { ...anlegenVorgabe },
  });
  zeichneTerminPopup();
  // Ins Titelfeld springen, damit die Tastatur gleich offen ist - auch am
  // Handy (seit 23.11.2026, Hendriks Wunsch; vorher nur am Rechner, weil die
  // Tastatur das halbe Fenster wegschob). Laeuft noch im selben Tipp, den iOS
  // fuer eine Tastatur braucht.
  const feld = kalTerminBox.querySelector(".kal-form-titel");
  if (feld && !wechselOhneTastatur) feld.focus();
  // Beim Wechsel geht das ToDo-Fenster erst jetzt zu - ohne blur().
  if (wechsel) anlegenPopup.hidden = true;
}

// "Ohne Bereich" zuerst, dann die Bereiche der aktiven Liste in ihrer
// Reihenfolge. Der Sonder-Bereich selbst steht nicht noch einmal darin.
function fuelleAnlegenBereiche() {
  const optionen = [new Option(OHNE_NAME, "")];
  for (const c of state.categories) {
    if (!istOhneBereich(c.id)) optionen.push(new Option(c.name, c.id));
  }
  anlegenBereich.replaceChildren(...optionen);
  anlegenBereich.value = "";
}

// Die Zeile "Thema" gibt es, sobald ein echter Bereich gewaehlt ist - auch ohne
// vorhandene Themen, damit sich das erste gleich hier anlegen laesst (seit
// 23.11.2026; vorher nur mit vorhandenen Themen). "wahl" waehlt eins vor.
function zeigeAnlegenThema(wahl = "") {
  const bereich = anlegenBereich.value;
  const themen = bereich ? themenIn(bereich) : [];
  anlegenThemaZeile.hidden = !bereich;
  anlegenThema.replaceChildren(new Option("Ohne Thema", ""), ...themen.map(th => new Option(th.name, th.id)));
  anlegenThema.value = themen.some(th => th.id === wahl) ? wahl : "";
}

// Das ＋ am Bereich: Namen erfragen, Bereich anlegen und gleich auswaehlen. Das
// Fenster bleibt offen, was schon getippt ist, bleibt stehen.
async function neuerBereichImFenster() {
  // Seit 23.11.2026 das Fenster "Bereich" (app.js) - Name UND Farbe.
  const id = await bereichFenster(null);
  // Inzwischen zu (z. B. die Liste gewechselt): nichts mehr tun.
  if (!id || anlegenPopup.hidden) return;
  fuelleAnlegenBereiche();
  anlegenBereich.value = id;
  zeigeAnlegenThema();
}

// Das ＋ am Thema: ein neues Thema im gewaehlten Bereich (addThema fragt nach
// dem Namen) und gleich auswaehlen.
async function neuesThemaImFenster() {
  const bereich = anlegenBereich.value;
  if (!bereich) return;
  const id = await addThema(bereich);
  if (!id || anlegenPopup.hidden || anlegenBereich.value !== bereich) return;
  zeigeAnlegenThema(id);
}

function setzeAnlegenBis(wert) {
  anlegenBis.value = wert || "";
  zeigeAnlegenBis();
}

// Leer steht "kein Datum" ueber dem Feld (Klasse), gesetzt das ✕ daneben.
function zeigeAnlegenBis() {
  const hat = !!anlegenBis.value;
  anlegenBis.parentElement.classList.toggle("hat-wert", hat);
  anlegenBisWeg.hidden = !hat;
  for (const k of anlegenSchnell.children) k.setAttribute("aria-pressed", String(!!hat && schnellTag(k.dataset.schnell) === anlegenBis.value));
}

// Schnellwahl "Heute / Morgen / Am Wochenende" (seit 23.11.2026). Wochenende =
// der naechste Samstag; ist schon Samstag oder Sonntag, dann heute.
const anlegenSchnell = document.getElementById("anlegenSchnell");
function schnellTag(art) {
  if (art !== "we") return addDaysStr(Number(art));
  const wt = new Date().getDay();   // 0 So ... 6 Sa
  return addDaysStr(wt === 6 || wt === 0 ? 0 : 6 - wt);
}
anlegenSchnell.addEventListener("click", e => {
  const k = e.target.closest("[data-schnell]");
  if (!k) return;
  const tag = schnellTag(k.dataset.schnell);
  setzeAnlegenBis(anlegenBis.value === tag ? "" : tag);
});

async function legeAusFensterAn() {
  // Der Hinweis "Termin ohne Google" hat nichts zum Anlegen (Enter, Klick daneben).
  if (anlegenForm.classList.contains("anlegen-ohne-google")) { schliesseAnlegen(); return; }
  const text = anlegenTitel.value.trim();
  if (!text) { anlegenTitel.focus(); return; }

  let bereich = anlegenBereich.value;
  if (!bereich || !state.categories.some(c => c.id === bereich)) {
    bereich = ohneBereichId(aktiveListe);
    if (!state.categories.some(c => c.id === bereich)) {
      state.categories.unshift({ id: bereich, name: OHNE_NAME });
    }
  }
  const thema = anlegenThemaZeile.hidden ? null : (anlegenThema.value || null);
  const bereichName = state.categories.find(c => c.id === bereich)?.name || OHNE_NAME;
  const themaName = thema ? state.themen.find(th => th.id === thema)?.name : null;
  // Auch ein halb getippter Unterpunkt kommt mit, und was in den Feldern
  // umgeschrieben, aber noch nicht verlassen wurde.
  anlegenPunktDazu();
  const punkte = anlegenPunkte.map(p => p.text.replace(/[ \t]+$/gm, ""));
  anlegenPunkte = [];
  schliesseAnlegen();
  addTodoTo(bereich, thema, text, anlegenBis.value || null, anlegenNotiz.value, punkte, anlegenWichtig.checked);   // rendert und speichert selbst
  // Das neue ToDo kann ausserhalb des Bildes landen (anderer Bereich, im
  // Kalender gar nicht zu sehen) - kurz sagen, dass und wo es liegt.
  const wo = istOhneBereich(bereich) ? "" : ` in ${bereichName}${themaName ? " › " + themaName : ""}`;
  snackInfo(`„${text}“${wo} angelegt`);
}

// ---------- Verdrahtung ----------
for (const k of anlegenReiter.children) {
  k.addEventListener("click", () => waehleAnlegenArt(k.dataset.art));
}
anlegenForm.addEventListener("submit", e => { e.preventDefault(); legeAusFensterAn(); });
// Enter bzw. "Fertig" legt nichts an (seit 26.12.2026, Hendrik: ToDo und Termin
// gleich) - es schliesst nur die Tastatur. Angelegt wird ueber den Haken.
anlegenForm.addEventListener("keydown", e => {
  if (e.key !== "Enter" || e.isComposing || !(e.target instanceof HTMLInputElement)) return;
  e.preventDefault();
  e.target.blur();
});
document.getElementById("anlegenAbbrechen").addEventListener("click", schliesseAnlegen);
document.getElementById("anlegenKopfZu").addEventListener("click", schliesseAnlegen);
anlegenBereichPlus.addEventListener("click", neuerBereichImFenster);
anlegenThemaPlus.addEventListener("click", neuesThemaImFenster);
// Ein Klick neben das Fenster legt das ToDo an, wenn schon ein Titel dasteht
// (Hendrik, 24.11.2026: "beim Anlegen soll es gespeichert werden, wenn man
// ausserhalb des Fensters klickt"); ohne Titel schliesst er nur. Es zaehlt nur,
// wenn auch das Druecken draussen begann: wer im Titelfeld Text markiert und
// die Maus daneben loslaesst, bekommt sonst ein ungewolltes ToDo.
// Der Termin bleibt beim Schliessen - er wuerde sofort bei Google landen.
let anlegenDruckDraussen = false;
anlegenPopup.addEventListener("pointerdown", e => { anlegenDruckDraussen = e.target === anlegenPopup; });
anlegenPopup.addEventListener("click", e => {
  if (e.target !== anlegenPopup || !anlegenDruckDraussen) return;
  anlegenDruckDraussen = false;
  if (anlegenTitel.value.trim()) legeAusFensterAn();
  else schliesseAnlegen();
});
// Ohne Schleier (PC/iPad ab 700 px, seit 19.12.2026 abends auch unter 1200 px: das Fenster
// steht als Spalte daneben und die Ueberlagerung nimmt keine Klicks an) trifft der Klick
// daneben die App selbst - dann gilt dasselbe wie oben (Hendrik: "wenn ich woanders hin
// klicke, soll er speichern"). Ausgenommen: Klicks im Fenster und in Fenstern darueber
// (Bereich anlegen, Rueckfrage). Erst nach dem Klick, damit dessen Ziel nicht vorher neu
// gezeichnet wird; hat der Klick das Fenster selbst neu geoeffnet ("Neu"), bleibt es.
let anlegenDruckAnApp = false;
const anlegenDraussen = z => z instanceof Element && z.isConnected && !anlegenPopup.contains(z)
  && !z.closest(".admin-popup, .kal-popup, .eingabe-popup, [role=dialog], [role=alertdialog]");
document.addEventListener("pointerdown", e => { anlegenDruckAnApp = !anlegenPopup.hidden && anlegenDraussen(e.target); }, true);
document.addEventListener("click", e => {
  const begann = anlegenDruckAnApp;
  anlegenDruckAnApp = false;
  if (!begann || anlegenPopup.hidden || getComputedStyle(anlegenPopup).pointerEvents !== "none") return;
  if (!anlegenDraussen(e.target) || document.querySelector(".eingabe-popup")) return;   // ein Fenster darueber faengt den Klick selbst
  const oeffnungen = anlegenOeffnungen;
  setTimeout(() => {
    if (anlegenPopup.hidden || anlegenOeffnungen !== oeffnungen) return;
    if (anlegenTitel.value.trim()) legeAusFensterAn();
    else schliesseAnlegen();
  });
}, true);
anlegenBereich.addEventListener("change", () => zeigeAnlegenThema());
anlegenBis.addEventListener("input", zeigeAnlegenBis);
anlegenBis.addEventListener("change", zeigeAnlegenBis);
anlegenNotiz.addEventListener("input", () => passeNotizHoeheAn(anlegenNotiz));
anlegenUpNeu.addEventListener("input", () => passeNotizHoeheAn(anlegenUpNeu, true));
anlegenUpNeu.addEventListener("change", () => { if (anlegenPunktDazu()) setTimeout(zeichneAnlegenPunkte); });
anlegenBisWeg.addEventListener("click", () => setzeAnlegenBis(""));
// Escape in der Einfangphase und mit stopImmediatePropagation: app.js und
// kalender.js haengen ihre Escape-Handler an denselben Knoten, der des
// Kalenders klappte im selben Druck sonst die ganze Kalenderansicht zu.
document.addEventListener("keydown", e => {
  // Eine Eingabe darueber (Name fuer einen neuen Bereich/ein neues Thema)
  // schliesst sich selbst zuerst - sonst ginge mit ihr das ganze Fenster zu.
  if (document.querySelector(".eingabe-popup")) return;
  if (e.key === "Escape" && schliesseAnlegen()) { e.preventDefault(); e.stopImmediatePropagation(); }
}, true);

// "Neu" in der Leiste (Handy) und in der Seitenleiste (PC/iPad). Im Kalender
// startet es gleich beim Termin (Hendrik, 10.12.2026: "wenn man im Kalender ist
// und auf Neu klickt, soll man automatisch bei Termin landen"); ohne Schreibrecht
// bei Google faellt oeffneAnlegen auf ToDo zurueck. Der Tag ist der gewaehlte.
for (const k of document.querySelectorAll(".neu-knopf")) {
  k.addEventListener("click", () => {
    // Offenes Tagesblatt am Handy: das ＋ der Leiste legt fuer diesen Tag an.
    if (kalOffen && tagKarteOffen && istKlein() && kalAuswahl) {
      oeffneAnlegen({ art: "termin", tag: kalAuswahl, ohneBereich: true });
    } else oeffneAnlegen(kalOffen ? { art: "termin" } : {});
  });
}
// Ein Klick irgendwo ins Feld oeffnet gleich den Kalender (seit 01.01.2027).
anlegenBis.addEventListener("click", () => { try { anlegenBis.showPicker?.(); } catch (e) { /* oeffnet selbst */ } });
