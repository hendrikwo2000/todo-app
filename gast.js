"use strict";

/* ====================================================================
   Gastmodus (seit 31.12.2026): erst ausprobieren, dann anmelden.
   Plan: docs/2026-12-31-gastmodus.md

   Sagt der Server beim Start "nicht angemeldet" und kennt der Browser kein
   Konto, laeuft die echte App mit Beispieldaten weiter. Ab dann beantwortet
   diese Datei alle /api/-Aufrufe aus dem Arbeitsspeicher, und localStorage
   schreibt nur noch in den Arbeitsspeicher: nach dem Neuladen ist alles weg,
   und ein spaeter angemeldetes Konto erbt nichts.

   Angemeldete kommen ueber "Konto wechseln" > "Als Gast weitermachen" hierher:
   gilt nur fuer diesen Tab (sessionStorage), die Konten bleiben angemeldet.

   Muss VOR app.js geladen werden. Alle Namen bleiben in der Huelle; nach
   aussen gibt es nur window.gast* und window.istGast.
   ==================================================================== */
(function () {
  // Diese Aufrufe gehen auch als Gast an den Server: Anmelden und Warteliste.
  const ECHT = new Set([
    "/api/auth/request-code", "/api/auth/verify-code", "/api/auth/status",
    "/api/auth/konten", "/api/waitlist",
  ]);
  const KONTO_NOETIG = "Dafür brauchst du ein Konto.";
  const SCHALTER = "gast";   // sessionStorage: dieser Tab ist freiwillig Gast

  const zwei = (n) => String(n).padStart(2, "0");
  const tagIso = (d) => `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}`;
  const inTagen = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return tagIso(d); };
  const vorTagen = (n) => new Date(Date.now() - n * 86400000).toISOString();
  const neueId = () => "gast-" + Math.random().toString(36).slice(2, 10);

  /* ------------------------------------------------------- Beispieldaten */

  let listen, daten, gewohnheiten, logs, zeiten, laeuft, flammenModus, termine;

  function liste(id, name) {
    return { id, name, rolle: "owner", istEigen: true, besitzerName: "Gast",
             geteilt: false, token: null, mitglieder: 0, stand: 0 };
  }

  function bauBeispiele() {
    listen = [liste("gast-liste", "Meine ToDos")];
    const todo = (categoryId, text, due, mehr) => Object.assign({
      id: neueId(), categoryId, themaId: null, text, note: null, due, done: false,
      order: due ? null : 0, createdAt: vorTagen(3), completedAt: null, vorlauf: null,
    }, mehr);
    daten = { "gast-liste": {
      categories: [
        { id: "g-haushalt", name: "Haushalt", farbe: "blau", promptVor: null, promptNach: null },
        { id: "g-arbeit", name: "Arbeit", farbe: "gruen", promptVor: null, promptNach: null },
        { id: "g-freizeit", name: "Freizeit", farbe: "lila", promptVor: null, promptNach: null },
      ],
      themen: [],
      todos: [
        todo("g-haushalt", "Wäsche aufhängen", inTagen(0)),
        todo("g-haushalt", "Einkaufen: Obst und Kaffee", inTagen(1)),
        todo("g-arbeit", "Angebot prüfen", inTagen(0), { wichtig: true }),
        todo("g-arbeit", "Unterlagen sortieren", null, { wichtig: true }),
        todo("g-freizeit", "Geburtstagsgeschenk besorgen", inTagen(4), { wichtig: true }),
        todo("g-freizeit", "Buch zu Ende lesen", null),
      ],
      unterpunkte: [],
    } };

    const gew = (id, name, typ, zielmenge, einheit, position) => ({
      id, name, typ, zielmenge, einheit, richtung: "mindestens", rhythmus: "taeglich",
      wochentageMaske: null, wochenziel: null, position, archiviert: false, angelegtAm: inTagen(-14),
    });
    gewohnheiten = [
      gew("g-sport", "Sport", "binaer", null, null, 0),
      gew("g-wasser", "Wasser trinken", "menge", 8, "Gläser", 1),
    ];
    logs = { "g-sport": {}, "g-wasser": {} };
    for (let i = 1; i <= 5; i++) {
      logs["g-sport"][inTagen(-i)] = { menge: 1, ziel: null, status: "erledigt" };
      logs["g-wasser"][inTagen(-i)] = { menge: i % 3 ? 8 : 5, ziel: 8, status: i % 3 ? "erledigt" : "teilweise" };
    }

    zeiten = [{
      id: "g-zeit", start: vorTagen(0.1), ende: vorTagen(0.1 - 25 / 1440), datum: inTagen(0),
      sek: 1500, todoId: null, todoText: "Angebot prüfen", listeName: "Meine ToDos",
      bereichName: "Arbeit", gekappt: false, nachgetragen: false,
    }];
    laeuft = null;
    flammenModus = "absolut";
    termine = beispielTermine();
  }

  // Die Terminfarben von Google, damit die Farbauswahl im Formular gefuellt ist.
  const PALETTE = {
    1: "#7986cb", 2: "#33b679", 3: "#8e24aa", 4: "#e67c73", 5: "#f6bf26", 6: "#f4511e",
    7: "#039be5", 8: "#616161", 9: "#3f51b5", 10: "#0b8043", 11: "#d50000",
  };
  const KALENDER_FARBE = "#0a84ff";

  function beispielTermine() {
    const t = (id, titel, tag, von, bis) => ({
      id, kalenderId: "gast-kalender", colorId: null, farbe: KALENDER_FARBE, titel, ganztags: false,
      start: `${inTagen(tag)}T${von}:00`, ende: `${inTagen(tag)}T${bis}:00`,
      ort: null, serieId: null, beschreibung: null,
    });
    return [
      t("g-t1", "Zahnarzt (Beispiel)", 0, "14:00", "14:45"),
      t("g-t2", "Essen mit Alex (Beispiel)", 0, "18:30", "20:00"),
      t("g-t3", "Teambesprechung (Beispiel)", 2, "09:00", "10:00"),
      t("g-t4", "Fußballtraining (Beispiel)", 5, "19:00", "20:30"),
    ];
  }

  // Aus dem Rumpf des Termin-Formulars (kalender.js) die Form, die die App liest.
  // Wie bei Google ist das Ende eines ganztaegigen Termins der Folgetag.
  // Wiederholungen gibt es im Gastmodus nicht: es steht nur der erste Termin.
  function terminAus(id, b) {
    const endDatum = b.endDatum || b.startDatum;
    const folgetag = new Date(endDatum + "T12:00:00");
    folgetag.setDate(folgetag.getDate() + 1);
    return {
      id, kalenderId: "gast-kalender", colorId: b.farbe || null, farbe: PALETTE[b.farbe] || KALENDER_FARBE,
      titel: b.titel, ganztags: !!b.ganztags,
      start: b.ganztags ? b.startDatum : `${b.startDatum}T${b.vonZeit}:00`,
      ende: b.ganztags ? tagIso(folgetag) : `${endDatum}T${b.bisZeit}:00`,
      ort: b.ort || null, serieId: null, beschreibung: b.notiz || null,
    };
  }

  /* -------------------------------------------------------- Gewohnheiten */

  const wochentag = (iso) => (new Date(iso + "T12:00:00").getDay() + 6) % 7;

  function zustandVon(g, menge, ziel) {
    if (g.typ === "binaer") return menge >= 1 ? "erledigt" : "offen";
    if (g.richtung === "hoechstens") return menge > ziel ? "ueberschritten" : "erledigt";
    if (menge >= ziel) return "erledigt";
    return menge > 0 ? "teilweise" : "offen";
  }

  const flamme = (g) => Object.values(logs[g.id] || {}).filter(e => e.status === "erledigt").length;

  function heuteListe(heute) {
    const aktive = gewohnheiten.filter(g => !g.archiviert);
    const sichtbar = aktive.filter(g =>
      g.rhythmus !== "wochentage" || (g.wochentageMaske & (1 << wochentag(heute))) !== 0);
    const liste = sichtbar.map(g => {
      const e = (logs[g.id] || {})[heute];
      return {
        id: g.id, name: g.name, typ: g.typ, einheit: g.einheit,
        obergrenze: g.richtung === "hoechstens",
        menge: e ? e.menge : 0, ziel: e ? e.ziel : g.zielmenge,
        zustand: e ? e.status : (g.richtung === "hoechstens" ? "ruht" : "offen"),
        straehne: flamme(g), straehneEinheit: "Tage",
        wochenziel: g.wochenziel, wochenErledigt: g.wochenziel ? 0 : null,
      };
    });
    const zaehlend = liste.filter(g => g.zustand !== "ruht");
    return {
      heute, gewohnheiten: liste, wochenFertig: [],
      erledigt: zaehlend.filter(g => g.zustand === "erledigt").length,
      gesamt: zaehlend.length, aktive: aktive.length,
    };
  }

  function gewFelder(b) {
    const typ = b.typ === "menge" ? "menge" : "binaer";
    return {
      name: String(b.name || "").trim(), typ,
      zielmenge: typ === "menge" ? Number(b.zielmenge) || 1 : null,
      einheit: typ === "menge" ? (b.einheit || null) : null,
      richtung: typ === "menge" && b.richtung === "hoechstens" ? "hoechstens" : "mindestens",
      rhythmus: b.rhythmus || "taeglich",
      wochentageMaske: b.rhythmus === "wochentage" ? Number(b.wochentageMaske) : null,
      wochenziel: b.rhythmus === "x_pro_woche" ? Number(b.wochenziel) : null,
    };
  }

  /* -------------------------------------------------------- Zeiterfassung */

  function laufend() {
    if (!laeuft) return null;
    return Object.assign({}, laeuft, { sek: Math.max(0, Math.round((Date.now() - Date.parse(laeuft.start)) / 1000)) });
  }
  function stoppe() {
    if (!laeuft) return null;
    const fertig = Object.assign(laufend(), { ende: new Date().toISOString() });
    zeiten.unshift(fertig);
    laeuft = null;
    return fertig;
  }
  const buchung = (b) => ({
    todoId: b.todoId || null, todoText: b.todoText || "",
    listeName: b.listeName || "", bereichName: b.bereichName || "",
  });
  function eintragAus(b) {
    const start = new Date(b.start), ende = new Date(b.ende);
    return Object.assign(buchung(b), {
      start: start.toISOString(), ende: ende.toISOString(), datum: b.datum || tagIso(start),
      sek: Math.max(0, Math.round((ende - start) / 1000)), gekappt: false,
    });
  }

  /* ------------------------------------------------------------ Antworten */

  // Liefert [status, koerper] oder null, wenn dafuer ein Konto noetig ist.
  function beantworte(methode, pfad, url, b) {
    const heute = url.searchParams.get("heute") || b.heute || inTagen(0);
    const weg = methode + " " + pfad.slice(5);   // ohne "/api/"

    switch (weg) {
      case "GET todos":
        return [200, { admin: false, email: "", name: "Gast", farbe: null, nutzerId: 0, listen, daten }];
      case "PUT todos": {
        const l = listen.find(x => x.id === b.boardId);
        if (!l) return [403, { error: "Kein Zugriff auf diese Liste" }];
        daten[l.id] = { categories: b.categories, themen: b.themen || [], todos: b.todos, unterpunkte: b.unterpunkte || [] };
        return [200, { ok: true, stand: ++l.stand }];
      }
      case "POST listen/neu": {
        const l = liste(neueId(), String(b.name || "").trim());
        listen.push(l);
        daten[l.id] = { categories: [], themen: [], todos: [], unterpunkte: [] };
        return [200, Object.assign({}, l)];
      }
      case "POST listen/umbenennen": {
        const l = listen.find(x => x.id === b.id);
        if (l) l.name = String(b.name || "").trim();
        return [200, { ok: true, name: l && l.name }];
      }
      case "POST listen/loeschen":
        listen = listen.filter(x => x.id !== b.id);
        delete daten[b.id];
        return [200, { ok: true }];
      case "POST listen/reihenfolge":
        return [200, { ok: true }];

      case "GET google/status":
        return [200, { moeglich: true, verbunden: true, email: "Beispiel-Kalender", schreiben: true }];
      case "GET google/termine":
        return [200, { moeglich: true, verbunden: true, email: "Beispiel-Kalender", schreiben: true,
                       palette: PALETTE, termine,
                       kalender: [{ id: "gast-kalender", name: "Beispiel", farbe: KALENDER_FARBE, primaer: true }] }];
      case "POST google/termin": {
        const id = b.neueId || neueId();
        termine = termine.filter(t => t.id !== id).concat(terminAus(id, b));
        return [200, { ok: true, id }];
      }
      case "PUT google/termin":
        termine = termine.map(t => t.id === b.id ? terminAus(b.id, b) : t);
        return [200, { ok: true }];
      case "DELETE google/termin":
        termine = termine.filter(t => t.id !== b.id);
        return [200, { ok: true }];

      case "GET gewohnheiten/heute":
        return [200, heuteListe(heute)];
      case "GET gewohnheiten": {
        const straehnen = {};
        for (const g of gewohnheiten) straehnen[g.id] = flamme(g);
        return [200, { email: "", name: "Gast", historieAb: inTagen(-730), heute, flammenModus,
                       gewohnheiten, logs, straehnen }];
      }
      case "POST gewohnheiten": {
        const g = Object.assign({ id: neueId(), position: gewohnheiten.length, archiviert: false, angelegtAm: inTagen(0) }, gewFelder(b));
        gewohnheiten.push(g);
        logs[g.id] = {};
        return [200, { ok: true, gewohnheit: g }];
      }
      case "PATCH gewohnheiten": {
        const g = gewohnheiten.find(x => x.id === b.id);
        if (!g) return [404, { error: "Gewohnheit nicht gefunden" }];
        if (b.archiviert !== undefined && b.name === undefined) {
          g.archiviert = !!b.archiviert;
          return [200, { ok: true, archiviert: g.archiviert }];
        }
        Object.assign(g, gewFelder(b));
        return [200, { ok: true, gewohnheit: g }];
      }
      case "DELETE gewohnheiten":
        gewohnheiten = gewohnheiten.filter(x => x.id !== b.id);
        delete logs[b.id];
        return [200, { ok: true }];
      case "PUT gewohnheiten/log": {
        const g = gewohnheiten.find(x => x.id === b.gewohnheitId);
        if (!g) return [404, { error: "Gewohnheit nicht gefunden" }];
        const menge = g.typ === "binaer" ? (b.menge >= 1 ? 1 : 0) : Number(b.menge) || 0;
        const weg2 = b.loeschen === true || (menge === 0 && g.richtung !== "hoechstens");
        const st = weg2 ? "offen" : zustandVon(g, menge, g.zielmenge);
        if (weg2) delete logs[g.id][b.datum];
        else logs[g.id][b.datum] = { menge, ziel: g.zielmenge, status: st };
        return [200, { ok: true, datum: b.datum, menge: weg2 ? 0 : menge, ziel: g.zielmenge, status: st, straehne: flamme(g) }];
      }
      case "POST gewohnheiten/reihenfolge":
      case "PUT gewohnheiten/reihenfolge":
        (b.ids || []).forEach((id, i) => { const g = gewohnheiten.find(x => x.id === id); if (g) g.position = i; });
        gewohnheiten.sort((a, c) => a.position - c.position);
        return [200, { ok: true }];
      case "GET gewohnheiten/statistik": {
        const tage = Number(url.searchParams.get("tage")) || 30;
        const von = inTagen(1 - tage);
        return [200, { tage, von, bis: heute, gewohnheiten: gewohnheiten.filter(g => !g.archiviert).map(g => {
          const e = Object.entries(logs[g.id] || {}).filter(([d]) => d >= von);
          return { id: g.id, name: g.name, erledigt: e.filter(([, v]) => v.status === "erledigt").length,
                   geplant: Math.min(tage, 6), einheit: "Tage" };
        }) }];
      }
      case "GET fokus":
        return [200, { einstellungen: { flammenModus } }];
      case "PUT fokus/einstellungen":
        flammenModus = b.flammenModus;
        return [200, { ok: true, flammenModus }];

      case "GET zeit":
        return [200, { laeuft: laufend(), heute: zeiten.filter(z => z.datum === heute), gekappt: [] }];
      case "POST zeit/start": {
        const beendet = stoppe();
        laeuft = Object.assign({ id: neueId(), start: new Date().toISOString(), ende: null, datum: heute,
                                 gekappt: false, nachgetragen: false }, buchung(b));
        return [200, { ok: true, laeuft: laufend(), beendet }];
      }
      case "POST zeit/stop":
        return [200, { ok: true, beendet: stoppe() }];
      case "PUT zeit/laufend":
        if (!laeuft) return [409, { error: "Die Uhr läuft gerade nicht." }];
        Object.assign(laeuft, buchung(b));
        return [200, { ok: true, laeuft: laufend() }];
      case "GET zeit/eintraege": {
        const von = url.searchParams.get("von"), bis = url.searchParams.get("bis");
        const alle = url.searchParams.get("alle") === "1";
        return [200, { eintraege: zeiten.filter(z => alle || (z.datum >= von && z.datum <= bis)) }];
      }
      case "POST zeit/eintrag": {
        const e = Object.assign({ id: neueId(), nachgetragen: true }, eintragAus(b));
        zeiten.unshift(e);
        return [200, { ok: true, eintrag: e }];
      }
      case "PUT zeit/eintrag": {
        const e = zeiten.find(x => x.id === b.id);
        if (!e) return [404, { error: "Eintrag nicht gefunden" }];
        if (!b.gekapptOk) Object.assign(e, eintragAus(b));
        return [200, { ok: true, eintrag: e }];
      }
      case "DELETE zeit/eintrag":
        zeiten = zeiten.filter(x => x.id !== b.id);
        return [200, { ok: true }];
    }
    return null;
  }

  /* ------------------------------------------------------------ Umschalten */

  // localStorage nur noch im Arbeitsspeicher. Vom echten Speicher ist nur die
  // Darstellung lesbar: ein Gast darf nichts von einem Konto dieses Browsers sehen.
  let speicherZurueck = null;
  function speicherNurImArbeitsspeicher() {
    const proto = Storage.prototype;
    const { getItem, setItem, removeItem } = proto;
    const merk = new Map();
    proto.getItem = function (k) {
      if (this !== window.localStorage) return getItem.call(this, k);
      if (merk.has(k)) return merk.get(k);
      return k === "theme" ? getItem.call(this, k) : null;
    };
    proto.setItem = function (k, v) {
      if (this !== window.localStorage) return setItem.call(this, k, v);
      merk.set(k, String(v));
    };
    proto.removeItem = function (k) {
      if (this !== window.localStorage) return removeItem.call(this, k);
      merk.set(k, null);
    };
    speicherZurueck = () => Object.assign(proto, { getItem, setItem, removeItem });
  }

  function antworteAb() {
    // Ein Server braucht immer laenger als das Laden der uebrigen Skripte, der
    // Arbeitsspeicher nicht: ohne das Warten zeichnete die App, bevor es
    // kalender.js gibt - "Heute" blieb leer.
    const seiteDa = document.readyState === "loading"
      ? new Promise(ok => document.addEventListener("DOMContentLoaded", ok, { once: true }))
      : Promise.resolve();
    const fetchVorher = window.fetch.bind(window);
    window.fetch = async function (eingabe, optionen) {
      const istRequest = typeof Request !== "undefined" && eingabe instanceof Request;
      const url = new URL(istRequest ? eingabe.url : String(eingabe), location.href);
      if (url.origin !== location.origin || !url.pathname.startsWith("/api/") || ECHT.has(url.pathname)) {
        return fetchVorher(eingabe, optionen);
      }
      await seiteDa;
      const methode = ((optionen && optionen.method) || "GET").toUpperCase();
      let b = {};
      try { b = JSON.parse((optionen && optionen.body) || "{}") || {}; } catch (e) { /* kein JSON */ }
      let antwort = beantworte(methode, url.pathname, url, b);
      if (!antwort) {
        if (methode !== "GET") window.gastSperre(KONTO_NOETIG);
        antwort = [403, { error: KONTO_NOETIG }];
      }
      // Kopie: die App darf an ihren Daten aendern, ohne die hier mitzuaendern.
      return new Response(JSON.stringify(antwort[1]), {
        status: antwort[0], headers: { "Content-Type": "application/json" },
      });
    };
  }

  function bauBand() {
    const band = document.createElement("div");
    band.className = "gast-band";
    band.innerHTML =
      '<div class="gast-zeile"><span><b>Testmodus</b>, nichts wird gespeichert</span>' +
      '<button type="button" class="gast-knopf voll" data-gast="anmelden">Anmelden</button></div>' +
      '<p class="gast-fuss">Kostenlose ToDo-Liste von IT Wolf, Zugang auf Einladung. ' +
      '<a href="/datenschutz">Datenschutz</a> · <a href="mailto:kontakt@it-wolf.org">Kontakt</a></p>';
    const gruende = {
      anmelden: null,
      google: "Melde dich an, um deinen Google Kalender zu verbinden.",
    };
    // Die Kalenderansicht hat ihren eigenen Kasten: .app ist dort am Handy weg.
    const kalender = document.createElement("div");
    kalender.className = "gast-band gast-kalender";
    kalender.innerHTML =
      '<div class="gast-zeile"><span>Deine Termine hier?<span class="gast-lang"> Dafür brauchst du ein Konto.</span></span>' +
      '<button type="button" class="gast-knopf" data-gast="google">Mit Google verbinden</button></div>';
    for (const el of [band, kalender]) el.addEventListener("click", (e) => {
      const k = e.target.closest("[data-gast]");
      if (k) window.gastSperre(gruende[k.dataset.gast]);
    });
    // Am Handy ist oben nur die schmale Zeile; der Pflichtsatz steht ganz unten
    // (CSS zeigt je nach Breite einen der beiden).
    const unten = band.querySelector(".gast-fuss").cloneNode(true);
    unten.classList.add("gast-unten");
    document.querySelector(".topbar").before(band);
    document.querySelector(".topbar").parentElement.append(unten);
    document.getElementById("kalOben").before(kalender);
  }

  // Diese Zeilen der Einstellungen gibt es nur mit Konto. In der Einfangphase,
  // damit ihre eigenen Handler gar nicht erst laufen.
  function sperreEinstellungen() {
    window.addEventListener("click", (e) => {
      if (!e.target.closest?.("#kontoZeile, #pushSwitchWrap, #googleAbschnitt")) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      window.gastSperre(KONTO_NOETIG);
    }, true);
  }

  /** Oeffnet als Gast die Anmeldung und sagt "true"; sonst passiert nichts. */
  window.gastSperre = function (grund) {
    if (!window.istGast) return false;
    login({ grund });
    return true;
  };

  // Vor Anmeldung oder Kontowechsel: wieder normal speichern (app.js).
  window.gastEnde = function () {
    if (speicherZurueck) speicherZurueck();
    sessionStorage.removeItem(SCHALTER);
  };

  // "Als Gast weitermachen" in der Kontoauswahl. Neu laden, damit nichts vom
  // Konto im Arbeitsspeicher bleibt.
  window.gastWaehlen = function () {
    sessionStorage.setItem(SCHALTER, "1");
    location.reload();
  };

  function anschalten() {
    window.istGast = true;
    bauBeispiele();
    speicherNurImArbeitsspeicher();
    antworteAb();
    document.documentElement.classList.add("ist-gast");
    bauBand();
    sperreEinstellungen();
  }

  /**
   * Von loadState() (app.js) bei "nicht angemeldet" gerufen. true = ab jetzt
   * Gast, der Start darf den Abruf wiederholen.
   */
  window.gastStart = async function () {
    if (window.istGast) return false;
    const frage = new URLSearchParams(location.search);
    if (["weiter", "login", "beitreten", "google"].some(n => frage.has(n))) return false;
    if (kontoDesTabs() || sessionStorage.getItem(WEITER_SCHLUESSEL)) return false;
    try {
      const res = await fetch("/api/auth/konten", { cache: "no-store" });
      const d = await res.json();
      if (!res.ok || (d.konten && d.konten.length)) return false;
    } catch (e) { return false; }

    anschalten();
    return true;
  };

  // Vor app.js, damit schon der Start nichts vom Konto liest.
  if (sessionStorage.getItem(SCHALTER)) anschalten();
})();
