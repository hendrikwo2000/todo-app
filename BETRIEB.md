# Betrieb

Technische Dokumentation. Für die Bedienung siehe [README.md](README.md).

Läuft als Cloudflare-Pages-Projekt auf `todo.it-wolf.org`, deployt automatisch
aus diesem Repo (Branch `main`, kein Build-Schritt).

Die Daten liegen in einer Cloudflare-D1-Datenbank (Bindung `DB`, Schema in
[schema.sql](schema.sql)) — nicht verschlüsselt: echte Spalten statt
Chiffretext erlauben Sortieren, Filtern und geteilte Listen. Der Preis:
der Betreiber kann die Inhalte lesen.

Aufbau in vier Ebenen: **Liste** (`boards`) → **Bereich** (`lists`, die
Spalten) → optional **Über-Thema** (`themen`, eine benannte Gruppe innerhalb
des Bereichs) → **ToDo** (`todos`, `thema_id` NULL = frei im Bereich). Wer
eine Liste sehen und bearbeiten darf, steht in `board_members`. Siehe
[Listen und Teilen](#listen-und-teilen).

## Stand heute (31.12.2026) — zuerst lesen

Dieser Abschnitt ist der Einstieg. Alles darunter ist die Begründung zu
einzelnen Entscheidungen, grob nach Datum gewachsen: **ältere Abschnitte
beschreiben teils den Stand davor. Bei Widerspruch gelten dieser Abschnitt,
dann der Code.** Die Datei ist zu groß zum Ganzlesen — erst suchen
(`grep -n "^## " BETRIEB.md`), dann den Bereich lesen.

Diese Datei ist **öffentlich** (Repo public, außerdem unter
`todo.it-wolf.org/BETRIEB.md` abrufbar): keine Geheimnisse, keine Adressen
oder Telefonnummern hineinschreiben.

### Projekt in Kürze

| Was | Wert |
| --- | --- |
| Ordner auf dem PC | `Documents/Claude-Code/ToDo/web` (Repo `hendrikwo2000/todo-app`) |
| Live | `todo.it-wolf.org`, Pages-Projekt `todo-app`; **Push auf `main` ist sofort live** |
| Datenbank | D1 `todo`, Bindung `DB` |
| Technik | Reines HTML/CSS/JS, kein Build, kein `package.json`; Server: Pages Functions |
| Cache-Version | `CACHE_NAME` in `sw.js` (heute `todo-shell-v223`) |
| Nachbarprojekt | `Claude-Code/Tageswerte` (`werte.it-wolf.org`, eigenes Repo) nutzt dieselbe D1 und Anmeldung |
| Außerhalb des Repos | `ToDo/entwuerfe`, `ToDo/entwicklung`, `ToDo/archiv`, Google-Verifizierung (`ToDo/*.md`) |

Gearbeitet wird am PC **und** vom Handy aus (Cloud-Sitzungen, Branches
`claude/*`). Vor jeder Änderung `git fetch` und `git pull --ff-only`.

### Ändern, testen, ausliefern

1. `git pull --ff-only`.
2. Ändern. Deutsche Bezeichner, Commit-Nachrichten deutsch mit ASCII-Umlauten.
3. Bei jeder Änderung an einer Datei aus `SHELL_FILES` (sw.js): `CACHE_NAME`
   hochzählen. Neue Skriptdatei: in `index.html` **und** in `SHELL_FILES`.
4. `node tests/pruefen.mjs` — prüft Anmeldung, Zugriffsrechte und Speichern der
   Server-Seite in einer Sekunde. **Rot heißt: nicht pushen.** Läuft ohne Server,
   Netz und Bibliothek gegen eine Datenbank im Arbeitsspeicher
   (`tests/d1.mjs`, aus `schema.sql` gebaut); echte und lokale Daten bleiben
   unberührt. Jeder neue Endpunkt wird automatisch darauf geprüft, dass er
   Fremde und Gesperrte abweist; soll er offen sein, gehört er dort in `OFFEN`.
   Die Oberfläche prüft das Skript nicht.
5. Lokal prüfen: `npx wrangler pages dev . --d1 DB=todo` (siehe
   [Lokal testen](#lokal-testen)).
6. Ansehen am Handy (390×844), iPad (820×1100) und PC (1280×800), hell und
   dunkel. Was nur am echten iPhone zu prüfen ist (Tastatur, Wischgefühl,
   Home-Bildschirm), als ungeprüft benennen.
7. Commit, Push.

**Angemeldet testen** (ohne Mailversand): In die lokale D1
(`.wrangler/state/v3/d1/miniflare-D1DatabaseObject/<hash>.sqlite`, nicht
`metadata.sqlite`) eine Zeile in `sessions` schreiben: `token_hash` =
SHA-256-hex eines frei gewählten Tokens, `user_id` 1, `expires_at` weit in der
Zukunft. Dann im Browser `document.cookie = "todo_session=<token>; path=/"`
und neu laden. Liegt schon ein HttpOnly-Cookie, vorher
`/api/auth/logout` (POST) aufrufen — das löscht auch diese Sitzung, also erst
abmelden, dann die Zeile schreiben. `testdaten-lokal.js` (nur auf dem PC, nicht
im Repo) meldet an und spielt nachgebaute Google-Termine ein.

### Welche Datei macht was

Ladereihenfolge wie in `index.html` (gemeinsamer globaler Namensraum, keine
Module):

| Datei | Zuständig für |
| --- | --- |
| `konto.js`, `avatar.js` | Mehrere Konten je Tab; Initialen-Kreis |
| `app.js` | Zustand, Laden/Speichern, Offline-Stand, Liste/Bereich/Thema/ToDo, Anmeldung, Einstellungen (größte Skriptdatei) |
| `kalender.js` | Kalender, Heute, Zeitleiste, Google-Termine, Termin-Warteschlange |
| `gewohnheiten-daten.js`, `fokus.js`, `gewohnheiten.js`, `gewohnheiten-dialoge.js` | Gewohnheiten: Daten, Abschnitt unter Heute, Verlauf/Statistik, Dialoge |
| `zeiterfassung.js` | Stoppuhr, Nachtragen, Statistik, CSV |
| `geschafft.js`, `hilfe.js`, `start.js` | „Heute geschafft“, Hilfe, Erststart |
| `anlegen.js`, `bearbeiten.js` | Fenster „Neu“ und „Bearbeiten“ |
| `navigation.js` | Leiste ToDos · Kalender · ＋ · Zeit · Einstellungen |
| `blatt.js` | Handy-Fenster als Blatt von unten (drei Stufen) |
| `ansichten.js` | Gerätestufen, Seitenleiste, Titel, Ansichten Heute/ToDos/Überfällig |
| `listenwahl.js` | Listen wechseln und verwalten |
| `schalter.js`, `glas.js` | Gleitende Schalter-Linse; Druck-Rückmeldung |
| `style.css`, `design-d.css` | Grundstile; Entwurf D darüber (Handy-Regeln unter `html.d-klein`) |
| `admin.*`, `freischalten.*`, `datenschutz.html` | Verwaltung, Freischalt-Link, Datenschutz |
| `functions/api/**` | Endpunkte: `todos`, `listen`, `auth`, `admin`, `google`, `push`, `gewohnheiten`, `fokus`, `zeit`, `waitlist` |
| `functions/_lib/**` | Sitzung, Zugang, Mail, Löschen, Google, Serien, Push, WhatsApp, Erinnerung, Tag/Zeit |

`html.d-klein` = Handy (unter 700 px Breite), `html.d-gross` = iPad und PC (`dKlein()` in
`ansichten.js`). Änderungen „nur am Handy“ hängen an `d-klein`.

### Datenmodell

Schema: `schema.sql`, `schema-fokus.sql`, dazu `migration-*.sql`.

| Tabelle | Spalten |
| --- | --- |
| `users` | id, email, name, role, todo_zugang, avatar_farbe, created_at (dazu `fokus_zugang` aus einer Migration) |
| `boards` (Liste) | id, owner_id, name, share_token, stand, created_at |
| `board_members` | board_id, user_id, role, position, joined_at |
| `lists` (Bereich) | id, board_id, name, farbe, position, prompt_vor, prompt_nach, created_at |
| `themen` | id, list_id, name, position, prompt_vor, prompt_nach, created_at |
| `todos` | id, list_id, thema_id, text, note, due, done, position, vorlauf, created_at, completed_at (`wiederholung` ungenutzt) |
| `unterpunkte` | id, todo_id, text, done, position, erledigt_am |
| `gewohnheiten`, `gewohnheit_logs` | Gewohnheit und Tageseinträge |
| `zeiteintraege` | id, user_id, start, ende, datum, todo_id, todo_text, liste_name, bereich_name, gekappt, nachgetragen |
| `fokus_einstellungen`, `fokus_sitzungen` | Flammen-Zählweise; alte Countdown-Sitzungen |
| `google_konten`, `push_subscriptions` | Google-Verknüpfung; Push-Abos |
| `sessions`, `login_codes`, `admin_tokens`, `waitlist` | Anmeldung und Warteliste |

Grenzen: 2 eigene Listen (`MAX_EIGENE_LISTEN`), 5 Konten je Browser
(`MAX_KONTEN`).

**Migrationen** sind möglichst rein additiv. `schema.sql` und
`migration-boards.sql`-artige Neuaufbauten niemals ungeprüft gegen die
Live-Datenbank laufen lassen: Tabellen neu anzulegen kann per Cascade Daten
mitnehmen.

### Fallen

- `[hidden]` verliert gegen jede eigene `display`-Regel — dann eine eigene
  `…[hidden]{display:none}`-Zeile.
- `:hover` frisst am Touchscreen den ersten Tipp: nur in
  `@media (hover: hover)`.
- Zeilenenden im Arbeitsverzeichnis sind gemischt (CRLF und LF): nur die
  Zielstelle ändern, Dateien nicht komplett neu schreiben.
- Neue Variablen im Pages-Projekt wirken erst nach einem neuen Deploy.
- `GET /api/todos` muss die Listen samt `stand` **vor** dem Inhalt lesen.
- `#geschafftHeute` hängt außerhalb von „Heute“ nicht im Dokument.
- Turnstile liefert lokal nie ein Token.
- `#tagOben .kal-gruppe:has(… :not(:has(…)))` in `style.css` ist ungültig
  (verschachteltes `:has`) und wirkt nicht — am 19.12. notiert, seither nicht
  erneut geprüft.

### Noch nicht am echten iPhone bestätigt

Der Einstellungs-Umbau vom 31.12. (v198–v201, samt Verwaltung) wurde nur im Browser in PC-, iPad- und
Handy-Größe geprüft.

Die Blatt-Fenster vom 27./28.12. (v190–v195) wurden mit Playwright/Chromium
geprüft, nicht auf einem iPhone.

## Login

Anmeldelink statt Passwort: wer sich anmelden darf, steht in der Tabelle
`users` — es gibt keine offene Registrierung (nur die Warteliste, siehe
unten). Ein Konto allein reicht seit dem symmetrischen Zugangsmodell (siehe
„Warteliste und Verwaltung") aber nicht mehr automatisch für DIESE App -
dafür braucht es zusätzlich `todo_zugang=1`. Ohne ist das Konto gesperrt und
bekommt keine Anmeldemail; freischalten kann nur die Verwaltung, siehe dort.

Ablauf: Adresse eintragen → `/api/auth/request-code` verschickt über
[Resend](https://resend.com) eine Mail mit **Link** (ein Klick, fertig) und
einem sechsstelligen **Code** als Ausweg für den Gerätewechsel. Der Link geht
an `/api/auth/link`, der Code an `/api/auth/verify-code`; beide zeigen auf
denselben Datenbankeintrag, was zuerst benutzt wird, verbraucht beide. Gültig
sind sie zehn Minuten (Ausnahme: der Link aus der Willkommensmail, sieben
Tage, siehe unten).

Die wartende Anmeldemaske fragt alle drei Sekunden `/api/auth/status` ab und
geht von selbst auf, sobald der Link geklickt wurde — sonst stünde man vor dem
Codefeld, obwohl man längst angemeldet ist. Der Endpunkt antwortet absichtlich
immer mit 200, sonst färbt die Sekundentakt-Abfrage die Browser-Konsole rot.

Danach ein `HttpOnly`-Sitzungscookie. Sitzungen laufen **nicht von selbst ab** —
nur Abmelden oder Kontolöschung beendet sie. Das Cookie selbst ist auf 400 Tage
gesetzt, weil Browser längere Werte stillschweigend kürzen. Codes und
Sitzungstoken liegen nur gehasht in der Datenbank. Abmelden über
`/api/auth/logout` löscht die Sitzung serverseitig, nicht nur das Cookie — ein
abgegriffenes Token wird damit ebenfalls ungültig.

### Cookie gilt für die ganze Domain

Das Sitzungscookie ist auf `Domain=.it-wolf.org` gesetzt, nicht auf
`todo.it-wolf.org`. Nur dadurch sieht **Tageswerte** (`werte.it-wolf.org`, eigenes
Pages-Projekt, liest diese D1 mit) dieselbe Anmeldung — der geteilte Login hängt allein
an diesem Attribut, nicht am Hosting-Ort. Bis Oktober 2026 galt dasselbe für
die eigene Fokus-App (fokus.it-wolf.org); die ist in dieser App aufgegangen.
Bis November 2026 hing auch das Schul-Dashboard (`schule.it-wolf.org`) daran;
es ist eingestellt und samt Tabelle `dashboard_daten` und Spalte
`users.dashboard_zugang` geloescht.

Die Domain wird **nur auf it-wolf.org-Hosts** gesetzt (`domainFlag` in
`_lib/session.js`). Auf `127.0.0.1` und den `*.pages.dev`-Vorschauadressen würde
der Browser ein fremdes Domain-Attribut still verwerfen — das Cookie käme gar
nicht erst an, und die Anmeldung bräche ohne sichtbaren Fehler.

Vor der Umstellung war das Cookie *host-only*. Diese alten Cookies räumt jede
Antwort mit `Set-Cookie` gezielt mit ab (zweite Zeile, gleicher Name, **ohne**
Domain, `Max-Age=0`) — sonst lägen zwei Cookies gleichen Namens nebeneinander,
der Browser schickt beide, und welches der Server zuerst liest, ist nicht
definiert. Deshalb liefern `setzeSessionCookies` und `loescheSessionCookies` ein
**Array**; die Aufrufer hängen die Zeilen mit `mitCookies()` einzeln an, weil ein
Objekt-Literal `Set-Cookie` nur einmal enthalten kann.

Der Umstieg passiert **still**: `GET /api/todos` setzt bei jeder Anfrage den
vorhandenen Token einmal neu, jetzt mit Domain (`umstiegAufDomainCookie`). Kein
Datenbankzugriff, kein Zwangs-Logout — beim nächsten Öffnen der Liste ist das
Cookie migriert.

Unbekannte Adressen bekommen eine klare Absage („Diese Adresse ist nicht
freigeschaltet"), die App wechselt dann von selbst zum Wartelisten-Formular.
Das verrät, welche Adressen registriert sind — bei einer Handvoll bekannter
Leute ohne offene Registrierung ist das vertretbar. Käme je eine öffentliche
Registrierung dazu, gehört hier die generische Antwort zurück.

### Variablen

Unter *Pages → Settings → Environment variables*:

| Variable | Zweck |
| --- | --- |
| `RESEND_KEY` | Resend-API-Key mit Sending-Zugriff auf `mail.it-wolf.org` |
| `ADMIN_MAIL` | optional: Adresse für Wartelisten-Benachrichtigungen. Ohne sie gehen sie an alle Konten mit `role='admin'` |
| `TURNSTILE_SECRET` | Geheimer Schlüssel des Turnstile-Widgets. Fehlt er, findet **keine** Bot-Prüfung statt |
| `VAPID_PUBLIC_KEY` | Öffentlicher Push-Schlüssel — steckt zusätzlich (unbedenklich) offen in `app.js` |
| `VAPID_PRIVATE_KEY` | Privater Push-Schlüssel, signiert die Push-Nachrichten. Siehe [Benachrichtigungen](#benachrichtigungen) |
| `PUSH_CRON_SECRET` | Geteiltes Geheimnis für `/api/push/pruefen` — ohne korrekten Header antwortet der Endpunkt mit 403 |
| `GOOGLE_CLIENT_ID` | OAuth-Client-ID für die Google-Kalender-Verknüpfung. Fehlt sie, bleibt der ganze Abschnitt in den Einstellungen unsichtbar |
| `GOOGLE_CLIENT_SECRET` | Zugehöriger geheimer Schlüssel — verlässt den Worker nie. Siehe [Google Kalender](#google-kalender) |

Für die [WhatsApp-Morgenliste](#whatsapp-morgenliste) zusätzlich die Secrets
`WHATSAPP_NUTZER`, `TELEFON` und `CALLMEBOT_KEY`.

Absenderadresse ist `login@mail.it-wolf.org` (fest im Code, keine Mailbox
nötig — Resend verschickt nur, empfängt nichts). Die DNS-Einträge
(DKIM/SPF/DMARC) liegen unter `mail.it-wolf.org`, getrennt von den
Zoho-MX-Einträgen der Hauptdomain.

### Lokal testen

```
npx wrangler pages dev . --d1 DB=todo
```

Zwei Fallen, die je eine halbe Stunde kosten:

- **Der Datenbankname muss `todo` sein.** Jeder andere Name legt kommentarlos
  eine leere Datenbank an; der Fehler erscheint erst tief im Worker als
  „no such table" und sieht aus wie ein fehlendes Schema.
- **Aus dem Projektverzeichnis starten.** Aus einem Unterordner heraus legt
  Wrangler dort ein zweites `.wrangler/` mit leerer Datenbank an und arbeitet
  damit weiter.

Ohne `RESEND_KEY` schlägt jeder Mailversand fehl. `request-code` bricht dann
ab, *bevor* gespeichert wird — es entsteht also gar kein Anmeldelink zum
Testen; der Datensatz muss von Hand in `login_codes`.

### Rückkehr nach der Anmeldung (`?weiter=`)

Diese App ist seit dem 12.08.2026 die **Anmeldestelle** auch für andere Apps
auf it-wolf.org (gebaut fürs inzwischen eingestellte Schul-Dashboard).
Tageswerte (`werte.it-wolf.org`) hat bewusst keine eigene Anmeldemaske:
wer dort nicht angemeldet ist, landet hier mit
`?weiter=<seine Adresse>` und soll danach von selbst zurückkommen.

Das steckt in `app.js` direkt über `init()` (`merkeWeiter` /
`evtlWeiterleiten`) und ist **reines Frontend** — die Anmeldekette selbst
(`request-code`, `verify-code`, `link.js`) weiß davon nichts.

Der Wert wandert sofort in den `sessionStorage` und aus der Adresszeile:

- Ein Neuladen soll die Weiterleitung nicht wiederholen.
- Der Anmeldelink aus der Mail landet auf `/` ganz **ohne** Parameter. Wird er
  im selben Tab geöffnet, steht der gemerkte Wert noch da; wird er in einem
  zweiten geöffnet, springt der wartende erste Tab, sobald seine
  Status-Abfrage die frische Sitzung sieht.

**Akzeptiert werden nur `https:`-Ziele auf `it-wolf.org`.** Ohne diese Prüfung
wäre das eine offene Weiterleitung — ein Link
`todo.it-wolf.org/?weiter=https://boese.example` sähe vertrauenswürdig aus und
landete nach der Anmeldung woanders. Geprüft wird zusätzlich auf `canSave &&
serverErreichbar`: `canSave` allein wird auch beim Wiederherstellen aus dem
Offline-Cache gesetzt und wäre kein Beleg für eine echte Anmeldung.

Der Merker wird beim ersten Blick darauf gelöscht, auch wenn nicht
weitergeleitet wird — sonst hinge der Wunsch an der Sitzung und schöbe einen
später aus dem Nichts von der ToDo-Liste weg.

### Mehrere Konten im selben Browser (seit 18.10.2026)

Zum Testen: Konto A in Tab 1, Konto B in Tab 2, und keiner meldet den
anderen ab. **Seit 21.12.2026 für jeden Angemeldeten** (Hendrik: „Konto
wechseln soll man immer können, egal ob ein Admin verbunden ist“). Bis
dahin war es nur freigeschaltet, wenn im Browser ein Admin angemeldet war;
normale Nutzer meldeten sich um (die neue Sitzung ersetzte die alte). Jetzt
kommt jedes weitere Konto dazu, sobald im Browser schon eins angemeldet ist.

Bedienung: Im Konto-Abschnitt der Einstellungen gibt es genau drei Wege —
**Konto wechseln** (immer da), **Abmelden**, **Konto löschen**. Gibt man beim
„+ Konto hinzufügen“ eine nicht freigeschaltete Adresse ein, springt die
Maske in die Warteliste (Namensfeld + „Eintragen“) wie bei der ersten
Anmeldung; bis 21.12.2026 blieb man dort mit der Absage im Adressfeld stehen. Die Kontoliste steht bewusst NICHT in den Einstellungen (Hendrik
fand das irreführend), sondern in der Anmeldemaske: „Konto wechseln“ öffnet
sie mit der Kontoauswahl wie bei Google — alle Konten des Browsers (das des
Tabs als „aktuell“ markiert), darunter „+ Konto hinzufügen“, erst dessen
Klick zeigt das Adressfeld. Ein Klick auf ein Konto wechselt **diesen** Tab,
ein neuer Tab startet mit dem zuletzt gewählten. Dieselbe Auswahl (ohne
„Zurück“) kommt von selbst, wenn das Konto des Tabs woanders abgemeldet
wurde. Höchstens `MAX_KONTEN` = 5.

**Server** (`functions/_lib/session.js`):

- Das erste Konto bleibt in `todo_session` (domainweit — Tageswerte
  sieht nur dieses). Alle weiteren Token stehen mit Punkt getrennt in
  `todo_weitere` (HttpOnly, host-only).
- Welches Konto ein Tab meint, kommt als Header `X-Konto: <user_id>`, bei
  echten Seitenaufrufen als `?konto=` (`/api/google/start`; bis 18.10.2026
  auch der Gewohnheiten-Export). `angemeldeterNutzer` nimmt dann **nur** die Sitzung
  genau dieses Kontos — ist sie weg, gibt es 401 statt still das erste Konto.
  Ohne Header alles wie vorher.
- `anmeldungVorbereiten` (in `verify-code.js` und `link.js`, VOR dem
  Verbrauchen des Codes): Ist schon irgendeine Sitzung im Browser (bis
  21.12.2026: ein Admin), kommt ein anderes Konto dazu statt zu ersetzen. Der Link leitet dann auf
  `/?konto=<id>`, der Code antwortet mit `zusaetzlich: true`. Bei vollem
  Browser: `/?login=zuviele` bzw. 409, Code und Link bleiben gültig.
- Abmelden und Konto löschen treffen nur das Konto des Tabs;
  `cookiesNachAbmelden` stutzt die Cookies auf das, was in `sessions` noch
  gilt. Fällt das erste Konto weg, rückt das nächste in `todo_session` nach.
  Die Antwort sagt `uebrig` und `naechstes`, danach richtet sich der Tab.
- Neu: `GET /api/auth/konten` (Liste für die Oberfläche, `mehrkonten` = es
  ist ein Konto da; die App liest das Feld seit 21.12.2026 nicht mehr). `GET /api/auth/status?email=` fragt nach genau der
  Adresse, auf deren Mail die Maske wartet — sonst ginge sie mit einem schon
  angemeldeten Admin sofort wieder zu.
- Google verbinden: `start.js` merkt sich das Konto in `google_konto`
  (Pfad `/api/google`, 10 Minuten), weil Google bei der Rückleitung nur
  `state` durchreicht.

**Browser** (`konto.js`, lädt als ERSTES Skript in `index.html` und
`admin.html`):

- `sessionStorage.konto` = Konto dieses Tabs, `localStorage.kontoZuletzt` =
  Startwert für neue Tabs. Gesetzt nur, solange mehr als ein Konto angemeldet
  ist; sonst läuft alles ohne Header wie früher.
- Eine Hülle um `fetch` hängt den Header an jede `/api/`-Anfrage — keine
  Stelle kann es vergessen. Links auf `/api/` bekommen `?konto=` beim Klick.
- `kontoSchluessel(name)` trennt den Offline-Speicher je Konto (`todoCache`,
  aktive Liste, Kalender-Termine und -Quellen, `gew_stand`/`gew_heute`/
  `gew_warteschlange`). Ohne die Trennung lieferte ein Tab die offline
  gemerkten Haken des anderen Kontos nach. `todoPending` brauchte das nicht,
  das ist schon nach Adresse verschachtelt.
- Kontowechsel = Neuladen, weil Schlüssel und App-Zustand nur beim Laden
  bestimmt werden. Tab-Titel dann „Name · ToDo-Liste“ (Name vorn, schmale
  Tabs schneiden hinten ab); `fokus.js` setzt nach dem Timer auf
  `window.seitenTitel` zurück.

**Bewusst nicht:** Push gibt es weiter nur einmal pro Browser — das Abo hängt
am Endpunkt des Browsers (`push_subscriptions.endpoint` ist eindeutig) und
geht an das Konto, das den Schalter zuletzt eingeschaltet hat. Der Schalter
steht dann in allen Tabs auf „An“.

**Lokal testen:** Cookies von Hand setzen geht auch hier
(`todo_session=<token>`, `todo_weitere=<token>.<token>`, siehe
„Lokal testen“); die Server-Fälle lassen sich bequem mit `curl` und
`-H "Cookie: …" -H "X-Konto: <id>"` durchspielen, inklusive der
`Set-Cookie`-Zeilen.

## Listen und Teilen

Eine **Liste** (`boards`) ist die teilbare Einheit über den Bereichen. Wer sie
sehen und **mitbearbeiten** darf, steht in `board_members` mit einer Rolle:

- `owner` — der Ersteller. Nur er darf umbenennen, teilen, Zugriffe entziehen
  und die ganze Liste löschen. Er steht selbst als `board_members`-Zeile drin,
  damit „welche Listen sehe ich?" **eine** Abfrage bleibt.
- `member` — eingeladen. Darf den **Inhalt** (Bereiche, ToDos) genauso ändern
  wie der owner, aber nicht die Liste selbst verwalten.

Pro Person höchstens **zwei eigene** Listen (`MAX_EIGENE_LISTEN` in
[functions/\_lib/listen.js](functions/_lib/listen.js)); geteilte Listen zählen
nicht mit. Eine Zahl, kein Deployment, falls das mal steigt.

**Endpunkte.** Der Inhalt läuft weiter über `/api/todos`: `GET` liefert alle
Listen des Nutzers samt Bereichen, Themen und ToDos in einer Antwort, `PUT`
speichert **eine** Liste (`{ boardId, categories, themen, todos }`). Anders
als früher wird nur diese eine Liste ersetzt — so kann das Speichern nie eine
andere plätten. Die
Verwaltung liegt unter `/api/listen/`: `neu`, `umbenennen`, `loeschen`,
`teilen`, `beitreten`, `verlassen`, `mitglieder`. Jeder prüft die Rolle frisch
in der Datenbank.

**Teilen-Link.** `teilen` legt einen `share_token` an (32 Zufalls-Bytes) und
gibt ihn zurück; die App baut daraus `<origin>/?beitreten=<token>`. Der Token
liegt bewusst im **Klartext** in `boards.share_token` — der Ersteller muss den
Link jederzeit erneut kopieren können, ein Hash ließe sich nicht zurückrechnen.
Er gewährt nur den Beitritt zu einer ToDo-Liste, kein hohes Schutzgut. Öffnet
eine angemeldete Person den Link, hängt `beitreten` sie als `member` ein
(doppelter Beitritt und eigene Liste sind harmlos).

**Link und Zugriffe sind getrennt** — es sind zwei verschiedene
Entscheidungen, und keine zieht die andere nach sich:

| Aktion | Endpunkt | Wirkung |
| --- | --- | --- |
| Link zurücksetzen | `teilen` `{ reset: true }` | neuer Token, alter Link läuft ins Leere; Mitglieder bleiben |
| **Teilen-Link löschen** | `teilen` `{ loeschen: true }` | `share_token` auf NULL, niemand kommt mehr neu dazu; Mitglieder bleiben |
| Alle Personen entfernen | `mitglieder` `{ alle: true }` | alle `member`-Zeilen weg; **Link bleibt bestehen** |
| Eine Person entfernen | `mitglieder` `{ userId }` | nur diese Zeile weg |

Früher setzte `{ alle: true }` den Token gleich mit auf NULL. Das nahm einem
die Wahl: wer nur aufräumen wollte, musste den Link neu verschicken, und wer
nur den Link totlegen wollte, warf ungewollt alle raus.

In der Oberfläche führt der Weg dorthin über „Zugriff verwalten" in der
Listen-Zeile. Der Einstieg erscheint, **sobald ein Link besteht** — auch ohne
Beitritte, denn auch dann will man den Link wieder loswerden können. Vorher
stand dort in diesem Fall nur der Satz „Link erstellt – noch niemand
beigetreten", und der Link ließ sich gar nicht mehr entfernen.

**Bewusst nicht konfliktfrei.** `PUT /api/todos` ersetzt den kompletten Inhalt
der Liste. Bearbeiten zwei Leute dieselbe Liste im selben Moment, gewinnt der
spätere Speichervorgang — im schlimmsten Fall verschwindet frisch
Hinzugefügtes. Für wenige Leute, die selten zeitgleich tippen, ist das
vertretbar. Echtes gleichzeitiges Bearbeiten wäre ein ToDo-für-ToDo-Abgleich
statt „alles auf einmal" — ein späterer Schritt, falls nötig.

**Die Werkzeugzeile am Spaltenkopf endet mit „＋ ToDo"** (`baueAddKnopfzeile()`
in `app.js`): Farbpunkt, ＋ Thema, ＋ ToDo. Die Zeile sitzt rechtsbündig neben
dem Bereichsnamen, also bleibt beim Auf- und Zuklappen der Werkzeuge (Klick auf
den Titel) nur der LETZTE Knopf an Ort und Stelle. Bis zum 20.08.2026 stand
＋ ToDo in der Mitte und rückte dabei jedes Mal unter dem Finger weg — bei dem
Knopf, den man täglich braucht, ist das der teuerste Platz in der Zeile.

**Jedes ToDo hat neben dem 🗑️ einen Bleistift** (`.act.edit`, seit
20.08.2026), der dasselbe tut wie der Doppelklick auf die Zeile — der bleibt.
Der Bleistift steht LINKS vom Mülleimer: die harmlose Aktion zuerst, die
unwiderrufliche am Zeilenrand. Er bleibt auch, seit es den Doppeltipp gibt:
eine Geste, die man nicht kennt, findet man nicht.

**Der Doppeltipp am Handy ist selbst gebaut** (seit 21.08.2026, Abschnitt
„Doppeltipp" in `app.js`) — `dblclick` gibt es am Touchscreen nicht. Zwei
`touchend` auf derselben Karte, weniger als 350 ms auseinander und keine 24 px
verrutscht, öffnen das Bearbeiten. Drei Feinheiten:

- Der Handler sitzt **am Board**, nicht an jeder Zeile: die Karten werden bei
  jedem `render()` neu gebaut, ein Handler pro Karte müsste jedes Mal mit.
- Ein erkannter Doppeltipp **verbraucht** den gemerkten Tipp (`letzterTipp`
  wird geleert), sonst zählte ein dritter Tipp als vierter weiter.
- `preventDefault()` hält den nachgeschobenen Klick zurück — der landete sonst
  im gerade geöffneten Eingabefeld und setzte den Cursor irgendwohin.
- Ein laufender Fingerzug (`fingerZug.aktiv`) ist kein Tipp, und Haken,
  Knöpfe und Unterpunkte sind ausgenommen: dort hat der Tipp eine eigene
  Aufgabe.

**Dieselbe Lücke gab es an jedem Titel** (seit 21.08.2026): Bereichsname,
Über-Thema und Listentitel benennen sich per Doppelklick um — am Handy kamen
dort nur zwei Einfachklicks an, also zweimal „Werkzeuge auf, Werkzeuge zu".
(Seit 31.12.2026 entfernt, weil kein Titel sie mehr benutzte:)
`doppeltippAuf(element, schlüssel, aktion)` bei den Hilfsfunktionen hängt den
Doppeltipp an ein einzelnes Element, **immer zusätzlich** zum
`dblclick`-Handler (am Rechner bleibt der Doppelklick der Weg, ein
Touch-Rechner kann beides). Die gemeinsame Aktion steckt in einer Variablen,
die beide bekommen — sonst läuft eine der beiden Fassungen irgendwann
auseinander.

**Der Merker `letzterTipp` gehört bewusst NICHT ins Element**, sondern ist
global und wird über einen Schlüssel angesprochen (`"bereich:<id>"`,
`"thema:<id>"`, `"liste"`, für ToDos die id selbst). Grund: Die Einfach-Aktion
feuert nach 220 ms und zeichnet dabei neu — beim zweiten Tipp liegt unter dem
Finger dann oft schon ein anderes DOM-Element, und eine Variable im Handler
wäre mitsamt dem alten Element weg. Der Schlüssel überlebt das. Getestet:
Tipp, `render()`, Tipp — das Umbenennen geht auf.

`istDoppeltipp()` macht die Erkennung für beide Wege; wer eine dritte Stelle
anschließt, nimmt dieselbe Funktion und **keine eigenen Zeitgrenzen**.

**Falle: Am Touchscreen frisst `:hover` den ersten Tipp.** Mobile Browser
liefern einen Tipp, der einen `:hover`-Effekt sichtbar macht, ZUERST als Hover
aus und verschlucken den Klick dabei — man muss also ein zweites Mal tippen.
Genau das war Hendriks Meldung „beim Abhaken muss das ToDo erst markiert
werden": `.todo:hover .actions` blendete Bleistift und Mülleimer ein, und
`.check:hover` färbte den Rahmen des Kästchens. Seit 21.08.2026 stehen alle
Hover-Regeln der ToDo-Zeile in `@media (hover: hover)`; am Finger hängt nichts
mehr an `:hover`, was sich sichtbar ändern könnte. Dieselbe Behandlung haben
`.kal-eintrag:hover` und `.kal-todo-zeile:hover` in der Tagesliste bekommen.

Zwei Folgen davon in `@media (hover: none)`:

- **Ein Tipp auf die Zeile übernimmt die Rolle des Hinzeigens.** Er setzt
  `.werkzeuge-offen` (JS, Abschnitt „Werkzeuge am Finger" in `app.js`), und
  nur diese eine Zeile blendet Bleistift und Mülleimer ein — samt
  Verlaufsschleier, genau wie am Rechner. Ein Tipp auf eine andere Zeile nimmt
  sie mit, ein zweiter Tipp auf dieselbe legt sie weg, ein Tipp daneben
  ebenfalls. **Erster Versuch war, sie am Handy dauerhaft zu zeigen** (mit
  `padding-right: 76px` an `.todo-main` als Platz dafür) — Hendriks Urteil am
  21.08.2026: „gefällt mir nicht, den soll man nur sehen wenn man das ToDo
  einmal angeklickt hat". Nicht erneut vorschlagen.
- **Die Tippfläche des Hakens ist 40 statt 32 px** (`.check-tap`) — die übliche
  Empfehlung für den Finger. Der negative Rand wächst mit, das sichtbare
  Kästchen bleibt also auf den Pixel da, wo es am Rechner auch sitzt.

**Warum eine Klasse und nicht `:hover`:** genau deshalb, weil `:hover` den
ersten Tipp fressen würde — die Klasse kommt aus einem `touchend`, den der
Browser schon ausgeliefert hat. `zeigeWerkzeuge()` setzt sie direkt am DOM
statt über `render()`: ein kompletter Neubau des Boards für zwei eingeblendete
Knöpfe wäre zu viel und kassierte nebenbei jede offene Eingabe ein.
`renderTodo()` liest `werkzeugeFuer` beim nächsten echten Neubau selbst aus —
sonst wären die Knöpfe nach jedem Sync wieder weg.

**Ein leeres Über-Thema klappt nicht** (`leer` in `renderThemaGruppe()`, seit
20.08.2026): kein Pfeil, ein Klick auf den Namen tut nichts. Eingeklappt sähe
es genauso aus wie ausgeklappt, und wer einmal darauf tippte, versteckte sich
unbemerkt einen Pfeil, der nichts mehr aufmacht. Ein gemerktes „zu" aus vollen
Zeiten wird dabei nur ignoriert und nicht gelöscht — kommt ein ToDo hinein,
steht das Thema wieder so da, wie man es verlassen hat. Umbenennen per
Doppelklick und Verschieben per Drag bleiben.

**Thema in einen anderen Bereich ziehen.** Ein Über-Thema lässt sich per
Drag komplett (mit allen ToDos) in einen anderen Bereich verschieben, nicht
nur innerhalb der eigenen Spalte umsortieren. Dabei müssen ToDos und Thema
gemeinsam ihre `categoryId` ändern (`verschiebeThema()` in `app.js`) — sonst
erkennt `PUT /api/todos` sie beim nächsten Speichern als verwaist (die
`categoryId` passt nicht mehr zum `thema_id`-Ziel) und setzt `thema_id`
still auf NULL, siehe Kommentar dort. Die gespeicherte Reihenfolge
(`themen.position`) zählt nur relativ innerhalb derselben `categoryId` —
Themen anderer Bereiche dazwischen im Array stören nicht.

**Migration bestehender Daten.** Früher hingen die Bereiche direkt an `user_id`
(eine Liste pro Nutzer). [migration-boards.sql](migration-boards.sql) baut das
um: je Nutzer entsteht eine Liste „Meine Liste", in die seine Bereiche und
ToDos unverändert wandern. **Einmalig**, vorher ein Backup:

```
wrangler d1 export todo --output=todo-backup.sql
wrangler d1 execute todo --file=migration-boards.sql
```

Rollback: das Backup zurückspielen. Für eine **frische** Datenbank reicht
`schema.sql` (enthält das neue Schema bereits).

## Einstellungen

Ein Dialog (`#einstellungenPopup`) mit mehreren Ansichten, die sich denselben
Kasten teilen: Hauptansicht plus die Rückfragen (Abmelden, Konto löschen,
Zugriff verwalten). Umgeschaltet wird über `zeigeEinAnsicht()`, das die
Ansichten nach ihrer ID ein- und ausblendet.

**Aufbau der Hauptansicht (seit 18.10.2026):** oben die **globalen**
Einstellungen als Zeilen — Darstellung, Zoom (nur Touch), Benachrichtigungen,
Konto, Verwaltung (nur Admin). Darunter **drei Reiter**, `ToDo`,
`Gewohnheiten` und `Timer` (`.ein-reiter`, umgeschaltet von `zeigeEinReiter()`
in `app.js`; beim Öffnen immer `ToDo`) als **Karteikarten**: der gewählte
Reiter geht nahtlos in den gerahmten Inhalt darunter über (`.ein-reiterbox`):
- **ToDo**: Google Kalender, Meine Listen, Geteilt mit mir.
- **Gewohnheiten**: Anzeige (Schalter-Zeile), Flamme zählt (Schalter-Zeile),
  Gewohnheiten (aufklappbar: Liste mit Stift und Hoch/Runter, „Neue
  Gewohnheit", Archiv — hieß bis 18.10.2026 „Verwalten"), „Verlauf & Statistik ›".
- **Timer** (eigener Reiter seit 18.10.2026): Anzeige (Schalter-Zeile für den
  Knopf ⏱), „Statistik ›" — öffnet das Fenster „Statistik" der Zeiterfassung
  (siehe Kapitel „Zeiterfassung"). Bis zum Umbau am selben Abend standen hier die
  Standarddauer des Countdowns und „Fokuszeit ›". Hendriks Frage war, ob Gewohnheiten und Timer getrennt
  gehören; er will den Timer als Nächstes ausbauen. Gleich danach wollte er die
  Trennung vollständig („der Timer hat nichts mit Gewohnheiten zu tun"): eigenes
  Fenster für die Fokuszeit, das Gewohnheiten-Fenster nur noch mit Verlauf und
  Statistik. Bei 360 px passen die drei Reiter noch ohne Abschneiden
  („Gewohnheiten" ist der längste).

**Schalter als Zeile, Inhalt zum Aufklappen.** Ein einzelner Schalter steht
wie „Darstellung" direkt als Zeile (`.ein-abschnitt.ein-zeile`), ohne
Aufklappen und ohne Erklärtext (Hendrik, 18.10.2026); aufklappbar (`<details>`)
ist nur, was mehr Inhalt hat. Die Erklärung der Flammen-Zählweise steht seitdem
nur noch als Tooltip (`title`) an der Zeile. Der JSON-Export
(`/api/export`) ist am selben Tag ersatzlos weggefallen („braucht man nicht").

Hendriks Vorgabe (gefragt): „Einstellungen öffnen, dann sieht man alle
globalen Einstellungen … und dann ein Reiter zum Öffnen, damit es
übersichtlicher wird". Mein erster Entwurf (Reiter ganz oben, alles andere im
ToDo-Reiter) war nicht gemeint und wurde verworfen. Die Reiterzeile (`.ein-reiter`,
`.ein-reiter-seg`) ist dieselbe wie im Fenster „Gewohnheiten"; `app.js` greift sich
seine Reiter deshalb nur in `#einstellungenHaupt`, `gewohnheiten.js` seine nur im
Fenster. Dort setzt `gewZeigeReiter` `data-reiter` ans Fenster, damit das CSS die
Ecke unter dem vorderen Reiter eckig macht (bei den Einstellungen geht das über
die IDs der beiden Inhalte).

**Karteikarten statt loser Reiterzeile** (Hendrik nach dem ersten Stand am
18.10.2026: „nicht direkt ersichtlich, dass die Reiter zu den Einstellungen
darunter gehören"). Erster Versuch war eine Karte mit Akzent-Unterstreichung
am Reiter — „der blaue Balken" gefiel ihm nicht; sein Vorbild war ein Spiel-Menü
mit abgesetzten Reitern, deren gewählter in den Inhalt übergeht. Die Naht
entsteht über `margin-bottom: -1px` an den Reitern; unter dem gewählten Reiter
ist die obere Ecke des Inhalts eckig (`#einReiterTodo` links,
`#einReiterTimer` rechts; der mittlere Reiter hat beide Ecken rund).

**Ein Akkordeon über alles, beim Öffnen alles zu.** Konto (oben) und die
Abschnitte beider Reiter bilden *ein* Akkordeon: immer nur einer offen
(`resetAkkordeon()`; die Selektoren haben bewusst kein `>`, sonst fielen die
Abschnitte in den Reitern heraus). Beim Öffnen steht keiner offen — Hendriks
Wunsch am 18.10.2026. Zwischendurch waren die drei Gewohnheiten-Abschnitte
offen untereinander (seine erste Wahl); nach dem Ausprobieren wollte er sie
doch eingeklappt. Die Trennlinie zwischen Abschnitten setzt CSS nur *zwischen*
zwei sichtbare (`~`): „Google Kalender" ist ohne Zugangsdaten ausgeblendet, mit
`:first-child` stünde dann eine Linie direkt unter der Reiterzeile.

**Der Dialog sitzt oben fest, nicht mittig** (`#einstellungenPopup`,
`--ein-abstand-oben: 8vh`). Mittig zentriert wanderte seine Oberkante bei jedem
Aufklappen und Reiterwechsel nach oben; jetzt wächst er nur nach unten, bis
zum Rand (dann blättert `.ein-blaettern`). Am Handy gilt weiter Vollbild.
Dieselbe Regel gilt für das Fenster „Gewohnheiten" (`#gewFenster`): dort sprang
die Oberkante beim Wechsel zwischen den Reitern (Hendrik am 18.10.2026). Die
kleinen Dialoge (neue Gewohnheit, Tag nachtragen) bleiben mittig.

**„Verwalten" steht in den Einstellungen, nicht mehr im Fenster** (Hendrik am
18.10.2026, auf Rückfrage: eigener Abschnitt im Reiter „Gewohnheiten"; das
Fenster hat danach drei Reiter, Verlauf, Statistik, Fokuszeit). Vorher war es
der vierte Reiter im Fenster, erreichbar über einen Knopf in den Einstellungen.
Die Liste zeichnet weiter `gewZeichneVerwalten()` in
`gewohnheiten.js`; `gewZeichneAktuell()` zeichnet sie bei jeder Änderung mit,
auch wenn das Fenster zu ist. `gewEinstellungenZeigen()` (gewohnheiten-dialoge.js)
holt dafür bei jedem Öffnen der Einstellungen den Bestand neu (die Liste kann an
einem anderen Gerät geändert worden sein). Der Dialog zum Anlegen/Bearbeiten
legt sich über die Einstellungen; Escape schließt erst ihn, dann die
Einstellungen.

**„Verlauf & mehr" ist ein Eintrag im Reiter „Gewohnheiten", der das Fenster
öffnet** (`#gewVerlaufOeffnen`, ein `<button class="ein-abschnitt ein-zeile
ein-zeile-knopf">` als letzte Zeile hinter „Verwalten", mit Pfeil nach rechts
statt ▾, weil er nicht aufklappt). Das Fenster mit Verlauf, Statistik und
Fokuszeit bleibt, wie es war (Hendrik am 18.10.2026: „besser ist, wenn es wie
davor ist, aber in den Einstellungen verlinkt"). Dazwischen gab es einen
Versuch, alles als dritten Reiter „Verlauf & mehr" direkt in die Einstellungen
zu legen und das Fenster zu streichen (Commit `85c6653`); er wurde noch am
selben Tag zurückgenommen. Falls das Thema wiederkommt: dort steht, wie
`oeffneEinstellungenBei`, das lazy Zeichnen der Abschnitte und die
Escape-/Zurück-Behandlung gelöst waren.

**Der Stift im Verlauf** steht seit 10.11.2026 rechts im Kopf jedes Kalenders
(`gewStiftKnopf`, dieselbe Klasse `.gw-stift` wie in der Verwalten-Liste). Davor
sass er in der gewählten Pille. Er ist ein gezeichnetes Symbol (`GEW_STIFT_SVG`)
statt des Schriftzeichens ✎, das zwischen den Pillen klein und fremd wirkte
(Hendrik am 18.10.2026). Die Karten der Gewohnheiten (`fokus.js`) haben keinen
Stift; dort öffnet ein Tipp auf den Namen den Verlauf.

**Das Zahnrad gibt es zweimal.** Einmal in der Kopfzeile der App
(`#einstellungenBtn`), einmal im Kalender (`.kal-ansicht-zeile`) — am Handy
verdeckt der Kalender die Kopfzeile, und ohne das zweite käme man aus der
Kalenderansicht gar nicht mehr in die Einstellungen. Beide tragen
`.ein-knopf`, werden gemeinsam verdrahtet und gemeinsam mit der Anmeldung
sichtbar gemacht (`zeigeEinstellungenKnopf()`). Reihenfolge in beiden Ecken
gleich: Zahnrad, dann Umschalter.

**„Zoom mit zwei Fingern" (seit 20.08.2026), Standard AUS.** Die Sperre steht
in der Viewport-Zeile in `index.html` (`maximum-scale=1, user-scalable=no`)
und nicht im JS — so gilt sie ab dem ersten Bild und nicht erst, wenn das
Skript gelaufen ist. `wendeZoomAn()` in `app.js` nimmt sie beim Einschalten
wieder heraus. Dazu zwei Riegel für Browser, die den Viewport-Eintrag nur halb
ernst nehmen: `html.ohne-zoom { touch-action: pan-x pan-y }` (nimmt das Zoomen,
lässt jedes Scrollen — Elemente mit eigenem `touch-action` wie das
Kalenderraster behalten ihres) und `preventDefault()` auf `gesturestart` /
`gesturechange` / `gestureend`, die es nur in Safari gibt: iOS ignoriert
`user-scalable=no` seit iOS 10.

Grund für „aus": beim Ziehen eines ToDos und beim Wischen im Kalender löst die
Geste ständig aus Versehen aus, und eine schief gezoomte App bekommt man nur
mit Mühe wieder gerade. **Die Zeile erscheint nur am Touchscreen**
(`pointer: coarse`) — am Rechner zoomt man mit Strg+Mausrad, und daran ändert
der Viewport-Eintrag nichts; ein Schalter, der dort nichts tut, wäre schlimmer
als keiner. Gilt pro Gerät (`localStorage`, Schlüssel `zoom`).

**Am Handy Vollbild** (`max-width: 560px`), am Rechner ein mittiger Kasten von
620 × max. 92vh — dort bleibt das Board drumherum sichtbar, und ein
Vollbild-Schirm wäre für den Inhalt viel leerer Raum. Geschlossen wird über
das **✕ oben rechts**; am Rechner zusätzlich weiterhin per Klick neben den
Kasten.

Die Größe soll das Blättern ersparen. Mehr **Breite** hilft dabei nicht —
nachgemessen ergeben 440 px und 700 px dieselbe Inhaltshöhe, weil die aus den
Zeilen kommt und nicht aus umbrechendem Text. Breiter ist der Dialog
trotzdem, damit die Knopfreihen nicht so gedrängt stehen. Was wirklich half,
waren die **kompakteren Listen-Zeilen** (siehe unten): „Meine Listen" fiel
damit von 697 auf 538 px, und bei 1366 × 768 blättert nichts mehr. Ab rund
780 px Fensterhöhe passt auch der längste Abschnitt („Konto", 595 px) mit
Reserve.

**Aufbau: feste Kopfzeile, darunter der einzige blätternde Teil.** Die
Kopfzeile (`<header class="ein-kopfzeile">`) trägt das ✕ und steht außerhalb
von `.ein-blaettern`, das als einziges `overflow-y: auto` hat. Früher scrollte
die ganze Box — das ✕ wäre nach ein paar Zeilen aus dem Bild gewesen, und am
Handy (Vollbild, kein Rand zum Danebentippen, keine Escape-Taste) gäbe es dann
keinen Weg mehr hinaus. Bewusst **nicht** per `position: sticky` gelöst: unter
einer Gerätekerbe (`safe-area`) klebte der Knopf sonst hinter der Statusleiste.

Zwei Fallstricke dabei: die Kopfzeile ist ein `<header>` und kein `<div>`,
weil die Regel `.einstellungen > div` den ANSICHTEN gilt und hier nicht
mitgreifen darf. Und `.ein-blaettern` braucht `min-height: 0` — ohne das
wächst ein Flex-Kind über seinen Anteil hinaus, statt zu blättern.

**Liste aktivieren.** Unter „Meine Listen" und „Geteilt mit mir" macht ein
Tipp auf die Zeile die Liste zur aktiven (`macheZeileWaehlbar()`). **Der
Dialog bleibt dabei offen** — das AKTIV-Abzeichen wandert nur um, und wer
danach noch etwas anderes einstellen will, muss ihn nicht neu suchen. Die
aktive Zeile ist nicht wählbar (sie trägt kein `.waehlbar`), ihr Name bleibt
ein `<span>` mit dem Abzeichen; `zeichneListen()` baut die Zeilen nach dem
Wechsel neu auf, damit Abzeichen und Wählbarkeit umspringen.

Klicks auf die Knöpfe IN der Zeile (Teilen, Umbenennen, 🗑️) sind
ausgenommen — sonst löste jedes „Umbenennen" auch einen Listenwechsel aus.
Weil der Dialog stehen bleibt, ist die **Snackbar auf `z-index: 130`** hoch
(über die 120 des Dialogs): bei 50 lag sie darunter, und Rückmeldungen wie
„Alle Zugriffe entzogen." wurden zwar gesetzt, sah aber niemand.

**Kompakte Listen-Zeilen.** Name links, Knöpfe rechts **daneben** statt
darunter — das spart je Zeile eine ganze Textzeile samt Abstand, rund 29 px
(Zeilenhöhe von ~105 auf 50 px). Der Umbruch bleibt eingebaut: `.listen-zeile`
ist `flex-wrap: wrap`, `.lz-kopf` wächst (`flex: 1 1 auto`), `.lz-knoepfe`
nicht (`flex: none`). Wird der Name zu lang, rutschen die Knöpfe von selbst
auf die zweite Zeile — genau das Bild von vorher, am Handy der Normalfall.
Bewusst `flex-basis: auto` statt `0` am Kopf: ein halber Listenname wäre
schlechter als eine zweite Zeile.

`.lz-loeschen` trug früher `margin-left: auto`, um die 🗑️ an den rechten
Zeilenrand zu schieben. Das ging, solange die Knopfgruppe die ganze Breite
einnahm; jetzt ist sie nur so breit wie ihr Inhalt und `auto` hätte nichts
mehr zu verteilen — daher ein fester Abstand, der dieselbe Trennung erzeugt.

**Falle, hier wieder aufgetreten:** `.admin-popup-box .btn` setzt
`display: inline-flex` und schlägt damit das eingebaute `[hidden]` des
Browsers — „Alle Personen entfernen" blieb ohne Mitglieder sichtbar. Behoben
mit einer zentralen Zeile `.admin-popup-box .btn[hidden] { display: none }`
für **jeden** Knopf im Dialog, statt wie früher je Knopf einzeln
(`#googleTrennen`, `.google-btn` tragen ihre eigene Zeile noch aus der Zeit
davor). Der Fehler fiel erst auf, als die Ansicht auch ohne Mitglieder
erreichbar wurde — vorher kam man mit 0 Personen gar nicht dorthin.
Die Zeile selbst bekommt bewusst **kein** `role="button"`: sie enthält weitere
Knöpfe, und ein Knopf im Knopf macht die inneren für Vorleseprogramme
unerreichbar. Stattdessen ist der **Name** bei wählbaren Zeilen ein echter
`<button>` — große Fläche für den Finger, sauberer Weg mit der Tastatur.

### Umbau 31.12.2026: Seite am PC/iPad, Fenster rechts (v198)

Mockup von Hendrik abgenommen (`ToDo/entwuerfe/PC-Runde-3012/einstellungen-voll-*`).
Was darüber steht (Akkordeon „Listen“/„Gewohnheiten“, mittiger Kasten am
Rechner), ist damit überholt.

- **PC/iPad (`html.d-gross`):** `#einstellungenPopup` beginnt rechts der
  Seitenleiste und füllt den Rest, eine Spalte (598 px). „Fertig“ ist weg
  (`visibility: hidden`, der Platz bleibt); zurück geht es mit einem zweiten
  Tipp aufs Zahnrad, mit Escape oder über die Seitenleiste (auch den
  Listennamen dort, deshalb `#dSeite .lw-anker` in `NAV_KNOEPFE`).
- **Rechts bzw. als Blatt:** Listen, Gewohnheiten, Zugriff, Daten löschen,
  Konto löschen (`EIN_BLAETTER` / `oeffneEinBlatt` in `app.js`, Klasse
  `seiten-fenster`), dazu Abmelden (`bestaetigen({ seite: true })`). Die
  Ansicht wandert samt Zuhörern ins Fenster und zurück. „Listen“ am Handy
  bleibt das Blatt aus `listenwahl.js`.
- **Zur Seite rücken:** Die Einstellungen sind für die Regel „Seitenfenster
  rechts schieben den Inhalt“ keine Ausnahme mehr; auch „Neue Gewohnheit“,
  „Zeit nachtragen“ und „Konto bearbeiten“ stehen rechts daneben. Unter
  1000 px geht solange die Seitenleiste weg.
- **Zeilen:** „Listen“ und „Gewohnheiten“ sind Knöpfe mit ›; Reiter „Zeit“ hat
  „Zeit nachtragen“ zwischen „Anzeige“ und „Statistik“.
- **Fallen:** Das Fenster rechts trägt `eingabe-popup`; die Escape-Handler der
  Gewohnheiten und der Zeiterfassung nehmen es deshalb ausdrücklich aus
  (`:not(.ein-blatt)`), sonst schloss Escape das Falsche. Es hängt direkt hinter
  `#einstellungenPopup` im Dokument, damit „Neue Gewohnheit“ bei gleichem
  `z-index` darüber liegt. „Klick daneben“ zählt auch auf den Einstellungen
  (`klickDraussenSchliesst`).
- Nebenbei: Im Dunkeln fehlte dem Reiter „Gewohnheiten“ die graue Karte.

### Nachbesserung 31.12.2026: nichts verrutscht mehr (v199)

Hendriks Rückmeldung zu v198; was oben anders steht, ist damit überholt.

- **Fester Platz rechts:** Ab 1000 px endet `#einstellungenPopup` immer 400 px
  vor dem Rand, ein `::after` füllt die Fläche. Deshalb schließt ein Klick auf
  den Hintergrund am PC/iPad die Einstellungen nicht mehr. Unter 1000 px rückt
  die Seite wie bisher.
- **Nichts klappt mehr auf:** Konto, Google Kalender und „Als App installieren“
  sind Zeilen mit ›; ihr Inhalt steht in `#kontoAnsicht`, `#googleAnsicht`,
  `#appAnsicht` (`EIN_BLAETTER`). Das Akkordeon und das ungenutzte
  `oeffneEinstellungenBei` sind weg.
- **Rückfragen und Eingaben** aus den Einstellungen stehen rechts
  (`nebenEinstellungen()` in `bestaetigen` und `textEingabe`).
- **Hilfe, Verlauf & Statistik, Zeit-Statistik:** Aus den Einstellungen heraus
  bleiben diese offen, das Fenster bekommt `neben-ein` plus `seiten-fenster`
  bzw. am Handy `blatt-fenster` (`einstellungenVerlassenFuer`). Zurück ist das
  ✕; „‹ Einstellungen“ gibt es nicht mehr. CSS-Regeln, die die großen Fenster
  ausnehmen, schreiben deshalb `:not(.neben-ein)`.
- **Zeilen wie iOS:** „Neue Gewohnheit“/„Neue Liste“ sind Zeilen
  (`.ein-neu-zeile`), das Archiv zeigt blauen und roten Text statt Kapseln.
- **Kalender:** „Heute“ ist ein blauer Text ohne Kapsel.

### Hilfe und Statistiken als Seiten, Verwaltung mit Fenster rechts (31.12.2026, v200)

Ersetzt aus v199 den Punkt „Hilfe, Verlauf & Statistik, Zeit-Statistik“;
`neben-ein` gibt es nicht mehr.

- `#gewFenster`, `#zeitFenster`, `#hilfeFenster` sind **Seiten**: am PC/iPad
  dieselben Regeln wie `#einstellungenPopup` (design-d.css), am Handy
  ganzseitig statt Blatt (aus `blatt.js` und den `d-klein`-Listen raus,
  z-index 116 über dem Zeit-Blatt). „‹ Einstellungen“ öffnet auch das Fenster
  rechts wieder, aus dem man kam (`zurueckBlatt`).
- Archiv-Knöpfe: die Glas-Regeln von `.btn` brauchen `!important`, sonst
  bleiben Kapseln stehen. **Mit archivierter Gewohnheit prüfen**, sonst sieht
  man den Abschnitt nicht.
- **Verwaltung:** „···“ öffnet am PC/iPad `.vw-seite` rechts, unter 700 px
  `.vw-blatt` von unten; die Rückfragen stehen an derselben Stelle
  (`.vw-rechts` / `.vw-unten`). Ab 1000 px ist rechts fest 400 px frei.
### Hilfe (seit 19.10.2026)

Zeile „❓ Hilfe ›“ unter „Konto“ (`#hilfeOeffnen`), öffnet das Fenster
`#hilfeFenster` (`hilfe.js`). Anlass war die Analyse vom 19.10.2026: viele
Funktionen stecken hinter Klick, Doppelklick, Ziehen oder Wischen, und die
Farben erklärte nirgends jemand. Hendriks Wahl: Zeile bei den globalen Zeilen,
eigenes Fenster wie „Verlauf & Statistik“ (schließt die Einstellungen, oben
fest, am Handy Vollbild), sieben aufklappbare Abschnitte als EIN Akkordeon.

- **Aufbau eines Abschnitts (zweite Runde, 19.10.2026):** Hendrik fand den
  Inhalt „noch nicht so übersichtlich, sollte extrem einfach zu erkennen sein“
  (die Struktur mit den sieben Abschnitten blieb). Gewählt aus drei Skizzen:
  „Kurz + Mehr dazu“. Jeder Abschnitt zeigt zuerst einen **Spickzettel**
  (`dl.hilfe-zeilen`, je Zeile `div.hilfe-zeile` mit `dt` = was man will,
  `dd` = wie es geht, höchstens ein Satzstück), danach `details.hilfe-mehr`
  „Mehr dazu“ mit Sonderfällen und Feinheiten. Erste Schritte ist nummeriert
  (`.hilfe-nummeriert`), ToDos hat Symbol-Pillen (`.hilfe-chips`), Farben
  nutzt die echten `.col-count`-Pillen (`.hilfe-schmal` = schmale linke
  Spalte). Gesten stehen als „2× antippen“ da und werden einmal oben erklärt
  (`.hilfe-vorab`: am Rechner ein Doppelklick) statt in jeder Zeile doppelt.
  **Falle:** `hilfe.js` zählt nur `details.ein-abschnitt` zum Akkordeon —
  `hilfe-mehr` darf diese Klasse nie bekommen, sonst klappt es die Abschnitte
  zu; es geht mit seinem Abschnitt zu (Öffnen und Zuklappen). Neue Bedienung
  gehört als Zeile in den Spickzettel, wenn sie eine Hauptsache ist, sonst
  unter „Mehr dazu“. sw.js v51.
- **Der Text steht fest in `index.html`.** Wer eine Bedienung ändert (Geste,
  Symbol, Farbe, Ort einer Einstellung), passt die Hilfe im selben Commit mit
  an — sonst erklärt sie bald etwas, das es nicht mehr gibt. Gesten stehen
  immer für beide Geräte da („Doppelklick (am Handy zweimal tippen)“).
- **Erster Start:** die Hilfe geht seit 20.12.2026 NICHT mehr von selbst auf
  (`hilfeBeimErstenStart` und `localStorage.hilfeGezeigt` gibt es nicht mehr).
  Den Einstieg machen die Startkarte und die Erst-Tipps, siehe Abschnitt
  „Erststart“ ganz unten.
- **Escape** in der Einfangphase mit `stopImmediatePropagation` (wie die
  Fenster der Zeiterfassung), sonst schlösse derselbe Druck den Kalender
  dahinter. Die Zurück-Taste am Handy erreicht die Hilfe über
  `schliesseObersteEbene()` in `kalender.js`.
- Die Farbmuster im Abschnitt „Farben“ benutzen dieselben Variablen wie die
  Karten (`--red`, `--yellow`, `--accent`) und folgen damit beiden Themen.

### Escape schließt nur das Innerste (seit 19.10.2026)

Vorher schloss derselbe Tastendruck neben Einstellungen, Listenmenü, Farbauswahl,
Bereichs-Werkzeugen oder einem Eingabefeld auch den Kalender dahinter: `app.js`
und `kalender.js` hängen beide am `document`, `kalender.js` kommt danach. Jetzt
gilt: **Hat Escape etwas geschlossen, ist es verbraucht.** Der Handler in `app.js`
ruft dann `stopImmediatePropagation()` auf (Einfangphase unnötig, weil `app.js`
vor `kalender.js` lädt — bei geänderter Skript-Reihenfolge prüfen), die Eingabefelder
(ToDo bearbeiten: Titel und Notiz, Anlegefeld: Titel und Notiz, Bereich und
Thema umbenennen, Listentitel umbenennen) rufen `e.stopPropagation()`. Ein
neues Eingabefeld mit eigenem Escape braucht dieselbe Zeile.
**Offener Rest:** Escape bei Fokus auf einem Knopf, Datums- oder Auswahlfeld
*im* ToDo-Bearbeiten bricht das Bearbeiten nicht ab und schließt weiter den Kalender.

## Benachrichtigungen

Zwei Bausteine, unabhaengig voneinander nutzbar: eine echte Push-Meldung
("3 ToDos sind fällig") und eine Zahl auf dem App-Icon (Badge), sobald die
App auf dem Handy zum Home-Bildschirm hinzugefuegt wurde.

**Web Push von Hand, ohne Bibliothek** (`functions/_lib/webpush.js`): das
Projekt hat bewusst kein `package.json`/Build-Schritt (siehe oben), deshalb
die Verschluesselung (RFC 8291, "aes128gcm") und die VAPID-Signatur
(RFC 8292, ES256-JWT) direkt mit WebCrypto (`crypto.subtle`) implementiert.
Beide Standards gelten fuer iOS/Safari (ab 16.4, nur fuer eine vom
Home-Bildschirm gestartete App) genauso wie fuer Chrome - Apple nutzt fuer
Web Push denselben offenen Push-Dienst wie jeder andere Browser, kein
eigenes APNs-Zertifikat noetig. Verifiziert per isoliertem Rundlauf-Test
(verschluesseln mit dem Projekt-Code, entschluesseln mit einer gespiegelten
Referenz-Implementierung in Node) - ein echtes Geraet laesst sich von hier
aus nicht pruefen.

**Tabelle `push_subscriptions`**: ein Abo je Geraet/Browser (`endpoint` +
die beiden Schluessel `p256dh`/`auth` aus der PushSubscription des
Browsers). Ein Nutzer kann mehrere Zeilen haben (mehrere Geraete); meldet
sich dasselbe Geraet erneut an, ersetzt `ON CONFLICT(endpoint)` die
bestehende Zeile.

**Endpunkte** unter `/api/push/`:
- `abonnieren` (POST, angemeldet) - Abo speichern/erneuern
- `abbestellen` (POST, angemeldet) - eigenes Abo loeschen
- `pruefen` (GET/POST) - KEIN Nutzer-Endpunkt, siehe unten

**Zeitsteuerung ohne eigenen Cloudflare-Worker.** Cloudflare Pages kennt
selbst keine Cron Triggers (die gibt es nur fuer eigenstaendige Worker mit
`scheduled()`-Handler - ein zweites Cloudflare-Projekt nur dafuer war hier
nicht im Verhaeltnis). Stattdessen prueft `/api/push/pruefen` bei jedem
Aufruf frisch, welche Nutzer mit Push-Abo faellige/ueberfaellige, nicht
erledigte ToDos haben, und verschickt bei Bedarf. Ein kostenloser externer
Dienst ([cron-job.org](https://cron-job.org), kein Konto-Zwang) pingt diesen
Endpunkt mehrmals taeglich an - GET oder POST auf
`https://todo.it-wolf.org/api/push/pruefen`, Header `X-Cron-Secret: <Wert
von PUSH_CRON_SECRET>`. Ungueltige Abos (Geraet abgemeldet: 404/410 vom
Push-Dienst) werden dabei automatisch aus der Datenbank entfernt.

**"Heute" in Europe/Berlin, nicht UTC** (`heuteBerlin()` in `pruefen.js`) -
sonst faellt der Tageswechsel je nach Sommer-/Winterzeit bis zu zwei Stunden
falsch.

**Badge (Zahl auf dem App-Icon).** Zwei Wege zum selben Ziel, weil ein
Skript das Icon nur anfassen kann, waehrend ein Fenster offen ist:
- Im Vordergrund: `aktualisiereBadge()` in `app.js`, bei jedem `render()`
  neu berechnet ueber ALLE Listen (nicht nur die aktive).
- Im Hintergrund: der Push-Payload traegt die Zahl mit (`badge` im
  JSON), der Service Worker setzt sie im `push`-Event
  (`self.registration.setAppBadge()`, siehe `sw.js`).

**Die Zahl haengt am Benachrichtigungs-Schalter** (seit 20.08.2026). Steht er
auf Aus, verschwindet die Zahl sofort (`setzeBadgeErlaubt(false)` loescht sie
und sperrt `aktualisiereBadge()`), und beim naechsten Einschalten kommt sie
zurueck. Grund: fuer den Nutzer ist beides dasselbe „die App meldet sich" - ein
roter Punkt am Icon nach dem Abschalten der Benachrichtigungen sieht aus, als
haette der Schalter nicht gegriffen.

Beim Start entscheidet `pruefeBadgeErlaubnis()`. Sie prueft ERST
`Notification.permission` und danach das Abo - der Umweg ueber
`navigator.serviceWorker.ready` kommt bei einem Service Worker, der sich nicht
installieren laesst, naemlich nie zurueck, und die Zahl haenge dann fuer immer
in der Schwebe. Aus demselben Grund steht ein 4-Sekunden-Rennen um die
Abo-Abfrage: bleibt sie stumm, entscheidet die erteilte Erlaubnis allein.
Ohne `PushManager` (Safari-Tab am iPhone) gibt es gar keinen Schalter, den man
umlegen koennte - dort bleibt die Zahl wie bisher erlaubt.

**Bekannter Kompromiss:** ohne Push (0 faellige ToDos) wird die Zahl NICHT
im Hintergrund auf 0 gesetzt - eine "stille" Push-Nachricht ohne sichtbare
Meldung ist bei iOS/Chrome nicht zuverlaessig erlaubt (beide zeigen sonst
selbst eine generische Ersatzmeldung). Die Zahl stimmt spaetestens beim
naechsten Oeffnen der App wieder.

### WhatsApp-Morgenliste

Seit 13.10.2026 geht beim ersten Pruefen des Tages zusaetzlich eine WhatsApp
mit den **Namen** der faelligen und ueberfaelligen ToDos an Hendrik. Vom
14. bis 18.10.2026 standen dort auch die **roten Google-Termine** des Tages;
die sind wieder raus (siehe unten). Der Push bleibt unveraendert (3x taeglich,
nur die Zahl, nur ToDos).

- **Gleiche Regel wie der Push:** nicht erledigt, `due` gesetzt, `due <= heute`
  (Berlin), ueber alle Listen, in denen das Konto Mitglied ist, auch geteilte.
  ToDos ohne Termin und erledigte kommen nie vor. Ueberfaellige tragen das
  Datum ("seit 10.10."), hoechstens 8 Eintraege, danach "+ N weitere". Lange
  Texte werden auf 80 Zeichen gekuerzt, Zeilenumbrueche zu Leerzeichen.
- **Rote Google-Termine: entfernt am 18.10.2026.** Hendrik wollte, dass die
  Funktion nur fuer ihn gilt und nicht in der Datenschutzerklaerung auftaucht.
  Ein ehrlicher Text haette sonst sagen muessen, dass Titel von Google-Terminen
  an CallMeBot gehen, und das gefaehrdet die Google-Verifizierung. Seitdem
  holt der Server Termine NUR noch, wenn jemand den Kalender in der App
  benutzt, nie im Hintergrund. Weg sind `roteTermineAm()`, `terminLiegtAmTag()`
  und `FARBE_ROT` aus `google.js` und die Kalender-Zeilen in `whatsapp.js` und
  `pruefen.js`. Im Git-Verlauf (Commit vor dem 18.10.2026) liegen sie noch.
- **Ausloeser:** ein faelliges ToDo. Ohne geht nichts raus.
- **Aufbau der Nachricht:** `📋 N ToDos faellig (TT.MM.)` und eine Zeile je
  ToDo. Gibt es nur ein ToDo, steht `📋 1 ToDo faellig`.
- **Nur der Morgenlauf:** `istMorgenlauf()` prueft die Berliner Stunde (< 10).
  Der Aufruf um 7 Uhr zaehlt, 12 und 17 Uhr nicht. Winterzeit ist egal, weil
  cron-job.org in Europe/Berlin plant.
- **Nur ein Konto:** `WHATSAPP_NUTZER` (E-Mail, ohne Beachtung der Gross- und
  Kleinschreibung). CallMeBot schickt ohnehin nur an EINE Nummer. Andere
  Nutzer der App merken nichts. Fehlt die Variable: Antwort
  `"whatsapp":"nicht eingerichtet"`, sonst keine Wirkung.
- **Secrets im Pages-Projekt `todo-app`:** `WHATSAPP_NUTZER`, `TELEFON`
  (`+49...`, ohne Leerzeichen), `CALLMEBOT_KEY`. Hochladen aus einer Datei mit
  `npx.cmd wrangler pages secret bulk <datei> --project-name todo-app` (aus
  einem Terminal, in dem Wrangler angemeldet ist). **Danach einen leeren
  Commit pushen**, sonst sieht die laufende Bereitstellung die Werte nicht
  (siehe Falle bei den Benachrichtigungen oben).
- **Antwort des Endpunkts** enthaelt `whatsapp`: `gesendet (N ToDos)`,
  `nichts faellig`, `uebersprungen (nicht der Morgenlauf)`,
  `nicht eingerichtet` oder `fehlgeschlagen: <Grund>`. Ein Fehler beim Senden
  stoert den Push nie, der Aufruf bleibt HTTP 200 (cron-job.org meldet ihn
  deshalb nicht als Fehlschlag, die Antwort muss man ansehen).
- **Zum Ausloesen von Hand:** `...pruefen?whatsapp=jetzt` mit dem Geheimnis
  (Header `X-Cron-Secret`) sendet auch ausserhalb des Morgenlaufs. Nuetzlich zum
  Testen und wenn der Morgenlauf ausgefallen ist.
- **CallMeBot** (`functions/_lib/whatsapp.js`): kostenlos, nur fuer
  persoenlichen Gebrauch, sendet von SEINER Nummer an die eigene. Fehler
  kommen mit Status 201 und "ERROR" im Text, deshalb prueft der Code auch den
  Inhalt. Zwei Versuche, 3 s Pause. Bei Erfolg schickt der Dienst die Nummer
  im Antworttext zurueck, die Antwort wird deshalb nie weitergereicht. Der
  Dienst hatte im Januar 2026 eine laengere Pause (Forum: simon42); faellt er
  aus, kommt die Liste nicht. Der Push bleibt dann der Rueckfall.
- **Preis:** Die ToDo-Texte gehen im Klartext ueber CallMeBot, auch die in
  geteilten Listen von anderen angelegten. Wird der Morgenlauf doppelt
  ausgeloest (etwa durch einen Wiederholungsversuch von cron-job.org), kommt die
  Nachricht doppelt; eine Sperre dagegen gibt es nicht (braeuchte eine Tabelle).
- **Getestet** am 13.10.2026 lokal mit `wrangler pages dev`, Testnutzer in der
  lokalen Datenbank und einem Fake statt CallMeBot: Auswahl (Ueberfaellige
  zuerst, geteilte Liste dabei, erledigte/zukuenftige/termin-lose/fremde nicht),
  403 ohne Geheimnis, Uebersprungen am Abend, Erzwingen, ohne Einstellung,
  CallMeBot nicht erreichbar. Dazu 21 Einzeltests der Bibliothek (Text,
  Morgenlauf-Grenzen in Sommer- und Winterzeit, Senden, Fehler, Maskierung).
  Die Tests liegen nicht im Repo, weil Dateien im Wurzelverzeichnis oeffentlich
  ausgeliefert werden.
- **Getestet am 14.10.2026 (rote Termine):** 32 Einzeltests (Tagesfilter inkl.
  Mitternacht, UTC-Zeitpunkte, beide Sommerzeit-Umstellungen; Nachrichtentext;
  Endpunkt gegen eine echte SQLite mit nachgebautem Google und CallMeBot) und
  acht Laeufe in `wrangler pages dev` gegen lokale D1 mit lokalem Fake statt
  Google: ToDos + Termine, nur Termine, nur ToDos, nichts, Google-Fehler mit und
  ohne ToDos, ohne Konto, 7-Uhr-Sperre, 403. **Ungeprueft:** ein echter Lauf
  gegen Googles Server aus der Pages-Umgebung heraus (der Abruf selbst ist
  derselbe Code wie im Kalender-Panel, der Umtausch des Zugriffs-Tokens
  ebenso). Erste echte Nachricht mit roten Terminen: Donnerstag 15.10.2026,
  7 Uhr ("Regel KA" 11:45).

### Abendlauf: offene Gewohnheiten (seit Oktober 2026)

Im Lauf ab 15 Uhr Berliner Zeit (praktisch der 17-Uhr-Anpinger) nennt die
Push-Meldung zusaetzlich die heute noch offenen Gewohnheiten. Wer nur offene
Gewohnheiten hat, bekommt die Meldung trotzdem. Rechnung in
`functions/_lib/erinnerung.js` (`istAbendlauf`, `offeneGewohnheitenJeNutzer`,
`baueErinnerung`), "offen" wie im Streifen ueber `nochOffen()` aus
`_lib/heute.js`: eine Obergrenze ohne Eintrag ruht und zaehlt nicht mit.

**Texte seit 20.12.2026 (Hendrik: "zu sanft ... was muss ich genau machen ... mit
Emojis, mit Flamme"; gewaehlt in der Frage "Antreibend + Serie")** - vorher nur
"2 ToDos sind faellig oder ueberfaellig, 1 Gewohnheit ist heute noch offen" unter
dem festen Titel "ToDo-Liste". Jetzt:

- **Titel nach Lage, die Flamme zuerst:** irgendeine offene Gewohnheit mit Serie
  >= 2 -> "🔥 Jetzt dranbleiben!"; sonst Ueberfaellige -> "⏰ 2 ToDos ueberfaellig -
  jetzt ran!"; sonst nur Gewohnheiten -> "💪 Heute noch offen - los!"; sonst "📋 3
  ToDos heute - erledigen!".
- **Text, je Zeile eins:** zuerst die Gewohnheiten (hoechstens 4, dann "+ N weitere
  Gewohnheiten"), mit Rest und Serie - "🎯 Wasser trinken: noch 3 von 8 Glaeser · 🔥
  12 Tage am Stueck", "🎯 Lesen (Woche 2 von 3) · 🔥 2 Wochen am Stueck"; die mit der
  laengsten Serie oben (wer am meisten zu verlieren hat). Dann die ToDos mit NAMEN
  wie in der WhatsApp-Morgenliste (hoechstens 5, Ueberfaellige "(seit dd.mm.)",
  danach "+ N weitere ToDos"; `kuerzen`/`kurzDatum` kommen aus `_lib/whatsapp.js`).
- **Schlusssatz passend zur Zaehlweise** (Einstellung "Flamme", kontoweit): bei
  "Reihe" "🔥 Heute nicht abreissen lassen!", bei "absolut" "🔥 Hol dir heute die
  naechste Flamme!" - dort kostet ein Fehltag nichts, "abreissen" waere gelogen.
- **Die Serie ist die der App:** `flammeFuer()` aus `_lib/tag.js` ueber die VOLLE
  Historie (vorher las dieser Lauf nur die laufende Woche), Einheit aus
  `flammenEinheit()` (x-pro-Woche im Reihen-Modus zaehlt Wochen). Eine Flamme steht
  erst ab 2 - "1 Tag" ist noch keine Serie. Kostet je Nutzer mit Abo zwei Abfragen
  mehr pro Abendlauf.
- **Datenschutz-Nebenwirkung:** die Namen der ToDos und Gewohnheiten stehen jetzt im
  Push-Text, also auch auf dem gesperrten Bildschirm. Der Push selbst ist
  Ende-zu-Ende verschluesselt (Web-Push-Standard); sichtbar ist der Text nur dort, wo
  das Geraet ihn anzeigt.
- **Badge** weiter = Zahl der faelligen ToDos, `pruefen.js` holt dafuer jetzt die
  ToDos selbst (statt `COUNT`), nach `due` sortiert.

- **Die Badge-Zahl bleibt die der ToDos** (Hendriks Entscheidung, gefragt).
  Kommt die Meldung nur wegen Gewohnheiten, steht `badge: 0` im Payload - der
  Service Worker setzt das Icon damit auf null, was zu "keine ToDos faellig"
  passt.
- **Nicht morgens und mittags:** um 7 Uhr waeren alle Gewohnheiten offen, das
  waere Rauschen. Die verworfene Alternative war "in jedem Lauf und im Badge".
- Vorher hatte die eigene Fokus-App einen zweiten Push-Weg (Tabelle
  `fokus_push_subscriptions`, eigener cron-job auf fokus.it-wolf.org). Null
  Abos am 17.10.2026 - er fiel mit der Fokus-App weg, die Tabelle ist seit
  dem 21.11.2026 geloescht.
- **Zum Testen:** `?abend=jetzt` erzwingt den Abendteil, `?trocken=1` rechnet
  nur und schickt nichts (weder Push noch WhatsApp); die Antwort enthaelt dann
  `vorschau` mit Text und Badge je Nutzer. Beides braucht das Geheimnis.
- **Getestet am 17.10.2026** lokal: Trockenlauf mit Test-Abo (ToDos +
  Gewohnheiten in einer Zeile, Badge = ToDos), 403 ohne Geheimnis, Grenze 7/12
  Uhr nein, 17 Uhr ja (auch Sommerzeit). **Ungeprueft:** die echte Zustellung -
  die zeigt erst der 17-Uhr-Lauf live.
- **Getestet am 20.12.2026 (neue Texte):** zehn Faelle der Textfunktion in Node
  (1 ToDo, ueberfaellige, Rest-Zeile bei 8 ToDos, Gewohnheiten ohne/mit Serie,
  Reihe und absolut, x pro Woche in Wochen, 6 Gewohnheiten, Menge ohne Einheit,
  200-Zeichen-Name) und ein Trockenlauf von `wrangler pages dev` gegen die lokale
  D1 mit Test-Abo, 12 Tagen Wasser am Stueck und zwei Lesen-Wochen (Ergebnis wie
  erwartet: "🔥 12 Tage am Stueck", "2 Wochen am Stueck", Badge 6, ToDos mit
  Datum). **Ungeprueft:** die echte Zustellung und wie iOS/Android die mehrzeilige
  Meldung kuerzen (lange Listen zeigt der Sperrbildschirm nur in den ersten Zeilen,
  aufgeklappt alles) - das zeigt erst der naechste Live-Lauf; ein Morgenlauf-
  Trockenlauf mit nur ToDos (nur in der Textfunktion getestet, nicht ueber den
  Endpunkt, weil der Lauf von der Uhrzeit abhaengt).

## Offline

Die App funktioniert auch ohne Internet — vorausgesetzt, sie wurde auf dem
Gerät mindestens einmal online geöffnet. Zwei getrennte Mechanismen:

**App-Shell** (`sw.js`, Service Worker): cached die Seite unter `/`, alle
Skripte, `style.css`, `manifest.json` und die beiden Icons (Liste
`SHELL_FILES`) — nicht `/api/*`. Strategie network-first mit Cache-Fallback
(nicht cache-first), damit ein Push auf `main` sofort bei jedem
Online-Aufruf ankommt und nur der Offline-Fall die alte Version zeigt.
**Wichtig:** Bei jeder Änderung an einer der gecachten Dateien die Konstante
`CACHE_NAME` in `sw.js` hochzählen — sonst räumt `activate()` den alten Cache
nicht auf und wiederkehrende Nutzer bleiben auf dem alten Stand hängen, ohne
dass das irgendwo auffällt.

Seit 23.11.2026 (v83) gelten dabei drei Regeln:

* **Kein `/index.html` im Cache.** Cloudflare Pages leitet `/index.html` per
  308 auf `/` um. `cache.addAll` legte die umgeleitete Antwort ab, und eine
  Antwort mit `redirected` lehnen Safari und Chrome bei einer Navigation ab.
  Die Installation holt die Dateien deshalb selbst und legt eine umgeleitete
  Antwort als neue `Response` ab (`ohneUmleitung()`); in den Cache kommen nur
  200er ohne Umleitung (`taugtFuerCache()`). Vorher landeten dort auch 404 und
  500 und überschrieben die gute Fassung.
* **Navigationen fallen auf `/` zurück**, mit `ignoreSearch` und
  `ignoreVary`. Das deckt alte Home-Bildschirm-Symbole ab, die noch
  `./index.html` als Startadresse tragen (iOS liest das Manifest nur beim
  Hinzufügen), und Adressen mit `?beitreten=`/`?weiter=`. `start_url` im
  Manifest ist jetzt `/`.
* **Frist von 3 s** (`NETZ_FRIST`): antwortet das Netz bis dahin nicht, kommt
  die gecachte Fassung, der Abruf läuft im Hintergrund weiter und frischt den
  Cache auf. Kam die Seite selbst aus dem Cache, holen CSS und Skripte zehn
  Sekunden lang sofort ihre gecachte Fassung (`cacheZuerstBis`). Sonst wartete
  jede noch einmal 3 s, und HTML und Skripte könnten aus verschiedenen
  Ständen stammen. Ohne Frist hing der Start bei schlechtem Netz, bis das
  Betriebssystem aufgab.

**Daten** (`app.js`, kein Backend-Zugriff nötig): `localStorage` spiegelt
unter dem Schlüssel `todoCache` die letzte erfolgreiche Antwort von
`GET /api/todos` (siehe `speichereCacheLokal()`/`ladeCacheLokal()`). Schlägt
ein Request fehl (`loadState()`/`save()`), wird daraus statt aus einem
geleerten Board wiederhergestellt. Seit 23.11.2026 wartet `loadState()`
höchstens 5 s (`START_FRIST_MS`), wenn es einen lokalen Stand gibt; danach
zeigt die App ihn mit der Pille „Offline“ am Titel (dem einzigen Offline-Hinweis). Kommt die Antwort später
doch, setzt `spaeteStartAntwort()` sie ein, mit denselben Vorsichtsregeln wie
`ladeFrischNach()` (wurde inzwischen etwas geändert, gespeichert oder
getippt, wird nichts überschrieben). Ohne lokalen Stand gibt es keine Frist:
dann ist nichts zu zeigen, und die Anmeldemaske braucht ohnehin die
(401-)Antwort. Änderungen, die offline nicht gespeichert
werden konnten, landen zusätzlich unter `todoPending` — verschachtelt pro
Konto (`eigeneEmail`), damit auf einem gemeinsam genutzten Gerät ein
Kontowechsel nicht fremde, noch nicht hochgeladene Änderungen verwirft.
`save(boardId)` ist die einzige Stelle, die diese Pending-Liste pflegt (auch
beim automatischen Nachreichen über `versucheAusstehendeZuSynchronisieren()`
nach einem `online`-Event, `visibilitychange` oder App-Start) — bewusst
keine zweite, parallele Implementierung.

~~**Bekannter Kompromiss:** „letzter Speichervorgang gewinnt"~~ — seit
19.10.2026 behoben, siehe „Mehrere Geräte" direkt unten. Ein Pending-Eintrag
trägt seitdem auch Basis, Stand und Unterpunkte mit (vorher fehlten die
Unterpunkte, und das Nachreichen löschte alle Unterpunkte der Liste).

Eine neue Liste anlegen, umbenennen, löschen, teilen oder Mitglieder
verwalten bleibt bewusst online-only (eigene, sofortige Requests ohne
lokalen Fallback) — der Server vergibt dabei IDs und prüft Limits, das lässt
sich nicht sinnvoll offline vorwegnehmen.

**Termine ohne Netz anlegen** (seit 26.12.2026): neue Google-Termine warten
unter `terminWarteschlange` (je Konto) und gehen beim App-Start, beim
Zurückkehren in die App und beim `online`-Event raus; geschlossen sendet die App
nichts. Jeder Termin bringt seine Google-Kennung mit (`neueId`): meldet Google
409, wird der vorhandene Termin mit dem aktuellen Stand überschrieben statt
doppelt angelegt. Änderungen an Einzelterminen warten in derselben Schlange
(`art: "aendern"`) samt `basis`, dem Stand vor der Änderung; weicht Google davon
ab, antwortet `PUT` mit `konflikt` (bzw. `weg`) und die App fragt nach.
Serientermine ändern und jedes Löschen brauchen weiter Netz. Eine offline angelegte Serie zeigt bis zum Senden nur den ersten Tag.
Abmelden verwirft Wartendes (wie bei den Gewohnheiten).

## Mehrere Geräte (seit 19.10.2026)

**Der Fehler, der es auslöste:** Die ToDos kamen nur beim Start vom Server,
und `PUT /api/todos` ersetzt den kompletten Inhalt einer Liste. Ein PC-Tab,
der seit dem Morgen offen stand, kannte nichts, was das Handy seitdem
angelegt hatte — und löschte es beim nächsten Abhaken still vom Server. In
der Analyse vom 19.10.2026 mit zwei Tabs nachgestellt.

**Zwei Teile, der zweite ist das eigentliche Netz:**

1. **Nachladen beim Zurückkommen** (`ladeFrischNach()` in `app.js`): bei
   `visibilitychange` (Tab, Handy-App wieder vorne) und `focus` (PC, Tab war
   sichtbar, nur ein anderes Programm vorne) holt die App `GET /api/todos`
   neu. Hendriks Wahl: kein Takt im Hintergrund. Nie mitten im Tippen
   (`tipptGerade()` — `render()` würde das offene Feld neu bauen), dann
   neuer Versuch nach 4 s. Hat sich während der Abfrage hier etwas geändert
   (Zähler `aenderungen`, zählt jeden `save()`-Aufruf), wird die Antwort
   verworfen. Ohne Neuigkeiten kein Neuzeichnen.
2. **Stand-Abgleich beim Speichern:** `boards.stand` (Migration
   `migration-stand.sql`) zählt jedes `PUT` hoch. `GET` liefert ihn je Liste
   (`listen[].stand`), `save()` schickt ihn mit. Passt er nicht mehr, kommt
   **409 mit dem aktuellen Inhalt** zurück (gleiche Form wie `GET`, über
   dieselben `…Aus()`-Funktionen in `todos.js`). Die App mischt dreiseitig
   (`mischeDreiWege()`): Basis = letzter gemeinsamer Stand (`basis[listeId]`,
   gesetzt bei `GET` und nach jedem erfolgreichen `PUT`), dazu hier und dort.
   Feld für Feld: was nur eine Seite geändert hat, gilt; ändern beide
   dasselbe Feld, gewinnt dieses Gerät (Hendriks Wahl). Gelöscht bleibt
   gelöscht, außer die andere Seite hat den Eintrag geändert. Bis zu drei
   Versuche, danach wie offline (Pending). Hat das Mischen sichtbar etwas
   gebracht: Snackbar „Änderungen von einem anderen Gerät übernommen."

**Fallen beim Mischen:**

- `undefined` und `null` gelten als gleich (`gleicherWert()`). Lokal
  angelegte ToDos haben z. B. `order: undefined`, der Server liefert `null` —
  ohne die Gleichsetzung sähe jedes frische ToDo „geändert" aus und überstimmte
  die andere Seite.
- `ersetzeInhalt()` tauscht die Felder im bestehenden Objekt, statt
  `daten[id]` neu zuzuweisen — `state` zeigt bei der aktiven Liste auf genau
  dieses Objekt.

**Grenzen, bewusst:** Ohne mitgeschickten Stand (alte App aus dem Cache,
Pending-Einträge von vor dem 19.10.2026, frisch angelegte Liste vor dem
ersten Speichern) prüft der Server nicht — altes Verhalten. Zwischen dem
Lesen des Stands und dem Schreiben im `PUT` liegt ein Fenster von
Millisekunden. Neuer Tag um Mitternacht kommt weiter erst beim nächsten
Zurückkommen.

**Nebenfund, gleich behoben:** `save()` merkte sich einen Speicherwunsch
während eines laufenden Speicherns nur als Ja/Nein und speicherte danach die
AKTIVE Liste. Wer in der Heute-Spalte ein ToDo einer anderen Liste abhakte,
während gespeichert wurde, verlor dessen Speichern. Jetzt eine Menge
(`nachzuholen`) mit der richtigen Liste.

## Warteliste und Verwaltung

Auf dem Anmeldebildschirm führt „Noch keinen Zugang? Eintragen" zu einem
Formular (Name + Adresse) → `/api/waitlist`. Der Eintrag landet in der Tabelle
`waitlist`; der Eintragende bekommt eine Bestätigung, die Verwaltung eine
Benachrichtigung.

Unter **[/admin](https://todo.it-wolf.org/admin)** stehen offene Anfragen und
die Nutzerliste. Freischalten legt das Konto an und verschickt eine
Willkommensmail; Ablehnen setzt nur den Status — bewusst ohne Mail.

**Eine Zugangsspalte: `users.todo_zugang`.** Sie gilt für die ganze App,
seit Oktober 2026 also auch für Gewohnheiten und Timer. Freischalten setzt sie
immer (`admin/waitlist.js`, `admin/genehmigen.js`).

Bis zur Fusion gab es daneben `users.fokus_zugang` für die eigene Fokus-App,
beide Apps schrieben in dieselbe `waitlist`, und `waitlist.quelle` entschied,
welche Spalte das Freischalten setzte; dazu kamen Selbstbedienungs-Knöpfe in
beiden Apps und ein Fokus-Schalter in der Nutzerliste. Das ist alles raus.
`fokus_zugang` ist seit dem 21.11.2026 gelöscht (bis dahin stand sie ungelesen
weiter da); `waitlist.quelle` bleibt und ist für neue Einträge immer `'todo'`.

**Gesperrt heißt gesperrt** (seit 31.12.2026, Hendriks Entscheidung): Ein Konto
ohne `todo_zugang` kann sich nicht mehr selbst freischalten. Code anfordern,
Code eingeben und die Warteliste antworten mit 403 (`GESPERRT_TEXT` in
`_lib/zugang.js`), ein noch gültiger Anmeldelink führt auf `/?login=gesperrt`.
Bis dahin setzte jeder dieser Wege die Spalte still zurück auf 1; das stammte
aus der Zeit der getrennten Fokus-App und hebelte das Sperren aus.
**Gesperrte finden und freischalten:** `/admin` → Filter „Gesperrt“ → Menü `···`
bei der Person → „ToDo-Zugang“. Beim eigenen Konto ist der Schalter gesperrt:
`/admin` hängt zwar an `role`, aber ohne `todo_zugang` klappt keine neue
Anmeldung mehr.

**Kein „ToDo-Zugang aufgeben“ mehr für Nutzer** (seit 18.10.2026, Hendriks
Wunsch): In den Einstellungen gibt es nur noch Abmelden und Konto löschen.
Der Knopf samt `/api/auth/zugang-aufgeben` ist raus — er stammte aus der Zeit
mit getrennter Fokus-App, in der man eine der beiden Apps aufgeben konnte,
ohne das Konto zu löschen.

**Die Willkommensmail meldet direkt an.** Sie enthält einen Anmeldelink, der
sieben Tage gilt (`functions/_lib/willkommen.js`). Er liegt als normaler
Eintrag in `login_codes` und wird vom selben `/api/auth/link` eingelöst,
gebaut mit dem Origin dieser Anfrage. Sieben Tage statt zehn Minuten, weil so eine Mail auch mal
ein Wochenende liegen bleibt; wer Zugriff aufs Postfach hat, könnte sich
ohnehin jederzeit selbst einen Anmeldelink schicken lassen.

**Freischalten direkt aus der Mail:** Die Benachrichtigung enthält einen
Einmal-Link (7 Tage gültig) auf `/freischalten`. Das bloße Öffnen tut nichts —
erst der Klick auf den Knopf schaltet frei. Grund: Mailprogramme und
Sicherheitsscanner öffnen Links teilweise von sich aus.

`admin.html` ist eine statische Datei, die jeder laden kann. Die Sperre sitzt
in `/api/admin/*`: ohne Adminrechte antwortet der Endpunkt mit **404** (nicht
403 — wer keine Rechte hat, muss nicht erfahren, dass es hier etwas gibt).
Die Rolle wird bei jeder Anfrage frisch aus der Datenbank gelesen, nicht aus
dem Cookie — sonst behielte jemand entzogene Adminrechte, bis er sich von
selbst abmeldet, und das kann bei nie ablaufenden Sitzungen nie passieren.

**Adminrechte** vergibt man im Dashboard in der Nutzerliste („Zum Admin
machen"). Man kann sie sich nicht selbst entziehen — sonst sperrt sich der
einzige Admin aus. Der Zugang zum Dashboard sitzt in den Einstellungen (⚙️):
der Abschnitt „Verwaltung" mit dem Link auf `/admin` erscheint dort nur für
Admins (Rolle kommt frisch von `/api/todos` als `admin`-Flag, reine Optik —
`/api/admin/*` prüft selbst nochmal). Bei Nicht-Admins bleibt der Abschnitt
per `hidden` ausgeblendet.

Ein Nutzer lässt sich auch direkt anlegen, ohne Warteliste:

```sql
INSERT INTO users (email, name, role, todo_zugang)
VALUES ('adresse@example.com', 'Name', 'user', 1);
```

## Bot-Schutz

Das öffentliche Wartelisten-Formular ist durch **Cloudflare Turnstile**
geschützt (Widget „todo.it-wolf.org Warteliste", Sitekey steht offen in
`app.js`, der geheime Schlüssel als `TURNSTILE_SECRET`).

Es läuft **unsichtbar** (`appearance: "interaction-only"`): kein Kästchen, kein
reservierter Platz. Das Widget zeigt sich nur, wenn Turnstile jemanden
wirklich prüfen will. Bewusst nicht der Widget-Modus „Invisible" im Dashboard —
so kann im Zweifel immer noch nachgefragt werden, statt still zu scheitern.

Zwei Fallstricke:

- **Ein fehlendes iframe ist der Normalfall, kein Fehler.** Unauffällige
  Besucher werden stillschweigend durchgewinkt; nur das Token im versteckten
  Feld zählt. Auf ein iframe zu prüfen führt in die Irre.
- **Ohne gesetztes Secret wird nicht geprüft.** Das hält die lokale
  Entwicklung am Laufen, heißt in der Produktion aber: Variable vergessen =
  Formular ungeschützt, obwohl alles normal aussieht.

Der Sitekey erlaubt nur `todo.it-wolf.org`; lokal kommt deshalb nie ein Token
zustande. Zusätzlich zur Bot-Prüfung gilt höchstens ein Eintrag pro Minute
über alle Adressen.

Bis Oktober 2026 gab es eine zweite Warteliste in der Fokus-App, ohne
Turnstile. Mit der Fusion ist sie weg — eintragen geht nur noch hier.

## Konten löschen

Nutzer löschen ihr eigenes Konto in der App unter Einstellungen → Konto →
„Konto löschen" (roter Knopf rechts neben Abmelden); zur Bestätigung muss die
eigene Adresse abgetippt werden. **Admins sehen den Knopf nicht** (seit
18.10.2026): der einzige Admin darf sich ohnehin nicht löschen, und ein
weiterer Admin wird erst im Dashboard herabgestuft.
Admins löschen fremde Konten im Dashboard. Beide Wege verschicken eine
Benachrichtigung an die betroffene Adresse.

Gelöscht werden Nutzer, seine **eigenen Listen** (mit Bereichen, ToDos und den
fremden Zugriffen darauf), seine **Mitgliedschaften** in fremden Listen (die
Listen selbst bleiben), Sitzungen, offene Codes **und der Wartelisten-Eintrag**
— letzterer, damit die Person sich neu bewerben kann; sonst hinge sie zwischen
„kein Konto" und „steht schon auf der Liste" fest. Alles in einer Transaktion,
Kindtabellen ausdrücklich zuerst (nicht auf `ON DELETE CASCADE` verlassen, das
hängt an `PRAGMA foreign_keys`).

Eine einzelne **Liste** löscht der Ersteller getrennt davon in den
Einstellungen (`/api/listen/loeschen`) — das lässt das Konto unberührt.

**Der letzte Admin lässt sich nicht löschen** und sich auch selbst nicht
degradieren — sonst käme niemand mehr an die Verwaltung. Diese Sperre im
Server bleibt, auch wenn die App den Knopf für Admins gar nicht erst zeigt.

## Barrierefreiheit

**Kontrast (nur helles Design).** `--orange` und `--muted` in `style.css`
lagen unter der WCAG-AA-Grenze von 4,5:1 (2,89:1 bzw. 3,46:1 auf weißem
Karten-Hintergrund `--row`) — ausgerechnet die Farbe für „heute fällig".
Beide jetzt dunkler (`--orange: #a85d0a`, `--muted: #6b7386`), beide über
4,5:1. Dunkles Design war schon vorher in Ordnung (6,45:1 / 4,67:1) und
blieb unangetastet.
(Überholt: Stand vor dem iOS-Look. Heute gilt „Lesbarkeit 31.12.2026“ am Dateiende.)

**Touch-Ziele.** Häkchen (`.check`) und Löschen-Symbol (`.act.del`) sind
optisch fast unverändert (das Löschen-Symbol wuchs von 28px auf 34px
sichtbar mit, die Checkbox nicht), bekommen aber ein größeres,
unsichtbares Tippfeld drumherum (WCAG 2.2 verlangt mindestens 24px,
Apple/Google empfehlen ~44px — die kompakte Zeile lässt nur ~32px zu, ohne
Nachbarzeilen zu überlappen). Die Checkbox steckt dafür in einem
`<label class="check-tap">` — bei einer echten Checkbox der einzige Weg,
die Klickfläche ganz ohne JavaScript unsichtbar zu vergrößern.

**Schalter-Beschriftung.** Der `.switch`-Baustein (Darstellung,
Benachrichtigungen in den Einstellungen, Admin/ToDo/Fokus in der
Verwaltung) zeigte die Beschriftung bisher NACH dem Schalter
(`[Schalter] Wort`), jetzt davor (`Wort [Schalter]`) — der Schalter
schließt die Zeile als Bedienelement ab, üblichere Lesereihenfolge.
Wichtig bei künftigen Änderungen an diesem Baustein: `.switch
input:checked ~ .switch-track` braucht den Geschwister-Kombinator `~`
statt `+`, weil die Beschriftung jetzt zwischen `input` und
`.switch-track` sitzt (kein unmittelbarer Nachbar mehr).

**Verwaltung: Rechte-Gruppe.** Die drei Rechte-Schalter (Admin/ToDo/Fokus)
je Nutzer stecken jetzt in einer eigenen, leicht abgesetzten Box
(`.admin-rechte`) statt lose zwischen Name und Löschen-Knopf zu stehen —
reine Wahrnehmungshilfe, keine Funktionsänderung. Der Löschen-Knopf
erscheint beim eigenen Konto jetzt ebenfalls, aber deaktiviert
(`.btn.gefahr:disabled`) statt ganz zu fehlen — gleiches Muster wie bei
den Schaltern selbst, die dort ebenfalls nur den Stand zeigen.

## Kartenlayout

Häkchen und Mülleimer-Symbol richten sich an Titel (+ Termin, falls
gesetzt) aus (`align-items: flex-start` an `.todo`, feste statt
prozentualer Versätze an `.check-tap`/`.actions`, je eigener Wert für
undatiert/datiert/erledigt über `.todo.dated`/`.todo.urgent`/`.todo.is-done`)
— vorher zentrierten sie sich an der GESAMTEN Karte inklusive Notiz und
Checkliste und rutschten bei langem Inhalt weit nach unten. Die genauen
Pixelwerte sind empirisch abgeglichen (`getBoundingClientRect()` in der
Browser-Konsole), nicht aus der Typografie hergeleitet — bei künftigen
Schriftgrößen-Änderungen an `.todo-text`/`.due` lohnt ein erneuter Abgleich.

## Ziehen und Ablegen

**Aus dem Bereich lösen** geht auf zwei Wegen: neben den Spalten loslassen,
oder auf die Ablage, die während eines Zuges über dem Board erscheint. Beides
landet in „Ohne Bereich" der aktiven Liste (`loeseAusBereich()`). Vorher führte
der Weg hinein per Drag, heraus aber nur über das Dropdown im
Bearbeiten-Dialog. Der Aufhänger für „neben den Spalten" ist die ganze
`.app`-Fläche, nicht nur das Board — unter der kürzesten Spalte bliebe sonst
kaum etwas zu treffen. Die Ablage erscheint nur, wenn das gezogene ToDo
überhaupt in einem Bereich liegt.

**Ziehen mit dem Finger** (`fingerZug` in `app.js`) ist komplett nachgebaut:
Das native Drag & Drop des Browsers gibt es auf Touch nicht, dort löste ein
Wisch über eine Karte nur eine Textmarkierung aus. Ablauf: langes Drücken
(`LANGES_DRUECKEN`, 400 ms) startet den Zug, ein geklonter „Geist" hängt am
Finger, das Ziel sucht `elementFromPoint()`.

Drei Dinge, ohne die es nicht funktioniert:

- **`WACKEL` (10 px):** Jede Bewegung VOR Ablauf des Timers gilt als Scrollen
  und bricht ab — sonst ließe sich die Liste nicht mehr scrollen, ohne
  versehentlich etwas zu verschieben.
- **`pointer-events: none` auf dem Geist:** Sonst fände `elementFromPoint`
  unter dem Finger immer nur den Geist selbst und nie das Ziel darunter.
- **`preventDefault()` im touchmove** (Listener muss `passive: false` sein) und
  `user-select: none` am Body: hält das Board still und verhindert die
  Textmarkierung.

Beim Loslassen bekommt auch `touchend` ein `preventDefault()` — sonst würde der
Browser daraus einen Klick auf die Karte machen und das ToDo abhaken.

**Kollision mit der Kalender-Geste:** Beides horcht auf `touchmove`. Hat der
Wisch vom rechten Rand schon übernommen (`geste` in `kalender.js`), bricht
`starteFingerZug()` ab. Umgekehrt bleibt die Kalender-Geste erlaubt, solange
der Langdruck noch wartet — `darfGeste()` prüft `draggedId`, und das steht erst,
wenn der Zug wirklich läuft.

Maus-Drop und Finger-Drop teilen sich `verschiebeToDo()`; vorher steckte diese
Logik nur im `dragover`/`drop`-Paar und war für Touch nicht erreichbar.

## Anlegen: der Knopf sagt nur laut, was Enter schon tut

Das Anlege-Feld der Spalte (`baueAddWidget()`) hat seit 13.08.2026 einen
sichtbaren **„Anlegen"**-Knopf (`.add-ok`). Gebraucht wird er nicht — Enter im
Textfeld und ein Klick aus dem Feld heraus (`commitAddFromDOM()`) legen weiter
an. Aber ohne ihn stand da ein Formular ohne erkennbaren Abschluss, und man
musste raten; besonders am Handy, wo die Tastatur die Zeile ohnehin verdeckt.
Die Anlegezeile im Kalender (`baueAnlegeZeile()`) hatte ihren Knopf schon.

Der Knopf liegt INNERHALB von `.col-add.open` — sonst zählte sein eigener Klick
als „Klick daneben" (`widget.contains(e.target)` in der Verdrahtung ganz unten
in `app.js`) und das Feld schlösse sich, bevor der Handler feuert.

## Tippflächen am Handy

Alle Schließen-Kreuze (`.kal-schliessen`, `.ein-schliessen`) bekommen unter
`@media (pointer: coarse)` eine **44-px-Tippfläche als `::after`**, nicht als
eigene Knopfgröße. Grund: sie sitzen in Zeilen mit anderen Knöpfen
(Kalenderkopf: ‹ › Heute ⤢ ✕), und ein 44 px hoher Knopf zöge die ganze Zeile
mit — im Kalender ginge das direkt vom Raster ab. So ändert sich am Layout und
am Aussehen nichts, nur der Finger trifft. Die Fläche ist **rechtsbündig**
ausgerichtet (`right: -6px`), weil rechts vom ✕ immer der Kastenrand liegt —
dorthin darf sie wachsen, ohne dem linken Nachbarn ins Gehege zu kommen.

Gegenprobe beim Testen: `document.elementFromPoint()` zehn Pixel über und unter
der Knopfmitte muss `.kal-schliessen` treffen, obwohl der Knopf nur 28×23 px
groß ist. (`#kalZu` ist am Handy ohnehin `display: none` — dort schaltet die
Pille. Die Regel greift für ihn nur am Rechner mit Touchscreen.)

## Die Leiste: ToDos | Kalender | ＋ | Zeit | Einstellungen (seit 15.11.2026)

**Seit 19.11.2026 nur noch unter 1000 px (unten), am PC Knöpfe in der Kopfzeile** -
siehe „Runde 4 am 19.11.2026“ unten. Was hier über „oben“ steht, ist Geschichte.

**Seit 09./10.12.2026 (Entwurf D) ist sie am Handy flach (`design-d.css`);** Linse und Druck der Knöpfe
wurden dort an die flache Form angepasst - siehe „Runde am 10.12.2026“, letzter Punkt.

Eine Leiste wie in jeder App: **ToDos | Kalender | ＋ Neu | Zeit |
Einstellungen**, Linien-Symbole mit Text, das aktive Feld blau mit getönter
Pille, das ＋ in denselben Farben wie die anderen (zuerst war es eine blaue
Pille - Hendrik wollte es einheitlich). Hendriks Wahlen aus Skizzen, in drei
Runden am 15.11.2026: erst nur am Handy unten, dann „gleiche Leiste oben“ auch
an iPad und PC statt „+ ToDo  + Bereich  ⏱ ⚙️ 📋|📅“.

**Ein Element, das umzieht** (`#fusszeile` in `index.html` - der Name stammt
aus der ersten Fassung; `navigation.js` hängt es um und setzt `.unten`/`.oben`):
* Handy (bis 560 px): unten am Bildschirmrand, fest (`.unten`).
* Breiter, Liste sichtbar: oben rechts in der Kopfzeile (`.oben`). Bei
  schmalem Board neben Heute und Kalender (`html.board-schmal`) in einer
  eigenen Zeile unter dem Titel.
* Breiter, Kalender als eigene Ansicht (iPad hoch, 561-999 px): in die Zeile
  oben im Kalender (`.kal-ansicht-zeile`), weil der Kalender die Kopfzeile
  verdeckt.
Ein `MutationObserver` auf die Klassen am `<html>` (die setzt `setzePanel`)
und die Breitenabfrage lösen das Umhängen aus. **Umziehen statt zweimal im
Dokument**, weil die Knöpfe an ihren Klassen verdrahtet sind und so ihre
Zustände behalten: `.fuss-ansicht` in `kalender.js` (auch `aria-pressed`),
`.timer-knopf` in `zeiterfassung.js` (läuft die Uhr, steht die Zeit statt
„Zeit“ da), `.ein-knopf` in `app.js`, `#fussPlus` in `anlegen.js`. Sichtbar
wird die Leiste mit `zeigeEinstellungenKnopf()` in `app.js`, also erst nach
der Anmeldung. Ist die Zeiterfassung abgeschaltet, hat sie vier Felder.

**Die alten Knöpfe sind aus dem HTML raus** („＋ ToDo“, „＋ Bereich“, ⏱, ⚙️,
die Pille 📋|📅 in der Kopfzeile und dieselben in `.kal-ansicht-zeile`, dort
bleibt nur das ✕ für den Split). Ihre CSS-Regeln (`#einstellungenBtn`,
`.ansicht-schalter`, `.topbar > .timer-knopf`, `#addTodoBtn` in den
Umbruch-Regeln) stehen noch und greifen ins Leere - beim nächsten Aufräumen
löschen.

**Am Handy** ist die Kopfzeile einzeilig (Listenname links, „Gespeichert“
rechts; seit 18.11.2026 bis 560 px nur mit mehreren Listen, siehe „Drei
Fehler am 23.11.2026“), `.kal-ansicht-zeile` fällt ganz weg, und Kalender-Panel, Snackbar und
der Platz unter dem Board enden über der Leiste. Die Leiste steht **außerhalb
von `.app`**, weil die Kalenderansicht `.app` ausblendet.

**Einstellungen und Zeit sind am Handy wie eigene Ansichten** (Hendrik: „wenn
man auf Einstellungen geht, verschwindet die Fußzeile, soll nicht so sein“).
Ihre Fenster enden über der Leiste (`bottom` in der Handy-Regel) - das gilt
für `#einstellungenPopup`, `#gewFenster`, `#hilfeFenster` (aus den
Einstellungen geöffnet) und `#timerPopup`, `#zeitFenster` (Statistik). Ist
eines offen, leuchtet sein Feld statt der Ansicht (`body:has(...)` in
`style.css`). Ein Tipp auf ein anderes Feld schließt sie: `navigation.js`
hört in der Einfangphase, also VOR dem Knopf selbst - sonst lägen
Einstellungen und Zeit-Fenster übereinander. Dialoge, die sich darüber legen
(Rückfragen, „Neue Gewohnheit“, Eintrag nachtragen), decken die Leiste weiter
ab; die verlangen erst eine Antwort. Das „Zeit“-Feld blau zu machen war mein
Zusatz, Hendrik hatte nur die Einstellungen genannt.

**Nur noch das ＋ der Leiste legt an** (Hendrik: „in jeder Zeile ein + und in
der Mitte“, gewählt „Nur noch ＋ unten“, danach „Ja, auch am PC weg“): die
kleinen ＋ in der Tagesansicht über den ToDos (`#tagOben`), in der Heute-Spalte
am PC (`#kalTagesliste`, je `.kal-gruppe-plus` und `.kal-kopf-plus`), „＋ ToDo“
an jedem Bereich (`.col-add-btn`) und ＋ an jedem Thema (`.thema-add`) sind per
CSS weg; das Anlegen-Fenster fragt Bereich und Thema selbst ab. In der
Tages-Karte des Kalenders (Handy, iPad hoch) bleiben sie - die Karte deckt die
Leiste ab.

**Ausnahme ab Tablet-Breite: „＋ ToDo“ im Bereichskopf** (Hendrik, vierte Runde:
„am Handy gefällt es mir, am PC aber noch nicht - finde es sinnvoll, wenn man
in den Bereichen ToDos erstellen kann“). Gewählt: nur an den Bereichen (nicht an
den Themen, nicht in der Tagesansicht), PC und iPad, und es öffnet das
**Anlegen-Fenster mit diesem Bereich vorgewählt** (`oeffneAnlegen({ bereich })`)
statt des früheren Eingabefelds im Bereich. Am Handy bleibt es ausgeblendet.
Der große Knopf „＋ ToDo anlegen“ im leeren Bereich (vor dem allerersten ToDo
eines Kontos) öffnet seitdem ebenfalls das Fenster - mein Call, damit es
keinen zweiten Weg gibt. Das Inline-Anlegefeld (`openAdd`, `baueAddWidget`)
ist damit nur noch über das ausgeblendete ＋ an den Themen verdrahtet - toter
Code, beim nächsten Aufräumen entfernen.

**iPhone, Homescreen-App: die Leiste rutschte im Kalender nach oben**
(Hendrik, 15.11.2026). In der Kalenderansicht gibt es auf Seitenebene nichts zu
scrollen; steht die Seite trotzdem verschoben, wandert in Safari alles
Feststehende mit. Zwei Auslöser: das Kappen der alten Scrollposition, wenn
`.app` beim Wechsel verschwindet, und die Tastatur (iOS schiebt die Seite für
ein Feld hoch und lässt sie beim Zuklappen oft stehen). Darum:
* `setzePanel()` setzt beim Wechsel in den Kalender ausdrücklich auf 0 -
  **erst nach `pushState`**. Davor gesetzt, merkte sich der Browser 0 als
  Position des Listen-Eintrags und stellte beim Zurück diese 0 wieder her: die
  Liste landete ganz oben statt dort, wo man sie verlassen hatte (im Test
  gefunden, nicht live gegangen).
* `kalAnsichtNachOben()` setzt nach `focusout`, bei wachsendem
  `visualViewport` und bei jedem `scroll` zurück auf 0 - nur in der
  Kalenderansicht und nie, solange ein Feld den Fokus hat (dann gehört die
  Verschiebung der Tastatur).
* `html.kal-ansicht { overscroll-behavior: none }` - kein Nachfedern.

**Das allein reichte nicht** (Hendriks Screenshots, gleicher Tag): im Kalender
stand die Leiste weiter rund 60 pt zu hoch, darunter leere Fläche - der
Kalender OBEN aber am richtigen Platz. Die Seite war also nicht verschoben;
iOS rechnete den Bildschirm um gut die Statusleiste (59-62 pt) kürzer, und
alles mit `bottom` (Leiste, Kalender-Panel) saß entsprechend höher. In der
ToDo-Ansicht stimmt alles - dort ist die Seite länger als der Bildschirm, im
Kalender (`.app` weg) leer. **Vermutung, am Gerät nicht nachprüfbar:** die
Homescreen-App nimmt die volle Höhe nur, wenn die Seite überstehen kann. Darum
bekommt `body` in der Kalenderansicht eine Mindesthöhe knapp über dem
Bildschirm (`100vh` + Safe Area oben + 1 px) - nur Handybreite, nur
Homescreen-App, nur iOS-WebKit (dieselbe Weiche wie `--oben`). Gescrollt wird
trotzdem nicht: `kalAnsichtNachOben` hält die Seite auf 0. Falls das auch nicht
greift, wäre der nächste Versuch, Leiste und Panel nicht über `bottom`, sondern
über `top` + gemessene Höhe zu setzen.
Ungeprüft am echten iPhone; im Testbrowser nur die Mechanik nachgestellt
(Regel ohne Weiche eingehängt: Seite 1 px höher, Leiste unten, Reset auf 0,
Liste kommt beim Zurück an ihre Stelle).

**Ebenen:** Leiste 58 (über dem Kalender-Panel 56), alle Fenster liegen
darüber (Kalender-Fenster 60, Anlegen-Fenster und Einstellungen 120, Sperre 100,
Snackbar 130).

**Hilfe:** die Zeilen, die die Lage der Leiste nennen („oben rechts“ /
„unten“), tragen beide Fassungen (`.ohne-fuss` / `.mit-fuss`), dieselbe
Breitengrenze schaltet um.

**Nebenbei behoben:** der Schatten des zugeklappten Kalenders ragte unter
1000 px als grauer Streifen am rechten Rand herein (Fund vom 19.10.2026). Jetzt
ohne Schatten, solange das Panel zu ist und nicht gerade gewischt wird
(`html:not(.kal-offen) .kalender:not([style*="translate"])`).

Ungeprüft: echtes Handy (Safe Area unten, Tastatur über der Leiste), nur im
Browser-Pane bei 360/390 px gemessen.

## Anlegen-Fenster (seit 15.11.2026)

Ein Popup für alles Neue, geöffnet vom ＋ der Leiste (`#anlegenPopup` in
`index.html`, `anlegen.js`, CSS „Anlegen-Fenster“ am Ende von `style.css`).
Entstanden in drei Runden am 15.11.2026: erst ein ＋-Menü (ToDo/Bereich), dann
„ein Popup wie bei Bereich, ToDo immer Default“, zuletzt **ToDo | Termin** im
Umschalter - Hendrik: „ich verwende viel ToDo und Termin, Bereich kaum“. Ein
neuer Bereich ist deshalb nur noch der kleine Link „Neuer Bereich“ unten
(eigene Überschrift, kein Umschalter). `addTodoOhneBereich` und `addCategory`
mit eigenem Dialog sind entfallen.

Ein Titelfeld für alle Arten - was schon getippt ist, bleibt beim Umschalten
stehen. Unten links „Abbrechen“, rechts genau ein Link: bei ToDo „Neuer
Bereich“, beim Termin „Mehr“.

**ToDo** (Hendriks Wahl aus vier Skizzen): Titel, Bereich (native Auswahl,
„Ohne Bereich“ zuerst), **Thema** - nur wenn der gewählte Bereich Themen hat,
Ersatz für die weggefallenen ＋ an den Themen -, „bis“. Die Notiz kommt übers
Bearbeiten dazu. Ein leeres Datumsfeld zeigt „kein Datum“ (Überlagerung, das
Feld ist dann durchsichtig - am iPhone wäre ein leeres Datumsfeld eine leere
Fläche), gesetzt erscheint ein ✕. In der Kalenderansicht am Handy ist „bis“
mit dem gewählten Tag vorbelegt. Nach dem Anlegen sagt die Snackbar, wo es
liegt („… in Projekte › IT Wolf angelegt“).

**Termin kurz** (Hendriks Wahl gegen „gleich ins volle Formular“): Titel, Tag,
Ganztägig (derselbe `.kal-schalter` wie im Formular), von–bis. Vorbelegt wie
das volle Formular: ganztägig, 9-10 Uhr (mein Call); Tag = gewählter Tag, wenn
der Kalender offen ist, sonst heute. „von“ verschieben nimmt „bis“ mit (Dauer
bleibt), endet der Termin vor seinem Beginn, geht er über Mitternacht. Gespeichert
wird mit demselben `terminAnfrage("POST", …)` und demselben Rumpf wie im
Formular, danach `ladeGoogle()` frisch. „Mehr (Ort, Wiederholung) ›“ öffnet das
volle Formular und trägt Titel, Tag und Zeiten ein. Termin gibt es nur mit
Schreibrecht bei Google; ohne bleibt nur ToDo, und der Umschalter verschwindet.

**Oben fest** (`align-items: flex-start`, 8vh) wie die Einstellungen: beim
Umschalten wechseln die Zeilen, mittig sprang dann die Oberkante, und am Handy
läge die Mitte halb unter der Tastatur. Schriftgröße 16 px in allen Feldern,
sonst zoomt Safari beim Antippen. Escape fängt `anlegen.js` in der
Einfangphase ab, sonst klappte der Kalender mit zu.

## Runde 4 am 19.11.2026: Kopf am PC, Bearbeiten-Fenster, Fokus-Bildschirm

Hendriks Auftrag (eine Liste nach dem Live-Test des iOS-Looks), Rückfragen per
Skizze und drei Grobbildern (`ToDo-Entwurf-iOS/leiste-pc-a/b/c.png`):

**Kopf am PC (ab 1000 px, `html.breit`).** Hendrik: „Am Desktop habe ich
Kalender immer an. Also brauch ich die 2 Knöpfe gar nicht.“ Seine eigene Idee
nach den Grobbildern (statt Leiste unten/links/als Reiter):
* Keine Leiste mehr am PC. `.kopf-knoepfe` in der App-Kopfzeile: Uhr und ＋
  rechts neben „Meine ToDos“ (seine Wahl „Uhr neben dem ＋“), das Zahnrad ganz
  rechts in der Ecke - im Panel (`.kopf-zahnrad-panel`, absolut oben rechts),
  solange es offen ist, sonst am Ende der Kopfzeile (`.kopf-zahnrad-app`). Alle
  als blaue Symbole ohne Fläche (Symbolknopf aus `Tageswerte/DESIGN.md`;
  Hendrik: „alle Buttons sollten gleich aussehen“). Das graue ✕ über dem
  Kalender und die ganze Zeile `.kal-ansicht-zeile` sind weg.
* Zwei Schalter in den Einstellungen bei den globalen Zeilen, nur am PC
  sichtbar (`.nur-pc`): **Kalender anzeigen**, **Heute anzeigen**. Pro Gerät
  (`pcKalender`, `pcHeute` in localStorage), Standard an. Logik in
  `kalender.js` (`pcKalenderAn`, `pcHeuteAn`, `pcPanelSollOffen`,
  `istNurHeute`, `schaltePc`). Am PC entscheiden NUR sie: Escape und Wischen
  schließen dort keinen Kalender mehr, `ANSICHT_KEY` gilt nur noch unter
  1000 px. Wird das Fenster schmaler als 1000 px, steht die Liste da (nicht
  plötzlich der Kalender als Ansicht); wieder breiter, gelten die Schalter.
* Heute aus: keine Heute-Spalte (ab 1380 px) bzw. keine Tagesansicht über den
  ToDos (1000-1379 px) - die Gewohnheiten darin gehen mit. Kalender aus und
  Heute an (ab 1380 px): das Panel steht nur mit der Heute-Spalte da
  (`html.nur-heute`, Breite `--heute-breite`); unter 1380 px dann die
  Tagesansicht über den ToDos. Beides aus: Board über die ganze Breite.

**Unter 1000 px (iPad hoch, Handy): die Leiste unten** (Hendriks Wahl fürs
iPad). Die Regeln der Handy-Leiste gelten jetzt bis 999 px; `navigation.js`
hängt nichts mehr um. Nebenbei: der Kalender als eigene Ansicht nimmt dort die
ganze Breite (stand am iPad hoch 480 px breit rechts, links leer).

**Bearbeiten als Fenster** (`#bearbeitenPopup`, `bearbeiten.js`). Hendrik:
„nicht so übersichtlich, vielleicht ein Popup, den Titel etwas größer und die
Punkte unter der Notiz optisch besser“. Aufbau wie das Neu-Fenster: Titel
(20 px, fett) und Notiz als Gruppe, darunter Bereich, Thema (nur mit Themen),
bis, „Unter Heute ab“ (nur mit Datum), die Unterpunkte als eigene Gruppe mit
„＋ Unterpunkt hinzufügen“, unten Abbrechen | Fertig. Die Bearbeiten-Zeile in
der Karte (`edit-row`, `saveEdit`, `verdrahteWahlSymbol`, …) ist raus.
`startEdit()` öffnet das Fenster, `editingId` bleibt gesetzt, solange es offen
ist (das Nachladen wartet). Meine Calls: Bereich bei JEDEM ToDo änderbar (vorher
nur bei „Ohne Bereich“); Unterpunkte gelten sofort wie vorher, der Rest erst mit
„Fertig“; kein Fokus beim Öffnen (Tastatur am Handy).

**Neu-Fenster.** Titel größer als die Notiz. **Termin mit allen Feldern**
(Hendrik: „direkt alle Optionen, ganz oben Titel und Notiz, 1 zu 1 wie bei
ToDo“): ein Tipp auf „Termin“ übergibt an das volle Termin-Formular
(`anlegenZumTermin` → `oeffneTerminFormular` mit `formularFelder.ausNeu`). Das
steht dann an derselben Stelle und in derselben Größe (`#kalTerminPopup.wie-neu`)
mit Kopf „Neu“ und Umschalter ToDo | Termin (`baueNeuKopf`); „ToDo“ dort führt
mit Titel und Notiz zurück (`window.anlegenZuToDo`). Die Kurzform (Tag,
Ganztägig, von-bis) und „Mehr“ sind weg. Das Termin-Formular ist dabei überall
gruppiert (`.kal-form-gruppiert`): Titel + Notiz oben (die Notiz-Zeile unten
entfällt), darunter Ganztägig, Zeitraum, Ort, Wiederholung; neue Termine heißen
unten „Anlegen“. **Von „Neuer Bereich“ zurück:** der Umschalter bleibt sichtbar
und bekommt dort ein drittes, gewähltes Feld „Bereich“; ToDo oder Termin führt
zurück.

**Termin an der Karte farbig** (Hendriks Wahl „farbige Schrift“): „bis Mi
25.11.“ in Gelbbraun (`--bis-farbe`) statt grau wie die Notiz, „bis morgen“ rot
wie der Streifen, heute bleibt orange.

**„‹ Einstellungen“** links oben in Hilfe, „Verlauf & Statistik“ und der
Zeit-Statistik, wenn sie aus den Einstellungen kamen (`einstellungenVerlassenFuer`
in `app.js`) - Hendrik kam aus der Hilfe nicht zurück. Die beiden anderen
Fenster hatten dasselbe Problem.

**Zeiterfassung.**
* **Uhr an der Karte** (Hendrik fragte „am ToDo eine Uhr?“ - am 02.11. hatte er
  das noch abgelehnt): in den Werkzeugen neben Stift und Papierkorb (beim
  Drüberfahren bzw. nach einem Tipp), startet die Zeit auf diesem ToDo. Läuft
  sie darauf, ist sie blau und holt den Fokus zurück. Nur mit Schalter
  „Anzeige“ an (aus = auch keine Uhr an den Karten).
* **Fokus-Bildschirm** (`#zeitFokus`, `zf…` in `zeiterfassung.js`), seine Wahl
  „mit Notiz und Unterpunkten“: Bereich › Thema, Titel, große Zeit, Notiz,
  abhakbare Unterpunkte (auch aus anderen Listen: `toggleUnterpunkt(id,
  boardId)`), Stoppen | Erledigt; oben „Ausblenden“ und „Zeiterfassung“ (öffnet
  das Fenster darüber, z-index 115 gegen 120). Geht bei jedem Start auf (Karte,
  „Starten“, Ziehen) und beim Tipp auf die laufende Uhr in Kopf bzw. Leiste -
  das Fenster öffnet der Knopf nur noch ohne laufende Uhr. War er beim Verlassen
  der Seite offen, kommt er nach dem Neuladen wieder (`zeitFokusOffen`).
* **Fenster im Einstellungen-Look:** grauer Grund, Gruppen, „Heute“ als Gruppe
  mit Gebucht › / Zeit nachtragen › / Statistik ›. Die Auswahl sieht aus wie das
  Board (weiße Gruppe je Bereich mit getönter Kopfzeile, Termin-Streifen und
  -Chip bleiben). Falle: die Gruppen in der blätternden Liste brauchen
  `flex: none`, sonst drückt die max-height sie zusammen.

**Lokal getestet** (wrangler pages dev, Browser-Pane 1500/1200/900/820/390 px,
hell und dunkel): alle Schalterkombinationen und Breitenwechsel, Escape am PC,
Bearbeiten (speichern inkl. Bereich/Thema/Vorlauf, Abbrechen, Escape,
Unterpunkte), Neu ↔ Termin ↔ Bereich, Uhr an der Karte, Fokus (Ausblenden,
zurückholen, Neuladen, Stoppen, Erledigt), Anzeige-Schalter, ‹ Einstellungen,
doppelte IDs. **Ungeprüft:** echtes iPhone/iPad; Termin wirklich bei Google
anlegen (lokal kein Google, Formular nur mit vorgetäuschtem Schreibrecht
angesehen); echter Mauszug der Uhr.

**Nachtrag am selben Tag (Hendrik nach dem ersten Blick):**
* **Zahnrad neben dem ＋** („besser die Einstellungen rechts neben dem Plus“):
  Uhr, ＋ und Zahnrad stehen am PC zusammen in der Kopfzeile der ToDos; das
  Zahnrad in der Ecke des Panels ist wieder weg.
* **Knopfreihe** (`.knopfreihe`, CSS am Ende von `style.css`): „Abbrechen und
  Fertig sollte immer gleich groß sein“, dazu sollten die Knöpfe nach Apples
  Regeln aussehen - Hendrik nannte „das bekannte Repo“, gemeint war
  `raintree-technology/apple-hig-skills` (HIG als Skills, nach
  `~/.claude/skills/hig-*` installiert). Daraus: den Vorzug zeigt der Stil, nicht
  die Größe; Abbrechen links grau getönt mit blauer Schrift, die Aktion rechts
  blau gefüllt, Zerstörendes rote Schrift auf Grau; Druck-Zustand. Gleich breit,
  44 px hoch (vorher 50 px und 1 : 1,6). Gilt für Neu, Bearbeiten, Termin,
  Monat wählen (das ✕ oben ist jetzt „Abbrechen“ unten), Gewohnheit, Tag,
  Zeit nachtragen sowie `textEingabe`, `bestaetigen` (vorher Aktion breit und
  „Abbrechen“ als Link darunter) und `frage` mit nur einer Wahl. Mehrere Wahlen
  (Serientermin) bleiben untereinander, im selben Stil. Hendriks Wahl gegen
  „streng nach Apple: Textknöpfe oben im Kopf“ - unten bleibt für den Daumen.
* **Bearbeiten am Handy als Vollbild**, Knöpfe unten am Rand; am PC 560 statt
  420 px breit.
* **Unter Heute steht der Bereich in seiner Farbe** (`.kal-eintrag-bereich`,
  Farbe nur aus `FARBEN`, mit 22 % Text gemischt, damit Limette und Himmelblau
  lesbar bleiben).
* **Bereich ohne Farbe**: weiße Kopfzeile mit feiner Linie statt Grau (Hendrik:
  „Standardfarbe passt irgendwie nicht“; die genaue Form war mein Call).

**Zweiter Nachtrag (Hendrik: „1 bis 9 umsetzen“ aus meiner Ideenliste, dazu
die Tageskarte):**
* **Kopfzeile am PC bleibt stehen** (`html.breit .topbar` sticky): sobald
  gescrollt ist (`html.kopf-klein`, `navKopfKlein` in `navigation.js`),
  durchscheinender Grund mit Unschärfe, feine Linie, Titel 20 px. Die Höhe
  bleibt gleich, sonst sprang der Inhalt am Übergang.
* **Termin-Ansicht gruppiert** wie das Formular (Titel + Notiz oben, Zeitraum,
  Ort, Wiederholung darunter); unten Löschen | Bearbeiten | Schließen gleich
  breit.
* **Unter Heute kein Punkt mehr vor dem Titel** - die Farbe trägt der
  Bereichsname.
* **Notizen ohne große Lücken**: `notizKompakt()` in `app.js` macht beim
  Anzeigen (Karte, Fokus) aus mehreren Leerzeilen eine; gespeichert bleibt,
  was getippt wurde.
* „Unter Heute ab“: Standard heißt „2 Wochen (Standard)“ (wurde am Handy
  abgeschnitten). Reiter **„Timer“ heißt jetzt „Zeit“** wie überall sonst.
* **Zeit-Fenster bei laufender Uhr**: nur noch „Läuft gerade auf“ (zum
  Zuordnen) und „Heute“ - Zeit und Stoppen stehen im Fokus-Bildschirm, aus
  dem man hierherkommt.
* **Abhaken mit Rückmeldung** (`hakeAbMitAnimation` in `app.js`, am Board und
  in den Heute-Zeilen): Haken, Zeile streicht sich durch und gleitet weg
  (320 ms), dann erst „Erledigt“. Nur beim Abhaken, nicht beim Öffnen; ein
  zweiter Tipp in der Zeit zählt nicht; mit „weniger Bewegung“ sofort.
* **Am Finger: Tipp = Bearbeiten, nach links wischen = Werkzeuge** (wie Apples
  Erinnerungen; ersetzt „ein Tipp zeigt Stift/Papierkorb, zwei Tipps
  bearbeiten“). Uhr, Bearbeiten, Löschen kommen rechts als farbige Felder über
  die volle Zeilenhöhe hervor (CSS unter `@media (hover: none)`, Breite je
  Knopf `WISCH_KNOPF` = 64 px, Anzahl `--aktionen` aus `renderTodo`). Eine
  Zeile ist offen; ein Tipp irgendwo klappt sie erst zu. Senkrecht bleibt
  Scrollen, langes Drücken bleibt Ziehen, die rechten 24 px gehören der
  Kalender-Geste. Am Rechner unverändert (:hover, Doppelklick).
* **Tageskarte**: das kleine ＋ an „ToDos“ ist weg; das runde ＋ öffnet das
  Neu-Fenster mit „Termin“ vorgewählt, dem Tag der Karte und ohne „Neuer
  Bereich“ (`oeffneAnlegen({ art, tag, ohneBereich })`; die Vorgabe reist über
  `formularFelder.neuVorgabe` mit, wenn man zu „ToDo“ wechselt - dort ist der
  Tag das „bis“). Hendriks Wahl: nur der Link „Neuer Bereich“ fällt weg, die
  Zeile „Bereich“ bleibt.
* **Neu am Handy im Vollbild** wie Bearbeiten (auch der Termin aus dem
  Neu-Fenster).

**Dritter Nachtrag (Hendriks iPhone-Screenshots):**
* **✕ und ✓ oben in den Ecken** von Neu, Bearbeiten und dem Termin aus dem
  Neu-Fenster, nur am Handy (`.kopf-rund`): mit offener Tastatur waren die
  Knöpfe unten nicht zu sehen. Hendriks Idee „so wie Apple“; die Knöpfe unten
  bleiben für den Daumen. Das ✓ ist im Neu- und Bearbeiten-Fenster ein
  `type="submit"` - es ist damit auch der Knopf, den Enter auslöst (am PC
  ausgeblendet, Enter speichert trotzdem, getestet).
* **„ToDo löschen“** als rote Zeile ganz unten im Bearbeiten-Fenster, unter
  Abbrechen | Fertig (Hendriks Wunsch, erst stand sie darüber): ohne Rückfrage,
  danach „Rückgängig“ in der Leiste (`deleteTodo`) - nach Apples HIG keine
  Rückfrage für etwas, das sich zurücknehmen lässt.

## Knöpfe nach Apple je Gerät, Zeit-Auswahl als Seite (seit 19.11.2026 abends)

Hendrik nach dem Live-Test: das Zeit-Fenster und die ToDo-Auswahl „nicht so
schön“, die Knöpfe sollen sich mehr an Apple orientieren (HIG Buttons), und
„ToDo löschen“ war zu präsent – man traf es leicht. Vier Rückfragen mit
ASCII-Skizzen, dann ein Mockup an seinen Einträgen
(`Documents/Claude-Code/ToDo-Entwurf-iOS/zeit-knoepfe.html` und
`zeit-knoepfe-zeit.png` / `-bearbeiten.png`). Er nahm jedes Mal meine Empfehlung.

**Knöpfe je Gerät** (CSS-Block „Knöpfe nach Apple je Gerät“ am Ende von
`style.css`). Entschieden wird nach dem **Zeiger**, nicht nach der Breite – sonst
wäre das iPad quer (über 1000 px) ein PC:
* **Am Finger** (`(hover: none), (pointer: coarse)` – Handy, iPad hoch und
  quer): runde ✕ links und ✓ rechts oben im Blatt-Kopf wie in iOS 26, die
  Knopfreihe unten (`.blatt-fuss`) ist ausgeblendet. Löst nebenbei „mit
  offener Tastatur sehe ich die Knöpfe unten nicht“. Ersetzt die alte Regel
  „✕/✓ nur unter 561 px, unten trotzdem die Reihe“.
* **Mit Maus** (`(hover: hover) and (pointer: fine)`): Abbrechen | Aktion
  unten rechts als kompakte Kapseln (36 px, mind. 112 px breit) wie am Mac;
  oben nur Titel und Papierkorb. Ein Kopf ohne beides (`.nur-finger`, z. B.
  Termin bearbeiten) ist dort unsichtbar.
* **Rückfragen** (`bestaetigen`, `textEingabe`, `frage`) behalten überall zwei
  gleich breite Knöpfe unten – so macht Apple es bei Alerts.
* **Form:** alle Knöpfe der Reihe als Kapsel (Radius = halbe Höhe), Abbrechen
  grau mit normaler schwarzer Schrift (vorher blaue Schrift), Aktion blau und
  halbfett, Zerstörendes rote Schrift auf Grau. „Starten“ ist eine große
  Kapsel (50 px) mit gezeichnetem ▶. Mitgezogen: „Stoppen | Erledigt“ im
  Fokus-Bildschirm ebenfalls als Kapsel.

**Der Blatt-Kopf** (`.blatt-kopf` mit `.blatt-links`, `.blatt-titel`,
`.blatt-rechts`): beide Seiten gleich breit (`flex: 1 1 0`), damit der Titel in
der Mitte steht. Gebaut von `blattKopf()` in `app.js` (Kalender: Termin-Formular,
Termin aus Neu, Termin-Ansicht, Monat wählen) bzw. von Hand im HTML (Neu,
Bearbeiten, Zeit nachtragen, Gewohnheit, Tag nachtragen). Die Kopf-Knöpfe im
HTML tragen `data-klickt="<id>"` und lösen den Knopf unten aus (Handler in
`app.js`) – eine Logik je Aktion; `click()` auf einen gesperrten Knopf tut
nichts, das Sperren beim Speichern gilt also mit.

**Papierkorb statt Lösch-Zeile** (`.kopf-korb`, rot, oben rechts, weg von
„Fertig“) – immer mit Rückfrage:
* Bearbeiten: „ToDo löschen?“ (`bestaetigen`), danach weiter „Rückgängig“
  (`deleteTodo`). Die rote Zeile ganz unten ist weg. Escape bei offener
  Rückfrage schließt nur die Rückfrage (Wächter in `bearbeiten.js` wie in
  `zeiterfassung.js` / `gewohnheiten.js`).
* Zeit nachtragen („Eintrag bearbeiten“): der Link „Eintrag löschen“ ist der
  Papierkorb im Kopf (gleiche id `ztDialogLoeschen`, Rückfrage wie vorher).
* Tag nachtragen (nur Menge mit Obergrenze): Papierkorb im Kopf (`gewTagLoeschen`),
  jetzt mit Rückfrage („steht danach wieder auf offen“).
* Termin-Ansicht: „Löschen“ unten links ist der Papierkorb im Kopf; unten
  bleiben Bearbeiten | Schließen (Schließen blau). Am Finger oben ✕ und
  „Bearbeiten“ als Textknopf wie in Apples Kalender.
* „Archivieren“ bei der Gewohnheit bleibt ein Link – dabei geht nichts verloren.

**Zeit: Auswahl als eigene Seite** (`ztDropdown` in `zeiterfassung.js`, Name und
Schnittstelle `zeichne/oeffne/schliesse/offen` geblieben). Hendriks Wahl „eigene
Seite“ statt der aufklappenden Liste mit eigenem Balken („Liste im Kasten“):
* Im Fenster nur eine Zeile `ToDo  ● Name ›` (`.zt-wahl-zeile`; bei laufender
  Uhr ohne ToDo „Jetzt zuordnen“). Liste · Bereich › Thema steht als `title`.
* Ein Tipp legt die Seite (`.zt-seite`) in den Kasten (`box`-Parameter:
  `.timer-box` bzw. `.zt-dialog-box`), der Kasten bekommt `.zt-seite-offen` und
  blendet alles andere aus – er blättert als Ganzes, Kopf („‹ Zurück“, „ToDo“)
  bleibt oben stehen. Die Seite gleitet von rechts herein (`overflow-x: hidden`,
  sonst kurz ein waagerechter Balken).
* Liste wie die Einstellungen (Hendriks Wahl): Bereich klein über der Gruppe
  mit Farbpunkt (ohne Farbe ein leerer Ring), Themen als graue Zwischenzeile,
  Termin als farbiger Text (rot = `isUrgent`, sonst `--bis-farbe`), Haken am
  gewählten. Streifen links und Chips sind weg (`ztTerminChip`/`ztTerminAmpel`
  gelöscht), ebenso der Klick-daneben-Handler – zurück geht es mit „‹ Zurück“
  oder Escape.
* Im weißen Dialog „Zeit nachtragen“ trägt die Zeile die graue Fläche der
  anderen Felder, die offene Seite den grauen Grund des Zeit-Fensters.

**Lokal getestet** (wrangler pages dev, Browser-Pane 1000 px mit Maus und
390 px mit Touch-Emulation, hell und dunkel): Auswahl öffnen, suchen, Enter,
Escape, „‹ Zurück“, wählen, Starten, Umbuchen bei laufender Uhr (Rückfrage),
Auswahl im Dialog; Bearbeiten ✓ speichert, ✕ verwirft, Papierkorb → Rückfrage →
Escape lässt das Fenster offen → Löschen → Rückgängig; Neu, Termin aus Neu,
Termin-Ansicht (Papierkorb → Kalender-Rückfrage, Bearbeiten), Monat wählen
(✓ übernimmt), Gewohnheit (✓ ohne Namen zeigt die Meldung), Zeit-Eintrag mit
Papierkorb. **Ungeprüft:** echtes iPhone/iPad (das iPad lässt sich im
Test-Browser nicht als Finger-Gerät nachstellen – über 767 px emuliert er
keinen Touch), Enter im Bearbeiten-Titel (Aufbau mit dem versteckten ✓ als
erstem submit-Knopf unverändert), Termin wirklich bei Google löschen.

**Nachtrag: Überschrift der Tagesliste** (Heute-Spalte und Tagesansicht über
den ToDos, `tagesUeberschrift()` in `kalender.js`). Hendrik: an anderen Tagen
stand das Datum groß da – mit „November 2026“ oben im Kalender war der Monat
zweimal fett; gestern und morgen sollten heißen wie heute. Jetzt groß „Heute“,
„Morgen“, „Gestern“ (dezent daneben das volle Datum), sonst groß der Wochentag
und dezent „16. November“ (mit Jahr, wenn nicht das laufende) – seine Wahl
„Wochentag groß“ gegen „alles dezent“. Die Tages-Karte am Handy hat ihren
eigenen Kopf und ist nicht betroffen.

## Notizfeld

Wächst mit dem Inhalt nach unten statt zu scrollen — im Anlege-Feld wie im
Bearbeiten-Dialog (`passeNotizHoeheAn()` in `app.js`). Drei Fallen stecken in
den paar Zeilen:

- **Erst `height:auto`, dann messen.** Ohne das kennt `scrollHeight` nur die
  bisherige, größere Höhe, und das Feld schrumpft beim Löschen nie wieder.
- **Rahmen dazurechnen.** `scrollHeight` zählt Inhalt + Innenabstand, aber
  nicht den Rahmen; bei `box-sizing: border-box` (gilt global) frisst der
  Rahmen sonst zwei Pixel vom Inhalt und die letzte Zeile bleibt angeschnitten.
- **Erst messen, wenn das Feld im Dokument hängt.** Die erste Messung läuft
  deshalb am ENDE von `render()` (`passeAlleNotizfelderAn()`), nicht beim
  Aufbau der Zeile — dort ist `scrollHeight` schlicht 0 und das Feld bliebe
  einzeilig.

Gedeckelt auf 45 % der Fensterhöhe, ab da scrollt es doch; sonst schöbe eine
sehr lange Notiz die Knopfzeile aus dem Bild. Der Deckel wird bei `resize` neu
gerechnet, sonst stimmt er nach dem Drehen des Handys nicht mehr. `resize` ist
im CSS auf `none`: ein von Hand gezogenes Feld würde beim nächsten Tastendruck
ohnehin überschrieben.

**Doppelklick öffnet die Bearbeitung ohne Fokus und ohne Markierung.** Früher
sprang der Cursor in den Titel und markierte ihn komplett — auf dem Handy ging
dabei die Tastatur auf und verdeckte die Notiz, die man eigentlich lesen
wollte, und ein Fehlgriff hätte den ganzen Titel überschrieben. Jetzt steht
alles nur da; wer tippen will, tippt das Feld an. `startEdit()` räumt zusätzlich
die Textauswahl weg, die der Doppelklick selbst erzeugt hat.

## Wiederkehrende ToDos: entfernt am 02.11.2026

Gab es vom 09.08. bis 02.11.2026 (🔁 im Bearbeiten-Fenster, beim Abhaken
entstand sofort der Nachfolger). Hendrik: „brauche ich gar nicht“ - also ganz
raus, samt Nachfolger-Logik, Doppel-Abgleich beim Mischen und dem Verstecken
bis zum Termin (`nochNichtFaellig`). Live gab es in keinem Konto ein
wiederkehrendes ToDo. Die Wiederholung von **Kalenderterminen** (Google-Serien)
ist ein eigener Teil und bleibt.

Die Spalte `todos.wiederholung` bleibt leer in der D1 stehen: ein DROP COLUMN
auf Prod bringt nichts außer Risiko. Die API liest und schreibt sie nicht mehr;
schickt eine alte App aus dem Cache das Feld noch mit, wird es still
übergangen. Letzter Stand mit Wiederholung: Commit `9361339`.

## Termin heißt „bis“: Vorlauf unter Heute (seit 02.11.2026)

Das Datum an einem ToDo ist eine Frist, kein fester Tag (Hendrik: „tatsächlich
nur bis Datum x und nicht an Datum x – dafür sind eher die Kalendertermine
da“). Deshalb steht ein ToDo schon **vor** seinem Termin unter Heute:
standardmäßig ab 14 Tagen, am einzelnen ToDo über ⏳ im Bearbeiten-Fenster
änderbar (Erst am Tag, 1/3 Tage, 1/3/4/6/8 Wochen, Sofort). Einen Schalter
„bis“/„genau am“ gibt es bewusst nicht.

**Daten.** Spalte `todos.vorlauf` (INTEGER, Tage; `migration-vorlauf.sql`,
rein additiv). NULL = Standard (`VORLAUF_STANDARD` in `app.js`), damit eine
spätere Änderung des Standards alle nicht eigens eingestellten mitnimmt.
„Sofort“ ist 3650. Die API prüft nur den Rahmen 0–3650 (`vorlaufOk` in
`functions/api/todos.js`). Das Mischen zwischen Geräten braucht nichts
Eigenes, es geht ohnehin Feld für Feld.

**Wo es wirkt — und wo nicht.** Nur in der Ansicht des HEUTIGEN Tages
(Heute-Spalte, Tagesansicht über den ToDos, Tageskarte am Handy), alles über
`todosFuerTag()` in `kalender.js`, das auch die Zahl der zugeklappten
Tagesansicht liefert. Unverändert beim Termintag bleiben: Kalenderraster (Mathe
stünde sonst in acht Zellen), ein anderer gewählter Tag, Board, Push, Zahl am
App-Symbol und die WhatsApp-Morgenliste (sonst käme jeden Morgen dieselbe
Liste).

**Aussehen: eine Liste („Variante A“).** Hendrik hat aus zwei Bildern an
seinen echten Einträgen gewählt: Fälliges und Kommendes stehen gemischt unter
„ToDos“, nach Termin sortiert. Rot (Balken, und die Überschrift nur dann) ist
nur, was auch auf dem Board rot ist (`isUrgent`: heute und morgen). Hinter dem
Bereich steht `bisText()`: „heute“, „bis morgen“, „bis Di 10.11. · noch 8
Tage“. Verworfen: getrennte Abschnitte „Heute fällig“ / „Bald fällig“ (eine
Überschrift mehr in der schmalen Spalte, und „bis morgen“ stand dort ohne Rot,
obwohl das Board es rot zeigt). Falls die Liste einmal sehr lang wird, ist
die Trennung der Ausweg.

**Auch an der Karte steht „bis“ (seit 02.11.2026, „Vorschlag A“).** Statt
„📅 10.11.2026“: „📅 heute“, „📅 bis morgen“, „📅 bis Di 10.11.“, „📅 überfällig
seit Mi 28.10.“, das Jahr nur, wenn es nicht dieses ist (`terminText()` in
`app.js`, `bisText()` baut darauf auf). Erledigte nur „📅 10.11.“. Beim
Drüberfahren das ausgeschriebene Datum (`DATUM_LANG`) statt wie vorher nur
„Heute“/„Morgen“. Verworfen: „noch X Tage“ auch an der Karte (B) - das steht
unter Heute, das Board bleibt ruhig. Farben und Ampel-Balken unverändert.

## Unterpunkte

Eine Checkliste INNERHALB eines ToDos, eigene Tabelle `unterpunkte`
(`todo_id` → `todos.id`, echter Fremdschlüssel mit CASCADE — anders als
`todos.thema_id`, das bewusst ohne Fremdschlüssel auskommt, weil ein ToDo
ein verschwundenes Thema überleben soll; ein Unterpunkt ohne sein ToDo
ergibt dagegen keinen Sinn). Verwalten (anlegen/löschen) nur im
Bearbeiten-Dialog, Abhaken zusätzlich direkt auf der Karte — blendet sich
dort aus, sobald das ToDo selbst erledigt ist, wie die Notiz auch. Kein
Umbenennen — Tippfehler heißt löschen und neu anlegen.

**Automatik.** Letzter offener Punkt abgehakt → das ToDo wird automatisch
erledigt; ein Punkt an einem erledigten ToDo wieder geöffnet → das ToDo wird
automatisch wieder offen (`toggleUnterpunkt()` in `app.js`, ruft dafür
`toggleDone()` auf — nicht `t.done` direkt setzen, sonst fehlt, was
`toggleDone()` sonst noch erledigt: Erledigt-Zeitpunkt, Zeiterfassung anhalten,
Speichern). Umgekehrt: das
Haupt-Häkchen manuell gesetzt zieht alle Unterpunkte mit, manuell entfernt
lässt sie unangetastet — sonst würde die Automatik ein gerade wieder
geöffnetes ToDo sofort erneut schließen, falls zufällig noch alle Punkte
angehakt sind.

**Eingabefeld hinter dem ✓-Knopf.** Im Bearbeiten-Dialog steckt nur das
Eingabefeld für einen NEUEN Punkt hinter einem kompakten ✓-Knopf in der
Kompakt-Zeile (`unterpunktEingabeOffen` merkt sich, für welches ToDo es
gerade eingeblendet ist) — die bestehenden Punkte bleiben unverändert
direkt darunter sichtbar und abhakbar. Enter im Feld ruft nicht direkt
`addUnterpunkt()` auf, sondern `blur()`: der Re-Render aus `addUnterpunkt()`
nimmt sonst das alte (dann verwaiste) Feld aus dem DOM, was selbst ein
`blur` auslöst und den Punkt ein zweites Mal anlegen würde. Über genau
diesen `blur()`-Weg übernimmt auch ein Klick irgendwo anders hin den
offenen Eintrag, nicht nur Enter. Randfall: Klick auf „Abbrechen" bei noch
unbestätigtem Text committet den Punkt zuerst (der `blur` kommt vor dem
Klick) — das dabei neu gerenderte „Abbrechen" verpasst dadurch gelegentlich
den ersten Klick, ein zweiter schließt dann wie erwartet. Kein
Datenverlust, nur ein zusätzlicher Klick in diesem seltenen Zusammenspiel.

**Bekannter Fehler (nicht behoben, seit Unterpunkte-Einführung):** Jede
Aktion an einem Unterpunkt (`toggleUnterpunkt()`, `addUnterpunkt()`,
`deleteUnterpunkt()`) rendert den kompletten Bearbeiten-Dialog neu und
setzt dabei Titel- und Notizfeld auf den zuletzt GESPEICHERTEN Stand
zurück (`t.text`/`t.note`), nicht auf einen gerade ungespeichert
eingetippten. Wer mitten im Umbenennen zusätzlich einen bestehenden
Unterpunkt abhakt, verliert dadurch den ungespeicherten Titel-Text
kommentarlos — live nachgestellt am 10.08.2026. Betrifft nur das
Zusammenspiel Titel/Notiz-Bearbeitung mit Unterpunkt-Aktionen am selben
ToDo, nicht die übrigen Felder. Ein Fix bräuchte entweder ein Zwischenspeichern
der Feldwerte vor jedem Unterpunkt-bedingten Re-Render oder ein gezieltes
DOM-Update statt des vollen `render()` — beides über den Rahmen dieser
Änderungsrunde hinaus.

## Kalender

Rechte Hälfte des Bildschirms (`kalender.js`, Markup in `index.html`,
CSS-Block „Kalender" in `style.css`): Tagesliste oben, Monatsraster darunter.
**Seit 09.10.2026 gilt ein anderer Aufbau:** ab 1380 px eine eigene
Heute-Spalte neben dem Raster, darunter die Tagesansicht über den ToDos; das
Raster hat überall die volle Höhe. Den gestapelten Streifen (Tagesliste über
dem Raster), den Teilungs-Griff und das Kalender-Vollbild gibt es nicht mehr,
siehe „Board | Heute | Kalender“ weiter unten. Was in den älteren Absätzen
darüber steht, ist Geschichte.
Zeigt alle OFFENEN ToDos mit Termin aus ALLEN geladenen Listen — eigene wie
geteilte —, also bewusst mehr als das Board, das immer nur eine Liste zeigt.
Erledigte bleiben draußen, ToDos ohne Termin tauchen gar nicht auf.

**Zwei Modi, entschieden allein an der Fensterbreite** (`SPLIT_AB` = 1000 px
in `kalender.js`, dazu `--kal-breite` und `html.kal-split` in `style.css` —
die beiden Zahlen gehören zusammen):

* **Split** (breites Fenster): der Kalender steht fest neben der Liste. Das
  Panel bleibt technisch `position: fixed` — so gelten seine volle Höhe und
  alle inneren Flex-Regeln unverändert weiter; Platz macht ihm stattdessen der
  `body` per `padding-right`. Kein Abdunkeln, keine Scroll-Sperre, kein
  Wisch-Zuziehen: die Liste daneben bleibt vollständig bedienbar.
* **Umschalt-Modus** (Handy, schmales Fenster): der Kalender ist eine eigene
  Ansicht. Board und Kalender lösen einander ab, statt sich zu überlagern —
  `html.kal-ansicht` blendet dazu `.app` aus.

**Der Umschalt-Modus war bis zum 20.08.2026 ein Overlay** mit abgedunkeltem
`.kal-hintergrund` und `overflow: hidden` am `html`. Beides ist ersatzlos
entfallen, samt dem Element und seinen Verweisen in `kalender.js`: Wenn das
Board ausgeblendet ist, liegt dahinter nichts mehr, was mitscrollen oder
abgedunkelt werden müsste. Ausblenden statt Überlagern ist der ganze
Unterschied zwischen „Ansicht" und „Panel" — daran hängen alle drei Effekte.

**Die Scrollposition der Liste wird von Hand gemerkt** (`listeScroll`,
gesetzt und zurückgegeben in `setzePanel()`). `display: none` wirft sie weg,
und ohne das landete man nach jedem Blick in den Kalender wieder ganz oben.
Gemerkt wird nur beim WECHSEL — ein zweiter Aufruf von `setzePanel()` im
selben Zustand (etwa aus dem `resize`-Wächter) darf den Wert sonst mit einer
Position überschreiben, die gar nicht die der Liste ist.

**Animiert wird nur noch im Split** (`!sofort && split`). Das Hereinfahren im
Umschalt-Modus ruckelte, weil parallel der `body` sein `padding-right`
änderte — ein Layout-Umbruch, der nicht flüssig animieren kann. Als eigene
Ansicht steht der Kalender einfach da; es gibt nichts hereinzufahren.

**Der Zurück-Knopf führt zur Liste, nicht aus der App.** Beim Wechsel in die
Kalenderansicht legt `setzePanel()` einen Verlaufseintrag an
(`history.pushState`), beim Wechsel zurück nimmt es ihn wieder
(`history.back()`). Für eine PWA vom Startbildschirm ist das der Unterschied
zwischen „eine Ansicht zurück" und „weg". **Nur unterhalb der Split-Grenze** —
im Split steht ohnehin beides nebeneinander, ein Eintrag wäre dort sinnlos.

`ausPopstate` ist dabei kein Beiwerk: Kommt das Schließen AUS dem
Zurück-Knopf, hat der Browser den Eintrag schon abgeräumt. Ein zusätzliches
`history.back()` spränge dann einen Schritt zu weit und führte aus der App
heraus — genau das, was der Eintrag verhindern sollte.

Die 1000 px kommen aus dem Platz: 440 px Kalender lassen darunter noch zwei
Board-Spalten (min. 250 px) übrig. Bei weniger bliebe eine einzige Spalte, und
dann ist Umschalten ehrlicher als Nebeneinander.

**Die Breite lässt sich ziehen** (seit 20.08.2026): ein Griff an der linken
Kante des Streifens (`#kalGriffBreite`, nur im Split sichtbar), 360 bis 720 px,
gemerkt unter `kalBreite`. Doppelklick löscht den Wert und stellt den
ursprünglichen Zustand her. Gezogen wird `--kal-breite` am `:root` — und **nur**
das: Panelbreite, `padding-right` des `body` im Split und der Versatz der
Snackbar hängen alle an derselben Variablen. Eine zweite Stelle mit einer
Breite wäre der Punkt, an dem das auseinanderläuft.

**Damit wandert die Split-Grenze mit.** `istSplit()` rechnet bei gezogener
Breite `kalBreite + BOARD_MINDEST` (520 px = zwei Board-Spalten plus Ränder)
statt `SPLIT_AB`. Ohne gezogene Breite gilt weiter die feste Zahl — wer nie
zieht, merkt von der Änderung nichts. Ein schmal gezogener Streifen erlaubt den
Split früher, ein breiter erst später; ohne diese Kopplung könnte man den
Streifen auf 720 px ziehen und hätte bei 1000 px Fenster 280 px Board.

`gemerkteBreite()` steht deshalb ganz oben bei `SPLIT_AB` und nicht bei der
übrigen Griff-Technik am Dateiende: `pflegeBreit()` läuft schon beim Laden und
ruft `istSplit()`. Stünden die Konstanten weiter unten, liefe der Aufruf in die
zeitliche Tote Zone von `const` und die Datei bräche beim Laden ab.

**`pflegeSplit()` hängt nicht mehr nur am `resize`.** Mit einer eigenen Breite
verschiebt sich die Grenze selbst — das Fenster muss sich dafür gar nicht
ändern. Deshalb ruft auch der Griff sie nach jedem Zug auf.

**Die Griff-Mechanik ist geteilt** (`zieheGriff()` in `kalender.js`, dazu
`klemme()`): Breite und Aufteilung benutzen dieselbe Funktion, unterschieden
nur durch `achse`. Pointer-Ereignisse statt Maus UND Touch — ein Weg für beide
Eingaben. Beide Griffe hören zusätzlich auf die Pfeiltasten (16 px, mit Shift
64 px); die App ist sonst durchgehend mit der Tastatur bedienbar, und ein Griff,
der nur auf die Maus hört, wäre der erste Bruch darin.

**Welcher Zeiger zieht, steht in einer eigenen Variablen** (`aktiv`), nicht in
`hasPointerCapture()`. Das Einfangen kann fehlschlagen — bei nachgebauten
Ereignissen tut es das immer (`NotFoundError: No active pointer`) —, und dann
wäre ein Griff, der sich darauf verlässt, schlicht tot. `setPointerCapture`
steht deshalb in einem `try` und ist nur die Zugabe, die die Bewegung beim
Griff hält, wenn der Zeiger ihn verlässt.

**Umschalter 📋 | 📅.** Steckt ZWEIMAL im Dokument: in der Kopfzeile
der App (`#ansichtSchalter`) und noch einmal im Kalender selbst
(`.kal-ansicht-zeile`), weil der im Umschalt-Modus die Kopfzeile verdeckt.
Dasselbe gilt fürs Zahnrad, das in derselben Zeile links davon steht — siehe
„Einstellungen". Sichtbar ist immer nur eine der beiden Ecken: die Zeile im
Kalender blendet sich im Split aus, das ✕ im Kalenderkopf umgekehrt im
Umschalt-Modus. Beide Instanzen
hängen an derselben Verdrahtung, und ihre Abstände sind so gesetzt, dass die
Pille beim Umschalten **an Ort und Stelle stehen bleibt** (`.kal-ansicht-zeile`
holt die Differenz der Innenabstände von `.app` und `.kalender` nach) — sonst
springt genau das Bedienelement, an dem man sich festhält.

**Symbole statt Text**, und das ist keine reine Geschmacksfrage: mit
„Liste | Kalender" war die Pille 131 px breit, drängte am Handy das Zahnrad
aus der ersten Kopfzeile und wirkte neben der 24px-Überschrift klobig. Mit
📋/📅 sind es 89 px (am Handy 78), und alles passt wieder nebeneinander.
Die beiden Zeichen benutzt die App an anderer Stelle schon für dasselbe
(📋 „Meine Listen" in den Einstellungen, 📅 der frühere Kalender-Knopf); den
Namen tragen die Knöpfe in `aria-label` und `title`. **Der ausgeschaltete
Zustand hängt an der Deckkraft** (`opacity: .45`), nicht an der Textfarbe —
Emoji nehmen keine `color` an, sonst leuchteten beide Hälften gleich hell und
man sähe nur noch am Kästchen, welche gilt.

**Der Umschalter sitzt außen rechts, das Zahnrad links davon** — deshalb
trägt `#einstellungenBtn` das `margin-left: auto` und nicht der Umschalter.
Stünde das Zahnrad außen, wäre die Pille in der Kopfzeile um dessen Breite
nach innen versetzt und spränge beim Umschalten in den Kalender.

Am Handy (`max-width: 480px`) bekommt `.topbar h1` außerdem `flex: 1 1 0`
statt `auto`. Das ist der Unterschied zwischen zwei und drei Kopfzeilen:
umgebrochen wird nach der HYPOTHETISCHEN Breite, und die ist bei `basis: auto`
die volle Textbreite des Listennamens — ein langer Name schob damit das
Zahnrad aus der Zeile. Mit `0` nimmt der Titel nur, was übrig bleibt, und
kürzt sich notfalls selbst (`.titel-name` hat `text-overflow: ellipsis`).

Dass die Pille in beiden Ansichten auf derselben Mittellinie steht, macht
`.kal-ansicht-zeile` mit `min-height: 34px` (Höhe der Titelzeile) plus
`align-items: center` — das stimmt bei jeder Pillengröße von selbst, ein
fester Versatz stimmte nur für eine. **`box-sizing: content-box` ist dabei
Pflicht**: mit dem global gesetzten `border-box` steckte das `padding-top`
schon in den 34 px, die Zeile wäre sofort höher als ihr Mindestmaß und
richtete gar nichts mehr aus.

**Gemerkt wird die Ansicht** in `localStorage` unter `kalAnsicht`
(`"liste"` / `"kalender"`), EIN Schlüssel für beide Modi. Geschrieben wird in
`setzePanel()`, also an genau einer Stelle für alle vier Wege (Umschalter,
Escape, Wisch, Wiederherstellen). Ohne gemerkten Wert entscheidet der Platz:
am Rechner steht der Kalender gleich daneben, am Handy nähme er der Liste den
Bildschirm weg. Wiederhergestellt wird in `stelleAnsichtHer()`, aufgehängt am
ersten `kalenderNeuZeichnen()` und nicht am Laden der Datei — erst dann steht
fest, dass jemand angemeldet ist und Daten da sind; solange die Anmeldemaske
steht, wird der Versuch verschoben. Beim Wiederherstellen fährt das Panel
nicht herein (`sofort`-Flag), es steht einfach da.

**Eigene Datei, kein Build-Schritt.** `kalender.js` wird nach `app.js`
geladen und liest dessen Zustand direkt (`daten`, `listen`, `aktiveListe`) —
Reihenfolge der `<script>`-Tags ist deshalb Pflicht. Umgekehrt gibt es genau
eine Berührung: `render()` ruft `window.kalenderNeuZeichnen?.()` auf, damit
ein offenes Panel bei Änderungen am Board mitzieht. Grund für die Trennung
ist schlicht die Größe von `app.js` (>3300 Zeilen), nicht eine technische
Notwendigkeit.

**Fast rein lesend.** Ein Tipp auf einen Eintrag wechselt bei Bedarf die Liste
(`wechsleListe()`) und öffnet das ToDo im gewohnten Bearbeiten-Modus
(`startEdit()`), die Karte blinkt kurz auf (`.todo.kal-treffer`). Kein
Termin-Ziehen im Kalender — sonst läge dieselbe Logik (Unterpunkt-Automatik,
Speichern) an zwei Stellen. Die einzige Ausnahme ist das
Abhaken in der Tagesliste, und auch das ruft nur `toggleDone()` in `app.js`
auf, statt etwas nachzubauen (siehe unten).
Im Umschalt-Modus schließt sich das Panel dabei, sonst läge die Bearbeitung
unsichtbar dahinter; **im Split bleibt es offen** — das Board steht ja schon
daneben, und Zuklappen wäre ein ungefragter Rückbau der eingestellten
Ansicht.

**Am HEUTIGEN Tag steht Überfälliges mit in der Tagesliste** (seit
13.08.2026), als eigener Abschnitt „Überfällig (n)" über den heutigen ToDos und
mit Datum je Zeile. Bis dahin lag es allein hinter einem **⚠-Chip** über dem
Raster — wer nur auf „heute" schaute, sah es also nie, obwohl es fällig ist,
nur eben schon länger.

**Den Chip gibt es seit demselben Tag nicht mehr**, und mit ihm ist der
Sonderwert `"ueberfaellig"` in `kalAuswahl` gefallen: derselbe Inhalt an zwei
Stellen, und seine 41 px fehlten dem Tagesbereich. `kalAuswahl` hält jetzt
immer ein ISO-Datum. An
anderen Tagen bleibt es weg: dort ist es weder fällig noch entstanden.

**Rot = da liegt was an.** `.kal-tag.faellig` färbt die Tageszahl, und zwar für
überfällige UND heute fällige Tage (`iso <= heute`, vorher nur `<`). Die blaue
Umrandung von `.heute` bleibt daneben stehen und trennt weiterhin heute von
gestern. Die Klasse hieß bis 13.08.2026 `ueberfaellig` — mit dem heutigen Tag
darin wäre der Name gelogen.

**Dieselbe Regel gilt in der Tagesliste**: `.kal-gruppe.faellig` färbt die
Überschrift, `.kal-todo-zeile.faellig` setzt einen 4-px-Balken links — genau
den, den eine ToDo-Karte auf dem Board trägt, nur rot. Betroffen sind der
Überfällig-Abschnitt und die ToDos des **heutigen** Tages; an anderen Tagen
drängt nichts. Beide Flags kommen als vierter Parameter in `baueGruppenKopf()`
bzw. dritter in `baueEintrag()` herein.

**Kein flächiger roter Hintergrund**, bewusst: bei fünf überfälligen Zeilen
untereinander wird daraus eine rote Wand, in der man nichts mehr einzeln liest.
Der Balken schiebt den Inhalt übrigens nicht, weil er ein Rand ist und
`box-sizing: border-box` global gilt.

**Die Tagesliste kann abhaken** (seit 13.08.2026, `.kal-haken` mit `.check`).
Sonst bleibt der Kalender rein lesend — aber Erledigen ist die eine Sache, die
man beim Blick auf „was ist heute fällig" tatsächlich tun will, und der Umweg
übers Board dafür war einer zu viel. Läuft über `toggleDone(id, boardId)` in
`app.js`, damit die Unterpunkt-Logik an genau einer Stelle
bleibt. **Der `boardId`-Parameter ist Pflicht, nicht Kosmetik:** die Tagesliste
zeigt ToDos aus ALLEN Listen, und ohne ihn liefe `findTodo()` gegen `state`
(die aktive Liste) ins Leere. `findTodo()`, `unterpunkteVon()` und `nextOrder()`
nehmen dafür einen optionalen `inhalt`-Parameter; gespeichert wird mit
`save(boardId)`. Ein Klick auf den TEXT springt weiterhin aufs Board.

**Monat/Jahr ist ein Drehrad** (seit 13.08.2026): zwei Walzen nebeneinander,
Monat links, Jahr rechts. Davor lag hier ein Kachelraster mit Jahres-Pfeilen;
das zeigte alles auf einen Blick, brauchte für „März 2027" aber zwei Schritte
und kürzte die Monatsnamen auf drei Buchstaben.

**Gedreht wird zuerst nur in einem Entwurf** (`wahlJahr` / `wahlMonat`), erst
„Übernehmen" trägt ihn in den Kalender; ✕, Escape und ein Tipp daneben
verwerfen. Einen Tag lang galt das Einrasten **sofort** — dann sprang der
Kalender bei jedem Vorbeidrehen mit, und wer sich verdrehte, kam nur durch
erneutes Drehen zurück: Schließen war da keine Rücknahme mehr, sondern nur das
Ende einer schon vollzogenen Änderung.

**Was gerade gewählt ist, steht in Worten im Kopf** („März 2027",
`.kal-wahl-stand`, gesetzt von `zeigeWahlStand()`). Die Markierung im Rad
allein reichte nicht: sie zeigt zwei Walzen getrennt, und welche Kombination
daraus gilt, musste man sich zusammenreimen.

Drei Dinge, die beim Bauen Ärger gemacht haben und es wieder tun würden:

* **`RAD_ZEILE` in `kalender.js` und `--rad-zeile` in `style.css` gehören
  zusammen.** Aus `scrollTop` und dieser Höhe fällt die Entscheidung, welcher
  Wert in der Mitte steht — laufen die Zahlen auseinander, wählt das Rad den
  falschen Monat.
* **`zeichneWahl()` baut das Rad nur EINMAL** (Flag `radGebaut`), sonst baute
  es sich beim Zeichnen unter dem Finger neu auf, verlöre seine Scrollposition
  und löste damit das nächste Scroll-Ereignis aus. Deshalb zieht
  `zeigeWahlStand()` auch nur die eine Textzeile nach, nicht das Rad.
* **`.kal-rad-spalte` braucht `position: relative; z-index: 1`.** Das
  Markierungsfenster (`.kal-rad-fenster`) ist absolut positioniert und deckend;
  ohne das z-index liegt es ÜBER den Walzen und verdeckt ausgerechnet den Wert,
  den es markieren soll — die Mitte des Rades sah dann leer aus. Gegenprobe:
  `document.elementFromPoint()` mitten im Fenster muss einen `.kal-rad-wert`
  treffen, nicht das Fenster.

Ein **Tipp auf einen Wert** setzt den Entwurf und scrollt zusätzlich hin. Nur
zu scrollen und aufs Einrasten zu warten wäre die elegantere Theorie: tippt
jemand den Wert an, der schon in der Mitte steht, bewegt sich nichts — und ohne
Scroll-Ereignis passierte dann auch nichts.

**Der Ort eines Termins lässt sich bearbeiten** (seit 13.08.2026). Vorher stand
ein vorhandener Ort nur als Text im Formular. Google nimmt das Feld
(`location`) beim Schreiben genauso entgegen wie die Notiz; leer geschickt
löscht es einen bestehenden Ort, deshalb geht dort ein leerer String hin und
nicht `null`.

**Knöpfe im Termin-Formular:** seit dem 24.09.2026 unten zwei bzw. drei
Textknöpfe über die ganze Breite, mindestens 50 px hoch (siehe
„Samsung-Umbau“). Sie stehen AUSSERHALB des Scrollbereichs: die Zeilen liegen
in `.kal-form-inhalt`, das allein scrollt. Bis zum 26.09.2026 scrollte der
ganze Kasten und die Knopfreihe klebte nur per `position: sticky` — bei einer
langen Notiz stand sie dann mitten im Text. Die frühere Knopfreihe mit `.btn.klein` war 25 px hoch — unter
dem Maß, ab dem ein Finger regelmäßig danebenlangt.

**Wischgeste.** Start nur innerhalb von 24 px am RECHTEN Bildschirmrand
(links liegt auf iOS/Android die Zurück-Geste des Browsers). Die Achse
entscheidet sich nach 8 px: überwiegend senkrecht → die Geste wird
verworfen, das Board scrollt normal; überwiegend waagerecht → `preventDefault()`
und das Panel folgt dem Finger (Inline-`transform`, deshalb steht im CSS nur
der Ruhezustand). Beim Loslassen entscheidet die Strecke (65 % zum Öffnen,
35 % zum Schließen). Blockiert, solange ein Dialog offen ist oder etwas
gezogen wird (`darfGeste()`) — sonst kämpft die Geste mit dem Drag & Drop des
Boards. Der Umschalter in der Kopfzeile führt zum selben Ziel.
**Entfallen am 09.10.2026:** **Die senkrechte Vollbild-Geste gab es nur im Split** (seit 24.09.2026):
am Handy füllt das Raster die Ansicht ohnehin. Senkrecht über dem Raster
passiert dort nichts.
**Im Split ist die Geste aus**: Öffnen und Zuziehen macht dort der
Umschalter, denn eine Spalte wandert nicht mit dem Finger. Das Blättern
im Raster und in der Tagesliste bleibt auch dort erhalten — ein Tablet quer
hat Platz UND Finger.

**Jedes Öffnen startet bei heute** — Umschalter, Wisch und das
Wiederherstellen nach dem Laden gleichermaßen (`springeZuHeute()`);
sonst hinge das Panel noch in dem Monat, in dem man zuletzt geblättert hat.
Beim Blättern in einen anderen Monat wird automatisch der erste Tag MIT
Terminen gewählt, sonst steht unter einem gefüllten Raster eine leere Liste.

**Nur synthetisch getestet:** die Wischgeste wurde mit selbst erzeugten
Touch-Events geprüft (öffnen, schließen, senkrecht verwerfen, Mitte
verwerfen, bei offenem Dialog blockiert), nicht mit einem echten Finger auf
einem Gerät.

**Was beim Umbau vom 20.08.2026 ungeprüft geblieben ist** (eigene Ansicht am
Handy, zwei Ziehgriffe, Zwischenspeicher, Balkentitel):

* Der **echte Google-Rundlauf** — lokal fehlen die Zugangsdaten. Geprüft wurde
  gegen nachgebaute Antworten (Termine, Fehlerfall, `verbunden:false`); der
  `getrennt`-Zweig traf es dabei mit der **echten** lokalen Serverantwort, die
  ohne Zugangsdaten `verbunden:false` meldet — der Zwischenspeicher wurde
  daraufhin korrekt geleert.
* **Echte Finger** auf einem Gerät. Beide Griffe und die Gesten liefen gegen
  selbst erzeugte Pointer- und Touch-Ereignisse.
* Der **Fokus-Teil mit echten Daten** — dafür bräuchte es den zweiten
  Dev-Server (siehe „Fokus-Panel"). Geprüft ist die Anordnung: der Griff sitzt
  zwischen Tagesliste und Reiterzeile und zieht auch dort.
* Der **Abmeldevorgang im Ganzen** — geprüft ist, dass
  `kalenderSpeicherLeeren()` räumt, nicht der Durchlauf durch `logout()`.

**Bekannte Vereinfachung:** `rasterMindest()` rechnet immer mit dem
Monatsraster, auch wenn unten gerade Gewohnheiten oder der Timer stehen. Die
Aufteilung wird dort also etwas früher geklemmt, als nötig wäre. Unschädlich,
aber der Punkt, an dem man ansetzt, falls der Fokus-Teil einmal mehr Platz
braucht.

### Samsung-Umbau (24.09.2026)

Vorlage waren drei Screenshots aus dem Samsung Kalender (Termin bearbeiten,
Wiederholen, Monatsansicht mit Tages-Karte). Entwurf mit Hendriks
Entscheidungen: `docs/2026-09-24-kalender-samsung.md`.

**Am Handy gibt es keine Tagesliste mehr neben dem Raster.** Unterhalb der
Split-Grenze (kein `html.breit`) füllt das Raster die Ansicht und zeigt die
ToDos im Klartext — technisch dasselbe wie das Vollbild am Rechner.
`rasterVoll()` in `kalender.js` fasst beides zusammen und steht überall dort,
wo früher `kalVollbild` allein stand (Spurenzahl, Messung, Zelleninhalt,
Tagesliste ausblenden). Die Reiter Kalender | Gewohnheiten | Timer bleiben
stehen, anders als im Vollbild. Vollbild-Knopf und Teilungsgriff sind am Handy
ausgeblendet; `pflegeSplit()` räumt ein Vollbild beim Wechsel aufs Handy weg und
zeichnet beim Wechsel zwischen den Modi komplett neu.

`messeVollbild()` steigt aus, wenn die Zelle keine Höhe hat — sonst setzte der
Gewohnheiten-Reiter (Raster ausgeblendet) den gemessenen Platz auf 1, und
zurück beim Kalender stand in jeder Zelle nur noch „+n“.

**Ein Tipp öffnet den Tag als Tages-Karte**, auch einen leeren (seit
26.09.2026, Hendriks Wunsch). Vom 24. bis 26.09. markierte der erste Tipp nur,
erst der zweite öffnete, und ein leerer Tag sprang dabei gleich in „Neuer
Termin“ — in der Karte stehen für beides ein ＋. Nach dem Blättern in einen
anderen Monat ist am Handy nichts gewählt (außer heute liegt darin): ohne
Tagesliste wäre ein automatisch gewählter Tag nur eine Markierung ohne Grund.

**Welcher Tag angetippt wurde, entscheidet die LAGE, nicht das Element**
(`zelleUnter()`). Der Balken eines mehrtägigen Termins hängt an der Zelle
seines ersten Tages und ragt über die folgenden hinaus (siehe „Der Balken
trägt seinen Titel“) — wer ihn über dem 19. antippte, landete deshalb beim
18. (gemeldet 26.09.2026). Ohne Koordinaten (Enter per Tastatur) gilt weiter
die Zelle des Elements.

**Die Tages-Karte** (`#kalTagPopup`, liegt wie alle Dialoge außerhalb des
Panels) zeigt denselben Inhalt wie die Tagesliste: `zeichneTagesliste()` nimmt
dafür ein Ziel, ein `karte`-Flag, den Tag und ob sie bedienbar ist. In der
Karte entfallen Tagestitel und das ＋ an den Terminen; unten sitzt ein rundes
＋ für einen **Termin**. Ein **ToDo** legt das kleine ＋ an der Überschrift
„ToDos“ an, wie in der Tagesliste am Rechner. Bis zum 25.09.2026 stand dafür
unten ein großes Feld „Am 24. Sept. hinzufügen“ — Hendrik: „benutze ich so gut
wie nie“. Wisch nach links/rechts blättert den Tag (`gestenZone()` meldet über
dem ganzen Popup „tag“); der nachgeschobene Klick nach dem Wisch wird in der
Einfangphase am Streifen geschluckt, sonst schlösse er neben den Karten die
Karte.

**Die Zurück-Taste schließt am Handy die oberste Ebene** (Rückfrage, Formular
— von der Wiederholen-Seite erst zurück ins Formular —, Monatswahl, Filter,
Karte) und nicht gleich den ganzen Kalender. `schliesseObersteEbene()`
teilt sich die Reihenfolge mit Escape. Der Trick: Der `popstate`-Handler setzt
den gerade abgeräumten Verlaufseintrag sofort wieder (`pushState`), solange
der Kalender offen bleibt — so braucht keine Ebene einen eigenen Eintrag.

**Behobener Fehler:** Der `popstate`-Handler rief bis dahin nur
`setzePanel(false)`. `kalOffen` blieb `true`, und der 📅-Knopf öffnete den
Kalender nach der Zurück-Taste nicht mehr (er hielt ihn für offen und schaltete
nur den unteren Teil um). Jetzt läuft er über `schliesseKalender()`.

**Termin-Formular im Samsung-Layout:** Titel mit Farbpunkt (ein Tipp klappt
Googles Palette darunter auf), Ganztägig als Schiebeschalter, Von → Bis
nebeneinander (Datum oben, Uhrzeit darunter), Zeilen mit Linien-Symbol für
Ort, Wiederholung und Notizen, unten Abbrechen | Speichern. Keine Kopfzeile.
Gelöscht wird aus der Ansicht eines Termins (siehe „Zweite Runde“).
Kalenderkonto, Erinnerung, Videokonferenz, Anhang und Teilnehmer aus der
Vorlage sind bewusst weggelassen. Speichern ohne Titel färbt die Titellinie
rot und meldet sich per Snackbar — vorher blieb der Knopf stumm.

**Das Ende rückt sofort mit** (`setzeBeginn()`): Beginn ändern verschiebt das
Ende um denselben Betrag, die Dauer bleibt. Ein Ende, das danach nicht hinter
dem Beginn liegt, wird zu Beginn + 1 Stunde (`setzeEnde()`), auch über
Mitternacht in den nächsten Tag.

**Falle: Die Zeitfelder dürfen beim Ändern nicht neu gebaut werden.** Am
Rechner öffnet `showPicker()` die Uhrzeit als Klappliste mit Stunden- und
Minutenspalte, und `change` feuert schon nach der Stunde. Ein Neubau des
Dialogs schlösse die Liste, bevor man die Minute erreicht. Deshalb zieht
`aktualisiereZeitraum()` nur Text und Werte der vier Felder nach (`data-teil`).
Neu gebaut wird nur beim Umschalten von Ganztägig — dann kommen oder gehen die
Uhrzeitfelder. Die nativen Felder liegen wie bei `.date-field` am ToDo: am
Finger unsichtbar über dem Text, mit der Maus ohne Trefferfläche und per
`showPicker()` geöffnet.

**Wiederholung** ist eine eigene Seite im selben Dialog (`seite:
"wiederholung"`), mit „‹“ zurück: Nicht wiederholen · Jeden [n] Tag / Woche /
Monat / Jahr (ab 2: „Alle 2 Wochen“) und darunter die Laufzeit: für immer,
bestimmte Anzahl oder bis Datum. Woche heißt Wochentag des Beginns, Monat
derselbe Tag im Monat — eine Wochentags-Auswahl gibt es nicht (nicht in der
Vorlage). Samsungs „Nicht wieder anzeigen“ ist ein Übersetzungsfehler, bei uns
steht „Nicht wiederholen“. Die Seite baut sich nicht neu, solange sie offen
ist, sonst verlöre eine Zahl nach jeder Ziffer den Fokus.

Die App baut die RRULE selbst (`baueRegel()`); `UNTIL` ist bei ganztägigen ein
Datum, sonst der UTC-Zeitpunkt am Ende des gewählten Tages in Ortszeit.
Umgekehrt liest `regelAlsWiederholung()` die Regel einer Serie. Was sie nicht
abbilden kann (etwa „jeden 3. Mittwoch“, mehrere Wochentage), heißt „Eigene
Regel aus Google“ und **bleibt unangetastet**, solange man die Wiederholung
nicht anfasst. Google liefert die Regel bei aufgelösten Einzelterminen nicht
mit — das Formular holt sie beim Öffnen über `GET /api/google/termin?serie=`,
bis dahin ist die Zeile gesperrt („Wird geladen …“).

**Serientermin ändern oder löschen — drei Wege** (Hendriks Wahl, wie bei
Samsung und Google), abgefragt über `frage()` / `frageUmfang()`:

* **Nur diesen Termin** — PATCH auf die Ausgabe, Google führt sie als Ausnahme.
  Entfällt, wenn die Wiederholung geändert wurde.
* **Diesen und alle folgenden** — die App legt ab hier eine NEUE Serie an und
  kürzt danach die alte per `UNTIL` auf die Sekunde vor der Ausgabe.
  Reihenfolge absichtlich so: Scheitert der zweite Schritt, stehen Termine
  doppelt da, statt still zu verschwinden. Hatte die alte Serie eine feste
  Anzahl, bekommt die neue den Rest (gezählt über `instances` samt gelöschter
  Ausgaben, weil `COUNT` die mitzählt). Ab der ersten Ausgabe ist das dasselbe
  wie „alle“.
* **Alle Termine** — PATCH auf den Stammtermin. Wer die Ausgabe vom 16. auf den
  17. legt, verschiebt die ganze Serie um einen Tag, die Uhrzeit gilt für
  alle. Mit „Nicht wiederholen“ wird die Serie gelöscht und ein Einzeltermin
  am Tag aus dem Formular angelegt.

Die ganze Logik steht in `functions/_lib/serien.js`; `termin.js` prüft nur
Eingaben (`regel` gegen ein enges Muster, Kennungen, `umfang`). Der Termin
trägt dafür `serieId` (Googles `recurringEventId`).

**Bekannte Lücke:** Bei „diesen und alle folgenden“ wandern einzeln gelöschte
oder verschobene Ausgaben der alten Serie nicht in die neue mit — sie tauchen
dort wieder im normalen Rhythmus auf. Google selbst kopiert die Ausnahmen;
das nachzubauen hieße, sie einzeln auszulesen und als EXDATE zu übertragen.

**Filter als Menü:** `#kalFilter` steht jetzt IM Kalender-Kopf (der ist mit
`position: relative` der Bezugsrahmen) und hängt rechtsbündig darunter. Ein
Tipp daneben schließt es (Einfangphase am Dokument), der Tipp selbst geht
trotzdem durch.

**Falle beim lokalen Testen mit einem Schein-Google-Konto:** Eine von Hand in
`google_konten` eingetragene Zeile überlebt das Öffnen der App nicht. Der
Kalender fragt sofort bei Google an, Google lehnt das Schein-Token ab (401),
und der Endpunkt löscht die Zeile wie vorgesehen („getrennt“). Zum Prüfen der
Eingabeprüfung vorher `localStorage.kalAnsicht = "liste"` setzen und die
Anfragen von `/robots.txt` aus schicken — `preview_start` öffnet sonst selbst
die App.

#### Zweite Runde (25.09.2026)

**Ein Termin öffnet als Ansicht**, die Zwischenmaske (`#kalDetailPopup`) ist
entfallen. `formularFelder.modus` sagt, was geht:

* `ansicht` — bestehender Termin mit Schreibrecht: eine REINE Ansicht
  (`baueTerminAnsicht()`), unten „Löschen | Bearbeiten | Schließen“.
* `lesen` — ohne Schreibrecht: dieselbe Ansicht, unten nur „Schließen“.
* `bearbeiten` — nach „Bearbeiten“: das volle Formular, unten „Abbrechen |
  Speichern“. Abbrechen (auch Escape und die Zurück-Taste) schließt das
  Fenster, genau wie Speichern — Hendriks Wunsch vom 26.09.2026. Einen Tag lang
  führte es zurück in die Ansicht.
* `neu` — neuer Termin: das volle Formular, Abbrechen schließt.

**Die Ansicht sieht nach Ansehen aus, nicht nach Bearbeiten** (dritter Anlauf,
ebenfalls 25.09.2026). Am Vormittag ließ sich in ihr noch fast alles direkt
ändern, und eine Knopfreihe wechselte bei der ersten Änderung auf
„Abbrechen | Speichern“. Hendriks Rückmeldung danach: die beiden Fenster
sollen nicht gleich aussehen. Jetzt:

* Titel und Zeiten als Text, kein Feld und kein Picker; der Farbpunkt ist
  nur Anzeige.
* Kein Ganztägig-Schalter. Bei ganztägigen steht „Ganztägig“ unter dem
  Datum; bei eintägigen nur EIN Datum statt zweimal desselben.
* Ort, Wiederholung und Notiz nur, wenn es sie gibt — kein leeres Feld, kein
  „Nicht wiederholen“. Die Wiederholungs-Zeile einer Serie steht da, solange
  die Regel lädt („Wird geladen …“), und verschwindet, falls die Serie doch
  keine hat (`fuelleWdhZeile()`).
* Ort als Link zu Google Maps, Links in der Notiz klickbar (Hendriks Wunsch:
  „die Links sollen genauso bleiben“).

**Farbe wählen: ein Menü unter dem Farbpunkt** (`.kal-farbwahl`), nicht mehr
eine Reihe, die ins Formular klappt. Eine Farbe wählen schließt es, ein Tipp
daneben ebenfalls — in der Einfangphase am Dialog, damit ein Tipp auf den
Hintergrund nicht gleich das ganze Formular zumacht. Escape schließt erst das
Menü.

**Termin-Zeilen wie bei Samsung** (`baueTerminZeile()`): links die Startzeit,
dann ein 4-px-Balken in der Terminfarbe, rechts Titel und „12:15 – 13:15“.
Kein Kasten mehr. Beginnen zwei Termine zur selben Zeit, steht die Zeit nur
beim ersten. **Ganztägige** stehen oben im selben Abschnitt „Termine“ und
tragen statt der Zeit ein Kalender-Symbol (nur beim ersten) — vorher hatten
sie eine eigene Überschrift und eine leere Zeitspalte, Hendrik: „am Anfang
viel Platz“. Gilt in der Karte und in der Tagesliste am Rechner (dieselbe
Funktion). Seit 19.10.2026 haben Ganztägige keine zweite Zeile „Ganztägig“ mehr
(siehe „Ruhigeres Bild“).

**Karussell für Monat und Tag** (`blaettere()`, `gleite()`): Das Raster ist
ein Streifen aus drei Monaten (`#kalRasterBahn` → `.kal-raster-streifen` →
drei `.kal-raster`, `#kalRaster` ist der mittlere), die Tages-Karte ein
Streifen aus drei Karten mit hervorschauenden Nachbarn. Beim Wischen folgt der
Streifen dem Finger 1:1; beim Loslassen gleitet er zum Nachbarn (ab 22 % der
Breite oder einem schnellen Schnipser) oder zurück. Erst NACH dem Gleiten wird
neu gezeichnet, und der Streifen springt im selben Zug auf null — der Nachbar,
der eben hereinglitt, ist dann die Mitte, sichtbar springt nichts. Die Pfeile
‹ › gleiten genauso; ein Tipp auf eine Nachbarkarte blättert dorthin.
Vorher folgte der Inhalt dem Finger gedämpft (35 %) und sprang beim Loslassen
um — Hendrik: „nicht flüssig und etwas kantig“. Die Tagesliste am Rechner hat
keinen Nachbarn und blättert weiter auf die alte Art.

**Die Nachbarkarten sind deckend** (seit dem Abend des 25.09.2026 — vorher
halb durchsichtig, und das Raster schien durch). In Ruhe sind sie abgedunkelt
und zeigen nur ihre Kante, keinen Inhalt. Beim Wischen setzt `setzeStreifen()`
`--anteil` (0 bis 1, wie weit der Streifen gewandert ist): die
hereinkommende Karte hellt auf und blendet ihren Inhalt ein, die abgehende
dunkelt ab. Am Ende des Wischs stimmt damit schon alles, und beim
Neuzeichnen springt nichts. `--gleit-dauer` lässt das im Takt des Gleitens
laufen — beim Zurücksetzen steht sie auf 0, sonst blendete die neue Mitte
sichtbar nach.

Zwei Dinge daran, die man leicht falsch baut:

* **Auf `transitionend` ist kein Verlass** — es bleibt aus, wenn der Streifen
  schon am Ziel steht, bei reduzierter Bewegung oder in einem Tab, der gerade
  nicht zeichnet (etwa im Testbrowser). `gleite()` hat deshalb einen Zeitgeber
  als Netz, und `gleitEnde` schließt eine laufende Bewegung sofort ab, sobald
  ein neuer Finger aufsetzt oder ein zweiter Klick kommt.
* **Die Nachbarmonate brauchen ihre Termine schon beim Hereingleiten.** Der
  Google-Abruf deckt deshalb Vor-, angezeigten und Folgemonat ab
  (`zeitraumDesMonats()`), vorher war es der Monat plus eine Woche Rand. Die
  Untergrenze der Spuren (`spurenVorher`) gilt nur für den mittleren Monat.

Die Lücken zwischen den Nachbarn stehen zweimal: 16 px beim Raster, 12 px bei
den Karten — in `style.css` (`[data-schritt]`) und als `RASTER_LUECKE` /
`KARTEN_LUECKE` in `kalender.js`. Laufen sie auseinander, gleitet der Streifen
ein Stück zu weit oder zu kurz und springt dann.

**iPhone als Homescreen-App: Inhalt 24 px tiefer.** iOS legt dort einen
Unschärfe-Streifen unter die Statusleiste, der ein Stück in die Seite
hineinreicht (Hendriks Screenshot: Dialog-Überschrift verschwommen, Feld
darunter scharf). Abschalten lässt er sich nicht. Alles, was oben klebt,
richtet sich deshalb nach `--oben` statt direkt nach
`env(safe-area-inset-top)`; nur mit `display-mode: standalone` UND
`-webkit-touch-callout` (gibt es nur in iOS-WebKit) kommen 24 px dazu. **Neue
Elemente, die oben kleben, müssen `var(--oben)` nehmen**, sonst landen sie
wieder im Streifen.

**Cache-Version:** In der ersten Runde am 24.09.2026 ist das Hochzählen von
`CACHE_NAME` in `sw.js` vergessen worden (Regel siehe „Offline“). Weil der
Service Worker zuerst übers Netz lädt, kam die neue Fassung trotzdem an; in
der zweiten Runde ist es nachgeholt (v22).

**Was ungeprüft blieb:**

* **Echte Google-Serien.** Lokal gibt es keine Zugangsdaten. Geprüft sind die
  Serien-Wege in `serien.js` gegen ein nachgebautes Google (Node, 12 Fälle:
  anlegen, nur dieser, folgende mit Rest-Anzahl, alle mit Verschiebung, keine
  Wiederholung mehr, ganztägiges UNTIL, löschen in allen drei Varianten), die
  Eingabeprüfung im echten Worker und das Formular gegen nachgebaute
  Antworten. Dass Google einen Einzeltermin per PATCH mit `recurrence` zur
  Serie macht, ist nicht selbst gesehen.
* **Ein echtes Handy.** Die Picker für Datum und Uhrzeit, die Tastatur über dem
  Feld in der Karte und der Wisch liefen gegen nachgebaute Ereignisse im
  Testbrowser.
* **Wie flüssig das Gleiten aussieht** (zweite Runde). Der Testbrowser
  zeichnet keine CSS-Übergänge; geprüft sind Lage der Nachbarn, das 1:1-Folgen,
  Weiterblättern, Zurückfedern, der schnelle Doppelklick und das Aufräumen per
  Zeitgeber — nicht der Eindruck am Finger.
* **Die 24 px am iPhone.** Geprüft ist, dass die Regel eingelesen wird und mit
  dem iPhone-Wert Kopfzeile, Kalender und Dialoge mitrutschen; ob 24 px den
  Unschärfe-Streifen ganz räumen, zeigt erst das Gerät.

### Board | Heute | Kalender (09.10.2026)

Entwurf mit Hendriks Entscheidungen aus drei Runden an einem Tag:
`docs/2026-10-09-heute-spalte.md`. Ausgangspunkt: am Rechner störten ihn das
gequetschte Raster, die Unlesbarkeit bei schmalem Streifen und das Verhältnis
links/rechts (links leer, rechts zu dicht).

**Drei Aufbauten, entschieden allein an der Fensterbreite** (`kalender.js`):

| Breite | Funktion | Aufbau |
| --- | --- | --- |
| ab 1380 px | `istDrei()`: `BREITE_MIN` + `HEUTE_BREITE` + `BOARD_MINDEST` (560 + 300 + 520) | Board, eigene Heute-Spalte, Kalender in voller Höhe |
| ab 1000 px | `istSplit()`: `SPLIT_AB` | Board mit der Tagesansicht oben, Kalender in voller Höhe (iPad quer, kleine Laptops) |
| darunter | — | Handy: Board ODER Kalender; Tagesansicht oben in der ToDo-Übersicht |

**Den gestapelten Streifen gibt es nicht mehr**, mit ihm entfallen sind der
Teilungs-Griff (`#kalGriffTeilung`, `kalTeilung`), die Raster-Untergrenze je
Zeile (`--kal-zeilen`, `--kal-zeile-min`, `rasterMindest`, `teilungMax`), die
Punktreihe in den Zellen und das Kalender-Vollbild (⤢, senkrechter Wisch,
`kalVollbild`, `.kalender.vollbild`). Das Raster hat in jedem Aufbau die volle
Höhe und zeigt ToDos im Klartext; `rasterVoll()` gibt es deshalb auch nicht
mehr. Möglich wurde das durch Hendriks Wahl für 1000–1380 px („wie am iPad“):
sonst wäre der gestapelte Streifen dort die einzige Stelle mit Griff und
Punkten geblieben. Ein alter `kalTeilung`-Wert im Speicher bleibt ungelesen.

**Die Kalenderbreite** ist in beiden Split-Aufbauten `kalBreite()`: der
gemerkte Wert (`kalBreite`), sonst 32 % des Fensters, geklemmt zwischen
`BREITE_MIN` (560) und `breiteMax()` (höchstens 720, und es muss eine
Board-Spalte bleiben: `BOARD_EINSPALTIG` = 250 + 2 × 26 App-Rand + 18 px für
eine feste Scrollleiste). `wendeBreiteAn()` setzt `--kal-breite` im Split
immer, geklemmt und ohne den gemerkten Wert zu überschreiben. `istSplit()`
hängt seitdem nicht mehr an der gemerkten Breite.

**560 px sind gemessen:** Zelle = (Breite − 64) / 7, davon gehen 17 px an
Zellrand, Stapel-Innenabstand, Kante und Textabstand. Bei 560 bleiben 54 px
Text, das ist „HNT Train…“ (neun Zeichen). Der Balkentext hat dafür 3 statt
4 px Innenabstand.

**Heute-Spalte (ab 1380 px): es bleibt EIN Panel.** `#kalenderPanel` wird um
`--heute-breite` breiter und teilt sich per CSS-Grid: links `#kalTagesliste`
über alle Zeilen, rechts ✕-Zeile, Reiterzeile, Kalender- bzw. Fokus-Block.
Öffnen, Schließen und Umschalter bleiben unverändert; 📅/📋 schalten Heute und
Kalender gemeinsam (Hendriks Wahl). `row-gap` ist 0, die Abstände sitzen an den
Zeilen: eine ausgeblendete Reiterzeile ließe sonst eine doppelte Lücke. Der
Breiten-Griff zieht dort nur den Kalender-Teil (`start` zieht `HEUTE_BREITE`
ab). `#kalTagesliste` wird NUR in diesem Aufbau gezeichnet, sonst geleert,
damit eine offene Anlege-Zeile nicht zweimal im Dokument steht.

**Tagesansicht über den ToDos** (`#tagOben`, `zeichneTagOben()`): überall ohne
Heute-Spalte, solange das Board zu sehen ist. Bei offenem Kalender zeigt sie
den dort gewählten Tag, bei zugeklapptem heute. Dann stellt sie
`kalJahr`/`kalMonatNr` auf den heutigen Monat und holt dessen Google-Termine;
das nächste Öffnen springt ohnehin auf heute. Am Rechner ab 1380 px gibt es
sie nicht, auch nicht bei zugeklapptem Kalender (Hendriks Wahl: „Handy und
iPad“). Gezeichnet mit derselben `zeichneTagesliste()`, Abhaken, Überfälliges,
＋ToDo und ＋Termin kommen also mit. **Einklappbar am Kopf** (Klick, Enter,
Leertaste), gemerkt pro Gerät unter `tagObenZu`; zugeklappt bleibt „Datum ·
2 ToDos, 3 Termine“. Hendriks Wahl gegen einen Schalter in den Einstellungen.

Wer sie neu zeichnet: `zeichneKalender()` am Ende, `aktualisiereAuswahl()`,
`setzePanel()` (Auf/Zu auf jedem Weg), `kalenderNeuZeichnen` (bei zugeklapptem
Kalender nur sie) und `pflegeSplit()` bei einem Wechsel des Aufbaus.
**`zeichneAlles()`** (offen: alles, zu: nur sie) ersetzt `zeichneKalender()`
überall, wo die Tagesansicht der Auslöser sein kann: ＋ToDo, Abbrechen,
Termin-Formular auf/zu, Ende von `ladeGoogle()`, Google trennen.

**Ruhig, wenn nichts fällig ist** (10.10.2026): Heute-Spalte und Tagesansicht
oben zeigen dann keinen eigenen ToDo-Abschnitt („ToDos“ + „Nichts fällig.“),
sondern nur das ＋ rechts in der Datumszeile (`ruhig` in
`zeichneTagesliste()`). Einen Tag lang stand dort zusätzlich ein leises
„· nichts fällig“ — in der schmalen Heute-Spalte brach die Zeile damit
dreifach um (Hendrik: „sieht richtig schlecht aus“, Lösung „weglassen“).
**Nicht wieder einbauen.** Aus demselben Grund nennt die Zusammenfassung im
zugeklappten Zustand nur noch, was da ist („· 2 Termine“), ohne „nichts
fällig“ und „keine Termine“. Die Termine bleiben unverändert, mit
Dauer — Hendrik: „Termine sollen so bleiben, nur ToDos nicht“; einzeilige
Termine waren gefragt und sind verworfen. „Fällig“ heißt: ToDos an diesem Tag
oder, am heutigen, Überfälliges. Nicht ruhig ist es in der Tages-Karte am
Handy (dort ist das ＋ an „ToDos“ der Weg zum Anlegen) und solange die
Anlege-Zeile offen ist — ein Tipp aufs ＋ holt den Abschnitt samt Feld
zurück. Zugeklappt entfernt `zeichneTagOben()` das ＋ wieder: es öffnete eine
Zeile, die man nicht sieht. Knöpfe im
Kopf klappen nicht mit (Klick- und Tastatur-Handler steigen bei `button` aus).

**Bei zugeklapptem Kalender steht auch `kalAuswahl` auf heute**
(`zeichneTagOben`): ein Tipp auf einen Termin öffnet ihn mit `kalAuswahl` als
seinem Tag (`baueTerminZeile`), und die stand sonst noch auf dem zuletzt im
Kalender angetippten Tag — die Tagesansicht zeigte heute, der Termin bekam
einen anderen. Gefunden beim Lesen, Folgen (etwa bei „nur dieser Termin“
einer Serie) nicht nachgestellt.

**Falle, gleich mitgebaut:** das Sofort-Zeichnen aus dem Zwischenspeicher in
`ladeGoogle()` ruft über die Tagesansicht wieder `ladeGoogle()`. Deshalb steht
`googleLaedt = true` jetzt VOR diesem Zeichnen, sonst ging dieselbe Anfrage
zweimal hinaus.

**Offline-Schleife behoben:** scheiterte die Google-Anfrage (catch), blieb
`googleGeladen` ungesetzt, und das Neuzeichnen danach rief sofort wieder
`ladeGoogle()`. Nach Code-Lesart ein Kreis aus Anfrage und Zeichnen, solange
offline (vorher bei offenem Kalender, mit der Tagesansicht auch am Handy in der
Übersicht). Jetzt gilt der Monat nach einem Fehlschlag als geladen, ein
`online`-Ereignis setzt das zurück. Gemessen: offline genau eine Anfrage,
Hinweis „Google-Termine gerade nicht erreichbar“, nach `online` neu geladen.
Den alten Kreis selbst habe ich nicht nachgestellt.

**Monatswechsel wählt immer einen Tag** (`zeigeMonat`): im aktuellen Monat
heute, sonst den Ersten (Hendriks Wahl). Vorher wurde der erste Tag mit einem
ToDo gewählt. Google-Termine zählten dabei nicht, und in einem Monat ohne ToDos
blieb der Tagesbereich leer. Am Handy bleibt es bei „heute oder nichts“: neben
dem Raster steht dort keine Tagesliste.

**Schmales Board, umbrechende Kopfzeile:** liegt das Board neben dem Panel
unter `BOARD_SCHMAL` (600 px), setzt `pflegeBreit()` `html.board-schmal`, und
die Kopfzeile bricht um wie am Handy, nur bei offenem Kalender. Eine
Container-Abfrage auf `.app` wäre eleganter, machte `.app` aber je nach Browser
zum Bezugsrahmen für `position: fixed` darin.

**Getönte Balken.** `kalender.js` setzt nur `--balken-farbe`; Grund
(`color-mix` 22 % mit `--row`), Schrift (40 % mit `--text`) und die 3-px-Kante
links macht das CSS. Die Kante sitzt nur am Anfang eines Termins. Gemessen:
alle 22 Google-Farben (neue und alte Palette) erreichen mindestens 4,67 : 1.
**Darkmode mit eigener Mischung:** Grund 24 % auf `--bg`, Schrift 60 % mit Weiß,
die Farbe steckt also in der Schrift (Hendriks Wahl gegen „satt“ und
„kräftiger getönt“; die erste Mischung machte Gelb und Orange braun).
Mindestens 4,84 : 1; mit 72 % fielen dunkles Rot und Lila auf 3,9. **Falle:**
die Darkmode-Regel braucht `:not(.kal-balken-luecke)`, sonst malt sie graue
Kästchen in leere Tage. `kontrastFarbe()` ist entfallen; die Marke im
Quellen-Filter bleibt satt.

**Bereichs-Spalten: Höhe nach Inhalt.** Einen halben Tag lang reichten die
Spalten bis zum unteren Fensterrand. Hendrik fand das „etwas komisch“, es ist
zurückgebaut, **nicht wieder vorschlagen**.

**Bereiche rücken nach oben (18.10.2026).** Das Board ist kein `flex-wrap` mehr,
sondern eine Reihe senkrechter Streifen (`.board-spalte`); `ordneBereiche()` in
`app.js` legt jeden Bereich der Reihe nach in den gerade kürzesten Streifen.
Anlass: Hendrik störte der Leerraum unter kurzen Bereichen (jede Reihe war so
hoch wie ihr höchster, bei ihm stand „Test ToDo“ neben dem langen „Projekte“)
und drei Bereiche nebeneinander neben dem Kalender. Masonry, das er am 09.10.
verworfen hatte, hat er jetzt selbst gewählt (gefragt mit ASCII-Vorschau an
seinen echten Einträgen; die Alternativen „Ohne Bereich“ als Streifen oben und
„lange ToDos kürzen“ hat er nicht genommen).
- **Anzahl der Streifen** allein aus der Breite des Boards (`spaltenAnzahl()`):
  Mindestbreite 340 px (`BEREICH_MINBREITE`), aber mindestens zwei, solange
  zweimal 280 px passen (so war es vorher). Am Rechner mit offenem Kalender
  (1920 px, Board rund 950 px) sind das zwei Streifen statt drei. Mehr Streifen
  als Bereiche gibt es nie.
- **Messen:** erst alle Bereiche in den ersten Streifen (alle Streifen sind
  gleich breit, `flex: 1 1 0`), Höhen lesen, dann umhängen. Aufgerufen am Ende
  von `render()` und vom `ResizeObserver` am Board (120 ms Verzögerung), wenn
  sich die Streifenzahl ändert oder die Breite um 40 px. Kleinere Schwankungen
  (eine Bildlaufleiste kommt oder geht) legen nichts neu aus.
- **Die Lesereihenfolge steht in `bereichsReihenfolge`**, nicht im DOM: der ist
  nach dem Verteilen nach Streifen sortiert.
- **Preis:** Ein Bereich kann beim Neuzeichnen den Streifen wechseln, wenn sich
  Höhen ändern (ToDo abhaken, Bereich wächst oder schrumpft). Ein neuer Bereich
  landet im kürzesten Streifen, nicht „links in der nächsten Reihe“.
- **Bereich ziehen:** `einfuegeStelle()` bestimmt, vor welchem Bereich der
  gezogene landet (Streifen unter dem Zeiger, darin der erste Bereich, dessen
  Mitte unter dem Zeiger liegt; steht der Zeiger auf dem gezogenen selbst,
  passiert nichts). Das Board legt dabei live neu aus, die Vorschau ist also das
  Ergebnis. Gespeichert wird die Lesereihenfolge; in welchem Streifen der
  Bereich landet, entscheidet die Anordnung. „Ohne Bereich“ bleibt vorne.
- **Falle beim Testen:** im Claude-Browser feuert der `ResizeObserver`
  verzögert (nach rund 1,5 s); `pruefeAuslegung()` direkt aufrufen, wenn nichts
  passiert. Das Ziehen ist nur mit nachgebauten Drag-Ereignissen geprüft, nicht
  mit echter Maus.
- **iPhone sprang nach oben (behoben 09.11.2026).** `render()` hängte die
  Bereiche zuerst lose ins Board, und `ordneBereiche()` las gleich darauf
  `board.clientWidth`. Der Browser rechnet dafür die Seite durch, und lose
  standen die Bereiche **nebeneinander** (`.board` ist eine Flex-Zeile): Die
  Seite war kurz 1400 statt 2400 px hoch, die Scrollposition wurde darauf
  gekappt. Chrome holt sie danach zurück, Safari (iPhone, Homescreen-App) nicht.
  Jedes Neuzeichnen sprang dort nach oben: Bearbeiten öffnen, OK/Abbrechen,
  Abhaken, Bereich antippen. Seitdem kommen die Bereiche zuerst in einen
  vorläufigen `.board-spalte`-Streifen, untereinander ist die Seite nie
  niedriger als danach. **Regel:** Zwischen `board.innerHTML = ""` und dem
  fertigen Board nichts messen, solange die Seite niedriger ist als vorher.
  Prüfen lässt sich das am Rechner trotzdem: Mitten in `render()` steht
  `window.scrollY` kurz auf dem gekappten Wert (gemessen über eingehängte
  Getter für `clientWidth` & Co.), am Ende aber wieder richtig. Deshalb nach
  dem gekappten Zwischenwert suchen, nicht nach dem Endwert.

**Bereichsfarben: zwölf zur Wahl (18.10.2026).** Zu Blau, Türkis, Grün, Lila,
Pink und Grau kamen Himmelblau, Limette, Braun, Magenta, Indigo und Anthrazit.
**Rot, Orange und Gelb fehlen mit Absicht:** sie bedeuten am ToDo „dringend“
und „hat Termin“, ein Bereich in genau dieser Farbe wäre doppeldeutig (Hendrik
hat gefragt und für „bleiben frei“ entschieden). Eine neue Farbe braucht sechs
Stellen: `FARBEN` in `app.js`, `FARBEN_ERLAUBT` in `functions/api/todos.js` (der
Server lehnt alles andere mit 400 ab), je einen hellen und dunklen Wert als
`--farbe-…` und die Regeln `.column[data-farbe]`, `.farbe-punkt`, `.farbe-swatch`
und `.kal-punkt` in `style.css`. Die Auswahl (`.farbe-popup`) ist 208 px breit:
sieben Punkte je Reihe, bei zwölf Farben plus „Keine“ zwei Reihen. Im
Dunkelmodus stand Indigo erst zu nah an Blau, er hat jetzt `#595dcc`.

**Monatswahl beim Kalender (18.10.2026).** Wo der Kalender als Spalte rechts
steht (`html.kal-split`), geht die Monatswahl (`#kalWahl`) über dieser Spalte
auf, direkt unter dem Monatsnamen, statt mittig auf dem Bildschirm: Hendrik
musste mit der Maus quer durchs Fenster. Technisch nur `padding` am Overlay
(`calc(100% - var(--kal-breite))` links, 84 px oben); der Hintergrund bleibt
ganzflächig abgedunkelt. Am Handy und unter 1000 px bleibt sie mittig. Tag-Karte
und Rückfrage sitzen weiter mittig, die hat Hendrik nicht genannt.

**Termin-Fenster sitzt oben fest (18.10.2026).** `#kalTerminPopup` (neu, ansehen,
bearbeiten und die Wiederholungs-Seite sind ein Kasten) hat am Rechner
`align-items: flex-start` und `padding-top: 8vh`, wie die Einstellungen. Mittig
sprang die Oberkante bei „Bearbeiten“, Ganztägig, Farbwahl und Wiederholung. Die
Regel steht in `@media (min-width: 561px)`: am Handy ist das Fenster Vollbild
(`.kal-popup-voll`), und die ID-Regel würde dessen `padding: 0` sonst schlagen.
Die Höhe braucht keine eigene Zeile, `max-height: 100%` von `.kal-popup-box` reicht
dann bis 20 px vor den unteren Rand.

**Ruhigeres Bild (19.10.2026).** Hendrik wollte Board, Heute-Spalte und Kalender
übersichtlicher, bei gleichem Inhalt. Er hat aus Vorschauen an seinen echten
Einträgen gewählt:

- **Serientermine im Raster leiser.** `kalender.js` setzt an Balken mit
  `termin.serieId` die Klasse `serie`. `.kal-balken.serie` hat keine Fläche und
  keine Kante (der 3-px-Rand bleibt durchsichtig, damit der Text bündig mit den
  Chips steht), Schrift 500 statt 600, Farbe unverändert. Einzeltermine bleiben
  Chips. Tagesliste, Tages-Karte und Termin-Fenster sind unverändert. Wer die Kante
  zurückhaben will: `border-left-color` aus der Serie-Regel nehmen. Verworfen:
  tägliche Serien ganz aus dem Raster nehmen.
  **Ausnahme seit 19.10.2026 (Hendrik): rote Serien bleiben volle Chips.** `istRot()`
  in `kalender.js` prüft `colorId === "11"` (Tomate) oder den Hexwert `#d50000` /
  `#dc2127`; nur dann entfällt die Klasse `serie`. Mandarine und Flamingo zählen nicht
  als Rot. (`istRot()` gibt es nicht mehr, der Rest `ROT_HEX` ist seit 31.12.2026 weg.)
- **Bereichsfarbe als Farbton statt Streifen.** `.column[data-farbe="…"]` setzt
  `--col-ton` (11 % Farbe in `--col-bg`, im Dunkelmodus 15 %, über `--ton-anteil`),
  `.column` nimmt `var(--col-ton, var(--col-bg))`. Das ist Absicht und kein
  `background` an der Farbregel: `.column.drop-target` behält so seine Fläche. Der
  Ampel-Streifen an den Karten ist seitdem der einzige Streifen am linken Rand.
- **Heute-Spalte.** Das „heute“ an „Gewohnheiten“ entfällt, wenn die Spalte darüber
  heute zeigt (`setzeGewohnheitenChip()` setzt `tag-ist-heute` an `#fokHeute`, aus
  `zeichneHeuteSpalte` und `aktualisiereAuswahl`). Bei einem anderen gewählten Tag
  bleibt es, weil die Gewohnheiten immer für heute gelten. Die Kachel am Tablet und
  Handy (`#fokOben`) blieb beim „heute“ unverändert.
- **Stift an den Gewohnheiten: weg (Nachrunde am selben Tag).** Erst nur beim
  Darüberfahren sichtbar, dann wollte Hendrik ihn ganz weg: Bearbeiten geht in den
  Einstellungen (`gewohnheiten.js`, `gewOeffneDialog`). Entfernt sind `fokStift()`
  in `fokus.js`, `window.gewOeffneBearbeiten` in `gewohnheiten-dialoge.js` und alle
  `.fok-stift`-Regeln, auch in der Kachel am Tablet und Handy, weil dort dieselbe
  Karte gezeichnet wird.
- **Karten im Farbbereich lassen den Farbton durchscheinen** (Hendrik: „bei Schule
  sieht man die Farbe kaum, eher viel weiß“). `.column[data-farbe] .todo` mischt
  `--row` zu `--karte-deckkraft` (55 %) mit `--col-ton` zu einer deckenden Farbe
  (`--karte-grund`), keine echte Transparenz: der Schleier der Hover-Knöpfe
  (`.actions`) braucht dieselbe deckende Farbe, sonst stünde dort ein hellerer
  Fleck. Erledigte Karten (`.is-done`) bleiben durchsichtig, ihr Schleier nimmt
  jetzt ebenfalls `--col-ton` (nach dem Farbton-Umbau stand dort noch das Grau).
  Bereiche ohne Farbe haben weiter weiße Karten. Regler: `--karte-deckkraft`
  (70 % wirkte kaum, 55 % deutlich, aber noch als Karte lesbar).
- **Ganztägige Termine einzeilig.** In `baueTerminZeile()` entfällt die zweite
  Zeile „Ganztägig“: das Kalender-Symbol in der Zeitspalte sagt es schon, und bei
  zwei Terminen standen vorher zwei Zeilen mit demselben Wort (37 statt 57 px je
  Zeile). Ein fremder Kalender steht weiter darunter, Termine mit Uhrzeit sind
  unverändert („12:15 – 13:15“ bleibt, das hatte Hendrik am 10.10. so entschieden).
  Für Screenreader trägt die Zeile ein `aria-label` („Titel, ganztägig“). Gilt
  überall, wo `baueTerminZeile()` läuft: Heute-Spalte, Tagesansicht oben, Tages-Karte.
- **Falle beim Testen:** `testdaten-lokal.js` braucht eine `serieId` an den Terminen
  für die Serien (steht jetzt drin). Nach jedem Neuladen den Stil
  `*{transition:none}` neu einhängen, sonst fotografiert man Zwischenfarben (ein
  grauer Schleier über allem). Scharfe Bilder gibt es nur bei schmalem Fenster
  (560 px); bei 1600 × 900 zeigt der Screenshot nur einen Ausschnitt. sw.js v48.

**Ungeprüft:** echtes iPad und echtes Handy (nachgestellt mit 1180 × 820 bzw.
375 × 812 im Testbrowser), echte Google-Termine (nachgebaute Antwort aus der
lokalen Testhilfe `testdaten-lokal.js`, nicht im Repo), der Zug am
Breiten-Griff mit der Maus.

### Nachbartage und Monatswechsel am Rechner (19.10.2026)

- **Randtage statt Leerzellen.** `fuelleRaster()` füllt die Zellen vor dem Ersten und
  nach dem Letzten mit den Tagen der Nachbarmonate (Klasse `nachbar`, `data-nachbar`
  = -1/+1). Es kommt keine Zeile dazu: ein Monat, der in vier Zeilen passt, bleibt
  bei vier. Die Randtage tragen Termine und ToDos wie jeder andere Tag, nur mit
  `opacity: .45` auf Zahl, Balken und ToDo-Liste (nicht auf der Zelle: Rahmen und
  Heute-Ring bleiben). Vorher blieben sie bewusst leer, weil ein Tag ohne Einträge
  „frei“ aussieht – das stimmt jetzt, weil `zeitraumDesMonats()` eine Woche mehr
  Rand holt (die Randtage des Vor- und Folgemonats liegen noch einen Monat weiter
  draußen).
- **Spuren je Woche** zählen die Randtage mit: die Zeile über dem Monatswechsel
  steht in beiden Monaten da und muss gleich hoch sein. Mehrtägige Balken reißen an
  der Grenze Randtage/Monat ab und beginnen neu (`weiter-rechts`/`weiter-links`),
  sonst wäre der Teil über den Tagen des Monats auch blass.
- **Tipp auf einen Randtag** blättert in dessen Monat und wählt den Tag
  (`blaettere("monat", schritt, tag)` → `zeigeMonat(…, tag)`); am Handy öffnet sich
  dabei wie bei jedem Tipp die Tages-Karte. Verworfen: Tag öffnen, Monat bleibt.
- **Mausrad** über Kopf und Raster (`#kalOben`, nicht über der Tagesliste, nicht über
  dem Quellen-Menü, nicht mit Strg): nach unten = nächster Monat. Aufsummiert bis
  `RAD_SCHWELLE` (50 px; ein Rasten sind ~100), danach `RAD_SPERRE` (380 ms) Ruhe,
  damit das Trackpad mit seiner Trägheit nicht fünf Monate auf einmal blättert.
- **Pfeil links/rechts** blättert den Monat, außer in Eingabefeldern, am Ziehgriff
  (hat eigene Pfeiltasten), mit Modifikator oder wenn irgendein Fenster offen ist
  (`ebeneOffen()`, dieselben Ebenen wie `darfGeste()`).
- **Pfeile ‹ ›** im Kopf am Rechner größer (`@media (hover: hover)`), am Handy
  unverändert. sw.js v54.
- **Geprüft** lokal mit `testdaten-lokal.js` (plus Termine über der Monatsgrenze): Raster
  Okt/Feb/Dez/Jan/Aug (4 bis 6 Zeilen), Rad, Tasten, Tipp auf Randtage am Rechner und
  bei 390 px. **Ungeprüft:** echtes Mausrad und Trackpad (nur nachgebaute
  `WheelEvent`), echte Google-Termine.

## Google Kalender

Verknüpftes Google-Konto je Nutzer, liest und schreibt **nur den Hauptkalender**
(bis 18.10.2026 `calendar.readonly`, bis 21.12.2026 `calendar.calendarlist.readonly` und `calendar.events`, jetzt `calendar.calendarlist.readonly` und `calendar.events.owned`, siehe unten). Die Termine erscheinen im Kalender-Panel neben
den ToDos; geschrieben wird bei Google nur, was der Nutzer im Kalender der
App selbst auslöst. Serverteil in `functions/api/google/` plus
`functions/_lib/google.js`, Anzeige in `kalender.js`.

**Ablauf.** OAuth 2.0 Authorization Code, komplett serverseitig: Der
Verbinden-Knopf verlässt die Seite Richtung Google (`/api/google/start`,
302 — ein `fetch` könnte den Zustimmungsdialog nicht anzeigen), Google leitet
auf `/api/google/callback` zurück, der tauscht den Code gegen Tokens. Der
geheime Client-Schlüssel bleibt im Worker, **der Browser sieht nie ein
Google-Token** — er fragt immer nur unsere eigenen Endpunkte. Ein
Zufallswert (`state`) geht gleichzeitig an Google und in ein kurzlebiges
Cookie; nur wer beides vorweist, kommt durch.

**Der Verbinden-Knopf steht an zwei Stellen** (Hendrik am 18.10.2026): in den
Einstellungen (`#googleVerbinden`, app.js) und direkt im Tag - unter „Kein
Google-Kalender verbunden." in der Heute-Spalte, in der Kachel „heute" und in der
Tages-Karte (`baueGoogleVerbinden()` in `kalender.js`, `.kal-google-verbinden`).
Beide tun dasselbe (`location.href = "/api/google/start"`). Der im Tag erscheint nur,
wenn `googleZustand.moeglich` stimmt (Zugangsdaten im Pages-Projekt hinterlegt,
sonst liefe er in einen Fehler) und nur im bedienbaren Tag, nicht in den
Nachbarkarten der Tages-Karte. Lokal führt er mit der Test-Client-ID zu Googles
Fehlerseite „invalid_client" - das ist erwartet, der Weg bis dahin ist der richtige.

**Warum nicht der Browser-Weg.** Google Identity Services im Frontend käme
ohne Client-Schlüssel und ohne Datenbank aus, gibt aber kein Refresh-Token
heraus: nach spätestens einer Stunde bzw. bei jedem neuen Besuch müsste man
erneut zustimmen. Für eine PWA, die man aus dem Homescreen startet, ist das
zu wenig.

**Falle: Status „Testing" killt die Verknüpfung wöchentlich.** Solange die
App in der Google Cloud Console nicht auf **„In Produktion"** steht,
verfallen Refresh-Tokens nach 7 Tagen — die Verbindung bricht dann ohne
erkennbaren Grund immer wieder ab. „In Produktion" heißt NICHT
verifiziert: ohne Google-Prüfung bleibt es bei der einmaligen Warnung
„Google hat diese App nicht verifiziert" und höchstens 100 verknüpften
Konten, aber die Tokens halten.

**Falle: ohne `prompt=consent` kommt beim ZWEITEN Mal kein Refresh-Token.**
Google gibt es nur bei der ersten Zustimmung eines Kontos heraus, wenn man
nicht ausdrücklich erneut fragt. `callback.js` bricht deshalb hart ab, wenn
kein `refresh_token` dabei ist, statt eine Verbindung anzubieten, die morgen
tot ist.

**Verifizierung bei Google (vorbereitet am 18.10.2026).** Hendrik hat sich im August
dagegen entschieden und am 18.10. umentschieden, weil die App inzwischen mehrere Konten
hat und die Warnung die Adresse des Betreibers zeigt. Vorbereitet und live: die
Datenschutzerklärung `datenschutz.html` (Adresse `/datenschutz`, deutsch mit englischer
Zusammenfassung und dem Limited-Use-Satz), der Link dorthin auf der Anmeldemaske
(`.lock-fuss`) und ganz unten in den Einstellungen (`.ein-rechtsfuss`; bis zum
18.10.2026 stand er stattdessen am Listenende, Hendriks Wunsch), und die
**schmalere Berechtigung**:
`calendar.calendarlist.readonly` statt `calendar.readonly` (Kalenderliste und Farbpalette),
dazu `calendar.events.owned` für Termine (seit 21.12.2026; vorher `calendar.events`, siehe „Scope verengt“). Gegen die Berechtigungslisten der Google-Methoden
geprüft, **nicht** gegen ein echtes Konto durchgespielt. Die Schritte für Hendrik, die
englischen Begründungen und das Video-Drehbuch stehen in `ToDo/Google-Verifizierung.md`
(außerhalb des Repos, weil `web/` komplett öffentlich ausgeliefert wird). Kein Impressum:
Hendrik will seine Anschrift nicht veröffentlichen.
**Teilweise erteilte Berechtigungen (18.10.2026):** Googles Dialog hat ein Häkchen je Berechtigung, bei nicht
verifizierten Apps stehen sie zunächst alle leer. `callback.js` prüft deshalb mit `kalenderRechteVollstaendig()`,
ob Kalenderliste UND Termine erteilt wurden; sonst wird nichts gespeichert, der Zugriff bei Google gleich
widerrufen und die App zeigt `?google=unvollstaendig`. Vorher hätte ein fehlendes Häkchen die Verbindung beim
ersten Abruf als „getrennt“ gelöscht, ohne Erklärung. Google verlangt diesen Umgang mit Teil-Zustimmung.

**Einrichtung (einmalig, in der Google Cloud Console).** Projekt anlegen →
Calendar API aktivieren → OAuth-Zustimmungsbildschirm (Extern, Bereiche
`openid`, `email`, `calendar.calendarlist.readonly`, `calendar.events.owned`) → Status „In Produktion" →
Anmeldedaten → OAuth-Client-ID (Webanwendung) mit den Weiterleitungs-URIs
`https://todo.it-wolf.org/api/google/callback` und
`http://localhost:8790/api/google/callback`. Client-ID und -Schlüssel dann als
`GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` ins Pages-Projekt — **danach ein
leerer Commit**, sonst greifen neue Umgebungsvariablen nicht (siehe
Abschnitt Benachrichtigungen). Fehlen die Variablen, meldet
`/api/google/status` `moeglich:false` und der ganze Abschnitt bleibt in den
Einstellungen unsichtbar, statt in einen Fehler zu laufen.

**Datenbank.** Eine Zeile je Nutzer in `google_konten` (`migration-google.sql`,
rein additiv). `zugriff_token`/`zugriff_bis` sind nur ein Zwischenspeicher für
das einstündige Zugriffs-Token — ohne ihn kostete jeder Termin-Abruf einen
zusätzlichen Umtausch bei Google. Tokens liegen im Klartext: ein Schlüssel auf
demselben Server würde nur Sicherheit vortäuschen. Das Konto hängt per
`ON DELETE CASCADE` am Nutzer, eine Kontolöschung räumt es also mit weg.

**Nur der Hauptkalender.** `termine.js` filtert die Kalenderliste auf
`primary`; abonnierte Kalender (Kalenderwochen, Feiertage, Geburtstage)
tauchen weder als Umschalter noch als Balken auf. Über den `primary`-Schalter
statt über Namensmuster: eine Erkennung an der Beschriftung bräche, sobald so
ein Kalender anders heißt. Ausschlaggebend war ein abonnierter
Kalenderwochen-Kalender, der quer durch jede Woche einen Balken zog.

**Name statt E-Mail-Adresse.** Google gibt für den Hauptkalender die
E-Mail-Adresse als Bezeichnung heraus, einen Anzeigenamen liefert die
Kalender-Schnittstelle nicht mit. `kalenderName()` setzt deshalb den Namen aus
dem ToDo-Konto (`eigenerName`) ein. Der echte Google-Anzeigename bräuchte die
zusätzliche `profile`-Berechtigung und ein erneutes Verknüpfen — bewusst nicht
gemacht. In den Einstellungen steht weiterhin die Adresse („verbunden als …"),
dort beantwortet sie die Frage, WELCHES Konto hängt dran.

**Termine.** `/api/google/termine?von=&bis=&kalender=` liefert immer die
Kalenderliste (für die Umschalter) und die Termine der angefragten Kalender;
ohne `kalender`-Parameter nur den Hauptkalender. Der Server fragt
ausschließlich Kalender-IDs ab, die er selbst gerade in der Kalenderliste
gesehen hat — eine ungeprüft durchgereichte ID wäre eine fremdgesteuerte
Anfrage mit unserem Token. `singleEvents=true` lässt GOOGLE die Serientermine
auflösen; RRULE, Ausnahmen und Zeitzonen rechnet die App nicht selbst nach.
Höchstens 8 Kalender gleichzeitig (`MAX_KALENDER`).

**Fehler antworten mit 200.** Ist Google nicht erreichbar, kommt
`{fehler:true}` statt eines Statuscodes zurück, und das Panel schreibt eine
Zeile „Google-Termine gerade nicht erreichbar" unter die ToDos — die bleiben
sichtbar. Nur bei `invalid_grant` (Zugriff bei Google widerrufen) löscht der
Endpunkt die Zeile und meldet `getrennt`, damit die App wieder „verbinden"
anbietet statt endlos in denselben Fehler zu laufen.

**Der letzte Terminstand liegt im Browser** (seit 20.08.2026,
`kalTermineSpeicher`). Beim Öffnen zeichnete der Kalender früher erst nur die
ToDos; trafen die Termine ein, bekamen die Wochen ihre Balkenspuren und der
ganze Streifen sprang. Jetzt wird der gemerkte Stand **sofort** gezeichnet und
die Anfrage an Google ersetzt ihn still. Der Preis, bewusst in Kauf genommen:
einen Sekundenbruchteil lang steht ein minimal veralteter Stand da.

**Der Schlüssel trägt die Kontoadresse**, den Monatsanfang und die abgefragten
Kalender-IDs. Die Adresse ist die zweite Absicherung neben dem Löschen:
meldet sich am selben Browser jemand anderes an, greift dessen Schlüssel gar
nicht erst auf fremde Termine zu. app.js verschachtelt seinen eigenen
Zwischenspeicher aus demselben Grund pro Konto.

**Sechs Einträge, nicht drei.** Der erste Abruf eines Monats geht OHNE
`kalender`-Parameter raus — die Kalenderliste kennt die App zu dem Zeitpunkt
noch nicht —, der zweite mit. Pro Monat entstehen also zwei Einträge, und ein
Deckel von drei hätte kaum anderthalb Monate behalten. Beide sind nützlich: aus
dem ersten holt der Speicherzweig die Kalenderliste, damit der nächste Abruf
gezielt fragt.

**Geleert wird an drei Stellen**, sonst zeigt der Kalender Termine, die dort
nicht mehr hingehören: beim Abmelden (`logout()` in `app.js` — der Neustart
wirft nur den Arbeitsspeicher weg, nicht den `localStorage`), beim Trennen
(`kalenderGoogleVergessen`) und wenn die Antwort `verbunden:false` meldet.

**`moeglich` und `schreiben` kommen NICHT aus dem Speicher.** Ob geschrieben
werden darf, entscheidet der Server; ein gemerktes `schreiben:true` böte ein
＋ an, das in einen 403 liefe.

**Bei `fehler:true` bleiben die vorhandenen Termine stehen** und es wird nichts
geschrieben. Beides gehört zusammen: Ohne das Stehenlassen holte der
Zwischenspeicher den Stand herauf und die Fehlerantwort räumte ihn im selben
Atemzug wieder weg — genau das Springen, gegen das er gebaut ist. Und eine
Fehlermeldung ist kein Terminstand, taugt also auch nicht zum Merken.

**Das Raster fällt beim Nachladen nicht mehr flach zusammen.** `spurenVorher`
hält die Spurenzahl je Woche vom letzten Zeichnen; solange für den Monat noch
keine frische Antwort da ist (`googleLaedt || !googleGeladen`), gilt sie als
Untergrenze. **Nicht nur während `googleLaedt`**: das erste Zeichnen passiert
VOR der Anfrage, und genau dort fällt das Raster sonst zusammen, um beim
Eintreffen der Termine wieder aufzugehen.

`spurenVorherMonat` hält fest, für welchen Monat die Zahlen gelten — ein
anderer Monat hat andere Wochen, dessen Spurenzahl wäre geraten. Geprüft wird
das in `zeichneRaster()` selbst und nicht an den drei Stellen, die den Monat
setzen: eine Stelle kann man nicht vergessen, drei schon.

`kalenderGoogleVergessen` leert `spurenVorher` mit. Sonst hielte die Untergrenze
das Raster auf der Höhe von Terminen, die es nach dem Trennen gar nicht mehr
gibt.

**Anzeige.** Seit 13.08.2026 stehen im Tagesbereich die **ToDos zuerst** und
die Termine darunter. Der Streifen beantwortet zuerst „was muss ich heute
tun" — und die Termin-Überschrift samt ihrer Leerzeile („Kein Google-Kalender
verbunden.") schob diese Antwort vorher bei jedem Öffnen nach unten aus dem
Blick.

**Ganztägige Termine stehen vor den zeitgebundenen**: sie rahmen den Tag,
statt in ihm zu liegen. Innerhalb der zeitgebundenen bleibt es chronologisch.
Vom 13.08. bis 25.09.2026 hatten sie einen eigenen Abschnitt „Ganztägig“;
seitdem stehen beide in EINEM Abschnitt „Termine“, die ganztägigen mit
Kalender-Symbol in der Zeitspalte (siehe „Samsung-Umbau“).

**Der Termin-Abschnitt steht immer da**, mit ＋, und ohne Termine mit der
erklärenden Leerzeile. Für die ToDos gilt dasselbe: ihr Abschnitt bleibt
auch leer stehen („Nichts fällig."), weil das die eigentliche Frage des
Streifens beantwortet.

**Die Zeilen sind bewusst knapp bemessen** (seit 13.08.2026): `.kal-eintrag`
hat 7 px Innenabstand statt 9, die Liste 5 px zwischen den Zeilen statt 6.
Zusammen rund 30 px bei acht Zeilen. **Weiter runter geht es nicht** — eine
einzeilige Zeile misst so noch 35 px, und darunter trifft man sie am Handy
nicht mehr zuverlässig.

**Die Abschnitte trennen sich sichtbar** (seit 21.08.2026, `.kal-gruppe`):
Linie darüber, Symbol davor (⚠️ / ☑️ / 📅) und die volle Textfarbe statt Grau.
Hendriks Beobachtung am Handy war, dass ToDos und Termine „nicht übersichtlich
getrennt" seien — und tatsächlich sahen beide Überschriften bis dahin gleich
aus: dieselbe kleine graue Kapitälchen-Zeile, die man lesen musste, um zu
wissen, wo man gerade ist. Das Symbol steht in einem eigenen `<span>`
(`.kal-gruppe-symbol`) mit eigener Größe und ohne Sperrsatz — es ist ein Bild,
kein Buchstabe — und trägt `aria-hidden`, weil die Beschriftung daneben schon
alles sagt.

Der Preis sind rund **7 px je Abschnitt** (Linie plus Abstand). Der erste
Abschnitt bekommt keine Linie: darüber steht schon der Tagestitel, und zwei
Trenner in drei Zeilen sind einer zu viel. Dafür gibt es ZWEI Regeln —
`.kal-gruppe:first-child` und `.kal-liste-kopf + .kal-gruppe`. Die zweite ist
die, die im Normalfall greift (vor dem ersten Kopf steht das `h3` mit dem
Datum); die erste fängt den Fall ohne Tagestitel ab.

**Zellen: Zahl oben, Rest darunter.** `justify-content: flex-start` statt
`center` — sonst wandert die Tageszahl je nach Anzahl der Balken auf und ab und
steht in einer Zeile nicht mehr auf gleicher Höhe. Radius 4 px (vorher 9): im
Vergleich mit Googles Monatsansicht wirkte das Raster zu stark abgerundet.

**Das Raster gibt nach, wenn der Tagesbereich Platz braucht** (seit
13.08.2026). Die Zellen tragen deshalb KEINE `min-height` mehr — die
Zeilenhöhe kommt aus dem Raster selbst:

* `flex: 1 1 auto` — das Raster füllt seinen Block (`.kal-oben`), statt eine
  eigene Wunschhöhe zu behaupten. Es hatte einmal `height: calc(--kal-zeilen *
  58px + …)`; damit war der Kalender-Teil 50 px höher als der Fokus-Teil, weil
  Kopf und Wochentage noch dazukamen. Die 58 px waren ohnehin als UNTERgrenze
  für die Optik gedacht (neben Googles Monatsansicht wirkte weniger gestaucht),
  nicht als Deckel — ein Monat mit vier Rasterzeilen bekommt jetzt höhere
  Zellen statt einer Lücke darunter.
* `--kal-zeilen` setzt `zeichneRaster()` beim Zeichnen (4 bis 6 Wochen) — nur
  noch für die Untergrenze.
* `min-height` mit 36 px je Zeile ist eben diese **Untergrenze**: darunter
  passen Tageszahl (20 px) und Punktreihe (bis 29 px) nicht mehr übereinander.
* `grid-auto-rows: minmax(0, 1fr)` verteilt die Blockhöhe auf die Zeilen. Ohne
  das blieben sie auf ihrer Inhaltshöhe stehen.

**Der Auslöser sitzt aber woanders** — an `.kal-liste`: ohne deren
`min-height` bekäme die Tagesliste nur den Rest, der nach dem Raster übrig
bleibt, und das Raster hätte keinen Grund nachzugeben. Erst die Mindesthöhe
macht den Platz knapp. Sie gilt ab 780 px Fensterhöhe (`min(360px, 44vh)`);
darunter reichen beide Mindestmaße zusammen nicht mehr, und ein scrollender
Tagesbereich ist besser als ein Raster, das aus dem Panel läuft.

**Entfallen am 09.10.2026, siehe „Board | Heute | Kalender“.** **Die Aufteilung ließ sich ziehen** (seit 20.08.2026): ein waagerechter Griff
zwischen Tagesliste und unterem Teil (`#kalGriffTeilung`), gemerkt unter
`kalTeilung` als Höhe der Tagesliste in Pixeln. Ohne gezogenen Wert bleibt
alles beim oben Beschriebenen samt der Grenze bei 780 px; mit gezogenem Wert
greift `html.kal-eigene-teilung`, und die Liste bekommt eine feste Höhe. Was
nicht hineinpasst, scrollt in seinem Bereich.

`flex: none` ist dabei Pflicht: mit dem sonst geltenden `flex: 1` dehnte sich
die Liste über die eingestellte Höhe hinaus, und der Griff hätte gar keine
Wirkung.

**Der Griff statt „Liste schrumpft auf ihren Inhalt".** Die naheliegende
Alternative wäre gewesen, die Tagesliste nur so hoch zu machen, wie sie
Inhalt hat — dann gäbe es den Leerraum gar nicht. Sie ist verworfen, weil das
Raster damit bei jedem Tageswechsel auf und ab würde: ein leerer Tag höbe es
an, ein voller drückte es herunter. Genau dieses Wandern war einer der
Gründe, den Streifen überhaupt anzufassen.

**`teilungMax()` rechnet ab der OBERKANTE der Liste**, nicht ab der Panelhöhe.
Über der Liste stehen noch Kopfzeile und Umschalter; wer die mitzählt, lässt
den Griff das Raster unter seine Mindesthöhe drücken (gemessen: 226 px statt
300 px für `#kalOben`). `rasterMindest()` ist dabei die Höhe des ganzen oberen
Blocks — 36 px je Rasterzeile plus 84 px für Monatskopf und Wochentage.

**Falle: der gemerkte Wert darf beim Klemmen nicht zurückgeschrieben werden.**
`wendeTeilungAn()` klemmt nur für die Anzeige und fasst `localStorage` nicht
an. Sonst wäre eine am großen Bildschirm eingestellte Aufteilung nach
einmaligem Öffnen auf einem niedrigen Fenster dauerhaft verloren. Aufgerufen
wird die Funktion an drei Stellen: beim Laden, in `pflegeSplit()` (die
Fensterhöhe ändert die Grenze) und am Ende von `zeichneKalender()` (ein
anderer Monat kann eine Rasterzeile mehr haben).

**Im Vollbild gibt es den Griff nicht** — `.kalender.vollbild` blendet die
Tagesliste ohnehin aus, und ein Griff ohne etwas zu greifen wäre eine tote
Fläche.

**`gestenZone()` gibt auf einem Griff `null` zurück.** Ohne das könnte ein
leicht schräger Zug am Handy als Wisch durchgehen und das Panel zumachen,
während man die Aufteilung einstellt. `touch-action: none` am Griff allein
reicht nicht: die Wischgeste hängt an `touchstart` am Dokument und sieht die
Berührung trotzdem.

Gemessen am Handy (375×812), voller Monat mit 6 Wochen: Tagesliste 197 → 357 px
(kein Scrollen mehr), Raster 358 → 275 px bei Zellen von 44 px. Am Rechner
(900 px): Tagesliste 306 → 409, Raster 332 bei 54 px Zellen. Ein Februar mit
nur 4 Rasterzeilen bekommt dort 82 px hohe Zellen — der Block bleibt gleich
hoch, die Zellen wachsen mit.

**Jeder Tag hat einen dezenten Rahmen**, der gewählte einen Ring
(`box-shadow: inset`, damit die Rasterlinie stehen bleibt und nichts um einen
Pixel verrutscht). Vorher war der gewählte Tag vollflächig blau — das schluckte
Balken, Punkte und Tageszahl gleich mit.

**Punkt = ToDo, Balken = Termin.** Die Unterscheidung läuft über die FORM, nicht
über den Farbton — Bereichsfarben und Google-Kalenderfarben können sich gleichen.
Ein erster Versuch mit farbigen RINGEN als Termin-Punkt fiel im Gebrauch durch:
bei 6 px Durchmesser war die Google-Farbe praktisch nicht zu erkennen, und die
Termine hoben sich zu wenig ab. In der Tagesliste trägt die Termin-Zeile deshalb
einen 5 px breiten Farbbalken am linken Rand und eine ruhigere Fläche als ein
ToDo.

**Durchgezogene Linie über mehrere Tage.** `termineNachTagen()` legt je Termin
UND Tag einen Eintrag an und vermerkt, ob der Termin links bzw. rechts
weitergeht; das Raster zieht den Balken dann mit negativen Rändern über die
Zellgrenze (3 px Innenabstand + 1 px Zellrand + 2 px Rasterlücke + 1 px + 3 px
= 10 px zwischen zwei Balken, also −5 px je Seite). Am Wochenrand endet die
Linie bewusst — Spalte 0 bekommt keinen linken, Spalte 6 keinen rechten
Anschluss, sonst zöge der Balken quer über den Zeilenumbruch. Vorher stand an
jedem Tag ein einzelner Punkt, was einen mehrtägigen Termin wie mehrere
einzelne aussehen ließ.

**Der Balken traegt seinen Titel.** Ein mehrtaegiger Termin bekommt EINEN
Balken am Anfang seines Abschnitts in der Zeile, der ueber alle seine Tage
reicht und den Titel einmal traegt; die folgenden Tage decken ihre Spur mit
einem unsichtbaren Platzhalter ab, damit die Reihenhoehe stimmt und nichts
doppelt gezeichnet wird. Umgesetzt ueber die BREITE, nicht ueber absolute
Positionierung: `--spanne` sagt, wie viele Tage der Abschnitt umfasst, und der
Balken waechst je weiterem Tag um eine Stapelbreite plus die 10 px zwischen
zwei Stapeln — er laeuft damit sichtbar aus seiner Zelle heraus. `flex: none`
verhindert, dass die Breite wieder zurueckgestaucht wird, `overflow: hidden`
schneidet den Titel am Ende des Termins ab statt ihn in fremde Tage laufen zu
lassen, und `position: relative` + `z-index: 1` heben ihn ueber den Hintergrund
der ueberdeckten Nachbarzellen (etwa den gewaehlten Tag).

**Jeder Balken trägt seinen Titel, auch der eintägige.** Vom 20. bis zum
21.08.2026 war das anders (`TITEL_AB_TAGEN = 2`): Bei rund 55 px Spaltenbreite
blieb von „Finn Hausaufgaben" nur „Finn H…" übrig, der Text kostete Zellhöhe
und sagte scheinbar nichts. Hendriks Entscheidung nach einem Tag damit war die
Gegenrichtung — ein abgeschnittener Name sagt mehr als ein namenloser
Farbbalken: im Raster stand sonst nur „da ist was", ohne zu verraten, was.
`title` und `aria-label` sitzen zusätzlich am Balken und tragen den
vollständigen Namen.

**Nicht erneut vorschlagen**, den Titel an eine Mindestbreite oder eine
Mindestspanne zu hängen — beides war gebaut und ist bewusst gefallen.

**Eine flachere Spur für titellose Wochen war gebaut und ist wieder raus.** Die
Idee war, in Wochen ohne mehrtägigen Termin Höhe zurückzugewinnen. Sie gewinnt
keine: Seit das Raster seine Höhe vom Container bekommt (`flex: 1 1 auto` plus
`grid-auto-rows: minmax(0, 1fr)`, siehe oben), ändert die Balkenhöhe daran
nichts — gemessen 378 px Rasterhöhe mit und ohne. Geblieben wären nur
unterschiedlich dicke Balken von Woche zu Woche. Wer die Idee wieder aufgreift,
müsste zuerst das Raster wieder inhaltsgetrieben machen — und das war eine
bewusste Entscheidung in die andere Richtung.

**Falle: `1fr` waechst mit dem Inhalt.** Mit `repeat(7, 1fr)` zog der
ueberbreite Balken die Rasterspalten mit auf — ein Sieben-Tage-Balken war
837 px statt 320 breit und schob das ganze Raster aus dem Panel.
`repeat(7, minmax(0, 1fr))` nimmt den Spalten das automatische Mindestmass.

**Schriftfarbe auf dem Balken** rechnet `kontrastFarbe()` aus der
Google-Farbe (relative Helligkeit nach WCAG): dunkel auf hellen Farben, weiss
auf dunklen. Fest weiss waere auf Googles Gelb (#f6bf26) nicht zu lesen.

Die Zellen haben deshalb keine feste Quadratform mehr, sondern wachsen mit dem
Inhalt (44 px leer, 46 px mit einer Spur, 62 px mit zweien) — und `MAX_SPUREN`
steht bei **2**: drei Reihen mit Text wuerden das Raster so weit aufblaehen,
dass fuer die Tagesliste darunter kaum Platz bliebe.

**Feste Spuren im Raster.** `baueSpurenplan()` gibt jedem Termin EINE Reihe,
die er über alle seine Tage behält; freie Reihen werden als unsichtbare
Platzhalter mitgezeichnet. Vorher wurden die Balken je Tag neu einsortiert —
kam an einem Tag ein Einzeltermin dazu, rutschte der mehrtägige in eine andere
Reihe oder fiel unter die damalige Zwei-Balken-Grenze, und die durchgezogene
Linie riss auf (live aufgefallen, 10.08.2026). Sortiert wird nach **Länge
zuerst**: lange Termine belegen ihre Spur als Erste, an einem vollen Tag weicht
also eher ein Einzeltermin unter das „+". Höchstens `MAX_SPUREN` Reihen (siehe oben);
wie viele eine Zelle zeichnet, entscheidet die WOCHE, nicht der Tag — sonst
lägen gleiche Spuren in einer Zeile auf verschiedenen Höhen.

Das „+" erscheint nur, wenn wirklich etwas weggelassen wurde (mehr als drei
ToDo-Punkte oder ein Termin ohne Spur) — nicht schon, sobald an einem Tag vier
Dinge stehen, die alle sichtbar sind.

**Kalenderwoche** in einer schmalen Spalte links vor Montag, klein und
zurückgenommen — Orientierung am Rand, keine Information, die mit den Tagen um
Aufmerksamkeit konkurriert. `kalenderwoche()` rechnet nach ISO 8601 (Woche 1
ist die mit dem ersten Donnerstag; der Umweg über den Donnerstag derselben
Woche erledigt den Jahreswechsel von selbst). **Bewusst selbst gerechnet**,
nicht aus einem abonnierten Google-Kalender gelesen: so steht die Zahl auch
offline und ohne Google-Verknüpfung da und hängt nicht an der Beschriftung
eines fremden Kalenders. Wer so einen Kalender abonniert hat, schaltet ihn über
seine Pille ab — sonst zeichnet er zusätzlich seine Balken.

**Farben.** Der Server liefert je Termin eine fertig aufgelöste Farbe: die
EIGENE Farbe des Termins (`colorId`, in Google pro Termin einstellbar) schlägt
die Farbe seines Kalenders. Die Palette dahinter (`/colors`) wird nur geholt,
wenn im Zeitraum überhaupt ein Termin eine eigene Farbe trägt — sonst wäre es
eine Google-Anfrage umsonst. Vor dem Einsetzen in einen `style`-Wert prüft
`farbWert()` gegen `#rrggbb`; alles andere wäre fremder Text in unserem CSS.

Google-Termine zählen **nicht** in den Überfällig-Abschnitt und nicht in die
App-Icon-Badge — das sind keine Aufgaben. Beschreibungen kommen teils als HTML
und werden entschärft (Tags raus) und als reiner Text gesetzt.

**Der Tagesbereich hat zwei feste Abschnitte** — „Termine" und „ToDos", jeder
mit einem ＋ in der Überschrift, auch wenn er leer ist. Ein leerer Abschnitt ist
die ehrlichere Antwort auf „was ist an dem Tag?" als gar keiner, und das ＋
sitzt da, wo man es sucht. Beim Tageswechsel und beim Schließen räumt
`schliesseEingaben()` ein halb ausgefülltes Formular weg — es gehört zu genau
einem Tag.

**Formularwerte liegen in `formularFelder`, nicht im DOM.** Das Panel baut sich
bei jeder Änderung neu auf; ein halb ausgefülltes Formular wäre sonst weg.
Gleiche Überlegung wie bei `anlegenText`.

**Anlegen aus dem Kalender.** Unter der Überschrift ein Feld mit zwei Knöpfen
(„Anlegen" und „Abbrechen"): Das ToDo landet in der gerade AKTIVEN Liste und
dort ohne Bereich — der Kalender kennt keinen Bereich, und „Ohne Bereich" ist
genau der Auffang dafür.

**Die Zeile schließt sich nach dem Anlegen** (`schliesseAnlegeZeile()`). Sie
blieb einmal offen, damit man mehrere hintereinander eintippen kann — nur gab
es dann gar keinen Weg mehr heraus: Escape leerte nur das Feld, und einen
Abbrechen-Knopf gab es nicht. Escape schließt jetzt und **stoppt dabei die
Weitergabe** (`stopPropagation`), sonst fängt der Panel-Handler denselben
Tastendruck ab und schließt gleich den ganzen Kalender. Das ＋ neben „Termine" erscheint nur, wenn die Verknüpfung
wirklich schreiben darf (`schreiben` aus `/api/google/status`) — ein Knopf, der
in einen 403 läuft, wäre schlechter als keiner.

**Seit dem 25.09.2026 gibt es die Zwischenmaske nicht mehr** — ein Tipp auf
einen Termin öffnet ihn im Formular als Ansicht (siehe „Samsung-Umbau“, zweite
Runde). Was hier folgt, ist die Vorgeschichte; die drei Punkte zu Maps-Link,
Links in der Notiz und Zeilenumbrüchen gelten in der Ansicht unverändert.

**Ein Tipp auf einen Termin öffnete die Zwischenmaske** (vom 21.08.2026 an,
`#kalDetailPopup` / `oeffneTerminDetail()`), nicht mehr das Formular. Vorher
galt: mit Schreibrecht führte der Tipp direkt ins Bearbeiten, ohne klappten Ort
und Notiz in der Liste auf. Beides war unbefriedigend — man musste „Abbrechen"
treffen, um nichts zu verändern, und eine lange Notiz schob im Aufklapp-Fall
alles darunter aus dem Bild. Die Maske ist derselbe Vollbild-Dialog wie das
Formular (eigenes Element, damit „Bearbeiten" sauber übergeben kann) und zeigt
Titel mit Farbbalken, Zeitraum in Worten, Herkunft bei Fremdkalendern, Ort und
Notiz. Unten „Bearbeiten" (nur mit Schreibrecht) und „Schließen"; Escape und
Klick daneben schließen ebenfalls.

„Bearbeiten" **löst die Maske ab, statt sich darüberzulegen** — offen ist immer
höchstens eins von beiden. Deshalb steht `formularOffen` im Escape-Handler
trotzdem zuerst.

Drei Dinge in der Maske, die man leicht falsch baut:

- **Der Ort ist ein Link zu Google Maps** (`maps/search/?api=1&query=…`,
  Adresse `encodeURIComponent`-kodiert). Bewusst der Web-Link und kein
  `geo:`- oder `maps://`-Schema: am Handy übernimmt ihn die installierte
  Karten-App von selbst, am Rechner öffnet er die Karte im Browser — ein
  App-Schema hätte dort ins Leere geführt.
- **Links in der Notiz werden erkannt** (`textMitLinks()`), aber nur `http://`
  und `https://`. Der Text kommt aus fremden Kalendern; `javascript:`
  zuzulassen wäre ein offenes Scheunentor. Alles andere bleibt `textContent`,
  nie Markup. Satzzeichen am Ende einer Adresse gehören zum Satz und fallen
  aus dem Link heraus.
- **Zeilenumbrüche der Google-Beschreibung bleiben** (`beschreibungAlsText()`
  wandelt `<br>` und schließende Block-Tags in `\n`, `<li>` in „• "), das Feld
  hat `white-space: pre-wrap` und **keine** Höhenbegrenzung. Eine Liste, die zu
  einem Absatz zusammenläuft, ist im Dialog schlechter lesbar als im Kalender
  selbst; gescrollt wird im Dialog, nicht im Feld.

**Schreiben in Google.** `functions/api/google/termin.js` legt an (POST),
ändert (PUT) und löscht (DELETE) — immer im Hauptkalender. Das Formular deckt
Titel, ganztägig/Uhrzeit, Start- und Enddatum (auch mehrtägig), Farbe aus
Googles Palette, Ort, Notiz und seit dem 24.09.2026 die Wiederholung ab
(Serientermine, siehe „Samsung-Umbau“). Richtung Google geht ein **PATCH**, kein PUT:
was das Formular nicht kennt (Ort, Gäste, Erinnerungen), bleibt damit stehen
statt still gelöscht zu werden. Zwei Eigenheiten stecken in `terminRumpf()`:
ganztägig braucht `{date}` mit dem Ende als erstem Tag DANACH, terminiert
`{dateTime}` samt Zeitzone (die schickt der Browser mit). Eine dritte kam am
23.11.2026 dazu: PATCH führt `start`/`end` bei Google zusammen, statt sie zu
ersetzen. Beim Umstellen ganztägig ↔ Uhrzeit blieb so das alte `date` neben
dem neuen `dateTime` stehen (oder umgekehrt), Google antwortete mit
„Invalid start time“, die App mit „Google hat die Änderung nicht
angenommen“. `terminRumpf(felder, true)` setzt für PATCH das jeweils andere
Feld auf `null` (bei Uhrzeit `date`, bei ganztägig `dateTime` und
`timeZone`); so löscht Google es. Gilt für `aendereTermin()` und alle
PATCH-Wege in `aendere()` (`serien.js`: Einzeltermin, „dieser“, „alle“). POST
bleibt ohne die `null`-Felder. Die Beschreibung
wird beim LESEN großzügig gekappt (8000 Zeichen), nicht knapp — sie geht beim
Bearbeiten wieder zurück an Google, und was hier fehlte, wäre dort weg.
Dafür trägt `SCOPES` zusätzlich `calendar.events`. **Wer vor dieser
Erweiterung verknüpft hat, hat den Scope nicht im Token**; `google_konten.scopes`
hält fest, was Google tatsächlich erteilt hat (der Nutzer kann im Dialog
einzelne Häkchen abwählen — angefragt ist nicht gleich erteilt), und
`darfSchreiben()` entscheidet daran. Der Weg zum Schreibrecht ist einmal
trennen und neu verbinden.

**Scope verengt (21.12.2026).** Für die Google-Verifizierung `calendar.events` → `calendar.events.owned`:
die App liest ohnehin nur den Hauptkalender (`termine.js`), und Google fragt nach dem engsten Scope. Alte
Verknüpfungen mit `calendar.events` (Obermenge) laufen weiter, `darfSchreiben()` und
`kalenderRechteVollstaendig()` akzeptieren beide (`SCOPE_SCHREIBEN_ALT`), Vergleich auf ganze Wörter, weil
`calendar.events` als Text auch in `calendar.events.owned.readonly` steckt. Datenschutzseite mit angepasst.

**Trennen fragt nach.** Der Knopf liegt direkt unter dem Verbunden-Text, und
der Weg zurück führt durch den ganzen Google-Zustimmungsdialog — deshalb eine
eigene Ansicht (`googleTrennenFrage`) wie bei Abmelden und Kontolöschung.

**Umschalter.** Eine Pille je ToDo-Liste und je Google-Kalender, dazu am Ende
eine Pille **KW** für die Kalenderwochen-Spalte — die ist zwar keine
Datenquelle, wird aber genauso an- und abgeschaltet und gemerkt (Schlüssel
`kw` im selben `kalQuellenAus`). Abgeschaltet fällt die erste Rasterspalte weg
(`.ohne-kw`), das Raster geht auf sieben gleich breite Spalten zurück. Ab zwei
Quellen gibt es den Trichter im Kalender-Kopf. Er öffnet seit dem 24.09.2026
ein Menü darunter (eine Zeile je Quelle, Haken rechts) statt einer
Pillenreihe, die sich zwischen Kopf und Raster schob. Zwei localStorage-Mengen: `kalQuellenAus` (abgewählt) und
`kalQuellenBekannt` (je gesehen). Ein NEU auftauchender Kalender startet
ausgeschaltet — außer dem Hauptkalender —, eine spätere eigene Entscheidung
wird davon nie wieder überschrieben.

**Wischgesten sind nach BEREICH aufgeteilt** (`gestenZone()`): über dem Raster
blättert der Wisch den Monat, über der Tagesliste den Tag, überall sonst
(Kopfzeile, Filterzeile, Monatswahl) schließt er weiter das Panel. Ohne diese
Aufteilung hätte das Blättern das Schließen per Wisch verdrängt — auf dem
Handy, wo das Panel die volle Breite hat, ist das der bequemste Weg heraus. In
Eingabefeldern greift gar keine Geste, dort zieht man Text.

Der Inhalt folgt dem Finger gedämpft (`MITGABE` = 0.35) und blättert erst ab
`BLAETTER_WEG` = 55 px wirklich um; darunter federt er zurück. Ohne diese
Rückmeldung fühlt sich der Wisch an, als hätte man danebengegriffen. Läuft der
Tageswechsel aus dem Monat heraus, blättert das Raster mit — sonst zeigte es
einen Monat, in dem der gewählte Tag gar nicht vorkommt.

**Genau diese Dämpfung wählte bis zum 20.08.2026 den falschen Tag.** Nach jedem
Wisch schiebt der Browser noch einen `click` nach, und der traf die Zelle, über
der der Finger ENDET. Weil das Raster nur 35 % des Weges mitgeht, wandert der
Finger relativ zu den Zellen: ein Wisch von 40 px landet gut einen halben Tag
weiter, und ein zu kurz geratener Blätterversuch sprang deshalb scheinbar
grundlos einen Tag weiter. `klickSchlucken` in `kalender.js` setzt einen Riegel,
sobald aus der Berührung ein Wisch geworden ist (also nach den 8 px, ab denen
die Achse feststeht), und löst ihn beim nächsten `touchstart` wieder. Ein echter
Tipp kommt an der Stelle nie vorbei. Gilt für BEIDE Achsen — auch der senkrechte
Vollbild-Wisch kann über eine Zellengrenze hinausführen.

**Hover am Kalender: zwei Fälle, zwei Ursachen, beide am 20.08.2026 behoben.**
- Am Touchscreen bleibt `:hover` nach einem Tipp am zuletzt berührten Tag
  kleben, bis man woandershin tippt — der graue Kasten stand dann neben der
  blauen Markierung wie eine zweite Auswahl. `.kal-tag:hover` steckt deshalb in
  `@media (hover: hover)`.
- Am Rechner baute `waehleTag()` über `zeichneKalender()` das ganze Raster neu.
  Die angeklickte Zelle verschwand mitsamt ihrem `:hover` aus dem Dokument, und
  der Ersatz darunter bekam ihn erst beim nächsten Mausruck. Ein Tageswechsel
  hängt jetzt nur noch die Klasse `gewaehlt` um und zeichnet die Tagesliste neu
  (`aktualisiereAuswahl()`) — am Raster ändert sich sonst ohnehin nichts.

**Monat und Jahr direkt wählen:** Ein Tipp auf den Monatsnamen klappt zwei
scrollbare Walzen auf (`zeichneWahl()`), Antippen setzt sofort. Die Jahre
reichen fünf Jahre um das heutige UND das gerade angezeigte Jahr, damit man
sich beim Blättern nicht aus der Liste herausarbeitet. Beide Walzen scrollen
ihren aktuellen Wert beim Öffnen in die Mitte — sonst startet die Jahreswalze
oben und man sucht erst, wo man steht.

**Ohne gewählten Tag bleibt der untere Bereich leer.** Dort stand vorher „In
diesem Monat steht nichts an" — das war schlicht falsch, im Monat konnte eine
Menge stehen, nur eben kein Tag ausgewählt sein.

**Panelbreite** ist am Rechner `min(480px, 100vw)`, auf Schirmen bis 620 px die
volle Breite (`100vw`, ohne linken Rand). Auf dem Handy bringt ein Streifen
daneben nichts außer weniger Kalender; geschlossen wird dort per Wisch nach
rechts, ✕ oder Escape.

**Nur teilweise getestet:** Der komplette echte Rundlauf mit Google
(Zustimmung, Code-Tausch, Termine holen) ist mangels Zugangsdaten lokal NICHT
durchgespielt worden. Geprüft sind: die erzeugte Zustimmungs-Adresse samt
allen Parametern, die `state`-Prüfung, der Abbruch durch den Nutzer, das
Verhalten ohne hinterlegte Zugangsdaten, ein echter (abgelehnter) Aufruf bei
Google mit ungültigem Token samt Fehlerzeile im Panel, sowie die gesamte
Anzeige gegen eine nachgebaute Google-Antwort (Uhrzeiten, mehrtägige
Ganztages-Termine, Details, Umschalter, Ring-Punkte, hell/dunkel). Der
`invalid_grant`-Zweig (Zugriff bei Google widerrufen) ist ungetestet.

## Gewohnheiten und Timer (Fokus-Panel)

**Seit Oktober 2026 Teil dieser App.** Die eigene Fokus-App
(`fokus.it-wolf.org`, Repo `fokus-app`) ist hier aufgegangen - Hendriks
Auftrag: "Fusion aus ToDo App und Fokus, damit die Fokus App weg kann". Alles,
was sie konnte, steht jetzt hier (seine Entscheidung: alles uebernehmen). Die
Daten lagen schon immer in derselben D1 - es gab keine Migration, nur der Code
ist umgezogen. Schema der Tabellen: `schema-fokus.sql` (gewohnheiten,
gewohnheit_logs, fokus_sitzungen, fokus_einstellungen).

**`fokus.it-wolf.org` ist seit dem 21.11.2026 abgebaut**: Pages-Projekt
`fokus-app` geloescht, Repo `fokus-app` archiviert (lesbar, nicht geloescht).
Davor leitete es fuenf Wochen lang weiter (ab 17.10.2026, eine einzige
Function `functions/[[pfad]].js`): Seiten per 302 hierher, alte
Anmeldelinks samt `?t=` auf `/api/auth/link` hier (dieselbe Tabelle
`login_codes`), alte `/api/*`-Aufrufe bekommen 410 mit Hinweis, `/sw.js` baut
den Service Worker der alten App ab. Bewusst keine `_redirects`-Datei: die
greift nicht bei Functions und kennt keine Ausnahmen je Pfad. Den cron-job
der alten App (cron-job.org) hat Hendrik am 17.10.2026 geloescht.

**Wo was liegt:**

| Teil | Datei |
|---|---|
| Daten, Regel-Spiegel, Offline-Warteschlange, einziger Schreibweg fuer Tage (`gewSchreibeTag`) | `gewohnheiten-daten.js` |
| Gewohnheiten (Heute-Spalte am PC, sonst unter der Tagesansicht) | `fokus.js` |
| Fenster "Gewohnheiten" (Verlauf, Statistik) und die Gewohnheiten-Liste in den Einstellungen | `gewohnheiten.js` |
| Dialoge anlegen/bearbeiten und Tag nachtragen, Einstellungsabschnitte | `gewohnheiten-dialoge.js` |
| Endpunkte | `functions/api/gewohnheiten/*`, `functions/api/fokus/*` (nur noch die Zaehlweise der Flamme) |
| Regeln (Status, Flamme, heute dran/ruht/offen) | `functions/_lib/tag.js`, `heute.js`, `fokus.js` |
| Der Timer - seit 18.10.2026 eine Zeiterfassung | `zeiterfassung.js`, eigenes Kapitel "Zeiterfassung" unten |
| Abend-Erinnerung | `functions/_lib/erinnerung.js` (siehe "Benachrichtigungen") |

Die Skripte laden in dieser Reihenfolge: `app.js`, `kalender.js`,
`gewohnheiten-daten.js`, `fokus.js`, `gewohnheiten.js`,
`gewohnheiten-dialoge.js`, `zeiterfassung.js`. Alle neuen Namen auf oberster Ebene beginnen mit
`gew`, alle neuen CSS-Klassen mit `gw-` - die Fokus-App hatte eigene
`.kal-*`, `.hinweis`, `.popup-*`, die hier etwas anderes meinen. Wer sich
aendert, meldet es ueber `gewMeldeAenderung()`; Streifen und Fenster hoeren
zu (`gewBeiAenderung`) und zeichnen sich neu.

**Jedes Konto bekommt Gewohnheiten und Timer** (Hendriks Entscheidung,
gefragt). Die Endpunkte pruefen `todo_zugang` ueber `_lib/zugang.js` wie alles
hier, `users.fokus_zugang` ist seit dem 21.11.2026 geloescht. Ein neues Konto sieht
im Abschnitt einen Leerzustand mit "＋ Gewohnheit anlegen" (`aktive: 0` in der
Antwort von `gewohnheiten/heute`).

**Fenster statt eigener Seite.** Verlauf (Monatskalender je Gewohnheit,
Nachtragen per Tipp, Wischen wechselt den Monat) und Statistik (7/30/90 Tage;
bis 18.10.2026 auch die Fokuszeit, Minuten pro Woche) stehen in `#gewFenster` (Verwalten - anlegen,
bearbeiten, Reihenfolge, Archiv, loeschen - seit 18.10.2026 in den
Einstellungen, siehe dort) - geoeffnet ueber den
Eintrag "Verlauf & mehr" in den Einstellungen (Reiter "Gewohnheiten"). Die Links
"Verlauf & mehr ›" bei den Gewohnheiten und "Fokuszeit pro Woche ›" beim Timer
gibt es seit 18.10.2026 nicht mehr (Hendrik: steht in den Einstellungen). Den
Stift an einer Karte, der den Bearbeiten-Dialog oeffnete, gibt es seit 19.10.2026
auch nicht mehr (Hendrik: Bearbeiten geht in den Einstellungen). Der Dialog war
damals Hendriks Entscheidung, gefragt; verworfen: eine eigene Seite (wirkte wie eine zweite App) und mehr
Reiter im Streifen (kein Platz). Die Ansicht-Pille bleibt bei zwei Segmenten.
Das Fenster steht ausserhalb des Kalender-Panels (transform-Falle), Escape und
die Zurueck-Taste schliessen es von innen nach aussen (`gewSchliesseOberste`,
eingehaengt in `schliesseObersteEbene` in kalender.js); solange es offen ist,
gibt es keine Rand-Wischgeste (`darfGeste`).

**Einstellungen** (seit 18.10.2026 verteilt auf die Reiter „Gewohnheiten" und
„Timer", eingeklappt; Aufbau siehe Kapitel „Einstellungen"):
- **Anzeige** - zwei Schalter, Gewohnheiten und Timer je fuer sich, jeder als
  Zeile „Anzeige" in seinem Reiter,
  pro Geraet in `localStorage.streifenGewohnheiten` / `streifenTimer`
  (Standard an; wer den alten gemeinsamen Schalter `fokusPanel` aus hatte,
  startet mit beiden aus). Der Schalter "Gewohnheiten" gilt fuer beide Orte der
  Liste (Heute-Spalte bzw. unter der Tagesansicht), "Timer" fuer den Knopf in
  der Kopfzeile. Gelesen ueber `window.fokusBereiche()` (fokus.js); ein
  umgelegter Schalter ruft `window.fokusEinstellungGeaendert()`. Bis 18.10.2026
  hiess der Abschnitt "Kalender-Streifen", weil beides Reiter im Streifen waren
  (bewusst nicht "Bereiche": so heissen hier die Spalten des Boards). Bis Oktober
  2026 war das EIN Schalter "Fokus im Kalender", davor ein 🔥 in der
  Kopfzeile.
- **Flamme zählt** - Zaehlweise der Flamme (insgesamt / in Reihe), Schalter-Zeile
  `#gewFlammenZeile`. Der JSON-Export daneben ist seit 18.10.2026 weg.
- **Gewohnheiten** (bis 18.10.2026 "Verwalten") - Liste mit Stift und
  Hoch/Runter, „Neue Gewohnheit", Archiv.
- **Verlauf & Statistik** - kein Abschnitt, sondern ein Eintrag, der das Fenster
  „Gewohnheiten" oeffnet (zwei Reiter: Verlauf, Statistik).
- **Statistik ›** (Reiter Timer) - oeffnet das Fenster `#zeitFenster` der
  Zeiterfassung. Bis 18.10.2026 standen hier die Standarddauer des Countdowns
  und "Fokuszeit ›" (eigenes Fenster `#fokuszeitFenster`, davor dritter Reiter des
  Fensters Gewohnheiten) - beides ist mit der Zeiterfassung weggefallen.

**Falle beim Exportieren nach `window`:** Eine Funktionsdeklaration auf oberster
Ebene eines klassischen Skripts IST schon `window.<name>`. Wer
`window.gewIstOffen = () => gewIstOffen() || …` schreibt, ueberschreibt damit die
Funktion selbst - sie ruft sich endlos auf (beim Bau des Fokuszeit-Fensters
passiert, im Test aufgefallen: Statistik blieb leer, Escape ging nicht). Deshalb
heisst der kombinierte Test fuer kalender.js `window.gewEinFensterOffen`.

**Oben fest** stehen die Einstellungen, beide Fenster und seit 18.10.2026 auch
der Dialog „Neue Gewohnheit" (`#gewDialog`): Ziel-Art und Rhythmus blenden
Felder ein, und mittig zentriert rutschte er dabei nach oben.

Die Zaehlweise gilt pro KONTO (`fokus_einstellungen`), anders als die
Streifen-Schalter. `GET /api/fokus` liefert sie in `einstellungen`, `PUT
/api/fokus/einstellungen` setzt sie. Die Spalte `arbeit_min` (Standarddauer des
alten Countdowns) steht noch in der Tabelle und wird nicht mehr gelesen.

### Bis Oktober 2026: der Durchreicher

Vor der Fusion holte der Streifen seine Daten ueber
`functions/api/fokus/[[pfad]].js` aus der Fokus-App (sechs freigeschaltete
Routen, Sitzungscookie von Worker zu Worker durchgereicht, `FOKUS_BASIS`).
Grund damals: die Regeln (Flamme, Rhythmus, Obergrenze) sollten an genau
einem Ort liegen. Das tun sie weiter - nur ist dieser Ort jetzt
`functions/_lib/` dieser App. Der Durchreicher ist geloescht, und damit auch
die Testfalle mit zwei Dev-Servern und zwei lokalen Datenbanken: **lokal
reicht ein Server**, nur muss `schema-fokus.sql` einmal per Python-sqlite3 in
die lokale D1 (`wrangler d1 execute --local` stuerzt unter Windows ab).

Die Heute-Liste kommt weiterhin **fertig gerechnet**
(`GET /api/gewohnheiten/heute`): der Streifen entscheidet nichts selbst.
Das Fenster braucht dagegen den ganzen Bestand (`GET /api/gewohnheiten`) und
rechnet Kalenderfarben mit den Spiegeln in `gewohnheiten-daten.js`
(`gewStatusVon`, `gewStillerTagZaehlt`, ...). Aendert sich eine Regel in
`_lib/tag.js` oder `heute.js`, muss sie dort mit.

### Gewohnheiten unter dem Tag, Timer als Knopf (seit 18.10.2026)

**Die Reiterzeile über dem Kalender gibt es nicht mehr.** Bis dahin stand im
Streifen eine Zeile **Kalender | Gewohnheiten | Timer** (`#fokKopf`), und unter ihr
trat ein Fokus-Teil (`#kalUnten`) an die Stelle des Rasters. Hendrik: „stört mich,
dass über dem Kalender der Reiter Timer ist, und am Handy noch Gewohnheiten". Der
Streifen zeigt seitdem immer das Raster (`#kalOben`). Zwei Rückfragen entschieden,
wohin die beiden Inhalte ziehen:

- **Timer:** ein Knopf ⏱ in der Kopfzeile (statt eines Abschnitts neben den
  Gewohnheiten), mit kleinem Fenster.
- **Gewohnheiten:** am PC ein Abschnitt ganz unten in der Heute-Spalte (Hendriks
  Wunsch am selben Tag davor: „lieber unter den heutigen Tag, ganz unten, als Extra
  Abschnitt - das passt auf dem PC gut, auf dem Handy und Tablet eher nicht"); am
  Tablet und Handy ein **einklappbarer** Abschnitt unten in der Kachel „heute"
  (Tagesansicht), standardmäßig zu (statt ganz unten auf der ToDo-Seite oder eines
  zweiten Knopfs). Zuerst war es ein eigener grauer Kasten unter der Kachel; Hendrik:
  „Gewohnheiten soll in die Kachel heute unten, und zusätzlich aufklappbar sein".

Mit der Reiterzeile sind entfallen: `kalUntenModus`, `setzeUnten()`,
`fokusMoeglich()`, `window.fokusZeigen/Verstecken/Reiterzeile/HatZugang/Reiter/
ImStreifen`, `window.kalenderZeigtFokus`, die Klassen `.fok-reiter*`, `.fok-kopf`,
`.kal-unten`, die Reiter-Klick-Handler und die dritte Grid-Zeile der
Dreispaltigkeit. `zeichneUnten()` heißt jetzt `zeichneHeuteSpalte()`. Ein gemerktes
`"fokus"` in `kalAnsicht` gilt beim Lesen als `"kalender"`; `setzePanel()` schreibt
nur noch `"kalender"` oder `"liste"`.

#### Die Gewohnheiten (`#fokInhalt`, gezeichnet von `zeichneFokus()` in `fokus.js`)

Ein Element, **zwei mögliche Orte**; `fokPlatziere()` hängt es um:

| Wo | Wann | Container | Gerufen von |
| --- | --- | --- | --- |
| Heute-Spalte | ab 1380 px (`istDrei()`), Streifen offen | `#fokHeute` in `#kalHeuteSpalte`, unter `#kalTagesliste`, `margin-top: auto` | `window.fokusHeute(an)`, aus `zeichneHeuteSpalte()` in `kalender.js` |
| in der Kachel „heute" | darunter, Tagesansicht zu sehen (Board sichtbar) | `#fokOben`, letztes Kind von `#tagOben`, Linie darüber, Kopf mit Bilanz | `window.fokusOben(an, host)`, aus `zeichneTagOben()` in `kalender.js` |

- **Zustände `fokHeuteAn` / `fokObenAn`** sagen, welcher Abschnitt gerade steht
  (angemeldet, Schalter „Gewohnheiten" an, passender Ort sichtbar). Beim Einschalten
  wird die Liste frisch geholt (`ladeFokus()`).
- **In der Kachel „heute"** steht der Abschnitt standardmäßig **zu**, mit der Bilanz
  („2 von 5") im Kopf; ein Tipp auf den Kopf klappt ihn auf, die Wahl bleibt pro Gerät
  gemerkt (`localStorage.fokObenOffen`). Er steht und fällt mit der Kachel: am Handy
  bei offenem Kalender ist beides weg, und ist die Kachel selbst zugeklappt
  (`.tag-oben.zu`), geht er mit. **Mechanik:** `zeichneTagOben()` leert die Kachel bei
  jedem Zeichnen (`zeichneTagesliste` räumt ihr Ziel) und wirft den Abschnitt dabei
  hinaus; deshalb ruft sie danach `window.fokusOben(true, tagObenEl)`, und
  `fokPlatziere()` hängt ihn ans Ende (`fokObenHost`). Ohne Kachel (`fokusOben(false)`)
  ist der Host weg.
- **In der Heute-Spalte** steht er immer offen, mit „heute" im Kopf, weil die Spalte
  einen anderen Tag zeigen kann (den im Kalender gewählten) - die Gewohnheiten sind
  immer die von heute. Die Spalte ist 286 px breit; die Karten umbrechen das Mengenfeld
  wie am Handy unter den Namen (`.fok-heute .fok-gew.mit-menge`). Ist der Tag kurz,
  schiebt `margin-top: auto` den Abschnitt an den Fuß der Spalte; ist er lang, folgt
  er ihm, und die Spalte blättert (`.kal-liste` hat `overflow-y: auto`).
- Die Heute-Spalte ist verschachtelt: `#kalHeuteSpalte` (grauer Kasten, Klasse
  `.kal-liste`, `[hidden]` unter 1380 px) enthält `#kalTagesliste` (Klasse
  `.kal-tagblock`; das Wischen zwischen den Tagen verschiebt nur ihn) und `#fokHeute`.
  **Falle, am 18.10.2026 zugeschnappt:** die erste Fassung hieß `#kalHeute` - die ID
  trägt aber der „Heute"-Knopf im Kalender-Kopf, und `getElementById("kalHeute")`
  fand die Spalte: jeder Klick darin sprang auf heute, der Knopf tat nichts. Bei neuen
  IDs im Panel erst nach der ID suchen.
- Die Links „Verlauf & mehr ›" am Ende der Liste und „Fokuszeit pro Woche ›" beim Timer
  sind weg (Hendrik: stehen in den Einstellungen).

#### Der Timer: Knopf und Fenster

- **Knopf** `.timer-knopf` ⏱ **zweimal im Dokument**, wie das Zahnrad: in der
  App-Kopfzeile (links vom Zahnrad) und in der Kopfzeile des Kalenders (am Handy
  verdeckt der Kalender die App-Kopfzeile; im breiten Fenster ist der zweite wie das
  Zahnrad dort ausgeblendet, `html.breit`). Sichtbar, wenn angemeldet und „Timer" unter
  „Anzeige" an ist. Was dahinter steckt, steht seit 18.10.2026 im Kapitel
  **„Zeiterfassung"** (`zeiterfassung.js`).
- Bis dahin war das Fenster ein Countdown mit Ring, Start/Pause/Stopp und Ton am
  Sitzungsende (Code damals in `fokus.js`). Der Ring hatte eine feste Grösse, weil
  `container-type: size` eine ausdrückliche braucht - falls er je zurückkommt.

#### Was vom Streifen übrig ist

- **Der Kalender-Block** `#kalOben` umfasst Kopf, Quellen-Filter, Wochentage und
  Raster, mit `flex: 1; min-height: 0`.
- **Das ✕ sitzt in der Ansicht-Zeile** ganz oben, nicht im Kalender-Kopf: sonst
  wanderte es mit dem Raster mitten ins Panel. Die Ansicht-Zeile ist im Split nicht
  `display: none`, stattdessen verstecken sich dort Zahnrad, Timer-Knopf und Pille (die
  stehen in der App-Kopfzeile daneben). Weil ohne Pille auch deren Höhe wegfällt,
  setzt `html.breit` dort `min-height` und `padding-top` auf 0.
- **Die Dreispaltigkeit** hat zwei Grid-Zeilen: ✕ über beiden Spalten, darunter Kalender
  rechts und Heute-Spalte links.
- **Der Quellen-Filter liegt hinter einem Trichter** im Kalender-Kopf
  (`#kalFilterKnopf`, Inline-SVG statt Emoji). `filterOffen` wird nicht gemerkt - jedes
  Öffnen startet zu (`frischOeffnen()`); damit man sieht, dass etwas abgewählt ist,
  färbt sich der Trichter (`.aktiv`).
- **Die `[hidden]`-Falle** gilt für alles hier mit `display: flex`: `.kal-oben`,
  `.kal-liste`, `.fok-inhalt`, `.fok-heute`, `.fok-oben`, `.timer-knopf` und die
  `zt-`-Teile der Zeiterfassung (`.zt-inhalt`, `.zt-gekappt`, `.zt-uhr`, `.zt-wahl`,
  `.zt-dialog-wahl`) brauchen je ihre eigene `[hidden] { display: none }`-Zeile.

### Der Umschalter: nur noch auf oder zu

📋 | 📅, und genau eines gilt:

* **📋** — Streifen zu
* **📅** — Streifen auf

**Die Pille sagt nur „Streifen auf oder zu".** Bis zum 13.08.2026 gab es hier ein drittes Segment (🔥) für
den Fokus; drei Knöpfe in der Kopfzeile waren einer zu viel, und die Frage
„Tag oder Fokus" an zwei Stellen zu stellen ist eine zu viel. Davor gab es
zwischenzeitlich sogar eine zweite Bedienform fürs breite Fenster (📋 weg, 📅
und 🔥 als unabhängige Ein/Aus-Knöpfe) — die war richtig, solange Kalender und
Fokus zwei getrennte Panels waren, und ist mit dem gemeinsamen Streifen
gefallen. **Beides nicht erneut vorschlagen.**

Gemerkt wird in **einem** Schlüssel, `kalAnsicht`: `"liste"` oder `"kalender"`.
Alte Werte (`"tag"` aus der Dreiteilung, `"fokus"` aus der Zeit mit der Reiterzeile)
zählen beim Lesen als `"kalender"`. `fokAnsicht` gibt es nicht mehr.

Gesetzt wird `aria-pressed` **nur** in `setzePanel()` (kalender.js).

### Ein Tipp auf den Tag wählt ihn — mehr nicht

`waehleTag()` setzt `kalAuswahl` und fertig; ein zweiter Tipp auf denselben Tag
tut nichts. Das war einmal komplizierter (drei Fälle: Fokus nach hinten,
Datumswechsel, zweiter Tipp schaltet zurück zu Fokus bzw. wählt ab) — und
musste es sein, solange Tagesliste und Fokus sich denselben Platz teilten.
**Seit die Tagesliste immer dasteht, gibt es nichts wegzuschalten:** ein leerer
Tagesbereich wäre kein Zustand, den jemand haben will.

Auch „Heute" holt nichts mehr nach vorn: der Streifen zeigt immer das Raster.

### Was der Fokus-Teil kann — und was nicht

Bei den Gewohnheiten: abhaken (einfach oder mit Menge über −/Zahl/+), Flammen
sehen, und **seit 10.11.2026 ein Tipp auf Name/Flamme**, der den Kalender genau
dieser Gewohnheit öffnet (siehe „Kurze Wege“ unten). Einen Stift zum Bearbeiten
gibt es an der Karte seit 19.10.2026 nicht mehr.
Alles andere steht seit
Oktober 2026 in den Einstellungen (anlegen, Reihenfolge, Archiv, Zaehlweise) und
im Fenster "Gewohnheiten" (Verlauf, Statistik). Bis dahin fuehrte ein ↗ in der
Kopfzeile des Bereichs zur Fokus-App. Der Timer: siehe Kapitel "Zeiterfassung".

**Wiederoeffnen hat ein Rueckgaengig** (Snackbar, wie in der Fokus-App): aus
"50 von 60" wird beim Tipp auf den Haken eine 0, ohne Rueckfrage.

Nach jedem Haken wird **zweimal** aktualisiert: sofort aus der Antwort von
`log` (Menge, Ziel, Zustand, Flamme stehen dort drin) und gleich danach die
ganze Liste frisch. Das zweite ist nötig, weil sich das Drumherum ändern kann —
die Tagesbilanz, und bei „X Mal die Woche" verschwindet die Gewohnheit mit dem
erreichten Ziel ganz aus der Liste.

**Offline geht Abhaken trotzdem** (seit Oktober 2026, aus der Fokus-App
uebernommen): der Haken landet in einer Warteschlange im localStorage
(`gew_warteschlange`, ein Eintrag je Gewohnheit und Tag), die Karte springt
sofort um und traegt "↻ nicht gespeichert". Nachgeliefert wird bei `online`,
beim Zurueckkehren in die App und nach dem Start. Die Heute-Liste des letzten
Ladens liegt unter `gew_heute` (gilt nur am selben Tag), der Bestand des
Fensters unter `gew_stand`; beides faellt beim Abmelden weg (`gewVergiss`).
Flamme und "x von 3 diese Woche" stimmen erst nach dem Nachliefern wieder.
Anlegen, Bearbeiten und die Zeiterfassung brauchen Netz - bei der Uhr mit
Absicht: sie rechnet aus dem Startzeitpunkt des Servers, nachgereicht waere der
Eintrag gelogen.

### Kurze Wege: Name antippen, Tag antippen (seit 10.11.2026)

Hendrik: „Wenn man eine Gewohnheit ändern möchte, sind das zu viele Klicks.“
Gemeint waren (gefragt) **Tag nachtragen** und **Gewohnheit bearbeiten**, vor
allem am Handy. Über das Zahnrad kostete ein nachgetragener Tag sieben Tipps
(⚙️ › Reiter Gewohnheiten › Verlauf & Statistik › Pille › Tag › Erledigt ›
Speichern), Bearbeiten fünf. Die Einstellungen selbst gefallen ihm, sie bleiben.

- **Tipp auf die Karte** (`.fok-gew-haupt` in `fokus.js`, seit dem Tag ein
  `<button>` über Name UND Flammen-Zeile) öffnet das Fenster „Gewohnheiten“ auf
  dem Verlauf genau dieser Gewohnheit (`gewFensterOeffnen("verlauf", g.id)`). Ein
  kleines › am Namen verrät es; sonst sieht die Karte aus wie vorher. Hendriks
  Wahl unter drei Skizzen: gegen ein 📅 an jeder Karte und gegen einen einzigen
  Knopf im Kopf des Abschnitts. Den Stift an der Karte hatte er im Oktober
  abgeschafft, darum kein sichtbarer Knopf mehr pro Karte. Innen stehen nur
  `<span>`s (`.fok-gew-name`, `.fok-gew-zeile`): ein `<div>` darf nicht in einen
  Knopf. Gilt an beiden Orten der Liste, Kachel „heute“ und Heute-Spalte.
- **Bearbeiten** läuft danach über den Stift neben ihrem Namen im Verlauf, also
  Name › Stift › Speichern.
- **Tipp auf einen Tag im Kalender** schaltet bei Abhak-Gewohnheiten (`typ`
  ungleich `menge`) direkt um, offen ↔ erledigt, ohne den Dialog „Tag
  nachtragen“ (`gewSchalteTag` in `gewohnheiten.js`). Danach steht „Rückgängig“
  in der Leiste, wie beim Abhaken unter „heute“; ist die Flamme durch einen
  vergangenen Tag gewachsen, steht das mit drin. Ein zweiter Tipp auf denselben
  Tag, solange der erste noch beim Server ist, wird verschluckt (`.schaltet`,
  Zelle blass). Mengen behalten den Dialog, weil eine Zahl hinein muss. Der
  Hinweis unter dem Kalender (`#gewKalHinweis`) richtet sich nach der Art.
- Ein „offen“ schreibt Menge 0, und `log.js` löscht bei `binaer` dann die Zeile.
  Das Rückgängig nach einem Abhaken landet deshalb sauber wieder bei „kein
  Eintrag“.

Der Weg über ⚙️ › Gewohnheiten bleibt bestehen. Dort hin muss man weiter für
Anlegen, Reihenfolge und Archiv.

### Verlauf: alle Gewohnheiten untereinander (seit 10.11.2026)

Gleich nach den kurzen Wegen, Hendrik: „jetzt noch, dass alle Gewohnheiten auf
einmal zu sehen sind, aktuell oben umschalten finde ich nicht gut". Die Pillen
über dem Kalender sind weg. Gewählt unter zwei Skizzen: **Kalender untereinander**
(gegen eine Wochen-Tabelle mit Gewohnheiten als Zeilen und sieben Tagen als
Spalten).

- `gewZeichneVerlauf` baut je aktiver Gewohnheit einen Block (`gewZeichneBlock`,
  `.gw-kal-block`): Kopf mit Name, Flamme und Stift, darunter das Raster. Die
  Reihenfolge ist die aus den Einstellungen. Alle Blöcke stehen in `#gewKalListe`.
- **Ein Monat für alle.** `gewVerlauf.monat` gilt für jeden Kalender; Pfeile und
  Wischen (die Gesten horchen auf der ganzen Liste) blättern alle zugleich. Der
  Monatskopf klebt beim Scrollen oben (`position: sticky`, `top` gleicht das
  Polster von `.gw-blaettern` aus, Hintergrund `--row`, sonst schienen die Tage
  durch).
- **Zellen 38 px hoch statt quadratisch.** Quadratisch wäre jeder Kalender am PC
  über 500 px hoch geworden, am Handy über 300.
- **Sprung zur Gewohnheit:** Der Tipp auf einen Namen unter „heute“ übergibt ihre
  ID (`gewFensterOeffnen("verlauf", id)` → `gewVerlauf.springeZu`), und
  `gewSpringeZuBlock` scrollt ihren Kalender knapp unter den Monatskopf. Das Ziel
  wird nach dem Öffnen gelöscht, damit das Neuzeichnen nach einem Haken nicht
  wegspringt. `gewVerlauf.gewohnheitId` gibt es nicht mehr.
- **Legende und Hinweis** fassen alle Kalender zusammen: „teilweise“, sobald es
  eine Mindestens-Menge gibt, „überschritten“ bei einer Obergrenze, „nicht
  geplant“, wenn irgendein Kalender so einen Tag im Monat hat.

### „Gewohnheiten ›“ führt in die Einstellungen (seit 10.11.2026)

Dritter Wunsch desselben Tages, Hendrik: „wenn ich auf Gewohnheiten klicke, dass
ich in den Einstellungen unter Gewohnheiten lande“. Die Überschrift des
Abschnitts ist jetzt ein Knopf `.fok-titel-knopf` („🔥 Gewohnheiten ›“), am Handy
im Kopf der Kachel (`#fokObenEinstellungen`), am PC in der Überschrift der
Heute-Spalte (`#fokHeuteEinstellungen`). Er ruft
`oeffneEinstellungenBei("gewohnheiten")` (app.js): Einstellungen auf, Reiter
Gewohnheiten vorn, alle Abschnitte zu, und der Reiter wird oben ins Bild geholt,
sonst läge er am Handy unter den globalen Zeilen. Zuerst war die Liste
(Abschnitt „Gewohnheiten“) gleich aufgeklappt, Hendriks erste Wahl; nach dem
Ausprobieren: „nur in den Einstellungen Gewohnheiten, nicht Gewohnheiten neu
öffnen“. Der zweite Parameter (`abschnitt`) bleibt für später in der Funktion.

**Am Handy klappt der Kopf trotzdem weiter.** Er besteht aus zwei Knöpfen
nebeneinander in `.fok-oben-kopfzeile`: links das Wort, rechts `#fokObenKopf` ab
„heute“ über die Bilanz bis zum Pfeil (`flex: 1`, die ganze übrige Breite). Hendriks
Wahl unter drei Skizzen; verworfen: ein ⚙️ im Kopf und „immer offen, ganzer Kopf
führt in die Einstellungen“. Die Schrift sitzt deshalb an der Kopfzeile, beide
Knöpfe erben sie (`font`, `letter-spacing`, `text-transform: inherit` — die
Browser setzen bei Knöpfen alle drei zurück).

## Zeiterfassung (seit 18.10.2026)

Der Knopf ⏱ war bis dahin ein 25-Minuten-Countdown ohne Bezug („Fokusminuten
pro Woche"). Hendriks Auftrag: „Zeit auf ein ToDo buchen, das heißt, ich drücke
oben die Stoppuhr und kann ein ToDo auswählen, woran ich arbeite. Also nicht
einfach nur ein Timer." Code: `zeiterfassung.js` (Client, Präfix `zt`/`zt-`),
`functions/_lib/zeit.js` und `functions/api/zeit/*` (Server), Tabelle
`zeiteintraege` (`schema-fokus.sql`, eingespielt mit `migration-zeiterfassung.sql`).

**Hendriks Entscheidungen (gefragt, nicht angenommen):**

- **Zweck: alles** - Dauer einzelner Aufgaben, Summe pro Liste/Bereich, fokussiert
  bleiben, Nachweis. Dazu sein Satz: „Die Zeit ist eine Ergänzung, sollte nicht auf
  den ersten Blick zu sehen sein, sonst wird das überladen." Deshalb steht **an den
  ToDo-Karten keine Zeit**, und der Einstieg ist **nur der Knopf ⏱** (kein ▶ an der
  Karte).
- **Stoppuhr, zählt hoch.** Der Countdown samt Standarddauer, Ring, Ton und
  Sitzungsende ist weg.
- **ToDo optional** („Ohne ToDo starten").
- **Keine Pause-Taste:** Stopp beendet den Eintrag, Weitermachen ist ein neuer.
  Jeder Eintrag hat so echte Von-bis-Zeiten.
- **Alles im Fenster** hinter ⏱ (Variante 1 seiner ASCII-Vorschau): oben Uhr bzw.
  Auswahl, darunter „Heute gebucht" mit Stift, „+ Zeit nachtragen", „Statistik ›".
- **Bearbeiten, löschen, nachtragen** - alles erlaubt.
- **Deckel bei 4 h + Hinweis**, falls man das Stoppen vergisst.
- **Statistik gruppiert und aufklappbar**: Liste › Bereich › ToDo, darunter die
  Einträge; **CSV-Export**; **Serien-ToDos zusammen**.
- **Abhaken stoppt die Uhr**, wenn sie auf genau diesem ToDo läuft.

**Meine Entscheidungen, im Bericht genannt:** Einträge unter 10 Sekunden werden
beim Stoppen/Wechseln verworfen (`MIN_SEK`, Fehlgriff); alte Fokus-Sitzungen sind
als „Ohne ToDo" übernommen; die Zeit ist persönlich, auch bei geteilten Listen;
Woche ab Montag mit KW, Monat, Jahr; Reiter in den Einstellungen heißt weiter
„Timer".

**Zweite Runde am selben Abend** (Hendrik: „Guter Ansatz, noch ein paar
Verbesserungen", wieder mit ASCII-Skizzen gefragt):

- **Dropdown statt Suche** („muss ich selber das ToDo suchen, finde ein
  Dropdown-Menü besser, wo die ToDos nach Bereichen sortiert und farblich markiert
  sind"): alle Listen, gruppiert nach Liste › Bereich, Farbstreifen des Bereichs,
  oben ein Feld zum Eingrenzen. **Auswählen, dann „▶ Starten"** (nicht: Tipp
  startet sofort). Die Vorschläge „Heute fällig"/„Zuletzt" sind damit weg.
- **„Wechseln" ist weg** („ich wähle ein ToDo aus und arbeite daran, warum
  wechseln"). Bei laufender Uhr steht das ToDo als dasselbe Dropdown oben; eine
  Wahl dort ordnet die laufende Uhr **ab ihrem Start** zu („wenn ich ohne ToDo
  arbeite, soll ich während der Zeit ein ToDo hinzufügen [können], dann wird von
  Beginn an die Zeit darauf gebucht") - auch zum Korrigieren eines Fehlgriffs.
  Darunter nur ein runder Stopp-Knopf (die alten Knöpfe fand er „optisch nicht
  schön").
- **„Heute gebucht" einklappbar**, standardmäßig zu („ist zu viel").
- **Nachtragen** mit Kopf wie die Fenster, Dropdown, Tag Heute/Gestern/Kalender,
  Von–Bis und Dauer-Knöpfen (statt Beginn + Dauer).
- **Statistik: vierter Zeitraum „Gesamt"** („wie viel Zeit gesamt in einige ToDos
  bzw. Bereiche geflossen ist") statt einer zweiten Zahl in jeder Zeile.

Meine Calls dazu: Ohne Bereich steht in jeder Liste zuletzt; ToDos mit Termin
zuerst (früheste oben), dann die ohne in Board-Reihenfolge; der Filter trifft
auch Bereichsnamen (dann der ganze
Bereich); „Heute gebucht" merkt sich den offenen Zustand nicht, jedes Öffnen
startet zu; die Auswahl springt nach dem Stoppen auf „Ohne ToDo" zurück.

**Termin im Dropdown (18.10.2026):** jedes ToDo mit Termin trägt rechts einen
kleinen Chip mit dem Datum (`.zt-dd-termin`, Kurzform `03.11.`, das Jahr nur
bei einem anderen als dem laufenden). Rot (`.dringend`) nach derselben Regel
wie der Streifen am Board (`isUrgent`: überfällig, heute, morgen), sonst gelb.
Vorher stand nur bei überfällig/heute ein rotes Wort, Zukunftstermine gar
nicht. Hendrik wählte den Chip gegen „Farbpunkt vor dem Namen" und „Streifen
links wie am Board" (der Bereichsstreifen sitzt dort schon links) und „wie am
Board" gegen „nur heute rot". (Der Streifen kam am 19.10.2026 doch, siehe
nächster Absatz - da ist der Bereichsstreifen nämlich weg.)

**Dritte Runde, 19.10.2026** (Dropdown und geschlossener Knopf, wieder per
ASCII-Skizzen gefragt):

- **Bereich als Farbton statt Streifen.** Der ganze Bereich (Name + ToDos) liegt
  auf `--zt-farbe` zu `--ton-anteil` (11 %, dunkel 15 %) gemischt mit `--bg`, genau
  wie `--col-ton` an der Spalte am Board. `--ton-anteil` steht an `.zt-dd`,
  `.zt-dd-knopf` und `.zt-dd-panel` selbst, weil er sonst nur in `.column[data-farbe]`
  gilt. Auch der geschlossene Knopf ist getönt. „Ohne Bereich" bleibt ungetönt.
- **Termin-Streifen links** an Zeile und Knopf wie an der Karte (`data-termin="rot"`
  = dringend, `"gelb"` = anderer Termin; `ztTerminAmpel`), der Chip bleibt rechts.
  Der **geschlossene Knopf zeigt den Termin jetzt auch** (Chip vor dem Pfeil +
  Streifen), Hendrik hat es so bestätigt. Alle Zeilen haben 4 px transparenten
  linken Rand, damit der Text mit und ohne Termin bündig steht.
- **Listenname nur bei mehreren Listen** („Meine ToDos ist mir zu präsent"): bei
  `listen.length <= 1` entfällt die Listen-Überschrift in der Auswahl und der
  Listenname in der grauen Zeile des Knopfs (`ztOrtVon`); bei mehreren ist die
  Überschrift klein und blass statt Großbuchstaben. Statistik und „Heute gebucht"
  blieben unverändert.
- **Über-Thema** (die Gruppe im Bereich, `themen` / `themaId`): in der Auswahl als
  kleine graue Zwischenüberschrift, die ToDos eingerückt darunter (freie ToDos
  zuerst, wie am Board); im Knopf in der grauen Zeile „Projekte › Kapitel 3".
  Der Filter trifft auch Themennamen (dann das ganze Thema). Das Thema wird nicht
  mit gebucht, es kommt live vom ToDo - für ein gelöschtes ToDo fehlt es. Aus
  Versehen als „Termin" gelesen: Hendriks „Tehma" war das Thema.
- **Umhängen bei laufender Uhr fragt nach** (Hendrik am selben Abend: „geht das
  sofort, das soll mit einer Meldung oder gar nicht gehen"): stand die Uhr schon
  auf einem ToDo und er wählt im Dropdown ein anderes (oder „Ohne ToDo"), kommt
  vorher `bestaetigen()` („Zeit umbuchen?", die bisherige Dauer, von › auf).
  Meine Wahl zwischen „Meldung" und „gar nicht": Rückfrage, damit das
  Korrigieren eines Fehlgriffs möglich bleibt. **Ohne ToDo bis dahin bleibt
  sofort**, so war es gewollt („dann wird von Beginn an die Zeit darauf
  gebucht"). `bestaetigen()` hat dafür die Option `neutral: true` (blauer statt
  roter Knopf).

**Uhr auf ein ToDo ziehen (02.11.2026).** Hendrik fand die Auswahl im Fenster
„umständlich“ (⏱, Liste aufklappen, ToDo suchen, Starten) und startet die Uhr am
Rechner. Jetzt zieht man ⏱ mit der Maus auf eine Karte am Board oder eine
ToDo-Zeile der Heute-Ansicht, und die Uhr läuft darauf, ohne Fenster, mit
Meldung „Uhr läuft auf …“. Seine Wahl aus drei Fragen (mit Vorschau):
- **Läuft die Uhr schon, wird neu gestartet**, nicht umgebucht: die bisherige
  Zeit bleibt beim alten ToDo („42 Min auf „Mathe“ gebucht, Uhr läuft auf
  „Englisch““). Geht über `/start`, das eine laufende Uhr ohnehin beendet und
  bucht (unter 10 s verworfen). Gleiches ToDo noch einmal: nur „läuft schon“.
- **Nur Ziehen**, kein ⏱ an den Karten (auch nicht beim Drüberfahren).
- **Das Fenster bleibt, wie es ist** (auswählen, dann Starten).

Technik (`zeiterfassung.js`, Abschnitt „Uhr auf ein ToDo ziehen“): natives
HTML5-Ziehen, `draggable` an den `.timer-knopf` **nur bei
`(hover: hover) and (pointer: fine)`** - am Finger soll langes Drücken auf ⏱
nichts ziehen. `dragover`/`drop` hängen am Dokument (Board und Heute-Ansicht
zeichnen ständig neu) und reagieren nur, solange die Uhr am Zeiger hängt
(`ztZiehtUhr`); die Ablage-Zonen des Boards steigen umgekehrt aus, solange kein
`draggedId`/`draggedCat`/`draggedThema` gesetzt ist. Ziel ist `li.todo[data-id]`
(aktive Liste) oder `.kal-todo-zeile[data-id]` (trägt `data-board`, gesetzt in
`baueEintrag`), nur offene ToDos. Das Ziel trägt beim Darüberziehen `.zt-ziel`,
denselben Ring wie eine angesprungene Karte. Der Tooltip an ⏱ erklärt das Ziehen.
Getestet mit nachgebauten DragEvents, ein echter Mauszug war im Testbrowser
nicht möglich.

### Daten

`zeiteintraege`: `start`/`ende` in UTC (`ende` NULL = die Uhr läuft, höchstens
eine je Nutzer), `datum` = lokaler Tag des Starts (danach gehen Statistik und
„Heute"), `todo_id` plus **Schnappschuss** `todo_text`, `liste_name`,
`bereich_name`, dazu `gekappt` und `nachgetragen`. Die Dauer wird nicht
gespeichert, sondern per `strftime('%s')` aus `start`/`ende` gerechnet - so gibt
es nur eine Wahrheit, wenn jemand Von oder Bis korrigiert.

**`todo_id` ist absichtlich KEIN Fremdschlüssel.** `PUT /api/todos` schreibt eine
Liste bei jedem Speichern komplett neu (DELETE + INSERT mit denselben ids). Ein
`REFERENCES todos(id)` mit `SET NULL` hätte bei jedem Speichern alle Buchungen
vom ToDo gelöst, mit `CASCADE` gelöscht. Wer hier „aufräumt", verliert alle
Zeiten. Aus demselben Grund steht der Schnappschuss daneben: ist das ToDo weg
(gelöscht, Liste verlassen), zeigt die Statistik den Namen von damals. Solange es
das ToDo gibt, nimmt die App die **aktuellen** Namen aus `listen`/`daten`
(`ztFindeTodo`) - umbenannt oder verschoben zählt richtig.

Der Server prüft beim Buchen nur die Form der ToDo-Felder, nicht, ob es das ToDo
gibt: ein gerade angelegtes ToDo ist vielleicht noch nicht gespeichert, und die
Felder verraten niemandem etwas (der Eintrag gehört dem Nutzer, aufgelöst wird
in der App mit deren eigenen Listen).

### Endpunkte (`functions/api/zeit/`)

| Pfad | Was |
|---|---|
| `GET /api/zeit?heute=` | laufende Uhr, heute fertig Gebuchtes, gekappte Einträge (Hinweis). Bis zur zweiten Runde auch `zuletzt` (zuletzt bebuchte ToDo-ids) - mit der Vorschlagsliste weggefallen |
| `POST /api/zeit/start` | `{ heute, todoId?, todoText?, listeName?, bereichName? }` - beendet eine noch laufende Uhr (anderer Tab/anderes Gerät) und startet neu; Antwort `laeuft`, `beendet` |
| `PUT /api/zeit/laufend` | `{ todoId?, todoText?, listeName?, bereichName? }` - gibt der laufenden Uhr ein ToDo (oder keins), **ab ihrem Start**, ohne sie anzuhalten; 409, wenn keine läuft (auch wenn sie gerade gekappt wurde) |
| `POST /api/zeit/stop` | hält an; `beendet: null`, wenn nichts lief, gekappt oder unter 10 s verworfen |
| `GET /api/zeit/eintraege?von=&bis=` | fertige Einträge eines Zeitraums (höchstens 400 Tage), neueste zuerst; `?alle=1` statt von/bis = alles seit Beginn (Zeitraum „Gesamt") |
| `POST/PUT/DELETE /api/zeit/eintrag` | nachtragen / korrigieren (`id`, `start`, `ende` als ISO, `datum`, Buchung) bzw. `{ id, gekapptOk: true }` / löschen. Die laufende Uhr ist hier nicht zu haben (409 bzw. 404) |

Geprüft wird: Bis nach Von, höchstens 24 h, Ende nicht in der Zukunft (2 Minuten
Spielraum), Datum gültig. Über Mitternacht rechnet der Dialog selbst: liegt Bis
nicht nach Von, ist es der nächste Tag (23:30–0:30 = 1 h).

### Der Deckel

**Gekappt wird beim Lesen**, nicht per Zeitplan: `laufenderEintrag()` in
`_lib/zeit.js` setzt bei mehr als 4 h `ende = start + 4 h` und `gekappt = 1`, und
JEDER Weg, der nach der laufenden Uhr fragt (Fenster laden, Start, Stopp), geht
dort durch. Läuft die App, holt der Sekundentakt bei 4 h den Stand neu und meldet
es in der Snackbar. Danach: gelber Punkt am Knopf (`.timer-knopf.hinweis`) und
ein Hinweis oben im Fenster mit „Korrigieren" (Dialog; jede Korrektur setzt
`gekappt = 0`) und „Passt so" (`gekapptOk`).

### Das Fenster hinter ⏱ (`#timerPopup`)

- **Seit 19.11.2026 keine aufklappende Liste mehr, sondern eine Zeile mit eigener
  Seite** - siehe „Knöpfe nach Apple je Gerät, Zeit-Auswahl als Seite“. Der Rest
  dieses Punkts beschreibt den Stand davor.
- **Dropdown** (`ztDropdown`, dreimal: vor dem Start `ztDdStart`, bei laufender
  Uhr `ztDdLaufend`, im Dialog `ztDdDialog`): ein Knopf wie ein Auswahlfeld (Name,
  darunter Liste · Bereich, links der Farbstreifen) und darunter **im Fluss** eine
  aufklappende Liste - kein schwebendes Menü, so passt sie in jedes Fenster und
  blättert selbst (`max-height`). Bewusst kein `<select>`: das zeigt keine Farben,
  am iPhone schon gar nicht. Inhalt (`ztGruppen`): oben „Ohne ToDo", dann je Liste
  (Reihenfolge von `listen`) ihre Bereiche in Board-Reihenfolge, „Ohne Bereich"
  zuletzt, nur offene ToDos. Mit Termin zuerst. Das Feld oben grenzt ein (ToDo-Text oder
  Bereichsname), Enter nimmt den ersten Treffer, Fokus nur mit Maus (sonst klappte
  am Handy die Tastatur über die Liste). Ein Klick daneben klappt zu (Handler in der
  Einfangphase, weil der Klick auf einen Eintrag die Liste neu baut), Escape auch.
  Die Farbe kommt nur aus der Palette `FARBEN` (`ztFarbwert`), nie als freier Text in
  einen style-Wert.
- **Vor dem Start:** Dropdown (steht auf „Ohne ToDo"), darunter „▶ Starten".
- **Uhr:** oben das Dropdown mit dem laufenden ToDo („Ohne ToDo – jetzt
  zuordnen"), eine Wahl schickt `PUT /api/zeit/laufend`; darunter die Zeit h:mm:ss
  und der runde Knopf „Stoppen" (`.zt-stopp`, Kreis mit Quadrat aus CSS). Am Knopf in
  der Kopfzeile m:ss bzw. h:mm:ss (am Handy ohne Symbol, wie vorher).
- **Heute gebucht:** eine Zeile mit der Summe (`#ztHeuteKopf`), ein Tipp klappt die
  Einträge mit `datum` = heute auf (neueste zuerst, Stift öffnet `#ztDialog`). Jedes
  Öffnen des Fensters startet zu. Die laufende Uhr zählt nicht mit.
- **Dialog:** Kopf mit Titel links und ✕, Dropdown, Tag (Knöpfe Heute/Gestern,
  daneben das Datumsfeld), Von – Bis, Dauer-Knöpfe 15/30/60/120 min (setzen Bis =
  Von + Dauer; der passende ist hervorgehoben), darunter „= 1 h 30". Die leere
  Fehlerzeile ist ausgeblendet (`.lock-msg:empty`), sonst stand eine Lücke über den
  Knöpfen.
- **Neu gezeichnet** bei jedem `render()` der App (`window.zeitNeuZeichnen`), damit
  ein umbenanntes oder erledigtes ToDo sofort stimmt; geladen beim Öffnen, nach
  jeder Aktion und beim Zurückkehren in den Tab.
- **Abhaken:** `toggleDone` in `app.js` ruft `window.zeitBeiAbhaken(id)`.
- **Oben fest** wie die Einstellungen (`#timerPopup`, `#ztDialog`, `#zeitFenster`
  in der Gruppe mit `--ein-abstand-oben`): das Dropdown klappt auf und zu.
- **Schließen von innen nach außen** (offenes Dropdown, Dialog, Statistik, Fenster): Escape in der
  Einfangphase, Zurück-Taste über `window.zeitSchliesseOberste` in
  `schliesseObersteEbene` (kalender.js). Solange eines offen ist, keine
  Rand-Wischgeste (`window.zeitFensterOffen` in `darfGeste`).
- **Reihenfolge im DOM:** `#timerPopup`, `#zeitFenster`, `#ztDialog` - der Dialog
  muss hinter beiden stehen, er wird aus beiden geöffnet und legt sich bei
  gleichem z-index nur über das, was vor ihm steht.

### Statistik (`#zeitFenster`)

Woche (Mo–So, „KW 42 · 12.10.–18.10.2026"), Monat, Jahr und **Gesamt** (seit dem
ersten Eintrag, „seit 15.08.2026"); ‹ › blättert, › endet beim laufenden Zeitraum,
bei „Gesamt" sind die Pfeile unsichtbar (Platz bleibt, damit nichts springt). Gesamt
hat einen Balken je Monat, ab 13 Monaten nur noch mit Jahreszahl am Januar, über 24
Monate einen je Jahr. Balken pro Tag bzw. Monat (Monat ohne Zahlen, Wert im
Tooltip - 31 Zahlen haben keinen Platz). Darunter der Baum (`ztBaueBaum`):
**Liste › Bereich › ToDo**, ToDos ohne Bereich direkt an der Liste, Blätter mit
gleichem Namen im selben Bereich zusammengefasst (Serien), „Ohne ToDo" als letzte
Zeile; standardmäßig zu, aufgeklappt bleibt beim Blättern. Ganz unten die
Einträge (erst 30, dann „Alle anzeigen").

**CSV** entsteht im Browser aus den geladenen Einträgen: Semikolon und BOM (ein
deutsches Excel öffnet sie per Doppelklick richtig), Stunden mit Komma, älteste
zuerst. Felder, die mit `= + - @` beginnen, bekommen ein Hochkomma - sonst läse
Excel einen ToDo-Text wie „=1+1" als Formel. Dateiname
`zeiterfassung-2026-KW42.csv` / `-2026-10` / `-2026` / `-gesamt` (das Jahr einer KW
ist das ihres Donnerstags).

### Übernommen und abgebaut

- `migration-zeiterfassung.sql` kopiert die alten Fokus-Sitzungen (`echte_min > 0`)
  als „Ohne ToDo" (gleiche ids, `INSERT OR IGNORE`, mehrfach ausführbar).
  `fokus_sitzungen` bleibt stehen und wird nicht mehr gelesen.
- Gelöscht: `functions/api/fokus/start.js`, `stop.js`, `pause.js`, das Fenster
  „Fokuszeit" (`#fokuszeitFenster`, `gewZeichneFokuszeit`), die Standarddauer in den
  Einstellungen, der Countdown-Teil von `fokus.js` samt Ton und
  Browser-Benachrichtigung am Sitzungsende. `GET /api/fokus` liefert nur noch die
  Zaehlweise der Flamme. Ein alter, noch geladener Client bekommt für Start/Stopp
  405 und zeigt „Start fehlgeschlagen" - bis zum nächsten Laden.
- Konto löschen räumt `zeiteintraege` mit ab (`_lib/loeschen.js`).

**Lokal getestet** (18.10.2026, `wrangler pages dev`, Browser-Pane bei 1024/1500 px
und 375 px, hell und dunkel): Start, Wechseln, Stopp, Abhaken stoppt, Fehlgriff
unter 10 s, Nachtragen über den Dialog, über Mitternacht, Bearbeiten, Löschen,
alle Fehlerfälle der API, der Deckel (Start in der lokalen DB um 5 h
zurückgesetzt), Korrigieren aus dem Hinweis, Statistik Woche/Monat/Jahr und
Blättern, CSV-Inhalt, Einstellungen, Escape, doppelte IDs. **Ungeprüft:** das
echte Herunterladen der CSV am Handy (iOS öffnet Blob-Downloads je nach Version
als Vorschau), Excel selbst, und das Zusammenspiel zweier Geräte live.

**Zweite Runde lokal getestet** (gleicher Abend, 717/1024 px und 375 px, hell und
dunkel, mit Bereichsfarben in den Testdaten): Dropdown zu/auf, Farben, Eingrenzen +
Enter, echter Klick auf Knopf und Eintrag, Starten, Zuordnen bei laufender Uhr
(gleicher Eintrag, gleicher Start, auch zurück auf „ohne"), Stopp bucht die ganze
Zeit aufs zugeordnete ToDo, 409 ohne laufende Uhr, Heute-Zeile auf/zu, Dialog mit
Heute/Gestern und Dauer-Knöpfen (auch über Mitternacht), Bearbeiten, Gesamt (auch
über Monate mit Lücke; über ein und zwei Jahre nur rechnerisch), CSV-Dateiname,
Escape-Reihenfolge, Klick daneben, Abhaken stoppt, doppelte IDs. Einmal ging das
Fenster beim ersten echten Klick aufs Dropdown zu - danach nicht mehr
nachstellbar, auch nicht mit Protokoll aller Klick- und popstate-Ereignisse.
Vermutlich der vorher abgebrochene Klick des Test-Werkzeugs; falls es live
auftritt: hier weitersuchen.

## Drei Fehler am 23.11.2026

**Google-Termin ganztägig ↔ Uhrzeit** ließ sich nicht umstellen. Ursache und
Lösung stehen unter „Google Kalender“ (PATCH führt `start`/`end` zusammen).

**„Gespeichert ✓“ lag am iPhone auf dem Kopf der Heute-Kachel.** Die Regel
`.topbar > .save-status { position: absolute; top: 100% }` (vom 18.11.2026,
gedacht für den PC) galt überall. Am Handy ist die Kopfzeile bei nur einer
Liste 0 px hoch, weil der Listenname ausgeblendet ist; „unter der Kopfzeile“
war damit mitten im Titel „Heute“. Jetzt:

* Ab 1000 px (`html.breit`, dort stehen `.kopf-knoepfe`) bleibt der Text
  absolut unter dem Listennamen, wie bisher.
* Darunter steht er rechts in der Titelzeile (Regel „Kopfzeile: nur
  Listenname und Gespeichert“ in `max-width: 999px`).
* Bis 560 px ohne sichtbaren Listennamen zeigt die Zeile nur Fehler
  („Server nicht erreichbar“, „Nicht gespeichert“). Hendriks Wahl: „Gespeichert
  ✓“ und „Speichere …“ hätten dort nur Platz bekommen, indem die ganze Seite bei
  jedem Abhaken 1,8 s lang um 18 px nach unten und zurück springt. Mit mehreren
  Listen steht der Name als Umschalter da, dann erscheint auch „Gespeichert ✓“.

**Offline-Kaltstart vom Home-Bildschirm** ging nicht, wenn die App vorher ganz
geschlossen war. `curl -I https://todo.it-wolf.org/index.html` bestätigt den
`308` auf `/`. Ursache und Lösung unter „Offline“ (App-Shell und Daten).

**Lokal getestet** (`wrangler pages dev`, Chromium per Playwright, iPhone-13-Format):

* Google: `aendere()` und `aendereTermin()` gegen ein nachgebautes Google, das
  PATCH wie Google zusammenführt und `null` als Löschen versteht. Alter Stand:
  alle sieben Umstellungen (Einzeltermin, Einzeltermin mit neuer
  Wiederholung, „dieser“ und „alle“ jeweils in beide Richtungen,
  `aendereTermin`) mit 400. Neuer Stand: alle durch; die Gegenproben ohne
  Typwechsel laufen wie vorher.
* Kopfzeile: iPhone mit einer und mit zwei Listen, iPad 820 px, PC 1200 px
  (Lage am PC pixelgleich mit vorher).
* Offline-Kaltstart: Service Worker online installiert, alle Tabs zu,
  HTTP-Cache geleert (sonst kennt Chromium den 308 schon), dann neu geöffnet.
  Mit v82: `/index.html` und `/?beitreten=…` scheitern ohne Netz mit
  `net::ERR_FAILED`, bei hängendem Netz kommt nach 15 s nichts. Mit v83: ohne
  Netz alle drei Adressen in unter 0,1 s mit den ToDos aus dem lokalen Stand,
  bei hängendem Netz die Hülle nach 3,1 s, die ToDos 5 s später.
* Langsames Netz (jede Antwort 9 s verzögert): erst der lokale Stand mit
  „Server nicht erreichbar“, nach Eintreffen der Antwort ein inzwischen auf dem
  Server angelegtes ToDo, Meldung und Banner weg. Ohne lokalen Stand keine
  Leermeldung zwischendurch.

**Ungeprüft:** Safari selbst (hier gibt es nur Chromium) und der echte
Kaltstart vom Home-Bildschirm am iPhone; der echte Google-Rundlauf (lokal
ohne Zugangsdaten). Im Test mit HTTP/1.1 kam die späte Start-Antwort erst nach
gut 30 s, weil sie hinter den Hintergrund-Abrufen des Service Workers im Pool
von sechs Verbindungen wartete. Live läuft HTTP/2, dort gibt es diese Grenze
nicht; um die Bandbreite konkurrieren die Abrufe trotzdem (wie vorher auch).

## Neu-Fenster: Plus, deckungsgleich, Klick daneben (seit 23.11.2026)

Vier Wünsche von Hendrik in einer Runde (Handy/PC, mit Screenshot der beiden
Neu-Fenster):

- **Kleines ＋ bei Bereich und Thema** (`anlegen.js`, Markup in `index.html`):
  tippt man es, fragt `textEingabe` nach dem Namen, legt den Bereich bzw. das
  Thema an und wählt es gleich aus - das Fenster bleibt offen, Titel und Notiz
  bleiben stehen. Gilt auf allen Geräten; der Link „Neuer Bereich“ unten und
  der ganze Bereich-Modus des Fensters (Reiter „Bereich“, `anlegenArt`) sind
  entfallen. Die Zeile „Thema“ erscheint jetzt, sobald ein echter Bereich
  gewählt ist - auch ohne vorhandene Themen, sonst ließe sich das erste hier nie
  anlegen. `addThema` (app.js) gibt dafür die neue id zurück. Aus dem Kalender
  heraus (`vorgabe.ohneBereich`) fehlt das ＋ am Bereich weiterhin (Hendriks Wahl
  vom 19.11.: dort ergibt ein neuer Bereich keinen Sinn). Escape in der Eingabe
  schließt nur sie, nicht das Fenster dahinter (Guard auf `.eingabe-popup`, wie
  in `bearbeiten.js`).
- **Tastatur bei neuem Termin am Handy**: `anlegenZumTermin` und
  `oeffneTerminFormular` springen jetzt auch am Touchgerät ins Titelfeld (vorher
  nur am Rechner - „die Tastatur schöbe das halbe Fenster weg“). iOS öffnet die
  Tastatur nur, wenn `focus()` noch im selben Tipp läuft; das tut es (Tipp auf
  „Termin“ bzw. auf das runde ＋ → synchron bis `focus()`). Nur für NEUE Termine,
  nicht beim Ansehen/Bearbeiten.
- **ToDo ↔ Termin deckungsgleich**: Das Neu-Fenster und das Termin-Formular sind
  zwei Fenster (`#anlegenPopup`, `#kalTerminPopup.wie-neu`). Im Termin saßen Kopf
  und Umschalter 12 px höher (`.anlegen-box > .blatt-kopf { margin: 12px 0 -2px }`
  greift nur beim direkten Kind, der Termin-Kopf steckt in `.kal-form-inhalt`),
  und die Knopfreihe klebte 10 px statt 26 px unter der letzten Gruppe. Zwei
  Regeln am Ende von `style.css` gleichen das an; gemessen jetzt identisch bei
  1440 px und 375 px (Kopf, Umschalter, Titelfeld). Die Höhe richtet sich weiter
  nach dem Inhalt (Hendriks Wahl). Rest: 0,5 px bei der Notiz-Höhe, nicht sichtbar.
- **Klick neben das Fenster speichert** (statt zu verwerfen): `ToDo bearbeiten`
  (`bearbeiten.js`, ruft `speichereBearbeiten`) und `Termin bearbeiten`
  (`kalender.js`, nur im Modus „bearbeiten“, ruft `speichereTermin`). Bei leerem
  Titel bleibt das Fenster offen. ✕, Abbrechen und Escape verwerfen weiter; das
  Neu-Fenster und die reine Termin-Ansicht schließen beim Klick daneben nur - ein
  Versehen legte sonst einen ToDo oder einen Google-Termin an.

**Lokal getestet** (`wrangler pages dev`, Browser-Pane 1440 px und 375 px mit
Touch): Plus am Bereich und am Thema (Dialog, Auswahl, Titel bleibt, ToDo landet
im neuen Bereich/Thema), Escape im Dialog, Klick daneben in allen
Bearbeiten-Fällen (speichert / leerer Titel / Abbrechen / Escape / Klick ins
Fenster), Termin mit gestubbtem `terminAnfrage` (bearbeiten → PUT, neu/Ansicht
schließen nur, ohne Titel offen), Lage der beiden Fenster per
`getBoundingClientRect`. **Ungeprüft:** ob die Tastatur am echten iPhone
tatsächlich aufgeht (im Test-Browser nur `document.activeElement` geprüft) und
der echte Google-Speichern-Weg beim Klick daneben.

## Liquid Glass, Fenster „Bereich“, ＋ an Bereich und Thema (seit 23.11.2026, abends)

Hendrik wählte aus den Entwürfen in `Documents/Claude-Code/ToDo-Entwurf-Liquid-Glass`
(Jetzt | Idee A | Idee B) **Idee A** (gleicher Aufbau, Glas-Material) plus einzelne
Stücke aus B, dazu zwei eigene Wünsche:

- **Glas-Block am Ende von `style.css`** („Liquid Glass“): Glas nur in der
  Bedienebene (schwebende Leiste unten, Kopf-Knöpfe, Fenster/Blätter, Knöpfe,
  Umschalter mit heller „Linse“), Inhalt bleibt feste Fläche, rundere Formen
  (Inhalt 22 px, Gruppen 20 px, Fenster 30 px, Handy-Blätter 40 px oben). Alle Werte
  als Variablen mit eigenem Satz für `data-theme="dark"`. Mit „Transparenz
  reduzieren“ (`prefers-reduced-transparency`) feste Flächen. Die Leiste wird beim
  Runterscrollen schmaler (`html.leiste-klein`, `navKopfKlein` in navigation.js).
  Die Einstellungs-/Zeit-/Hilfe-Fenster reichen am Handy jetzt bis unten
  (z-index 57, unter der Leiste), damit der Inhalt unter dem Glas durchscrollt.
- **Fenster „Bereich“** (`bereichFenster` in app.js): Name, 12 Farben + keine,
  bei bestehenden „Bereich löschen“ (mit der Rückfrage aus `deleteCategory`).
  Öffnet sich am ＋ der Zeile „Bereich“ im Neu- UND Bearbeiten-Fenster und mit einem
  Klick auf den Bereichsnamen. Dafür entfallen die aufklappende Werkzeugzeile
  (Farbpunkt, „＋ Thema“, `toggleThemaWerkzeuge`) und das Umbenennen per Doppelklick.
  Themen: ＋ der Zeile „Thema“ im Neu- und Bearbeiten-Fenster; umbenennen/auflösen
  weiter per Doppelklick auf den Thema-Namen.
- **Rundes ＋ rechts oben** im Bereichskopf (jetzt auch am Handy) und im Thema-Kopf
  (vorher ausgeblendet): Neu-Fenster mit Bereich bzw. Bereich + Thema vorgewählt
  (`oeffneAnlegen({ bereich, thema })`).
- **Schnellwahl „Heute · Morgen · Am Wochenende“** unter den Zeilen im Neu-Fenster
  (setzt „bis“, erneut tippen nimmt es zurück; Wochenende = nächster Samstag).
- **Aus Idee B:** am Handy der Listen-Umschalter („Meine Liste ▾“, nur bei mehreren
  Listen) als Glas-Kapsel, „Heute“ mit Überschriften und zwei Gruppen statt EIN Block
  (Reihenfolge ToDos vor Terminen bleibt, siehe Kommentar in `zeichneTagesliste`).
  Gewohnheiten, Zeit-Statistik und Hilfe: Glas-Knopf „‹ Einstellungen / ‹ Zeit /
  ‹ Heute“ oben links und großer Titel statt „Fertig“ (`setzeZurueck` in app.js).

**Lokal getestet** (`wrangler pages dev`, 1440 px und 375/390 px, hell und dunkel,
Aufnahmen aller Bildschirme per `ToDo-Entwurf-Liquid-Glass/werkzeug/aufnahme.mjs
--aus=nachher`): Bereich bearbeiten (Name, Farbe, Spaltenfarbe), neuer Bereich aus
Neu- und Bearbeiten-Fenster samt Farbe und Auswahl, neues Thema aus dem
Bearbeiten-Fenster, Löschen mit Rückfrage, ＋ am Thema-Kopf (Bereich + Thema
vorgewählt), Schnellwahl. **Ungeprüft:** echtes iPhone (Unschärfe-Leistung,
Schmalerwerden beim Scrollen mit Gummiband-Effekt), echte Maus-Hover.

## Gleitende Schalter, Wischen mit Schwung, Titel-Kapsel, Darkmode (seit 24.11.2026)

Hendriks Liste vom 24.11. (sieben Bilder, Rückfragen per AskUserQuestion; jedes Mal
seine Wahl = meine Empfehlung):

- **Schalter-Linse gleitet** (`schalter.js`, neu; Block „Gleitende Schalter-Linse“ am
  Ende von `style.css`). Behälter: `.anlegen-reiter` (Neu: ToDo | Termin), `.ein-reiter`
  (Einstellungen, Gewohnheiten), `.gw-pillen` (Zeiträume der Statistiken) und die Leiste
  `#fusszeile`. Die helle Fläche war der Hintergrund des gewählten Knopfs (sprang); jetzt
  ist sie das `::before` des Behälters (Klasse `.hat-linse`), dessen Lage `--lx/--lb/--lt/--lh`
  das Skript setzt. **Pseudo-Element statt echtem Kind**, weil `anlegen.js` & Co. über
  `.children` laufen und ein Extra-Kind mitzählen würde. Tippen = gleiten auf der Feder
  (`--feder`: gedämpfte Schwingung, ~4 % Überschwingen, als `linear()` zur Laufzeit
  berechnet; Rückfall `cubic-bezier`); Ziehen = Linse folgt dem Finger (wächst etwas),
  beim Loslassen wählt der nächste Knopf (`.click()`, den Nachklick des Browsers
  schluckt `schalterKlickSperre`). In der Leiste zieht nur, wer auf ToDos/Kalender/Zeit/
  Einstellungen beginnt, nicht auf „Neu“; welcher Knopf gilt, entscheidet dasselbe wie
  das CSS (offenes Fenster vor Ansicht).
- **ToDo ↔ Termin sind zwei Fenster** (`#anlegenPopup`, `#kalTerminPopup.wie-neu`) mit je
  eigenem Schalter. Damit die Linse trotzdem hinübergleitet, tragen beide
  `data-schalter="anlegen"`: der neue Schalter startet dort, wo der verschwundene seine
  Linse hatte (`schalterGeber`, Spender-Index `z.index`; nach einem Zug der Zielknopf).
- **Wischen am ToDo** (Finger): Knöpfe sind runde Kapseln mit Abstand (46 px + 6 px, links 6,
  rechts 10 px Rand; JS-Konstanten `WISCH_KNOPF`/`WISCH_RAND_ZU` müssen dazu passen),
  die Zeile fährt auf der Feder ein, beim Loslassen entscheidet ab 0,3 px/ms das Tempo
  (kurzer schneller Strich öffnet/schließt), sonst die Stelle (halb offen); jenseits des
  Endes zieht ein Gummiband (`gummiband()`, 55 %-Kurve) statt 30 %-linear.
- **Titel als Glas-Kapsel** am PC/iPad (ab 561 px), 46 px hoch wie die Knopfgruppe, auch bei
  einer einzigen Liste (dann nur Anzeige). Bis dahin hatte der Umschalter am PC ein
  eckiges Rechteck (die Rundung galt nur unter 561 px). Breite am PC `100% − 150 px`
  (die alten 40 % schnitten „Meine Liste“ in der schmalen Spalte zu „Mein…“ ab).
- **„Gespeichert ✓“** am PC jetzt ein normales Feld der Kopfzeile, rechtsbündig links neben
  der Knopfgruppe (`html.breit .topbar > .save-status`, `flex: 0 1 auto`, Ellipse); die
  alte Absolut-Lösung (`left: 2px; top: 100%`) lag halb auf dem ersten Bereich.
- **Zeiterfassung**: Titel 26 px/800 mit 24 px Luft oben (vorher 4 px Polster, 20 px Titel).
- **Neu-Fenster: Klick daneben legt das ToDo an** (Titel nötig; leer = nur schließen). Es
  zählt nur, wenn schon das Drücken draußen begann (`anlegenDruckDraussen`) - wer im
  Titelfeld Text markiert und neben dem Fenster loslässt, bekommt kein ungewolltes ToDo.
  **Beim Termin bleibt es beim Schließen** (er landete sonst sofort bei Google); der
  Klick-daneben-speichert-Fall beim Bearbeiten (23.11.) gilt unverändert.
  **Korrigiert am selben Tag (Runde 2):** Hendrik wollte es auch beim Termin - jetzt
  speichert ein Klick daneben auch den NEUEN Termin (`kalTerminPopup`, kalender.js; mit
  Titel; ohne Titel schließt er nur, beim Bearbeiten bleibt das Fenster offen).
- **Termin = ToDo-Optik**: die Knopfreihe des Termin-Formulars (`.kal-fuss-knopf`) war flach
  grau/blau, die des ToDos (`.btn`) Glas mit Leuchten - jetzt gleich. Fenstergröße und
  Lage waren schon deckungsgleich (gemessen: 420 px breit, gleiche Oberkante).
- **„Gewohnheiten ›“** (Kachel am Handy, Spalte am PC) öffnet jetzt das Fenster Gewohnheiten
  im **Verlauf** (zum Nachtragen) statt der Einstellungen (Hendriks Wahl Verlauf statt
  Statistik: dort lässt sich nichts eintragen). Anlegen/Ordnen bleibt unter Einstellungen ›
  Gewohnheiten; Hilfetext angepasst. Die Entscheidung vom 10.11. („nur in den
  Einstellungen“) ist damit überholt.
- **Gewohnheiten-Kalender schöner**: Monat links groß mit hellem Jahr, Pfeile als runde
  Glas-Knöpfe, der klebende Kopf durchscheinend statt weißem Balken, jede Gewohnheit eine
  eigene Gruppe, Tage rund 13 px, „heute“ mit Doppelring. Waagerechter Bildlauf im Kasten
  aus (der Kopf ragte per negativem Rand über das 2-px-Polster hinaus).
- **Darkmode**: die Blätter (`--blatt-fuell-dicht`) waren fast schwarz mit Unschärfe, der
  Hintergrund schimmerte als Geisterform durch. Jetzt wie bei Apple: Blatt `#1c1c1e` fast
  deckend, darin ist `--row` (Karten, Gruppen, Zeilen) und `--glas-gruppe` die nächste Stufe
  `#2c2c2e` (innerhalb `.admin-popup-box`/`.kal-popup-box`). Die ganzseitigen Ansichten am
  Handy (Einstellungen, Gewohnheiten, Zeit, Hilfe) bleiben bei `#1c1c1e` auf Schwarz.
  Grautöne von Gewohnheiten/Zeit-Statistik neutral statt bläulich (`#3a3a3c`, `#98989f`).

**Runde 2 (24.11.2026, nach Hendriks Bildern):**
- **Gleiten zwischen ToDo und Termin ging nicht**, überall sonst schon. Ursache: der
  `ResizeObserver` meldet beim ersten Beobachten eines neuen Schalters immer „Größe
  geändert“ (0 → Größe) und setzte die Linse per `sofort` ans Ziel - mitten im Gleiten.
  Der Termin-Schalter ist als einziger neu gebaut, die anderen stehen schon. Jetzt merkt sich
  `schalterPruefe` die Größe (`z.breite/z.hoehe`), und der Beobachter greift nur bei einer
  echten Änderung. **Wichtig beim Testen:** nachgebaute `.click()` zeigten es nicht
  (der Beobachter feuert erst im Render-Schritt) - erst echte Mausklicks (`computer`), mit
  `requestAnimationFrame`-Messung (3 → 195 px mit Überschwingen auf 202, hin und zurück).
- **Termin dunkler**: das Blatt war gleich (gemessen 242/243/248), aber die Abdunkelung
  HINTER dem Termin-Fenster war schwarz (`rgba(0,0,0,.35)`) statt des Blaugraus des
  ToDo-Fensters (`--glas-abdunkeln`). Jetzt für alle `.kal-popup` gleich.
- **Termin: Klick daneben speichert** (siehe oben), mit demselben Schutz wie beim ToDo
  (`kalTerminDruckDraussen`).

**Lokal getestet** (`wrangler pages dev`, 1500/1000/820/390 px, hell und dunkel): Linse
unter allen Schaltern (Positionen/Startwerte per `getComputedStyle`, Übergabe zwischen den
beiden Neu-Fenstern: Startwert = ToDo-Platz), Zug per nachgebauten Pointer-Ereignissen
(Leiste: Zug zum Kalender wählt ihn, Zug zurück auf den Start ändert nichts, Zug auf „Neu“
startet keinen; Einstellungen-Reiter mit Maus), Wischen per nachgebauten TouchEvents
(schneller Strich links/rechts, langsam bei −60 px schließt, Gummiband −260 → −221 px),
Klick daneben (leer / Druck drinnen + Loslassen draußen / Druck draußen), Gewohnheiten-Link,
Kopfzeile. **Ungeprüft:** echtes iPhone/iPad (Gefühl der Feder, Zug mit echtem Finger,
`touch-action` auf Leiste und Reitern), die Animation selbst nur in Zwischenwerten per
`getComputedStyle` geprüft (Startwert beim Übergang stimmt, z. B. 16 px nach 50 ms),
nicht mit dem Auge.

## Liquid Glass reagiert, ruhige Fassung + Darkmode (seit 27.11.2026, Runde 3)

Hendrik, Runde 1: „Alle Buttons haben keine schöne Hover- und Aktiv-Wirkung, soll wie Apples Liquid
Glass aussehen“ und „Der Darkmode gefällt mir noch nicht, der aktivierte sieht nicht so gut aus“.
Seine Wahlen (AskUserQuestion): **alle Bedienelemente** (ToDo-Zeilen und Kalender-Tage nur sanft
getönt, kein Glas auf Inhalt); im Dunkeln stören **alle vier** Dinge (aktiver Tab/Schalter, Bereiche
und Karten, Gesamtstimmung zu flach, Glas trüb); die aktive Linse soll **helles Glas mit blauer
Schrift** sein.

**Runde 3, gleicher Tag: „weiß nicht genau, bitte richte dich noch mehr an Apple, sieht jetzt etwas
wie KI-Slop aus“.** Die erste Fassung hatte lauter Effekte, die Apple nicht macht. Maßstab ist seitdem
Apples eigene Webseite (`design-md-sammlung/marken/apple/DESIGN.md`: „no decorative gradients, no shadows
on chrome“, Druck = `scale`, ein Blau für alles Anklickbare) und die HIG-Regeln (Glas nur auf der
Bedien-Ebene). **Entfernt** wurde:
- der **Lichtfleck**, der dem Mauszeiger folgt (`--mx/--my`, `@property --licht`, `--glas-licht`),
- die **Farbschleier** im dunklen Grund (blau/violett/türkis, `body::before`) - Grund ist wieder `#000`,
- **Farbschein und große Schatten** beim Hover (Blauschein unter Hauptknöpfen, Farbringe um ＋ und Chips),
- **Verläufe auf Flächen**: Bereichs-Köpfe, Glasfüllung, Linse, und die Hauptknöpfe aus dem Entwurf vom
  23.11. (Verlauf + harte Lichtkante + `0 6px 16px` Akzentschein) - jetzt volle Akzentfarbe, nur eine
  hauchdünne Lichtkante oben,
- das **Aufquellen um 12-20 %** an jedem kleinen Kreis.

**Was bleibt** (alles in einem Block am Ende von `style.css`, „Liquid Glass reagiert - ruhige Fassung“,
plus `glas.js`, `sw.js` v89):
- *Hover (nur echte Maus, `@media (hover: hover)`)*: die Fläche ändert sich um einen Hauch - hell
  dunkelt sie ab, dunkel hellt sie auf (wie das Highlight bei iOS; `--glas-heller`, `--glas-wasch`).
  Kein Schatten, kein Leuchten. Hauptknöpfe: eine Spur heller.
- *Druck* (`:active` bzw. `[data-druck]`): **Glas-Knöpfe schwellen minimal an** (Kapsel 1,04, Kreis 1,08,
  Leiste 1,04, Titel 1,03 - so macht es interaktives Glas bei Apple), **gefüllte Knöpfe und kleine Kreise
  schrumpfen minimal** (Hauptknopf .965, ＋/Aktionen .92, Abhak-Kreise .9, Chips .96 - Apples `scale(.95)`).
  Reiter/Segmente: nur Farbwechsel, die gleitende Linse (`schalter.js`) ist die Rückmeldung. Zeilen: nur
  Tönung. Textlinks: nur blasser. Ein/Aus-Schalter: Knopf wird beim Druck breiter wie bei iOS.
  Die Feder (`--feder`) bleibt.
- **`glas.js`** macht nur noch eins: das Attribut **`data-druck`** bei `pointerdown`, mindestens 150 ms
  gehalten (bei einem kurzen Tipp am Handy dauert `:active` nur wenige ms). Fängt keinen Klick ab. Dazu der
  iOS-Kniff `touchstart`-Zuhörer.
- „Bewegung reduzieren“ schaltet `scale` ab, es bleibt der Farbwechsel; „Transparenz reduzieren“ macht das
  Glas zu festen Flächen.

**Darkmode:**
- *Glas*: flach und durchscheinend wie Apples Systemfüllung, `rgba(120,120,128,.36)` + `blur(20px)
  saturate(180%)` (die Werte von apple.com), hauchdünne Kante - kein Verlauf, kein Nebel.
- *Aktive Linse*: flache hellere Glaskapsel (`rgba(255,255,255,.18)`), Symbol und Schrift in **`#2997ff`**
  (Apples Blau für dunkle Flächen; Runde 1 hatte #66b6ff). Gilt für Leiste (inkl. „Einstellungen/Zeit“ bei
  offenem Fenster, laufender Timer) und alle Schalter-Linsen.
- *Bereichs-Köpfe*: 30 % Farbe auf `#1c1c1e`, **flach** (vorher 19 %), ＋ dort weiße Glasscheibe statt Blau auf Farbe.
- *Blätter, Alert, Spur*: wieder die Werte vom 24.11. (Blatt `#1c1c1e`, Gruppen `#2c2c2e`).

**Fallen:**
- Die alten Regeln setzen `background:` als Kurzform und `opacity`/`filter` im Hover; die Regeln dieses Blocks
  haben deshalb `!important` (Glas-Gruppen: `background: var(--glas-fuell) !important`).
- `.btn.gefahr:hover` färbte die Schrift weiß auf Glas (alte Regel) - jetzt bleibt sie rot.
- Die Hauptknöpfe hatten schon im Grundstil (Zeilen ~7142 und ~7536, Entwurf 23.11.) Verlauf und Schein mit
  `!important`; der Block überschreibt sie mit `background: var(--accent) !important` und eigener `box-shadow`
  (Lichtkante bleibt in Hover/Druck enthalten, sonst springt sie).
- **Testen im Browser-Pane:** unter 768 px Breite emuliert `resize_window` ein Touch-Gerät, dann gilt
  `(hover: hover)` NICHT - Hover bei ≥ 768 px prüfen, danach `resize`-Ereignis auslösen. Laufende
  Übergänge bleiben auf dem Startwert; zum Messen `html *:not(#a):not(#b):not(#c){transition:none !important}`
  einhängen. Den Druck per `el.setAttribute("data-druck","")` nachstellen. Nach CSS-Änderungen den
  Service Worker samt Cache im Pane löschen, sonst sieht man das alte Stylesheet.

**Ungeprüft:** echtes iPhone/iPad (Gefühl der Feder beim Tippen, `:active`-Verhalten, ob `data-druck` bei
schnellem Tippen sichtbar genug ist), Safari-Darstellung von `backdrop-filter`, Hover mit echter Maus nur
über Pane-Hover gemessen, nicht mit dem Auge in Bewegung.

## Heute geschafft + Kopier-Rahmen (seit 01.12.2026)

- **Heute geschafft** (`geschafft.js`, `#geschafftHeute` in der Heute-Spalte, nur
  ab 1380 px): heute abgehakte ToDos (`completedAt`), heute abgehakte Unterpunkte
  (`unterpunkte.erledigt_am`, gesetzt in `toggleUnterpunkt`, NICHT beim
  Nachziehen durch das Haupt-Haekchen) und heute gebuchte Zeit (`ztHeute` +
  laufende Uhr) - je ToDo eine Zeile (✓ erledigt, ◔ nur Zeit/Punkte, ⏱ laeuft).
  Folgt seit 01.12.2026 abends dem im Kalender gewaehlten Tag ("Geschafft";
  Zeit vergangener Tage per GET /api/zeit/eintraege, gemerkt bis Tageswechsel),
  Zukunft und leere Tage = Block weg. Einklappbar am Kopf (localStorage
  `geschafftZu`), die Bilanz bleibt stehen. Gezeichnet aus `zeichneKalender()`
  und `ztZeichne()`, bei laufender Uhr jede Minute.
- **Kopier-Rahmen**: `lists.prompt_vor` / `prompt_nach` (Fenster Bereich >
  "Text zum Kopieren"). Nur Bereiche damit bekommen den Kopier-Knopf im Kopf
  (und an jedem nicht-leeren Thema); kopiert Rahmen + offene ToDos nummeriert,
  Notiz und offene Unterpunkte eingerueckt (`bereichAlsText` in app.js).
- Migration `migration-geschafft.sql`, live am 01.12.2026 per Cloudflare-MCP gelaufen.
- Nebenbei behoben: `bereichFenster` schlaegt den Bereich beim Speichern frisch
  nach - ein Abgleich im Hintergrund ersetzte die Objekte, Aenderungen
  (auch Name/Farbe) gingen dann verloren.

## Fenster „Bereich“ aufgeraeumt, Unterpunkte mitwachsend (seit 01.12.2026, Runde 4)

- **Unterpunkte im Bearbeiten-Fenster** sind `textarea` (rows=1) und wachsen wie
  die Notiz (`passeNotizHoeheAn(feld, true)` - zweiter Parameter = ohne 45%-Deckel,
  weil das Blatt selbst blaettert). Enter uebernimmt weiter, Umbrueche werden zu
  Leerzeichen (`einzeilig`).
- **Rausklicken speicherte nicht**: `schliesseBearbeiten` versteckt das Fenster,
  waehrend das Feld noch Fokus hat - ein verstecktes Feld feuert kein `change`.
  Jetzt uebernimmt `uebernimmUnterpunktTexte()` vor dem Verstecken alle Felder
  (auch bei Abbrechen/✕/Escape: Unterpunkte gelten ja sofort).
- **Fenster Bereich**: oben angedockt (`.bereich-fenster` align flex-start),
  Kopf (Titel, Name, Farbe) und Knopfreihe fest, nur `.bereich-mitte` blaettert.
  Farbe als Zeile „Farbe ● Gruen ›“ mit kleinem Popup (`.bereich-farben`,
  braucht eigene `[hidden]`-Zeile); Escape schliesst erst das Popup. „Text zum
  Kopieren“ startet immer zugeklappt; die Felder wachsen mit (gemessen beim
  Aufklappen/Umschalten, nur sichtbare).
- Testfalle: ausgeblendetes Browser-Pane hat `innerWidth` 0 - Hoehen werden dann
  riesig gemessen. Vorher `resize_window` setzen. Programmatisch gesetzter
  `value` loest kein `change` aus - Rausklicken nur mit echtem Tippen pruefbar.

- **Runde 5 (gleicher Tag):** Unterpunkte sind mehrzeilig - Enter macht ueberall
  eine neue Zeile, auch im Feld "Unterpunkt hinzufuegen" (Hendriks Wahl); der neue
  Punkt entsteht beim Verlassen des Felds (`change`) oder beim Schliessen des
  Fensters. Leer geraeumt und verlassen = Punkt geloescht. Neu gezeichnet wird
  per `setTimeout`, damit ein Klick in einen anderen Punkt dort ankommt
  (`zeichneBearbeitenUnterpunkte` stellt Fokus + Auswahl per `data-up-id` wieder
  her). Gruppe Unterpunkte steht direkt unter Titel/Notiz. Karte, Fenster und
  Fokus-Bildschirm: Haken an der ersten Zeile (`align-items: flex-start`),
  `white-space: pre-line` + `overflow-wrap: anywhere`. Kopier-Text rueckt
  Folgezeilen unter den Text ein.

## Fokus: Pause statt Stoppen, Erledigt mit Rueckfrage; Unterpunkte im Neu-Fenster (seit 01.12.2026, Runde 6)

- **Pause / Weiter** (`zfPauseOderWeiter`, zeiterfassung.js): Pause stoppt und
  bucht wie bisher Stoppen (`/stop`), der Bildschirm bleibt aber stehen
  (`.zeit-fokus.pausiert`, Uhr blass). Weiter = neuer Eintrag per `ztStarteMit`
  auf dasselbe ToDo. Die grosse Uhr zaehlt die Sitzung durch: `zfSitzung`
  (localStorage `zeitFokusSitzung`: todoId, buchung, sek, pausiert, eintrag) -
  `sek` sind die Abschnitte davor, `eintrag` die id des laufenden Abschnitts.
  `zfSitzungAbgleichen` verwirft sie, sobald ein anderes ToDo oder ein fremder
  Abschnitt laeuft. Ausblenden in der Pause beendet die Sitzung.
- **Erledigt** fragt bei offenen Unterpunkten: "Nur Uhr stoppen" (ToDo bleibt
  offen, Bildschirm geht) oder "Alles erledigt" (toggleDone wie bisher).
  Dafuer kann `bestaetigen` jetzt `abText`: der linke Knopf liefert dann "ab",
  Escape/Klick daneben weiter false.
- Abgehakte Unterpunkte im Fokus: `opacity .5`, offene zuerst, Umzug per
  FLIP-Animation (`el.animate`, nicht bei prefers-reduced-motion).
- Meldungen (`#snackbar`) sitzen bei offenem Fokus ueber den Knoepfen.
- **Neu-Fenster**: Gruppe Unterpunkte unter Titel/Notiz (`data-fuer="todo"`),
  Punkte als Objekte `{ text }` in `anlegenPunkte` (das Feld haelt sein Objekt -
  stimmt auch, solange das Neuzeichnen per setTimeout noch aussteht). Angelegt
  mit dem ToDo in EINEM save: `addTodoTo(..., unterpunkte)` - zwei saves direkt
  hintereinander koennten sich um den Stand (409) streiten.
- Nebenbei: Haken im Fokus sassen trotz Runde 5 mittig - die alte `.zf-up`-Regel
  steht spaeter in der Datei; jetzt `.zeit-fokus .zf-up`.
- **Runde 7 (gleicher Tag):** Rueckfrage links "1 von 4 erledigt" (Anzahl
  abgehakter Unterpunkte; nichts abgehakt = "Nur Uhr stoppen"). Fokus offen =
  `html`/`body` overflow hidden (Mausrad bewegte die Seite dahinter). Kopf-Uhr
  am PC als eigene Kapsel (`.timer-knopf.laeuft`, accent-soft, Breite auto statt
  38-px-Kreis) mit `ztUhrText(zfSekunden())` - gleiche Zahl und gleiches Format
  wie der Fokus, auch in der Leiste; `ztKnopfText` (mm:ss) ist weg.
  `zfSitzung` ist `var`, weil `ztZeichneKnoepfe` weiter oben im Skript laufen kann.

## Fokus in zwei Spalten, Startseite ruhiger (seit 01.12.2026 abends, Runde 8)

Hendriks Wahl aus Entwuerfen (`Claude-Code/ToDo-Entwurf-Fokus/entwuerfe.html`,
`favoriten.html`): F3, U1, G1, K1.
- **F3 Fokus:** Notiz/Unterpunkte stehen in `#zfRechts` (Ueberschrift
  "Unterpunkte · 1 von 4" bzw. "Notiz"). Ab 1000 px Grid: links Ort/Titel/Uhr +
  Knoepfe, rechts die Liste (`.zeit-fokus.mit-liste`); ohne Liste eine Spalte
  mittig, Knoepfe direkt unter der Uhr. Darunter: Liste unter der Uhr, sie
  blaettert, Knoepfe unten. Die neuen Regeln tragen `.zeit-fokus` davor, weil
  die alten `.zf-inhalt`/`.zf-knoepfe`-Regeln spaeter in der Datei stehen.
- **U1 Karte:** `baueUnterpunkteAnzeige` liefert `.unterpunkte-huelle` mit
  Knopf "☑ 1 von 4 ›"; aufgeklappt pro ToDo in localStorage `unterpunkteOffen`.
  Der Knopf ist ein `button` - Tipp-/Doppelklick-Bearbeiten lassen ihn aus.
- **G1:** "Heute geschafft" standardmaessig zu; neuer Schluessel
  `geschafftOffen` ("1" = offen), der alte `geschafftZu` wird ignoriert.
- **K1:** ⧉ und ＋ in Themen-Zeilen nur bei `(hover: hover) and (pointer: fine)`
  unsichtbar bis :hover/:focus-within; am Finger unveraendert.
- **Runde 9 (gleicher Abend):** "Erledigt (n)" startet zu (localStorage
  `doneOffen` merkt die OFFENEN, altes `doneCollapsed` ignoriert). Ablage "aus
  dem Bereich loesen" ist `position: fixed` ueber dem Board, Lage/Breite aus
  `board`/`.topbar` in `zeigeOhneZone` (vorher schob sie das Board nach unten).
  Gewohnheiten in der Heute-Spalte zuklappbar ueber Bilanz + Pfeil
  (`#fokHeuteKopf`, localStorage `fokHeuteZu`, Standard offen); "Gewohnheiten ›"
  oeffnet weiter den Verlauf.
- **Darkmode D (gleicher Abend, sw v99):** Hendriks Wahl aus
  `Claude-Code/ToDo-Entwurf-Fokus/darkmode.html`. Grund #0d0d0f statt #000,
  Bereiche #1f1f22 mit 0,5-px-Kante (outline), Kopf 14 % Bereichsfarbe, Titel und
  ＋ im Kopf in heller Bereichsfarbe. Block am Dateiende von style.css
  ("Darkmode D"), schlaegt die aelteren Regeln (Kopf 30 %, weisses ＋).
- **Heller Modus D (gleicher Abend, sw v100):** Hendriks Wahl aus
  `Claude-Code/ToDo-Entwurf-Fokus/hellmodus.html`, Gegenstueck zu Darkmode D: Grund
  #eff0f4, Bereiche weiss mit Hauch Schatten + 0,5-px-Kante, Kopf 8 % Farbe mit
  feiner Linie, Titel und ＋ in dunkler Bereichsfarbe (68 % Farbe + Schwarz).
  Block "Heller Modus D" am Dateiende von style.css.
- **Heute-Spalte B (gleicher Abend, sw v101):** Hendriks Wahl aus
  `Claude-Code/ToDo-Entwurf-Fokus/heute-spalte.html`. `baueEintrag` (kalender.js):
  Bereich als Farbpunkt `.kal-eintrag-punkt` + grauer Name, Faelligkeit rechts als
  Kapsel (`faelligKapsel`: ueberfaellig/morgen rot, heute orange, sonst grau mit
  Datum), "noch N Tage" bleibt im Text. `baueGruppenKopf(..., anzahl)`: Titel grau,
  Zahl rechts; "Überfällig (3)" heisst jetzt "Überfällig" + 3, nichts mehr rot.
  Gilt auch fuer Tagesansicht oben und Tages-Karte am Handy (dieselben Zeilen).
  `bisText` wird dort nicht mehr benutzt. Termine unveraendert (nur Anzahl).
- **Trenner Heute / Bereiche (gleicher Abend, sw v102):** `#listenTrenner` in
  index.html vor `#board`: Linie 1,5 px mit dem Listennamen fett in der Mitte.
  Sichtbar genau dann, wenn `#tagOben` steht (zeichneTagOben setzt hidden und
  Namen), also Handy/iPad/unter 1380 px; am breiten PC mit Heute-Spalte nicht.
  Hendriks Mischung aus Entwurf B und D (`ToDo-Entwurf-Fokus/trennung-2.html`).
- **Kalender D (gleicher Abend, sw v103):** Hendriks Wahl aus
  `Claude-Code/ToDo-Entwurf-Fokus/kalender-entwurf.html`. Wochen als Streifen:
  Zellen in `--streifen`, die 2-px-Spaltenluecke per `box-shadow: 2px 0 0` in
  Zellfarbe gefuellt (Balkenbreite rechnet weiter mit Rand + Luecke), Klassen
  `w-anfang`/`w-ende` (Rundung), `wochenende` (3,5 % Ton - mehr verschwimmt mit
  dem Grund zu einer Spalte), `vergangen` (Zahl + Termine 50 %, ToDos nicht),
  gesetzt in `baueTagesZelle`. Wochenlinie (::before) aus, row-gap 6 px.
  Termin-Chips hell: getoent ohne farbige Kante, Schrift dunkle Terminfarbe.
  Testhilfe: `testdaten-lokal.js` spielt Oktober-Termine ein (kalMonatNr=9).
- **Vergangenes nicht mehr blass (sw v104):** Hendrik mochte das Ausgrauen vergangener
  Tage nicht - Klasse `vergangen` samt CSS wieder raus. Nicht wieder einbauen.
- **Einzelnes ToDo kopieren + Hover am Kopier-Knopf (sw v105, 07.12.2026):** Kopier-Knopf
  als erster `.act` in der Knopfreihe jeder OFFENEN Karte (PC: beim Darueberfahren, Finger:
  beim Wischen; `--aktionen` zaehlt automatisch mit). Text: `todoAlsText` - Rahmen vom Thema,
  wenn das Thema einen hat, sonst vom Bereich, ohne Rahmen nur das ToDo. Die Zeilen kommen
  aus `todoKopierZeilen` (gemeinsam mit `bereichAlsText`). Der Kopier-Knopf an Bereich und
  Thema steht jetzt in den Hover-/Druck-Listen von "Reaktion Stufe 3" (rund wie das ＋).
  Gemessen (Dunkelmodus): das ＋ im Bereichs-KOPF zeigt dort keinen sichtbaren Hover - die
  Farbregel `.column[data-farbe] .col-head .kopf-plus` schlaegt die Hover-Regel. Nur das
  Thema-＋ und der Kopier-Knopf zeigen ihn.

## Umbau auf Entwurf D (seit 09.12.2026)

Vorlage: `ToDo-Entwurf-Ruhig/d.html` (ausserhalb des Repos). Alles Neue steht in
`ansichten.js` und `design-d.css` (nach style.css geladen), damit das Alte in der
letzten Etappe sauber entfernt werden kann. Etappen direkt auf main.

**Etappe 1 - Handy (alles unter der Split-Grenze 1000 px, bis Etappe 2 also auch
das iPad hoch):**
- Leiste: Heute | ToDos | Kalender | Neu. Zeit und Einstellungen sind dort
  ausgeblendet; oben rechts stehen das Zahnrad und - nur solange sie laeuft - die
  Uhr (`.kopf-knoepfe`, am Handy jetzt sichtbar, ＋ dort ausgeblendet).
- `html.d-handy` + `d-heute` / `d-todos` (gemerkt in `localStorage.dAnsicht`);
  der Kalender bleibt `kal-ansicht` aus kalender.js.
- Heute: grosser Titel, Datum, Wochenstreifen (Punkt blau = faellige ToDos,
  orange = Termine; Wischen = Woche weiter). Darunter #tagOben ohne eigenen Kopf
  (nicht zuklappbar), "Heute geschafft" (seit D auch am Handy) und die
  Gewohnheiten. kalender.js fragt `window.dTagWahl()` nach dem gewaehlten Tag und
  `dVerbirgtTagOben()`, und ruft nach jedem Zeichnen `window.dNachTagOben()`.
- ToDos: nur die Bereiche, der Filter wirkt per eigener `<style id="dFilterStil">`
  (render() baut die Spalten jedes Mal neu). Gewaehlt wird am Handy seit
  18.12.2026 im Bereichsfenster (Abschnitt "Bereichsfenster am Handy" unten),
  vorher per Chip-Reihe. Den Chip "Gewohnheiten" gibt es nicht mehr.
- Falle: #geschafftHeute wird von zeichneTagOben mit geleert - ansichten.js haelt
  den Block deshalb in einer Konstante, getElementById faende ihn nicht mehr.

**Etappe 2 - PC und iPad (seit 09.12.2026):**
- Kein Kalender fest daneben, keine Heute-Spalte, kein `html.breit` mehr
  (`istSplit()`/`istDrei()` gaben ab hier `false` zurueck; in Etappe 4
  samt allem, was daran hing, entfernt). Damit laeuft
  ueberall die Logik, die frueher nur unter 1000 px galt; die Grenze ist jetzt
  700 px (`D_SEITE_AB` in ansichten.js, `html.d-klein` / `html.d-gross`).
- Ab 700 px: Seitenleiste `#dSeite` (index.html) statt Leiste unten - Heute,
  Ueberfaellig, Kalender, Alle Bereiche, je Bereich (alle echten, auch leere;
  "Ohne Bereich" nur mit Inhalt), Gewohnheiten, Zeit; unten "Neues ToDo" und
  Zahnrad. Zeit/Neu/Zahnrad haengen an `.timer-knopf` / `.neu-knopf` /
  `.ein-knopf` (beim Laden eingesammelt - deshalb statisch im HTML).
- Ansichten: dAnsicht `heute` | `ueber` | `todos` + dFilter (`alle`, Bereichs-ID,
  `gew`), gemerkt in localStorage `dAnsicht` / `dFilter`. Ueberfaellig zeichnet
  ansichten.js mit `baueEintrag` aus kalender.js. Ein einzelner Bereich zeigt
  keinen grossen Titel - sein Spaltenkopf (Name, ＋ ToDo, Kopieren) ist der Titel.
- Kalender: `kal-ansicht` wie am Handy, das Panel beginnt rechts der Seitenleiste.
- ansichten.js umwickelt `render()` aus app.js, damit Seitenleiste und Zahlen
  nach jeder Aenderung nachziehen.
- Am Handy: Zahnrad zusaetzlich im Kopf des Kalenders (`.d-kal-zahnrad`).
- Die Schalter "Kalender anzeigen"/"Heute anzeigen" waren ab hier wirkungslos
  (in Etappe 4 entfernt).

**Etappe 3 - Detailfenster rechts (seit 09.12.2026):**
- Ab 700 px (`html.d-gross`) ist das Bearbeiten-Fenster `#bearbeitenPopup` das
  Detailfenster: Klasse `.d-detail` am Popup, `html.d-detail-offen` solange
  offen. Gleiches Formular, gleiche Logik (bearbeiten.js), Aussehen in
  design-d.css. Unter 1200 px faehrt es ueber die Flaeche (Schleier, Klick
  darauf schliesst), ab 1200 px steht es als Spalte (380 px) daneben,
  `body` und `.kalender` ruecken per padding-right/right zur Seite; das Popup
  selbst ist dort `pointer-events: none`, nur die Box nimmt Klicks.
- Speichert SOFORT (Hendriks Wahl): `detailSpeichern()` bei jedem `change`
  (Auswahl, Datum, Textfeld verlassen), Titel/Notiz zusaetzlich 600 ms nach
  dem Tippen, ＋ Bereich/Thema und ✕ am Datum direkt. Kein Fertig/Abbrechen;
  ✕, Escape, Schleier = speichern + schliessen (`schliesseDetail`). Kopf:
  Kopieren, Uhr (nur offenes ToDo + Zeiterfassung an; schliesst das Fenster,
  der Fokus-Bildschirm geht auf), Papierkorb mit Rueckfrage.
- Oeffnen: ein Klick auf `.todo-main` (app.js, nur `d-gross`, nicht bei
  markiertem Text), am iPad der Tipp ueber touchend; Heute/Ueberfaellig wie
  bisher ueber `springeZuToDo` -> startEdit. Wechsel zu einem anderen ToDo
  uebernimmt vorher alles Offene (auch ein Feld mit Fokus - am iPad verliert
  es ihn beim Tipp nicht).
- Fallen, die der Code abfaengt: (1) `editingId` bleibt im Detailmodus `null`,
  sonst sperrte touchend jeden weiteren Tipp und das Nachladen vom Server.
  (2) Klick auf ein anderes ToDo: Titelfeld verliert den Fokus -> change ->
  render() baut die Liste neu, BEVOR die Maus losgelassen ist - der Klick
  faende seine Karte nicht. `bearbeitenRender()` wartet deshalb, solange ein
  Zeiger gedrueckt ist (pointerdown/-up in der Einfangphase).
  (3) `window.bearbeitenNachRender` (aus dNachTagOben) markiert die Zeile
  (`.d-gewaehlt` an `.todo` und `.kal-todo-zeile`), holt Aenderungen von
  anderswo ins Fenster (nie unter einem Feld mit Fokus) und schliesst es, wenn
  das ToDo weg ist.
- Unter 700 px unveraendert das Vollbild-Fenster mit ✓/Fertig; Verkleinern
  unter 700 px schliesst ein offenes Detailfenster.
- ToDo mit der Maus auf einen Bereich der Seitenleiste ziehen = verschieben
  (ohne Thema, ansichten.js, Listener am Container `#dSeiteBereiche`). Am
  Finger nicht (fingerZug kennt die Seitenleiste nicht).

**Etappe 4 - Aufraeumen (09.12.2026, Commit c0099ce, sw v109):**
- Entfernt: die Schalter "Kalender anzeigen"/"Heute anzeigen" (index.html,
  Logik in kalender.js; gemerkte Werte `pcKalender`, `pcHeute` und die
  gezogene Kalenderbreite `kalBreite` raeumt kalender.js beim Laden aus
  localStorage). `istSplit()`, `istDrei()`, `istNurHeute()`, `tagOben()`,
  `pflegeBreit()`, `pflegeSplit()` (jetzt `nachGroessenwechsel()`), der
  Breiten-Griff `#kalGriffBreite` samt `zieheGriff()`/`klemme()` und alle
  Zweige dafuer; `window.kalenderDreispaltig` (fokus.js fragt nicht mehr,
  `fokAmTag()` ist `false`). In style.css 49 Selektoren unter `html.kal-split`,
  `.dreispaltig`, `.breit`, `.nur-heute`, `.board-schmal` (u. a. der alte
  PC-Kopf mit klebender Kopfzeile und `.kopf-knoepfe`), dazu `--kal-breite`,
  `--heute-breite`, `.kal-griff*` und `.nur-pc`. Nachweis vorher: keine JS-Zeile
  setzt eine dieser Klassen mehr (sie wurden nur noch mit `false` getoggelt).
  Gemacht mit einem Skript, das nur Regeln anfasst, deren Selektor eine
  dieser Klassen verlangt - gemischte Selektorlisten verlieren nur den toten Teil.
- Bewusst geblieben: `#kalHeuteSpalte` (immer `hidden`) mit `#kalTagesliste`
  und `#fokHeute` - dort parkt ansichten.js "Heute geschafft" ausserhalb der
  Heute-Ansicht, fokus.js haengt `#fokInhalt` daran, kalender.js leert die
  Tagesliste und nutzt sie in Wischgeste/Karussell. Ein sauberer Ersatz waere
  ein Umbau in drei Dateien, kein Aufraeumen. Ebenso `.fok-heute`-CSS.
  `#fusszeile` bleibt (am Handy die Leiste); ihre Knoepfe Zeit und Zahnrad sind
  zwar ueberall versteckt (design-d.css), haengen aber an `.timer-knopf` /
  `.ein-knopf` (Hinweis-Punkt, Linse in schalter.js) - stehen gelassen.
  `setzePanel(offen, sofort)`: `sofort` wirkt nicht mehr (Animation gab es nur
  im Split), Signatur der Aufrufer wegen belassen.
- Nebenfund, eigener Commit 73974b8 (sw v110): Die Linse der Handy-Leiste
  (schalter.js, `SCHALTER_LEISTE_KNOEPFE`) kannte `.fuss-heute` nicht und blieb
  in der Ansicht Heute auf ToDos stehen.

### Nachbesserung nach dem Umbau (09.12.2026, sw v111)

- **Klassen-Falle:** `html` traegt Zustandsklassen (`d-ueber`, `d-heute`, `d-todos` ...), Kinder duerfen
  keine gleichnamige Klasse haben. Der rote Chip-Punkt hiess `.d-ueber` -> die ganze Seite wurde ein 6-px-Punkt
  mit rotem Hintergrund (jetzt `.d-ueber-punkt`). Ebenso hiess der ToDo-Punkt im Wochenstreifen `todo` und erbte
  die Karten-Stile (`.todo`) -> blauer Fleck (jetzt `.d-punkt-todo` / `.d-punkt-termin`).
- **Detailfenster speichert nicht mehr sofort:** `detailGeaendert` merkt offene Aenderungen; uebernommen wird mit
  Speichern (Kopf rechts), Enter im Titel, ✕, Escape, Klick daneben (Einfang-Listener am Dokument, render erst
  danach per setTimeout) oder Klick auf ein anderes ToDo. `bearbeitenNachRender` fuellt bei offenen Aenderungen
  nicht nach; derselbe ToDo-Klick fuellt nicht neu. Unterpunkte gelten weiter sofort.
- **Alle ToDos** (vorher "Alle Bereiche"): die Streifen von `ordneBereiche` stehen wieder nebeneinander
  (vorher `#board {display:block}` -> Streifen ohne Abstand untereinander). `.app` dort max. 1000 px = hoechstens 2.
- Listen-Wechsel als Kopf der Seitenleiste (`#dListenKnopf`, immer sichtbar, mit "Listen verwalten").
- `#saveStatus` steht im Raster der Kopfzeile neben dem Titel (Spalte 2), nicht mehr darunter.
- Wochenstreifen mit Pfeilen `.d-wpfeil` (eine Woche vor/zurueck).
- Neu-Fenster und Termin-Fenster ab 700 px rechts angedockt (nur CSS, mit Schleier).

### Runde am 10.12.2026 (Hendriks Wuensche am PC/iPad)

- **Neu im Kalender startet beim Termin.** Der Knopf in der Seitenleiste heisst nur noch "Neu"
  (vorher "Neues ToDo"). `.neu-knopf` (Seitenleiste und Handy-Leiste) ruft in anlegen.js
  `oeffneAnlegen({ art: "termin" })`, wenn `kalOffen`; ohne Schreibrecht bei Google faellt
  `oeffneAnlegen` selbst auf ToDo zurueck. Tag = der gewaehlte (`anlegenStartTag`). Im Fenster
  bleibt der Umschalter ToDo | Termin.
- **Umschalten ToDo | Termin wirkte wie ein Neuaufbau.** Zwei Elemente (`#anlegenPopup`,
  `#kalTerminPopup.wie-neu`), die sich als eins ausgeben. Am PC sassen Kopf und Umschalter im Termin
  14 px hoeher und 4 px schmaler, die Knopfreihe im ToDo direkt unter dem Inhalt, im Termin am
  Rand, und jedes Fenster fuhr neu ein (`dDetailRein`). Jetzt: gleiche Innenabstaende
  (`14px 20px 24px`), Knopfreihe in beiden unten, und beim Umschalten setzen anlegen.js /
  kalender.js `html.d-wechsel` (keine zweite Einfahrt). **Falle:** die Klasse darf nur fallen, wenn
  BEIDE Fenster zu sind (MutationObserver am Ende von ansichten.js) - fiele sie vorher, startete die
  Einfahrt beim Entfernen von `animation: none` von selbst. Messen im Test: Umschalter in beiden
  Fenstern auf (1061, 80, 359x38), Knoepfe auf y=840.
- **Tagesspalte statt Tages-Popup (ab 700 px, `html.d-gross`).** `#kalTagPopup` ist am PC/iPad
  eine Spalte (380 px) rechts, ohne Schleier (`pointer-events: none` am Popup, nur die Karte nimmt
  Klicks), Nachbartage ausgeblendet, ✕ im Kopf (`.kal-tagkarte-zu`, nur dort sichtbar). Sie BLEIBT
  offen: ein Klick auf einen anderen Tag im Raster wechselt sie. Ab 1000 px rueckt der Kalender
  (`html.d-tag-offen`, `right: 380px`; bis 10.12.2026 erst ab 1200 - am 11-Zoll-iPad quer, 1194 pt, verdeckte
  die Spalte dann Fr-So samt gewaehltem Tag; bei 1000 px bleibt er 380 px breit, 1194 px: 574 px). Darunter
  (iPad hoch, 700-999 px) passen Seitenleiste + Kalender + Spalte nicht nebeneinander (834 - 240 - 380 = 214 px,
  vorher sah man nur Mo-Di): solange die Spalte offen ist, geht die Seitenleiste weg (`display: none`) und der
  Kalender nimmt ihren Platz (`left: 0`, 834 px: 454 px breit, 744 px: 364 px). Mit ✕/Escape kommt sie zurueck;
  in der Zwischenzeit fehlt die Navigation links (Hendriks Variante A; B = Spalte als Blatt unten, C = Schleier
  wurden verworfen - C haette den Tagwechsel im Raster genommen). z-index 57: ueber dem Kalender (56), unter Detail (58/60) und
  Neu/Termin (120). Am Handy unveraendert (Karte mit Nachbarn und Schleier).
  Folgen im Code (kalender.js): `springeZuToDo` laesst den Kalender am PC/iPad stehen, das
  Detailfenster legt sich ueber die Spalte (vorher sprang es in die Liste); Escape schliesst von
  innen nach aussen (Detail -> Spalte -> Kalender); `gestenZone` gibt fuer die Spalte `null` (kein
  Wischen am iPad); `ebeneOffen()` zaehlt die Spalte nicht als sperrend (Mausrad/Pfeiltasten
  blaettern den Monat weiter); `zeigeMonat` schliesst sie, wenn der neue Monat keinen gewaehlten Tag
  hat.
- **Weitere Formulare rechts statt mittig:** Fenster "Bereich" (`.bereich-fenster`), "Gewohnheit"
  (`#gewDialog`), "Zeit-Eintrag" (`#ztDialog`) - wie das Neu-Fenster angedockt, Knopfreihe unten
  (design-d.css, ein gemeinsamer Block). Bewusst mittig geblieben: Rueckfragen und Namens-Eingaben
  (wie ein Hinweis) sowie die grossen Ansichten Einstellungen, Statistik, Hilfe (der Timer kam am Nachmittag doch nach rechts, siehe unten).
- **Handy-Leiste: Linse und Druck an die flache Leiste angepasst (iPhone, Homescreen-App).** Hendriks Bilder:
  die graue Linse war ~90 px hoch und reichte hinter den Home-Strich, der gedrueckte Knopf nur ~54 px mit
  12 px Rundung. Ursache: `.fusszeile.hat-linse::before` (style.css, noch aus der schwebenden Glas-Leiste)
  hing mit `top/bottom: 5px` an der GANZEN Leiste, am iPhone samt `env(safe-area-inset-bottom)` (~34 px),
  und war 28 px rund; der Druck liess den Knopf auf das 1,04-Fache wachsen (`--druck`). Jetzt in
  design-d.css, nur `html.d-klein`: Linse `top: 6px; bottom: calc(6px + env(safe-area-inset-bottom));
  border-radius: 12px` (= genau der Knopf) und `--druck: 1` (gedrueckt nur grau, kein Wachsen). Das Ziehen
  der Linse (`--ls: 1.07` in schalter.js) blieb. PC/iPad ab 700 px unberuehrt (dort ist die Leiste aus).
  **Falle beim Testen:** im Browser-Pane ist `env(safe-area-inset-bottom)` = 0, den Fehler sieht man nur mit
  nachgebautem Rand (Test-`<style>` mit `padding-bottom: calc(6px + 34px)` an der Leiste und
  `bottom: calc(6px + 34px)` an der Linse; Linse und Knopf sind dann je 53,6 px hoch). Ungeprueft: echtes
  iPhone.
- **iPad als Homescreen-App: oben war alles verschwommen** (Hendriks Bild, 11-Zoll quer). iOS legt unter die
  Statusleiste einen Unschaerfe-Streifen, der ein Stueck in die Seite reicht; `--oben` (style.css, bei `:root`)
  weicht ihm aus, gilt aber nur als Homescreen-App auf iOS (sonst 0). Der Kalender nutzte `--oben` schon, die
  neuen Teile von Entwurf D nicht: Seitenleiste (`.d-seite`, 22 px), Liste (`html.d-gross .app`, 30 px
  `!important` - das schlug auch die alte `--oben`-Regel), Detail-/Neu-/Termin-/Bereich-/Gewohnheit-/Zeit-Fenster
  rechts (14 px) und Tagesspalte (22 px) sassen mitten im Streifen. Jetzt `padding-top: max(<alter Wert>,
  var(--oben))` in einem Block am Ende von design-d.css. Am PC und im Browser aendert sich nichts (gemessen:
  30/22/14/18 px wie vorher). **Test:** im Browser-Pane gibt es `--oben` nicht, also ein `<style>` mit
  `:root{--oben:48px !important}` setzen - dann stehen alle Abstaende auf 48 px. Das Verschwimmen selbst laesst
  sich nur am echten iPad sehen. Ungeprueft: echtes iPad (Hoehe des Streifens, `--oben` dort ist
  Sicherheitsrand + 24 px).

### Zeit-Fenster rechts + Fokus-Bildschirm "Typo" (10.12.2026, Nachmittag)

Hendrik: "Die Zeiterfassung auch nach rechts an die Seite" und "ein Redesign bei der Zeiterfassung mit der laufenden
Zeit, sieht optisch noch nicht so gut aus". Drei Entwuerfe (A Ring, B Karte, C Typo) liegen als klickbare Seite in
`ToDo-Entwurf-Zeit/uebersicht.html` (ausserhalb des Repos); gewaehlt: **C · Typo**.

- **Zeit-Fenster (`#timerPopup`) am PC/iPad rechts** (`html.d-gross`, ab 700 px): gleicher Block wie Neu/Bereich/Gewohnheit
  am Ende von design-d.css (400 px, Schleier `rgba(0,0,0,.22)`, Einfahrt `dDetailRein`), Hintergrund `var(--bg)` (grauer Grund
  mit weissen Gruppen wie bisher). Klick auf den Schleier und "Fertig" schliessen wie vorher; die Statistik daraus
  (`#zeitFenster`) bleibt mittig. Am Handy unveraendert. Der Fokus-Bildschirm (z-index 115) bleibt darunter sichtbar, die Uhr
  steht links neben dem Fenster; die rechte Liste (Notiz/Unterpunkte) liegt dann teils dahinter.
- **Fokus-Bildschirm nach Entwurf C** (`.zeit-fokus`, Block "Fokus-Bildschirm nach Entwurf C" in design-d.css, ueberschreibt
  style.css; die zwei Spalten ab 1000 px aus F3 bleiben): linksbuendig; Ort in Grossbuchstaben (13 px, 700) in der Bereichsfarbe;
  Titel `clamp(30px, 9.5vw, 40px)`; Uhr 600 statt 300, `clamp(64px, 21vw, 120px)`; Knoepfe `1fr 1.7fr` (schmal Pause, breit
  Erledigt); Notiz/Unterpunkte ohne weisse Karte mit Haarlinien (rechts am PC mit Linie links, am Handy unter einer Haarlinie).
  Handy ohne Liste: Block mittig zwischen Kopf und Knoepfen; mit Liste oben, Titel 30 px, Uhr 52-64 px.
- **Neue Zeile `#zfZusatz` unter der Uhr:** "Heute gebucht 2 h 15" = Summe von `ztHeute` (wie die Zeile "Gebucht" im
  Fenster; die laufende Uhr zaehlt noch nicht mit, eine Pause bucht den Abschnitt und die Zahl steigt). Leer = ausgeblendet.
  Der Entwurf zeigte zusaetzlich "gestartet 14:02" - **bewusst weggelassen**: nach Pause/Weiter waere es der Start des
  letzten Abschnitts, nicht der Sitzung, und stimmte nicht zur Uhr daneben.
- `.zf-ort.hinweis` (zfZeichne): der Satz "Ueber Zeiterfassung laesst sich ein ToDo zuordnen" bleibt in normaler Schrift.
- sw.js v117.
- **Test:** `todo` (Port 8790) lief; Browser-Pane auf `http://localhost:8790/` ging diesmal (die 127.0.0.1-Falle aus
  todo-cloud-lokal-login griff nicht, `/api/` antwortete), Test-Cookie `claude-test-1209`. Uhr per Konsole starten:
  `await ztStarteMit(ztBuchungAus(ztFindeTodo('<id>')), null); zfZeige();`. Gemessen: PC 1400x850 mit/ohne Liste,
  Fenster 400x850 bei x=1040, Schleier-Klick/Fertig/Statistik, Pause ("Weiter", Uhr grau, Zusatz erscheint), Handy 390x844 mit
  und ohne Liste, Dunkel (Text weiss, Zusatz grau). **Ungeprueft:** echtes iPhone/iPad, Safari, die Einfahrt des Fensters
  im Zusammenspiel mit dem Fokus-Bildschirm am iPad hochkant.

### Handy-Leiste sass in "Heute" ~60 pt zu hoch (10.12.2026, iPhone-Homescreen-App)

Hendriks Screenshots: in "Heute" Leiste rund 60 pt ueber dem unteren Rand, darunter leere Flaeche; in "ToDos" derselbe
Bildschirm richtig. Gleiches Bild wie am 15.11.2026 im Kalender (siehe dort): iOS rechnet den Bildschirm um die Statusleiste
kuerzer, wenn die Seite NICHT laenger als der Bildschirm ist - alles mit `bottom` (Leiste) sitzt dann zu hoch. "Heute" ist
kurz (wenig faellig), "ToDos" lang. Gemessen im Pane: Leiste liegt in allen Ansichten bei `bottom = innerHeight`, der Fehler
ist also iOS-spezifisch und im Pane nicht nachzustellen.
- **Fix = dieselbe Mindesthoehe, jetzt fuer jede Ansicht:** `body { min-height: calc(100vh + safe-top + 1px) }` (style.css bei
  "iPhone als Homescreen-App", nur <= 560 px, `display-mode: standalone`, iOS-WebKit); lange Seiten merken nichts davon.
- **Festhalten auf 0 auch auf kurzen Seiten:** `kalSeiteIstKurz()` (kalender.js) = Kalender, oder Handy (`d-klein`) mit
  `.app.offsetHeight <= innerHeight`; dann setzt `kalAnsichtNachOben()` `html.seite-kurz` (kein Nachfedern) und scrollt auf 0.
  Neu: `ResizeObserver` an `.app` (Wechsel Heute/ToDos, Abhaken, Loeschen aendern die Seitenhoehe ohne Scroll-Ereignis).
- Getestet im Pane (393x1100, Mindesthoehe von Hand eingehaengt): Heute kurz -> `seite-kurz`, `scrollTo(0,30)` + scroll-Ereignis
  -> 0; ToDos lang -> kein `seite-kurz`, Scrollen bleibt (200); zurueck nach Heute -> wieder 0.
  **Ungeprueft: echtes iPhone** - es bleibt eine Vermutung, am 15.11. im Kalender auch nie bestaetigt. Greift es nicht, ist der
  naechste Versuch: Leiste nicht ueber `bottom`, sondern `top: calc(<gemessene Hoehe> - Leistenhoehe)` setzen (JS, `visualViewport`).
- sw.js v118.

### Handy-Leiste "Ruhig" - Entwurf A (10.12.2026)

Hendrik (iPhone): die Leiste sehe "nicht so clean aus und etwas kantig". Drei Entwuerfe (`Claude-Code/ToDo-Entwurf-Leiste/uebersicht.html`),
gewaehlt: **A · Ruhig** - wie die Standard-Tab-Leiste von iOS. Alles in `design-d.css` (Block "Leiste: Heute | ToDos | Kalender | Neu"):
- **Keine Kachel/Linse mehr:** der aktive Reiter ist nur blau, sein Symbol etwas kraeftiger (Strichstaerke 2,2). `html.d-klein .fusszeile.hat-linse::before
  { display: none }` - schalter.js setzt die Masse weiter, sie sieht nur keiner. Schriftgewicht 500 fuer alle.
- **Neu = einfacher blauer Kreis** 36 px, ohne Beschriftung (`.fuss-text` nur noch fuer Screenreader: 1-px-Ausschnitt; `title` bleibt).
- **Leiste:** Hintergrund `color-mix(--bg 82 %)` + `backdrop-filter: blur(22px)`, Haarlinie oben nur noch zu 55 % deckend; Polster 8 px / 10 px seitlich,
  unten `4px + max(safe-area, 4px)` (am iPhone 38 px, ohne Rand 8 px). Hoehe ohne Rand 64-65 px (vorher 67), mit iPhone-Rand ~95 px.
- **Druck:** nicht mehr graues Rechteck, sondern iOS-artig - Reiter wird blasser (opacity .55), Neu schrumpft auf .9.
- Dunkel: "Heute" nimmt jetzt dasselbe hellere Blau wie ToDos/Kalender (`--akzent-auf-glas`), vorher sprang die Farbe beim Umschalten.
- Unveraendert: Position `fixed; bottom: 0`, Hoehenregel fuer iOS (siehe Abschnitt davor), Reihenfolge, `--fuss-hoehe` (60 px) fuer Polster/Kalender.
- Getestet im Pane (393x852, iPhone-Rand per Test-Style nachgebaut): Hell/Dunkel, Heute/ToDos/Kalender, Druckzustand per `data-druck`,
  Runterscrollen (`leiste-klein` aendert nichts), Neu oeffnet das Anlegen-Fenster. **Ungeprueft: echtes iPhone** (Weichzeichner, Haarlinie
  bei 3-fachem Raster, Home-Strich-Abstand). Wirkt die Leiste zu flach/hoch: Polster `padding` in `html.d-handy .fusszeile.unten` anpassen.
- sw.js v119.

### Runde am 12.12.2026: Kalender-Spalte, Listenwahl, Listen-Einstellungen (Hendriks Wuensche)

- **Handy-Kalender: Jahr klein neben dem Monat** ("Dezember 2026", Jahr grau, `.kal-monat-j` in style.css; vorher am Handy
  ausgeblendet, das "<-2026" oben links bleibt).
- **PC/iPad quer (ab 1000 px): Tagesspalte im Kalender immer offen** (`tagSpalteFest()`, `TAGSPALTE_FEST_AB` in kalender.js).
  Beim Oeffnen: heute; Monatswechsel (`zeigeMonat`): im aktuellen Monat heute, sonst der Erste. Kein X mehr (`zeichneTagKarte`),
  Escape schliesst den Kalender samt Spalte (`schliesseObersteEbene`), ueber die 1000-px-Grenze gezogen oeffnet `nachGroessenwechsel`
  sie. Der Kalender ist damit 380 px schmaler als das Fenster (1440 px: 796 statt 1176 px). **Gemessen, nicht angenommen:** der
  Kalender fuellt am PC das ganze Fenster neben der Seitenleiste - der "32 % / 560-720 px"-Split aus aelteren Notizen gibt es seit
  Entwurf D nicht mehr. Auf 1920 px bleibt er ~1280 px breit; ist das noch zu gross, Obergrenze setzen (nicht gemacht, die Spalte
  haengt `fixed` am Fensterrand, eine Obergrenze liesse eine Luecke dazwischen). Darunter (iPad hochkant, Handy) unveraendert:
  Spalte erst per Klick, X, Seitenleiste weicht.
- **Schalter "In Heute und Ueberfaellig zeigen" pro Liste** (Einstellungen > Listen > Liste antippen). `kalenderTermine(nurHeute)`
  in kalender.js laesst Listen aus `listenNichtInHeute` weg; `nurHeute = true` rufen Heute (`zeichneTagOben`), Wochenstreifen,
  Ueberfaellig-Ansicht und die Zahlen der Seitenleiste (ansichten.js). Kalender-Raster und Tagesspalte im Kalender bleiben beim
  Trichter. Standard: alle an. **Pro Geraet und Konto im localStorage** (`kontoSchluessel("listenNichtInHeute")`), wie der Trichter -
  keine Datenbank-Aenderung; am Handy und am PC einmal je einstellen. **Push und WhatsApp-Morgenliste kennen den Schalter nicht**
  (kommen vom Server, nicht geprueft ob dort alle Listen zaehlen).
- **Listenwahl am Handy: Chips im Reiter ToDos** (`#dListenChips`, `dListenChipsZeichnen` in ansichten.js) ueber den Bereichs-Chips,
  erst ab zwei Listen, aktive Liste satt blau. Die Pille unter dem Titel (`h1.titel-schaltbar`) ist in `d-klein` ausgeblendet.
  Folge: **Umbenennen per Doppelklick auf den Titel gibt es nirgends mehr** (am PC war der Titel schon weg) - nur noch in den
  Einstellungen. Am PC bleibt der Wechsel im Kopf der Seitenleiste.
- **Einstellungen > Listen als Gruppenliste** (Hendriks Wahl "wie iOS"): eine Zeile je Liste (`baueListenZeile`: Name,
  Untertitel "geteilt mit 1" / "von Anna" / "nicht unter Heute", Haken bei der geoeffneten, Pfeil). Tipp oeffnet die Detailseite
  `#listeDetailAnsicht` (`zeichneListeDetail`, Ansicht `listeDetail` in `einAnsichten`): Schalter, "Diese Liste oeffnen", Teilen,
  Zugriff verwalten, Umbenennen, Liste loeschen (rot) bzw. bei geteilten nur "Verknuepfung loesen". "Zugriff verwalten" kehrt mit
  Zurueck zur Detailseite zurueck. Entfernt: `baueEigeneZeile`, `baueGeteilteZeile`, `baueListenName`, `macheZeileWaehlbar`.
  Das alte CSS (`.listen-zeile`, `.lz-kopf`, `.lz-knoepfe` ...) in style.css steht noch, wird aber nicht mehr benutzt.
- Hilfe (Listen & Teilen) angepasst. sw.js v120.
- **Getestet im Pane** (todo, Port 8790, Test-Cookie `pruef-fenster-rechts`): PC 1440 und 800 px, Handy 375 px; Monatswechsel
  Jan/Dez/Nov, Escape, Wieder-Oeffnen, Fenster gross ziehen; Schalter aus/an (Zahlen 6/4 -> 0 -> 6/4, Seitenleiste, Kalender bleibt 6);
  Listenwechsel per Chips; Detailseite samt Zugriff verwalten und Zurueck. **Ungeprueft:** echtes iPhone/iPad, Dunkelmodus der neuen
  Zeilen, Teilen-Knopf (Zwischenablage), Loeschen/Verknuepfung loesen.

### Nachtrag 12.12.2026: Monatswahl
- **Handy-Bug:** Bei offener Monatswahl bekommt `#kalMonatName` die Klasse `offen`; die PC-Regel `.kal-monat.offen { flex: 0 1 auto }`
  schlug dort die Handy-Regel `flex: 1 1 auto` (gleiche Spezifitaet, steht spaeter). Folge: Name schrumpft auf Textbreite, Filter/Heute/Zahnrad
  rutschen nach links. Fix: im Handy-Block `.kal-monat.offen, .kal-monat:hover { flex: 1 1 auto }` (`:hover` klebt am Touchscreen).
- **PC:** Die Monatswahl haengt ueber 560 px unter dem Monatsnamen statt mittig: `setzeWahlPosition()` (kalender.js) misst beim Oeffnen und setzt
  `--wahl-x` / `--wahl-y` am `#kalWahl`, die Box ist dort `position: absolute`. Am Handy unveraendert (mittig). sw.js v121.
- Getestet im Pane: Handy 375 px (Zeile vorher/offen/zu identisch), PC 1440 und 800 px (Lage), Escape, Aussenklick, Monat uebernehmen.

### Nachtrag 12.12.2026 (zweite Runde): Listenwechsel ueberall als Chips, Listen-Einstellungen auf einer Seite
Hendriks Wahl nach dem Test der ersten Runde: "Chips oben, ueberall gleich" und "Eine Seite, Schalter in der Zeile".
- **Listenwechsel:** Die Chip-Reihe `#dListenChips` (ansichten.js, `dListenChipsZeichnen`) gilt jetzt auch am PC (`html.d-gross.d-todos`,
  Regel in design-d.css mit `!important`, weil `html.d-gross .d-chips` alle Chips am PC ausblendet). Nur im Bereich ToDos (auch in
  einem einzelnen Bereich), nur ab zwei Listen. Der Kopf mit dem Auswahlmenue oben in der Seitenleiste (`.d-listen-wahl`, `dListenKnopf`,
  `dListenMenue`) ist **entfernt**. Ersatz: Die Ueberschrift "Bereiche" in der Seitenleiste heisst bei mehreren Listen
  "Bereiche · <Listenname>" (`#dBereicheTitel`), damit man in Heute/Ueberfaellig sieht, zu welcher Liste die Bereiche gehoeren.
  Folge: Bei NUR EINER Liste gibt es am PC keinen Hinweis mehr auf "Listen verwalten" - der Weg ist Einstellungen > ToDo > Listen.
- **Listen-Einstellungen:** EIN Abschnitt "Listen" statt "Meine Listen" + "Geteilt mit mir"; je Liste eine Karte (`.lz-karte`, `baueListenKarte`
  in app.js) mit Name, Untertitel ("Eigene Liste · geteilt mit 1 · geoeffnet" / "Geteilt von Anna"), dem Schalter "In Heute zeigen" und einem
  ···-Knopf. Dessen Menue (`baueListenMenue`): Teilen/Link kopieren, Zugriff verwalten (nur mit Mitgliedern oder Link), Umbenennen, Strich,
  Liste loeschen (rot); bei geteilten Listen nur "Verknuepfung loesen". Escape schliesst zuerst nur das Menue. **Entfernt:** Detailseite
  `#listeDetailAnsicht`, `oeffneListeDetail`, `zeichneListeDetail`, `baueDetailZeile`, `aktiviereListeAusEinstellungen` ("Diese Liste oeffnen"
  gibt es nicht mehr, dafuer die Chips). "Zugriff verwalten" kehrt mit Zurueck zur Hauptansicht zurueck, der Abschnitt bleibt offen.
- Karten brauchen `.ein-gruppe.lz-karte { background: ... !important }`: die Glas-Regel fuer `.ein-gruppe` in style.css schlaegt sonst jede Farbe.
- Hilfe (Listen & Teilen) angepasst. sw.js v122.
- **Getestet im Pane** (Test-Cookie `pruef-fenster-rechts`): PC 1440 px - Chips, Wechsel, Bereich-Ansicht, Heute/Kalender ohne Chips, Seitenleiste;
  Einstellungen - Karten, Menue (offen, Escape, Klick daneben, zweites Menue), Schalter ueber Text und Zeile (Zahlen 4 -> leer -> 4),
  Zugriff verwalten und Zurueck, Umbenennen oeffnet den Dialog; Handy 375 px - Chips, Karten, Menue im Bild; Dunkelmodus; Menue einer
  geteilten Liste ("Verknuepfung loesen") per Aufruf. **Ungeprueft:** echtes iPhone/iPad, Teilen (Zwischenablage), tatsaechliches Loeschen
  und Verknuepfung loesen, Listen-Menue in einem sehr kleinen Fenster (Menue ragt nach unten, das Fenster scrollt dann).

### Nachtrag 12.12.2026 (dritte Runde): Listenwahl am Titel, Listen im Dropdown/Blatt verwalten
Hendriks Wahl nach den Mockups in `ToDo-Entwurf-Listenwahl` (Idee C, "Fassung 2" mit Bearbeiten-Modus): Die Chips gefielen nicht.
- **Titel = Listenname mit Pfeil** (`.lw-anker` / `.lw-titelknopf`, `dAktualisieren` in ansichten.js, Zahl der offenen ToDos dahinter). Tipp oeffnet
  am PC/iPad (ab 700 px, `dKlein()`) ein Fenster direkt am Titel (`.lw-pop`), am Handy ein Blatt von unten (`.lw-blatt` mit Schleier).
  Am PC ist bei einem einzelnen Bereich der grosse Titel ausgeblendet (`d-ein-bereich`): dort ist die Seitenleisten-Ueberschrift
  "Bereiche · <Liste>" derselbe Knopf (`.lw-seitenknopf`, `dSeiteZeichnen`). "Gewohnheiten" am PC behaelt seinen Namen ohne Pfeil.
- **Neue Datei `listenwahl.js`** (nach ansichten.js, in sw.js und index.html eingetragen): baut Fenster/Blatt, haelt den Zustand
  (`lwOffen`, `lwBearb`, `lwMenue`, `lwUmb`, `lwLoesch`, `lwNeu`) und zeichnet nur `.lw-inhalt` neu (das Blatt faehrt sonst nicht ein).
  Die Logik der Aktionen bleibt in app.js: `loescheListe(b, fragen)`, `verlasseListe(b, fragen)` und `neueListeAnlegen(vorgabe)` haben dafuer
  einen Parameter bekommen (`fragen = false` / Name vorgegeben: kein Fenster, die Rueckfrage steht in der Zeile). Die Einstellungen > Listen
  (Karten mit ···) rufen sie unveraendert mit Fenster auf.
- **Normal:** Haken an der offenen Liste, Name, Untertitel ("geteilt mit 1" / "geteilt von Anna"), Zahl; oben "Bearbeiten", unten "Neue Liste ...".
  **Bearbeiten:** Griff (Ziehen = Reihenfolge), Schalter "In Heute" (`listeInHeute` / `setzeListeInHeute`, kalender.js, je Geraet+Konto),
  ···-Menue (Teilen/Link kopieren, Zugriff verwalten, Umbenennen, Strich, Liste loeschen rot; fremde Listen nur "Verknuepfung loesen"; klappt am
  unteren Rand nach oben). Umbenennen, Loeschen und Neue Liste laufen in der Zeile (Namensfeld bzw. Rueckfrage). "Neue Liste ..." ist ab zwei
  eigenen Listen gesperrt (`LW_MAX_EIGENE`, wie `MAX_EIGENE_LISTEN` auf dem Server). Escape: erst Eingabe/Rueckfrage, dann Menue, dann alles zu.
  "Zugriff verwalten" schliesst das Fenster und oeffnet Einstellungen > Mitglieder.
- **Reihenfolge ist neu und liegt in der Datenbank:** `functions/api/listen/reihenfolge.js` (POST `{ ids }`) setzt `board_members.position`
  fuer den angemeldeten Nutzer (je Person, gilt auf allen Geraeten; keine Migration noetig, die Spalte gab es schon). Schlaegt das Speichern
  fehl (offline), springt die Anzeige zurueck und es kommt eine Meldung. Die Reihenfolge gilt auch in den Einstellungen (eigene zuerst, dann geteilte).
- **Entfernt:** Chip-Reihe `#dListenChips` samt `dListenChipsZeichnen` und dem CSS (`.d-listen-chips`, `.d-liste-chip`); Hinweis-Text und Hilfe
  (Listen & Teilen) angepasst. Die alte Titel-Pille wurde danach aufgeraeumt (siehe unten).
- Stil steht am Ende von design-d.css ("Listenwahl am Titel"); z-index Fenster/Blatt 110 (ueber Leiste 58, unter Dialogen 120 und Snackbar 130).
- sw.js v123.
- **Getestet im Pane** (todo, Port 8790; Test-Cookie `pruef-fenster-rechts` plus zwei weitere Test-Nutzer in der lokalen D1): PC 1440, iPad 834,
  Handy 390; hell und dunkel. Auf/zu (Anker, Aussenklick, Escape), Wechsel, Bearbeiten, Schalter (Zahlen und localStorage), Menue (offen,
  Klick daneben), Umbenennen (Enter), Loeschen mit Rueckfrage und Abbrechen **und tatsaechlich** (Testliste), Neue Liste (Name mit `<b>"x"</b>` bleibt Text),
  Ziehen am Griff (synthetische Pointer-Ereignisse) samt Gegenprobe am Server, fremde Liste ("Verknuepfung loesen" nur bis zur Rueckfrage),
  Teilen am Handy (Dialog "Link teilen" liegt ueber dem Blatt), Zugriff verwalten, Seitenleisten-Knopf bei einzelnem Bereich.
  **Ungeprueft:** echtes iPhone/iPad (Touch-Ziehen am Griff, Tastatur im Blatt), Ziehen mit echter Maus, "Verknuepfung loesen" bis zum Ende, Teilen mit
  funktionierender Zwischenablage (im Pane fiel es auf den Dialog zurueck), Blatt in sehr niedrigen Fenstern (scrollt, `max-height: 88vh`).

### Nachtrag 12.12.2026 (dritte Runde): toter Titel-Code aufgeraeumt
Die alte Titel-Pille (der Listenname als `<h1 id="titel">` mit Pfeil, Klick-Menue und Doppelklick-Umbenennen) war in Design D seit Wochen
ausgeblendet und seit der Listenwahl am Titel (listenwahl.js) ohne Funktion. Entfernt:
- **app.js:** `listenMenue`, `titel`, `aktualisiereMenue`, `toggleMenue`, `schliesseMenue`, `starteTitelUmbenennen`, `zeichneTitel`, die Klick-/Doppelklick-Handler
  am Titel, der Menue-Teil im Escape-Handler und alle Aufrufe davon. `zeigeAktiveListe` setzt nur noch `state`. `benenneListeMit` zieht Titelknopf und
  Seitenleiste jetzt ueber `window.dNachTagOben` nach (vorher fehlte das beim Umbenennen aus den Einstellungen).
- **index.html:** `<h1 id="titel">` und `#listenMenue`. **glas.js:** `.titel-schaltbar` aus der Knopf-Auswahl.
- **style.css:** `.titel-name/-schaltbar/-pfeil/-edit`, `.menue-eintrag.aktiv`, `.menue-von`, die Glas-Kapsel-Regeln des Titels (`.topbar h1.titel-schaltbar`, "Titel als Glas-Kapsel",
  "Titel-Kapsel: Breite", `:is(...)`-Listen der Reaktion). **design-d.css:** die `h1`-Regeln. Das alte Karten-CSS (`.listen-zeile`, `.lz-kopf`, `.lz-knoepfe`) bleibt: `zeichneMitglieder`
  (Zugriff verwalten) benutzt es noch. Ebenso bleiben `.listen-menue` und `.menue-eintrag` (das ···-Menue der Listen-Einstellungen und der Listenwahl nutzt sie)
  und die allgemeinen `.topbar h1`-Regeln (admin.html hat einen eigenen h1).
- **Verhaltensaenderung am Handy (bewusst):** "Gespeichert" war bei nur EINER Liste versteckt (die Regel `.topbar:has(> h1:not(.titel-schaltbar)) > #saveStatus` hing an der Pille);
  mit zwei Listen war es sichtbar. Jetzt ist es immer sichtbar - wie bisher bei mehreren Listen, in der Titelzeile (Design D), ohne dass die Seite springt.
- sw.js v124. **Getestet im Pane:** PC 1440 und Handy 390 - Titelknopf, Wechsel, Umbenennen aus dem Skript (Titel und Seitenleiste ziehen mit), Einstellungen auf/Escape,
  keine neuen Konsolenfehler. **Ungeprueft:** admin.html (h1 dort unberuehrt, aber nicht geoeffnet), echtes iPhone.

### Nachtrag 12.12.2026: neues App-Icon (weisser Haken auf zwei Scheiben)

- Neues Icon nach Apples App-Icon-Regeln (Entwurf G, Vorlage `ToDo-Entwurf-Icon/g-hell.svg`): Blauverlauf, zwei zarte weisse Scheiben (10 % und 12 %), weisser Haken davor; randloses Quadrat ohne eingebauten Schatten oder Glanz. `icon-192.png` und `icon-512.png` stammen aus dem 1024-px-Export (Chrome-Rendering der SVG, Pillow LANCZOS, RGB ohne Alpha) - damit entfaellt die Transparenz-Falle der alten KI-Quellbilder.
- sw.js v125 (die Icons stehen in der Vorab-Cache-Liste). **Getestet lokal:** frisch installierter Worker legt die neuen Dateien (9375 und 28806 Byte) ab, Ecken und Kantenmitten voll deckend, Manifest und `link rel` zeigen auf die beiden Dateien. **Ungeprueft:** echtes iPhone. Ein schon auf dem Homescreen liegendes Icon aendert sich nach meiner Kenntnis erst, wenn man die App entfernt und neu hinzufuegt.
- Nicht angefasst: `og-bild.png` (Link-Vorschau) zeigt noch das alte weisse Haken-Quadrat auf Indigo.

### Nachtrag 12.12.2026: Link-Vorschau (og-bild.png) zum neuen Icon

- `og-bild.png` (1200x630) neu: Blauverlauf wie im App-Icon, darauf dessen Motiv ohne Kachel (zwei zarte Scheiben, weisser Haken), Titel "ToDo-Liste" und Untertitel wie bisher. Der weisse Inhalt liegt in x 306 bis 892, also innerhalb des mittleren Quadrats (285 bis 915) - quadratische Zuschnitte verlieren nichts.
- Das alte Pillow-Skript gab es nicht mehr; die neue Quelle ist `ToDo-Entwurf-Icon/og-quelle.html` (ausserhalb des Repos), gerendert mit Chrome headless (`--window-size=1200,630 --screenshot`), Schrift Segoe UI. sw.js unveraendert: das Bild steht nicht in der Vorab-Cache-Liste.
- **Ungeprueft:** wie WhatsApp, Signal und Slack die Vorschau anzeigen. Diese Dienste merken sich die alte Vorschau je Link oft tagelang; neue Links zeigen das neue Bild nicht sofort.


## Darkmode A: Grund und Karten im Grau der Seitenleiste (seit 12.12.2026, sw v126)

Hendrik fand die Mitte der App im Dunkeln "noch nicht so gut", die Seitenleiste dagegen schon. Gemessen: Seitenleiste
`--col-bg` #2c2c2e, Mitte aber Grund #0d0d0f (Kalender #000) mit getoenten Koepfen - Rand heller als Mitte. Entwuerfe A-D
liegen als Bilder der ECHTEN App in `Documents/Claude-Code/ToDo-Entwurf-Dunkel/` (ausserhalb des Repos); gewaehlt: **A mit farbigem Titel**.

- Block "Darkmode A" am ENDE von `design-d.css` (laedt nach `style.css`, schlaegt "Darkmode D" und "Kalender D" dort).
- Grund `--bg` #1c1c1e, Karten/Zeilengruppen/Kalenderzellen `--row` / `--streifen` #2c2c2e. Koepfe der Bereiche OHNE Toenung
  (`--kopf-ton` #2c2c2e), Titel und ＋ in der Bereichsfarbe (80 % + Weiss). Kein Farbpunkt vor dem Namen (der Titel traegt die Farbe).
- Falle: `.tag-gruppe`, `.fok-oben`, `.fok-heute .fok-inhalt`, `.hinweis`, `.offline-banner` hatten `#1c1c1e` FEST in `style.css`
  (nicht `--row`) - sie waeren im neuen Grund untergegangen und stehen deshalb im Block eigens auf #2c2c2e.
- Falle: die ganzseitigen Handy-Ansichten (Einstellungen, Gewohnheiten, Zeit, Hilfe, Timer, Termin) setzten `--row` auf #1c1c1e
  zurueck, weil der Grund fast schwarz war. Mit Grund #1c1c1e waeren die Gruppen unsichtbar; der Block setzt sie wieder auf #2c2c2e
  (`@media (max-width: 560px)`, gleicher Selektor wie in style.css).
- Spezifitaet: Gegenregeln in style.css sind teils (0,6,0) (`.column:not(.drop-target):not(:has(.col-koerper:empty))`), deshalb
  `html:root[data-theme="dark"]` davor und der `:has`-Teil wiederholt. "Ohne Bereich" leer bleibt ohne Flaeche.
- Unveraendert: Hellmodus, PC-Fenster (Einstellungen/Neu/Detail rechts, #1c1c1e bzw. #000 mit Gruppen #1c1c1e/#2c2c2e).
- Pruefen im Browser-Pane: Service Worker + Cache loeschen, sonst steht das alte Stylesheet (die Pane-Werte stammten erst aus dem Cache).
  Wechsel hell/dunkel per `setAttribute` zeigt im Pane Zwischenwerte der Uebergaenge - fuer saubere Bilder frisches Chrome-Profil
  (`ToDo-Entwurf-Dunkel/aufnahme.mjs`).


## Tipps raus, Seitenleiste ohne "Tag" (seit 12.12.2026, sw v127)

Hendrik: die beiden einmaligen Tipps oben (Listen, Home-Bildschirm) gefielen ihm nicht, und links unter "Tag" in der Seitenleiste sah er keinen Sinn.

- **Tipp "Listen" ist weg** (veraltet: seit 12.12. ist der Titel der Listenwechsler, das erklaert sich selbst).
- **Tipp "Home-Bildschirm" wohnt jetzt in den Einstellungen**: Zeile "Als App installieren" (`#appAbschnitt`, ein `<details>` in der globalen Gruppe direkt unter Benachrichtigungen). Nur am Touchscreen (`pointer: coarse`) und nur im Browser, nicht in der installierten App (`zeigeAppAbschnitt()` in `app.js`). Kein Wegklicken, kein localStorage-Merker mehr.
- `#hinweisleiste`, `baueHinweis()`, `zeigeHinweise()` und die `.hinweisleiste`-CSS sind raus. **`.hinweis` in der CSS bleibt**: die Zeile im Fokus-Bildschirm (`.zf-ort.hinweis`) haengt daran.
- **Seitenleiste:** Ueberschrift "Tag" und Eintrag "Gewohnheiten" entfernt. **"Zeit" bleibt** (`.d-seite-zeit`) - am PC/iPad ist es die einzige sichtbare Stelle der Zeiterfassung (`.kopf-knoepfe` ist dort aus). Gewohnheiten stehen weiter unter "Heute" (Tagesansicht bzw. Heute-Spalte) und ueber "Gewohnheiten ›" im Fenster mit Verlauf; am Handy bleibt der Chip "Gewohnheiten" im Reiter ToDos.
- Der Filter `"gew"` (ganzseitige Gewohnheiten-Ansicht) ist ab 700 px nicht mehr erreichbar; ein alter Merker in `localStorage.dFilter` wird in `ansichten.js` beim Laden und in `dFilterPruefen` (frueher `dChipsZeichnen`) auf "alle" gesetzt. Seit 18.12.2026 gibt es `"gew"` auch am Handy nicht mehr.
- Alte localStorage-Schluessel `hinweisHomeGesehen` / `hinweisEinstellungenGesehen` bleiben in den Browsern liegen, tun aber nichts.
- **Ungeprueft:** echtes iPhone/Android (getestet im Browser-Pane mit Mobil-Voreinstellung, die `pointer: coarse` meldet).

## Ruhige ToDos und Heute: Entwurf A "Gruppe" (seit 17.12.2026, sw v128)

Hendriks Auftrag: ToDos und Heute gefielen ihm nicht. Antworten: Bereich als Titel, **weniger Kaesten und Flaechen, nicht so bunt**, nur der Look (Aufbau und Bedienung bleiben), Vorbild Apple Erinnerungen, in Heute stoerte alles (Aufbau, Zeilen, Kopf mit Wochenstreifen). Er bekam drei Entwuerfe (`Documents/Claude-Code/ToDo/entwuerfe/Listen/uebersicht.html`, ausserhalb des Repos) und waehlte **A**. B "Papier" (gar keine Flaechen) und C "Blatt" (eine Flaeche) sind verworfen.

Alles steht als **ein Block am Ende von `design-d.css`** ("Ruhige ToDos und Heute"). Selektoren mit `html:root` davor (style.css hat Gegenregeln bis (0,6,0)), beim Plus dreifach `:root`.

- **Bereich:** `.column` ohne Flaeche; Titel (`.col-title`, 21 px fett, neutrale Textfarbe) frei ueber der Gruppe, Bereichsfarbe nur als 10-px-Punkt (`.col-title::before`, `--col-farbe`), Zaehler grau. Die weisse Gruppe ist jetzt `.col-koerper` (Radius 12, `--row`). Bereich ohne offene ToDos: keine Flaeche, nur Titel + "Erledigt (n)"; der Text "Keine offenen ToDos." ist ausgeblendet (`.empty`), der Zaehler zeigt die 0.
- **Einzelner Bereich (Klick in der Seitenleiste):** `html.d-gross.d-ein-bereich` macht den Namen 34 px gross (wie "Heute").
- **Plus im Bereichskopf:** nur das blaue Symbol. Hover/Druck neutral grau (nicht in Bereichsfarbe). Hover nur unter `@media (hover: hover)` (siehe Hover-Tipp-Falle).
- **Zeile:** Ampel-Balken (`.todo::after`) weg. Dringlichkeit nur im Text der Faelligkeit: `.overdue` rot, `.today` orange, alles andere grau, normales Gewicht.
- **Heute:** Balken (`.kal-todo-zeile.faellig::after`) und Kapseln (`.kal-faellig`) weg, nur leiser Text rechts (heute orange, sonst grau, auch ueberfaellig und "morgen"). Abschnittstitel (`.tag-oben .kal-gruppe`) 21 px fett statt grauer Grossbuchstaben. Gleiche Regeln wirken in der Tagesspalte des Kalenders, weil dort dieselbe Zeile (`.kal-todo-zeile`) benutzt wird.
- **Ablageziel beim Ziehen:** `.column.drop-target` behaelt den gestrichelten Rahmen (eigene Regel, sonst frisst `outline: 0` ihn).
- **Nicht angefasst:** Wochenstreifen (`.d-woche`) bleibt wie er war (blauer Kreis), Termine-Zeilen, Gewohnheiten, Zeitraster, Zeilenabstaende, Spaltenzahl (zwei Spalten am PC wie vorher), Abstand der Spalten (`gap` bleibt 18 px; `BEREICH_ABSTAND` in app.js haengt daran).
- **Entwurfs-Werkzeug:** `entwuerfe/Listen/aufnehmen.mjs` fotografiert die echte App (lokaler Server, Test-Session `pruef-fenster-rechts`) mit Varianten-CSS aus `varianten/`, `bauen.py` baut die Uebersicht. Es spielt Tagesdaten und Google-Termine von heute nur im Speicher ein.
- **Ungeprueft:** echtes iPhone/iPad, Hover mit echter Maus, "Ohne Bereich"-Spalte (Testdaten haben keine), Gewohnheiten/Zeitfenster im neuen Look nicht gesondert angesehen.

## Bereichsfenster am Handy, Gewohnheiten nur bei "heute" (seit 18.12.2026, sw v129)

Hendriks Auftrag: (1) Unter Heute sollen die Gewohnheiten bei einem anderen Tag nicht mehr stehen, (2) am Handy sollen Gewohnheiten nicht unter "Alle ToDos" auftauchen, (3) die scrollbare Bereichs-Chip-Reihe gefiel ihm nicht, er wollte ein kleines Fenster von links "wie in der Claude-App".

- **Gewohnheiten nur bei heute** (kalender.js, `zeichneTagOben`): `fokusOben(tag === heute, tagObenEl)`. Bei Gestern/Morgen/jedem anderen Tag raeumt fokus.js den Abschnitt weg (`#fokOben` ist dann gar nicht im DOM). Gilt fuer alle Geraete, weil die Tagesansicht ueberall dieselbe ist. Grund: der Haken schreibt immer auf heute (`setzeTag` nimmt `todayStr()`), unter "Mittwoch" waere er irrefuehrend. Hendriks Wahl "ganz ausblenden" gegen "nur vergangene Tage zeigen": das haette eine neue Server-Abfrage gebraucht, `gewohnheiten/heute` lehnt Daten ausserhalb Serverzeit +-1 Tag ab (`pruefeHeute`). Nachtragen fuer Vergangenes geht weiter ueber "Gewohnheiten ›" (Fenster Verlauf).
- **Chip-Reihe weg** (`#dChips`, `dChipsZeichnen`, `dChip`, `.d-chips`/`.d-chip*`), samt dem Filter `"gew"` und `#dGew`, `html.d-gew-filter`. Uebrig ist `dFilterPruefen()` (gewaehlter Bereich geloescht oder andere Liste: zurueck auf "alle"; faengt auch einen alten Merker `"gew"` ab). `.d-ueber-punkt` bleibt (roter Punkt im Fenster).
- **Bereichsfenster:** `#dFenster` in index.html (Body-Ebene, vor `.app`), Logik `dFensterZeichnen` / `dFensterEintrag` / `dFensterOeffnen` / `dFensterSchliessen` in ansichten.js, CSS am Ende von design-d.css. Der Knopf (Symbol "Seitenleiste") wird in `dAktualisieren` links vor den Titel gesetzt (`dTitel.prepend(dFensterKnopf)`, nur Reiter ToDos und nur unter 700 px, sonst `display:none`). Inhalt: "Alle ToDos" und alle Bereiche der aktiven Liste (wie die Seitenleiste: "Ohne Bereich" nur mit Inhalt; anders als die alten Chips auch leere Bereiche) mit Farbpunkt, Zahl und rotem Punkt bei Ueberfaelligem; die Zeilen sind die `.d-nav` der Seitenleiste. Ein Tipp waehlt (`dWaehle`) und schliesst.
- **Zu geht per:** Tipp auf den Schleier, Wischen nach links ueber dem Fenster (dx < -50 und mehr waagerecht als senkrecht), Escape, Wahl eines Eintrags, Wechsel auf einen anderen Reiter oder eine Breite ab 700 px (Pruefung in `dAktualisieren`). Wischen vom linken Rand zum OEFFNEN gibt es bewusst nicht (Hendriks Wahl "nur Knopf": Kollision mit der Zurueck-Geste von Safari).
- **Sichtbarkeit per `visibility` + Klasse `.offen`, nicht per `[hidden]`:** so gleitet es aus, und die hidden-CSS-Falle (eigene display-Regel schlaegt `[hidden]`) tritt nicht auf. z-index 90: ueber der Leiste (58), unter Sperre (100) und Listenwahl-Blatt (109/110).
- **Meine Calls (Hendrik gesagt):** Knopf links vom Titel (wie die Claude-App), Titel bleibt der Listenname mit Wechsler; Ueberschrift im Fenster "Bereiche · Listenname" nur als Text (kein zweiter Listenwechsler); Breite min(82 vw, 320 px).
- **Getestet im Pane** (375 px, Test-Cookie `pruef-fenster-rechts`): Knopf oeffnet, Fokus auf dem gewaehlten Eintrag, Wahl "Gruen" filtert auf einen Bereich und schliesst, Schleier/Escape/Wischen schliessen, senkrechtes Wischen nicht, Reiter-Wechsel schliesst, alter Merker `"gew"` landet auf "alle"; Heute: Gestern und Morgen ohne Gewohnheiten, Heute mit; 1280 px: Seitenleiste wie vorher, kein Knopf, kein Fenster. Darkmode des Fensters im Bild gesehen (Grund `--bg`, Zeilen wie die Seitenleiste). **Ungeprueft:** echtes iPhone (Touch-Wischen, Safe-Area oben/unten, Verhalten der Zurueck-Geste).

## Termine kraeftiger (seit 18.12.2026, sw v130)

Hendrik fand die Termine im Kalender zu blass (Chips im Monatsraster, Serientermine, Tagesliste/Heute/Tageskarte; NICHT das Termin-Fenster). Mockups A/B/C in `ToDo/entwuerfe/Kontrast/` (Zahlen: `erzeuge_varianten.py`, Messung: `kontrast.mjs`), seine Wahl am 18.12.2026: **hell Stufe A "Behutsam", dunkel Stufe B "Kraeftig"**, Tagesliste mit zarter Terminfarbe. Bleibt: getoent ohne Kante, keine satte Flaeche (09.10.), Serien ohne Flaeche (19.10.), kein Lichtfleck/Farbschein.

- **Chips (`.kal-balken:not(.kal-balken-luecke):not(.serie)`, letzter Block der style.css):** hell Flaeche 25 % Terminfarbe ueber `--streifen`, Schrift 50 % Terminfarbe + Rest `#000`, Staerke 600, Groesse unveraendert 10 px. Dunkel Flaeche 38 %, Schrift 32 % + Rest `#fff`, Staerke 700, am PC (ab 561 px) 10,5 px (Handy bleibt 10 px). Chip-Hoehe bleibt 15 px (Rasterlogik misst mit).
- **Serien (`.kal-balken.serie`):** weiter ohne Flaeche und ohne Kante, nur die Schrift ist dunkler/heller (hell 50 % + `#000`, dunkel 32 % + `#fff`) und Staerke 600 statt 500. Rote Serien bleiben volle Chips (`istRot()`).
- **Tagesliste (`.kal-termin-zeile`):** `baueTerminZeile` setzt `--termin-farbe` an der Zeile; CSS `[style*="--termin-farbe"]` legt eine zarte Flaeche darunter: **hell 6 %, dunkel 10 %** (Stufe B hatte 10 % / 16 %, das war fuer "Heute" zu viel Farbe), Radius 10 px, 2 px Abstand; im Handy-"Heute" (`.tag-gruppe`) Radius 10 px und Padding 8/12/8/6. Ohne Farbe bleibt die Zeile flach. Balken 5 px (vorher 4), Dauer-Text `--text` zu 72 % (dunkel 78 %) statt `--muted`, Titel 600. Hover tont die Flaeche um 6 % Textfarbe nach.
- **Gemessen (WCAG, 22 Google-Farben, `kontrast.mjs nachher`):** Chip-Schrift gegen Flaeche hell min 4,61 (Graphit alt), dunkel min 4,50 (Graphit alt, knapp); Serien-Schrift hell min 4,92, dunkel min 7,55; Tagesliste Titel min 10,7, Dauer min 6,7. Die Raster-Aufnahmen (PC und Handy, hell und dunkel) sind pixelgleich mit den Mockups A (hell) und B (dunkel).
- **Ungeprueft:** Hover (Maus), echtes iPhone/Samsung. Die Prozente der Tagesliste (6 %/10 %) sind ein Startwert nach Augenmass; wenn Hendrik mehr oder weniger will, stehen sie nur in den zwei `--termin-flaeche`-Zeilen der style.css.

## Heute: Zeitleiste (seit 18.12.2026, sw v131)

Hendrik: Heute "nicht ganz rund" - ein Termin um 10 Uhr stand um 12 Uhr genauso da wie alle anderen. Er schaut tagsueber immer wieder rein und wollte unter Heute den naechsten Termin (morgen, sonst uebermorgen ...). Entwuerfe A/B/C in `ToDo/entwuerfe/Heute/` (ausserhalb des Repos; `aufnehmen.mjs` fotografiert die echte App mit fester Uhr `UHR=hh:mm`, `pruefen.mjs` prueft die Bedienung), seine Wahl: **C "Zeitleiste" + beim laufenden Termin der Balken aus B**.

- **Wo:** `zeichneTagesliste` (kalender.js), nur wenn `!karte && tag === heute && googleZustand.verbunden`. Andere Tage im Wochenstreifen, die Tages-Karte am Handy und "kein Google" behalten die alte Termin-Liste (Block steht in `if (!zeitleiste)`).
- **Reihenfolge heute:** Termine (Zeitleiste) -> Als Nächstes -> Überfällig -> ToDos -> Gewohnheiten. Bis dahin standen die Termine unter den ToDos (am Handy unter der Falte).
- **Zeitleiste:** `baueZeitleiste` / `fuelleZeitleiste` / `zlZeile` / `zlJetzt` / `zlFrei`. Zustaende `zl-vorbei` (blass, Punkt hohl), `zl-laeuft` (Zeit rot, "noch 30 Min", Balken `.zl-balken` in Terminfarbe), `zl-naechster` ("in 2 Std"), `zl-kommt`, `zl-ganztags` (oben, Kalender-Symbol). Rote Jetzt-Linie vor dem ersten kommenden - nicht, solange etwas laeuft (dann zeigt der Balken die Stelle). Luecken ab `ZL_FREI_AB_MIN` (30) als "1½ Std frei", nur ab jetzt, ueberlappende Termine zaehlen bis zum spaetesten Ende.
- **Minutentakt:** `aktualisiereZeitleisten` alle 30 s und bei `visibilitychange` - zeichnet NUR die `.zl`-Boxen neu (Termine haengen an `box._termine`), nicht den Tag: offene Anlege-Zeile/Ziehen bleiben unberuehrt.
- **Als Nächstes:** `baueAlsNaechstes` sucht bis 14 Tage weit den ersten Tag mit Terminen, zeigt dessen ersten Termin mit Uhrzeit (sonst den ganztaegigen) als normale `baueTerminZeile`; Tipp oeffnet ihn unter SEINEM Tag. Sieht nur, was von Google geladen ist (der angezeigte Monat) - am Monatsende kann der naechste Monat fehlen.
- **CSS:** Block "Zeitleiste fuer heute" am Ende von `design-d.css`; Ring um die Punkte in der Gruppenfarbe ueber `--zl-grund` (dunkel #2c2c2e).
- **Getestet lokal** (headless, Uhr fest 08:00/12:00/22:40, hell+dunkel, Handy+PC): Zustaende, Frei-Luecken, Balken 50 %, Klick oeffnet Termin, Als-Nächstes-Klick, Minutentakt (+45 Min), Samstag gewaehlt = alte Liste, keine Konsolenfehler. **Ungeprueft:** echtes iPhone/iPad, echte Google-Termine (nur nachgestellte), Mitternachtswechsel bei offener App, Monatsende.

## Heute: Runde 19.12.2026 (sw v132)

Hendrik wollte Heute aufraeumen, Ueberfaelliges deutlicher und die Seitenfenster einheitlich. Drei Mockup-Runden in `ToDo/entwuerfe/Heute2/` (`uebersicht.html`, `uebersicht2.html`, `uebersicht3.html`, Uebergabe `umsetzung.md`, Aufnahme-Werkzeug `aufnehmen.mjs`, Pruefwerkzeug fuer die echte App `pruefen.mjs` - beide brauchen den `todo`-Server und die Test-Session `pruef-fenster-rechts`). Alle sieben Entscheidungen von Hendrik bestaetigt ("Go"). Gilt NUR fuer `#tagOben` (Heute); die Kalender-Tagesspalte und die Tages-Karte am Handy bleiben, wie sie waren ("im Kalender ist das gut"). `zeichneTagesliste` kennt das als `inHeute = ziel === tagObenEl`.

- **Seitenfenster rechts schieben den Inhalt (ab 1200 px, kein Schleier):** Bearbeiten, Neu, Termin, Bereich, Gewohnheit, Zeit-Eintrag und das Zeit-Fenster (`#timerPopup`). Block "Seitenfenster rechts schieben den Inhalt" am Ende von `design-d.css`. EIN Mechanismus, kein JS: das Ueberlagerungs-Element bekommt `pointer-events: none` und `background: none`, nur die Box nimmt Klicks an; `body` bekommt per `html.d-gross:has(<Fenster>:not([hidden])) body { padding-right: 400px }` Platz (der Bereichs-Dialog ist ein dynamisches Element ohne `hidden`, darum `:has(.bereich-fenster)`), im Kalender dasselbe mit `.kalender { right: 400px }` (schlaegt die Tagesspalte, 380 px). Breite einheitlich **400 px** (Bearbeiten hatte 380, `html.d-detail-offen` bleibt, nur die Zahl). Darunter (iPad hochkant, Handy) alles wie vorher. **Folge, die Hendrik kennt:** "Klick daneben speichert" im Neu-Fenster entfaellt am PC (der Klick trifft jetzt die App; die Handler `e.target === popup` laufen ins Leere), Speichern und ✕ bleiben. **Ausnahme (mein Call):** liegt darunter ein mittiges Fenster mit eigenem Schleier (`#einstellungenPopup`, `#gewFenster`, `#zeitFenster`, `#hilfeFenster`) oder der Fokus-Bildschirm (`#zeitFokus`), bleibt das rechte Fenster eine Unterfrage davon: Schleier wie vorher, nichts schiebt - sonst schlosse ein Klick auf den Schleier das untere Fenster (Gewohnheit anlegen aus dem Verlauf, Zeit-Eintrag aus der Statistik).
- **Gewohnheiten:** eigene Ueberschrift im Stil von Termine/ToDos (`#fokOben` ist jetzt `button.kal-gruppe.fok-oben-gruppe` mit "Gewohnheiten ›" und der Bilanz "0 von 2" rechts als `.kal-gruppe-anzahl`), der Inhalt ist **immer aufgeklappt**; ein Tipp auf die Ueberschrift oeffnet den Verlauf (wie vorher das Wort). Karte mit Pfeil/"heute"-Chip, `fokObenKopf`, `fokObenOffen` und die Klasse `zu` sind weg (`fokus.js`, `index.html`); der alte localStorage-Merker `fokObenOffen` bleibt ungenutzt liegen. Die Gewohnheiten-Zeilen stehen in `.fok-oben-koerper` (weisse Karte, dunkel #2c2c2e). Die Heute-Spalte `#fokHeute` (Klappen dort) ist unveraendert.
- **Ueberfaellig, Variante A:** `kopf.classList.add("ueberfaellig")` (nur `inHeute`); CSS faerbt Titel, Zahl (fett) und `.kal-faellig` der Zeilen in `var(--red)` - keine Flaeche, kein Balken. Zeitangabe ueber `faelligKapsel(iso, relativ)`: 1 Tag = "gestern", 2 bis 6 = "vor N Tagen", ab 7 Tagen das Datum wie bisher (volles Datum im Tooltip). `baueEintrag(..., relativ)` reicht es durch; die Seitenleisten-Ansicht "Ueberfaellig" (`ansichten.js`) und die Kalender-Tagesspalte zeigen weiter das Datum.
- **Zeitleiste (Termine in der weissen Karte):** unveraendert.
- **"Als Nächstes" ohne weisse Karte:** `baueAlsNaechstes(tageTermine, heute, unterHeute, ohneKopf)`: die graue Zeile "Morgen" ueber dem Termin entfaellt, der Tag steht in der Zeitspalte ueber der Uhrzeit (`baueTerminZeile(t, zeitZeigen, tagText)`, `.kal-termin-zeit.mit-tag` 58 statt 46 px, `.kal-termin-zeit-tag` 11,5 px grau 600; "Morgen", sonst "Di 22.12."; bei Ganztaegigen ueber dem Kalender-Symbol). Toenung nur um den Termin, Radius 12: `--termin-flaeche` = Terminfarbe 8 % (dunkel 14 %) **ueber `var(--row)` gemischt**, nicht ueber dem Grau (wirkt stumpf). Es wird die Variable gesetzt, nicht `background` - so greift der Hover aus style.css weiter.
- **Termine anderer Tage unter Heute (Wochenstreifen, z. B. Morgen):** keine weisse Karte, jeder Termin eine eigene getoente Flaeche auf dem Grund (gleiche Mischung, 6 px Abstand): reines CSS, `#tagOben .tag-gruppe:has(> .kal-termin-zeile)`. Termine ohne Farbe bekommen die Mischung mit `var(--muted)`.
- **Leerer Tag, Fassung B:** hat Heute keine Termine (und Google ist verbunden), IST die Ueberschrift die graue Zeile "Heute keine Termine" (`.kal-gruppe.leer-kopf`, kein ＋ - Termin anlegen geht ueber Neu), darunter die kleine Zeile "Nächster Termin" und der Termin wie bei "Als Nächstes" (Tag in der Zeitspalte). Hat Heute keine faelligen ToDos (nichts Ueberfaelliges, nichts im Vorlauf, d. h. `ruhig`), steht dort die graue Ueberschrift "Heute nichts fällig" und darunter eine Karte mit "Nächstes ToDo" (`naechstesToDo(tage, heute)`: erstes offenes ToDo mit Datum nach heute, Listen aus `listenNichtInHeute` fehlen schon) samt Datum; gibt es keins, steht nur die Ueberschrift. Das hebt die Regel vom 10.10. auf ("nichts fällig" nicht wieder einbauen, brach in der schmalen Spalte dreifach um) - Hendrik will es jetzt ausdruecklich, kurz in einer Zeile; bei 338 px Heute-Breite bricht nichts um. **Nur-Ueberfaelliges** (heute nichts, aber Ueberfaelliges da) bleibt wie vorher: Ueberfaellig + "ToDos" mit "Nichts fällig.".
- **Getestet lokal** (headless Chrome ueber `pruefen.mjs`, Uhr fest 12:00, Google-Termine nur im Speicher, hell + dunkel): Handy 390 px und PC 1600 px, Szenen voll, leer, naechster Termin erst in 3 Tagen, gar nichts, nur Ueberfaelliges, Wochenstreifen Morgen; Fenster bei 1600/1200/1199 px (1200 schiebt, 1199 nicht); Fenster ueber Fenster; im Browser-Pane Klick-Trefferpruefung (`elementFromPoint` trifft links vom Fenster die App) und Oeffnen/Schliessen aller Fenster (Platz kommt zurueck); keine Konsolenfehler. Bilder stimmen mit den Mockups ueberein bis auf: das naechste ToDo zeigt wie alle ToDo-Zeilen seinen Bereich (im Mockup fehlte er, dort kam das ToDo roh aus `state.todos`).
- **Ungeprueft:** echtes iPhone/iPad, Hover mit echter Maus, echte Google-Termine (auch ganztaegige als naechster Termin), Monatsende ("Sa 02.01."), Mitternachtswechsel. (Die Heute-Spalte ab 1380 px, `kalHeuteSpalte`, wird nicht mehr gezeigt - ob "Heute nichts fällig" dort umbraeche, stellt sich nicht; die schmalste Heute-Breite ist das Handy mit 338 px.)
- **Bekannt, nicht Teil dieser Runde:** die Regel `#tagOben .kal-gruppe:has(+ .tag-gruppe:not(:has(> :not(.kal-leer-todos))))` (style.css, Block "Heute (aus Idee B)") ist ungueltig - `:has()` darf nicht in `:has()` stehen - und tut in Chrome nichts. Folge: sind heute nur Ueberfaellige da, steht am Handy eine leere Ueberschrift "ToDos" ohne Inhalt.

### Nachtrag 19.12.2026 (sw v133/v134): Fenster gleich breit, Termin direkt bearbeiten, ✕ verwirft, Teilen als Kalenderdatei

Hendriks Wunsch am Abend: der rechte Teil soll immer gleich gross sein und nichts verdecken, ein Tipp in die Termin-Ansicht soll gleich ins Bearbeiten fuehren, die Knoepfe bei ToDo und Termin sollen gleich aussehen, ✕ verwirft und Speichern/Klick daneben speichert, und Termine sollen sich als Kalenderdatei teilen lassen.

- **Aufgeraeumt (v133):** die ungueltige `:has`-in-`:has`-Regel fuer die leere "ToDos"-Ueberschrift am Handy ist durch `#tagOben .kal-gruppe:has(+ .tag-gruppe > .kal-leer-todos:only-child)` ersetzt (style.css); das tote CSS vom alten Gewohnheiten-Kopf (`.fok-oben-kopf*`, `-bilanz`, `-pfeil`, `.fok-oben.zu`) ist raus.
- **Alle rechten Fenster 400 px, schieben ab 700 px (`html.d-gross`):** vorher schoben Bearbeiten/Neu/Termin erst ab 1200 px (darunter lagen sie mit Schleier ueber der Liste, die Tagesspalte schob schon ab 1000 px und war 380 px breit). Jetzt ist alles 400 px und schiebt. Unter 1000 px geht die Seitenleiste weg, solange ein Fenster offen ist (`body padding-left: 0`, `.kalender left: 0`), damit der Kalender nicht zu schmal wird - Nachteil: die Navigation links fehlt, solange ein Fenster offen ist. Gemessen bei 1600/1194/834 px: Fenster 400 px, Kalender 1200/794/434 px, nichts verdeckt.
- **Folge des Schiebens - Klick daneben:** die Ueberlagerung hat `pointer-events: none`, der alte Handler auf dem Schleier (`e.target === popup`) kommt nicht mehr an. Deshalb faengt je ein document-Capture-Handler den Klick ab (nur wenn die Ueberlagerung `pointer-events: none` hat, nur wenn auch das Druecken draussen begann, nicht in `.admin-popup/.eingabe-popup/[role=dialog]`): `bearbeiten.js` (bestand schon), `kalender.js` (`terminKlickDraussen`) und `anlegen.js` (`anlegenDraussen`). Ein Klick daneben **speichert**: ToDo-Bearbeiten immer, Termin-Bearbeiten nur bei einer Aenderung (sonst schliesst es), Neu (ToDo und Termin) mit Titel legt an, ohne Titel schliesst es. Bereich-/Gewohnheit-/Zeit-Fenster: unveraendert "abbrechen".
- **Termin-Ansicht: Tipp wechselt ins Bearbeiten** (`zumBearbeiten` in `baueTerminAnsicht`, Klasse `antippbar`): ein Tipp auf Titel/Farbe/Zeit/Ort/Notiz wechselt, Links bleiben Links, markierter Text wechselt nicht. Titel, Notiz und Ort springen gleich ins Feld. Der Knopf "Bearbeiten" ist weg (Kopf und Fuss). Das **kehrt die Entscheidung vom 25.09.2026 um** (Direktes Aendern in der Ansicht nicht wieder vorschlagen) - jetzt ausdruecklich Hendriks Wunsch.
- **Wechsel auf einen anderen Termin sichert im Hintergrund** (`sichereOffenenTermin`, `terminGeaendert` ueber `formularFelder.ausgang`): wer im Bearbeiten etwas aendert und dann einen anderen Termin antippt, verliert nichts; `speichereTermin(termin, fAuftrag)` laeuft dafuer ohne das offene Formular anzufassen.
- **Kopf wie beim ToDo:** `blattKopf` hat jetzt `teilen` (Knopf `.kopf-teilen`, Symbol `teilen`) und `pille` (`.d-speichern`). Ein bestehender Termin (`.kal-form-oben`) hat am PC/iPad ✕ links, rechts Teilen, Papierkorb und die blaue Kapsel "Speichern", unten nichts; am Handy ✕ und ✓ oben. Neu-Termine bleiben wie bisher (Abbrechen | Anlegen).
- **✕ und Escape verwerfen (ToDo-Bearbeiten und Termin):** `bearbeiten.js` hat `verwirfDetail()` (setzt `detailGeaendert = false`) fuer ✕, Abbrechen, Escape und die Zurueck-Taste (`bearbeitenSchliesseOberste`); Speichern, Klick daneben und Wechsel auf ein anderes ToDo speichern. Escape wie ✕ ist meine Wahl (Hendrik hat nur ✕ genannt). Das aendert die Entscheidung vom 09.12. ("alle Wege speichern") - jetzt Hendriks Wunsch.
- **Teilen als Kalenderdatei (`.ics`):** `baueIcs(f, id)` / `teileTermin(f)` in kalender.js. Am Handy/iPad oeffnet `navigator.share({files})` das Teilen-Blatt (dort ist WhatsApp), am PC (kein Datei-Teilen) laedt es die Datei herunter und zeigt einen Hinweis. Geteilt wird ein einzelner Termin ohne Wiederholungsregel (bei einer Serie nur dieses Vorkommen). Ganztaegig: `DTEND` ist der Tag NACH dem Ende. Zeiten in UTC; Zeilen werden nach 74 Oktetten gefaltet; UID `<Google-ID>@todo.it-wolf.org`. `share` muss direkt im Klick laufen (kein `await` davor), sonst verweigert iOS es.
- **Getestet:** gemessen 1600/1194/834 px (hell, dunkel), Handy 390 px; im Browser-Pane: Tipp in die Ansicht, Klick daneben (Termin, Neu, ToDo), ✕/Escape/Speichern, Wechsel auf anderen Termin, Teilen mit gestubbtem `share`/Download (kein echter Download), `.ics`-Inhalt inkl. ganztaegig mehrtaegig und Faltung. **Ungeprueft:** echtes iPhone/iPad, echtes WhatsApp-Teilen, Hover mit echter Maus, echte Google-Termine, Speichern einer Serie im Hintergrund.

### Nachtrag 19.12.2026 (sw v135): Kalender-Leiste nach links, Kalenderdatei ohne App-Namen

- **‹ › Trichter Heute stehen am PC/iPad (> 560 px) direkt hinter dem Monatsnamen** statt am rechten Rand (Hendriks Wahl "direkt hinter den Monat"): `margin-right: auto` am `.kal-monat` ist weg (style.css, Block "Kalenderkopf"). Damit die Pfeile beim Blaettern nicht mit der Namenslaenge wandern, hat der Name `min-width: 8.1em` (laengster Name "September 2026" = 8,03 em gemessen; nur `@media (min-width: 561px)`). Am Handy unveraendert (Pfeile aus, Monat fuellt die Zeile).
- **Filter-Menue folgt dem Trichter:** `.kal-filter` haengt per CSS `right: 0` am Kopf; am PC setzt `setzeFilterPosition()` (kalender.js, nach `zeichneFilter`, auch bei `resize`) `left` so, dass es rechtsbuendig unter dem Trichter steht. Am Handy greift weiter die CSS-Regel.
- **Kalenderdatei (.ics) ohne "IT Wolf":** `PRODID:-//Kalender//DE` (muss laut Standard dastehen, Inhalt frei), `UID:<Google-ID>@google.com` wie Googles eigener Export (ohne Google-Kennung eine `crypto.randomUUID()`). Empfaenger sehen PRODID/UID in ihrem Kalender ohnehin nicht, nur im Rohtext der Datei.

### Nachtrag 19.12.2026 (sw v136): Neu-Fenster mit Kapsel oben, Serien-Rueckfrage vor dem Wechsel

- **Neu-Fenster (ToDo und Termin) am PC/iPad (`d-gross`, ab 700 px):** wie das Bearbeiten-Fenster - ✕ links (verwirft), "Neu" in der Mitte, die Kapsel "Anlegen" rechts (`.d-speichern`, im ToDo-Neu `#anlegenPille` in index.html, im Termin ueber `blattKopf({ pille })` in `baueNeuKopf` und im Zweig ohne `ausNeu`), unten nichts. Am Handy unveraendert (✕ und ✓ oben, mit Maus Kapseln unten). Die Klasse am Termin-Box heisst jetzt `.kal-form-oben` (vorher `.kal-form-vorhanden`) und steht in ALLEN Zustaenden (Neu, Ansicht, Bearbeiten, nur lesen).
- **Serien-Rueckfrage:** `oeffneTerminFormular` prueft zuerst `serieAendertSich()` (Serientermin im Bearbeiten, geaendert, mit Titel). Dann fragt `speichereTermin(formularTermin)` ZUERST nach dem Umfang - am geaenderten Termin, nicht erst ueber dem angetippten. Nach Antwort geht der angetippte auf; bei "Abbrechen" bleibt man beim geaenderten (nichts geht verloren; nochmal antippen fragt wieder, ✕ verwirft). `oeffneTerminFormular` gibt dann `false` zurueck, `anlegen.js` (`anlegenZumTermin`) macht in dem Fall nicht weiter (sonst wuerden die Neu-Werte ins alte Formular geschrieben). `sichereOffenenTermin` sichert Serien nie still, Einzeltermine weiter im Hintergrund.
- **Getestet:** ToDo-Neu und Termin-Neu (Pille legt an, ✕ verwirft, ✓ und unteres Feld nicht sichtbar), Serie: Rueckfrage am geaenderten Termin, Abbrechen behaelt die Aenderung, "Diesen und alle folgenden" sendet PUT mit `umfang: folgende` und oeffnet danach den angetippten; Einzeltermin sichert still ohne Frage; Handy 390 px unveraendert; Optik 1600/1194, hell und dunkel. **Ungeprueft:** echtes iPhone/iPad, echte Google-Serie (`PUT` nur gestubbt).

## Fenster-Kopf fuer Bereich, Ueber-Thema, Gewohnheit, Zeit-Eintrag (seit 19.12.2026, sw v137)

Hendriks Auftrag (sechs Punkte): Die vier Fenster bekommen den Termin-Fenster-Look, die "bis"-Zeile im Neu-ToDo ein Kalender-Symbol, Einstellungen > Gewohnheiten "+ Neu" in der Kopfzeile und Sortieren durch Ziehen.

- **Kopf wie beim Termin (nur `html.d-gross`, ab 700 px):** X oben links (36 px rund, VERWIRFT), Titel Mitte, blaue Kapsel `.d-speichern` rechts ("Anlegen" bei Neuem, sonst "Speichern"), unten keine Knopfreihe. Bereich und Ueber-Thema bauen den Kopf mit `blattKopf({ titel, zu, ok, pille })`; Gewohnheit (`#gewDialog`) und Zeit-Eintrag (`#ztDialog`) haben ihn von Hand im HTML (`#gewPille`, `#ztPille`, `data-klickt` loest den Knopf unten aus; Beschriftung setzen `gewOeffneDialog` / `ztOeffneDialog`). `.blatt-fuss` und `.kopf-ok` sind bei `d-gross` per CSS aus (Block am Ende von `design-d.css`).
- **Handy (< 700 px) bewusst unveraendert:** Bereich und Ueber-Thema behalten dort den alten Alert-Look. Der neue Kopf steckt trotzdem im DOM (CSS blendet ihn nur bei `d-gross` ein); der alte Titel heisst `.bereich-titel-alt`, Icon und `.knopfreihe` bleiben am Handy sichtbar. Die zwoelf `.bereich-fenster`-Regeln in `design-d.css` gelten jetzt mit `:is(.bereich-fenster, .thema-fenster)` auch fuer das Thema-Fenster.
- **Ueber-Thema:** `addThema(catId)` ruft jetzt `themaNameFenster()` (neues Fenster rechts, Namensfeld, Enter = anlegen, Escape/X/Klick daneben = abbrechen) statt der allgemeinen mittigen `textEingabe`. Rueckgabe (Thema-ID oder `null`) ist gleich geblieben, `textEingabe` selbst unberuehrt.
- **Gewohnheit-Schieber:** `#gewTyp` (Abhaken | Mit Zielmenge), `#gewRichtung` (Mindestens | Höchstens), `#gewRhythmus` (Täglich | Feste Wochentage | X Mal die Woche) sind `.anlegen-reiter` mit `.anlegen-reiter-knopf` - `schalter.js` zieht die Linse (Schluessel = `id`). Gesperrt (Bearbeiten mit Historie) = `disabled` an den Knoepfen; `schalter.js` startet dann kein Ziehen mehr (`knoepfe.some(k => k.disabled)`). **Neue Reihenfolge bei Zielmenge:** Name, Art, Ziel-Art, DANN Menge (Ziel + Einheit), danach Rhythmus mit Wochentagen/Wochenziel. Sperr-Hinweise, Ein-/Ausblenden, Archivieren laufen wie vorher.
- **"bis"-Zeile:** Kalender-Symbol (`.kal-form-symbol`, wie Uhr/Pin im Termin) links vor "bis" in `#anlegenPopup` (`.anlegen-etikett-symbol`).
- **Einstellungen > Gewohnheiten:** `#gewNeuKnopf` ("+ Neu", Klasse `.ein-kopf-neu`) steht in der `summary`; Klick macht `preventDefault()` + `stopPropagation()`, damit der Abschnitt nicht auf-/zuklappt. Sortieren: `.gw-griff` links (26 x 36, `touch-action: none`), Ziehen per Pointer-Events (Vorbild `listenwahl.js`), Tastatur: Pfeil hoch/runter am fokussierten Griff (Fokus wandert 2 s mit, weil die Liste nach dem Speichern nochmal neu gezeichnet wird). Server unveraendert: `PUT /api/gewohnheiten/reihenfolge` bekommt alle IDs. Die alten Pfeile (`.gw-pfeil-klein`) und `#gewNeuKnopf { align-self }` in `style.css` sind weg.
- **Klick daneben = abbrechen (neu):** Im Schiebe-Modus (Overlay `pointer-events: none`) kommt "Klick daneben" nicht mehr am Overlay an. `klickDraussenSchliesst(fenster, zu)` in `app.js` (auch `window.klickDraussenSchliesst`) faengt `pointerdown`+`click` im Capture, nur wenn das Overlay wirklich `pointer-events: none` hat, der Druck draussen begann und das Ziel nicht in einem anderen Dialog liegt; gibt eine Abmelde-Funktion zurueck. Benutzt von Bereich, Thema, Gewohnheit, Zeit-Eintrag. In `anlegen.js`, `kalender.js`, `bearbeiten.js` steht je EINE Guard-Zeile `if (document.querySelector(".eingabe-popup")) return;` in den eigenen Klick-daneben-Faengern - sonst speichert/schliesst ein Klick, der das Thema- oder Bereich-Fenster zumacht, zugleich das Neu-/Termin-/Bearbeiten-Fenster darunter.
- **Nicht angefasst:** `gewTagDialog` ("Tag nachtragen") und die allgemeine `textEingabe`.
- **Fallen:** (1) Fenster, die auf `[hidden]` oder `display` umschalten, brauchen die eigene `[hidden]`-Regel, wenn die display-Regel staerker ist. (2) Rhythmus-Schieber am Handy (390 px): drei Knoepfe laufen sonst ueber den Rand - `@media (max-width: 480px)` setzt 13 px Schrift/4 px Padding. (3) Das "2 aktiv" neben "+ Neu" wurde abgeschnitten: `.ein-kopf:has(.ein-kopf-neu) .ein-kopf-sub { max-width: none; flex: 0 0 auto }`. (4) Beim Zug muss der Schritt der Zeilenabstand (`r[1].top - r[0].top`) sein, nicht die Zeilenhoehe (Gap). (5) Im Browser-Test ist die Gewohnheiten-Liste im Reiter "Gewohnheiten" - bei geschlossenem Reiter hat der Griff Groesse 0 und `focus()` tut nichts.
- **Getestet:** Headless-Bilder (`ToDo/entwuerfe/Heute2/pruefen.mjs`, neue Szenen `s-bereich-`, `s-bereichb-`, `s-thema-`, `s-gew-`, `s-gewmenge-`, `s-gewx-`, `s-zt-`, `s-neubis-`, `s-einstg-`; Geraet `handyk` 390x844) hell + dunkel 1600, iPad 1194 hell, Handy 390 hell; im Browser mit echter Maus: "+ Neu" oeffnet den Dialog ohne Zuklappen, Schieber (Linse wandert, Richtung/Ziel/Wochentage blenden richtig ein), Bearbeiten mit gesperrter Art (beide Hinweise), Speichern per Kapsel, Klick daneben (Gewohnheit schliesst, Thema aus Neu schliesst nur das Thema), Thema per Enter anlegen, Zeit-Eintrag anlegen/bearbeiten/loeschen, Ziehen und Pfeiltasten (Server-Reihenfolge geaendert und zurueckgesetzt). **Ungeprueft:** echtes iPhone/iPad (Touch-Ziehen am Griff, Schieber mit dem Finger, fehlendes natives Datumssymbol am iPhone), Hover mit echter Maus, Handy-Dunkelmodus, iPad-Dunkel.

## Tag nachtragen im neuen Look, gleiche Kopfhoehe, Verwaltung mit eigenen Rueckfragen (seit 19.12.2026, sw v138)

Hendriks Folgeauftrag zum Fenster-Kopf (v137): (1) "Tag nachtragen" auch angleichen, (2) bei Bereich und Thema sass alles etwas hoeher als bei den anderen Fenstern - alle gleich hoch, (3) die Verwaltungsseite: Darkmode, und fuer jede Aktion ein eigenes Popup im Look der App. Seine Antworten auf meine Rueckfrage: Popups fuer ALLE sieben Aktionen, mittig wie die Rueckfragen der App, Look angleichen (kein Zwei-Spalten-Umbau).

- **Tag nachtragen (`#gewTagDialog`):** `#gewTagPille` ("Speichern") im Kopf, `#gewTagDialog` steht jetzt in ALLEN `#gewDialog, #ztDialog`-Listen von `design-d.css` (Seitenfenster, Schiebe-Modus, Kopf, Kapsel, Klick-daneben). Beim Antippen einer Menge im Verlauf-Fenster (`#gewFenster`) liegt es im Schleier-Modus ueber dem Verlauf; Escape schliesst erst den Tag, dann den Verlauf (`gewSchliesseOberste`). `klickDraussenSchliesst` auch fuer gewDialog/gewTagDialog in einer Schleife in `gewohnheiten-dialoge.js`. Handy unveraendert (Kapsel aus, ✓ oben).
- **Gleiche Hoehe:** Neu, Bearbeiten und Termin haben den Kopf bei 26 px von oben (14 px Polster + 12 px `margin-top` am `.blatt-kopf` aus `.anlegen-box`), Bereich/Thema/Gewohnheit/Zeit sassen bei 14 px. Jetzt `margin: 12px 0 4px` an allen vier (+ Tag), und bei Zeit/Bereich `margin-bottom: 0`, weil dort die Box 4 px mehr Luecke hat - Abstand Kopf zum ersten Feld ueberall 14 px. Gemessen per JS (`getBoundingClientRect` des Kopfs in jedem Fenster) bei 1600 px.
- **Verwaltung (`admin.html`, `admin.js`):** (a) Hell/dunkel wie die App: gespeicherte Wahl, sonst das System (vorher nur `localStorage`, ohne Wahl blieb die Seite hell, obwohl die App dunkel war). Gesetzt im `<head>` per Inline-Skript (kein Aufblitzen), `admin.js` faerbt `theme-color` nach und folgt dem System, solange nichts gespeichert ist; `<meta name="color-scheme">` dazu. (b) `confirm()` ist weg: `frage({titel, text, okText, gefahr})` baut den Kasten der App (`.admin-popup.eingabe-popup`, `.admin-popup-box`, `.knopfreihe`, Look komplett aus `style.css`), `rueckfrage(aktion, extra, person)` hat je Aktion den eigenen Text mit Name und Adresse: Freischalten, Ablehnen, Adminrechte geben/entziehen, ToDo-Zugang geben/entziehen, Loeschen (zwei Stufen wie vorher). Rot (`gefahr`) = Eingriff, blau = harmlos (Freischalten, ToDo-Zugang geben). Bei roten Popups liegt der Fokus auf "Abbrechen" und Enter bestaetigt NICHT (nur der fokussierte Knopf), bei blauen bestaetigt Enter. Escape/Klick daneben = abbrechen. Schalter (Admin, ToDo) springen sofort um, sind waehrend der Rueckfrage gesperrt und drehen bei "Abbrechen" zurueck. `bearbeite(id, aktion, steuerEl, extra, person)` hat das neue fuenfte Argument `person` (Name/Mail fuer den Text); `extra` geht unveraendert in den POST (Name/Mail stehen nicht mehr darin).
- **Texte stimmen mit dem Server:** Ablehnen schickt keine Mail (Kommentar in `waitlist.js`), Freischalten legt das Konto mit ToDo-Zugang an und schickt die Willkommensmail, ToDo-Zugang entziehen setzt nur das Flag (Daten bleiben), Loeschen verschickt eine Benachrichtigung.
- **Getestet:** Kopfhoehe aller Fenster bei 1600 px (alle 26/14), Tag-Dialog (Seitenfenster, Verlauf darunter, Escape-Reihenfolge, Klick daneben mit echter Maus), Handy 390 px (Tag: Kapsel aus, ✓ da; Bereich unveraendert); Verwaltung: ohne gespeicherte Wahl dunkel, echter Mausklick auf Loeschen (Popup, Abbrechen), Admin-Schalter (Popup, Escape dreht zurueck), ToDo-Zugang geben per Enter und wieder entziehen per Klick (Server-Stand danach wie vorher), Freischalten/Ablehnen/Admin entziehen/Loeschen-Stufe 2 per Funktionsaufruf; hell + dunkel, PC und 390 px. **Ungeprueft:** echtes Freischalten/Ablehnen (keine offene Anfrage in der lokalen DB), echtes Loeschen (nicht ausgefuehrt), iPhone/iPad, Verwaltung am iPad im Querformat.

## Verwaltung Runde 2: Dunkel wie die App, Zeilen neu, Popup-Knoepfe (seit 19.12.2026, sw v139)

Hendrik am Live-Stand von v138: "bei Verwalten noch nicht so gut" - Knopf im Popup abgeschnitten ("Adminrechte geben" -> "dminrechte gebe"), Darkmode zu dunkel ("mach es wie bei der ToDo-Seite"), Formatierung teils nicht gut, Datum und Uhrzeit fielen nicht auf.

- **Darkmode:** `style.css` ganz unten: `:root[data-theme="dark"]:has(body.verwaltung)` setzt `--bg: #1c1c1e; --row: #2c2c2e; --line: rgba(84,84,88,.5)` - dieselben Werte wie "Darkmode A" in `design-d.css`. `admin.html` laedt `design-d.css` NICHT (haette hunderte `html.d-gross`-Regeln dabei), darum die drei Variablen hier noch einmal. Vorher: Grund #000000 mit #1c1c1e-Gruppen.
- **Zeile neu (`zeile(eintrag, knoepfe, etikett, marken)` in admin.js):** drei Bereiche `.admin-person` (Name, dahinter die Kapsel "Du", darunter die Adresse), `.admin-datum` (kleines "SEIT"/"ANGEFRAGT", Datum fett in Textfarbe, Uhrzeit "08:15 Uhr" darunter) und `.admin-aktionen`. Am PC (> 640 px) ein Grid mit drei Spalten (Container jetzt 860 px statt 760), am Handy untereinander: Person, Datum und Uhrzeit in EINER Zeile ("SEIT 21.07.2026 · 08:15 Uhr"), darunter Schalter links und Loeschen rechts; bei Anfragen sind Freischalten/Ablehnen gleich breit. `datumTeile()` trennt Datum und Uhrzeit (Ortszeit; SQLite liefert UTC).
- **Popup-Knoepfe:** in `body.verwaltung` ist der Kasten 360 px breit, die Knoepfe duerfen umbrechen (`white-space: normal`, `min-width: 0`) statt abgeschnitten zu werden; "Adminrechte geben" heisst auf dem Knopf jetzt "Admin machen" (Titel bleibt "Adminrechte geben?").
- **Mitgefundener Fehler (war schon live):** der Knopf "Freischalten" trug die Klasse `primaer` (deutsch), die Glas-Regel `.btn.primary` (mit `!important`) greift aber nur auf `primary` - er war in der Verwaltung weiss auf weiss, also unsichtbar, sobald eine Anfrage offen war. Jetzt `primary`. (`.btn.primaer` in style.css ist damit ohne Wirkung; `kalender.js` benutzt `primaer` fuer eigene `.kal-fuss-knopf`, nicht angefasst.)
- **Getestet:** hell + dunkel, 1600 px und 390 px; Anfragen-Zeilen und "(ohne Namen)" mit simulierten Daten (`zeichne()` mit erfundener Warteliste, nichts gespeichert); Popup-Knoepfe messen (146 x 44 px, nichts ueberlaeuft) fuer "Admin machen" und "Endgueltig loeschen". **Ungeprueft:** echte offene Anfrage, iPhone/iPad, die Verwaltung am iPad quer (Breakpoint 640 px).


## Erststart: Standardliste, Startkarte, Erst-Tipps, Zeit-Menue (seit 20.12.2026, sw v140)

Anlass: Hendrik legte ein neues, leeres Konto an und fand "Einstellungen mit zu viel", ein komplett leeres Heute und einen haesslichen leeren Gewohnheiten-Kasten (Testbericht ToDo/Testbericht-2026-12-19.md, F1/F14/F25/F28/F31/F35/F39).

- **Standardliste "Meine ToDos".** Hat ein Konto gar keine Liste, legt der Server sie beim Abruf an (`sorgeFuerListe()` in `functions/_lib/listen.js`, aufgerufen in `functions/api/todos.js`; ein einziger D1-Batch mit `WHERE NOT EXISTS`, damit zwei Geraete gleichzeitig nicht zwei Listen erzeugen). Die Antwort traegt dann `neuesKonto: true`. Loescht oder verlaesst jemand die LETZTE Liste, legt `entferneListeLokal()` (app.js) gleich eine neue "Meine ToDos" an (`neueListeAnlegen`). Damit gibt es Heute und Neu immer. (Nebenfund: `neueListeAnlegen` legte `unterpunkte` nicht mit an.)
- **Startkarte** (`start.js`, `startkarteEinsetzen()`, von `zeichneTagOben()` in kalender.js nach der Tagesliste gerufen, nur fuer heute): bis zu drei grosse Knoepfe, jeder nur solange etwas fehlt - "ToDo anlegen" (kein einziges ToDo in irgendeiner Liste), "Kalender verbinden" (`googleZustand.moeglich && !verbunden`), "Gewohnheit anlegen" (`fokusGewohnheitFehlt()` aus fokus.js: geladen und `aktive === 0`). Sind alle erledigt, gibt es die Karte nicht. Die Karte merkt sich ihre Knopf-Auswahl (`data-arten`) und baut nur bei Aenderung neu. fokus.js und kalender.js melden sich mit `startkarteNachziehen()`, wenn Gewohnheiten bzw. Google erst nach dem Zeichnen da sind. Zeigt die Karte "Kalender verbinden", entfaellt unter Heute die Termin-Gruppe mit ihrem eigenen "Mit Google verbinden" (`startkarteKalender()`).
- **Gewohnheiten-Abschnitt:** solange es keine Gewohnheit gibt, ist er ganz weg (`fokOhneGewohnheit()` in `fokPlatziere`, auch in der Heute-Spalte am PC); der Text "Noch keine Gewohnheit ..." samt Knopf ist entfallen. Danach steht rechts neben der Ueberschrift ein ＋ (`#fokObenNeu`, nur unter Heute, nicht in der PC-Spalte) fuer die naechste.
- **Erst-Tipps:** NUR neue Konten (der Server meldet `neuesKonto`, app.js ruft `startNeuesKonto()`). `localStorage.tippsOffen` (per `kontoSchluessel`) ist ein Array der noch offenen Menuepunkte (heute, ueber, kalender, alle, zeit, neu, einstellungen). Ein Klick in der Einfangphase auf den Punkt (Seitenleiste, Kopfzeile, Handy-Leiste - Zuordnung in `TIPP_ORTE`) entfernt den Schluessel und zeigt 150 ms spaeter `snackInfo(text, 5500)`. Jeder Tipp kommt genau einmal. `logout()` raeumt `tippsOffen` (`startVergiss()`), sonst erbte das naechste Konto im selben Browser die Reste. Das ist KEIN Tipp-Streifen (die lehnte Hendrik am 12.12. ab): der Toast verschwindet von selbst.
- **Neu-Fenster ohne Google:** der Schalter ToDo | Termin ist immer da, solange Google hier moeglich ist (`googleZustand.moeglich`). Unter "Termin" ohne Schreibrecht steht statt des Formulars ein Satz und "Mit Google verbinden" (`#anlegenGoogleHinweis`; `anlegen-ohne-google` am Formular blendet alles ausser Kopf, Schalter und Hinweis aus). `oeffneAnlegen({ art: "termin" })` (Kalender-＋, rundes ＋ der Tageskarte) oeffnet dann gleich diesen Reiter. Das runde ＋ der Tageskarte gibt es mit jeder Liste, nicht mehr nur mit Google-Schreibrecht (F25).
- **Zeit-Menue:** der Zeit-Knopf toggelt (zweiter Klick schliesst `ztOffen`); laeuft die Uhr, zeigt er wie bisher den Fokus-Bildschirm. Der Capture-Handler in navigation.js haengt jetzt am `document` und gilt fuer Leiste, Kopfzeile UND Seitenleiste (`NAV_KNOEPFE`): jeder andere Menuepunkt schliesst das Zeit-Fenster, Zeit schliesst die Einstellungen. Vorher deckte er nur die Handy-Leiste ab, am PC blieb das Zeit-Fenster stehen.
- **Kleines Mitgefixtes:** Google-Texte in den Einstellungen und im Datenschutz (Termine werden NICHT gespeichert - ausser im lokalen Zwischenspeicher des Browsers, der beim Abmelden und Trennen geleert wird, F28/F31); Abmelden raeumt `todoCache` und die gemerkte Liste (F39).
- **Getestet (lokal, wrangler pages dev):** leeres Konto (Standardliste, keine Hilfe, Startkarte, jeder Knopf verschwindet nach dem Erledigen, Gewohnheiten-Abschnitt weg/da), Erst-Tipps am PC und am Handy, bestehendes Konto ohne Tipps und ohne zweite Liste, Neu-Fenster ohne Google, Zeit-Toggle, letzte Liste loeschen, Abmelden. **Ungeprueft:** echtes iPhone, echtes Google (Verbinden), die PC-Heute-Spalte ab 1380 px mit leerer Gewohnheiten-Liste, Zwei-Geraete-Wettlauf der Standardliste.


## Daten loeschen, Konto behalten + Konto-loeschen-Aufraeumen (seit 20.12.2026, sw v141)

Hendriks Wunsch nach dem Erststart-Test: wie "Konto loeschen" und "Sperren" (ToDo-Zugang) in der Verwaltung, aber das Konto bleibt, die Daten sind weg, die Person faengt wie neu an (Startkarte, Erst-Tipps) - und dasselbe in den Einstellungen.

- **Server:** `loescheDaten(env, nutzer)` in `functions/_lib/loeschen.js`. Gemeinsame Anweisungen `datenAnweisungen()` (eigene Listen samt ToDos/Bereichen/fremden Zugriffen, meine Mitgliedschaften in fremden Listen, Gewohnheiten + Verlauf, Timer, Zeiteintraege, Fokus-Einstellungen) nutzen `loescheKonto` und `loescheDaten`. Dazu die Google-Verknuepfung: Token zuerst bei Google widerrufen (`widerrufeGoogle`), dann die Zeile weg. BLEIBEN: users-Zeile (Name, Rolle, ToDo-Zugang), Sitzungen, Anmeldecodes, Warteliste, Push-Abos (haengen am Geraet, Hendriks Wahl). Der Google-KALENDER selbst bleibt unberuehrt.
- **Danach wie neu:** Weil auch alle Mitgliedschaften weg sind, legt der naechste `GET /api/todos` die Standardliste an und meldet `neuesKonto` - dadurch laufen Startkarte und Erst-Tipps wieder an (siehe Abschnitt Erststart). Auf einem ANDEREN Geraet der Person kommen die Tipps nur, wenn es als erstes laedt; sonst nur die Startkarte.
- **Zwei Wege:** (1) Einstellungen > Konto > "Daten loeschen" (`index.html` `#datenLoeschenFrage`, `datenLoeschen()` in app.js): wie "Konto loeschen" mit abgetippter Adresse, `DELETE /api/auth/daten` (`functions/api/auth/daten.js`, keine Mail, auch fuer Admins erlaubt - kein Aussperr-Risiko). Danach raeumt `leereKontoSpeicher()` den Zwischenspeicher dieses Geraets (todoCache, aktive Liste, Termine, Gewohnheiten, Erst-Tipps) samt noch nicht gesendeten Offline-Aenderungen (`todoPending`) und laedt neu. (2) Verwaltung: Knopf "Daten loeschen" je Nutzer, Aktion `datenLoeschen` in `functions/api/admin/waitlist.js`, zwei Rueckfragen, die Person bekommt eine Mail (`meldeDatenLoeschung`; ohne `RESEND_KEY` lokal heisst es "Benachrichtigung ging nicht raus"). Beim eigenen Konto gesperrt (Server 400, Knopf grau): das geht nur in der App, weil dort der Zwischenspeicher mitgeraeumt wird.
- **Konto loeschen raeumt jetzt auf:** `leereKontoSpeicher()` laeuft vor `nachKontoWeg()` (die Schluessel haengen am Konto); vorher blieben todoCache, Gewohnheiten und Termine des geloeschten Kontos im Browser liegen. `loescheKonto` widerruft ausserdem die Google-Erlaubnis bei Google (die Zeile fiel vorher nur per CASCADE).
- **Heute:** "Heute nichts faellig" steht nur, wenn es mindestens ein ToDo gibt (`gibtEsIrgendeinToDo()` in kalender.js, dieselbe Frage wie die Startkarte). Im leeren Konto zeigt die Startkarte den Weg.
- **Layout:** Konto-Knoepfe am schmalen Handy 13 px; Verwaltungs-Zeile am Handy: Schalter oben, beide roten Knoepfe darunter; bei 641-860 px Aktionen in zweiter Zeile (sonst blieb der Person nur ein Streifen).
- **Getestet (lokal):** Daten loeschen in den Einstellungen (falsche Adresse -> Fehler und nichts geloescht; richtige -> alles weg inkl. Unterpunkte, Gewohnheit, Google-Zeile; Konto, Rolle, Sitzung bleiben; Startkarte + 7 Tipps), Verwaltung (Abbrechen, beide Rueckfragen, Server-Sperren fuer eigenes Konto/unbekannten Nutzer/ohne Cookie), Konto loeschen raeumt den Browser, Heute mit und ohne ToDo. **Ungeprueft:** echter Mailversand, echter Google-Widerruf (lokal ein Dummy-Token ohne Wirkung), die Person ist dabei auf einem zweiten Geraet eingeloggt, iPhone.


## Startkarte einheitlich + Sprechblase am Knopf (seit 20.12.2026, sw v142)

Hendriks Rueckmeldung nach dem Test: Hinweis-Toast steht ganz unten, die Startkarte sah anders aus als "ToDo anlegen" unter "Alle ToDos" und "Mit Google verbinden" im Kalender. Er wollte: Antippen tut, was draufsteht, und zeigt danach, wo man es kuenftig findet; danach ist der Eintrag unter Heute weg.

- **Startkarte** (`start.js`): kein Zeilen-Kasten mehr. Die Knoepfe tragen die Klassen ihrer Gegenstuecke: `btn primary` ("＋ ToDo anlegen", wie unter Alle ToDos), `btn google-btn` (wie im Kalender/in den Einstellungen, `GOOGLE_G_SVG` aus kalender.js), `btn` ("＋ Gewohnheit anlegen"), mittig untereinander unter "Zum Start" (CSS: design-d.css, `.startkarte`).
- **Benutzt = weg:** `startBenutzt(art)` merkt die Art in `localStorage.startGenutzt` (pro Konto und Geraet, `kontoSchluessel`), `startFehlt()` laesst benutzte Arten weg, auch wenn nichts angelegt wurde. Zuruecksetzen: `startNeuesKonto()` (Server meldet neues/leer geraeumtes Konto) und `startVergiss()` (Abmelden, Konto/Daten loeschen via `leereKontoSpeicher()`). Fehlt der Kalender-Eintrag, zeigt Heute in der Termin-Gruppe wieder ihr eigenes "Mit Google verbinden" (`startkarteKalender()`).
- **Ablauf:** ToDo -> `oeffneAnlegen()`, Gewohnheit -> `gewOeffneNeu()`; sobald das Fenster (`#anlegenPopup` / `#gewDialog`) wieder zu ist (MutationObserver auf `hidden`), kommt 0,4 s spaeter die Blase am echten Knopf (Neu bzw. Zahnrad) mit kurzem Aufleuchten. Kalender: echter Seitenwechsel zu Google, deshalb merkt `localStorage.startHinweis` die Blase fuer den Rueckweg (2,6 s nach dem Laden, am Zahnrad).
- **Sprechblase** `zeigeHinweisAm(ziel, text, {leuchten, dauer})` (start.js, global): `position: fixed`, Platz rechts neben Menuepunkten der Seitenleiste, darueber (untere Haelfte und Fuss der Seitenleiste, weil Neu und Zahnrad dort nebeneinander stehen), sonst darunter; Pfeil per `--pfeil-x/-y`; 5,5 s oder naechster Tipp. Ist das Ziel nicht sichtbar, kommt der Text als Toast. Dunkel `#3a3a3c` (heller als die Seitenleiste, sonst verschwindet sie). Die Erst-Tipps nutzen dieselbe Blase direkt am angetippten Menuepunkt statt der Snackbar; alle anderen Meldungen (angelegt, Rueckgaengig ...) bleiben unten.
- **Falle beim Testen:** In der Browser-Pane laufen Uebergaenge und `requestAnimationFrame` nur, wenn ein Bild gezeichnet wird; `getComputedStyle(...).opacity` liest dort 0, obwohl die Blase im Screenshot voll da ist. Ausmessen deshalb mit `offsetWidth` (die Blase startet mit scale .96).
- **Ungeprueft:** echter Google-Rueckweg (lokal nur per gesetztem `startHinweis` nachgestellt), iPhone, iPad.

## Verwaltung nach Idee A (seit 20.12.2026, sw v143)

Hendrik mochte das Grunddesign der Verwaltungsseite nicht; vier Mockups liegen in `ToDo/entwuerfe/Verwaltung/uebersicht.html` (A Liste, B Liste+Detail, C Karten, D Tabelle), gewaehlt wurde **A**.

- **Aufbau** (`admin.js`, Klassen `vw-*` am Ende von `style.css`): Offene Anfragen = eine Zeile je Anfrage mit Freischalten/Ablehnen (am Handy beide gleich breit darunter). Nutzer = Suchfeld + Segment Alle/Admins/Gesperrt (mit Zahlen), darunter eine ruhige Zeile je Person: Kreis mit Anfangsbuchstaben (Farbe nach Nutzer-ID), Name mit Marken (Du / Admin / Gesperrt), Adresse, Datum, "···".
- **Alle Aktionen im "···"-Menue:** Administrator und ToDo-Zugang als Haken-Zeilen, abgesetzt "Daten loeschen ..." und "Konto loeschen ..." (rot). Am PC kleines Menue am Knopf (`position: fixed`, schliesst bei Klick daneben, Escape, Scrollen, Drehen), am Handy (<= 640 px) Blatt von unten mit Abdunklung und Abbrechen. Pfeiltasten wandern durch die Eintraege, Fokus geht beim Schliessen zurueck auf "···".
- **Rueckfragen unveraendert:** jede Aktion laeuft durch `rueckfrage()` (Daten loeschen und Konto loeschen je zwei Stufen). Die Server-Aktionen (`functions/api/admin/waitlist.js`) sind nicht angefasst. Die alten Schalter (`schalter()`) sind weg, damit auch das Zurueckdrehen eines Schalters bei Abbruch: es gibt keinen Schalter mehr, der vorab umspringt.
- **Eigenes Konto:** alle vier Eintraege ausgegraut, dazu ein Satz (eigene Daten loescht man in der App unter Einstellungen > Konto). Der Server verweigert die Aenderungen ohnehin.
- **Datum bleibt auffaellig** (Hendrik 19.12.): am PC rechts zweizeilig, Tag in Textfarbe fett, Uhrzeit darunter; am Handy klein unter der Adresse ("seit ...").
- **Entfernt:** die Zeilen-Regeln der Runde 2 (Grid Person | Datum | Aktionen) in `style.css`. Aeltere Schichten (`.admin-zeile`, `.admin-rechte`, `.admin-aktionen` weiter oben) sind jetzt ohne Verwender und koennen bei Gelegenheit raus; nichts rendert sie mehr.
- **Falle:** `admin.js` ist LF, `style.css` CRLF. Filter und Suche wirken nur auf die Nutzer-Liste, nicht auf die Anfragen. Beim Neuladen nach einer Aktion (`laden()`) bleiben Suchtext und Filter stehen.
- **Getestet (lokal, wrangler pages dev, Admin-Test-Session):** Liste hell/dunkel, PC und 390 px; Menue und Blatt oeffnen/schliessen (Escape, Klick daneben, Abbrechen), Fokus zurueck; ToDo-Zugang entziehen und zurueckgeben, Admin geben und entziehen (je mit Rueckfrage, Abbrechen aendert nichts), Filter und Suche, eigenes Konto ausgegraut, Daten loeschen (zwei Rueckfragen) und Konto loeschen (zwei Rueckfragen) an einem Wegwerf-Konto, Anfrage ablehnen, Freischalten-Rueckfrage. Mails gehen lokal nicht raus ("... Benachrichtigung ging nicht raus" ist dort erwartet).
- **Ungeprueft:** echtes iPhone/iPad (Blatt unten mit Home-Balken: `env(safe-area-inset-bottom)` ist gesetzt), Freischalten mit echter Willkommensmail, Verhalten mit sehr vielen Nutzern.

## Runde nach dem Verwaltungs-Umbau: Termine-Kasten, Konto, Kalender-Kopf, Scroll-Zittern (seit 20.12.2026, sw v144)

Hendriks Rueckmeldung (Screenshots vom Handy und aus den Einstellungen):

- **Termine-Kasten unter Heute nur mit Google** (`kalender.js`, Bedingung vor `baueGruppenKopf("Termine" ...)`): wer auf der Startkarte "Mit Google verbinden" antippt und bei Google abbricht, hatte danach den alten Kasten "Termine - Kein Google-Kalender verbunden - Mit Google verbinden" unter Heute, also den Knopf doppelt. Jetzt steht die Gruppe unter Heute (`inHeute`) nur, wenn `googleZustand.verbunden`. In den Tagen des Kalenders (Tagesliste) bleibt sie samt Knopf wie sie war. Die frueher noetige Abfrage `startkarteKalender()` ist darin aufgegangen (die Funktion in start.js bleibt, wird nur nicht mehr gerufen).
- **Blase nach dem Rueckweg von Google** (`start.js`, Ende): Text je nach Ergebnis. Verbunden: "Deinen Google-Kalender findest du kuenftig in den Einstellungen." Nicht verbunden (abgebrochen): "Verbinden kannst du Google jederzeit in den Einstellungen." Die Startkarte-Regel bleibt: nach dem Antippen ist der Eintrag weg, auch bei Abbruch.
- **Konto-Knoepfe 2 x 2** (am selben Abend durch die iOS-Liste ersetzt, siehe naechster Abschnitt) (`design-d.css`, am Ende bei "Konto-Knoepfe"): oben Konto wechseln | Abmelden, unten Daten loeschen | Konto loeschen. Fehlt "Konto wechseln" (nur mit mehreren Konten im Browser), nimmt Abmelden die ganze Breite (`#kontoWechseln[hidden] + #kontoAbmelden`); fehlt "Konto loeschen" (Admins), nimmt Daten loeschen sie (`:has(#kontoLoeschenStart[hidden])`). Die kleinere 13-px-Schrift fuer drei Spalten ist weg. Vorher: drei in einer Reihe und der vierte allein darunter rechts.
- **Namen aendern** (neu): "Aendern" neben dem Namen im Konto-Abschnitt (`index.html` `#kontoNameZeile`/`#kontoNameForm`, Logik am Ende der Konto-Handler in `app.js`: `kontoNameBearbeiten/-Speichern/-Schliessen`). Enter, "Fertig" oder Klick daneben speichert, Escape verwirft (und schliesst NICHT die Einstellungen, `stopPropagation` im Feld), leerer Name oder unveraenderter Name = verwerfen. Fehler: Snackbar, Feld schliesst (sonst loeste jedes Wegklicken den Fehler neu aus). Server: `PATCH /api/auth/account` in `functions/api/auth/account.js` (Steuerzeichen und Mehrfach-Leerzeichen raus, 1 bis 80 Zeichen wie beim Eintragen in `waitlist.js`). Danach `eigenerName`, Anzeige, Seitentitel und lokaler Cache (`speichereCacheLokal`). Die Anmeldung haengt nur an der Mailadresse, der Name ist rein Anzeige (Verwaltung, Kontenauswahl, geteilte Listen). Die Hilfe erwaehnt das Konto nirgends, deshalb nichts anzupassen.
- **Kalender-Kopf am Handy wie bei Heute/ToDos** (`design-d.css`, Block "Kalender-Kopf am Handy"): Titel bei 26 px statt 14 px, Zeile 44 px hoch (Titel und Zahnrad auf derselben Mitte wie bei Heute, y 52), Zahnrad-Flaeche 44 px mit Symbol 24 px und derselben Mitte (x 335 bei 375 px). Der Abstand oben ist als Differenz gerechnet (`max(24, --oben) + 6 - max(14, --oben)`), damit er auch in der Homescreen-App (--oben = Notch + 24) und im Querformat (Notch links/rechts) passt; vorher fehlten dort rund 10 px. Weil das Zahnrad breiter wurde, rueckt "Heute" (Polster 5 px) und der Filter in die freie Flaeche neben dem Symbol (Zahnrad `margin-left: -8px`), der Monatsname bekommt den Buchstabenabstand des Heute-Titels (-.02em); gemessen: "September 2026" passt bei 375 px. Das Raster darunter bleibt bei 14 px. Gilt nur fuer `html.d-klein` und bis 560 px; am PC/iPad mit Seitenleiste (d-gross) unveraendert.
- **Scroll-Zittern unter Heute am Handy** (`kalender.js`, `kalAnsichtNachOben` und danach): vermutete Ursache (am Geraet NICHT nachgestellt, nur im Code gefunden): auf einer kurzen Seite ist die Homescreen-App durch die Mindesthoehe (style.css, `body { min-height: calc(100vh + safe-area-top + 1px) }`) ein paar Punkte hoeher als der Bildschirm, und `kalAnsichtNachOben` setzte bei JEDEM Scroll-Ereignis per `scrollTo(0,0)` zurueck - der Finger schob, der Code holte zurueck, der Finger schob wieder: schnelles Zittern. Jetzt (1) wird erst nach 160 ms Ruhe zurueckgesetzt (`kalNachObenSpaeter`, auch nach `touchend`), (2) wird auf einer kurzen Seite (`html.seite-kurz`) ein senkrechter Zug (> 6 px, mehr senkrecht als waagerecht, ein Finger) per `preventDefault` gar nicht erst zum Scrollen, ausser er beginnt in einer wirklich scrollbaren Flaeche (Fenster-Listen, Zeit-Rad). Waagerechte Wischer und Tipps bleiben unberuehrt. Getestet nur mit synthetischen Touch-Ereignissen im Browser (Verhalten der Logik), nicht auf einem iPhone.
- **Getestet (lokal, wrangler pages dev):** Kalender-Kopf 375 px (Heute, ToDos, Kalender: Titel x 26 / y 52, Zahnrad 313,30,44x44 identisch; alle fuenf Monatsnamen ohne Ellipse), 768 px (d-gross, unveraendert); Konto-Knoepfe als Admin (Abmelden, darunter Daten loeschen ganz breit), als normales Konto (Abmelden ganz breit, darunter Daten loeschen | Konto loeschen), PC mit allen vieren; Namen aendern (Enter, Klick daneben, Escape, leer, zu lang und Steuerzeichen serverseitig, Doppel-Leerzeichen, Anzeige/Server/Cache); Heute ohne und mit (simuliertem) Google: Kasten nur mit; Blase nach Rueckweg ohne Verbindung.
- **Ungeprueft:** iPhone/iPad (Scroll-Zittern, Homescreen-App-Abstand oben), echter Google-Rueckweg, andere Handy-Breiten als 375 px.

## Konto neu: Initialen-Kreis, Farbwahl, iOS-Liste; Plus bei Gewohnheiten; Zahnrad im Kalender (seit 20.12.2026 abends, sw v145)

Hendriks Auftrag nach dem Handy-Test: Zahnrad im Kalender zu nah an "Heute"; Konto mit Namen, Initialen und waehlbarer Farbe, Mailadresse darunter; die Knoepfe "noch nicht perfekt" (seine Wahl: **A, iOS-Liste**, nicht B mit zwei Knoepfen und roten Textlinks); das Plus neben "Gewohnheiten" unter Heute soll weg und ins Fenster Gewohnheiten.

- **Kopf des Konto-Abschnitts** (`index.html` `summary.ein-kopf-konto`, gezeichnet von `zeichneKontoKopf()` in `app.js`): Kreis `#kontoAvatar` (40 px, Initialen), daneben Name (`#kontoKopfName`) mit der Admin-Pille, darunter die Mailadresse (`#kontoKopfMail`). Der Name steht im Kopf statt "Konto" (ohne Namen bleibt "Konto"). `#subKonto` und `#kontoAdresse` gibt es nicht mehr.
- **Initialen und Farben gemeinsam in `avatar.js`** (neu, von `index.html` und `admin.html` geladen, in `sw.js` im Shell-Cache): `AVATAR_FARBEN` (9 feste Farben, Reihenfolge = die alten aus der Verwaltung), `avatarInitialen(name, email)`, `avatarFarbe(kontoId, gewaehlt)`. Ohne gewaehlte Farbe gilt wie bisher Konto-Nummer modulo 9. **Palette nicht umsortieren** (alle Farben vertauschten sich); eine zehnte Farbe braucht auch `AVATAR_FARBEN_ANZAHL` in `functions/api/auth/account.js`.
- **Farbe wird im Konto gespeichert:** neue Spalte `users.avatar_farbe INTEGER` (NULL = automatisch), Migration `migration-avatar-farbe.sql` (auch in `schema.sql`). `PATCH /api/auth/account` nimmt `{ farbe: 0-8 | null }` allein oder mit `{ name }`; ungueltig = 400. `GET /api/todos` liefert `farbe` (eigene Abfrage in try/catch: fehlt die Spalte, bleibt die Farbe automatisch und nichts bricht); `GET /api/admin/waitlist` liefert `avatar_farbe` je Nutzer, die Verwaltung zeigt dieselbe Farbe. Offline-Cache der App speichert `eigeneFarbe` und `eigeneNutzerId`.
- **Migration MUSS vor dem Push live laufen** (waitlist.js fragt die Spalte ab). Am 20.12.2026 per Cloudflare-MCP in die D1 `todo` eingespielt.
- **Aufgeklappt, drei iOS-Gruppen** (`.ein-konto-liste`, Zeilen `.ein-konto-zeile`, CSS am Ende von `design-d.css` bei "Konto in den Einstellungen"): 1. Name (Tippen oder "Aendern", Logik unveraendert) und Farbe (neun Kreise, Beschriftung darueber, damit alle in eine Reihe passen, gewaehlt = Haken + Ring); 2. Konto wechseln (nur wenn Mehrkonten, mit ›) und Abmelden; 3. Daten loeschen und Konto loeschen (rot; Admins sehen nur "Daten loeschen"). Fehlende Zeilen (`hidden`) fallen aus der Gruppe, die Haarlinie steht nur zwischen sichtbaren Zeilen. Die IDs der Knoepfe sind geblieben, die Handler in `app.js` unveraendert. Die alten 2x2-Regeln (`.ein-konto-knoepfe`) sind aus `design-d.css` raus, in `style.css` liegen noch tote Reste.
- **Plus bei Gewohnheiten:** `#fokObenNeu` (Handy, unter Heute) ist weg samt `.fok-neu-plus`. Das Fenster Gewohnheiten hat dafuer rechts neben dem Titel ein rundes Plus `#gewKopfNeu` (`.kopf-plus`, in `.gw-titelzeile`), gilt fuer Verlauf und Statistik und oeffnet "Neue Gewohnheit" (`gewOeffneDialog(null)`). Die Titelzeile ersetzt den Titel allein in der Reihe (`order: 2`, volle Breite).
- **Zahnrad im Kalender-Kopf (Handy):** der `margin-left: -8px` vom Vorabend ist raus; Luft zwischen "Heute" und Zahnrad-Symbol jetzt 12 statt 4 px. Kostet den Monatstitel 8 px: "September 2026" (laengster Monat) passt bei 375 px noch ohne Auslassungspunkte (scrollWidth = clientWidth). Schmaler als 375 px nicht geprueft.
- **Getestet (lokal, wrangler pages dev, Admin-Test-Session):** Konto-Kopf, Farbe tippen (Kreis wechselt, PATCH, DB-Wert 6, Neuladen, Cache, Verwaltung zeigt Blau), ungueltige Farben und `null` als Koerper = 400, Name aendern und zurueck (Initialen H -> HW -> H), Konto 375 px und 1280 px (dunkel), Zeile "Konto wechseln" ausgeblendet / beide roten Zeilen sichtbar, Gewohnheiten-Fenster mit Plus (Zurueck-Knopf sichtbar, Dialog legt sich darueber), kein altes Plus mehr unter Heute.
- **Ungeprueft:** helle Darstellung (nur dunkel angesehen, Farben kommen aus den Themen-Variablen), echtes iPhone/iPad, Homescreen-App, Handys unter 375 px.

## Konto: Bearbeiten-Fenster, kuerzerer Daten-loeschen-Text, Kontoauswahl mit Kreis, Termin: Tipp auf freie Flaeche (seit 20.12.2026 abends, sw v146)

Hendriks Rueckmeldung nach dem Konto-Umbau ("in den Einstellungen gefaellt es mir noch nicht ganz"), vier Punkte plus ein Nachtrag:

- **Konto aufgeklappt zeigt nur noch Knoepfe.** Erste Gruppe: `Bearbeiten` (`#kontoBearbeiten`), `Konto wechseln` (nur Mehrkonten), `Abmelden`; zweite, rote Gruppe: Daten loeschen, Konto loeschen. Die alten Zeilen Name/Farbe samt `kontoNameZeile/-Form/-Feld`, `kontoFarben`, `kontoFarbeSetzen` und den `.ein-konto-label/-name/-aendern/-namenfeld/-farbzeile/-farben/-farbe`-Regeln sind weg.
- **`kontoBearbeitenFenster()` (app.js, vor `datenLoeschenStart`)** ist `bereichFenster` nachgebaut: Overlay `.eingabe-popup.bereich-fenster.konto-fenster`, Kopf per `blattKopf`, Namensfeld, Zeile "Farbe ● Name ›" oeffnet das kleine Farb-Popup (`.bereich-farben`, neun `AVATAR_FARBEN` mit Inline-Farbe), oben ein grosser Vorschau-Kreis (`.konto-avatar-gross`, folgt Name und Farbe live). Abbrechen/✕/Escape/Klick daneben verwerfen (Escape schliesst erst das Farb-Popup), Fertig/Speichern/Enter im Namen sendet EIN `PATCH /api/auth/account` mit nur den **geaenderten** Feldern - wer nur den Namen aendert, laesst die Farbe "automatisch" (NULL). Leerer Name: Fenster bleibt offen, Fokus im Feld. Fehler: Snackbar, Fenster bleibt offen. Neu in `avatar.js`: `avatarFarbNummer(kontoId, gewaehlt)` (die Nummer; `avatarFarbe` liefert weiter den CSS-Wert).
- **Daten-loeschen-Popup:** Aufbau war schon wie "Konto loeschen" (Warnzeichen, Titel, Text, Adressfeld, roter Knopf, Zurueck); zu lang war nur der Text. Jetzt: "Deine Listen, ToDos, Gewohnheiten, Zeiten und die Google-Verbindung werden unwiderruflich geloescht - auch fuer Personen, mit denen du geteilt hast. Dein Konto bleibt. ..." (vier Zeilen bei 375 px).
- **Kontoauswahl ("Konto wechseln", Anmeldemaske):** jede Zeile hat links den farbigen Initialen-Kreis (38 px, `.konto-avatar`), daneben Name + Adresse (`.lock-konto-text`). `GET /api/auth/konten` liefert dafuer `farbe` je Konto (eigene Abfrage in try/catch, fehlt die Spalte, ist `farbe` null und die Liste kommt trotzdem). Hover nur mit Maus (`@media (hover: hover)`): Zeile von `--fuellung3` auf `--fuellung` (dunkel 24 -> 36 %), die gestrichelte "Konto hinzufuegen"-Zeile bekommt `--fuellung3`; Antippen zeigt dieselbe Stufe.
- **Termin: Tipp auf die freie Flaeche im Bearbeiten-Fenster.** Neuer Klick-Handler an `kalTerminBox` (kalender.js, vor "Ohne Schleier"): Ziel muss der Grund selbst sein (`.kal-form-inhalt`/`.kal-form`) UND unterhalb der letzten Gruppe liegen (Luecken zwischen den Gruppen und Tipps auf Felder zaehlen nicht). Ohne Aenderung: sofort Ansicht (keine Anfrage). Mit Aenderung: `speichereTermin(termin, f, true)` - dritter Parameter `danachAnsicht` laesst das Fenster offen und zeichnet die Ansicht dieses einen Termins (`modus = "ansicht"`, Ausgangsstand neu). **Serientermine** und neue Termine sind ausgenommen (Serie fragt nach dem Umfang, "dieser und folgende" kann die Kennung aendern; neu hat keine Ansicht). Der Knopf "Speichern" und der Klick ausserhalb des Fensters schliessen wie bisher.
- **Getestet (lokal, wrangler pages dev, Admin-Test-Session, 375 px und 1280 px, dunkel):** Fenster Bearbeiten (Namen+Farbe aendern -> PATCH, Kopf, DB-Wert 5; nur Namen -> Farbe bleibt NULL; Abbrechen verwirft; Escape zweistufig; leerer Name bleibt offen), Daten-loeschen-Popup, Kontoauswahl mit Kreis, Hover am PC (24 -> 36 %), Termin mit **echten Mausklicks** auf die freie Flaeche am Handy und am PC (mit Aenderung: ein PUT mit dem neuen Titel + Ansicht, ohne Aenderung: Ansicht ohne Anfrage; Luecke und letzte Gruppe loesen nichts aus). Google wurde dabei im Browser nur vorgetaeuscht (`fetch` auf `/api/google/termin` abgefangen) - der echte Google-Weg lief nicht.
- **Ungeprueft:** helle Darstellung, echtes iPhone/iPad (dort vor allem: trifft der Tipp unten wirklich die freie Flaeche, wenn die Tastatur offen ist), Kontoauswahl mit zwei echten Konten, Fehlerpfad des Bearbeiten-Fensters (Server-Fehler), Handys unter 375 px.

## Heute: Gewohnheiten verschwinden, "Als Nächstes" leiser (seit 21.12.2026, sw v147)

Hendrik am Handy-Test: Abgehakte Gewohnheiten sollen nicht mehr unter Heute stehen; sind alle weg, steht eine graue Zeile wie bei "Heute keine Termine". Und "Als Nächstes" (Morgen, Saufi) war praesenter als der heutige Termin "Tanzen".

- **fokus.js:** `zeichneFokus` zeigt nur Karten mit `zustand !== "erledigt"` (ruhende Obergrenzen bleiben, sie sind nicht abgehakt). Eine gerade abgehakte Karte bleibt `FOK_BLEIBT_MS` = 900 ms stehen (`fokBleibt`), damit die Liste nicht unter dem Finger springt. Nach dem Haken kommt der Rueckgaengig-Hinweis (`showUndo`), weil die Karte gleich weg ist; zurueck gibt es sonst nur ueber den Verlauf (Tipp auf die Ueberschrift).
- **Alles erledigt:** `fokSetzeKopf(true)` macht die Ueberschrift grau (`.leer-kopf`) mit dem Text "Heute alle Gewohnheiten erledigt", leert die Bilanz rechts und blendet die Karte aus (nur der Satz "Diese Woche schon geschafft" haelt sie offen). `.fok-oben-koerper[hidden]` braucht eine eigene `display: none`-Zeile, weil die Karte selbst `display: flex` setzt (design-d.css).
- **"Als Nächstes"** (design-d.css, bei `.zl-naechstes`): Ueberschrift grau (`--muted`), Flaeche neutral (`--row`) statt in Terminfarbe getoent; die Farbe steckt nur noch im Balken. Die Toenung 8 %/14 % vom 19.12. ist damit weg - soll sie wiederkommen, ist es die Zeile mit `--termin-flaeche` darueber.
- **Ungeprueft:** echtes iPhone, helle Darstellung, Heute-Spalte am PC (die Gewohnheiten wohnen seit Entwurf D nur unter der Tagesansicht).

## Handy-Kalender: Google-Raster und Tag als Blatt (25.12.2026)

Nur `html.d-klein` (design-d.css, letzter Block); PC und iPad bleiben wie vorher.

* **Raster:** volle Breite, duenne Linien statt Wochenstreifen, Balken fast eckig und
  hart abgeschnitten. Farben, Serien als Text und die schaltbare KW-Spalte bleiben.
* **Tag:** Blatt von unten (44vh) statt Karte in der Mitte. Kopf hochziehen = gross,
  runterziehen = zu; derselbe Tag nochmal getippt = zu; seitlich wischen = Nachbartag.
  `setzeBlatt()` in kalender.js schiebt das Raster (`translate`, nicht `transform` -
  das gehoert dem Monatswisch) so weit hoch, dass die gewaehlte Woche darueber bleibt.
  Termine stehen ueber den ToDos; das ＋ der Leiste legt fuer den gewaehlten Tag an.
* **Heute:** der Wochenstreifen zeigt 3 Tage davor und 3 danach, Terminkarte unten knapp.

**Nachbesserung am selben Tag (nach Test am iPhone):** Das Panel endet an der gemessenen
Oberkante der Leiste (`setzeLeistenPlatz()`), sonst war die letzte Woche abgeschnitten. Das
Blatt folgt stufenlos dem Finger (Schubs hoch = ganz, Schubs runter = zu). Filter:
"Google Kalender" mit Symbol in der Kalenderfarbe. Heute: Tag an der Ueberschrift
"Als Naechstes", Zeile wie die Termine darueber. Einstellungen: Zaehler der Gewohnheiten
unter dem Namen, damit die Zeile nicht ueber den Rand laeuft.

**Heute am Handy (25.12.2026):** "Als Naechstes" (`.naechstes`) ist eine farbige Zeile wie
in der Tageskarte; laeuft oder kommt heute noch ein Termin mit Uhrzeit, faellt die Farbe weg
(`.ohne-farbe`). Ganztaegige zaehlen dafuer nicht. Ohne Termine und ToDos steht nur "Heute frei"
(andere Tage und Tageskarte: "Frei").
Leere Abschnitte stehen am Handy nicht da (keine "Keine Termine." / "Nichts faellig."). Die heutigen Termine behalten die Zeitleiste.

## Zeitleiste an allen Tagen, Balken satter (25.12.2026, sw v157)

- **Zeitleiste:** unter Heute (`#tagOben`) zeigt jetzt jeder gewaehlte Tag mit Terminen die Zeitleiste, auch vergangene. An anderen Tagen (`fremd` in `fuelleZeitleiste`) ohne Jetzt-Linie, Blassstellen, Restzeit und "Als Nächstes". Damit stehen die ToDos auch dort unter den Terminen. Tages-Karte am Handy und Spalte im Kalender bleiben die Liste.
- **Balken im Raster, dunkler Modus:** Flaeche 62 % Terminfarbe ueber `--streifen` (vorher 38 %), Schrift weiss. Heller Modus und Serien (nur Text) unveraendert.

## Ganztaegige getrennt, Tagesplan auch in der Tages-Karte (25.12.2026, sw v158)

- **Ansicht:** unter Heute und in der Tages-Karte am Handy stehen Ganztaegige als eigener Block (`baueGanztags`, "Tag x von y" und Strich in Terminfarbe), darunter "Tagesplan" = Zeitleiste nur mit Uhrzeit-Terminen. Die Spalte im Kalender am Rechner ist unveraendert (Zeitleiste nur heute, Ganztaegige darin).
- **Tages-Karte:** hat damit auch Jetzt-Linie und Restzeit am heutigen Tag, aber kein "Als Nächstes".

## Tagesplan ruhiger, Ganztaegige gefuellt (25.12.2026, sw v159)

Hendriks Wahl aus dem Vergleich ("Neuer Versuch"). Nur CSS (design-d.css, bei `.gz`), fuer `#tagOben` und `.kal-tagkarte`: bei Ganztaegigen ist der Fortschritt eine Fuellung in der Terminfarbe (45 %) statt Strich unten; die Zeitleiste hat keinen Kasten, je Termin einen 6-px-Strich statt Punkt und Linie, und nur der laufende Termin ist in seiner Farbe hinterlegt. Die Spalte im Kalender am Rechner behaelt die Punkte.

## Heute entschlackt, Handy-Fenster als Blatt (26./27.12.2026, sw v160–v188)

Nachgetragen am 30.12. aus den Commit-Nachrichten.

**Heute und ToDos (26.12.)**

- Vergangene Termine sind ausgeblendet und aufklappbar; „Als Nächstes“ tritt
  nur zurück, solange heute noch ein Termin ansteht, und zeigt auch ToDos.
- Überfällige lassen sich verschieben (Heute, Morgen, Datum, alle auf heute).
  Ist nichts mehr offen, steht „Nichts mehr zu tun“.
- Am Handy kein „Geschafft“-Block mehr; unter „Alle ToDos“ ein gemeinsames
  „Erledigt“, leere Bereiche rutschen mit ihrem ＋ nach unten.
- Enter legt im Fenster „Neu“ weder ToDo noch Termin an.
- Termine lassen sich ohne Netz anlegen und einzelne ändern (Warteschlange in
  `kalender.js`; jeder neue Termin bringt seine Google-Kennung mit, damit
  nichts doppelt entsteht). Bei einem Konflikt fragt die App nach. Serien
  ändern und Löschen brauchen Netz.

**Blätter (27.12., `blatt.js`)**

- Termin, ToDo, Neu, Bereich, Thema, Gewohnheit, Zeit-Eintrag und Konto
  öffnen am Handy als Blatt mit drei Stufen (Mitte, oben, zu); mit Tastatur
  immer oben. Wegwischen wirkt wie ✕, bei Änderungen mit Rückfrage.
- Es ist immer nur ein Blatt sichtbar; der Haken ist grau, solange nichts zu
  sichern ist.
- iOS-Fallen: Fokus abgeben, **bevor** ein Feld aus der Seite verschwindet;
  beim Wechsel ToDo | Termin den Fokus direkt weitergeben; nichts
  fokussieren, während das Blatt noch hereinfährt; `autocomplete=off` reicht
  nicht gegen „Kontakt autom. ausfüllen“ — das Titelfeld muss beim Termin so
  heißen wie beim ToDo.

## Aufraeumen und schnellerer Start (27.12.2026, sw v189)

Ziel: fluessiger, ohne dass sich an der Oberflaeche etwas aendert.

* **Start:** liegt ein Stand auf dem Geraet (`todoCache`), steht er sofort da
  (`starteSofort()` in app.js), die Anfrage an den Server laeuft nebenher. Nicht bei
  `?beitreten` und nicht direkt nach einem Kontowechsel. Ist die Sitzung abgelaufen,
  sieht man den alten Stand kurz, dann kommt die Anmeldemaske. Bei 401 und 403 wird
  der Stand verworfen, damit ihn auf einem geteilten Geraet nicht die naechste Person
  zu sehen bekommt. Wird waehrend des
  Ladens etwas geaendert oder ist ein Fenster offen, wird nichts ueberschrieben: der
  Serverstand kommt danach (`beschaeftigt()`, `ladeFrischNach()`).
* **Zeichnen:** die Fensterbreite kommt aus `matchMedia` statt `innerWidth`, der
  Filterstil wird nur bei Aenderung geschrieben, und `render()` zieht die
  Tagesansicht nicht mehr ein zweites Mal nach. Vorher rechnete der Browser die
  Stile je Zeichnen 8 bis 10 Mal neu, jetzt 2 Mal.
* **Entfernt:** die ausgeblendete Heute-Spalte im Kalender-Panel samt dem Zuklappen
  des Tages; das Eingabefeld direkt im Bereich und das Umbenennen eines Bereichs per
  Doppelklick (beides ohne Aufrufer); unbenutzte Symbole und Google-Helfer; 170
  CSS-Regeln, zu denen es kein Element gab.
* **Falle:** ausserhalb von "Heute" ist `#geschafftHeute` nicht im Dokument. Wer ihn
  braucht, nimmt `geschafftEl` bzw. `dGeschafft`, nicht `getElementById`.
* **Server:** `GET /api/todos` liest in einem `batch`. Die Listen mit ihrem `stand`
  muessen davor gelesen werden: ein Stand, der neuer ist als der Inhalt, liesse beim
  Speichern fremde Aenderungen unbemerkt ueberschreiben.

## Von oben in einem Wisch zu (27.12.2026, sw v190)

Hendrik: von ganz oben soll ein kraeftiger oder weiter Zug das Blatt direkt
schliessen, wie bei iOS. Die Regel "ein Wisch nur eine Stufe" vom selben Tag gilt
damit nur noch fuer kurze Wische.

* `blattGanzZu` (blatt.js, auch fuer die Tageskarte): Hoehe beim Loslassen minus
  Tempo mal `BLATT_AUSLAUF` (200 ms) unter der Zu-Grenze der Mitte = zu. Fuehlt es
  sich zu leicht oder zu schwer an, diese Zahl aendern.
* Das Tempo ist jetzt der Schnitt der letzten 100 ms (`blattTempo`), nicht mehr
  der Abstand der letzten zwei Ereignisse.
* Beim Schliessen ohne Rueckfrage bleibt `zieht` am Kasten, sonst spraenge das
  Blatt mit offener Tastatur erst hoch und glitte dann hinaus.
* **Getestet** mit nachgestellten Wischern (Playwright, Chromium 390x844, lokale
  D1). Auf einem iPhone noch nicht.

## Abmelden und Google trennen als kurze Rueckfrage (28.12.2026, sw v191)

Beide waren eine ganze Ansicht in den Einstellungen fuer einen Satz und einen
Knopf. Jetzt `bestaetigen()` wie beim Loeschen und Verwerfen. "Daten loeschen"
und "Konto loeschen" bleiben eigene Ansichten (Adresse tippen, nicht umkehrbar).

## Alle Fenster am Handy als Blatt (28.12.2026, sw v192)

Hendrik: die Fenster sollen alle so aussehen wie "Neu", mit derselben Mechanik.
Die kurze Rueckfrage fuer Abmelden und Trennen (v191) war ein Missverstaendnis.

* **Neu als Blatt** (nur Handy): Abmelden, Google trennen, Daten loeschen, Konto
  loeschen, Zugriff verwalten, `textEingabe` (Neue Liste, Umbenennen, Link) und
  "Liste waehlen". Ein weiteres Fenster wird eines durch die Klasse
  `blatt-fenster` am Overlay und einen Kopf aus `blattKopf`.
* **Die Ansichten der Einstellungen** wandern am Handy ins Blatt und zurueck
  (`oeffneEinBlatt`), Felder und Zuhoerer bleiben dieselben. Am PC/iPad unveraendert.
* **Bewusst nicht:** Einstellungen, Hilfe, kurze Rueckfragen (`bestaetigen`).
* **Daten/Konto loeschen** holen am Handy die Tastatur nicht mehr von selbst.
* **Nebenbei:** das Adressfeld bei "Daten loeschen" sieht jetzt aus wie das bei
  "Konto loeschen" (auch am PC); am Handy heisst der Titel "Kalender trennen?",
  weil der lange abgeschnitten wurde.

## Alles am Handy als Blatt, je Liste ein eigenes (28.12.2026, sw v193)

Hendrik: "Das neue Menue konsequent durchziehen", auch beim Bearbeiten der
Listen und in den Einstellungen; keine Pop-ups mehr; statt "Bearbeiten" der
Stift, statt "Fertig" der Haken. Nur Handy; PC und iPad wie vorher.

* **Rueckfragen:** `bestaetigen()` und die Kalender-Rueckfrage (`frage`) sind am
  Handy immer ein Blatt (`rueckfrage-blatt`, z-index ueber den anderen). Das ✕
  ersetzt "Abbrechen"; ein eigener zweiter Knopf (`abText`) bleibt stehen.
  Hendriks Wahl: drei Stufen wie "Neu", nicht nur so hoch wie der Inhalt.
  Waehrend "Aenderungen verwerfen?" offen ist, laesst sich nur noch diese
  Rueckfrage selbst bewegen.
* **Listen:** im Bearbeiten-Modus nur noch Griff, Name, "›". `listeBlatt`
  (listenwahl.js) zeigt Name, "In Heute zeigen", Teilen, Zugriff, Loeschen. ✓
  sichert Name und Schalter, der Rest wirkt sofort. "Neue Liste" oeffnet ein
  Blatt statt eines Felds in der Zeile. Kein ···-Menue mehr am Handy.
* **Einstellungen > Listen** ist am Handy eine Zeile, die dasselbe Blatt
  oeffnet; Karten, Erklaertext und Knopf sind dort ausgeblendet.
* **Kalender:** Monatswahl und Filter als Blatt (`#kalFilterBlatt`).
* **Verwaltung** (admin.js) hat eigene Rueckfragen und ist nicht umgestellt.
* **Getestet** mit Playwright (Chromium 390x844 mit nachgestellten Wischern, PC
  1280x800, iPad 820x1100, lokale D1). Auf einem iPhone noch nicht.

## Drehrad sofort fett, Monatswahl so hoch wie der Inhalt (28.12.2026, sw v195)

Hendrik: Monat und Jahr sollen beim Drehen sofort fett sein, das Kalender-Fenster
nur so gross wie noetig, und bei Daten/Konto loeschen weniger Text.

* **Hoehe:** nur `#kalWahl` (offen oder zu, keine Stufen). In v194 (nie auf main)
  war das fuer alle kurzen Fenster gebaut; gemeint war nur dieses eine.
* **Drehrad:** vorher erst 120 ms nach dem letzten Scroll-Ereignis. Jetzt bei
  jedem. Nach einem Tipp auf einen Wert bleibt der markiert, bis das Rad dort ist.
* **Loeschtexte** auf zwei Saetze bzw. einen gekuerzt (gilt auch am PC).
* **Getestet** mit Playwright wie bei v193. Auf einem iPhone noch nicht.

## Fensterkoepfe: ueberall ✕ und ✓ (30.12.2026, sw v196)

Hendrik: auch am PC/iPad kein "Speichern"/"Anlegen"/"Fertig" als Text, und blau
erst, wenn es etwas zu sichern gibt.

* Die blaue Kapsel (`.d-speichern`) gibt es noch, sie zeigt jetzt den Haken
  (rund, Ende von design-d.css). `text` in `blattKopf({pille})` ist nur noch der
  Name fuer Vorleser und Tooltip - nicht per `textContent` ueberschreiben.
* Grau gilt auf allen Geraeten. Neues Fenster mit Haken: entweder selbst
  `disabled` setzen (ToDo, Termin, Eingabefenster) oder in `hakenGrau()`
  (blatt.js) eintragen.
* Eingabefenster (Liste neu/umbenennen) haben am PC/iPad denselben Kopf
  (`.mit-kopf`). Rueckfragen behalten ihre Textknoepfe.
* Termin: rechts hoechstens zwei auf allen Geraeten (Ansicht: Teilen, Stift;
  Bearbeiten: Papierkorb, Haken).

## Thema-Fenster und Zurueck als Text (31.12.2026, sw v197)

* `themaFenster()` (app.js): Tipp auf den Themennamen; Pfeil und Zaehler klappen.
  Traegt die Klasse `bereich-fenster`, daher Kopf, Blatt und grauer Haken von
  dort. Umbenennen per Doppelklick in der Ueberschrift gibt es nicht mehr. Hat
  der Bereich einen Kopiertext fuer alle, zeigt das Fenster keine eigenen Felder.
* "‹ Einstellungen" / "‹ Zeit" sind blauer Text wie "Zur Liste" (Ende von
  design-d.css). Die runden ✕ der grossen Fenster am Handy bleiben.

## Listenwahl und Filter rechts, Kalenderfarben, Verwaltung als Blatt (31.12.2026, sw v201)

* PC/iPad: „Liste wählen“ und der Kalender-Filter sind `seiten-fenster`; das
  Aufklappmenue (`.lw-pop`) gibt es nicht mehr. Fenster rechts zeigen ✓ und Stift
  wieder (`.blatt-rechts`, design-d.css).
* Kalenderfarben „Kräftig“ / „Dezent“: je `colorId` bzw. Kalenderfarbe, nur auf
  diesem Geraet (`localStorage`, `kalFarbenDezent`). Ohne Google-Verbindung fehlt
  die Gruppe.
* „Zu heute“ im Kalender nur, wenn man woanders ist.
* Verwaltung am Handy: `alsBlatt()` in admin.js bildet das Blatt der App nach
  (blatt.js haengt an app.js und laeuft dort nicht). Unter der Rueckfrage bleibt
  das Fenster der Person bestehen; nach Admin/Zugang steht es wieder offen.

## Alle ToDos in einer Spalte (31.12.2026, sw v207)

PC/iPad ab 700 px: "Alle ToDos" ist eine Spalte (680 px). "n erledigt" steht im Bereichskopf, Bereiche ohne
offene ToDos sind Kapseln am Ende. `uebersichtGross()` in app.js, Stile am Ende von design-d.css.
Handy und die Ansicht eines einzelnen Bereichs sind unveraendert.

## Heute am PC wie am Handy (31.12.2026, sw v208)

"Heute nichts fällig" samt "Nächstes ToDo" ist weg (auch am PC, ueberholt die Fassung vom 19.12.). "Als Nächstes"
ist unter Heute ueberall die schlichte Handy-Zeile ohne Karte (`baueAlsNaechstes` in kalender.js).

Nachtrag sw v209: auch alle anderen Tage unter Heute sind am PC wie am Handy - leere Abschnitte ("Termine",
"Tagesplan", "ToDos") entfallen, ein leerer Tag zeigt nur "Frei" (`schlank` in kalender.js).

Nachtrag sw v210: keine Kapseln mehr. Leere Bereiche sind Kopfzeilen am Ende (mit "n erledigt" und +), erledigte
ToDos ohne Bereich stehen zuletzt als Zeile "Ohne Bereich" (vorher loses "Erledigt (n)" oben).

Nachtrag sw v211: die Tageskarte im Kalender ist am PC wie am Handy (Termine oben, keine leeren Abschnitte,
freier Tag nur "Frei").


## Gastmodus: erst ausprobieren, dann anmelden (seit 31.12.2026, sw v212)

Plan: `docs/2026-12-31-gastmodus.md`. Meldet der Start "nicht angemeldet" (401), kennt der Browser kein Konto und traegt die Adresse kein `?weiter=`, `?login=`, `?beitreten=` oder `?google=`, ruft `loadState()` `gastStart()` (`gast.js`): echte App, Beispieldaten.

- `gast.js` beantwortet alle `/api/`-Aufrufe aus dem Arbeitsspeicher; nur Anmeldung und Warteliste gehen an den Server (`ECHT`). Unbekannte Aufrufe: 403, bei Schreibversuchen geht die Anmeldemaske auf. **Ein neuer Endpunkt, den ein Gast benutzen soll, braucht dort einen Fall in `beantworte()`**, sonst kommt "Dafuer brauchst du ein Konto".
- localStorage schreibt im Gastmodus nur in den Arbeitsspeicher; vor dem Neuladen nach der Anmeldung stellt `gastEnde()` das zurueck.
- Stellen, die die Seite verlassen oder ohne `fetch` ein Konto brauchen, rufen `window.gastSperre(grund)` (Google-Verbinden) bzw. stehen in `sperreEinstellungen()` (Konto, Benachrichtigungen, Google).
- Die Gewohnheiten-Regeln sind dort stark vereinfacht (Flamme = Zahl gruener Tage).
- Band oben mit "Behalten"/"Anmelden", Zweck der App und Datenschutz-Link (Google verlangt beides auf der Startseite); eigener Kasten im Kalender.
- **Freiwillig Gast (sw v213):** "Konto wechseln" > "Als Gast weitermachen" setzt `sessionStorage.gast` und laedt neu; `gast.js` schaltet dann schon vor `app.js` um. Gilt nur fuer diesen Tab, die Konten bleiben angemeldet; zurueck ueber "Anmelden" > Konto antippen. Deshalb liest ein Gast aus dem echten localStorage nur `theme` - nie den Zwischenspeicher eines Kontos.
- Lokal testen: ohne Sitzungscookie `http://127.0.0.1:8790/` oeffnen.
- **Anmeldemaske ueber den Einstellungen (sw v214):** `#lock` hat z-index 4000. Vorher lag sie am PC unter der Einstellungsseite (3000) - sichtbar "aktiv" laut Klasse, aber nicht bedienbar. Beim Testen die Sichtbarkeit mit `elementFromPoint` oder Bild pruefen, nicht nur `.hidden`.
- **Termine als Gast (sw v215):** `gast.js` meldet `schreiben: true` und haelt angelegte, geaenderte und geloeschte Termine im Arbeitsspeicher - beim Neuladen weg. Wiederholungen werden nicht ausgerollt.
- **sw v216:** Kein roter Balken/Rahmen mehr an faelligen Zeilen (`.kal-todo-zeile.faellig` ist aus style.css raus, ueberfaellig zeigt nur die Schrift). Ansicht "Ueberfaellig" als `.tag-gruppe`-Karte wie Heute. Hover umfasst die Verschieben-Knoepfe (design-d.css). Gast-Band ohne "Behalten".
- **sw v217:** Ansicht "Ueberfaellig" hat dieselben Verschieben-Knoepfe wie Heute samt "Alle auf heute". Als Gast steht bei Google Kalender "Beispiel" statt "verbunden".
- **sw v218:** Gast-Hinweis am Handy ist eine schmale Zeile ueber die volle Breite, die beim Scrollen oben stehen bleibt; der Pflichtsatz (Datenschutz, Kontakt) steht dort ganz unten (`.gast-unten`). PC unveraendert.
- **sw v219:** Auch der Google-Hinweis im Kalender ist am Handy eine schmale Zeile (`.gast-lang` dort ausgeblendet).
- **sw v220:** Strich der letzten Zeitleisten-Zeile unter Heute / "Als Naechstes" ist am PC so kurz wie am Handy (design-d.css).

### Absicherung 31.12.2026 (nur Server, kein sw-Hochzaehlen noetig)

- **Fremder Text in HTML-Mails** immer durch `maskiere()` aus `_lib/mail.js` - `absatz()`, `kasten()` usw. setzen ihren Inhalt unveraendert ein. Namen auf der Warteliste verlieren jetzt auch Steuerzeichen.
- **Login-Code:** Der Versuch wird verbucht, BEVOR verglichen wird (bedingtes UPDATE). Zaehlen nach dem Vergleich liesse gleichzeitige Anfragen ueber die Fuenfer-Grenze.
- **Push-Abo:** nur https-Adressen ohne Sonderport, Schluessel nur in Base64-Zeichen. Konten ohne `todo_zugang` bekommen keine Push-Erinnerung mehr.
- **ToDos speichern:** `note`, `due`, `createdAt`, `completedAt` werden auf Text geprueft (sonst 400).

### Grossputz 31.12.2026 (sw v222)

- **"Andere Geraete abmelden"** (Einstellungen > Konto, `api/auth/andere-abmelden.js`): loescht alle Sitzungen des Kontos ausser der eigenen, dazu offene Anmeldelinks und die Push-Abos der anderen Geraete. Gilt auch fuer die Tageswerte, weil beide dieselbe Tabelle `sessions` nutzen. Ein anderes Geraet traegt sein Push-Abo nach der naechsten Anmeldung selbst nach (`trageAboNach()` in app.js, `nurFehlende` in `push/abonnieren.js`) - sonst zeigte der Schalter "An", und es kaeme nichts.
- **`_headers`**: Die App laesst sich nicht in fremde Seiten einbetten (`frame-ancestors`, `X-Frame-Options`), der Browser raet keine Dateitypen (`nosniff`). Gilt nur fuer Dateien; Antworten unter `/api/` bekommen `nosniff` aus `_lib/antwort.js`. Bewusst keine Vorgabe fuer Skripte und Styles: Turnstile, das Skript in admin.html und die vielen Inline-Styles muessten einzeln erlaubt werden.
- **`json()`** gibt es nur noch in `_lib/antwort.js` (vorher acht Kopien); `_lib/listen.js` reicht es weiter.
- **Klassen, die nur zusammengesetzt vorkommen** und deshalb bei einer Textsuche tot aussehen, es aber nicht sind: `zl-…` und `mehr-…` (kalender.js), `ein-listen/-gewohnheiten/-mitglieder` (app.js, `ein-${name}`), `farbe-…`.

### Lesbarkeit 31.12.2026 (sw v223, Reste der Analyse vom 19.10.)

- **Kalenderraster ab 1500 px Fensterbreite:** 12 px Schrift statt 10, Zeilen 19 px statt 15 (`--kal-schrift`, `--kal-zeile` in style.css). `zeileHoch()` in kalender.js liest `--kal-zeile` und rechnet damit, wie viele Eintraege in eine Zelle passen - Hoehe also nur im CSS aendern. Schmaler (PC-Fenster, iPad, Handy) bleibt es bei 10 px, weil sonst weniger Buchstaben in die Zelle passen.
- **Farben fuer kleine Schrift:** `--muted` hell #5d5d61, dunkel #a9a9b0; neu `--rot-text` und `--blau-text` (design-d.css) fuer rote/blaue Schrift, wo `--red`/`--accent` unter 4,5:1 lagen. Symbole und Flaechen behalten `--red`/`--accent`.
- **Bewusst unter 4,5:1 gelassen:** "Neu" in der Seitenleiste und die weisse Zahl im blauen Heute-Kreis (Apples Blau), Tage des Nachbarmonats, die rote Zahl an der gerade gewaehlten Zeile "Ueberfaellig" (dunkel 4,2:1).
- Wochenzahlen nicht mehr halb durchsichtig, Trichter im Kalender mit groesserem unsichtbarem Tippfeld, unsichtbare Hauptueberschrift (`h1.nur-vorlesen`) fuer Vorleseprogramme.
- **Von der alten Liste schon vorher erledigt:** Escape im Bearbeiten-Fenster, Datum mit Wochentag statt Jahr, iPad-Kalender in voller Breite, Statustext kuerzt keinen Titel, wiederkehrende ToDos (gibt es nicht mehr).
