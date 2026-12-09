/* =========================================================================
   "Heute geschafft" (seit 01.12.2026)
   -------------------------------------------------------------------------
   Hendrik: "nicht nur sehen, was ich heute zu tun habe, sondern auch, was ich
   heute geschafft habe - ist motivierender". Steht am PC in der Heute-Spalte
   (#kalHeuteSpalte, ab 1380 px) direkt unter dem Tag, also in der Luecke
   ueber den Gewohnheiten. iPad und Handy bleiben bewusst ohne (seine Wahl).

   Inhalt (Hendriks Wahl "Summe + Liste"):
     - oben rechts: Anzahl erledigt + heute gearbeitete Zeit
     - darunter je ToDo eine Zeile: heute abgehakt (✓) ODER heute Zeit
       draufgebucht, aber noch offen (◔), mit der gebuchten Zeit dahinter
   "Erledigt" zaehlt heute abgehakte ToDos UND heute abgehakte Unterpunkte
   (unterpunkte.erledigtAm, seit migration-geschafft.sql - aeltere Haken
   kennen keine Zeit und zaehlen nicht). Gewohnheiten zaehlen nicht mit.

   Folgt seit 01.12.2026 abends dem im Kalender gewaehlten Tag ("Heute
   geschafft" bzw. "Geschafft"), Zukunft zeigt nichts. Ist an dem Tag nichts
   passiert, steht der Block gar nicht da - kein "noch nichts"-Text (dieselbe
   Regel wie beim leeren ToDo-Abschnitt). Einklappbar am Kopf, pro Geraet.

   Braucht aus app.js: daten, FARBEN, todayStr; aus kalender.js:
   springeZuToDo; aus zeiterfassung.js: ztHeute, ztLaeuft, ztGeladen,
   ztVerstrichen, ztDauer. Gezeichnet wird aus zeichneKalender() und ztZeichne().
   ========================================================================= */

const geschafftEl = document.getElementById("geschafftHeute");
// Seit 01.12.2026 abends standardmaessig ZU (Hendriks Wahl G1: "etwas
// ueberladen") - nur die Bilanz steht da. Neuer Schluessel, damit ein frueher
// gemerktes "offen" nicht den neuen Standard ueberdeckt.
const GESCHAFFT_ZU_KEY = "geschafftOffen";
let geschafftZu = true;
try { geschafftZu = localStorage.getItem(GESCHAFFT_ZU_KEY) !== "1"; }
catch (e) { /* kein Speicher - dann eben zu */ }

// Lokaler Tag ("YYYY-MM-DD") eines ISO-Zeitpunkts - completedAt ist UTC.
function geschafftTag(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d)) return "";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// Alle ToDos aller Listen mit Herkunft (Liste, Bereich, Farbe).
function geschafftAlleTodos() {
  const alle = new Map();
  for (const [boardId, d] of Object.entries(daten || {})) {
    if (!d || !Array.isArray(d.todos)) continue;
    const bereiche = new Map((d.categories || []).map(c => [c.id, c]));
    for (const t of d.todos) {
      const cat = bereiche.get(t.categoryId);
      alle.set(t.id, { t, boardId, bereich: cat ? cat.name : "", farbe: cat ? cat.farbe : null,
                       unterpunkte: d.unterpunkte || [] });
    }
  }
  return alle;
}

// Seit 01.12.2026 abends: der Block folgt dem im Kalender gewaehlten Tag
// (Hendrik: "wenn ich einen anderen Tag auswaehle, soll da stehen, was an dem
// Tag geschafft ist"). Zukunft und Tage ohne alles: kein Block.
// Fuer heute kommt die Zeit aus der Zeiterfassung (ztHeute + laufende Uhr),
// fuer vergangene Tage einmal per GET /api/zeit/eintraege nachgeladen und
// gemerkt, bis ein anderer Tag gewaehlt wird.
let geschafftZeitTag = "";       // Tag, dessen Eintraege in geschafftZeitEintraege liegen
let geschafftZeitEintraege = null; // null = noch nicht da (laedt oder Fehler)
let geschafftZeitNr = 0;

async function geschafftLadeZeit(tag) {
  const nr = ++geschafftZeitNr;
  geschafftZeitTag = tag;
  geschafftZeitEintraege = null;
  const antwort = await ztApi(`/eintraege?von=${tag}&bis=${tag}`);
  if (nr !== geschafftZeitNr) return;   // inzwischen ein anderer Tag gewaehlt
  geschafftZeitEintraege = antwort.ok ? (antwort.daten.eintraege || []) : [];
  zeichneGeschafft();
}

