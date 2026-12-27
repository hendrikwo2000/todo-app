"use strict";

/* ====================================================================
   Bearbeiten-Fenster (seit 19.11.2026). Markup #bearbeitenPopup in
   index.html, Aussehen wie das Neu-Fenster (style.css, "Anlegen-Fenster"
   und "Bearbeiten-Fenster").

   Bis dahin klappte die Karte selbst zu einer Bearbeiten-Zeile auf: Titel
   und Notiz gleich gross, darunter Pillen fuer Datum, Vorlauf, Bereich,
   Thema und Unterpunkt. Hendrik: "nicht so uebersichtlich, vielleicht ein
   Popup machen, den Titel etwas groesser und die Punkte unter der Notiz
   optisch besser machen." Jetzt dasselbe Fenster wie beim Anlegen:
     - Titel (gross) und Notiz als eine Gruppe,
     - Zeilen Bereich, Thema (nur wenn der Bereich Themen hat), bis und
       "Unter Heute ab" (nur mit Datum),
     - die Unterpunkte als eigene Gruppe mit Feld zum Hinzufuegen,
     - unten Abbrechen | Fertig.
   Den Bereich kann man jetzt bei JEDEM ToDo aendern (vorher nur bei "Ohne
   Bereich", sonst per Ziehen) - mein Call, das Feld steht ohnehin da.

   Unterpunkte gelten sofort (abhaken, loeschen, hinzufuegen) wie in der
   alten Zeile; Titel, Notiz, Bereich, Thema, Datum und Vorlauf erst mit
   "Fertig" - oder (seit 23.11.2026) mit einem Klick neben das Fenster.
   Abbrechen, ✕ und Escape verwerfen nur diese.

   Bearbeitet wird immer ein ToDo der AKTIVEN Liste (state): wer aus Kalender
   oder Heute kommt, landet ueber springeZuToDo erst in der richtigen Liste.

   Braucht aus app.js: state, aktiveListe, findTodo, unterpunkteVon,
   addUnterpunkt, deleteUnterpunkt, toggleUnterpunkt, themenIn, nextOrder,
   ohneBereichId, istOhneBereich, OHNE_NAME, VORLAEUFE, editingId, render,
   save, passeNotizHoeheAn, symbolSvg.
   ==================================================================== */

const bearbeitenPopup     = document.getElementById("bearbeitenPopup");
const bearbeitenForm      = document.getElementById("bearbeitenForm");
const bearbeitenTitel     = document.getElementById("bearbeitenTitel");
const bearbeitenNotiz     = document.getElementById("bearbeitenNotiz");
const bearbeitenBereich   = document.getElementById("bearbeitenBereich");
const bearbeitenThemaZeile = document.getElementById("bearbeitenThemaZeile");
const bearbeitenThema     = document.getElementById("bearbeitenThema");
const bearbeitenBis       = document.getElementById("bearbeitenBis");
const bearbeitenBisWeg    = document.getElementById("bearbeitenBisWeg");
const bearbeitenVorlaufZeile = document.getElementById("bearbeitenVorlaufZeile");
const bearbeitenVorlauf   = document.getElementById("bearbeitenVorlauf");
const bearbeitenUpListe   = document.getElementById("bearbeitenUnterpunkte");
const bearbeitenUpNeu     = document.getElementById("bearbeitenUnterpunktNeu");

let bearbeitenId = null;   // id des ToDos im Fenster
let bearbeitenDetail = false;   // offen als Detailfenster rechts (ab 700 px)
let detailTimer = null;         // (alt, bleibt fuer clearTimeout-Aufrufe)
let detailGeaendert = false;    // Detailfenster: Felder geaendert, noch nicht uebernommen
const detailKopieren = document.getElementById("bearbeitenKopieren");
const detailUhr = document.getElementById("bearbeitenUhr");

function bearbeitenOffen() { return !bearbeitenPopup.hidden; }

