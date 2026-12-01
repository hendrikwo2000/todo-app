-- Migration: "Heute geschafft" und Kopier-Rahmen (01.12.2026)
--
-- 1) unterpunkte.erledigt_am: wann ein Unterpunkt abgehakt wurde (ISO-Zeit
--    aus dem Browser, wie todos.completed_at). Die Heute-Spalte zaehlt damit
--    heute abgehakte Unterpunkte mit. NULL = offen oder vor dieser Migration
--    abgehakt (zaehlt dann nicht).
-- 2) lists.prompt_vor / lists.prompt_nach: Text vor und nach den offenen
--    ToDos, wenn man einen Bereich per Kopier-Knopf in die Zwischenablage
--    holt (z. B. als Auftrag an Claude). NULL = kein Rahmen, kein Knopf.
--
-- REIN ADDITIV: nur ALTER TABLE ADD COLUMN, alter Code liest die Spalten nicht.
--
-- EINMALIG ausfuehren. Vorher Backup (Prinzip):
--   wrangler d1 export todo --remote --output=todo-backup.sql
-- Dann:
--   wrangler d1 execute todo --remote --file=migration-geschafft.sql

ALTER TABLE unterpunkte ADD COLUMN erledigt_am TEXT;
ALTER TABLE lists ADD COLUMN prompt_vor TEXT;
ALTER TABLE lists ADD COLUMN prompt_nach TEXT;
