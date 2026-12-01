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

   Gilt immer fuer HEUTE, auch wenn die Spalte darueber einen anderen Tag
   zeigt. Ist heute noch nichts passiert, steht der Block gar nicht da - kein
   "noch nichts"-Text (dieselbe Regel wie beim leeren ToDo-Abschnitt).

   Braucht aus app.js: daten, FARBEN, todayStr; aus kalender.js:
   springeZuToDo; aus zeiterfassung.js: ztHeute, ztLaeuft, ztGeladen,
   ztVerstrichen, ztDauer. Gezeichnet wird aus zeichneKalender() und ztZeichne().
   ========================================================================= */

const geschafftEl = document.getElementById("geschafftHeute");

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

// Die Zeilen fuer heute, zusammengesucht aus ToDos, Unterpunkten und Zeit.
function geschafftDaten() {
  const heute = todayStr();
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
  if (typeof ztGeladen !== "undefined" && ztGeladen) {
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
  if (!spalte || spalte.hidden || !daten) { geschafftEl.hidden = true; return; }

  const { erledigt, sek, liste } = geschafftDaten();
  if (!liste.length) { geschafftEl.hidden = true; geschafftEl.replaceChildren(); return; }

  const kopf = document.createElement("p");
  kopf.className = "kal-gruppe";
  const beschriftung = document.createElement("span");
  beschriftung.className = "kal-gruppe-text";
  beschriftung.textContent = "Heute geschafft";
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

  const gruppe = document.createElement("div");
  gruppe.className = "tag-gruppe";
  for (const z of liste) gruppe.appendChild(geschafftZeile(z));

  geschafftEl.replaceChildren(kopf, gruppe);
  geschafftEl.hidden = false;
}

// Laeuft die Uhr, waechst die Zeit - einmal pro Minute nachziehen reicht
// (die Anzeige hat Minutengenauigkeit). Laeuft nichts, passiert hier nichts.
setInterval(() => {
  if (typeof ztLaeuft !== "undefined" && ztLaeuft) zeichneGeschafft();
}, 60 * 1000);

window.zeichneGeschafft = zeichneGeschafft;
