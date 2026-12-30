"use strict";

/* ====================================================================
   Listenwahl am Titel (12.12.2026, dritte Runde).

   Hendrik: die Chips ueber den ToDos gefielen nicht. Gewaehlt hat er die Idee
   C aus ToDo-Entwurf-Listenwahl: der Titel ist der Listenname mit Pfeil. Ein
   Klick darauf oeffnet am PC/iPad ein Auswahlfenster direkt am Titel, am Handy
   ein Blatt von unten. Dort wird auch verwaltet ("Fassung 2" - mit
   Bearbeiten-Modus):
   - normal: Haken an der offenen Liste, Name, Zahl der offenen ToDos;
     "Bearbeiten" oben, "Neue Liste ..." unten;
   - Bearbeiten am PC/iPad: je Zeile ein Griff (Reihenfolge per Ziehen), der
     Schalter "In Heute" und das ···-Menue (Teilen, Zugriff, Umbenennen,
     Loeschen - bei fremden Listen nur "Verknuepfung loesen"). Rueckfragen und
     Eingaben stehen dort in der Zeile selbst.

   Am Handy (seit 28.12.2026, sw v193) ist alles ein Blatt: Stift und Haken im
   Kopf, je Zeile nur Griff, Name und "›". Ein Tipp auf die Zeile oeffnet das
   Blatt DIESER Liste (listeBlatt): Name, "In Heute zeigen", Teilen, Zugriff,
   Loeschen. Einstellungen > Listen oeffnet dort dasselbe Blatt.

   Die Logik zu den einzelnen Aktionen steht weiter in app.js (teileListe,
   benenneListeMit, loescheListe, verlasseListe, neueListeAnlegen,
   oeffneMitglieder); die Einstellungen > Listen (Karten mit ···) benutzen
   dieselben Funktionen. Der Schalter "In Heute" ist wie dort kalender.js
   (listeInHeute / setzeListeInHeute, je Geraet und Konto).

   Die Reihenfolge ist neu: sie liegt je Person in der Datenbank
   (board_members.position, /api/listen/reihenfolge) und gilt damit auf allen
   Geraeten.

   Anker sind alle Knoepfe mit der Klasse .lw-anker: der Titel (ansichten.js,
   dAktualisieren) und die Ueberschrift "Bereiche · Liste" in der Seitenleiste
   (dSeiteZeichnen) - am PC ist bei einem einzelnen Bereich der Titel
   ausgeblendet, dort kommt man ueber die Seitenleiste an die Listen.
   ==================================================================== */

const LW_MAX_EIGENE = 2;   // wie MAX_EIGENE_LISTEN in functions/_lib/listen.js

const LW_SYM = {
  haken: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  pfeil: '<svg class="lw-pfeil" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>',
  plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  griff: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="6" r="1.7"/><circle cx="15" cy="6" r="1.7"/><circle cx="9" cy="12" r="1.7"/><circle cx="15" cy="12" r="1.7"/><circle cx="9" cy="18" r="1.7"/><circle cx="15" cy="18" r="1.7"/></svg>',
  mehr: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5.5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="18.5" cy="12" r="1.9"/></svg>',
};

let lwOffen = false;          // false | "pop" (PC/iPad) | "blatt" (Handy)
let lwHuelle = null;          // das Element mit allem Drin, haengt am body
let lwAnker = null;           // der Knopf, an dem das Fenster haengt
let lwBearb = false;          // Bearbeiten-Modus
let lwMenue = null;           // id der Liste mit offenem ···-Menue
let lwUmb = null;             // id der Liste, die gerade umbenannt wird
let lwLoesch = null;          // id der Liste mit offener Rueckfrage
let lwNeu = false;            // Namensfeld fuer eine neue Liste
let lwZieht = null;           // laufender Zug am Griff
let lwNurBearb = false;       // Handy, aus den Einstellungen: ✓ schliesst, es gibt nichts zu waehlen

