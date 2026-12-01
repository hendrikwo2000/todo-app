-- Migration: Kopier-Rahmen je Thema (01.12.2026)
--
-- themen.prompt_vor / themen.prompt_nach: wie lists.prompt_* (siehe
-- migration-geschafft.sql), nur fuer ein einzelnes Ueber-Thema. Die App haelt
-- es auseinander: entweder hat der Bereich einen Rahmen ODER seine Themen.
--
-- REIN ADDITIV: nur ALTER TABLE ADD COLUMN, alter Code liest die Spalten nicht.
--
-- EINMALIG ausfuehren:
--   wrangler d1 execute todo --remote --file=migration-thema-rahmen.sql

ALTER TABLE themen ADD COLUMN prompt_vor TEXT;
ALTER TABLE themen ADD COLUMN prompt_nach TEXT;