// "Speichern" bzw. ✓ ist grau, solange sich seit dem Oeffnen nichts geaendert
// hat. Felder und Unterpunkte getrennt: nach einem Nachladen vom Server gelten
// die Felder neu, ein abgehakter Unterpunkt zaehlt trotzdem als Aenderung.
let bearbeitenAusgang = "", bearbeitenAusgangUp = "";
function bearbeitenStandFelder() {
  return JSON.stringify([bearbeitenTitel.value.trim(), bearbeitenNotiz.value.trim(), bearbeitenBis.value,
    bearbeitenBis.value ? bearbeitenVorlauf.value : "", bearbeitenBereich.value,
    bearbeitenThemaZeile.hidden ? "" : bearbeitenThema.value]);
}
function bearbeitenStandUp() {
  const punkte = state.unterpunkte.filter(u => u.todoId === bearbeitenId).map(u => [u.id, u.text, !!u.done]);
  // Dazu, was getippt, aber noch nicht uebernommen ist.
  const offen = [...bearbeitenUpListe.querySelectorAll(".bearbeiten-up-text")].map(f => {
    const echt = state.unterpunkte.find(x => x.id === f.dataset.upId);
    return echt && putzeUnterpunkt(f.value) !== echt.text ? f.value : "";
  }).join("");
  return JSON.stringify([punkte, offen + putzeUnterpunkt(bearbeitenUpNeu.value)]);
}
function bearbeitenGeaendert() {
  return bearbeitenStandFelder() !== bearbeitenAusgang || bearbeitenStandUp() !== bearbeitenAusgangUp;
}
function pruefeBearbeitenSpeichern() {
  if (!bearbeitenId) return;
  const aus = !bearbeitenGeaendert();
  for (const id of ["bearbeitenSpeichern", "bearbeitenOk"]) document.getElementById(id).disabled = aus;
  bearbeitenForm.querySelector(".kopf-ok").disabled = aus;
}

// Wird von startEdit (app.js) gerufen - Doppelklick, Stift, Kalender, Heute.
// Ab 700 px (html.d-gross, Entwurf D Etappe 3) wird daraus das Detailfenster
// rechts: dasselbe Formular, aber es speichert sofort (siehe "Detailfenster"
// unten).
function oeffneBearbeiten(id) {
  const t = findTodo(id);
  if (!t) return;
  // Steht das Detailfenster schon offen (anderes ToDo), gilt erst alles, was
  // dort noch nicht uebernommen ist - auch ein Feld, das noch den Fokus hat
  // (am iPad verliert es ihn beim Tipp auf ein anderes ToDo nicht).
  // Dasselbe ToDo noch einmal angeklickt: offen lassen, nichts neu fuellen -
  // sonst waeren ungespeicherte Aenderungen weg.
  if (bearbeitenOffen() && bearbeitenDetail && bearbeitenId === id) return;
  if (bearbeitenOffen() && bearbeitenDetail && bearbeitenId !== id) {
    const aktiv = document.activeElement;
    if (aktiv && bearbeitenPopup.contains(aktiv)) aktiv.blur();
    detailSpeichern();
    uebernimmUnterpunktTexte();
  }
  bearbeitenDetail = document.documentElement.classList.contains("d-gross");
  bearbeitenPopup.classList.toggle("d-detail", bearbeitenDetail);
  document.documentElement.classList.toggle("d-detail-offen", bearbeitenDetail);
  // Im Detailfenster blockiert editingId nichts: es darf offen stehen, waehrend
  // man weiter in der Liste klickt (am iPad sperrte editingId sonst den Tipp
  // auf das naechste ToDo) und waehrend vom Server nachgeladen wird
  // (tipptGerade schuetzt nur ein Feld mit Fokus).
  if (bearbeitenDetail) editingId = null;
  bearbeitenId = id;
  fuelleBearbeiten(t);
  bearbeitenAusgangUp = bearbeitenStandUp();
  pruefeBearbeitenSpeichern();
  bearbeitenPopup.hidden = false;
  // Erst sichtbar hat das Notizfeld eine Hoehe, an der es wachsen kann.
  passeNotizHoeheAn(bearbeitenNotiz);
  passeUnterpunktHoehenAn();
  detailMarkieren();
  // Bewusst KEIN Fokus (wie frueher beim Doppelklick): am Handy ginge sonst
  // die Tastatur auf und verdeckte die Notiz, die man lesen wollte.
}

