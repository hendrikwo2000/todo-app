/**
 * Konto samt Daten loeschen - gemeinsam genutzt vom Nutzer selbst
 * (api/auth/account.js) und von der Verwaltung (api/admin/waitlist.js).
 */

import { sendeMail, huelle, absatz, fussnote, maskiere } from "./mail.js";
import { kontoFuer, widerrufe } from "./google.js";

/**
 * Die Anweisungen, die ALLES wegraeumen, was ein Nutzer in der App angelegt hat -
 * gemeinsam fuer "Konto loeschen" (loescheKonto) und "Daten loeschen, Konto
 * behalten" (loescheDaten, seit 20.12.2026). Was dazugehoert: eigene Listen samt
 * Bereichen/ToDos und fremden Zugriffen, meine Mitgliedschaften in fremden
 * Listen, Gewohnheiten samt Verlauf, Timer-Sitzungen, Zeiteintraege und die
 * Fokus-Einstellungen.
 */
function datenAnweisungen(env, nutzer) {
  return [
    // Eigene Listen samt Inhalt und fremden Zugriffen.
    env.DB.prepare(
      "DELETE FROM todos WHERE list_id IN (SELECT id FROM lists WHERE board_id IN (SELECT id FROM boards WHERE owner_id = ?))"
    ).bind(nutzer.id),
    env.DB.prepare(
      "DELETE FROM lists WHERE board_id IN (SELECT id FROM boards WHERE owner_id = ?)"
    ).bind(nutzer.id),
    env.DB.prepare(
      "DELETE FROM board_members WHERE board_id IN (SELECT id FROM boards WHERE owner_id = ?)"
    ).bind(nutzer.id),
    env.DB.prepare("DELETE FROM boards WHERE owner_id = ?").bind(nutzer.id),
    // Meine Mitgliedschaften in fremden Listen loesen (die Listen bleiben).
    env.DB.prepare("DELETE FROM board_members WHERE user_id = ?").bind(nutzer.id),
    // Gewohnheiten und Timer - seit Oktober 2026 Teil dieser App statt der
    // eigenen Fokus-App. Deren alte Tabelle fokus_push_subscriptions ist seit
    // dem 21.11.2026 geloescht, hier gibt es also nichts mehr aufzuraeumen.
    env.DB.prepare(
      "DELETE FROM gewohnheit_logs WHERE gewohnheit_id IN (SELECT id FROM gewohnheiten WHERE user_id = ?)"
    ).bind(nutzer.id),
    env.DB.prepare("DELETE FROM fokus_sitzungen WHERE user_id = ?").bind(nutzer.id),
    env.DB.prepare("DELETE FROM zeiteintraege WHERE user_id = ?").bind(nutzer.id),
    env.DB.prepare("DELETE FROM gewohnheiten WHERE user_id = ?").bind(nutzer.id),
    env.DB.prepare("DELETE FROM fokus_einstellungen WHERE user_id = ?").bind(nutzer.id),
  ];
}

/**
 * Loest die Google-Verbindung: das Token ZUERST bei Google widerrufen (sonst
 * bliebe die Erlaubnis in den Google-Kontoeinstellungen stehen), die Zeile
 * loescht der Aufrufer in seiner Transaktion. Ein gescheiterter Widerruf
 * haelt nichts auf (siehe widerrufe in google.js).
 */
async function widerrufeGoogle(env, nutzer) {
  const konto = await kontoFuer(env, nutzer.id);
  if (konto) await widerrufe(konto.refresh_token);
}

/**
 * Daten loeschen, KONTO BEHALTEN (seit 20.12.2026): Nutzer, Anmeldung (Sitzungen,
 * Codes), Rolle, ToDo-Zugang, Warteliste und die Push-Abos der Geraete bleiben.
 * Weg ist alles, was die Person angelegt hat, und die Google-Verbindung. Das
 * Konto steht danach da wie ein neues: der naechste Abruf (api/todos.js) legt
 * die Standardliste an und meldet "neuesKonto" - die App zeigt dann wieder die
 * Startkarte und die Erst-Tipps.
 *
 * Der Google-KALENDER selbst bleibt unberuehrt; getrennt wird nur die
 * Verknuepfung.
 */
export async function loescheDaten(env, nutzer) {
  await widerrufeGoogle(env, nutzer);
  await env.DB.batch([
    ...datenAnweisungen(env, nutzer),
    env.DB.prepare("DELETE FROM google_konten WHERE user_id = ?").bind(nutzer.id),
  ]);
}

/**
 * Loescht Nutzer, seine Listen (mit Bereichen und ToDos), seine
 * Mitgliedschaften in fremden Listen, Gewohnheiten samt Verlauf,
 * Timer-Sitzungen, Sitzungen und offene Codes in EINER Transaktion.
 *
 * Zwei Seiten der Listen: EIGENE Listen (owner_id = ich) verschwinden ganz,
 * auch fuer alle, mit denen ich sie geteilt hatte - dafuer erst deren
 * ToDos/Bereiche/Mitgliedschaften, dann die Liste. Listen, in die ich nur
 * EINGELADEN war, bleiben bestehen; von denen loese ich nur meine eigene
 * Mitgliedschaft.
 *
 * Die Kindtabellen werden ausdruecklich zuerst geleert, statt sich auf
 * ON DELETE CASCADE zu verlassen: ob SQLite das ausfuehrt, haengt an
 * PRAGMA foreign_keys, und darauf will ich mich nicht verlassen.
 *
 * Der Wartelisten-Eintrag faellt bewusst mit weg. Bliebe er stehen, waere
 * die Person in der Schwebe: kein Konto, aber "steht schon auf der Liste" -
 * sie koennte sich also nie wieder bewerben.
 */
