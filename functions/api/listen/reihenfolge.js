/**
 * Reihenfolge der Listen im Umschalter speichern (seit 12.12.2026, Listenwahl am Titel).
 * Die Reihenfolge ist pro Person: board_members.position. Wer eine Liste teilt, sortiert
 * sie bei sich anders als die andere Person - das ist gewollt.
 *
 * Body: { ids: ["<listen-id>", ...] } - die Listen in der neuen Reihenfolge. Fremde oder
 * unbekannte Ids werden ignoriert; Listen, die der Nutzer hat, aber nicht nennt, rutschen
 * hinten dran (in ihrer bisherigen Reihenfolge), damit nichts durcheinandergerät.
 */

import { json } from "../../_lib/listen.js";
import { nutzerOderFehler } from "../../_lib/zugang.js";

export async function onRequestPost({ request, env }) {
  const { nutzer, fehler } = await nutzerOderFehler(request, env);
  if (fehler) return fehler;

  let body;
  try { body = await request.json(); } catch (e) { return json({ error: "Ungueltiges JSON" }, 400); }
  const ids = body && Array.isArray(body.ids) ? body.ids : null;
  if (!ids || ids.length > 100 || ids.some(i => typeof i !== "string")) {
    return json({ error: "Reihenfolge fehlt" }, 400);
  }

  const meine = await env.DB.prepare(
    "SELECT board_id FROM board_members WHERE user_id = ? ORDER BY position"
  ).bind(nutzer.id).all();
  const vorhanden = meine.results.map(r => r.board_id);
  const erlaubt = new Set(vorhanden);

  const neu = [];
  for (const id of ids) if (erlaubt.has(id) && !neu.includes(id)) neu.push(id);
  for (const id of vorhanden) if (!neu.includes(id)) neu.push(id);

  await env.DB.batch(neu.map((id, i) =>
    env.DB.prepare("UPDATE board_members SET position = ? WHERE board_id = ? AND user_id = ?")
      .bind(i, id, nutzer.id)
  ));
  return json({ ok: true });
}