// Alle Felder aus dem ToDo - beim Oeffnen und (Detailfenster) nach einem
// Nachladen vom Server.
function fuelleBearbeiten(t) {
  detailGeaendert = false;
  bearbeitenTitel.value = t.text;
  bearbeitenNotiz.value = t.note || "";

  // Bereiche: "Ohne Bereich" zuerst, dann die der Liste in ihrer Reihenfolge
  // (wie im Neu-Fenster).
  fuelleBearbeitenBereiche(istOhneBereich(t.categoryId) ? "" : t.categoryId);
  zeigeBearbeitenThema(t.themaId || "");

  bearbeitenVorlauf.replaceChildren(
    new Option("2 Wochen (Standard)", ""),
    ...VORLAEUFE.map(v => new Option(v.name, String(v.tage))));
  bearbeitenVorlauf.value = typeof t.vorlauf === "number" ? String(t.vorlauf) : "";
  setzeBearbeitenBis(t.due || "");

  bearbeitenUpNeu.value = "";
  zeichneBearbeitenUnterpunkte();
  // Uhr nur, wo die Karte sie auch hat: offenes ToDo, Zeiterfassung an.
  const uhrErlaubt = !t.done && !!window.zeitErlaubt?.();
  const laeuft = uhrErlaubt && !!window.zeitLaeuftAuf?.(t.id);
  detailUhr.hidden = !uhrErlaubt;
  detailUhr.classList.toggle("laeuft", laeuft);
  detailUhr.title = laeuft ? "Uhr läuft – Fokus zeigen" : "Zeit starten";
  detailUhr.setAttribute("aria-label", detailUhr.title);
  detailKopieren.hidden = !!t.done;
  bearbeitenAusgang = bearbeitenStandFelder();
  pruefeBearbeitenSpeichern();
}

function schliesseBearbeiten() {
  if (!bearbeitenOffen()) return false;
  // Ein gerade umgeschriebener Unterpunkt gilt auch, wenn das Fenster zugeht,
  // bevor das Feld den Fokus verliert (Hendrik, 01.12.2026: "rausklicken
  // speichert nicht") - ein verstecktes Feld meldet kein "change" mehr.
  uebernimmUnterpunktTexte();
  bearbeitenPopup.hidden = true;
  bearbeitenId = null;
  editingId = null;
  clearTimeout(detailTimer);
  bearbeitenDetail = false;
  bearbeitenPopup.classList.remove("d-detail");
  document.documentElement.classList.remove("d-detail-offen");
  detailMarkieren();
  if (document.activeElement && bearbeitenPopup.contains(document.activeElement)) document.activeElement.blur();
  return true;
}

function fuelleBearbeitenBereiche(wahl) {
  const optionen = [new Option(OHNE_NAME, "")];
  for (const c of state.categories) {
    if (!istOhneBereich(c.id)) optionen.push(new Option(c.name, c.id));
  }
  bearbeitenBereich.replaceChildren(...optionen);
  bearbeitenBereich.value = wahl || "";
}

// Die Zeile "Thema" gibt es, sobald ein echter Bereich gewaehlt ist - auch ohne
// vorhandene Themen, damit das ＋ das erste anlegen kann (seit 23.11.2026).
function zeigeBearbeitenThema(wert) {
  const bereich = bearbeitenBereich.value;
  const themen = bereich ? themenIn(bereich) : [];
  bearbeitenThemaZeile.hidden = !bereich;
  bearbeitenThema.replaceChildren(new Option("Ohne Thema", ""), ...themen.map(th => new Option(th.name, th.id)));
  bearbeitenThema.value = themen.some(th => th.id === wert) ? wert : "";
}

function setzeBearbeitenBis(wert) {
  bearbeitenBis.value = wert || "";
  zeigeBearbeitenBis();
}

// Leer steht "kein Datum" ueber dem Feld, gesetzt das ✕ daneben; "Unter Heute
// ab" gibt es nur mit Datum.
function zeigeBearbeitenBis() {
  const hat = !!bearbeitenBis.value;
  bearbeitenBis.parentElement.classList.toggle("hat-wert", hat);
  bearbeitenBisWeg.hidden = !hat;
  bearbeitenVorlaufZeile.hidden = !hat;
}