export async function loescheKonto(env, nutzer) {
  // Die Erlaubnis bei Google mit entziehen (bis 20.12.2026 blieb sie in den
  // Google-Kontoeinstellungen stehen; die Zeile selbst fiel per CASCADE).
  await widerrufeGoogle(env, nutzer);
  await env.DB.batch([
    ...datenAnweisungen(env, nutzer),
    // Der Rest wie gehabt.
    env.DB.prepare("DELETE FROM push_subscriptions WHERE user_id = ?").bind(nutzer.id),
    env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(nutzer.id),
    env.DB.prepare("DELETE FROM login_codes WHERE email = ?").bind(nutzer.email),
    env.DB.prepare("DELETE FROM waitlist WHERE email = ?").bind(nutzer.email),
    env.DB.prepare("DELETE FROM users WHERE id = ?").bind(nutzer.id),
  ]);
}

/**
 * Verhindert, dass der letzte Admin verschwindet - egal ob er sich selbst
 * loescht oder geloescht wird. Ohne diese Pruefung kaeme niemand mehr an die
 * Verwaltung, und das faellt erst auf, wenn man sie braucht.
 */
export async function istLetzterAdmin(env, nutzer) {
  if (nutzer.role !== "admin") return false;
  const row = await env.DB.prepare(
    "SELECT COUNT(*) AS n FROM users WHERE role = 'admin'"
  ).first();
  return row.n <= 1;
}

// Bescheid nach "Daten loeschen" - nur, wenn die Verwaltung es ausgeloest hat
// (Hendriks Wahl 20.12.2026): wer es selbst in den Einstellungen macht, weiss es.
export async function meldeDatenLoeschung(env, nutzer) {
  const anrede = nutzer.name ? `Hallo ${nutzer.name}, ` : "";
  return await sendeMail(env, {
    to: nutzer.email,
    subject: "Deine Daten wurden zurückgesetzt",
    html: huelle("Daten zurückgesetzt",
      absatz(`${maskiere(anrede)}deine Daten in der ToDo-Liste wurden gelöscht: Bereiche, ToDos, Gewohnheiten und
         Zeiten sind weg, und die Verbindung zu Google Kalender ist getrennt (der Kalender bei Google selbst
         bleibt, wie er ist). Dein Konto und deine Anmeldung bleiben bestehen.`) +
      absatz("Wiederherstellen lässt sich das nicht. Beim nächsten Öffnen der App fängst du neu an, mit einer leeren Liste und einer kurzen Einführung.") +
      fussnote("Fragen? Antworte einfach auf diese Mail."),
      "#6b7280"),
    text: `${anrede}deine Daten in der ToDo-Liste wurden geloescht: Bereiche, ToDos, Gewohnheiten und Zeiten sind weg, und die Verbindung zu Google Kalender ist getrennt (der Kalender bei Google selbst bleibt, wie er ist). Dein Konto und deine Anmeldung bleiben bestehen.\n\nWiederherstellen laesst sich das nicht. Beim naechsten Oeffnen der App faengst du neu an, mit einer leeren Liste und einer kurzen Einfuehrung.\n\nFragen? Antworte einfach auf diese Mail.`,
  });
}

// Bestaetigung nach dem Loeschen. Auch wenn man es selbst ausgeloest hat:
// war es jemand anderes, faellt es so sofort auf.
export async function meldeLoeschung(env, nutzer, durchAdmin) {
  const anrede = nutzer.name ? `Hallo ${nutzer.name}, ` : "";
  return await sendeMail(env, {
    to: nutzer.email,
    subject: durchAdmin ? "Dein Zugang wurde entfernt" : "Dein Konto wurde gelöscht",
    // Graue statt blaue Marke: das froehliche Blau der anderen Mails passt
    // nicht zu einer endgueltigen Loeschung.
    html: huelle(durchAdmin ? "Zugang entfernt" : "Konto gelöscht",
      absatz(durchAdmin
        ? `${maskiere(anrede)}dein Zugang zur ToDo-Liste wurde entfernt. Deine Bereiche,
           ToDos und Gewohnheiten sind damit gelöscht.`
        : `${maskiere(anrede)}dein Konto bei der ToDo-Liste ist gelöscht. Deine Bereiche,
           ToDos und Gewohnheiten wurden dabei mit entfernt.`) +
      absatz("Wiederherstellen lässt sich das nicht. Du kannst dich aber jederzeit neu auf die Warteliste eintragen.") +
      fussnote(durchAdmin
        ? "Fragen? Antworte einfach auf diese Mail."
        : "Warst du das nicht? Dann antworte auf diese Mail — dann schauen wir uns das an."),
      "#6b7280"),
    text: durchAdmin
      ? `${anrede}dein Zugang zur ToDo-Liste wurde entfernt. Deine Bereiche, ToDos und Gewohnheiten sind damit geloescht.\n\nWiederherstellen laesst sich das nicht. Du kannst dich aber jederzeit neu auf die Warteliste eintragen.`
      : `${anrede}dein Konto bei der ToDo-Liste ist geloescht. Deine Bereiche, ToDos und Gewohnheiten wurden dabei mit entfernt.\n\nWiederherstellen laesst sich das nicht. Warst du das nicht? Dann antworte auf diese Mail.`,
  });
}
