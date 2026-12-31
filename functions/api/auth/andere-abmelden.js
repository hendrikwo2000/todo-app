/**
 * Dieses Konto auf allen ANDEREN Geraeten und in allen anderen Browsern
 * abmelden (seit 31.12.2026) - fuer den Fall, dass ein Geraet verloren geht.
 * Sitzungen laufen von selbst nie ab (siehe SESSION_ABLAUF_SQL).
 *
 * Mit weg muessen neben den Sitzungen:
 * - offene Anmeldelinks und Codes: sonst meldete ein alter Link aus einer Mail
 *   das Geraet gleich wieder an,
 * - die Push-Abos der anderen Geraete: sonst stuenden dort weiter ToDos auf dem
 *   Sperrbildschirm. `endpoint` ist das Abo dieses Geraets, das bleibt. Ein
 *   anderes Geraet traegt seins nach der naechsten Anmeldung selbst nach
 *   (app.js, trageAboNach).
 */

import { json, liesJson } from "../../_lib/antwort.js";
import { browserSitzungen, hashHex } from "../../_lib/session.js";
import { nutzerOderFehler } from "../../_lib/zugang.js";

export async function onRequestPost({ request, env }) {
  const { nutzer, fehler } = await nutzerOderFehler(request, env);
  if (fehler) return fehler;

  const { body, fehler: leseFehler } = await liesJson(request);
  if (leseFehler) return leseFehler;
  const endpoint = typeof body?.endpoint === "string" ? body.endpoint : "";

  try {
    // Die Sitzung, mit der diese Anfrage kam - sie bleibt.
    const diese = (await browserSitzungen(request, env)).find(s => s.nutzer.id === nutzer.id);
    if (!diese) return json({ error: "Nicht angemeldet" }, 401);

    const [sitzungen] = await env.DB.batch([
      env.DB.prepare("DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?")
        .bind(nutzer.id, await hashHex(diese.token)),
      env.DB.prepare("DELETE FROM login_codes WHERE email = ?").bind(nutzer.email),
      env.DB.prepare("DELETE FROM push_subscriptions WHERE user_id = ? AND endpoint <> ?")
        .bind(nutzer.id, endpoint),
    ]);
    return json({ ok: true, abgemeldet: sitzungen.meta.changes });
  } catch (e) {
    return json({ error: "Datenbankfehler" }, 500);
  }
}
