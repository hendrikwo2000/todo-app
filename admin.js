"use strict";

/* ====================================================================
   Verwaltung: Warteliste freischalten oder ablehnen, Nutzer ansehen und verwalten.

   Seit 20.12.2026 nach Idee A der Entwuerfe (ToDo/entwuerfe/Verwaltung): Suche und
   Filter ueber der Liste, pro Person eine ruhige Zeile mit Kreis, Marken und "···"-Menue.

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
const suchEl     = document.getElementById("suche");
const filterEl   = document.getElementById("filter");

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

// Bausteine. Alles per textContent - Name und Adresse stammen aus einem oeffentlichen
// Formular und duerfen nie als HTML interpretiert werden. Das Aussehen steht in
// style.css (Abschnitt "Verwaltung, Idee A", Klassen vw-*).
function el(tag, klasse, text) {
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  if (text != null) e.textContent = text;
  return e;
}

function knopf(text, klasse, beiKlick) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "btn " + klasse;
  b.textContent = text;
  b.addEventListener("click", beiKlick);
  return b;
}

// Runder Anfangsbuchstaben-Kreis, die Farbe richtet sich nach der Nummer der Person.
// Palette, Buchstaben und Farbwahl stehen seit 20.12.2026 in avatar.js (gemeinsam mit der App); die
// Person kann ihre Farbe selbst waehlen (Einstellungen > Konto), sonst zaehlt die Konto-Nummer.
function avatar(eintrag) {
  const a = el("span", "vw-avatar", avatarInitialen(eintrag.name, eintrag.email));
  a.style.background = avatarFarbe(eintrag.id, eintrag.avatar_farbe);
  a.setAttribute("aria-hidden", "true");
  return a;
}

function chip(text, art) {
  return el("span", "vw-chip " + art, text);
}

function wannText(wort, created) {
  const wann = datumTeile(created);
  return `${wort} ${wann.tag}${wann.zeit ? ", " + wann.zeit : ""}`;
}

// Eine offene Anfrage: Person | Freischalten, Ablehnen (am Handy beide gleich breit darunter).
function anfrageZeile(w) {
  const frei = knopf("Freischalten", "primary", () => bearbeite(w.id, "freischalten", frei, {}, w));
  const ab = knopf("Ablehnen", "", () => bearbeite(w.id, "ablehnen", ab, {}, w));
  const mitte = el("div", "vw-mitte");
  mitte.append(
    el("div", "vw-name", w.name || "(ohne Namen)"),
    el("div", "vw-mail", w.email),
    el("div", "vw-mail", wannText("angefragt", w.created_at)),
  );
  const z = el("div", "vw-zeile vw-anfrage");
  const knoepfe = el("div", "vw-knoepfe");
  knoepfe.append(frei, ab);
  z.append(mitte, knoepfe);
  return z;
}

// Eine Person: Kreis | Name mit Marken, Adresse | seit ... | ···
function nutzerZeile(n, istIch) {
  const name = el("div", "vw-name");
  name.append(el("span", "vw-name-text", n.name || "(ohne Namen)"));
  if (istIch) name.append(chip("Du", "du"));
  if (n.role === "admin") name.append(chip("Admin", "admin"));
  if (!n.todo_zugang) name.append(chip("Gesperrt", "gesperrt"));
  const wann = datumTeile(n.created_at);
  const mitte = el("div", "vw-mitte");
  mitte.append(name, el("div", "vw-mail", n.email),
    el("div", "vw-datum-klein", wannText("seit", n.created_at)));
  const datum = el("div", "vw-datum");
  const tagZeile = el("span", "vw-datum-tag");
  tagZeile.append(el("span", "vw-datum-seit", "Seit "), document.createTextNode(wann.tag));
  datum.append(tagZeile, el("span", "vw-datum-zeit", wann.zeit));

  const mehr = el("button", "vw-punkte", "···");
  mehr.dataset.id = n.id;
  mehr.type = "button";
  mehr.setAttribute("aria-label", `Mehr zu ${n.name || n.email}`);
  mehr.setAttribute("aria-haspopup", "menu");
  mehr.setAttribute("aria-expanded", "false");
  const z = el("div", "vw-zeile");
  // Die ganze Zeile oeffnet das Fenster; der Klick auf ··· kommt hier mit an.
  z.addEventListener("click", () => {
    if (menueAusloeser === mehr) schliesseMenue(true);
    else oeffneMenue(n, istIch, mehr);
  });
  z.append(avatar(n), mitte, datum, mehr);
  return z;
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
    // Seit 31.12.2026 wie in der App: am PC/iPad rechts, am Handy als Blatt von unten.
    overlay.className = "admin-popup eingabe-popup vw-frage " + (amHandy() ? "vw-unten" : "vw-rechts");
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
    const ok = document.createElement("button");
    ok.type = "button";
    ok.className = gefahr ? "btn gefahr" : "btn primary";
    ok.textContent = okText;
    reihe.append(ok);
    const ab = zuKnopf("Abbrechen");
    box.append(fensterKopf(h, ab), p, reihe);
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

    if (amHandy()) alsBlatt(box, () => schliess(false));
    document.body.appendChild(overlay);
    (gefahr ? ab : ok).focus();
  });
}

const amHandy = () => matchMedia("(max-width: 699px)").matches;

// Kopf der Fenster rechts bzw. im Blatt: ✕ links, Titel mittig.
function zuKnopf(name) {
  // Derselbe Knopf wie im Filter der App: Klasse kopf-rund (Glas) und dasselbe Kreuz.
  const b = el("button", "kopf-rund vw-zu");
  b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>';
  b.type = "button";
  b.setAttribute("aria-label", name);
  return b;
}
function fensterKopf(titel, zu) {
  const k = el("div", "vw-kopf");
  k.append(zu, titel);
  return k;
}

// Das Blatt am Handy wie in der App (blatt.js): Griff oben, es oeffnet etwas ueber der
// halben Hoehe, laesst sich nach oben ganz aufziehen und nach unten wegwischen.
function alsBlatt(box, zu) {
  box.classList.add("vw-zugblatt");
  box.prepend(el("div", "vw-griff"));
  let z = null;
  box.addEventListener("touchstart", e => {
    z = e.touches.length === 1
      ? { y: e.touches[0].clientY, hoch: box.offsetHeight, t: e.timeStamp, ly: e.touches[0].clientY, tempo: 0, an: false }
      : null;
  }, { passive: true });
  box.addEventListener("touchmove", e => {
    if (!z) return;
    const y = e.touches[0].clientY, dy = y - z.y;
    if (!z.an) {
      if (Math.abs(dy) < 6) return;
      // Ist der Inhalt schon gescrollt, gehoert der Zug dem Scrollen.
      if (box.scrollTop > 0) { z = null; return; }
      z.an = true;
      box.style.transition = "none";
    }
    e.preventDefault();
    z.tempo = (y - z.ly) / Math.max(1, e.timeStamp - z.t);
    z.ly = y; z.t = e.timeStamp;
    box.style.height = Math.max(80, Math.min(window.innerHeight - 40, z.hoch - dy)) + "px";
  }, { passive: false });
  const los = () => {
    if (!z || !z.an) { z = null; return; }
    const mitte = window.innerHeight * .58;
    const ziel = box.offsetHeight - z.tempo * 200;   // wohin der Schwung traegt
    z = null;
    box.style.transition = "";
    if (ziel < mitte * .7) { box.style.height = ""; zu(); }
    else box.style.height = ziel > (mitte + window.innerHeight) / 2 ? (window.innerHeight - 40) + "px" : "";
  };
  box.addEventListener("touchend", los);
  box.addEventListener("touchcancel", los);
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
  const einverstanden = await rueckfrage(aktion, extra, person);
  if (!einverstanden) return;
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
    await laden();
    // Nach Admin oder Zugang steht die Person wieder da, mit dem neuen Stand.
    if (aktion === "rolle" || aktion === "todo") nutzerEl.querySelector(`.vw-punkte[data-id="${id}"]`)?.click();
  } catch (e) {
    melde("Server nicht erreichbar.");
    steuerEl.disabled = false;
  }
}

/* ---------- Fenster je Person (···) ----------
   Alles, was man mit einer Person tun kann, steckt hinter dem Knopf rechts in der Zeile:
   Administrator und ToDo-Zugang als Haken-Zeilen, darunter abgesetzt die zwei roten
   Eingriffe. Seit 31.12.2026 wie in den Einstellungen der App: am PC/iPad ein Fenster rechts,
   am Handy ein Blatt von unten. Die Rueckfrage danach erscheint an derselben Stelle. Beim
   eigenen Konto ist alles ausgegraut, was der Server ohnehin verweigert (Aussperr-Risiko). */
