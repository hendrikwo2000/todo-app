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

function bearbeitenOffen() { return !bearbeitenPopup.hidden; }

// Wird von startEdit (app.js) gerufen - Doppelklick, Stift, Kalender, Heute.
function oeffneBearbeiten(id) {
  const t = findTodo(id);
  if (!t) return;
  bearbeitenId = id;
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
  bearbeitenPopup.hidden = false;
  // Erst sichtbar hat das Notizfeld eine Hoehe, an der es wachsen kann.
  passeNotizHoeheAn(bearbeitenNotiz);
  passeUnterpunktHoehenAn();
  // Bewusst KEIN Fokus (wie frueher beim Doppelklick): am Handy ginge sonst
  // die Tastatur auf und verdeckte die Notiz, die man lesen wollte.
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
      render();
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
  if (geaendert) { render(); save(); }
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

  t.text = text;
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

  schliesseBearbeiten();
  render();
  save();
}

// ---------- Verdrahtung ----------
bearbeitenForm.addEventListener("submit", e => { e.preventDefault(); speichereBearbeiten(); });
document.getElementById("bearbeitenAbbrechen").addEventListener("click", () => { schliesseBearbeiten(); render(); });
document.getElementById("bearbeitenKopfZu").addEventListener("click", () => { schliesseBearbeiten(); render(); });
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
bearbeitenPopup.addEventListener("click", e => { if (e.target === bearbeitenPopup) speichereBearbeiten(); });
bearbeitenBereich.addEventListener("change", () => zeigeBearbeitenThema(""));
// Die ＋ wie im Neu-Fenster (seit 23.11.2026). Das Neue gilt sofort (Bereich
// bzw. Thema stehen dann auf dem Board), dem ToDo zugeordnet erst mit "Fertig".
document.getElementById("bearbeitenBereichPlus").addEventListener("click", async () => {
  const id = await bereichFenster(null);
  if (!id || !bearbeitenOffen()) return;
  fuelleBearbeitenBereiche(id);
  zeigeBearbeitenThema("");
});
document.getElementById("bearbeitenThemaPlus").addEventListener("click", async () => {
  const bereich = bearbeitenBereich.value;
  if (!bereich) return;
  const id = await addThema(bereich);
  if (!id || !bearbeitenOffen() || bearbeitenBereich.value !== bereich) return;
  zeigeBearbeitenThema(id);
});
bearbeitenBis.addEventListener("input", zeigeBearbeitenBis);
bearbeitenBis.addEventListener("change", zeigeBearbeitenBis);
bearbeitenBisWeg.addEventListener("click", () => setzeBearbeitenBis(""));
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
  if (e.key === "Escape" && schliesseBearbeiten()) {
    e.preventDefault();
    e.stopImmediatePropagation();
    render();
  }
}, true);

// Fuer kalender.js: die Zurueck-Taste am Handy schliesst zuerst dieses Fenster.
window.bearbeitenSchliesseOberste = () => {
  if (!schliesseBearbeiten()) return false;
  render();
  return true;
};
window.oeffneBearbeiten = oeffneBearbeiten;
