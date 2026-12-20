/* ====================================================================
   Initialen-Kreis einer Person (seit 20.12.2026).

   Gemeinsam fuer die App (Konto in den Einstellungen) und die Verwaltung (admin.js), damit
   beide dieselben Farben und dieselben Buchstaben zeigen. Geladen von index.html und admin.html.

   Die Palette ist FEST und steht in dieser Reihenfolge auch in functions/api/auth/account.js
   (AVATAR_FARBEN_ANZAHL = 9): gespeichert wird nur die Nummer. Wer die Reihenfolge aendert,
   vertauscht allen die Farben; wer eine Farbe ergaenzt, hebt die Anzahl dort mit an.
   ==================================================================== */

const AVATAR_FARBEN = [
  { wert: "#5e5ce6", name: "Indigo" },
  { wert: "#ff9f0a", name: "Orange" },
  { wert: "#30b0c7", name: "Türkis" },
  { wert: "#ff375f", name: "Rot" },
  { wert: "#34c759", name: "Grün" },
  { wert: "#af52de", name: "Lila" },
  { wert: "#007aff", name: "Blau" },
  { wert: "#ff6482", name: "Rosa" },
  { wert: "#8e8e93", name: "Grau" },
];

// Anfangsbuchstaben: erster Buchstabe des ersten und des letzten Wortes ("Hendrik Wolf" -> "HW"),
// bei einem Wort nur einer. Ohne Namen zaehlt die Mailadresse, ohne beides "?".
function avatarInitialen(name, email) {
  const worte = String(name || email || "?").trim().split(/\s+/).filter(Boolean);
  const erster = [...(worte[0] || "?")][0] || "?";
  const letzter = worte.length > 1 ? [...worte[worte.length - 1]][0] : "";
  return (erster + letzter).toUpperCase();
}

// Die Nummer der Farbe: die gewaehlte, sonst nach der Konto-Nummer (wie bis dahin in der Verwaltung).
// Eine ungueltige Nummer zaehlt als nicht gewaehlt.
function avatarFarbNummer(kontoId, gewaehlt) {
  const n = AVATAR_FARBEN.length;
  return Number.isInteger(gewaehlt) && gewaehlt >= 0 && gewaehlt < n
    ? gewaehlt
    : Math.abs(Number(kontoId) || 0) % n;
}

// Dieselbe Farbe als CSS-Wert.
function avatarFarbe(kontoId, gewaehlt) {
  return AVATAR_FARBEN[avatarFarbNummer(kontoId, gewaehlt)].wert;
}
