/**
 * ToDo-Daten aus der D1-Datenbank (Bindung "DB").
 *
 * Zwei Aufgaben:
 *   GET  - Bootstrap: alle Listen, die der angemeldete Nutzer sehen darf,
 *          samt ihrer Bereiche und ToDos in EINER Antwort. Die App haelt
 *          danach alle Listen im Speicher und schaltet lokal um.
 *   PUT  - EINE Liste speichern: { boardId, categories, todos }. Anders als
 *          frueher wird nur diese eine Liste ersetzt, nicht der ganze Nutzer -
 *          so kann das Speichern einer Liste nie eine andere plaetten.
 *
 * Zugriff laeuft ueber die Sitzung (functions/_lib/session.js). Wer eine Liste
 * sehen/bearbeiten darf, steht in board_members - owner UND member duerfen den
 * Inhalt aendern (Mitbearbeiten war die Vorgabe), nur die Verwaltung der Liste
 * selbst bleibt dem owner (siehe functions/api/listen/).
 *
 * Gespeichert wird weiter "alles auf einmal" (kompletter Inhalt der Liste).
 * Seit 19.10.2026 aber nicht mehr blind: jede Liste hat einen Stand-Zaehler
 * (boards.stand). Die App schickt den Stand mit, auf dem ihre Aenderung beruht;
 * hat inzwischen ein anderes Geraet gespeichert, kommt 409 samt aktuellem
 * Inhalt zurueck, und die App mischt beide Staende (mischeDreiWege in app.js),
 * bevor sie erneut speichert. Vorher loeschte ein lange offener Tab beim
 * naechsten Speichern still, was ein anderes Geraet inzwischen angelegt hatte.
 * Ohne mitgeschickten Stand (alte App-Version aus dem Cache) gilt das alte
 * Verhalten. Zwischen dem Lesen des Stands und dem Schreiben liegt ein Fenster
 * von Millisekunden - fuer eine Handvoll Geraete vertretbar.
 */

import { umstiegAufDomainCookie } from "../_lib/session.js";
import { json, listenFuer, rolleIn, sorgeFuerListe } from "../_lib/listen.js";
import { nutzerOderFehler } from "../_lib/zugang.js";

// Feste Palette fuer die Bereichsfarbe (siehe FARBEN in app.js, muss dazu
// passen). Alles ausserhalb dieser Liste wird abgelehnt statt ungeprueft in
// die Datenbank zu wandern.
const FARBEN_ERLAUBT = new Set([
  "blau", "tuerkis", "gruen", "lila", "pink", "grau",
  "himmelblau", "limette", "braun", "magenta", "indigo", "anthrazit",
]);

// Vorlauf in Tagen (seit 02.11.2026, siehe VORLAEUFE in app.js): ab wann ein
// ToDo vor seinem Termin unter Heute steht. NULL = Standard der App. Geprueft
// wird nur der Rahmen, nicht die Liste der Auswahl - "Sofort" ist 3650.
const VORLAUF_MAX = 3650;
// Kopier-Rahmen eines Bereichs (seit 01.12.2026): freier Text, nur begrenzt.
const RAHMEN_MAX = 4000;
function rahmenOk(v) { return v == null || (typeof v === "string" && v.length <= RAHMEN_MAX); }
function zeitOk(v) { return v == null || (typeof v === "string" && v.length <= 40); }

function textOk(v) { return v == null || typeof v === "string"; }

function vorlaufOk(v) { return v == null || (Number.isInteger(v) && v >= 0 && v <= VORLAUF_MAX); }