function lwEsc(t) {
  return String(t).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// ---------- Der Knopf im Titel / in der Seitenleiste ----------
window.lwKnopf = function (text, klasse) {
  const k = document.createElement("button");
  k.type = "button";
  k.className = "lw-anker " + (klasse || "");
  k.setAttribute("aria-haspopup", "dialog");
  k.setAttribute("aria-expanded", String(!!lwOffen));
  const t = document.createElement("span");
  t.className = "lw-anker-text";
  t.textContent = text;
  k.append(t);
  k.insertAdjacentHTML("beforeend", LW_SYM.pfeil);
  return k;
};

function lwAriaSetzen(offen) {
  for (const k of document.querySelectorAll(".lw-anker")) k.setAttribute("aria-expanded", String(offen));
}

// ---------- Zeilen ----------
function lwZahl(b) {
  const d = daten[b.id];
  return d && Array.isArray(d.todos) ? d.todos.filter(t => !t.done).length : 0;
}

function lwSub(b) {
  if (b.istEigen) {
    if (b.mitglieder > 0) return `geteilt mit ${b.mitglieder}`;
    return b.geteilt ? "Link erstellt" : "";
  }
  return b.besitzerName ? `geteilt von ${b.besitzerName}` : "mit dir geteilt";
}

function lwMenueHtml(b) {
  const id = lwEsc(b.id);
  const p = (a, text, rot) => `<button type="button" role="menuitem" class="${rot ? "rot" : ""}" data-a="${a}" data-id="${id}">${text}</button>`;
  if (!b.istEigen) return `<div class="lw-menue" role="menu">${p("verkn", "Verknüpfung lösen", true)}</div>`;
  return `<div class="lw-menue" role="menu">${p("teilen", b.geteilt ? "Link kopieren" : "Teilen")}`
    + (b.mitglieder > 0 || b.geteilt ? p("zugriff", "Zugriff verwalten") : "")
    + `${p("umb", "Umbenennen")}<hr>${p("loesch", "Liste löschen", true)}</div>`;
}

function lwLoeschZeile(b) {
  const id = lwEsc(b.id);
  const n = daten[b.id] && Array.isArray(daten[b.id].todos) ? daten[b.id].todos.length : 0;
  const titel = b.istEigen ? `„${b.name}“ löschen?` : `Verknüpfung zu „${b.name}“ lösen?`;
  const klein = b.istEigen
    ? `${n} ToDo${n === 1 ? " wird" : "s werden"} mit gelöscht${b.mitglieder > 0 ? " – auch bei den anderen" : ""}.`
    : `Die Liste bleibt bei ${b.besitzerName || "den anderen"}.`;
  return `<div class="lw-zeile bestaet" data-id="${id}"><span class="lw-text"><span class="lw-name">${lwEsc(titel)}</span>`
    + `<small class="lw-sub">${lwEsc(klein)}</small></span>`
    + `<button type="button" class="lw-text-knopf" data-a="loesch-nein">Abbrechen</button>`
    + `<button type="button" class="lw-rot" data-a="loesch-ja" data-id="${id}">${b.istEigen ? "Löschen" : "Lösen"}</button></div>`;
}

function lwUmbZeile(b) {
  const id = lwEsc(b.id);
  return `<div class="lw-zeile bestaet" data-id="${id}"><input class="lw-feld" value="${lwEsc(b.name)}" maxlength="80" aria-label="Neuer Name">`
    + `<button type="button" class="lw-text-knopf" data-a="umb-nein">Abbrechen</button>`
    + `<button type="button" class="lw-text-knopf fett" data-a="umb-ja" data-id="${id}">Sichern</button></div>`;
}

function lwZeile(b) {
  if (lwLoesch === b.id) return lwLoeschZeile(b);
  if (lwUmb === b.id) return lwUmbZeile(b);
  const id = lwEsc(b.id);
  const an = b.id === aktiveListe;
  const sub = lwSub(b);
  const text = `<span class="lw-text"><span class="lw-name">${lwEsc(b.name)}</span>${sub ? `<small class="lw-sub">${lwEsc(sub)}</small>` : ""}</span>`;
  let h = `<div class="lw-zeile" data-id="${id}">`;
  if (lwBearb && lwOffen === "blatt") {
    h += `<span class="lw-griff" aria-label="Reihenfolge ändern">${LW_SYM.griff}</span>`
      + `<button type="button" class="lw-zk" data-a="detail" data-id="${id}">${text}<span class="lw-weiter" aria-hidden="true">›</span></button>`;
  } else if (lwBearb) {
    const inHeute = !!window.listeInHeute?.(b.id);
    h += `<span class="lw-griff" aria-label="Reihenfolge ändern">${LW_SYM.griff}</span>`
      + `<span class="lw-zk aus">${text}</span>`
      + `<button type="button" class="lw-sw${inHeute ? " an" : ""}" role="switch" aria-checked="${inHeute}" aria-label="${lwEsc(b.name)}: in Heute zeigen" data-a="heute" data-id="${id}"><i></i></button>`
      + `<button type="button" class="lw-mehr${lwMenue === b.id ? " an" : ""}" aria-haspopup="menu" aria-expanded="${lwMenue === b.id}" aria-label="Mehr zu ${lwEsc(b.name)}" data-a="menue" data-id="${id}">${LW_SYM.mehr}</button>`
      + (lwMenue === b.id ? lwMenueHtml(b) : "");
  } else {
    h += `<button type="button" class="lw-zk${an ? " an" : ""}"${an ? ' aria-current="true"' : ""} data-a="liste" data-id="${id}">`
      + `<span class="lw-haken">${an ? LW_SYM.haken : ""}</span>${text}<span class="lw-zahl">${lwZahl(b)}</span></button>`;
  }
  return h + "</div>";
}

function lwNeuHtml() {
  if (lwNeu) {
    return `<div class="lw-zeile bestaet"><input class="lw-feld" placeholder="Name der neuen Liste" maxlength="80" aria-label="Name der neuen Liste">`
      + `<button type="button" class="lw-text-knopf" data-a="neu-nein" aria-label="Abbrechen" title="Abbrechen">${BLATT_KREUZ}</button>`
      + `<button type="button" class="lw-text-knopf fett" data-a="neu-ja" aria-label="Anlegen" title="Anlegen">${BLATT_HAKEN}</button></div>`;
  }
  const voll = listen.filter(b => b.istEigen).length >= LW_MAX_EIGENE;
  return `<button type="button" class="lw-neu" data-a="neu"${voll ? " disabled" : ""}><span class="lw-plus">${LW_SYM.plus}</span>`
    + `<span class="lw-text"><span class="lw-name">Neue Liste …</span>`
    + (voll ? '<small class="lw-sub">Mehr als zwei eigene Listen gehen (noch) nicht.</small>' : "")
    + `</span></button>`;
}

function lwInhaltHtml() {
  const zeilen = listen.map(lwZeile).join("");
  const spalten = lwBearb && lwOffen === "pop"
    ? '<div class="lw-spalten"><span class="lw-sp-sw">In Heute</span><span class="lw-sp-mehr"></span></div>'
    : "";
  if (lwOffen === "blatt") {
    // Kopf wie in den anderen Blaettern: ✕ links, Titel mittig, rechts Stift oder ✓.
    const rechts = lwBearb
      ? `<button type="button" class="kopf-rund kopf-ok" aria-label="Fertig" title="Fertig" data-a="bearb-ende">${BLATT_HAKEN}</button>`
      : `<button type="button" class="kopf-rund" aria-label="Bearbeiten" title="Bearbeiten" data-a="bearb">${symbolSvg("stift")}</button>`;
    const kopf = `<div class="blatt-kopf"><div class="blatt-links"><button type="button" class="kopf-rund kopf-abbrechen" aria-label="Schließen" data-a="zu">${BLATT_KREUZ}</button></div>`
      + `<span class="blatt-titel">${lwBearb ? "Listen bearbeiten" : "Liste wählen"}</span>`
      + `<div class="blatt-rechts">${rechts}</div></div>`;
    return `${kopf}${spalten}<div class="lw-karte lw-liste">${zeilen}</div><div class="lw-karte">${lwNeuHtml()}</div>`;
  }
  const kopf = lwBearb
    ? '<span>Listen bearbeiten</span><button type="button" class="lw-text-knopf fett" data-a="bearb-ende" aria-label="Fertig" title="Fertig">' + BLATT_HAKEN + '</button>'
    : '<span>Liste wählen</span><button type="button" class="lw-text-knopf" data-a="bearb" aria-label="Bearbeiten" title="Bearbeiten">' + symbolSvg("stift") + '</button>';
  return `<div class="lw-kopf">${kopf}</div>${spalten}<div class="lw-liste">${zeilen}</div><hr>${lwNeuHtml()}`;
}

function lwZeichnen() {
  if (!lwHuelle) return;
  const inhalt = lwHuelle.querySelector(".lw-inhalt");
  inhalt.innerHTML = lwInhaltHtml();
  // Am Handy sitzt der Kopf wie in den anderen Blaettern direkt im Kasten:
  // so bleibt er beim Scrollen stehen und traegt den Griff.
  const kopf = inhalt.querySelector(":scope > .blatt-kopf");
  if (kopf) {
    inhalt.parentElement.querySelector(":scope > .blatt-kopf")?.remove();
    inhalt.before(kopf);
  }
  const feld = inhalt.querySelector("input.lw-feld");
  if (feld) { feld.focus(); feld.select(); }
  // Ein Menue am unteren Rand klappt nach oben, sonst waere es abgeschnitten.
  const m = inhalt.querySelector(".lw-menue");
  if (m && m.getBoundingClientRect().bottom > innerHeight - 8) m.classList.add("oben");
}

// ---------- Auf- und zumachen ----------
function lwPlatzieren() {
  const pop = lwHuelle && lwHuelle.querySelector(".lw-pop");
  if (!pop) return;
  if (!lwAnker || !lwAnker.isConnected) lwAnker = document.querySelector(".lw-anker");
  if (!lwAnker) return;
  // Erst nach links oben stellen und messen, wo der Koordinatenursprung des Fensters liegt -
  // dann stimmt die Rechnung, egal ob body oder html der Bezug ist.
  pop.style.left = "0px";
  pop.style.top = "0px";
  const o = pop.getBoundingClientRect();
  const r = lwAnker.getBoundingClientRect();
  const links = Math.min(Math.max(r.left - 10, 8), innerWidth - pop.offsetWidth - 8);
  pop.style.left = (links - o.left) + "px";
  pop.style.top = (r.bottom + 8 - o.top) + "px";
}

function lwOeffnen(anker, nurBearb) {
  if (lwOffen) { lwSchliessen(); return; }
  lwBearb = lwNurBearb = !!nurBearb; lwMenue = lwUmb = lwLoesch = null; lwNeu = false;
  lwAnker = anker;
  const klein = dKlein();
  lwOffen = klein ? "blatt" : "pop";
  const huelle = document.createElement("div");
  // Am Handy ein Blatt wie die anderen: Griff, Stufen, Wischen und das Hinausgleiten
  // macht blatt.js.
  huelle.className = klein ? "lw-huelle admin-popup blatt-fenster lw-fenster" : "lw-huelle";
  huelle.innerHTML = klein
    ? '<div class="admin-popup-box lw-blatt" role="dialog" aria-label="Liste wählen"><div class="lw-inhalt"></div></div>'
    : '<div class="lw-pop" role="dialog" aria-label="Liste wählen"><div class="lw-inhalt"></div></div>';
  document.body.appendChild(huelle);
  lwHuelle = huelle;
  huelle.addEventListener("click", lwKlick);
  huelle.addEventListener("keydown", lwTaste);
  lwZeichnen();
  if (!klein) lwPlatzieren();
  lwAriaSetzen(true);
}

function lwSchliessen() {
  if (!lwOffen) return;
  const huelle = lwHuelle;
  lwOffen = false; lwHuelle = null; lwBearb = false;
  lwMenue = lwUmb = lwLoesch = null; lwNeu = false; lwZieht = null;
  lwAriaSetzen(false);
  huelle.remove();
}

// Nach Umbenennen, Loeschen, Anlegen: Titel, Seitenleiste und das Fenster selbst nachziehen.
function lwNachAenderung() {
  dAktualisieren();
  dSeiteZeichnen();
  lwZeichnen();
}

// ---------- Klicks im Fenster ----------
async function lwKlick(e) {
  if (!lwOffen) return;
  const k = e.target.closest("[data-a]");
  const a = k ? k.dataset.a : null;
  const id = k ? k.dataset.id : null;
  const b = id ? listen.find(x => x.id === id) : null;
  // Ein Klick irgendwo sonst im Fenster macht ein offenes ···-Menue zu.
  const imMenue = !!e.target.closest(".lw-menue, .lw-mehr");
  if (lwMenue && !imMenue) lwMenue = null;
  if (!a) { lwZeichnen(); return; }
  switch (a) {
    case "zu": lwSchliessen(); return;
    case "bearb": lwBearb = true; lwMenue = null; break;
    case "bearb-ende":
      if (lwNurBearb) { lwSchliessen(); return; }
      lwBearb = false; lwMenue = lwUmb = lwLoesch = null;
      break;
    case "detail": if (b) listeBlatt(b); return;
    case "liste":
      if (b && b.id !== aktiveListe) wechsleListe(b.id);
      lwSchliessen();
      return;
    case "heute":
      if (b) window.setzeListeInHeute?.(b.id, !window.listeInHeute?.(b.id));
      break;
    case "menue": lwMenue = lwMenue === id ? null : id; break;
    case "teilen":
      lwMenue = null;
      lwZeichnen();
      if (b) await teileListe(b);
      break;
    case "zugriff":
      lwSchliessen();
      if (b) { oeffneEinstellungen(); oeffneMitglieder(b); }
      return;
    case "umb": lwMenue = null; lwUmb = id; break;
    case "umb-nein": lwUmb = null; break;
    case "umb-ja": {
      const f = lwHuelle && lwHuelle.querySelector("input.lw-feld");
      const name = f ? f.value.trim() : "";
      lwUmb = null;
      if (b && name) await benenneListeMit(b, name);
      lwNachAenderung();
      return;
    }
    case "loesch": case "verkn": lwMenue = null; lwLoesch = id; break;
    case "loesch-nein": lwLoesch = null; break;
    case "loesch-ja":
      lwLoesch = null;
      if (b) { if (b.istEigen) await loescheListe(b, false); else await verlasseListe(b, false); }
      lwNachAenderung();
      return;
    case "neu": {
      if (lwOffen !== "blatt") { lwNeu = true; break; }
      // Am Handy ein eigenes Blatt statt eines Felds in der Zeile.
      const vorher = listen.length;
      await neueListeAnlegen();
      if (listen.length <= vorher) break;
      if (lwBearb) lwNachAenderung(); else lwSchliessen();
      return;
    }
    case "neu-nein": lwNeu = false; break;
    case "neu-ja": {
      const f = lwHuelle && lwHuelle.querySelector("input.lw-feld");
      const name = f ? f.value.trim() : "";
      lwNeu = false;
      if (name) {
        const vorher = listen.length;
        await neueListeAnlegen(name);
        // Angelegt: die neue Liste ist offen, das Fenster hat seine Arbeit getan.
        if (listen.length > vorher) { lwSchliessen(); return; }
      }
      break;
    }
    default: return;
  }
  lwZeichnen();
}

// ---------- Handy: das Blatt EINER Liste ----------
// ✓ sichert Name und Schalter; Teilen, Zugriff und Loeschen wirken sofort.
function listeBlatt(liste) {
  const id = liste.id;
  const aktuell = () => listen.find(x => x.id === id);
  const vorherHeute = !!window.listeInHeute?.(id);
  const neu = (art, klasse, text) => {
    const el = document.createElement(art);
    if (klasse) el.className = klasse;
    if (text) el.textContent = text;
    return el;
  };
  const overlay = neu("div", "admin-popup eingabe-popup blatt-fenster listen-blatt");
  const box = neu("div", "admin-popup-box");
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-label", "Liste bearbeiten");

  let feld = null, waechter = null;
  const zu = () => {
    waechter?.disconnect();
    if (overlay.contains(document.activeElement)) document.activeElement.blur();
    overlay.remove();
  };
  const heute = neu("input");
  heute.type = "checkbox";
  heute.checked = vorherHeute;
  const sichern = async () => {
    const b = aktuell();
    const name = feld ? feld.value.trim() : b?.name;
    if (!name) return;
    const an = heute.checked;
    zu();
    if (!b) return;
    if (an !== vorherHeute) window.setzeListeInHeute?.(id, an);
    if (name !== b.name) await benenneListeMit(b, name);
    lwNachAenderung();
  };
  box.append(blattKopf({ titel: "Liste", zu, ok: sichern, okText: "Sichern" }).kopf);

  if (liste.istEigen) {
    feld = neu("input", "eingabe-feld");
    feld.type = "text";
    feld.value = liste.name;
    feld.maxLength = 80;
    feld.setAttribute("autocomplete", "off");
    feld.setAttribute("enterkeyhint", "done");
    // Ohne das Wort "Name", damit iOS hoffentlich keinen Kontakt zum Einsetzen
    // anbietet (am Geraet noch nicht geprueft).
    feld.setAttribute("aria-label", "Titel der Liste");
    feld.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); sichern(); } });
    box.append(feld);
  } else box.append(neu("p", "listen-titel", liste.name));
  const info = neu("p", "listen-hinweis", lwSub(liste));
  box.append(info);

  const schalter = neu("label", "lw-karte listen-schalter");
  const spur = neu("span", "switch-track");
  spur.append(neu("span", "switch-thumb"));
  const huelle = neu("span", "switch");
  huelle.append(heute, spur);
  schalter.append(neu("span", "", "In Heute zeigen"), huelle);
  box.append(schalter, neu("p", "listen-hinweis", "Ihre ToDos stehen dann unter Heute und Überfällig. Gilt nur auf diesem Gerät."));

  const knopf = (text, tun, klasse) => {
    const k = neu("button", "listen-aktion" + (klasse ? " " + klasse : ""), text);
    k.type = "button";
    k.addEventListener("click", tun);
    return k;
  };
  const aktionen = neu("div", "lw-karte listen-aktionen");
  box.append(aktionen);
  // Neu zeichnen, was sich durch Teilen oder Zugriff aendert.
  const zeichne = () => {
    const b = aktuell();
    if (!b) return;
    info.textContent = lwSub(b);
    info.hidden = !info.textContent;
    aktionen.replaceChildren();
    if (b.istEigen) {
      aktionen.append(knopf(b.geteilt ? "Link kopieren" : "Teilen", async () => { await teileListe(b); zeichne(); }));
      if (b.mitglieder > 0 || b.geteilt) aktionen.append(knopf("Zugriff verwalten", () => oeffneMitglieder(b)));
    }
    aktionen.hidden = !aktionen.childElementCount;
  };
  zeichne();

  const weg = neu("div", "lw-karte listen-aktionen");
  weg.append(knopf(liste.istEigen ? "Liste löschen" : "Verknüpfung lösen", async () => {
    const b = aktuell();
    if (!b) return;
    if (b.istEigen) await loescheListe(b); else await verlasseListe(b);
    if (aktuell()) return;   // abgebrochen oder nicht geklappt
    zu();
    lwNachAenderung();
  }, "rot"));
  box.append(weg);

  overlay.append(box);
  document.body.append(overlay);
  // Kommt das Blatt nach "Zugriff" wieder nach vorn, stimmen die Zeilen wieder.
  waechter = new MutationObserver(() => { if (!overlay.classList.contains("blatt-darunter")) zeichne(); });
  waechter.observe(overlay, { attributes: true, attributeFilter: ["class"] });
}

