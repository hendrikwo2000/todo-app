"use strict";

/* ====================================================================
   Verwaltung: Warteliste freischalten oder ablehnen, Nutzer ansehen.

   Diese Datei versteckt die Oberflaeche nur. Die Rechtepruefung sitzt in
   functions/api/admin/waitlist.js - admin.html ist eine statische Datei,
   die jeder laden kann.
   ==================================================================== */

const API = "/api/admin/waitlist";

const inhalt     = document.getElementById("inhalt");
const keinZugang = document.getElementById("kseinZugang");
const offenEl    = document.getElementById("offen");
const nutzerEl   = document.getElementById("nutzer");
const offenZahl  = document.getElementById("offenZahl");
const nutzerZahl = document.getElementById("nutzerZahl");
const snackbar   = document.getElementById("snackbar");

let snackTimer = null;
function melde(text) {
  snackbar.textContent = text;
  snackbar.classList.add("show");
  clearTimeout(snackTimer);
  snackTimer = setTimeout(() => snackbar.classList.remove("show"), 3200);
}

// Datum aus SQLite ("2026-07-20 15:04:11", UTC) in Ortszeit. Datum und Uhrzeit getrennt, damit beide gross und gut lesbar stehen koennen.
function datumTeile(text) {
  const d = new Date(String(text).replace(" ", "T") + "Z");
  if (isNaN(d)) return { tag: String(text || ""), zeit: "" };
  return {
    tag: d.toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" }),
    zeit: d.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" }) + " Uhr",
  };
}

function span(klasse, text) {
  const s = document.createElement("span");
  s.className = klasse;
  s.textContent = text;
  return s;
}

// Zeile bauen: Person (Name, Adresse) | Datum mit Uhrzeit | Aktionen. Alles per
// textContent - Name und Adresse stammen aus einem oeffentlichen Formular und
// duerfen nie als HTML interpretiert werden.
// etikett: "Angefragt" bei der Warteliste, "Seit" bei Nutzern. marken: kleine Kapseln
// hinter dem Namen (z. B. "Du"). Das Layout (Spalten am PC, gestapelt am Handy) steht in style.css.
function zeile(eintrag, knoepfe, etikett, marken = []) {
  const div = document.createElement("div");
  div.className = "admin-zeile";

  const person = document.createElement("div");
  person.className = "admin-person";
  const kopf = document.createElement("div");
  kopf.className = "admin-name-zeile";
  kopf.append(span("admin-name", eintrag.name || "(ohne Namen)"), ...marken);
  person.append(kopf, span("admin-meta", eintrag.email));

  const wann = datumTeile(eintrag.created_at);
  const datumEl = document.createElement("div");
  datumEl.className = "admin-datum";
  datumEl.append(span("admin-datum-etikett", etikett), span("admin-datum-tag", wann.tag));
  if (wann.zeit) datumEl.append(span("admin-datum-zeit", wann.zeit));

  const rechts = document.createElement("div");
  rechts.className = "admin-aktionen";
  for (const k of knoepfe) rechts.append(k);

  div.append(person, datumEl, rechts);
  return div;
}

function knopf(text, klasse, beiKlick) {
  const b = document.createElement("button");
  b.className = "btn " + klasse;
  b.textContent = text;
  b.addEventListener("click", beiKlick);
  return b;
}

function marke(text, klasse) {
  const s = document.createElement("span");
  s.className = "admin-marke " + klasse;
  s.textContent = text;
  return s;
}

// Toggle-Switch fuer ein Recht: Status (an/aus) und Umschalt-Aktion in einem
// Element, statt getrenntem Badge + Button. "aktiv=false" zeigt den Stand nur
// noch (z.B. beim eigenen Konto, wo der Server die Aenderung ohnehin verweigert).
function schalter(text, an, aktiv, beiAenderung) {
  const label = document.createElement("label");
  label.className = "switch" + (aktiv ? "" : " ist-gesperrt");
  if (!aktiv) label.title = "Beim eigenen Konto nicht änderbar.";

  const input = document.createElement("input");
  input.type = "checkbox";
  input.checked = an;
  input.disabled = !aktiv;
  if (aktiv) input.addEventListener("change", () => beiAenderung(input));

  const track = document.createElement("span");
  track.className = "switch-track";
  const thumb = document.createElement("span");
  thumb.className = "switch-thumb";
  track.append(thumb);

  const beschriftung = document.createElement("span");
  beschriftung.className = "switch-label";
  beschriftung.textContent = text;

  label.append(input, beschriftung, track);
  return label;
}