// Die Zeilen fuer einen Tag, zusammengesucht aus ToDos, Unterpunkten und Zeit.
function geschafftDaten(tag) {
  const heute = tag;
  const istHeute = tag === todayStr();
  const alle = geschafftAlleTodos();
  const zeilen = new Map();   // Schluessel: ToDo-id, "ohne" fuer Zeit ohne ToDo
  const zeile = (id, fund, ersatzText) => {
    if (!zeilen.has(id)) {
      zeilen.set(id, { id, fund, text: fund ? fund.t.text : ersatzText, erledigt: false,
                       wann: "", punkte: 0, sek: 0, laeuft: false });
    }
    return zeilen.get(id);
  };

  let erledigt = 0;
  for (const fund of alle.values()) {
    const { t } = fund;
    if (t.done && geschafftTag(t.completedAt) === heute) {
      const z = zeile(t.id, fund);
      z.erledigt = true;
      z.wann = t.completedAt;
      erledigt++;
    }
  }
  // Unterpunkte: heute abgehakt und noch abgehakt. Die zaehlen einzeln mit
  // und haengen als "2 Punkte" am ToDo.
  const gesehen = new Set();
  for (const fund of alle.values()) {
    const liste = fund.unterpunkte;
    if (gesehen.has(liste)) continue;
    gesehen.add(liste);
    for (const u of liste) {
      if (!u.done || geschafftTag(u.erledigtAm) !== heute) continue;
      const f = alle.get(u.todoId);
      if (!f) continue;
      const z = zeile(u.todoId, f);
      z.punkte++;
      if (!z.wann || u.erledigtAm > z.wann) z.wann = u.erledigtAm;
      erledigt++;
    }
  }

  // Zeit: heute fertig gebuchte Eintraege plus die laufende Uhr.
  let sek = 0;
  const bucheAuf = (todoId, todoText, s, laeuft) => {
    sek += s;
    const fund = todoId ? alle.get(todoId) : null;
    const z = zeile(todoId && (fund || todoText) ? todoId : "ohne", fund,
                    todoId ? (todoText || "Gelöschtes ToDo") : "Ohne ToDo");
    z.sek += s;
    if (laeuft) z.laeuft = true;
  };
  if (!istHeute) {
    for (const e of geschafftZeitEintraege || []) bucheAuf(e.todoId, e.todoText, e.sek, false);
  } else if (typeof ztGeladen !== "undefined" && ztGeladen) {
    for (const e of ztHeute || []) bucheAuf(e.todoId, e.todoText, e.sek, false);
    if (ztLaeuft && (!ztLaeuft.datum || ztLaeuft.datum === heute)) {
      bucheAuf(ztLaeuft.todoId, ztLaeuft.todoText, ztVerstrichen(), true);
    }
  }

  // Reihenfolge: was gerade laeuft oben, dann die Erledigten (neueste zuerst),
  // dann Offenes mit Zeit (meiste Zeit zuerst), "Ohne ToDo" ganz unten.
  const liste = [...zeilen.values()].sort((a, b) => {
    const rang = z => z.id === "ohne" ? 3 : z.laeuft ? 0 : (z.erledigt || z.punkte) ? 1 : 2;
    if (rang(a) !== rang(b)) return rang(a) - rang(b);
    if (rang(a) === 1) return (b.wann || "").localeCompare(a.wann || "");
    return b.sek - a.sek;
  });
  return { erledigt, sek, liste };
}

function geschafftZeile(z) {
  const zeile = document.createElement("div");
  zeile.className = "kal-todo-zeile geschafft-zeile" + (z.erledigt ? " ist-erledigt" : "");

  const zeichen = document.createElement("span");
  zeichen.className = "geschafft-zeichen" + (z.erledigt ? " ist-erledigt" : "");
  zeichen.setAttribute("aria-hidden", "true");
  zeichen.textContent = z.erledigt ? "✓" : (z.laeuft ? "⏱" : "◔");
  zeile.appendChild(zeichen);

  // Antippen springt zum ToDo wie in der Tagesliste - nur wenn es das ToDo
  // noch gibt ("Ohne ToDo" und geloeschte bleiben reine Anzeige).
  const knopf = document.createElement(z.fund ? "button" : "div");
  knopf.className = "kal-eintrag";
  if (z.fund) {
    knopf.type = "button";
    knopf.addEventListener("click", () => springeZuToDo(z.fund.boardId, z.id));
  }

  const text = document.createElement("span");
  text.className = "kal-eintrag-text";
  const titel = document.createElement("span");
  titel.className = "kal-eintrag-titel";
  titel.textContent = z.text;
  text.appendChild(titel);

  const teile = [];
  if (z.fund && z.fund.bereich) {
    const bereich = document.createElement("span");
    bereich.className = "kal-eintrag-bereich";
    bereich.textContent = z.fund.bereich;
    if (z.fund.farbe && FARBEN.some(f => f.id === z.fund.farbe)) {
      bereich.classList.add("mit-farbe");
      bereich.style.setProperty("--bereich-farbe", `var(--farbe-${z.fund.farbe})`);
    }
    teile.push(bereich);
  }
  if (z.punkte) teile.push(z.punkte === 1 ? "1 Punkt abgehakt" : `${z.punkte} Punkte abgehakt`);
  if (z.laeuft) teile.push("läuft");
  if (teile.length) {
    const meta = document.createElement("span");
    meta.className = "kal-eintrag-meta";
    teile.forEach((teil, i) => {
      if (i) meta.appendChild(document.createTextNode(" · "));
      meta.append(teil);
    });
    text.appendChild(meta);
  }
  knopf.appendChild(text);

  if (z.sek >= 30) {
    const zeit = document.createElement("span");
    zeit.className = "geschafft-zeit";
    zeit.textContent = ztDauer(z.sek);
    knopf.appendChild(zeit);
  }
  zeile.appendChild(knopf);
  return zeile;
}