// Die Unterpunkte als Zeilen: Kaestchen, Text, Papierkorb. Nach jeder Aenderung
// neu - die Aenderung selbst speichert app.js sofort.
function zeichneBearbeitenUnterpunkte() {
  // Wer gerade in einem anderen Unterpunkt tippt, bleibt dort (die Felder
  // werden neu gebaut, das alte mit dem Fokus fiele sonst einfach weg).
  const aktiv = document.activeElement;
  const fokusId = aktiv && aktiv.dataset ? aktiv.dataset.upId : null;
  const auswahl = fokusId ? [aktiv.selectionStart, aktiv.selectionEnd] : null;
  const zeilen = unterpunkteVon(bearbeitenId).map(u => {
    const zeile = document.createElement("div");
    zeile.className = "bearbeiten-up" + (u.done ? " is-done" : "");

    const tap = document.createElement("label");
    tap.className = "check-tap";
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.className = "check";
    cb.checked = u.done;
    cb.setAttribute("aria-label", u.text);
    cb.addEventListener("change", () => {
      toggleUnterpunkt(u.id);
      zeichneBearbeitenUnterpunkte();
    });
    tap.appendChild(cb);

    // Seit 01.12.2026 ein Feld statt reinem Text: Unterpunkte lassen sich
    // umschreiben. Gilt beim Verlassen des Felds (oder Enter) sofort, wie
    // Abhaken und Loeschen hier auch. Mehrzeilig und mitwachsend wie die
    // Notiz; Enter macht (seit Runde 5, Hendrik) eine neue Zeile wie dort.
    // Ganz leer geraeumt und verlassen = der Punkt ist weg.
    const text = document.createElement("textarea");
    text.rows = 1;
    text.className = "bearbeiten-up-text";
    text.value = u.text;
    text.dataset.upId = u.id;
    text.autocomplete = "off";
    text.setAttribute("aria-label", "Unterpunkt");
    text.addEventListener("input", () => passeNotizHoeheAn(text, true));
    text.addEventListener("change", () => {
      const was = uebernimmUnterpunktText(text);
      if (was === "geloescht") { setTimeout(zeichneBearbeitenUnterpunkte); return; }
      if (!was) return;
      cb.setAttribute("aria-label", text.value);
      weg.setAttribute("aria-label", `„${text.value}“ löschen`);
      bearbeitenRender();
      save();
    });

    const weg = document.createElement("button");
    weg.type = "button";
    weg.className = "bearbeiten-up-weg";
    weg.title = "Unterpunkt löschen";
    weg.setAttribute("aria-label", `„${u.text}“ löschen`);
    weg.innerHTML = symbolSvg("papierkorb");
    weg.addEventListener("click", () => {
      deleteUnterpunkt(u.id);
      zeichneBearbeitenUnterpunkte();
    });

    zeile.append(tap, text, weg);
    return zeile;
  });
  bearbeitenUpListe.replaceChildren(...zeilen);
  bearbeitenUpListe.hidden = !zeilen.length;
  if (bearbeitenOffen()) passeUnterpunktHoehenAn();
  if (fokusId) {
    const neu = bearbeitenUpListe.querySelector(`[data-up-id="${fokusId}"]`);
    if (neu) { neu.focus(); neu.setSelectionRange(...auswahl); }
  }
}

// Alle Unterpunkt-Felder (und das Feld zum Hinzufuegen) auf ihren Inhalt
// strecken - geht erst, wenn das Fenster sichtbar ist.
function passeUnterpunktHoehenAn() {
  for (const f of bearbeitenUpListe.querySelectorAll(".bearbeiten-up-text")) passeNotizHoeheAn(f, true);
  passeNotizHoeheAn(bearbeitenUpNeu, true);
}

// Text eines Felds in den Unterpunkt schreiben. Ergebnis: false (nichts
// geaendert), true (Text neu) oder "geloescht" (leer verlassen - Hendrik:
// "Text entfernen und woanders hinklicken = Punkt weg"). Speichert selbst nur
// beim Loeschen (deleteUnterpunkt), sonst der Aufrufer.
function uebernimmUnterpunktText(feld) {
  const echt = state.unterpunkte.find(x => x.id === feld.dataset.upId);
  if (!echt) return false;
  const neu = putzeUnterpunkt(feld.value);
  if (!neu) { deleteUnterpunkt(echt.id); return "geloescht"; }
  if (neu === echt.text) return false;
  echt.text = neu;
  return true;
}

// Mehrzeilig erlaubt, aber ohne Leerzeilen am Anfang/Ende und ohne
// Leerzeichen am Zeilenende.
function putzeUnterpunkt(s) { return s.replace(/[ \t]+$/gm, "").trim(); }

// Alle noch nicht uebernommenen Aenderungen auf einmal (beim Schliessen),
// samt einem halb getippten neuen Punkt.
function uebernimmUnterpunktTexte() {
  let geaendert = false;
  for (const f of bearbeitenUpListe.querySelectorAll(".bearbeiten-up-text")) {
    if (uebernimmUnterpunktText(f) === true) geaendert = true;
  }
  if (geaendert) { bearbeitenRender(); save(); }
  bearbeitenUnterpunktDazu();
}

