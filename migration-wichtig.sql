-- Migration: "wichtig" am ToDo fuer die Matrix (01.01.2027)
--
-- REIN ADDITIV: nur ALTER TABLE ADD COLUMN. Zuerst migrieren, dann pushen.
--
-- EINMALIG ausfuehren:
--   wrangler d1 execute todo --remote --file=migration-wichtig.sql

ALTER TABLE todos ADD COLUMN wichtig INTEGER;
