/**
 * Push-Abo eines Geraets speichern (oder erneuern).
 *
 * Body: die PushSubscription des Browsers, roh weitergereicht:
 * { endpoint, keys: { p256dh, auth } }. endpoint ist pro Geraet/Browser
 * eindeutig - meldet sich dasselbe Geraet erneut (z. B. nach Neuinstallation),
 * wird die bestehende Zeile ersetzt statt verdoppelt. Mit `nurFehlende: true`
 * bleibt eine bestehende Zeile unangetastet (app.js, trageAboNach).
 */

import { json } from "../../_lib/listen.js";
import { nutzerOderFehler } from "../../_lib/zugang.js";

// An diese Adresse schickt der Server spaeter selbst Anfragen (pruefen.js), sie
// kommt aber vom Geraet. Deshalb nur https ohne Zugangsdaten und Sonderport -
// so sehen die Adressen aller Push-Dienste (Google, Apple, Mozilla, Microsoft) aus.
function zieladresseOk(endpoint) {
  if (typeof endpoint !== "string" || endpoint.length > 2000) return false;
  try {
    const u = new URL(endpoint);
    return u.protocol === "https:" && !u.port && !u.username && !u.password;
  } catch (e) {
    return false;
  }
}

function schluesselOk(wert) {
  return typeof wert === "string" && /^[A-Za-z0-9_\-+/=]{1,200}$/.test(wert);
}

export async function onRequestPost({ request, env }) {
  const { nutzerId, fehler } = await nutzerOderFehler(request, env);
  if (fehler) return fehler;

  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ error: "Ungueltiges JSON" }, 400);
  }

  const endpoint = body && body.endpoint;
  const keys = body && body.keys;
  if (!zieladresseOk(endpoint) || !keys || !schluesselOk(keys.p256dh) || !schluesselOk(keys.auth)) {
    return json({ error: "Ungueltiges Push-Abo" }, 400);
  }

  try {
    await env.DB.prepare(
      `INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(endpoint) DO ${body.nurFehlende === true ? "NOTHING" : `UPDATE SET
         user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth`}`
    ).bind(nutzerId, endpoint, keys.p256dh, keys.auth).run();
  } catch (e) {
    return json({ error: "Datenbankfehler beim Speichern" }, 500);
  }

  return json({ ok: true });
}
