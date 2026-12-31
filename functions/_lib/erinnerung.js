/**
 * Offene Gewohnheiten fuer die Abend-Erinnerung (api/push/pruefen.js).
 *
 * Bis Oktober 2026 hatte die eigene Fokus-App dafuer einen zweiten
 * Push-Weg (eigene Abo-Tabelle, eigener cron-job). Benutzt hat ihn niemand
 * (null Abos), und seit der Fusion gibt es nur noch die ToDo-Benachrichtigung.
 * Hendriks Entscheidung (gefragt): die offenen Gewohnheiten stehen NUR im
 * 17-Uhr-Lauf mit drin - morgens waeren alle offen, das waere Rauschen. Die
 * Zahl am App-Icon bleibt die der ToDos.
 *
 * "Offen" heisst wie im Streifen: nochOffen() aus _lib/heute.js. Eine
 * Obergrenze ohne Eintrag ruht und zaehlt nicht mit.
 */

import { status, flammeFuer, flammenEinheit } from "./tag.js";
import { nochOffen, erledigtDieseWoche } from "./heute.js";
import { flammenModusVon } from "./fokus.js";
import { kurzDatum, kuerzen } from "./whatsapp.js";

// Die Pruefung laeuft 3x taeglich (7, 12, 17 Uhr Berliner Zeit, siehe
// BETRIEB.md). Der Abendlauf ist der letzte - ab 15 Uhr, mit Luft fuer einen
// verspaeteten Anpinger. Gegenstueck zu istMorgenlauf() in whatsapp.js.
export function istAbendlauf(jetzt = new Date()) {
  const stunde = Number(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Berlin", hour: "2-digit", hourCycle: "h23" }).format(jetzt)
  );
  return stunde >= 15;
}

/**
 * Je Nutzer MIT Push-Abo: welche Gewohnheiten heute noch offen sind, mit allem,
 * was der Text braucht (Menge, Ziel, Serie). Map user_id -> Liste, nur Nutzer
 * mit mindestens einer offenen Gewohnheit; die Liste ist nach Serie absteigend
 * sortiert (wer am meisten zu verlieren hat, steht oben), dann nach Position.
 *
 * Seit 20.12.2026 (Hendrik: "zu sanft, ich will wissen, was ich genau tun muss,
 * mit Flamme") rechnet das mit der VOLLEN Historie statt nur der laufenden
 * Woche: die Serie (Flamme) braucht sie, genau wie die Gewohnheiten-Endpunkte
 * (api/gewohnheiten/heute.js) - dieselbe Rechnung, dieselbe Zahl wie in der App.
 */
export async function offeneGewohnheitenJeNutzer(env, heute) {
  const nutzer = (await env.DB.prepare(
    `SELECT DISTINCT ps.user_id FROM push_subscriptions ps
       JOIN users u ON u.id = ps.user_id
      WHERE u.todo_zugang = 1`
  ).all()).results;

  const ergebnis = new Map();
  for (const { user_id } of nutzer) {
    const gewohnheiten = (await env.DB.prepare(
      `SELECT id, name, typ, zielmenge, einheit, richtung, rhythmus, wochentage_maske,
              wochenziel, position, created_at
         FROM gewohnheiten WHERE user_id = ? AND archiviert = 0
        ORDER BY position, created_at`
    ).bind(user_id).all()).results;
    if (!gewohnheiten.length) continue;

    const logs = (await env.DB.prepare(
      `SELECT l.gewohnheit_id, l.datum, l.menge, l.ziel_damals
         FROM gewohnheit_logs l
         JOIN gewohnheiten g ON g.id = l.gewohnheit_id
        WHERE g.user_id = ?`
    ).bind(user_id).all()).results;

    const zielVon = {};
    for (const g of gewohnheiten) zielVon[g.id] = g.zielmenge;
    const tageVon = {};
    for (const l of logs) {
      const eimer = tageVon[l.gewohnheit_id] || (tageVon[l.gewohnheit_id] = {});
      // Das Ziel, das beim Loggen galt - wie ueberall.
      eimer[l.datum] = {
        menge: l.menge,
        ziel: l.ziel_damals != null ? l.ziel_damals : zielVon[l.gewohnheit_id],
      };
    }

    const modus = await flammenModusVon(env, user_id);
    const offen = [];
    for (const g of gewohnheiten) {
      const tage = tageVon[g.id] || {};
      if (!nochOffen(g, tage, heute)) continue;

      // Flamme nur aus Tagen mit echtem Eintrag (siehe flammenZahl in tag.js).
      const gruene = new Set();
      for (const [datum, e] of Object.entries(tage)) {
        if (status(g.typ, e.menge, e.ziel, g.richtung) === "erledigt") gruene.add(datum);
      }
      const heutiger = tage[heute];
      offen.push({
        name: g.name,
        typ: g.typ,
        einheit: g.einheit || "",
        menge: heutiger ? Number(heutiger.menge) || 0 : 0,
        ziel: Number(heutiger ? heutiger.ziel : g.zielmenge) || 0,
        wochenziel: g.rhythmus === "x_pro_woche" ? g.wochenziel : null,
        wochenErledigt: g.rhythmus === "x_pro_woche" ? erledigtDieseWoche(g, tage, heute) : null,
        serie: flammeFuer(g, gruene, heute, modus),
        serieEinheit: flammenEinheit(g, modus),
        modus,
      });
    }
    if (offen.length) {
      offen.sort((a, b) => b.serie - a.serie);   // stabil: gleiche Serie bleibt nach Position
      ergebnis.set(user_id, offen);
    }
  }
  return ergebnis;
}