// Am Handy ist "Listen" in den Einstellungen nur noch die Tuer zum Blatt.
document.getElementById("listenKarten").closest("details").querySelector("summary").addEventListener("click", e => {
  if (!dKlein()) return;
  e.preventDefault();
  lwOeffnen(null, true);
});

// Enter im Namensfeld = der Knopf daneben; Escape macht erst die Eingabe, dann das Menue,
// dann das ganze Fenster zu.
function lwTaste(e) {
  if (e.key === "Enter" && e.target.matches("input.lw-feld")) {
    e.preventDefault();
    e.target.closest(".lw-zeile")?.querySelector('[data-a="umb-ja"], [data-a="neu-ja"]')?.click();
  }
}
document.addEventListener("keydown", e => {
  if (e.key !== "Escape" || !lwOffen) return;
  e.stopImmediatePropagation();
  e.preventDefault();
  if (lwUmb || lwLoesch || lwNeu) { lwUmb = lwLoesch = null; lwNeu = false; lwZeichnen(); }
  else if (lwMenue) { lwMenue = null; lwZeichnen(); }
  else lwSchliessen();
}, true);

// Den Anker anklicken oeffnet/schliesst; ein Klick ausserhalb des Fensters (nur PC - am Handy
// deckt der Schleier alles ab) macht es zu. Der Pfad statt e.target: der Klick im Fenster
// baut dessen Inhalt neu, e.target waere dann schon abgehaengt.
document.addEventListener("click", e => {
  const k = e.target.closest(".lw-anker");
  if (k) { lwOeffnen(k); return; }
  if (lwOffen !== "pop") return;
  const pfad = e.composedPath();
  if (pfad.some(n => n.classList && n.classList.contains("lw-pop"))) return;
  lwSchliessen();
});

