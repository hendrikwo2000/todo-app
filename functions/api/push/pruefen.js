/**
 * Ziel eines externen, zeitgesteuerten Anpingens (z. B. cron-job.org) -
 * KEIN Nutzer-Endpunkt, deshalb keine Sitzung, sondern ein geteiltes
 * Geheimnis im Header. Cloudflare Pages kennt selbst keine Cron Triggers
 * (die gibt es nur fuer eigenstaendige Worker, siehe BETRIEB.md); ein
 * kostenloser externer Anpinger passt ohne zweites Cloudflare-Projekt in den
 * bestehenden Git-Push-Workflow.
 *
 * Prueft je Nutzer MIT mindestens einem Push-Abo, wie viele seiner ToDos
 * (ueber alle Listen, in denen er Mitglied ist) heute faellig oder bereits
 * ueberfaellig und nicht erledigt sind. Bei > 0 geht eine Push-Nachricht an
 * alle seine Geraete, mit der Zahl im Payload - der Service Worker setzt
 * daraus direkt das App-Icon-Badge (siehe sw.js), auch ohne dass die App
 * geoeffnet wird.
 *
 * Ungueltige Abos (Geraet abgemeldet, Browser-Push widerrufen: 404/410 vom
 * Push-Dienst) werden dabei gleich aus der Datenbank entfernt.
 *
 * Zusaetzlich geht beim ersten Lauf des Tages (Berliner Zeit vor 10 Uhr) eine
 * WhatsApp an das Konto in WHATSAPP_NUTZER (E-Mail): mit den NAMEN der
 * faelligen und ueberfaelligen ToDos (gleiche Regel wie oben: nicht erledigt,
 * mit Termin (due), heute oder frueher). Bis 18.10.2026 standen dort auch die
 * roten Google-Termine des Tages; das ist raus, damit keine Google-Daten an
 * CallMeBot gehen (Google-Verifizierung). Ohne WHATSAPP_NUTZER passiert
 * nichts. Ein Fehler dabei stoert den Push nie.
 * ?whatsapp=jetzt erzwingt den Versand auch ausserhalb des Morgenlaufs
 * (braucht dasselbe Geheimnis wie der Rest).
 *
 * Im Abendlauf (ab 15 Uhr Berliner Zeit, also der 17-Uhr-Anpinger) nennt die
 * Nachricht zusaetzlich die heute noch offenen Gewohnheiten - seit der Fusion
 * mit der Fokus-App (Oktober 2026), siehe _lib/erinnerung.js. Die Zahl am
 * App-Icon bleibt die der ToDos; wer nur offene Gewohnheiten hat, bekommt die
 * Meldung mit Badge 0. ?abend=jetzt erzwingt den Abendteil, ?trocken=1 rechnet
 * nur und schickt nichts (Push wie WhatsApp) - beides zum Testen.
 */

import { json } from "../../_lib/listen.js";
import { sendeWebPush } from "../../_lib/webpush.js";
import { baueMorgenNachricht, istMorgenlauf, sendeWhatsapp } from "../../_lib/whatsapp.js";
import { istAbendlauf, offeneGewohnheitenJeNutzer, baueErinnerung } from "../../_lib/erinnerung.js";

// "Heute" bewusst in der Zeitzone Europe/Berlin, nicht UTC - sonst faellt der
// Tageswechsel je nach Sommer-/Winterzeit bis zu zwei Stunden falsch, und ein
// ToDo mit due=heute wuerde rund um Mitternacht mal gezaehlt, mal nicht.
function heuteBerlin() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(new Date());
}

// Gibt zurueck, was passiert ist (steht in der JSON-Antwort fuer cron-job.org).
async function sendeMorgenliste(env, heute, erzwingen) {
  if (!env.WHATSAPP_NUTZER) return "nicht eingerichtet";
  if (!erzwingen && !istMorgenlauf()) return "uebersprungen (nicht der Morgenlauf)";

  // DISTINCT, weil jemand ueber mehrere Wege in derselben Liste stehen kann.
  const faellig = await env.DB.prepare(
    `SELECT DISTINCT t.id, t.text, t.due, t.position
       FROM users u
       JOIN board_members m ON m.user_id = u.id
       JOIN lists l ON l.board_id = m.board_id
       JOIN todos t ON t.list_id = l.id
      WHERE lower(u.email) = lower(?)
        AND t.done = 0 AND t.due IS NOT NULL AND t.due <= ?
      ORDER BY t.due, t.position, t.id`
  ).bind(env.WHATSAPP_NUTZER, heute).all();

  const text = baueMorgenNachricht(faellig.results, heute);
  if (!text) return "nichts faellig";

  await sendeWhatsapp(env, text);
  return `gesendet (${faellig.results.length} ToDos)`;
}

