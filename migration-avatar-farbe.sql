-- Migration: eigene Farbe fuer den Initialen-Kreis des Kontos (seit 20.12.2026)
--
-- Hendrik: im Konto-Abschnitt der Einstellungen steht statt des Personen-Symbols ein Kreis mit den
-- Initialen, "mit Farben, und die Farbe kann man auch noch aendern". Die Farbe ist die Nummer (0 bis 8)
-- aus der festen Palette AVATAR_FARBEN in avatar.js. NULL = keine gewaehlt: dann richtet sich die Farbe
-- wie bisher in der Verwaltung nach der Nummer des Kontos (id modulo 9).
--
-- Die erlaubten Werte prueft die API (functions/api/auth/account.js), nicht die Datenbank - wie bei
-- lists.farbe (migration-farbe.sql).
--
-- REIN ADDITIV: nur ALTER TABLE ADD COLUMN. Alter Code liest die Spalte nicht und stoert sich nicht
-- an ihr. Die Migration MUSS VOR dem Push laufen, weil der neue Code die Spalte abfragt.
--
-- Einspielen (Cloudflare-MCP oder Dashboard -> D1 -> todo -> Konsole):
--   ALTER TABLE users ADD COLUMN avatar_farbe INTEGER;
--
-- Rollback: nicht noetig, die Spalte stoert alten Code nicht.

ALTER TABLE users ADD COLUMN avatar_farbe INTEGER;