// Das Feld "Unterpunkt hinzufuegen": Enter macht eine neue Zeile (Hendriks
// Wahl, Runde 5), angelegt wird der Punkt beim Verlassen des Felds - oder
// beim Schliessen des Fensters.
function bearbeitenUnterpunktDazu() {
  const text = putzeUnterpunkt(bearbeitenUpNeu.value);
  if (!text || !bearbeitenId) return false;
  bearbeitenUpNeu.value = "";
  addUnterpunkt(bearbeitenId, text);
  if (bearbeitenOffen()) passeNotizHoeheAn(bearbeitenUpNeu, true);
  return true;
}

function speichereBearbeiten() {
  const t = findTodo(bearbeitenId);
  // Inzwischen weg (geloescht, Liste gewechselt): nichts zu speichern.
  if (!t) { schliesseBearbeiten(); render(); return; }
  const text = bearbeitenTitel.value.trim();
  if (!text) { bearbeitenTitel.focus(); return; }
  // Ein halb getippter Unterpunkt geht nicht verloren: das erledigt
  // schliesseBearbeiten (uebernimmUnterpunktTexte).
  uebernimmBearbeiten(t);
  schliesseBearbeiten();
  render();
  save();
}

// Die Felder ins ToDo schreiben (Fenster: mit "Fertig", Detailfenster: bei
// jeder Aenderung). Ergebnis: ob sich etwas geaendert hat. Ein leerer Titel
// laesst den alten stehen.
function uebernimmBearbeiten(t) {
  const vorher = JSON.stringify([t.text, t.note, t.due, t.vorlauf, t.categoryId, t.themaId, t.order]);
  const text = bearbeitenTitel.value.trim();
  if (text) t.text = text;
  t.note = bearbeitenNotiz.value.trim() || null;
  t.due = bearbeitenBis.value || null;
  // Vorlauf nur mit Termin (siehe imVorlauf); leer = Standard.
  t.vorlauf = (t.due && bearbeitenVorlauf.value !== "") ? Number(bearbeitenVorlauf.value) : null;

  // Bereich und Thema. "Ohne Bereich" ist ein echter Eintrag in der Liste
  // (ohneBereichId) - fehlt er, entsteht er wie beim Anlegen.
  let bereich = bearbeitenBereich.value;
  if (!bereich || !state.categories.some(c => c.id === bereich)) {
    bereich = ohneBereichId(aktiveListe);
    if (!state.categories.some(c => c.id === bereich)) {
      state.categories.unshift({ id: bereich, name: OHNE_NAME });
    }
  }
  const thema = bearbeitenThemaZeile.hidden ? null : (bearbeitenThema.value || null);
  if (bereich !== t.categoryId || (t.themaId || null) !== thema) {
    t.categoryId = bereich;
    t.themaId = thema;
    // Termin-lose hinten in die neue Gruppe einreihen.
    if (!t.due && !t.done) t.order = nextOrder(bereich, thema);
  } else if (!t.due && !t.done && typeof t.order !== "number") {
    // Datum entfernt: ab jetzt sortiert es sich mit den termin-losen.
    t.order = nextOrder(t.categoryId, t.themaId);
  }
  return JSON.stringify([t.text, t.note, t.due, t.vorlauf, t.categoryId, t.themaId, t.order]) !== vorher;
}

// ---------- Detailfenster (Entwurf D, Etappe 3, seit 09.12.2026) ----------
// Am PC und iPad (ab 700 px) steht das Bearbeiten-Formular als Fenster rechts
// (Aussehen: design-d.css). Es steht als Spalte daneben und schiebt die Liste
// zur Seite (bis 19.12.2026 erst ab 1200 px, darunter lag es mit Schleier darueber).
// Bis 09.12.2026 speicherte es sofort; jetzt mit Speichern (oben rechts) oder
// einem Klick daneben, ✕ und Escape verwerfen (Hendrik, 19.12.2026).
// Die gewaehlte Zeile (Liste, Heute, Ueberfaellig) ist hervorgehoben.
function detailSpeichern() {
  clearTimeout(detailTimer);
  if (!bearbeitenDetail || !bearbeitenOffen()) return;
  const t = findTodo(bearbeitenId);
  if (!t) return;
  detailGeaendert = false;
  const geaendert = uebernimmBearbeiten(t);
  bearbeitenAusgang = bearbeitenStandFelder();
  pruefeBearbeitenSpeichern();
  if (!geaendert) return;
  bearbeitenRender();
  save();
}

function schliesseDetail() {
  detailSpeichern();
  schliesseBearbeiten();
  render();
}

