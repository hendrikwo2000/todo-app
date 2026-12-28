"use strict";

/* ====================================================================
   Fenster als Blatt von unten - nur am Handy (html.d-klein).
   Drei Stufen wie bei iOS: Mitte, oben, zu. Neu, Bearbeiten und Termin oeffnen
   in der Mitte, die grossen (Gewohnheiten, Zeiterfassung, Statistik) oben. Ein
   kurzer Wisch geht eine Stufe weiter; ein kraeftiger oder weiter Zug nach
   unten schliesst auch von ganz oben (siehe blattGanzZu).
   Die kurzen Fenster (KURZ) sind nur so hoch wie ihr Inhalt: offen oder zu,
   ein Wisch nach unten schliesst.
   Zu (auch durch einen Tipp darueber) ist wie das ✕ - ohne zu speichern, bei
   geaenderten Feldern mit Rueckfrage.
   Dazu jedes Fenster mit der Klasse "blatt-fenster": Loeschen, Zugriff, alle
   Rueckfragen, Texteingaben, "Liste waehlen", je Liste ihr Blatt, im Kalender
   Monatswahl und Filter. Einstellungen und Hilfe bleiben Seiten.
   Das Aussehen steht am Ende von design-d.css.
   ==================================================================== */

// Die beiden gelten auch fuer die Tageskarte (kalender.js), damit sich alle
// Blaetter gleich anfuehlen.

// Tempo des Fingers ueber die letzten 100 ms: px je ms, nach unten positiv.
function blattTempo(spur, y, zeit) {
  spur.push({ y, zeit });
  while (spur.length > 2 && zeit - spur[0].zeit > 100) spur.shift();
  return (y - spur[0].y) / Math.max(1, zeit - spur[0].zeit);
}

// Von ganz oben gleich zu, wie bei iOS: es zaehlt, wo das Blatt mit seinem Tempo
// noch hinliefe. So reicht ein weiter Zug, ein kraeftiger Wisch oder beides
// zusammen. zuUnter = unter dieser Hoehe waere es auch aus der Mitte zu.
const BLATT_AUSLAUF = 200;   // ms; groesser = geht leichter ganz zu
function blattGanzZu(hoehe, tempo, zuUnter) {
  return hoehe - tempo * BLATT_AUSLAUF < zuUnter;
}