/* ---------- Rueckfragen ----------
   Eigene Kaesten statt confirm() des Browsers, im selben Look wie bestaetigen()
   in app.js (gleiche Klassen: .admin-popup.eingabe-popup, .admin-popup-box,
   .knopfreihe - das Aussehen kommt komplett aus style.css, hell und dunkel).
   app.js laedt diese Seite bewusst nicht, daher hier die schlanke Fassung.
   Abbrechen links, die Aktion rechts. Escape und Klick daneben = abbrechen.
   Bei Eingriffen (gefahr) liegt der Fokus auf "Abbrechen" und Enter loest nichts
   aus ausser dem fokussierten Knopf - ein Dauerdruck auf Enter loescht so keinen Nutzer. */
function frage({ titel, text, okText, gefahr = false }) {
  return new Promise(resolve => {
    const overlay = document.createElement("div");
    overlay.className = "admin-popup eingabe-popup";
    const box = document.createElement("div");
    box.className = "admin-popup-box";
    box.setAttribute("role", "alertdialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-label", titel);

    const h = document.createElement("h2");
    h.textContent = titel;
    const p = document.createElement("p");
    p.textContent = text;

    const reihe = document.createElement("div");
    reihe.className = "knopfreihe";
    const ab = document.createElement("button");
    ab.type = "button";
    ab.className = "btn";
    ab.textContent = "Abbrechen";
    const ok = document.createElement("button");
    ok.type = "button";
    ok.className = gefahr ? "btn gefahr" : "btn primary";
    ok.textContent = okText;
    reihe.append(ab, ok);
    box.append(h, p, reihe);
    overlay.append(box);

    let fertig = false;
    const schliess = ergebnis => {
      if (fertig) return;
      fertig = true;
      document.removeEventListener("keydown", aufTaste, true);
      overlay.remove();
      resolve(ergebnis);
    };
    const aufTaste = e => {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); schliess(false); }
      else if (e.key === "Enter" && !gefahr) { e.preventDefault(); e.stopPropagation(); schliess(true); }
    };
    document.addEventListener("keydown", aufTaste, true);
    ok.addEventListener("click", () => schliess(true));
    ab.addEventListener("click", () => schliess(false));
    overlay.addEventListener("click", e => { if (e.target === overlay) schliess(false); });

    document.body.appendChild(overlay);
    (gefahr ? ab : ok).focus();
  });
}

// Jede Aktion hat ihren eigenen Text. wer = "Name (adresse)", damit klar ist, um wen es geht.
// Rot (gefahr) = ein Eingriff, ueber den man zweimal nachdenken soll; blau = harmlos.
async function rueckfrage(aktion, extra, person) {
  const wer = person.name ? `${person.name} (${person.email})` : person.email;

  if (aktion === "freischalten") {
    return frage({
      titel: "Freischalten?",
      text: `${wer} bekommt Zugang zur ToDo-Liste. Eine Willkommensmail mit dem Anmeldelink geht an die Adresse.`,
      okText: "Freischalten",
    });
  }
  if (aktion === "ablehnen") {
    return frage({
      titel: "Anfrage ablehnen?",
      text: `${wer} bekommt keinen Zugang. Es geht keine Mail raus, die Anfrage verschwindet nur aus der Liste.`,
      okText: "Ablehnen", gefahr: true,
    });
  }
  if (aktion === "rolle" && extra.rolle === "admin") {
    return frage({
      titel: "Adminrechte geben?",
      text: `${wer} kann dann alle Anfragen und Nutzer verwalten, auch Konten löschen und weitere Adminrechte vergeben.`,
      okText: "Admin machen", gefahr: true,
    });
  }
  if (aktion === "rolle") {
    return frage({
      titel: "Adminrechte entziehen?",
      text: `${wer} kann danach keine Anfragen und Nutzer mehr verwalten. Die ToDo-Liste bleibt nutzbar.`,
      okText: "Entziehen", gefahr: true,
    });
  }
  if (aktion === "todo" && extra.todoZugang) {
    return frage({
      titel: "ToDo-Zugang geben?",
      text: `${wer} kann danach die ToDo-Liste mit Gewohnheiten und Zeiterfassung nutzen.`,
      okText: "Zugang geben",
    });
  }
  if (aktion === "todo") {
    return frage({
      titel: "ToDo-Zugang entziehen?",
      text: `${wer} kommt danach nicht mehr in die ToDo-Liste. Bereiche und ToDos bleiben gespeichert.`,
      okText: "Entziehen", gefahr: true,
    });
  }
  if (aktion === "datenLoeschen") {
    // Ebenfalls zwei Rueckfragen - nicht rueckgaengig zu machen, auch wenn das Konto bleibt.
    const erste = await frage({
      titel: "Daten löschen?",
      text: `Alle Bereiche, ToDos, Gewohnheiten und Zeiten von ${wer} werden unwiderruflich gelöscht, auch für Personen, mit denen geteilt wurde. Die Google-Verbindung wird getrennt. Das Konto bleibt, die Person fängt danach wie neu an.`,
      okText: "Löschen", gefahr: true,
    });
    if (!erste) return false;
    return frage({
      titel: "Wirklich sicher?",
      text: "Das lässt sich nicht rückgängig machen. Die Person bekommt per Mail Bescheid, dass ihre Daten gelöscht wurden.",
      okText: "Daten endgültig löschen", gefahr: true,
    });
  }
  if (aktion === "nutzerLoeschen") {
    // Zwei Rueckfragen: der Vorgang nimmt fremde ToDos mit und laesst sich nicht rueckgaengig machen.
    const erste = await frage({
      titel: "Nutzer löschen?",
      text: `${wer} wird gelöscht. Alle Bereiche und ToDos dieser Person werden unwiderruflich entfernt.`,
      okText: "Löschen", gefahr: true,
    });
    if (!erste) return false;
    return frage({
      titel: "Wirklich sicher?",
      text: "Das lässt sich nicht rückgängig machen. Die Person bekommt per Mail Bescheid, dass ihr Konto gelöscht wurde.",
      okText: "Endgültig löschen", gefahr: true,
    });
  }
  return true;
}