window.addEventListener("resize", () => {
  if (!lwOffen) return;
  // Die Tastatur am Handy aendert die Hoehe - nur ein Wechsel zwischen PC- und Handy-Form zaehlt.
  if ((lwOffen === "blatt") !== dKlein()) lwSchliessen();
  else if (lwOffen === "pop") lwPlatzieren();
});

// ---------- Reihenfolge ziehen ----------
document.addEventListener("pointerdown", e => {
  const g = e.target.closest(".lw-griff");
  if (!g || !lwHuelle || lwUmb || lwLoesch) return;
  const zeilen = [...g.closest(".lw-liste").querySelectorAll(".lw-zeile")];
  const zeile = g.closest(".lw-zeile");
  const i = zeilen.indexOf(zeile);
  lwMenue = null;
  lwHuelle.querySelector(".lw-menue")?.remove();
  lwZieht = { zeilen, zeile, i, nach: i, y0: e.clientY, r: zeilen.map(z => z.getBoundingClientRect()) };
  zeile.classList.add("zieht");
  e.preventDefault();
});
document.addEventListener("pointermove", e => {
  if (!lwZieht) return;
  const { zeilen, zeile, i, r } = lwZieht;
  const dy = e.clientY - lwZieht.y0;
  const h = r[i].height;
  const mitte = r[i].top + h / 2 + dy;
  zeile.style.transform = `translateY(${dy}px)`;
  let nach = i;
  zeilen.forEach((z, k) => {
    const m = r[k].top + r[k].height / 2;
    if (k < i && mitte < m) nach = Math.min(nach, k);
    if (k > i && mitte > m) nach = Math.max(nach, k);
  });
  zeilen.forEach((z, k) => {
    if (k === i) return;
    z.style.transform = (nach < i && k >= nach && k < i) ? `translateY(${h}px)`
      : (nach > i && k <= nach && k > i) ? `translateY(${-h}px)` : "";
  });
  lwZieht.nach = nach;
});
function lwZugEnde() {
  if (!lwZieht) return;
  const { zeilen, i, nach } = lwZieht;
  lwZieht = null;
  const ids = zeilen.map(z => z.dataset.id);
  const [x] = ids.splice(i, 1);
  ids.splice(nach, 0, x);
  if (nach === i) lwZeichnen(); else lwReihenfolge(ids);
}
document.addEventListener("pointerup", lwZugEnde);
document.addEventListener("pointercancel", lwZugEnde);

// Neue Reihenfolge uebernehmen und an den Server schicken. Klappt das nicht (kein Netz), geht
// die Anzeige auf die alte zurueck - sonst waere sie beim naechsten Start wieder anders.
async function lwReihenfolge(ids) {
  const alt = listen.map(b => b.id);
  const nach = ids.map(i => listen.find(b => b.id === i)).filter(Boolean);
  if (nach.length !== listen.length) { lwZeichnen(); return; }
  const setze = reihe => {
    listen.splice(0, listen.length, ...reihe);
    speichereCacheLokal();
    zeichneListen();
    lwZeichnen();
  };
  setze(nach);
  try {
    const res = await fetch("/api/listen/reihenfolge", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids }),
    });
    if (!res.ok) throw new Error("Server: " + res.status);
  } catch (e) {
    setze(alt.map(i => listen.find(b => b.id === i)).filter(Boolean));
    snackInfo("Reihenfolge konnte nicht gespeichert werden.");
  }
}

// Titel und Seitenleiste enthalten jetzt den Knopf - einmal neu zeichnen, falls ansichten.js
// schon vor diesem Skript gezeichnet hat.
dAktualisieren();
dSeiteZeichnen();