// ✕, Abbrechen, Escape und die Zurueck-Taste VERWERFEN die Aenderungen (seit 19.12.2026,
// Hendrik: "wenn ich auf das X klicke soll die Aenderung nicht gespeichert werden").
// Bis dahin speicherten alle Wege (Hendriks Wahl vom 09.12.). Speichern und ein Klick
// daneben speichern weiter. Unterpunkte gelten ohnehin sofort (eigene Objekte).
function verwirfDetail() {
  detailGeaendert = false;
  schliesseBearbeiten();
  render();
}

// Die gewaehlte Zeile hervorheben - nach jedem Zeichnen neu, render() baut
// die Karten jedes Mal neu.
function detailMarkieren() {
  const id = bearbeitenDetail && bearbeitenOffen() ? bearbeitenId : null;
  for (const n of document.querySelectorAll(".d-gewaehlt")) {
    if (n.dataset.id !== id) n.classList.remove("d-gewaehlt");
  }
  if (!id) return;
  for (const n of document.querySelectorAll(`.todo[data-id="${CSS.escape(id)}"], .kal-todo-zeile[data-id="${CSS.escape(id)}"]`)) {
    n.classList.add("d-gewaehlt");
  }
}

// Von ansichten.js nach jedem render(): markieren, und Aenderungen von
// anderswo (Nachladen vom Server, Haken in der Liste) ins offene Fenster
// holen - aber nie unter einem Feld, in dem man gerade ist.
window.bearbeitenNachRender = () => {
  if (!bearbeitenDetail || !bearbeitenOffen()) { detailMarkieren(); return; }
  const t = findTodo(bearbeitenId);
  // Geloescht oder andere Liste gewaehlt: Fenster zu.
  if (!t) { schliesseBearbeiten(); return; }
  detailMarkieren();
  if (detailGeaendert || bearbeitenPopup.contains(document.activeElement)) return;
  fuelleBearbeiten(t);
  passeNotizHoeheAn(bearbeitenNotiz);
  passeUnterpunktHoehenAn();
};

// Ein Klick auf ein anderes ToDo laesst das Titelfeld los -> "change" ->
// Speichern -> render() baut die Liste neu, NOCH BEVOR die Maus losgelassen
// ist. Der Klick faende seine Karte dann nicht mehr. Solange ein Zeiger
// gedrueckt ist, wartet das Neuzeichnen deshalb bis nach dem Loslassen (der
// Klick laeuft vorher). Bei einem Zug (draggedId) zeichnet dragend ohnehin.
let bearbeitenZeigerUnten = false;
let bearbeitenRenderOffen = false;
function bearbeitenRender() {
  if (bearbeitenDetail && bearbeitenZeigerUnten) { bearbeitenRenderOffen = true; return; }
  render();
}
document.addEventListener("pointerdown", () => { bearbeitenZeigerUnten = true; }, true);
function bearbeitenZeigerLos() {
  bearbeitenZeigerUnten = false;
  if (!bearbeitenRenderOffen) return;
  bearbeitenRenderOffen = false;
  setTimeout(() => { if (!draggedId) render(); });
}
document.addEventListener("pointerup", bearbeitenZeigerLos, true);
document.addEventListener("pointercancel", bearbeitenZeigerLos, true);