{
  const BLAETTER = "#anlegenPopup, #bearbeitenPopup, #kalTerminPopup, #gewDialog, #gewTagDialog, #ztDialog, "
    + "#gewFenster, #zeitFenster, #timerPopup, .bereich-fenster, .thema-fenster, .blatt-fenster";
  const SCHUBS = 0.5;       // px je ms
  const MITTE = 0.58;       // Anteil der Bildschirmhoehe (wie in design-d.css)
  const WEG = 0.3;          // so weit (Anteil von MITTE) unter die Mitte = zu

  const KURZ = ".blatt-fenster, .bereich-fenster, .thema-fenster";   // so hoch wie der Inhalt
  const amHandy = () => document.documentElement.classList.contains("d-klein");
  const kasten = f => f.querySelector(":scope > .admin-popup-box, :scope > .kal-popup-box");
  // Mit offener Tastatur fuellt das Blatt den ganzen Bildschirm, auch hinter ihr.
  let groesste = 0;   // Hoehe des Bildschirms ohne Tastatur
  const mitTastatur = () => document.documentElement.classList.contains("tastatur-offen");
  const sichtbar = () => mitTastatur() ? groesste : window.visualViewport?.height || window.innerHeight;
  const maxHoehe = () => {
    const oben = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--oben")) || 0;
    return sichtbar() - Math.max(14, oben);
  };
  const mitte = () => Math.round((mitTastatur() ? groesste : window.innerHeight) * MITTE);

  // ---------- Schliessen ----------
  const ZU = {
    anlegenPopup: () => schliesseAnlegen(),
    bearbeitenPopup: () => document.getElementById("bearbeitenKopfZu").click(),
    kalTerminPopup: () => schliesseTerminFormular(),
    gewDialog: f => { f.hidden = true; },
    gewTagDialog: f => { f.hidden = true; },
    ztDialog: () => ztSchliesseDialog(),
    // Der sichtbare Knopf oben links: ✕, oder der Rueckweg in die Einstellungen.
    gewFenster: f => f.querySelector(".ein-zurueck:not([hidden]), .ein-schliessen").click(),
    zeitFenster: f => f.querySelector(".ein-zurueck:not([hidden]), .ein-schliessen").click(),
    timerPopup: () => ztSchliesse(),
  };

  // Stand der Felder beim Oeffnen - fuer die Fenster ohne eigene Pruefung.
  const ausgang = new WeakMap();
  const stand = f => JSON.stringify([
    [...f.querySelectorAll("input, textarea, select")].map(e => e.type === "checkbox" || e.type === "radio" ? e.checked : e.value),
    [...f.querySelectorAll("[aria-pressed], [aria-selected]")].map(e => e.getAttribute("aria-pressed") || e.getAttribute("aria-selected")),
    [...f.querySelectorAll(".bereich-farbe-zeile, .zt-dd")].map(e => e.textContent),
  ]);

  function geaendert(f) {
    if (f.id === "gewFenster" || f.id === "zeitFenster" || f.id === "timerPopup") return false;
    // Die abgetippte Adresse vor dem Loeschen ist nichts, was man verlieren kann.
    if (f.matches(".ein-blatt")) return false;
    if (f.id === "kalTerminPopup") {
      const t = formularFelder;
      if (!t || (t.modus !== "neu" && t.modus !== "bearbeiten")) return false;
      return terminGeaendert(t) || (t.modus === "neu" && !!(t.titel.trim() || t.notiz.trim()));
    }
    if (f.id === "bearbeitenPopup") {
      // Abgehakte Unterpunkte sind schon gespeichert - nur Felder und Getipptes zaehlen.
      return bearbeitenStandFelder() !== bearbeitenAusgang || JSON.parse(bearbeitenStandUp())[1] !== "";
    }
    if (f.id === "anlegenPopup") {
      return !!(anlegenTitel.value.trim() || anlegenNotiz.value.trim() || anlegenUpNeu.value.trim() || anlegenPunkte.length);
    }
    return ausgang.has(f) && ausgang.get(f) !== stand(f);
  }

  // Ein getippter Unterpunkt wird beim Verlassen seines Felds gespeichert - und die
  // Rueckfrage nimmt den Fokus. Deshalb vorher beiseitelegen; zurueck gibt's die
  // Felder nur, wenn man doch bleibt.
  function legeGetipptesBeiseite(f) {
    if (f.id !== "bearbeitenPopup") return () => {};
    const felder = [bearbeitenUpNeu, ...bearbeitenUpListe.querySelectorAll(".bearbeiten-up-text")];
    const werte = felder.map(x => x.value);
    for (const feld of felder) {
      const echt = state.unterpunkte.find(u => u.id === feld.dataset.upId);
      feld.value = echt ? echt.text : "";
    }
    return () => felder.forEach((feld, i) => { feld.value = werte[i]; });
  }

  let fragt = false;
  async function schliesse(f) {
    // Waehrend "Verwerfen?" offen ist, bewegt sich nur noch diese Rueckfrage selbst.
    if (fragt && !f.matches(".rueckfrage-blatt")) return false;
    if (geaendert(f)) {
      fragt = true;
      const zurueck = legeGetipptesBeiseite(f);
      const ja = await bestaetigen({ titel: "Änderungen verwerfen?", okText: "Verwerfen", icon: "✏️" });
      fragt = false;
      if (!ja) { zurueck(); return false; }
    }
    if (ZU[f.id]) ZU[f.id](f);
    else f.querySelector(".kopf-abbrechen")?.click();
    return true;
  }

  const alle = () => [...document.querySelectorAll(BLAETTER)].filter(f => !f.matches(".blatt-geist"));

  // ---------- Hinausgleiten ----------
  // Die Fenster verschwinden sofort (hidden oder remove). Damit das Blatt so
  // ruhig geht, wie es kommt, gleitet an seiner Stelle eine Kopie hinaus. Sie
  // entsteht im Moment davor, solange der Inhalt noch da ist.
  const HIDDEN = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "hidden");
  const vorbereitet = new WeakSet();
  function hinaus(f) {
    if (vorbereitet.has(f) || f.matches(".blatt-geist")) return;
    vorbereitet.add(f);
    Object.defineProperty(f, "hidden", {
      configurable: true,
      get() { return HIDDEN.get.call(this); },
      set(v) { if (v && !HIDDEN.get.call(this)) geist(this); HIDDEN.set.call(this, v); },
    });
    f.remove = () => { geist(f); Element.prototype.remove.call(f); };
  }

  function geist(f) {
    // Beim Wechsel ToDo | Termin bleibt es bei dem einen Blatt.
    if (!amHandy() || window.blattWechsel || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const tag = f.id === "kalTagPopup";
    const box = tag ? f.querySelector('.kal-tagkarte[data-schritt="0"]') : kasten(f);
    if (!f.isConnected || !box?.offsetHeight) return;
    const g = f.cloneNode(true);
    // Gleiche Namen wuerden Auswahlknoepfe im Original abwaehlen.
    for (const e of g.querySelectorAll("[name]")) e.removeAttribute("name");
    g.classList.add("blatt-geist");
    g.classList.remove("blatt-darunter", "zieht");
    g.setAttribute("aria-hidden", "true");
    g.inert = true;
    const teile = e => [e, ...e.querySelectorAll("*")];
    const rollen = teile(f).map(e => [e.scrollTop, e.scrollLeft]);
    const rahmen = f.getBoundingClientRect(), hoch = box.offsetHeight;
    queueMicrotask(() => {
      // Tritt ein anderes Blatt an seine Stelle oder liegt darunter noch eines,
      // bleibt es bei dem einen - ohne Hinausgleiten.
      if (!tag && alle().some(x => !x.hidden)) return;
      document.body.appendChild(g);
      const gBox = tag ? g.querySelector('.kal-tagkarte[data-schritt="0"]') : kasten(g);
      const fest = (e, name, wert) => e.style.setProperty(name, wert, "important");
      if (!tag) { fest(g, "top", rahmen.top + "px"); fest(g, "height", rahmen.height + "px"); }
      fest(g, "pointer-events", "none");
      fest(gBox, "height", hoch + "px");
      fest(gBox, "animation", "none");
      fest(gBox, "transition", "none");
      teile(g).forEach((e, i) => { if (rollen[i]) [e.scrollTop, e.scrollLeft] = rollen[i]; });
      // Dauer und Kurve wie beim Hereinfahren (design-d.css).
      const dauer = tag ? 240 : 300;
      gBox.animate([{ translate: "0 0" }, { translate: "0 100%" }],
        { duration: dauer, easing: tag ? "cubic-bezier(.32, .72, 0, 1)" : "cubic-bezier(.2, .9, .3, 1)", fill: "forwards" });
      if (!tag) {
        fest(g, "transition", `background-color ${dauer}ms ease`);
        g.offsetHeight;
        fest(g, "background-color", "transparent");
      }
      setTimeout(() => Element.prototype.remove.call(g), dauer);
    });
  }
  const tagKarte = document.getElementById("kalTagPopup");
  if (tagKarte) hinaus(tagKarte);

  // ---------- Immer nur EIN Blatt ----------
  // Kommt ueber einem Blatt ein zweites (Bereich anlegen aus "Neu", Zeit
  // nachtragen aus der Zeiterfassung) oder wechselt "Neu" zwischen ToDo und
  // Termin, soll es aussehen, als aendere sich dasselbe Blatt: das neue faehrt
  // nicht herein, uebernimmt die Hoehe, und das untere wird solange versteckt.
  const hoehe = new WeakMap();   // zuletzt gemessene Hoehe je Fenster
  const groesse = new ResizeObserver(liste => {
    for (const m of liste) if (m.target.offsetHeight) hoehe.set(m.target.parentElement, m.target.offsetHeight);
  });
  let oben = null, offenVorher = [];

  function setzeOhneUebergang(box, wert) {
    // Mit offener Tastatur gibt das CSS die volle Hoehe vor - "zieht" schaltete das
    // fuer einen Moment ab, und das Blatt sackte sichtbar ab.
    if (!mitTastatur()) box.classList.add("zieht");
    if (wert) box.style.setProperty("--blatt-h", wert);
    else box.style.removeProperty("--blatt-h");
  }

  // Ein kurzes Blatt tritt an die Stelle eines anderen: weich auf die eigene Hoehe.
  function gleiteVon(box, vorher) {
    const eigene = box.style.getPropertyValue("--blatt-h");
    const ziel = box.offsetHeight;
    if (Math.abs(ziel - vorher) < 2 || mitTastatur()) return;
    setzeOhneUebergang(box, vorher + "px");
    box.offsetHeight;   // Zwischenstand anwenden
    box.classList.remove("zieht");
    box.style.setProperty("--blatt-h", ziel + "px");
    setTimeout(() => {
      if (box.style.getPropertyValue("--blatt-h") !== ziel + "px") return;   // inzwischen anders
      if (eigene) box.style.setProperty("--blatt-h", eigene);
      else box.style.removeProperty("--blatt-h");
    }, 300);
  }

  function ordne() {
    const offen = alle().filter(f => !f.hidden)
      .map((f, i) => ({ f, i, z: Number(getComputedStyle(f).zIndex) || 0 }))
      .sort((a, b) => a.z - b.z || a.i - b.i).map(x => x.f);
    const neu = offen[offen.length - 1] || null;
    for (const f of offen) f.classList.toggle("blatt-darunter", amHandy() && f !== neu);
    if (neu !== oben && neu && oben && amHandy()) {
      const box = kasten(neu), vorher = hoehe.get(oben);
      if (box && vorher) {
        if (!offenVorher.includes(neu)) {
          // Es kommt etwas darueber (oder an die Stelle): ohne Hereinfahren, ein
          // grosses Blatt behaelt dabei die Hoehe.
          box.classList.add("ohne-anim");
          if (neu.matches(KURZ)) gleiteVon(box, vorher);
          else {
            if (vorher > box.offsetHeight) setzeOhneUebergang(box, vorher + "px");
            requestAnimationFrame(() => box.classList.remove("zieht"));
          }
        } else if (neu.matches(KURZ)) {
          gleiteVon(box, vorher);
        } else {
          // Zurueck nach unten: von der Hoehe des oberen sanft auf die eigene.
          const eigene = box.style.getPropertyValue("--blatt-h");
          setzeOhneUebergang(box, vorher + "px");
          box.offsetHeight;   // Zwischenstand anwenden
          box.classList.remove("zieht");
          if (eigene) box.style.setProperty("--blatt-h", eigene);
          else box.style.removeProperty("--blatt-h");
        }
      }
    }
    oben = neu;
    offenVorher = offen;
  }

  const zuruecksetzen = f => {
    f.classList.remove("blatt-darunter");
    const box = kasten(f);
    box?.style.removeProperty("--blatt-h");
    box?.classList.remove("ohne-anim", "zieht", "mit-tastatur");
  };
  const merke = f => {
    hinaus(f);
    const box = kasten(f);
    if (box) groesse.observe(box);
    if (f.hidden) { gibFokusAb(f); zuruecksetzen(f); }
    else ausgang.set(f, stand(f));
  };
  const beobachter = new MutationObserver(liste => {
    for (const m of liste) {
      if (m.type === "attributes") merke(m.target);
      else for (const n of m.addedNodes) if (n.nodeType === 1 && n.matches(BLAETTER) && !n.matches(".blatt-geist")) { merke(n); beobachteInhalt(n); }
    }
    ordne();
    pruefeBald();
  });
  // Inhalt, der sich neu baut (Termin), bekommt seinen Haken neu geprueft.
  const inhalt = new MutationObserver(() => pruefeBald());
  const beobachteInhalt = f => inhalt.observe(f, { childList: true, subtree: true });
  for (const f of alle()) {
    beobachter.observe(f, { attributes: true, attributeFilter: ["hidden"] });
    beobachteInhalt(f);
    const box = kasten(f);
    if (box) groesse.observe(box);
  }
  beobachter.observe(document.body, { childList: true });

  // ---------- Grauer Haken ----------
  // Beim Anlegen ohne Namen und beim Bearbeiten ohne Aenderung ist ✓ grau. Das
  // ToDo- und das Termin-Bearbeiten regeln das selbst (disabled). Hier nur eine
  // Klasse: "disabled" setzen die Fenster beim Speichern selbst.
  function hakenGrau(f) {
    const leer = sel => !f.querySelector(sel)?.value.trim();
    const gleich = () => ausgang.has(f) && ausgang.get(f) === stand(f);
    switch (true) {
      case f.id === "anlegenPopup": return leer("#anlegenTitel");
      case f.id === "kalTerminPopup": return formularFelder?.modus === "neu" && !formularFelder.titel.trim();
      case f.id === "gewDialog": return leer("#gewName") || (/bearbeiten/i.test(f.querySelector(".blatt-titel")?.textContent) && gleich());
      case f.id === "ztDialog": return !document.getElementById("ztDialogLoeschen").hidden && gleich();
      case f.matches(".konto-fenster"): return gleich();
      case f.matches(".eingabe-blatt"): return leer(".eingabe-feld") || gleich();
      case f.matches(".thema-fenster"): return leer(".eingabe-feld");
      // Bei einer fremden Liste gibt es kein Namensfeld, nur den Schalter.
      case f.matches(".listen-blatt"): return (!!f.querySelector(".eingabe-feld") && leer(".eingabe-feld")) || gleich();
      case f.matches(".bereich-fenster"):
        return leer(".eingabe-feld") || (/bearbeiten/i.test(f.querySelector(".blatt-titel")?.textContent) && gleich());
      default: return false;
    }
  }
  let pruefung = 0;
  function pruefeBald() {
    cancelAnimationFrame(pruefung);
    pruefung = requestAnimationFrame(() => {
      for (const f of alle()) {
        if (f.hidden) continue;
        const grau = amHandy() && hakenGrau(f);
        for (const k of f.querySelectorAll(".kopf-ok")) {
          k.classList.toggle("haken-grau", grau);
          if (grau) k.setAttribute("aria-disabled", "true");
          else k.removeAttribute("aria-disabled");
        }
      }
    });
  }
  for (const art of ["input", "change", "click", "keyup"]) document.addEventListener(art, pruefeBald, true);
  window.addEventListener("click", e => {
    if (e.target instanceof Element && e.target.closest(".haken-grau")) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }, true);

  // ---------- Ziehen ----------
  let zug = null, schluckeBis = 0;

  // Der naechste Vorfahr unter dem Finger, der selbst senkrecht scrollen kann.
  function scroller(ziel, box) {
    for (let el = ziel; el && el !== box.parentElement; el = el.parentElement) {
      if (el.scrollHeight - el.clientHeight > 1 && /auto|scroll/.test(getComputedStyle(el).overflowY)) return el;
    }
    return null;
  }

  function bewege(e) {
    const z = zug;
    if (!z || e.touches.length !== 1) return;
    const x = e.touches[0].clientX, y = e.touches[0].clientY;
    const dx = x - z.x, dy = y - z.y;
    if (!z.achse) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      const s = scroller(z.ziel, z.box);
      if (Math.abs(dx) > Math.abs(dy)) z.achse = "x";
      else if (z.kurz && dy < 0) z.achse = "scrollt";   // hoeher geht es nicht
      else if (s && !(dy < 0 && z.hoehe < maxHoehe() - 1) && !(dy > 0 && s.scrollTop <= 0)) z.achse = "scrollt";
      else if (!s && dy < 0 && z.hoehe >= maxHoehe() - 1) z.achse = "scrollt";
      else {
        z.achse = "blatt";
        z.box.classList.add("zieht");
      }
    }
    if (z.achse !== "blatt") return;
    if (e.cancelable) e.preventDefault();
    z.tempo = blattTempo(z.spur, y, e.timeStamp);
    z.zeit = e.timeStamp;
    z.neu = Math.round(Math.min(z.kurz ? z.hoehe : maxHoehe(), Math.max(80, z.hoehe - dy)));
    z.box.style.setProperty("--blatt-h", z.neu + "px");
  }

  function beende(e) {
    const z = zug;
    zug = null;
    if (!z) return;
    z.ziel.removeEventListener("touchmove", bewege);
    z.ziel.removeEventListener("touchend", beende);
    z.ziel.removeEventListener("touchcancel", beende);
    if (!z || z.achse !== "blatt") return;
    schluckeBis = Date.now() + 350;
    const tempo = e.timeStamp - z.zeit > 90 ? 0 : z.tempo;   // stillgehalten = kein Schubs
    const ende = e.type === "touchend";
    const hoch = ende && tempo < -SCHUBS && z.neu - z.hoehe > 30;
    const runter = ende && tempo > SCHUBS && z.hoehe - z.neu > 30;
    const halb = (mitte() + maxHoehe()) / 2;
    let ziel;
    const ganz = ende && z.hoehe - z.neu > 30 && blattGanzZu(z.neu, tempo, (z.kurz ? z.hoehe : mitte()) * (1 - WEG));
    // Kurze Fenster: zu oder zurueck auf die Hoehe des Inhalts. Hat die Tastatur
    // eines aufgezogen, nimmt ein kleiner Zug erst sie wieder weg.
    if (z.kurz) {
      const weit = runter || z.neu < z.hoehe * (1 - WEG);
      ziel = ganz || (weit && !z.gestreckt) ? "zu" : weit ? "inhalt" : "bleibt";
    }
    else if (z.vonOben) ziel = ganz ? "zu" : runter || z.neu < halb ? "mitte" : "oben";
    else if (hoch || z.neu > halb) ziel = "oben";
    else ziel = runter || z.neu < mitte() * (1 - WEG) ? "zu" : "mitte";

    if (ziel === "zu") {
      // Ohne Rueckfrage gleitet es von dort hinaus, wo der Finger es gelassen hat -
      // "zieht" bleibt dafuer stehen, sonst spraenge es mit offener Tastatur erst
      // wieder hoch.
      if (geaendert(z.fenster)) {
        z.box.classList.remove("zieht");
        if (z.kurz && !z.gestreckt) z.box.style.removeProperty("--blatt-h");
        else z.box.style.setProperty("--blatt-h", z.kurz ? "100dvh" : z.hoehe + "px");
      }
      schliesse(z.fenster);
      return;
    }
    z.box.classList.remove("zieht");
    if (z.kurz) {
      if (ziel === "inhalt") gibFokusAb(z.fenster);
      if (ziel === "bleibt" && z.gestreckt) z.box.style.setProperty("--blatt-h", "100dvh");
      else z.box.style.removeProperty("--blatt-h");
      return;
    }
    // Zurueck in die Mitte heisst: fertig getippt, die Tastatur geht mit.
    if (ziel === "mitte" && z.vonOben) gibFokusAb(z.fenster);
    z.box.style.setProperty("--blatt-h", ziel === "oben" ? "100dvh" : mitte() + "px");
  }

  // Die Folge-Ereignisse haengen am beruehrten Element: baut sich das Fenster
  // mitten in der Geste neu, kaemen sie am document nicht mehr an.
  document.addEventListener("touchstart", e => {
    if (zug) beende(e);
    if (!amHandy() || e.touches.length !== 1 || !(e.target instanceof Element)) return;
    const fenster = e.target.closest(BLAETTER);
    const box = fenster && kasten(fenster);
    if (!box || !box.contains(e.target)) return;
    if (e.target.closest(".gw-griff, .lw-griff, .kal-rad, input[type=range]")) return;
    const t = e.touches[0];
    zug = { fenster, box, ziel: e.target, x: t.clientX, y: t.clientY, hoehe: box.offsetHeight,
      kurz: fenster.matches(KURZ), gestreckt: mitTastatur() || box.style.getPropertyValue("--blatt-h") === "100dvh",
      vonOben: box.offsetHeight > (mitte() + maxHoehe()) / 2,
      neu: box.offsetHeight, achse: null, spur: [{ y: t.clientY, zeit: e.timeStamp }], zeit: e.timeStamp, tempo: 0 };
    zug.ziel.addEventListener("touchmove", bewege, { passive: false });
    zug.ziel.addEventListener("touchend", beende);
    zug.ziel.addEventListener("touchcancel", beende);
  }, { passive: true, capture: true });

  // ---------- Tipp ueber das Blatt ----------
  // Vor allen anderen Klick-Regeln: am Handy speichert er nichts mehr, er
  // schliesst wie das Runterwischen.
  window.addEventListener("click", e => {
    if (!amHandy() || !(e.target instanceof Element)) return;
    if (e.isTrusted && Date.now() < schluckeBis && e.target.closest(BLAETTER)) {
      schluckeBis = 0;
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    if (!e.target.matches(BLAETTER)) return;
    if (e.target.id === "kalTerminPopup" && formularFelder?.farbWahl) return;
    e.stopImmediatePropagation();
    schliesse(e.target);
  }, true);

  // Der Tipp darueber soll das Feld nicht verlassen (sonst speicherte er einen
  // getippten Unterpunkt, bevor die Rueckfrage kommt).
  window.addEventListener("mousedown", e => {
    // Ebenso der Umschalter ToDo | Termin: die Tastatur bleibt dabei offen.
    if (amHandy() && e.target instanceof Element
        && (e.target.matches(BLAETTER) || e.target.closest(".anlegen-reiter"))) e.preventDefault();
  }, true);

  // ---------- Fokus beim Schliessen abgeben ----------
  // Bleibt er im geschlossenen Fenster, laesst iOS die Leiste ueber der Tastatur
  // stehen, und beim naechsten Oeffnen tut focus() nichts.
  function gibFokusAb(f) {
    const feld = document.activeElement;
    if (amHandy() && feld && feld !== document.body && f.contains(feld)) feld.blur();
  }
  // Zusaetzlich schon beim Tipp auf den Knopf. Die Unterpunkte beim Bearbeiten
  // bleiben aussen vor: sie speichern beim Verlassen.
  window.addEventListener("click", e => {
    if (!(e.target instanceof Element) || !e.target.closest(".kopf-abbrechen, .kopf-ok, .ein-schliessen, .ein-zurueck")) return;
    const fenster = e.target.closest(BLAETTER);
    if (fenster && !document.activeElement?.matches(".bearbeiten-up-text, #bearbeitenPopup textarea")) gibFokusAb(fenster);
  }, true);

  // ---------- Tastatur ----------
  // Wer tippt, hat das Blatt im Vollbild (html.tastatur-offen, design-d.css). Es
  // reicht hinter die Tastatur, so scheint dort nie der Hintergrund durch; unten
  // haelt ein Abstand in Tastaturhoehe (--tastatur) die letzten Felder erreichbar.
  // --sicht-oben folgt, falls iOS die Seite doch einmal verschiebt.
  const TIPPFELD = "textarea, input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=date]):not([type=time])";
  document.addEventListener("focusin", e => {
    if (!amHandy() || !e.target.matches?.(TIPPFELD)) return;
    if (e.target.matches(".eingabe-blatt [readonly]")) return;   // Link teilen: keine Tastatur
    const fenster = e.target.closest(BLAETTER);
    const box = fenster && kasten(fenster);
    if (!box) return;
    // Faehrt das Blatt noch herein, liegt das Feld in dem Moment unten hinter der
    // kommenden Tastatur - iOS schoebe die ganze Seite nach oben. Dann nur
    // einblenden, das Feld steht gleich an seinem Platz.
    if (box.getAnimations?.().some(a => a.animationName === "blatt-hoch")) box.classList.add("mit-tastatur");
    setzeOhneUebergang(box, "100dvh");   // ohne Uebergang, sonst schiebt iOS die Seite
    requestAnimationFrame(() => box.classList.remove("zieht"));
  });
  // Fertig getippt: ein kurzes Fenster geht wieder auf die Hoehe seines Inhalts.
  // Etwas spaeter, damit ein Tipp auf einen Knopf noch dort ankommt, wo er stand.
  document.addEventListener("focusout", e => {
    const fenster = amHandy() && e.target.closest?.(BLAETTER);
    if (!fenster || !fenster.matches(KURZ)) return;
    setTimeout(() => {
      const feld = document.activeElement;
      if (feld && fenster.contains(feld) && feld.matches(TIPPFELD)) return;
      kasten(fenster)?.style.removeProperty("--blatt-h");
    }, 300);
  });
  function sichtfeld() {
    const v = window.visualViewport, h = document.documentElement;
    groesste = Math.max(groesste, v.height, window.innerHeight);
    h.style.setProperty("--sicht-oben", Math.round(v.offsetTop) + "px");
    h.style.setProperty("--sicht-hoehe", Math.round(v.height) + "px");
    h.style.setProperty("--voll", Math.round(groesste) + "px");
    h.style.setProperty("--tastatur", Math.round(groesste - v.height) + "px");
    h.classList.toggle("tastatur-offen", groesste - v.height > 150);
  }
  window.visualViewport?.addEventListener("resize", sichtfeld);
  window.visualViewport?.addEventListener("scroll", sichtfeld);
  window.addEventListener("orientationchange", () => { groesste = 0; });
}
