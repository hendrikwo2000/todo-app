/**
 * Eigenes Konto: DELETE loescht es, PATCH aendert den Anzeigenamen und/oder die Farbe des
 * Initialen-Kreises (seit 20.12.2026).
 *
 * Eigenes Konto loeschen.
 *
 * Verlangt die eigene Mailadresse als Bestaetigung im Anfragekoerper. Das ist
 * nicht Sicherheit gegen Fremde - dafuer sorgt die Sitzung - sondern gegen
 * einen unbedachten Klick: der Vorgang loescht alle ToDos unwiderruflich.
 */

import { loescheAlleKontenCookies, cookiesNachAbmelden, mitCookies } from "../../_lib/session.js";
import { nutzerOderFehler } from "../../_lib/zugang.js";
import { loescheKonto, istLetzterAdmin, meldeLoeschung } from "../../_lib/loeschen.js";

function json(body, status = 200, cookies = []) {
  return new Response(JSON.stringify(body), {
    status,
    headers: mitCookies({
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    }, cookies),
  });
}

// Anzeigename aendern. Er steht in der Verwaltung, in der Kontenauswahl und in geteilten Listen;
// angemeldet wird nur ueber die Mailadresse, die Aenderung ist also folgenlos fuer den Zugang.
// Gleiche Grenze wie beim Eintragen (waitlist.js).
const MAX_NAME = 80;
// So viele Farben hat die Palette AVATAR_FARBEN in avatar.js (die Oberflaeche und dieser Server muessen zusammenpassen).
const AVATAR_FARBEN_ANZAHL = 9;

export async function onRequestPatch({ request, env }) {
  if (!env.DB) return json({ error: "D1-Bindung DB fehlt im Pages-Projekt" }, 500);

  const { nutzer, fehler } = await nutzerOderFehler(request, env);
  if (fehler) return fehler;

  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ error: "Ungueltiges JSON" }, 400);
  }

  if (!body || typeof body !== "object") return json({ error: "Ungueltiges JSON" }, 400);

  // Farbe des Initialen-Kreises (seit 20.12.2026): Nummer 0 bis 8 aus AVATAR_FARBEN (avatar.js),
  // null = wieder automatisch (nach der Konto-Nummer). Allein oder zusammen mit dem Namen.
  if ("farbe" in body) {
    const f = body.farbe;
    const gueltig = f === null || (Number.isInteger(f) && f >= 0 && f < AVATAR_FARBEN_ANZAHL);
    if (!gueltig) return json({ error: "Diese Farbe gibt es nicht." }, 400);
    try {
      await env.DB.prepare("UPDATE users SET avatar_farbe = ? WHERE id = ?").bind(f, nutzer.id).run();
    } catch (e) {
      return json({ error: "Datenbankfehler" }, 500);
    }
    if (!("name" in body)) return json({ farbe: f });
  }

  // Steuerzeichen und mehrfache Leerzeichen raus, dann kuerzen - der Name erscheint in Mails und Listen.
  const name = String(body?.name ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  if (!name) return json({ error: "Bitte einen Namen angeben." }, 400);
  if (name.length > MAX_NAME) return json({ error: "Der Name ist zu lang." }, 400);

  try {
    await env.DB.prepare("UPDATE users SET name = ? WHERE id = ?").bind(name, nutzer.id).run();
  } catch (e) {
    return json({ error: "Datenbankfehler" }, 500);
  }
  return json({ name, ...("farbe" in body ? { farbe: body.farbe } : {}) });
}

export async function onRequestDelete({ request, env }) {
  if (!env.DB) return json({ error: "D1-Bindung DB fehlt im Pages-Projekt" }, 500);

  const { nutzer, fehler } = await nutzerOderFehler(request, env);
  if (fehler) return fehler;

  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ error: "Ungueltiges JSON" }, 400);
  }

  const bestaetigung = String(body?.email || "").trim().toLowerCase();
  if (bestaetigung !== nutzer.email.toLowerCase()) {
    return json({ error: "Die Adresse stimmt nicht mit deinem Konto überein." }, 400);
  }

  try {
    if (await istLetzterAdmin(env, nutzer)) {
      return json({
        error: "Du bist der einzige Admin. Mach erst jemand anderen zum Admin.",
      }, 409);
    }
    await loescheKonto(env, nutzer);
  } catch (e) {
    return json({ error: "Datenbankfehler" }, 500);
  }

  // Nach dem Loeschen - ein Fehler beim Mailversand darf den Vorgang nicht
  // ruecknehmen, das Konto ist ohnehin weg.
  await meldeLoeschung(env, nutzer, false);

  // Die Sitzungen des Kontos sind mit ihm weg. Waren im Browser weitere
  // Konten angemeldet, bleiben die - frueher entwertete das Loeschen immer das
  // erste Cookie, egal welches Konto weg war.
  let cookies, rest = [];
  try {
    ({ cookies, rest } = await cookiesNachAbmelden(request, env));
  } catch (e) {
    cookies = loescheAlleKontenCookies(request);
  }
  return json({
    ok: true,
    uebrig: rest.length,
    naechstes: rest.length ? rest[0].nutzer.id : null,
  }, 200, cookies);
}