async function bearbeite(id, aktion, steuerEl, extra = {}, person = {}) {
  // Bei Schaltern (Checkbox) hat der Klick den Haken schon umgestellt, bevor
  // dieser Code laeuft - bei Abbruch/Fehler muss das wieder zurueckgedreht werden.
  const istSchalter = steuerEl instanceof HTMLInputElement;
  const zurueckdrehen = () => { if (istSchalter) steuerEl.checked = !steuerEl.checked; };

  if (istSchalter) steuerEl.disabled = true;   // waehrend die Rueckfrage offen ist, nicht noch einmal anfassen
  const einverstanden = await rueckfrage(aktion, extra, person);
  if (istSchalter) steuerEl.disabled = false;
  if (!einverstanden) { zurueckdrehen(); return; }
  steuerEl.disabled = true;
  try {
    const res = await fetch(API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, aktion, ...extra }),
    });
    const daten = await res.json().catch(() => ({}));
    if (!res.ok) {
      melde(daten.error || "Hat nicht geklappt.");
      zurueckdrehen();
      steuerEl.disabled = false;
      return;
    }
    // mailVerschickt kommt nur beim Freischalten - der Unterschied ist
    // wichtig: das Konto steht, aber die Person weiss es evtl. nicht.
    if (aktion === "freischalten") {
      melde(daten.mailVerschickt === false
        ? "Freigeschaltet — aber die Willkommensmail ging nicht raus."
        : "Freigeschaltet, Willkommensmail verschickt.");
    } else if (aktion === "rolle") {
      melde(extra.rolle === "admin" ? "Adminrechte vergeben." : "Adminrechte entzogen.");
    } else if (aktion === "todo") {
      melde(extra.todoZugang ? "ToDo-Zugang gegeben." : "ToDo-Zugang entzogen.");
    } else if (aktion === "datenLoeschen") {
      melde(daten.mailVerschickt === false
        ? "Daten gelöscht — aber die Benachrichtigung ging nicht raus."
        : "Daten gelöscht, Benachrichtigung verschickt.");
    } else if (aktion === "nutzerLoeschen") {
      melde(daten.mailVerschickt === false
        ? "Gelöscht — aber die Benachrichtigung ging nicht raus."
        : "Gelöscht, Benachrichtigung verschickt.");
    } else {
      melde("Abgelehnt.");
    }
    laden();
  } catch (e) {
    melde("Server nicht erreichbar.");
    zurueckdrehen();
    steuerEl.disabled = false;
  }
}