// Zeilen aus der Datenbank in die Form, die die App kennt. Von GET (alle
// Listen) und vom 409 im PUT (eine Liste) gemeinsam benutzt, damit beide
// Antworten garantiert gleich aussehen - die App vergleicht sie feldweise.
function bereichAus(l) {
  return { id: l.id, name: l.name, farbe: l.farbe || null,
           promptVor: l.prompt_vor || null, promptNach: l.prompt_nach || null };
}
// Kopier-Rahmen gibt es seit 01.12.2026 auch je Thema (entweder am Bereich
// ODER an den Themen, das haelt die App auseinander).
function themaAus(th) {
  return { id: th.id, categoryId: th.list_id, name: th.name,
           promptVor: th.prompt_vor || null, promptNach: th.prompt_nach || null };
}
function todoAus(t) {
  return {
    id: t.id,
    categoryId: t.list_id,
    themaId: t.thema_id,       // null = frei im Bereich
    text: t.text,
    note: t.note,
    due: t.due,
    done: t.done === 1,        // SQLite kennt keinen Boolean
    order: t.position,         // null bei terminierten ToDos, wie bisher
    createdAt: t.created_at,
    completedAt: t.completed_at,
    vorlauf: t.vorlauf ?? null,   // null = Standard der App
    wichtig: t.wichtig === 1,
  };
}
function unterpunktAus(u) {
  return { id: u.id, todoId: u.todo_id, text: u.text, done: u.done === 1,
           erledigtAm: u.erledigt_am || null };
}

// Kompletter Inhalt EINER Liste, wie GET ihn liefert. Nur nach der
// Zugriffspruefung aufrufen.
async function inhaltDerListe(env, boardId) {
  const [bereiche, themen, todos, unterpunkte] = await env.DB.batch([
    env.DB.prepare(
      "SELECT id, name, farbe, prompt_vor, prompt_nach FROM lists WHERE board_id = ? ORDER BY position, name"
    ).bind(boardId),
    env.DB.prepare(
      `SELECT th.id, th.list_id, th.name, th.prompt_vor, th.prompt_nach FROM themen th
         JOIN lists l ON l.id = th.list_id
        WHERE l.board_id = ?
        ORDER BY th.list_id, th.position, th.name`
    ).bind(boardId),
    env.DB.prepare(
      `SELECT t.id, t.list_id, t.thema_id, t.text, t.note, t.due, t.done,
              t.position, t.created_at, t.completed_at, t.vorlauf, t.wichtig
         FROM todos t
         JOIN lists l ON l.id = t.list_id
        WHERE l.board_id = ?`
    ).bind(boardId),
    env.DB.prepare(
      `SELECT u.id, u.todo_id, u.text, u.done, u.erledigt_am FROM unterpunkte u
         JOIN todos t ON t.id = u.todo_id
         JOIN lists l ON l.id = t.list_id
        WHERE l.board_id = ?
        ORDER BY u.todo_id, u.position`
    ).bind(boardId),
  ]);
  return {
    categories: bereiche.results.map(bereichAus),
    themen: themen.results.map(themaAus),
    todos: todos.results.map(todoAus),
    unterpunkte: unterpunkte.results.map(unterpunktAus),
  };
}

