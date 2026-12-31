// Nachbau der D1-Schnittstelle auf dem SQLite, das in Node steckt - nur so viel,
// wie die Functions benutzen. Jede Datenbank liegt im Arbeitsspeicher und ist
// frisch aus schema.sql gebaut: nichts davon beruehrt lokale oder echte Daten.
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";

const schema = ["schema.sql", "schema-fokus.sql"]
  .map(d => readFileSync(new URL("../" + d, import.meta.url), "utf8")).join("\n");

class Anweisung {
  constructor(db, sql, werte = []) { this.db = db; this.sql = sql; this.werte = werte; }
  bind(...werte) {
    // D1 lehnt solche Werte ab - hier genauso, sonst faellt es erst live auf.
    for (const w of werte) {
      if (w === undefined || (typeof w === "object" && w !== null)) throw new TypeError("D1_TYPE_ERROR");
    }
    return new Anweisung(this.db, this.sql, werte.map(w => (typeof w === "boolean" ? Number(w) : w)));
  }
  jetzt() {
    const p = this.db.prepare(this.sql);
    if (p.columns().length) return { results: p.all(...this.werte).map(z => ({ ...z })), meta: { changes: 0 } };
    const r = p.run(...this.werte);
    return { results: [], meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } };
  }
  async all() { return this.jetzt(); }
  async run() { return this.jetzt(); }
  async first() { return this.jetzt().results[0] ?? null; }
}

export function neueDatenbank() {
  const db = new DatabaseSync(":memory:");
  db.exec(schema);
  return {
    prepare: sql => new Anweisung(db, sql),
    async batch(liste) {
      db.exec("BEGIN");
      try {
        const ergebnis = liste.map(a => a.jetzt());
        db.exec("COMMIT");
        return ergebnis;
      } catch (e) { db.exec("ROLLBACK"); throw e; }
    },
    // Nur fuer die Tests selbst.
    lies: (sql, ...w) => db.prepare(sql).all(...w).map(z => ({ ...z })),
    schreib: (sql, ...w) => db.prepare(sql).run(...w),
  };
}
