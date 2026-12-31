# Gastmodus: erst ausprobieren, dann anmelden (31.12.2026)

## Warum
Wer die Seite öffnet, sieht heute nur die Anmeldung. Das ist eine hohe Hürde
("Katze im Sack"). Besucher sollen die App erst benutzen können.

## Ziele
- Ohne Anmeldung sind Heute, Kalender, ToDos, Zeit und Gewohnheiten anklickbar.
- Abhaken, Anlegen, Bearbeiten und Zeit stoppen funktionieren.
- Nichts davon wird gespeichert, weder auf dem Server noch im Browser.

## Nicht-Ziele
- Keine offene Registrierung: Zugang bleibt auf Einladung (Warteliste).
- Ausprobiertes wandert nicht ins Konto.
- Angemeldete Nutzer merken keinen Unterschied.

## Ansätze
1. **Gastmodus in der echten App** (gewählt): `gast.js` beantwortet die
   `/api/`-Aufrufe aus dem Arbeitsspeicher. Immer aktueller Stand, kein Server.
2. Eigene Demo-Seite: veraltet mit jeder Änderung.
3. Gastkonten auf dem Server: Aufräumen und Missbrauchsschutz nötig.

## Verhalten
**Wann Gastmodus:** Der Server meldet "nicht angemeldet", im Browser ist kein
Konto bekannt und die Adresse trägt kein `?weiter=`, `?login=` oder
`?beitreten=`. Sonst kommt die Anmeldung wie bisher. Folge: Nach dem Abmelden
des letzten Kontos landet man im Gastmodus, mit "Anmelden" oben.

**Inhalt:** eine Liste mit Bereichen und Beispiel-ToDos, Beispiel-Termine
relativ zu heute, zwei Gewohnheiten, etwas gebuchte Zeit. Neuladen setzt alles
zurück.

**Immer sichtbar:** Band "Testmodus, wird nicht gespeichert" mit "Behalten",
Knopf "Anmelden", ein Satz zur App und der Link zum Datenschutz (beides
verlangt Google auf der Startseite).

**Anmeldung öffnet sich bei:** "Anmelden", "Behalten", "Mit Google verbinden"
und allem, was ein echtes Konto braucht (Termin anlegen, Liste teilen,
Benachrichtigungen, Konto-Einstellungen). Es ist die bisherige Anmeldemaske mit
Warteliste, ergänzt um "Weiter ausprobieren". Ohne Neuladen, das Ausprobierte
bleibt dabei stehen.

**Kalender:** Beispiel-Termine plus Kasten "Deine Termine hier? Mit Google
verbinden (Konto nötig)".

**Keine Grenze** nach einer Anzahl von Änderungen.

## Grenzen für die Umsetzung
- Im Gastmodus kein Schreiben von ToDo-Zwischenspeicher oder Warteschlange,
  sonst hielte der nächste Start den Gast für angemeldet.
- Kein Aufruf, der Daten verändert, erreicht den Server (Ausnahme: Anmeldung
  und Warteliste). Unbekannte `/api/`-Aufrufe werden abgefangen.
- `gast.js` in die Dateiliste von `sw.js`, Versionsnummer hoch.
- Handy und PC, hell und dunkel.

## Offen für die Umsetzung (technisch)
Aufbau der Beispieldaten und der genaue Einstieg in `init()` / `login()`.
