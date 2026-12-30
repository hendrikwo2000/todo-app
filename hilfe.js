"use strict";

/* ====================================================================
   Hilfe (seit 19.10.2026)

   Ein Fenster mit aufklappbaren Abschnitten - Erste Schritte, ToDos,
   Bereiche & Themen, Listen & Teilen, Farben, Kalender, Gewohnheiten & Zeit.
   Der Text steht fest in index.html (#hilfeFenster), hier nur das Oeffnen
   und Schliessen. Hendriks Wahl: Zeile oben in den Einstellungen, eigenes
   Fenster wie "Verlauf & Statistik". (Beim allerersten Start geht es seit
   20.12.2026 NICHT mehr von selbst auf - siehe start.js.)

   Wie in den Einstellungen ist immer nur ein Abschnitt offen (ein Akkordeon),
   und aus den Einstellungen heraus startet das Fenster mit allem zu.

   Seit der zweiten Runde (19.10.2026) hat jeder Abschnitt unten ein "Mehr
   dazu" (details.hilfe-mehr). Das gehoert NICHT zum Akkordeon (anderer
   Klassenname, sonst klappte es die Abschnitte zu), geht aber mit seinem
   Abschnitt zu: beim Oeffnen des Fensters und wenn der Abschnitt zuklappt.
   ==================================================================== */

const hilfeFenster = document.getElementById("hilfeFenster");
const hilfeAbschnitte = [...hilfeFenster.querySelectorAll("details.ein-abschnitt")];
const hilfeMehrAlle = [...hilfeFenster.querySelectorAll("details.hilfe-mehr")];
let hilfeZurueck = null;   // was vorher den Fokus hatte

// abschnitt: data-hilfe des Abschnitts, der offen starten soll (oder keiner).
function hilfeOeffnen(abschnitt = null) {
  // Aus den Einstellungen heraus: die schliessen, sonst laegen zwei
  // Vollbilder uebereinander (wie beim Fenster "Gewohnheiten").
  einstellungenVerlassenFuer(hilfeFenster);
  for (const d of hilfeAbschnitte) d.open = d.dataset.hilfe === abschnitt;
  for (const m of hilfeMehrAlle) m.open = false;
  hilfeZurueck = document.activeElement;
  hilfeFenster.hidden = false;
  hilfeFenster.querySelector(".ein-blaettern").scrollTop = 0;
  // Rechts neben den Einstellungen ohne Fokus-Ring um das ✕.
  if (!hilfeFenster.classList.contains("neben-ein")) document.getElementById("hilfeZu").focus();
}

function hilfeSchliessen() {
  if (hilfeFenster.hidden) return false;
  hilfeFenster.hidden = true;
  // Zurueck dorthin, wo man herkam - ausser das war das Zahnrad hinter den
  // inzwischen geschlossenen Einstellungen, dann eben nirgends.
  if (hilfeZurueck && hilfeZurueck.isConnected && hilfeZurueck.offsetParent) hilfeZurueck.focus();
  hilfeZurueck = null;
  return true;
}

// Ein Akkordeon: geht ein Abschnitt auf, klappen die anderen zu.
for (const d of hilfeAbschnitte) {
  d.addEventListener("toggle", () => {
    if (d.open) {
      for (const andere of hilfeAbschnitte) if (andere !== d) andere.open = false;
    } else {
      for (const m of d.querySelectorAll("details.hilfe-mehr")) m.open = false;
    }
  });
}

document.getElementById("hilfeOeffnen").addEventListener("click", () => hilfeOeffnen());
document.getElementById("hilfeZu").addEventListener("click", hilfeSchliessen);
hilfeFenster.addEventListener("click", e => { if (e.target === hilfeFenster) hilfeSchliessen(); });

// In der Einfangphase und mit stopImmediatePropagation, wie bei den Fenstern
// der Zeiterfassung: sonst schloessen die Escape-Handler in app.js und
// kalender.js im selben Tastendruck noch den Kalender dahinter.
document.addEventListener("keydown", e => {
  if (e.key !== "Escape" || hilfeFenster.hidden) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  hilfeSchliessen();
}, true);

// Fuer kalender.js: die Zurueck-Taste am Handy schliesst zuerst die Hilfe.
window.hilfeSchliesseOberste = hilfeSchliessen;

// Bis 20.12.2026 ging die Hilfe beim allerersten Start einmal von selbst auf
// (hilfeBeimErstenStart). Weg: Hendrik fand sie zu voll fuer den Einstieg - das
// uebernehmen jetzt die Startkarte auf "Heute" und die Erst-Tipps (start.js).