export async function onRequestGet({ request, env }) {
  const { nutzerId, nutzer, fehler } = await nutzerOderFehler(request, env);
  if (fehler) return fehler;

  try {
    // 1) Alle Listen des Nutzers (mit Rolle, Besitzer, Token).
    let listen = await listenFuer(env, nutzerId);
    // Gar keine Liste (neues Konto, oder die letzte verlassen/geloescht): die
    // Standardliste anlegen. neuesKonto sagt der App, dass sie die kurzen
    // Erst-Tipps zeigen darf (start.js).
    let neuesKonto = false;
    if (!listen.length) {
      neuesKonto = await sorgeFuerListe(env, nutzerId);
      listen = await listenFuer(env, nutzerId);
    }

    // 2) Alles Weitere in EINEM Weg zur Datenbank (batch) statt fuenf
    //    nacheinander. Die Listen oben muessen zuerst gelesen sein: ihr `stand`
    //    darf nie neuer sein als der Inhalt, den die App dazu bekommt.
    //    - Mitgliederzahl je eigener Liste, fuer "geteilt mit N" in den
    //      Einstellungen (nur echte Mitglieder, der owner zaehlt nicht mit)
    //    - Bereiche, Ueber-Themen, ToDos und Unterpunkte aller zugaenglichen
    //      Listen in je einer Abfrage, danach in JS nach Liste gruppiert
    const inhalt = env.DB.batch([
      env.DB.prepare(
        `SELECT board_id, COUNT(*) AS n
           FROM board_members
          WHERE role = 'member'
            AND board_id IN (SELECT id FROM boards WHERE owner_id = ?)
          GROUP BY board_id`
      ).bind(nutzerId),
      env.DB.prepare(
        `SELECT l.id, l.board_id, l.name, l.farbe, l.prompt_vor, l.prompt_nach
           FROM lists l
           JOIN board_members m ON m.board_id = l.board_id
          WHERE m.user_id = ?
          ORDER BY l.board_id, l.position, l.name`
      ).bind(nutzerId),
      env.DB.prepare(
        `SELECT th.id, th.list_id, th.name, th.prompt_vor, th.prompt_nach, l.board_id
           FROM themen th
           JOIN lists l ON l.id = th.list_id
           JOIN board_members m ON m.board_id = l.board_id
          WHERE m.user_id = ?
          ORDER BY th.list_id, th.position, th.name`
      ).bind(nutzerId),
      env.DB.prepare(
        `SELECT t.id, t.list_id, t.thema_id, t.text, t.note, t.due, t.done,
                t.position, t.created_at, t.completed_at, t.vorlauf, t.wichtig, l.board_id
           FROM todos t
           JOIN lists l ON l.id = t.list_id
           JOIN board_members m ON m.board_id = l.board_id
          WHERE m.user_id = ?`
      ).bind(nutzerId),
      env.DB.prepare(
        `SELECT u.id, u.todo_id, u.text, u.done, u.erledigt_am, l.board_id
           FROM unterpunkte u
           JOIN todos t ON t.id = u.todo_id
           JOIN lists l ON l.id = t.list_id
           JOIN board_members m ON m.board_id = l.board_id
          WHERE m.user_id = ?
          ORDER BY u.todo_id, u.position`
      ).bind(nutzerId),
    ]);

    // Farbe des Initialen-Kreises im Konto (seit 20.12.2026), gleichzeitig. Eigene Abfrage
    // statt im batch oder in der Sitzungsabfrage: fehlt die Spalte noch (Migration nicht
    // eingespielt), bleibt die Farbe automatisch, und nichts anderes bricht.
    const farbeAbfrage = env.DB.prepare("SELECT avatar_farbe FROM users WHERE id = ?")
      .bind(nutzerId).first().catch(() => null);

    const [[zaehlung, bereiche, themen, todos, unterpunkte], farbZeile] =
      await Promise.all([inhalt, farbeAbfrage]);
    const avatarFarbe = farbZeile && farbZeile.avatar_farbe != null ? farbZeile.avatar_farbe : null;

    const mitglieder = {};
    for (const r of zaehlung.results) mitglieder[r.board_id] = r.n;

    // Leere Huelle je Liste, damit auch eine Liste ohne Bereiche auftaucht.
    const daten = {};
    for (const b of listen) daten[b.id] = { categories: [], themen: [], todos: [], unterpunkte: [] };
    for (const l of bereiche.results) {
      (daten[l.board_id] || (daten[l.board_id] = { categories: [], themen: [], todos: [] }))
        .categories.push(bereichAus(l));
    }
    for (const th of themen.results) {
      const eimer = daten[th.board_id];
      if (!eimer) continue;
      eimer.themen.push(themaAus(th));
    }
    for (const t of todos.results) {
      const eimer = daten[t.board_id];
      if (!eimer) continue;
      eimer.todos.push(todoAus(t));
    }
    for (const u of unterpunkte.results) {
      const eimer = daten[u.board_id];
      if (!eimer) continue;
      eimer.unterpunkte.push(unterpunktAus(u));
    }

    return json({
      // Optik: die App blendet den Verwaltungs-Zugang ein oder aus.
      // /api/admin/* prueft selbst nochmal.
      admin: nutzer.role === "admin",
      email: nutzer.email,
      name: nutzer.name,
      farbe: avatarFarbe,                    // Nummer in AVATAR_FARBEN (avatar.js) oder null = automatisch
      nutzerId: nutzerId,
      neuesKonto: neuesKonto || undefined,
      // Reine Metadaten je Liste; der Inhalt steht in daten[id].
      listen: listen.map(b => ({
        id: b.id,
        name: b.name,
        rolle: b.role,                       // 'owner' | 'member'
        istEigen: b.role === "owner",
        besitzerName: b.owner_name || "",
        // Nur beim owner: der Teilen-Token (Klartext) und die Zahl der Geteilten.
        geteilt: b.role === "owner" ? !!b.share_token : undefined,
        token: b.role === "owner" ? (b.share_token || null) : undefined,
        mitglieder: b.role === "owner" ? (mitglieder[b.id] || 0) : undefined,
        // Auf diesem Stand beruht der Inhalt - die App schickt ihn beim
        // Speichern zurueck (siehe onRequestPut).
        stand: b.stand || 0,
      })),
      daten,
    },
    200,
    // Beilaeufig das Sitzungs-Cookie auf die ganze Domain umstellen, damit
    // andere Subdomains (Tageswerte) dieselbe Anmeldung sehen. Passiert genau hier, weil
    // die App diesen Endpunkt beim Start ohnehin immer aufruft - so merkt
    // niemand etwas vom Umstieg. Kein Datenbankzugriff, kein Neuanmelden.
    umstiegAufDomainCookie(request));
  } catch (e) {
    return json({ error: "Datenbankfehler beim Lesen" }, 500);
  }
}