function zeichne(daten) {
  const offen = daten.warteliste.filter(w => w.status === "offen");

  offenZahl.textContent = offen.length;
  nutzerZahl.textContent = daten.nutzer.length;

  offenEl.replaceChildren();
  if (!offen.length) {
    const leer = document.createElement("p");
    leer.className = "admin-leer";
    leer.textContent = "Keine offenen Anfragen.";
    offenEl.append(leer);
  }
  for (const w of offen) {
    const frei = knopf("Freischalten", "primary", () => bearbeite(w.id, "freischalten", frei, {}, w));
    const ab = knopf("Ablehnen", "still", () => bearbeite(w.id, "ablehnen", ab, {}, w));
    // Bis Oktober 2026 stand hier "via Fokus", wenn sich jemand ueber die
    // eigene Fokus-App eingetragen hatte. Die ist in dieser App aufgegangen.
    const z = zeile(w, [frei, ab], "Angefragt");
    z.classList.add("ist-anfrage");
    offenEl.append(z);
  }

  nutzerEl.replaceChildren();
  for (const n of daten.nutzer) {
    const istIch = n.id === daten.ichSelbst;
    const aktionen = [];
    // Das eigene Konto klar kennzeichnen ("Du" hinter dem Namen) - vorher war es nur
    // daran zu erkennen, dass die Knoepfe fehlen, und das ist kein Hinweis.

    // Die Rechte-Schalter als eigene, optisch abgesetzte Gruppe - vorher
    // standen sie lose zwischen Name und Loeschen-Knopf, kaum als
    // zusammengehoerige Einheit erkennbar. Adminrechte und ToDo-Zugang sperren
    // sich selbst zu entziehen serverseitig (Aussperr-Risiko) - der Schalter
    // zeigt beim eigenen Konto nur noch den Stand, laesst sich aber nicht
    // anfassen. Einen dritten Schalter "Fokus" gab es bis Oktober 2026 - seit
    // der Fusion gehoeren Gewohnheiten und Timer zum ToDo-Zugang.
    const rechte = document.createElement("div");
    rechte.className = "admin-rechte";
    rechte.appendChild(schalter("Admin", n.role === "admin", !istIch,
      input => bearbeite(n.id, "rolle", input, { rolle: input.checked ? "admin" : "user" }, n)));
    rechte.appendChild(schalter("ToDo", !!n.todo_zugang, !istIch,
      input => bearbeite(n.id, "todo", input, { todoZugang: input.checked }, n)));
    aktionen.push(rechte);

    // Daten loeschen, Konto behalten (seit 20.12.2026). Beim eigenen Konto
    // deaktiviert: das geht in der App unter Einstellungen > Konto, weil dort
    // auch der Zwischenspeicher dieses Browsers mitgeraeumt wird.
    const datenKnopf = knopf("Daten löschen", "gefahr",
      () => bearbeite(n.id, "datenLoeschen", datenKnopf, {}, n));
    datenKnopf.disabled = istIch;
    if (istIch) datenKnopf.title = "Deine eigenen Daten löschst du in der App unter Einstellungen › Konto.";
    aktionen.push(datenKnopf);

    // Loeschen jetzt immer sichtbar, beim eigenen Konto nur deaktiviert -
    // gleiches Muster wie bei den Schaltern oben (der Server verweigert die
    // Aenderung beim eigenen Konto ohnehin). Vorher fehlte der Knopf beim
    // eigenen Konto ganz, das sah neben den nur ausgegrauten Schaltern
    // uneinheitlich aus.
    const del = knopf("Löschen", "gefahr",
      () => bearbeite(n.id, "nutzerLoeschen", del, {}, n));
    del.disabled = istIch;
    if (istIch) del.title = "Das eigene Konto lässt sich hier nicht löschen.";
    aktionen.push(del);

    nutzerEl.append(zeile(n, aktionen, "Seit", istIch ? [marke("Du", "du")] : []));
  }

}

async function laden() {
  let res;
  try {
    res = await fetch(API, { cache: "no-store" });
  } catch (e) {
    melde("Server nicht erreichbar.");
    return;
  }
  if (!res.ok) {
    // 404 heisst hier "keine Adminrechte" - siehe Function.
    inhalt.hidden = true;
    keinZugang.hidden = false;
    return;
  }
  keinZugang.hidden = true;
  inhalt.hidden = false;
  zeichne(await res.json());
}

// Hell/dunkel wie in der App: gespeicherte Wahl, sonst das System. Das Setzen
// passiert schon im <head> von admin.html (kein Aufblitzen in Hell); hier nur noch
// die Browserleiste nachziehen und dem System folgen, solange nichts gespeichert ist.
function leisteFaerben() {
  const dunkel = document.documentElement.dataset.theme === "dark";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dunkel ? "#000000" : "#f2f2f7");
}
leisteFaerben();
if (!localStorage.getItem("theme") && window.matchMedia) {
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", e => {
    if (localStorage.getItem("theme")) return;
    document.documentElement.dataset.theme = e.matches ? "dark" : "light";
    leisteFaerben();
  });
}

laden();