// Seit 09.12.2026 (Hendrik nach Etappe 3): das Detailfenster speichert NICHT
// mehr sofort - die Liste soll sich nicht schon beim Tippen aendern. Die
// Felder merken sich nur, dass etwas offen ist (detailGeaendert); uebernommen
// wird mit Speichern, Enter im Titel, einem Klick daneben oder auf ein anderes
// ToDo - NICHT mit ✕, Escape und Abbrechen (die verwerfen, seit 19.12.2026, siehe
// verwirfDetail). Unterpunkte gelten weiter sofort (eigene Objekte).
const DETAIL_FELDER = [bearbeitenTitel, bearbeitenNotiz, bearbeitenBereich, bearbeitenThema, bearbeitenBis, bearbeitenVorlauf];
for (const art of ["input", "change"]) {
  bearbeitenForm.addEventListener(art, e => {
    if (bearbeitenDetail && DETAIL_FELDER.includes(e.target)) detailGeaendert = true;
  });
}
document.getElementById("bearbeitenSpeichern").addEventListener("click", () => {
  if (bearbeitenDetail) schliesseDetail(); else speichereBearbeiten();
});
// Klick daneben (ab 1200 px steht das Fenster ohne Schleier als Spalte): gilt
// als Speichern und Schliessen. Ausgenommen: Klicks im Fenster, in einem
// anderen Fenster darueber (Rueckfrage, Bereich anlegen ...) und auf eine
// ToDo-Zeile - die oeffnet sich selbst und uebernimmt dabei das alte.
// Neu gezeichnet wird erst nach dem Klick, sonst faende er sein Ziel nicht mehr.
document.addEventListener("click", e => {
  if (!bearbeitenDetail || !bearbeitenOffen()) return;
  const z = e.target;
  if (!(z instanceof Element) || !z.isConnected) return;
  if (bearbeitenPopup.contains(z)) return;
  if (z.closest(".admin-popup, .eingabe-popup, [role=dialog], .todo, .kal-todo-zeile")) return;
  if (document.querySelector(".eingabe-popup")) return;   // ein Fenster darueber (Bereich, Thema) faengt den Klick selbst
  const t = findTodo(bearbeitenId);
  const geaendert = t && detailGeaendert && uebernimmBearbeiten(t);
  schliesseBearbeiten();
  setTimeout(() => { render(); if (geaendert) save(); });
}, true);
detailKopieren.addEventListener("click", () => {
  detailSpeichern();
  const t = findTodo(bearbeitenId);
  if (t) kopiereTodo(t);
});
// Die Uhr oeffnet den Fokus-Bildschirm - das Detailfenster geht dafuer zu.
detailUhr.addEventListener("click", () => {
  const id = bearbeitenId;
  if (!id) return;
  schliesseDetail();
  window.zeitStarteAuf?.(id);
});
// Unter 700 px gibt es kein Detailfenster: beim Verkleinern zu (gespeichert ist schon).
window.addEventListener("resize", () => {
  if (bearbeitenOffen() && bearbeitenDetail && window.innerWidth < 700) schliesseDetail();
});

// ---------- Verdrahtung ----------
// Nach jeder Eingabe und jedem Tipp neu pruefen - erst nach den eigenen
// Handlern (Datum entfernen, Unterpunkt abhaken ...).
for (const art of ["input", "change", "click"]) {
  bearbeitenForm.addEventListener(art, () => setTimeout(pruefeBearbeitenSpeichern));
}
// Ist ✓ grau, schickt Enter im Titel das Formular nicht mehr ab - schliessen
// soll es am Handy trotzdem.
bearbeitenTitel.addEventListener("keydown", e => {
  if (e.key !== "Enter" || bearbeitenDetail || bearbeitenGeaendert()) return;
  e.preventDefault();
  speichereBearbeiten();
});
// Im Detailfenster: Enter im Titel speichert nur (bleibt offen), ✕ verwirft und schliesst.
bearbeitenForm.addEventListener("submit", e => {
  e.preventDefault();
  if (bearbeitenDetail) detailSpeichern(); else speichereBearbeiten();
});
document.getElementById("bearbeitenAbbrechen").addEventListener("click", () => {
  if (bearbeitenDetail) return verwirfDetail();
  schliesseBearbeiten(); render();
});
document.getElementById("bearbeitenKopfZu").addEventListener("click", () => {
  if (bearbeitenDetail) return verwirfDetail();
  schliesseBearbeiten(); render();
});
// Der Papierkorb oben (seit 19.11.2026, Hendriks Wahl): erst eine Rueckfrage,
// weil ein Tipp daneben zu leicht passierte - danach zeigt deleteTodo trotzdem
// "Rueckgaengig".
document.getElementById("bearbeitenLoeschen").addEventListener("click", async () => {
  const id = bearbeitenId;
  if (!id) return;
  const name = findTodo(id)?.text || "";
  const ok = await bestaetigen({
    titel: "ToDo löschen?",
    text: (name ? `„${name}“ wird gelöscht. ` : "") + "Direkt danach kannst du es noch rückgängig machen.",
  });
  if (!ok || bearbeitenId !== id) return;
  schliesseBearbeiten();
  deleteTodo(id);
});
// Ein Klick neben das Fenster speichert (seit 23.11.2026, Hendriks Wunsch:
// vorher ging es zu und die Aenderung war weg). Abbrechen, ✕ und Escape
// verwerfen weiter. Ohne Titel bleibt es offen und springt ins Titelfeld.
bearbeitenPopup.addEventListener("click", e => {
  if (e.target !== bearbeitenPopup) return;
  if (bearbeitenDetail) schliesseDetail(); else speichereBearbeiten();
});
bearbeitenBereich.addEventListener("change", () => zeigeBearbeitenThema(""));
// Die ＋ wie im Neu-Fenster (seit 23.11.2026). Das Neue gilt sofort (Bereich
// bzw. Thema stehen dann auf dem Board), dem ToDo zugeordnet erst mit "Fertig".
document.getElementById("bearbeitenBereichPlus").addEventListener("click", async () => {
  const id = await bereichFenster(null);
  if (!id || !bearbeitenOffen()) return;
  fuelleBearbeitenBereiche(id);
  zeigeBearbeitenThema("");
  detailGeaendert = true;
  pruefeBearbeitenSpeichern();
});
document.getElementById("bearbeitenThemaPlus").addEventListener("click", async () => {
  const bereich = bearbeitenBereich.value;
  if (!bereich) return;
  const id = await addThema(bereich);
  if (!id || !bearbeitenOffen() || bearbeitenBereich.value !== bereich) return;
  zeigeBearbeitenThema(id);
  detailGeaendert = true;
  pruefeBearbeitenSpeichern();
});
bearbeitenBis.addEventListener("input", zeigeBearbeitenBis);
bearbeitenBis.addEventListener("change", zeigeBearbeitenBis);
bearbeitenBisWeg.addEventListener("click", () => { setzeBearbeitenBis(""); detailGeaendert = true; });
bearbeitenNotiz.addEventListener("input", () => passeNotizHoeheAn(bearbeitenNotiz));
// Enter im Titel speichert (wie vorher in der Zeile). Im Unterpunkt-Feld macht
// Enter eine neue Zeile; der Punkt entsteht beim Verlassen. Neu gezeichnet erst
// nach dem Fokuswechsel, damit ein Klick in einen anderen Punkt dort ankommt.
bearbeitenUpNeu.addEventListener("input", () => passeNotizHoeheAn(bearbeitenUpNeu, true));
bearbeitenUpNeu.addEventListener("change", () => {
  if (bearbeitenUnterpunktDazu()) setTimeout(zeichneBearbeitenUnterpunkte);
});