export async function onRequestPut({ request, env }) {
  const { nutzerId, fehler } = await nutzerOderFehler(request, env);
  if (fehler) return fehler;

  let zustand;
  try {
    zustand = await request.json();
  } catch (e) {
    return json({ error: "Ungueltiges JSON" }, 400);
  }

  const boardId = zustand && zustand.boardId;
  if (typeof boardId !== "string" || !boardId) {
    return json({ error: "Keine Liste angegeben" }, 400);
  }
  // themen ist optional (aeltere Clients kennen es nicht) - fehlt es, als leer
  // behandeln, statt die ganze Liste abzulehnen.
  const themen = Array.isArray(zustand.themen) ? zustand.themen : [];
  // unterpunkte ist optional (aeltere Clients kennen es nicht) - fehlt es,
  // als leer behandeln, wie bei themen.
  const unterpunkte = Array.isArray(zustand.unterpunkte) ? zustand.unterpunkte : [];
  if (!Array.isArray(zustand.categories) || !Array.isArray(zustand.todos)) {
    return json({ error: "Ungueltige Datenstruktur" }, 400);
  }
  if (zustand.categories.some(c => !c || typeof c.id !== "string" || typeof c.name !== "string"
                     || (c.farbe != null && !FARBEN_ERLAUBT.has(c.farbe))
                     || !rahmenOk(c.promptVor) || !rahmenOk(c.promptNach))) {
    return json({ error: "Ungueltiger Bereich" }, 400);
  }
  if (themen.some(th => !th || typeof th.id !== "string" || typeof th.name !== "string"
                     || typeof th.categoryId !== "string"
                     || !rahmenOk(th.promptVor) || !rahmenOk(th.promptNach))) {
    return json({ error: "Ungueltiges Ueber-Thema" }, 400);
  }
  if (zustand.todos.some(t => !t || typeof t.id !== "string" || typeof t.text !== "string"
                     || !vorlaufOk(t.vorlauf) || !textOk(t.note) || !zeitOk(t.due)
                     || !zeitOk(t.createdAt) || !zeitOk(t.completedAt))) {
    return json({ error: "Ungueltiges ToDo" }, 400);
  }
  if (unterpunkte.some(u => !u || typeof u.id !== "string" || typeof u.text !== "string"
                     || typeof u.todoId !== "string" || !zeitOk(u.erledigtAm))) {
    return json({ error: "Ungueltiger Unterpunkt" }, 400);
  }

  // Darf der Nutzer diese Liste bearbeiten? owner und member ja, sonst nicht.
  const rolle = await rolleIn(env, boardId, nutzerId);
  if (!rolle) return json({ error: "Kein Zugriff auf diese Liste" }, 403);

  // Beruht die Aenderung auf einem veralteten Stand, nicht ueberschreiben,
  // sondern den aktuellen Inhalt zurueckgeben - die App mischt und speichert
  // erneut. Erst NACH der Zugriffspruefung, sonst laese hier jeder fremde Listen.
  let standJetzt;
  try {
    const zeile = await env.DB.prepare("SELECT stand FROM boards WHERE id = ?").bind(boardId).first();
    standJetzt = (zeile && zeile.stand) || 0;
    if (typeof zustand.stand === "number" && zustand.stand !== standJetzt) {
      return json({
        error: "Die Liste wurde inzwischen auf einem anderen Gerät geändert.",
        konflikt: true,
        stand: standJetzt,
        inhalt: await inhaltDerListe(env, boardId),
      }, 409);
    }
  } catch (e) {
    return json({ error: "Datenbankfehler beim Lesen" }, 500);
  }

  // Eine App-Version aus dem Cache kennt "wichtig" noch nicht und schickt das
  // Feld gar nicht mit - dann bleibt der gespeicherte Wert stehen.
  let wichtigBisher;
  try {
    const alt = await env.DB.prepare(
      "SELECT t.id FROM todos t JOIN lists l ON l.id = t.list_id WHERE l.board_id = ? AND t.wichtig = 1"
    ).bind(boardId).all();
    wichtigBisher = new Set(alt.results.map(z => z.id));
  } catch (e) {
    return json({ error: "Datenbankfehler beim Lesen" }, 500);
  }

  // Nur DIESE Liste ersetzen. batch() laeuft als eine Transaktion - entweder
  // steht am Ende alles drin oder nichts. Kindtabellen ausdruecklich zuerst,
  // nicht auf ON DELETE CASCADE verlassen (haengt an PRAGMA foreign_keys).
  // Reihenfolge: unterpunkte (haengt an todos), dann todos (haengt an lists
  // und themen), dann themen (haengt an lists), dann lists.
  const anweisungen = [
    env.DB.prepare(
      "DELETE FROM unterpunkte WHERE todo_id IN (SELECT id FROM todos WHERE list_id IN (SELECT id FROM lists WHERE board_id = ?))"
    ).bind(boardId),
    env.DB.prepare(
      "DELETE FROM todos WHERE list_id IN (SELECT id FROM lists WHERE board_id = ?)"
    ).bind(boardId),
    env.DB.prepare(
      "DELETE FROM themen WHERE list_id IN (SELECT id FROM lists WHERE board_id = ?)"
    ).bind(boardId),
    env.DB.prepare("DELETE FROM lists WHERE board_id = ?").bind(boardId),
  ];

  // Die Reihenfolge der Spalten steckt im Array-Index, nicht in den Daten.
  const bekannt = new Set(zustand.categories.map(c => c.id));
  zustand.categories.forEach((c, i) => {
    anweisungen.push(
      env.DB.prepare(
        "INSERT INTO lists (id, board_id, name, position, farbe, prompt_vor, prompt_nach) VALUES (?, ?, ?, ?, ?, ?, ?)"
      ).bind(c.id, boardId, c.name, i, c.farbe || null, c.promptVor || null, c.promptNach || null)
    );
  });

  // Ueber-Themen: nur die zu einem bekannten Bereich, sonst schluege der
  // (fehlende, aber im Code gewahrte) Bezug fehl. themaZuBereich merkt sich,
  // in welchem Bereich ein Thema liegt - damit ein ToDo gleich nur dann sein
  // thema_id behaelt, wenn das Thema wirklich in SEINEM Bereich sitzt.
  // position ist der Index innerhalb des Bereichs (pro Bereich neu gezaehlt).
  const themaZuBereich = new Map();
  const themaZaehler = {};
  for (const th of themen) {
    if (!bekannt.has(th.categoryId)) continue;
    const pos = (themaZaehler[th.categoryId] = (themaZaehler[th.categoryId] ?? -1) + 1);
    themaZuBereich.set(th.id, th.categoryId);
    anweisungen.push(
      env.DB.prepare(
        "INSERT INTO themen (id, list_id, name, position, prompt_vor, prompt_nach) VALUES (?, ?, ?, ?, ?, ?)"
      ).bind(th.id, th.categoryId, th.name, pos, th.promptVor || null, th.promptNach || null)
    );
  }

  // ToDos ohne zugehoerigen Bereich wuerden am Fremdschluessel scheitern und
  // die ganze Transaktion kippen. Sie sind ohnehin unsichtbar - also raus.
  // thema_id nur behalten, wenn das Thema existiert UND im selben Bereich liegt;
  // sonst NULL (ToDo bleibt erhalten und rutscht frei in den Bereich).
  const bekannteTodos = new Set();
  for (const t of zustand.todos) {
    if (!bekannt.has(t.categoryId)) continue;
    bekannteTodos.add(t.id);
    const themaId = themaZuBereich.get(t.themaId) === t.categoryId ? t.themaId : null;
    anweisungen.push(
      env.DB.prepare(
        `INSERT INTO todos
           (id, list_id, thema_id, text, note, due, done, position, created_at, completed_at, vorlauf, wichtig)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        t.id,
        t.categoryId,
        themaId,
        t.text,
        t.note ?? null,
        t.due ?? null,
        t.done ? 1 : 0,
        typeof t.order === "number" ? t.order : null,
        t.createdAt || new Date().toISOString(),
        t.completedAt ?? null,
        t.vorlauf ?? null,
        (t.wichtig === undefined ? wichtigBisher.has(t.id) : !!t.wichtig) ? 1 : 0
      )
    );
  }

  // Unterpunkte: nur die zu einem bekannten ToDo, sonst schluege der
  // Fremdschluessel fehl. position ist der Index innerhalb des ToDos (pro
  // ToDo neu gezaehlt), gleiches Prinzip wie themaZaehler oben.
  const unterpunktZaehler = {};
  for (const u of unterpunkte) {
    if (!bekannteTodos.has(u.todoId)) continue;
    const pos = (unterpunktZaehler[u.todoId] = (unterpunktZaehler[u.todoId] ?? -1) + 1);
    anweisungen.push(
      env.DB.prepare(
        "INSERT INTO unterpunkte (id, todo_id, text, done, position, erledigt_am) VALUES (?, ?, ?, ?, ?, ?)"
      ).bind(u.id, u.todoId, u.text, u.done ? 1 : 0, pos, u.done ? (u.erledigtAm || null) : null)
    );
  }

  // Im selben Durchgang hochzaehlen: entweder neuer Inhalt UND neuer Stand,
  // oder keins von beiden.
  anweisungen.push(env.DB.prepare("UPDATE boards SET stand = stand + 1 WHERE id = ?").bind(boardId));

  try {
    await env.DB.batch(anweisungen);
  } catch (e) {
    return json({ error: "Datenbankfehler beim Speichern" }, 500);
  }

  return json({ ok: true, stand: standJetzt + 1 });
}
