// Prueft Anmeldung, Zugriffsrechte und Speichern der Server-Seite.
// Aufruf im Ordner ToDo/web, dauert ein paar Sekunden:   node tests/pruefen.mjs
// Kein Server, kein Netz, keine Bibliothek: die Functions laufen direkt gegen
// eine Datenbank im Arbeitsspeicher (d1.mjs), Mails landen in `post`.
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { neueDatenbank } from "./d1.mjs";
import { hashHex } from "../functions/_lib/session.js";

const URSPRUNG = "http://127.0.0.1";
const WURZEL = new URL("../functions/api/", import.meta.url);
const WEGE = readdirSync(WURZEL, { recursive: true }).map(d => d.replaceAll("\\", "/"))
  .filter(d => d.endsWith(".js"));
const MODULE = new Map(await Promise.all(WEGE.map(async d =>
  ["/api/" + d.replace(/(\/index)?\.js$/, ""), await import(new URL(d, WURZEL))])));

let post = [];
globalThis.fetch = async (url, o) => {
  if (String(url) !== "https://api.resend.com/emails") throw new Error("Kein Netz im Test: " + url);
  post.push(JSON.parse(o.body));
  return new Response("{}");
};

// Drei Konten: 1 = Admin, 2 = Anna, 3 = Ben. 4 = gesperrt. Anna hat die Liste
// "a" mit einem ToDo, Ben die Liste "b".
async function welt() {
  post = [];
  const DB = neueDatenbank();
  const env = { DB, RESEND_KEY: "test", PUSH_CRON_SECRET: "geheim", VAPID_PUBLIC_KEY: "x", VAPID_PRIVATE_KEY: "x" };
  for (const [id, name, rolle, zugang] of [[1, "chef", "admin", 1], [2, "anna", "user", 1], [3, "ben", "user", 1], [4, "gesperrt", "user", 0]]) {
    DB.schreib("INSERT INTO users (id, email, name, role, todo_zugang) VALUES (?, ?, ?, ?, ?)", id, name + "@example.com", name, rolle, zugang);
    await sitzung(DB, id, name);
  }
  for (const [liste, nutzer] of [["a", 2], ["b", 3]]) {
    DB.schreib("INSERT INTO boards (id, owner_id, name) VALUES (?, ?, 'Liste')", liste, nutzer);
    DB.schreib("INSERT INTO board_members (board_id, user_id, role) VALUES (?, ?, 'owner')", liste, nutzer);
    DB.schreib("INSERT INTO lists (id, board_id, name) VALUES (?, ?, 'Bereich')", "ber-" + liste, liste);
    DB.schreib("INSERT INTO todos (id, list_id, text, created_at) VALUES (?, ?, 'Geheim', '2026-01-01')", "todo-" + liste, "ber-" + liste);
  }
  const ruf = async (methode, weg, { als, body, kopf = {} } = {}) => {
    const url = new URL(weg, URSPRUNG);
    const f = MODULE.get(url.pathname)["onRequest" + methode[0] + methode.slice(1).toLowerCase()];
    const request = new Request(url, {
      method: methode,
      headers: { ...(als ? { Cookie: "todo_session=" + als } : {}), ...kopf },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const res = await f({ request, env });
    const text = await res.text();
    let d = null;
    try { d = JSON.parse(text); } catch (e) { /* Weiterleitung */ }
    return { status: res.status, d, ziel: res.headers.get("Location"), cookies: res.headers.getSetCookie() };
  };
  return { DB, env, ruf };
}

async function sitzung(DB, nutzer, token) {
  DB.schreib("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, datetime('now', '+1 day'))", await hashHex(token), nutzer);
}
async function anmeldecode(DB, email, code, token, frist = "+10 minutes") {
  DB.schreib("INSERT INTO login_codes (email, code_hash, token_hash, expires_at) VALUES (?, ?, ?, datetime('now', ?))",
    email, await hashHex(code), await hashHex(token), frist);
}
const inhalt = (liste, mehr = {}) => ({
  boardId: liste, themen: [], unterpunkte: [],
  categories: [{ id: "ber-" + liste, name: "Bereich" }],
  todos: [{ id: "todo-" + liste, categoryId: "ber-" + liste, text: "Neu", done: false, createdAt: "2026-01-01" }],
  ...mehr,
});
const heute = new Date().toISOString().slice(0, 10);

// ---------------------------------------------------------------- Anmeldung

// Wege, die ohne Anmeldung antworten duerfen. Ein NEUER Endpunkt faellt hier
// durch, bis er entweder geschuetzt oder bewusst eingetragen ist.
const OFFEN = new Set([
  "/api/waitlist", "/api/admin/genehmigen", "/api/push/pruefen",
  "/api/auth/konten", "/api/auth/link", "/api/auth/logout", "/api/auth/request-code",
  "/api/auth/status", "/api/auth/verify-code",
]);

for (const [weg, modul] of MODULE) {
  if (OFFEN.has(weg)) continue;
  for (const name of Object.keys(modul).filter(n => n.startsWith("onRequest"))) {
    const methode = name.slice(9).toUpperCase();
    test(`Geschuetzt: ${methode} ${weg}`, async () => {
      const { ruf } = await welt();
      const body = methode === "GET" ? undefined : {};
      for (const [wer, als] of [["ohne Anmeldung", undefined], ["falsches Token", "erfunden"], ["gesperrt", "gesperrt"]]) {
        const r = await ruf(methode, weg, { als, body });
        const abgewiesen = [401, 403, 404].includes(r.status)
          || (weg.startsWith("/api/google/") && r.status === 302 && !r.ziel.includes("accounts.google.com"));
        assert.ok(abgewiesen, `${wer}: Status ${r.status}, Ziel ${r.ziel}`);
      }
    });
  }
}

test("Anmelden per Code: einmal gueltig, Sitzung funktioniert", async () => {
  const { ruf, DB } = await welt();
  assert.equal((await ruf("POST", "/api/auth/request-code", { body: { email: "anna@example.com" } })).status, 200);
  const code = post[0].text.match(/eingeben: (\d{6})/)[1];
  const body = { email: "anna@example.com", code };
  const r = await ruf("POST", "/api/auth/verify-code", { body });
  assert.equal(r.status, 200);
  assert.match(r.cookies[0], /HttpOnly.*SameSite=Lax/);
  const token = r.cookies[0].match(/^todo_session=([^;]+)/)[1];
  assert.equal((await ruf("GET", "/api/todos", { als: token })).d.nutzerId, 2);
  assert.equal(DB.lies("SELECT 1 FROM sessions WHERE token_hash = ?", token).length, 0, "Token liegt im Klartext in der Datenbank");
  assert.equal((await ruf("POST", "/api/auth/verify-code", { body })).status, 401);
});

test("Anmelden per Link: einmal gueltig, abgelaufen geht nicht", async () => {
  const { ruf, DB } = await welt();
  await anmeldecode(DB, "anna@example.com", "111111", "frisch");
  await anmeldecode(DB, "anna@example.com", "222222", "alt", "-1 minutes");
  const r = await ruf("GET", "/api/auth/link?t=frisch");
  assert.equal(r.ziel, "/");
  assert.equal(r.cookies.length, 1);
  assert.equal((await ruf("GET", "/api/auth/link?t=frisch")).ziel, "/?login=abgelaufen");
  assert.equal((await ruf("GET", "/api/auth/link?t=alt")).ziel, "/?login=abgelaufen");
});

test("Code: nach fuenf falschen Versuchen ist Schluss, auch gleichzeitig", async () => {
  const { ruf, DB } = await welt();
  await anmeldecode(DB, "anna@example.com", "123456", "t");
  const falsch = { email: "anna@example.com", code: "000000" };
  await Promise.all(Array.from({ length: 8 }, () => ruf("POST", "/api/auth/verify-code", { body: falsch })));
  assert.equal(DB.lies("SELECT attempts FROM login_codes")[0].attempts, 5);
  assert.equal((await ruf("POST", "/api/auth/verify-code", { body: { ...falsch, code: "123456" } })).status, 401);
});

test("Gesperrt bleibt gesperrt: Code, Link und Warteliste schalten nicht frei", async () => {
  const { ruf, DB } = await welt();
  const email = "gesperrt@example.com";
  await anmeldecode(DB, email, "123456", "t");
  assert.equal((await ruf("POST", "/api/auth/request-code", { body: { email } })).status, 403);
  assert.equal((await ruf("POST", "/api/auth/verify-code", { body: { email, code: "123456" } })).status, 403);
  assert.equal((await ruf("GET", "/api/auth/link?t=t")).ziel, "/?login=gesperrt");
  assert.equal((await ruf("POST", "/api/waitlist", { body: { name: "X", email } })).status, 403);
  assert.equal(DB.lies("SELECT todo_zugang FROM users WHERE id = 4")[0].todo_zugang, 0);
  assert.equal(post.length, 0);
});

test("Unbekannte Adresse bekommt keine Mail", async () => {
  const { ruf } = await welt();
  assert.equal((await ruf("POST", "/api/auth/request-code", { body: { email: "fremd@example.com" } })).status, 404);
  assert.equal(post.length, 0);
});

test("Andere Geraete abmelden: nur dieses bleibt, fremde Konten unberuehrt", async () => {
  const { ruf, DB } = await welt();
  await sitzung(DB, 2, "anna-handy");
  await anmeldecode(DB, "anna@example.com", "123456", "alter-link");
  for (const [n, e] of [[2, "hier"], [2, "handy"], [3, "ben"]]) {
    DB.schreib("INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth) VALUES (?, ?, 'p', 'a')", n, e);
  }
  const r = await ruf("POST", "/api/auth/andere-abmelden", { als: "anna", body: { endpoint: "hier" } });
  assert.deepEqual([r.status, r.d.abgemeldet], [200, 1]);
  assert.equal((await ruf("GET", "/api/todos", { als: "anna-handy" })).status, 401);
  assert.equal((await ruf("GET", "/api/auth/link?t=alter-link")).ziel, "/?login=abgelaufen");
  assert.equal((await ruf("GET", "/api/todos", { als: "anna" })).status, 200);
  assert.equal((await ruf("GET", "/api/todos", { als: "ben" })).status, 200);
  assert.deepEqual(DB.lies("SELECT endpoint FROM push_subscriptions ORDER BY id").map(z => z.endpoint), ["hier", "ben"]);
});

test("Abmelden beendet die Sitzung auch auf dem Server", async () => {
  const { ruf } = await welt();
  await ruf("POST", "/api/auth/logout", { als: "anna" });
  assert.equal((await ruf("GET", "/api/todos", { als: "anna" })).status, 401);
});

// ------------------------------------------------------------ Zugriffsrechte

test("Fremde Liste: weder lesen noch schreiben noch verwalten", async () => {
  const { ruf, DB } = await welt();
  const r = await ruf("GET", "/api/todos", { als: "ben" });
  assert.deepEqual(Object.keys(r.d.daten), ["b"]);
  assert.equal((await ruf("PUT", "/api/todos", { als: "ben", body: inhalt("a", { stand: 99 }) })).status, 403);
  for (const weg of ["loeschen", "umbenennen", "teilen", "mitglieder", "verlassen"]) {
    const s = (await ruf("POST", "/api/listen/" + weg, { als: "ben", body: { id: "a", name: "X", alle: true } })).status;
    assert.ok([403, 404].includes(s), `${weg}: ${s}`);
  }
  assert.ok([403, 404].includes((await ruf("GET", "/api/listen/mitglieder?id=a", { als: "ben" })).status));
  assert.equal(DB.lies("SELECT text FROM todos WHERE id = 'todo-a'")[0].text, "Geheim");
  assert.equal(DB.lies("SELECT name FROM boards WHERE id = 'a'")[0].name, "Liste");
});

test("Mitglied: darf mitschreiben, aber nicht verwalten; nach dem Entfernen nichts mehr", async () => {
  const { ruf } = await welt();
  const { token } = (await ruf("POST", "/api/listen/teilen", { als: "anna", body: { id: "a" } })).d;
  assert.equal((await ruf("POST", "/api/listen/beitreten", { als: "ben", body: { token } })).status, 200);
  assert.equal((await ruf("PUT", "/api/todos", { als: "ben", body: inhalt("a") })).status, 200);
  const liste = (await ruf("GET", "/api/todos", { als: "ben" })).d.listen.find(l => l.id === "a");
  assert.equal(liste.token, undefined, "Mitglied sieht den Teilen-Link");
  for (const weg of ["loeschen", "umbenennen", "teilen", "mitglieder"]) {
    assert.equal((await ruf("POST", "/api/listen/" + weg, { als: "ben", body: { id: "a", name: "X", alle: true } })).status, 403, weg);
  }
  assert.equal((await ruf("POST", "/api/listen/mitglieder", { als: "anna", body: { id: "a", userId: 3 } })).status, 200);
  assert.equal((await ruf("PUT", "/api/todos", { als: "ben", body: inhalt("a") })).status, 403);
});

test("Verwaltung nur fuer Admins", async () => {
  const { ruf, DB } = await welt();
  assert.equal((await ruf("GET", "/api/admin/waitlist", { als: "chef" })).status, 200);
  assert.equal((await ruf("GET", "/api/admin/waitlist", { als: "anna" })).status, 404);
  for (const body of [{ id: 2, aktion: "rolle", rolle: "admin" }, { id: 3, aktion: "nutzerLoeschen" }, { id: 4, aktion: "todo", todoZugang: true }]) {
    assert.equal((await ruf("POST", "/api/admin/waitlist", { als: "anna", body })).status, 404);
  }
  assert.deepEqual(DB.lies("SELECT role, todo_zugang FROM users ORDER BY id").map(z => z.role + z.todo_zugang), ["admin1", "user1", "user1", "user0"]);
});

test("Fremde Gewohnheiten und Zeiten sind tabu", async () => {
  const { ruf, DB } = await welt();
  DB.schreib("INSERT INTO gewohnheiten (id, user_id, name) VALUES ('g', 2, 'Lesen')");
  DB.schreib("INSERT INTO zeiteintraege (id, user_id, start, ende, datum) VALUES ('z', 2, ?, ?, ?)", heute + " 08:00:00", heute + " 09:00:00", heute);
  const log = { gewohnheitId: "g", datum: heute, heute, menge: 1 };
  assert.equal((await ruf("PUT", "/api/gewohnheiten/log", { als: "ben", body: log })).status, 404);
  assert.equal((await ruf("PUT", "/api/gewohnheiten/log", { als: "anna", body: log })).status, 200);
  assert.equal((await ruf("PUT", "/api/gewohnheiten/reihenfolge", { als: "ben", body: { ids: ["g"] } })).status, 404);
  await ruf("DELETE", "/api/gewohnheiten", { als: "ben", body: { id: "g" } });
  await ruf("DELETE", "/api/zeit/eintrag", { als: "ben", body: { id: "z" } });
  assert.equal((await ruf("PUT", "/api/zeit/eintrag", { als: "ben", body: { id: "z", gekapptOk: true } })).status, 404);
  assert.equal((await ruf("GET", "/api/zeit/eintraege?alle=1", { als: "ben" })).d.eintraege.length, 0);
  assert.equal(DB.lies("SELECT 1 FROM gewohnheiten").length + DB.lies("SELECT 1 FROM zeiteintraege").length, 2);
});

test("Erinnerungen: nur mit Geheimnis, nie an Gesperrte", async () => {
  const { ruf, DB } = await welt();
  DB.schreib("UPDATE todos SET due = '2026-01-01'");
  for (const n of [2, 3]) DB.schreib("INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth) VALUES (?, ?, 'p', 'a')", n, "e" + n);
  DB.schreib("UPDATE users SET todo_zugang = 0 WHERE id = 3");
  assert.equal((await ruf("POST", "/api/push/pruefen?trocken=1")).status, 403);
  const r = await ruf("POST", "/api/push/pruefen?trocken=1", { kopf: { "X-Cron-Secret": "geheim" } });
  assert.deepEqual(r.d.vorschau.map(v => v.userId), [2]);
});

// ---------------------------------------------------------------- Speichern

test("Speichern und Laden: alles kommt unveraendert zurueck", async () => {
  const { ruf, DB } = await welt();
  const body = inhalt("a", {
    stand: 0,
    categories: [{ id: "ber-a", name: "Büro <b>", farbe: "blau", promptVor: "vor" }, { id: "ber-2", name: "Zwei" }],
    themen: [{ id: "th", categoryId: "ber-2", name: "Thema" }],
    todos: [
      { id: "t1", categoryId: "ber-2", themaId: "th", text: "Ümläut 🎯", note: "a\nb", due: "2026-12-31", done: true, order: 3, createdAt: "2026-01-01", completedAt: "2026-01-02", vorlauf: 7 },
      { id: "t2", categoryId: "ber-a", themaId: "th", text: "Falsches Thema", createdAt: "2026-01-01" },
    ],
    unterpunkte: [{ id: "u1", todoId: "t1", text: "Punkt", done: true, erledigtAm: "2026-01-02" }],
  });
  const r = await ruf("PUT", "/api/todos", { als: "anna", body });
  assert.deepEqual([r.status, r.d.stand], [200, 1]);
  const d = (await ruf("GET", "/api/todos", { als: "anna" })).d.daten.a;
  assert.deepEqual(d.categories.map(c => c.name), ["Büro <b>", "Zwei"]);
  const t1 = d.todos.find(t => t.id === "t1");
  for (const feld of ["text", "note", "due", "done", "order", "themaId", "completedAt", "vorlauf"]) assert.equal(t1[feld], body.todos[0][feld], feld);
  assert.equal(d.todos.find(t => t.id === "t2").themaId ?? null, null);
  assert.equal(d.unterpunkte[0].text, "Punkt");
  assert.equal(DB.lies("SELECT text FROM todos WHERE id = 'todo-b'")[0].text, "Geheim", "fremde Liste veraendert");
});

test("Veralteter Stand ueberschreibt nichts und liefert den aktuellen Inhalt", async () => {
  const { ruf, DB } = await welt();
  await ruf("PUT", "/api/todos", { als: "anna", body: inhalt("a", { stand: 0 }) });
  const r = await ruf("PUT", "/api/todos", { als: "anna", body: inhalt("a", { stand: 0, todos: [] }) });
  assert.deepEqual([r.status, r.d.konflikt, r.d.stand, r.d.inhalt.todos.length], [409, true, 1, 1]);
  assert.equal(DB.lies("SELECT 1 FROM todos WHERE id = 'todo-a'").length, 1);
});

test("Ungueltige Daten werden abgelehnt, der Bestand bleibt", async () => {
  const { ruf, DB } = await welt();
  const mit = x => inhalt("a", { todos: [{ ...inhalt("a").todos[0], ...x }] });
  for (const x of [{ text: 5 }, { note: {} }, { due: 5 }, { createdAt: [] }, { completedAt: {} }, { vorlauf: -1 }, { id: null }]) {
    assert.equal((await ruf("PUT", "/api/todos", { als: "anna", body: mit(x) })).status, 400, JSON.stringify(x));
  }
  assert.equal((await ruf("PUT", "/api/todos", { als: "anna", body: { boardId: "a" } })).status, 400);
  // Doppelte ID: scheitert erst mitten im Schreiben - dann darf nichts fehlen.
  const doppelt = inhalt("a"); doppelt.todos.push(doppelt.todos[0]);
  assert.equal((await ruf("PUT", "/api/todos", { als: "anna", body: doppelt })).status, 500);
  assert.equal(DB.lies("SELECT text FROM todos WHERE id = 'todo-a'")[0].text, "Geheim");
});

test("Push-Abo: nur https-Adressen, nurFehlende laesst Bestehendes beim Konto", async () => {
  const { ruf, DB } = await welt();
  const keys = { p256dh: "abc", auth: "def" };
  const abo = (als, endpoint, mehr) => ruf("POST", "/api/push/abonnieren", { als, body: { endpoint, keys, ...mehr } });
  for (const e of ["http://a.example/x", "https://a.example:99/x", "quatsch"]) assert.equal((await abo("anna", e)).status, 400);
  await abo("anna", "https://a.example/x");
  await abo("ben", "https://a.example/x", { nurFehlende: true });
  assert.equal(DB.lies("SELECT user_id FROM push_subscriptions")[0].user_id, 2);
  await abo("ben", "https://a.example/x");
  assert.equal(DB.lies("SELECT user_id FROM push_subscriptions")[0].user_id, 3);
});

test("Namen aus fremder Hand stehen maskiert in den Mails", async () => {
  const { ruf, DB } = await welt();
  const name = 'X<a href="//boese.example">Y</a>';
  assert.equal((await ruf("POST", "/api/waitlist", { body: { name, email: "neu@example.com" } })).status, 200);
  const id = DB.lies("SELECT id FROM waitlist")[0].id;
  assert.equal((await ruf("POST", "/api/admin/waitlist", { als: "chef", body: { id, aktion: "freischalten" } })).status, 200);
  const nutzer = DB.lies("SELECT id FROM users WHERE email = 'neu@example.com'")[0].id;
  assert.equal((await ruf("POST", "/api/admin/waitlist", { als: "chef", body: { id: nutzer, aktion: "nutzerLoeschen" } })).status, 200);
  assert.equal(post.length, 4);
  for (const m of post) {
    assert.ok(!m.html.includes("<a href=\"//boese"), m.subject);
    assert.ok(m.html.includes("X&lt;a"), m.subject);
  }
});

test("Wichtig wird gespeichert, eine alte App ohne das Feld loescht es nicht", async () => {
  const { ruf, DB } = await welt();
  const mit = x => inhalt("a", { todos: [{ ...inhalt("a").todos[0], ...x }] });
  const wert = () => DB.lies("SELECT wichtig FROM todos WHERE id = 'todo-a'")[0].wichtig;
  await ruf("PUT", "/api/todos", { als: "anna", body: mit({ wichtig: true }) });
  assert.equal(wert(), 1);
  await ruf("PUT", "/api/todos", { als: "anna", body: mit({}) });
  assert.equal(wert(), 1);
  const r = await ruf("GET", "/api/todos", { als: "anna" });
  assert.equal(r.d.daten.a.todos[0].wichtig, true);
  await ruf("PUT", "/api/todos", { als: "anna", body: mit({ wichtig: false }) });
  assert.equal(wert(), 0);
});