// Escape in der Einfangphase: sonst klappte der Kalender-Handler im selben
// Druck noch etwas dahinter zu (wie beim Neu-Fenster).
document.addEventListener("keydown", e => {
  // Eine Rueckfrage darueber (Papierkorb) schliesst sich selbst zuerst.
  if (document.querySelector(".eingabe-popup")) return;
  if (e.key === "Escape" && bearbeitenOffen() && bearbeitenDetail) {
    e.preventDefault();
    e.stopImmediatePropagation();
    verwirfDetail();
    return;
  }
  if (e.key === "Escape" && schliesseBearbeiten()) {
    e.preventDefault();
    e.stopImmediatePropagation();
    render();
  }
}, true);

// Ein Wisch ueber ein offenes Blatt (ToDo, Neu, Termin) darf die Liste dahinter
// nicht verschieben. overflow: hidden (style.css) reicht Safari nicht immer:
// senkrechte Zuege, fuer die es im Blatt nichts zu scrollen gibt, werden verworfen.
let fensterZug = null;
document.addEventListener("touchstart", e => {
  fensterZug = null;
  if (e.touches.length !== 1 || document.documentElement.classList.contains("d-gross")) return;
  const blatt = e.target.closest?.("#bearbeitenPopup, #anlegenPopup, #kalTerminPopup");
  if (!blatt) return;
  let scrollt = false;
  for (let el = e.target; el && el !== blatt.parentElement; el = el.parentElement) {
    if (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY)) scrollt = true;
  }
  if (!scrollt) fensterZug = { x: e.touches[0].clientX, y: e.touches[0].clientY };
}, { passive: true });
document.addEventListener("touchmove", e => {
  if (!fensterZug || e.touches.length !== 1 || !e.cancelable) return;
  const t = e.touches[0];
  if (Math.abs(t.clientY - fensterZug.y) > Math.abs(t.clientX - fensterZug.x)) e.preventDefault();
}, { passive: false });

// Fuer kalender.js: die Zurueck-Taste am Handy schliesst zuerst dieses Fenster.
window.bearbeitenSchliesseOberste = () => {
  if (bearbeitenOffen() && bearbeitenDetail) { verwirfDetail(); return true; }
  if (!schliesseBearbeiten()) return false;
  render();
  return true;
};
window.oeffneBearbeiten = oeffneBearbeiten;