let menueZu = null;           // raeumt das offene Fenster weg
let menueAusloeser = null;    // der ···-Knopf, zu dem es gehoert

function schliesseMenue(fokusZurueck) {
  if (!menueZu) return;
  const zu = menueZu;
  menueZu = null;
  zu(fokusZurueck);
}

function oeffneMenue(n, istIch, ausloeser) {
  schliesseMenue(false);
  const handy = amHandy();
  const menue = el("div", handy ? "vw-blatt" : "vw-seite");
  menue.setAttribute("role", "menu");
  menue.setAttribute("aria-label", `Aktionen für ${n.name || n.email}`);

  const zu = zuKnopf("Schließen");
  zu.addEventListener("click", () => schliesseMenue(true));
  const wer = el("div", "vw-wer");
  wer.append(avatar(n), el("strong", "", n.name || "(ohne Namen)"), el("small", "", n.email), el("small", "", wannText("Seit", n.created_at)));
  menue.append(fensterKopf(el("h2", "", "Person"), zu), wer);
  let karte = el("div", "vw-karte");
  menue.append(karte);

  const punkt = (text, opt) => {
    const b = el("button", "vw-punkt" + (opt.gefahr ? " gefahr" : ""));
    b.type = "button";
    b.setAttribute("role", opt.haken === undefined ? "menuitem" : "menuitemcheckbox");
    b.append(el("span", "", text));
    if (opt.haken !== undefined) {
      b.setAttribute("aria-checked", String(opt.haken));
      b.append(el("span", "vw-haken", opt.haken ? "✓" : ""));
    }
    b.disabled = istIch;
    // Das Fenster bleibt stehen: ✕ in der Rueckfrage fuehrt zur Person zurueck.
    b.addEventListener("click", () => opt.tun());
    karte.append(b);
  };
  punkt("Administrator", { haken: n.role === "admin",
    tun: () => bearbeite(n.id, "rolle", ausloeser, { rolle: n.role === "admin" ? "user" : "admin" }, n) });
  punkt("ToDo-Zugang", { haken: !!n.todo_zugang,
    tun: () => bearbeite(n.id, "todo", ausloeser, { todoZugang: !n.todo_zugang }, n) });
  karte = el("div", "vw-karte");
  menue.append(karte);
  punkt("Daten löschen …", { gefahr: true, tun: () => bearbeite(n.id, "datenLoeschen", ausloeser, {}, n) });
  punkt("Konto löschen …", { gefahr: true, tun: () => bearbeite(n.id, "nutzerLoeschen", ausloeser, {}, n) });
  if (istIch) {
    menue.append(el("p", "vw-menue-hinweis",
      "Beim eigenen Konto ist das gesperrt. Deine eigenen Daten löschst du in der App unter Einstellungen › Konto."));
  }

  let dunkel = null;
  if (handy) {
    dunkel = el("div", "vw-dunkel");
    dunkel.addEventListener("click", () => schliesseMenue(true));
  }
  if (handy) alsBlatt(menue, () => schliesseMenue(false));
  document.body.append(...(dunkel ? [dunkel, menue] : [menue]));

  const aufTaste = e => {
    if (document.querySelector(".vw-frage")) return;   // die Rueckfrage liegt darueber
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); schliesseMenue(true); return; }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const frei = [...menue.querySelectorAll(".vw-punkt:not(:disabled)")];
    if (!frei.length) return;
    e.preventDefault();
    const i = frei.indexOf(document.activeElement);
    frei[(i + (e.key === "ArrowDown" ? 1 : frei.length - 1)) % frei.length].focus();
  };
  const aufDruck = e => {
    if (e.target.closest?.(".vw-frage, .snackbar")) return;
    if (!menue.contains(e.target) && !ausloeser.closest(".vw-zeile").contains(e.target)) schliesseMenue(false);
  };
  document.addEventListener("keydown", aufTaste, true);
  document.addEventListener("pointerdown", aufDruck, true);

  menueAusloeser = ausloeser;
  ausloeser.classList.add("an");
  ausloeser.setAttribute("aria-expanded", "true");
  menueZu = fokusZurueck => {
    document.removeEventListener("keydown", aufTaste, true);
    document.removeEventListener("pointerdown", aufDruck, true);
    menue.remove();
    dunkel?.remove();
    menueAusloeser = null;
    ausloeser.classList.remove("an");
    ausloeser.setAttribute("aria-expanded", "false");
    if (fokusZurueck) ausloeser.focus();
  };
  menue.querySelector(".vw-punkt:not(:disabled)")?.focus();
}