function zeichneGeschafft() {
  if (!geschafftEl) return;
  // Nur, wenn die Heute-Spalte ueberhaupt steht - sonst Arbeit fuer nichts.
  const spalte = document.getElementById("kalHeuteSpalte");
  // Am Handy (Entwurf D, seit 09.12.2026) steht der Block am Ende von "Heute" -
  // ansichten.js haengt ihn dort ein, die Heute-Spalte gibt es dann nicht.
  const imHeute = window.dHandy?.() && geschafftEl.closest("#tagOben");
  if (!daten || (!imHeute && (!spalte || spalte.hidden))) { geschafftEl.hidden = true; return; }

  // Der im Kalender gewaehlte Tag (kalender.js); Zukunft: nichts.
  const heute = todayStr();
  const tag = (typeof kalAuswahl === "string" && kalAuswahl) || heute;
  const weg = () => { geschafftEl.hidden = true; geschafftEl.replaceChildren(); };
  if (tag > heute) { weg(); return; }
  if (tag !== heute && geschafftZeitTag !== tag) geschafftLadeZeit(tag);

  const { erledigt, sek, liste } = geschafftDaten(tag);
  if (!liste.length) { weg(); return; }

  const kopf = document.createElement("p");
  kopf.className = "kal-gruppe";
  // Einklappbar am Kopf (Hendriks Wahl, 01.12.2026), gemerkt pro Geraet wie
  // die Tagesansicht oben. Die Bilanz bleibt zugeklappt stehen.
  const beschriftung = document.createElement("button");
  beschriftung.type = "button";
  beschriftung.className = "kal-gruppe-text geschafft-toggle";
  beschriftung.setAttribute("aria-expanded", String(!geschafftZu));
  beschriftung.title = geschafftZu ? "Liste aufklappen" : "Liste zuklappen";
  beschriftung.append(tag === heute ? "Heute geschafft" : "Geschafft");
  const pfeil = document.createElement("span");
  pfeil.className = "geschafft-pfeil";
  pfeil.setAttribute("aria-hidden", "true");
  pfeil.textContent = "›";
  beschriftung.appendChild(pfeil);
  beschriftung.addEventListener("click", () => {
    geschafftZu = !geschafftZu;
    try { localStorage.setItem(GESCHAFFT_ZU_KEY, geschafftZu ? "0" : "1"); }
    catch (e) { /* kein Speicher - gilt dann nur bis zum Neuladen */ }
    zeichneGeschafft();
  });
  kopf.appendChild(beschriftung);
  const bilanz = document.createElement("span");
  bilanz.className = "geschafft-bilanz";
  const stuecke = [];
  // Kurz, damit Titel und Bilanz in der schmalen Spalte auf eine Zeile passen
  // ("✓ 4 erledigt" brach den Titel um). Das Wort steht im title.
  if (erledigt) stuecke.push(`✓ ${erledigt}`);
  if (sek >= 30) stuecke.push(`⏱ ${ztDauer(sek)}`);
  bilanz.textContent = stuecke.join(" · ");
  bilanz.title = [erledigt ? `${erledigt} erledigt` : "", sek >= 30 ? `${ztDauer(sek)} gearbeitet` : ""]
    .filter(Boolean).join(", ");
  kopf.appendChild(bilanz);

  if (geschafftZu) {
    geschafftEl.replaceChildren(kopf);
  } else {
    const gruppe = document.createElement("div");
    gruppe.className = "tag-gruppe";
    for (const z of liste) gruppe.appendChild(geschafftZeile(z));
    geschafftEl.replaceChildren(kopf, gruppe);
  }
  geschafftEl.hidden = false;
}

// Laeuft die Uhr, waechst die Zeit - einmal pro Minute nachziehen reicht
// (die Anzeige hat Minutengenauigkeit). Laeuft nichts, passiert hier nichts.
setInterval(() => {
  if (typeof ztLaeuft !== "undefined" && ztLaeuft) zeichneGeschafft();
}, 60 * 1000);

window.zeichneGeschafft = zeichneGeschafft;
