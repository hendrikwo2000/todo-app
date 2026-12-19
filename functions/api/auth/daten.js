/**
 * Eigene Daten loeschen, Konto behalten (seit 20.12.2026).
 *
 * Wie api/auth/account.js verlangt das die eigene Mailadresse als Bestaetigung -
 * gegen einen unbedachten Klick, nicht gegen Fremde (dafuer sorgt die Sitzung).
 * Danach ist das Konto leer wie ein neues; was alles dazugehoert, steht bei
 * loescheDaten in _lib/loeschen.js. Keine Mail: wer es selbst ausloest, weiss es.
 * Auch Admins duerfen das - an Rolle und Zugang aendert sich nichts, es gibt
 * also kein Aussperr-Risiko wie beim Konto loeschen.
 */

import { mitCookies } from "../../_lib/session.js";
import { nutzerOderFehler } from "../../_lib/zugang.js";
import { loescheDaten } from "../../_lib/loeschen.js";

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: mitCookies({
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    }, []),
  });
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
    await loescheDaten(env, nutzer);
  } catch (e) {
    return json({ error: "Datenbankfehler" }, 500);
  }
  return json({ ok: true });
}