// ---------- Der Text der Benachrichtigung (seit 20.12.2026) ----------
// Hendrik: "zu sanft - ich will genau wissen, was ich tun muss, mit Emojis, mit Flamme".
// Gewaehlt (gefragt): antreibend, mit der ECHTEN Serie aus der App. Aufbau: Titel sagt, worum es geht
// (die Flamme vor allem anderen), der Text nennt die Gewohnheiten mit Rest und Serie, dann die ToDos
// mit Namen (Ueberfaellige "seit dd.mm.") - wie die WhatsApp-Morgenliste - und zum Schluss ein Satz,
// der zur Zaehlweise passt: bei "Reihe" bricht ein Fehltag die Kette, bei "absolut" kostet er nichts
// (siehe tag.js) - dort waere "nicht abreissen lassen" gelogen.
const MAX_TODOS = 5;
const MAX_GEWOHNHEITEN = 4;
const MIN_SERIE = 2;   // eine Flamme erst ab zwei - "1 Tag" ist noch keine Serie

function mehrzahl(n, einzahl, mehr) { return n === 1 ? einzahl : mehr; }

function gewohnheitsZeile(g) {
  let zeile = "🎯 " + kuerzen(g.name);
  if (g.typ === "menge" && g.ziel > 0) {
    const einheit = g.einheit ? " " + g.einheit : "";
    const rest = Math.max(0, g.ziel - g.menge);
    zeile += g.menge > 0 ? `: noch ${rest} von ${g.ziel}${einheit}` : `: noch ${rest}${einheit}`;
  }
  if (g.wochenziel) zeile += ` (Woche ${g.wochenErledigt} von ${g.wochenziel})`;
  if (g.serie >= MIN_SERIE) {
    const einheit = g.serieEinheit === "Wochen" ? "Wochen" : "Tage";
    zeile += ` · 🔥 ${g.serie} ${einheit}` + (g.modus === "reihe" ? " am Stück" : "");
  }
  return zeile;
}

/**
 * todos: [{ text, due }] nach due aufsteigend (Ueberfaellige zuerst);
 * gewohnheiten: Liste aus offeneGewohnheitenJeNutzer (oder leer);
 * heute: "2026-12-20". Liefert { title, body }.
 */
export function baueErinnerung({ todos = [], gewohnheiten = [], heute }) {
  const ueberfaellig = todos.filter(t => t.due < heute).length;
  const flamme = gewohnheiten.filter(g => g.serie >= MIN_SERIE);

  let title;
  if (flamme.length) title = "🔥 Jetzt dranbleiben!";
  else if (ueberfaellig) title = `⏰ ${ueberfaellig} ${mehrzahl(ueberfaellig, "ToDo", "ToDos")} überfällig – jetzt ran!`;
  else if (gewohnheiten.length) title = "💪 Heute noch offen – los!";
  else title = `📋 ${todos.length} ${mehrzahl(todos.length, "ToDo", "ToDos")} heute – erledigen!`;

  const zeilen = [];
  for (const g of gewohnheiten.slice(0, MAX_GEWOHNHEITEN)) zeilen.push(gewohnheitsZeile(g));
  const restG = gewohnheiten.length - MAX_GEWOHNHEITEN;
  if (restG > 0) zeilen.push(`+ ${restG} weitere ${mehrzahl(restG, "Gewohnheit", "Gewohnheiten")}`);

  for (const t of todos.slice(0, MAX_TODOS)) {
    zeilen.push(t.due < heute ? `📋 ${kuerzen(t.text)} (seit ${kurzDatum(t.due)})` : `📋 ${kuerzen(t.text)}`);
  }
  const restT = todos.length - MAX_TODOS;
  if (restT > 0) zeilen.push(`+ ${restT} weitere ${mehrzahl(restT, "ToDo", "ToDos")}`);

  if (flamme.length) {
    zeilen.push(flamme.some(g => g.modus === "reihe")
      ? "🔥 Heute nicht abreißen lassen!"
      : "🔥 Hol dir heute die nächste Flamme!");
  }
  return { title, body: zeilen.join("\n") };
}