async function pruefeUndSende(env, { erzwingeWhatsapp = false, erzwingeAbend = false, trocken = false } = {}) {
  const heute = heuteBerlin();
  const abend = erzwingeAbend || istAbendlauf();

  // Seit 20.12.2026 die ToDos selbst statt nur ihrer Zahl: die Meldung nennt die Namen (wie die
  // WhatsApp-Morgenliste). DISTINCT, weil mehrere Abos oder Wege in dieselbe Liste dasselbe ToDo
  // mehrfach liefern wuerden. Ueberfaellige zuerst.
  const faellige = await env.DB.prepare(
    `SELECT DISTINCT u.id AS user_id, t.id, t.text, t.due, t.position
       FROM users u
       JOIN push_subscriptions ps ON ps.user_id = u.id
       JOIN board_members m ON m.user_id = u.id
       JOIN lists l ON l.board_id = m.board_id
       JOIN todos t ON t.list_id = l.id
      WHERE u.todo_zugang = 1 AND t.done = 0 AND t.due IS NOT NULL AND t.due <= ?
      ORDER BY u.id, t.due, t.position, t.id`
  ).bind(heute).all();

  const todosVon = new Map();
  for (const z of faellige.results) {
    if (!todosVon.has(z.user_id)) todosVon.set(z.user_id, []);
    todosVon.get(z.user_id).push({ text: z.text, due: z.due });
  }
  // Nur abends - morgens waeren alle Gewohnheiten offen, das waere Rauschen.
  const gewohnheitenVon = abend ? await offeneGewohnheitenJeNutzer(env, heute) : new Map();
  const nutzerIds = new Set([...todosVon.keys(), ...gewohnheitenVon.keys()]);

  let versendet = 0, fehlgeschlagen = 0, entfernt = 0;
  const vorschau = [];

  for (const userId of nutzerIds) {
    const todos = todosVon.get(userId) || [];
    const gewohnheiten = gewohnheitenVon.get(userId) || [];

    const text = baueErinnerung({ todos, gewohnheiten, heute });
    const payload = {
      title: text.title,
      body: text.body,
      // Die Zahl am App-Icon zaehlt nur ToDos (Hendriks Entscheidung) - auch
      // dann, wenn die Meldung nur wegen offener Gewohnheiten kommt.
      badge: todos.length,
      url: "/",
    };
    if (trocken) { vorschau.push({ userId, ...payload }); continue; }

    const abos = await env.DB.prepare(
      "SELECT id, endpoint, p256dh, auth FROM push_subscriptions WHERE user_id = ?"
    ).bind(userId).all();

    for (const abo of abos.results) {
      let ergebnis;
      try {
        ergebnis = await sendeWebPush(env, abo, payload);
      } catch (e) {
        fehlgeschlagen++;
        continue;
      }
      if (ergebnis.ok) {
        versendet++;
      } else if (ergebnis.status === 404 || ergebnis.status === 410) {
        await env.DB.prepare("DELETE FROM push_subscriptions WHERE id = ?").bind(abo.id).run();
        entfernt++;
      } else {
        fehlgeschlagen++;
      }
    }
  }

  let whatsapp;
  if (trocken) {
    whatsapp = "uebersprungen (trocken)";
  } else {
    try {
      whatsapp = await sendeMorgenliste(env, heute, erzwingeWhatsapp);
    } catch (e) {
      whatsapp = "fehlgeschlagen: " + e.message;
    }
  }

  return {
    nutzerBenachrichtigt: nutzerIds.size,
    abendlauf: abend,
    mitOffenenGewohnheiten: gewohnheitenVon.size,
    versendet, fehlgeschlagen, entfernt, whatsapp,
    ...(trocken ? { vorschau } : {}),
  };
}

async function behandeln({ request, env }) {
  if (!env.PUSH_CRON_SECRET) {
    return json({ error: "PUSH_CRON_SECRET fehlt im Pages-Projekt" }, 500);
  }
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) {
    return json({ error: "VAPID-Schluessel fehlen im Pages-Projekt" }, 500);
  }
  const geheimnis = request.headers.get("X-Cron-Secret") || new URL(request.url).searchParams.get("geheimnis");
  if (geheimnis !== env.PUSH_CRON_SECRET) {
    return json({ error: "Nicht erlaubt" }, 403);
  }

  try {
    const parameter = new URL(request.url).searchParams;
    const ergebnis = await pruefeUndSende(env, {
      erzwingeWhatsapp: parameter.get("whatsapp") === "jetzt",
      erzwingeAbend: parameter.get("abend") === "jetzt",
      trocken: parameter.get("trocken") === "1",
    });
    return json({ ok: true, ...ergebnis });
  } catch (e) {
    return json({ error: "Fehler beim Pruefen: " + e.message }, 500);
  }
}

export const onRequestGet = behandeln;
export const onRequestPost = behandeln;