/* ---------- Liste: Suche, Filter, Zeilen ---------- */
let letzteDaten = null;
let suchText = "";
let filter = "alle";
const FILTER = [["alle", "Alle"], ["admins", "Admins"], ["gesperrt", "Gesperrt"]];

function zeichne(daten) {
  letzteDaten = daten;
  const offen = daten.warteliste.filter(w => w.status === "offen");

  offenZahl.textContent = offen.length;
  nutzerZahl.textContent = daten.nutzer.length;

  offenEl.replaceChildren();
  if (!offen.length) offenEl.append(el("p", "admin-leer", "Keine offenen Anfragen."));
  // Bis Oktober 2026 stand bei Anfragen "via Fokus", wenn sich jemand ueber die
  // eigene Fokus-App eingetragen hatte. Die ist in dieser App aufgegangen.
  for (const w of offen) offenEl.append(anfrageZeile(w));

  zeichneNutzer();
}

function zeichneNutzer() {
  if (!letzteDaten) return;
  schliesseMenue(false);
  const alle = letzteDaten.nutzer;
  const zahl = {
    alle: alle.length,
    admins: alle.filter(n => n.role === "admin").length,
    gesperrt: alle.filter(n => !n.todo_zugang).length,
  };
  filterEl.replaceChildren(...FILTER.map(([schluessel, text]) => {
    const b = el("button", "vw-seg" + (filter === schluessel ? " an" : ""), `${text} ${zahl[schluessel]}`);
    b.type = "button";
    b.setAttribute("aria-pressed", String(filter === schluessel));
    b.addEventListener("click", () => { filter = schluessel; zeichneNutzer(); });
    return b;
  }));

  const q = suchText.trim().toLowerCase();
  const passt = n =>
    (filter === "alle" || (filter === "admins" && n.role === "admin") || (filter === "gesperrt" && !n.todo_zugang))
    && (!q || (n.name || "").toLowerCase().includes(q) || String(n.email).toLowerCase().includes(q));
  const treffer = alle.filter(passt);

  nutzerEl.replaceChildren();
  if (!treffer.length) nutzerEl.append(el("p", "admin-leer", alle.length ? "Niemand gefunden." : "Noch keine Nutzer."));
  for (const n of treffer) nutzerEl.append(nutzerZeile(n, n.id === letzteDaten.ichSelbst));
}

suchEl.addEventListener("input", () => { suchText = suchEl.value; zeichneNutzer(); });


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
