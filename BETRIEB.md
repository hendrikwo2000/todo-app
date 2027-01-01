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

Dieser Abschnitt ist der Einstieg, danach ist die Datei **nach Themen geordnet**, nicht nach Datum. Sie beschreibt, wie die App heute ist, und begründet Entscheidungen, die man sonst wieder umwerfen würde. Bei Widerspruch gilt der Code. Zum Ganzlesen ist sie zu lang: erst suchen (`grep -n "^##" BETRIEB.md`), dann den Bereich lesen.

**Beim Nachtragen:** Neues gehört in seinen Themenabschnitt und ersetzt dort, was nicht mehr stimmt. Keine Abschnitte „Runde vom …“ ans Ende hängen, der Verlauf steht in Git. Die alte, nach Datum gewachsene Fassung (bis 31.12.2026) zeigt `git show d424860:BETRIEB.md`.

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
| Cache-Version | `CACHE_NAME` in `sw.js` (heute `todo-shell-v227`) |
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
| `navigation.js` | Handy-Leiste, Seitenleiste, Einstellungen-Knöpfe |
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
| `users` | id, email, name, role, todo_zugang, avatar_farbe, created_at |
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

### Noch nicht am echten iPhone bestätigt

Der Einstellungs-Umbau vom 31.12. (v198–v201, samt Verwaltung) wurde nur im Browser in PC-, iPad- und
Handy-Größe geprüft.

Die Blatt-Fenster vom 27./28.12. (v190–v195) wurden mit Playwright/Chromium
geprüft, nicht auf einem iPhone.

## Anmeldung und Konten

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
an diesem Attribut, nicht am Hosting-Ort.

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

Diese App ist die **Anmeldestelle** auch für andere Apps auf it-wolf.org.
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

### Mehrere Konten im selben Browser

Jeder Angemeldete kann weitere Konten dazunehmen: Konto A in Tab 1, Konto B in Tab 2, und keiner meldet den anderen ab. Höchstens `MAX_KONTEN` = 5.

Die Einstellungen zeigen nur **Konto wechseln**, **Abmelden** und das Löschen. Die Kontoliste steht bewusst nicht dort (Hendrik fand das irreführend), sondern in der Anmeldemaske: „Konto wechseln“ öffnet sie mit der Kontoauswahl wie bei Google, das Konto des Tabs ist als „aktuell“ markiert, darunter „+ Konto hinzufügen“. Ein Klick auf ein Konto wechselt **diesen** Tab, ein neuer Tab startet mit dem zuletzt gewählten. Eine nicht freigeschaltete Adresse führt wie bei der ersten Anmeldung in die Warteliste. Dieselbe Auswahl kommt von selbst, wenn das Konto des Tabs woanders abgemeldet wurde.

**Server** (`functions/_lib/session.js`):

- Das erste Konto bleibt in `todo_session` (domainweit — Tageswerte
  sieht nur dieses). Alle weiteren Token stehen mit Punkt getrennt in
  `todo_weitere` (HttpOnly, host-only).
- Welches Konto ein Tab meint, kommt als Header `X-Konto: <user_id>`, bei
  echten Seitenaufrufen als `?konto=` (`/api/google/start`). `angemeldeterNutzer` nimmt dann **nur** die Sitzung
  genau dieses Kontos — ist sie weg, gibt es 401 statt still das erste Konto.
  Ohne Header alles wie vorher.
- `anmeldungVorbereiten` (in `verify-code.js` und `link.js`, VOR dem
  Verbrauchen des Codes): Ist schon irgendeine Sitzung im Browser, kommt ein anderes Konto dazu statt zu ersetzen. Der Link leitet dann auf
  `/?konto=<id>`, der Code antwortet mit `zusaetzlich: true`. Bei vollem
  Browser: `/?login=zuviele` bzw. 409, Code und Link bleiben gültig.
- Abmelden und Konto löschen treffen nur das Konto des Tabs;
  `cookiesNachAbmelden` stutzt die Cookies auf das, was in `sessions` noch
  gilt. Fällt das erste Konto weg, rückt das nächste in `todo_session` nach.
  Die Antwort sagt `uebrig` und `naechstes`, danach richtet sich der Tab.
- `GET /api/auth/konten` (Liste für die Oberfläche). `GET /api/auth/status?email=` fragt nach genau der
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

### Name, Initialen und Farbe

- **Initialen und Farben gemeinsam in `avatar.js`** (von `index.html` und `admin.html` geladen): `AVATAR_FARBEN` (9 feste Farben), `avatarInitialen(name, email)`, `avatarFarbe(kontoId, gewaehlt)`. Ohne gewaehlte Farbe gilt Konto-Nummer modulo 9. **Palette nicht umsortieren** (alle Farben vertauschten sich); eine zehnte Farbe braucht auch `AVATAR_FARBEN_ANZAHL` in `functions/api/auth/account.js`.
- **Farbe wird im Konto gespeichert:** Spalte `users.avatar_farbe INTEGER` (NULL = automatisch), Migration `migration-avatar-farbe.sql` (auch in `schema.sql`). `PATCH /api/auth/account` nimmt `{ farbe: 0-8 | null }` allein oder mit `{ name }`; ungueltig = 400. `GET /api/todos` liefert `farbe` (eigene Abfrage in try/catch: fehlt die Spalte, bleibt die Farbe automatisch und nichts bricht); `GET /api/admin/waitlist` liefert `avatar_farbe` je Nutzer, die Verwaltung zeigt dieselbe Farbe. Offline-Cache der App speichert `eigeneFarbe` und `eigeneNutzerId`.
- **`kontoBearbeitenFenster()` (app.js, vor `datenLoeschenStart`)**: Overlay `.eingabe-popup.bereich-fenster.konto-fenster`, Kopf per `blattKopf`, Namensfeld, Zeile "Farbe ● Name ›" oeffnet das kleine Farb-Popup (`.bereich-farben`, neun `AVATAR_FARBEN` mit Inline-Farbe), oben ein grosser Vorschau-Kreis (`.konto-avatar-gross`, folgt Name und Farbe live). Abbrechen/✕/Escape/Klick daneben verwerfen (Escape schliesst erst das Farb-Popup), der Haken und Enter im Namen senden EIN `PATCH /api/auth/account` mit nur den **geaenderten** Feldern - wer nur den Namen aendert, laesst die Farbe "automatisch" (NULL). Leerer Name: Fenster bleibt offen, Fokus im Feld. Fehler: Snackbar, Fenster bleibt offen. `avatarFarbNummer(kontoId, gewaehlt)` in `avatar.js` liefert die Nummer, `avatarFarbe` den CSS-Wert.
- **Kontoauswahl ("Konto wechseln", Anmeldemaske):** jede Zeile hat links den farbigen Initialen-Kreis (38 px, `.konto-avatar`), daneben Name + Adresse (`.lock-konto-text`). `GET /api/auth/konten` liefert dafuer `farbe` je Konto (eigene Abfrage in try/catch, fehlt die Spalte, ist `farbe` null und die Liste kommt trotzdem).

### Andere Geräte abmelden

- **"Andere Geraete abmelden"** (Einstellungen > Konto, `api/auth/andere-abmelden.js`): loescht alle Sitzungen des Kontos ausser der eigenen, dazu offene Anmeldelinks und die Push-Abos der anderen Geraete. Gilt auch fuer die Tageswerte, weil beide dieselbe Tabelle `sessions` nutzen. Ein anderes Geraet traegt sein Push-Abo nach der naechsten Anmeldung selbst nach (`trageAboNach()` in app.js, `nurFehlende` in `push/abonnieren.js`) - sonst zeigte der Schalter "An", und es kaeme nichts.

### Daten löschen, Konto löschen

Nutzer löschen ihr eigenes Konto in der App unter Einstellungen → Konto →
„Konto löschen" ; zur Bestätigung muss die
eigene Adresse abgetippt werden. **Admins sehen den Knopf nicht** : der einzige Admin darf sich ohnehin nicht löschen, und ein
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

- **Server:** `loescheDaten(env, nutzer)` in `functions/_lib/loeschen.js`. Gemeinsame Anweisungen `datenAnweisungen()` (eigene Listen samt ToDos/Bereichen/fremden Zugriffen, meine Mitgliedschaften in fremden Listen, Gewohnheiten + Verlauf, Timer, Zeiteintraege, Fokus-Einstellungen) nutzen `loescheKonto` und `loescheDaten`. Dazu die Google-Verknuepfung: Token zuerst bei Google widerrufen (`widerrufeGoogle`), dann die Zeile weg. BLEIBEN: users-Zeile (Name, Rolle, ToDo-Zugang), Sitzungen, Anmeldecodes, Warteliste, Push-Abos (haengen am Geraet, Hendriks Wahl). Der Google-KALENDER selbst bleibt unberuehrt.
- **Danach wie neu:** Weil auch alle Mitgliedschaften weg sind, legt der naechste `GET /api/todos` die Standardliste an und meldet `neuesKonto` - dadurch laufen Startkarte und Erst-Tipps wieder an (siehe Abschnitt Erststart). Auf einem ANDEREN Geraet der Person kommen die Tipps nur, wenn es als erstes laedt; sonst nur die Startkarte.
- **Zwei Wege:** (1) Einstellungen > Konto > "Daten loeschen" (`index.html` `#datenLoeschenFrage`, `datenLoeschen()` in app.js): wie "Konto loeschen" mit abgetippter Adresse, `DELETE /api/auth/daten` (`functions/api/auth/daten.js`, keine Mail, auch fuer Admins erlaubt - kein Aussperr-Risiko). Danach raeumt `leereKontoSpeicher()` den Zwischenspeicher dieses Geraets (todoCache, aktive Liste, Termine, Gewohnheiten, Erst-Tipps) samt noch nicht gesendeten Offline-Aenderungen (`todoPending`) und laedt neu. (2) Verwaltung: "Daten loeschen" im Menue der Person, Aktion `datenLoeschen` in `functions/api/admin/waitlist.js`, zwei Rueckfragen, die Person bekommt eine Mail (`meldeDatenLoeschung`; ohne `RESEND_KEY` lokal heisst es "Benachrichtigung ging nicht raus"). Beim eigenen Konto gesperrt (Server 400, Eintrag grau): das geht nur in der App, weil dort der Zwischenspeicher mitgeraeumt wird.
- **Konto loeschen raeumt auf:** `leereKontoSpeicher()` laeuft vor `nachKontoWeg()` (die Schluessel haengen am Konto). `loescheKonto` widerruft ausserdem die Google-Erlaubnis bei Google.

### Gastmodus

Plan: `docs/2026-12-31-gastmodus.md`. Meldet der Start "nicht angemeldet" (401), kennt der Browser kein Konto und traegt die Adresse kein `?weiter=`, `?login=`, `?beitreten=` oder `?google=`, ruft `loadState()` `gastStart()` (`gast.js`): echte App, Beispieldaten.

- `gast.js` beantwortet alle `/api/`-Aufrufe aus dem Arbeitsspeicher; nur Anmeldung und Warteliste gehen an den Server (`ECHT`). Unbekannte Aufrufe: 403, bei Schreibversuchen geht die Anmeldemaske auf. **Ein neuer Endpunkt, den ein Gast benutzen soll, braucht dort einen Fall in `beantworte()`**, sonst kommt "Dafuer brauchst du ein Konto".
- localStorage schreibt im Gastmodus nur in den Arbeitsspeicher; vor dem Neuladen nach der Anmeldung stellt `gastEnde()` das zurueck.
- Stellen, die die Seite verlassen oder ohne `fetch` ein Konto brauchen, rufen `window.gastSperre(grund)` (Google-Verbinden) bzw. stehen in `sperreEinstellungen()` (Konto, Benachrichtigungen, Google).
- Die Gewohnheiten-Regeln sind dort stark vereinfacht (Flamme = Zahl gruener Tage).
- Band oben mit "Anmelden", Zweck der App und Datenschutz-Link (Google verlangt beides auf der Startseite); eigener Kasten im Kalender.
- **Freiwillig Gast:** "Konto wechseln" > "Als Gast weitermachen" setzt `sessionStorage.gast` und laedt neu; `gast.js` schaltet dann schon vor `app.js` um. Gilt nur fuer diesen Tab, die Konten bleiben angemeldet; zurueck ueber "Anmelden" > Konto antippen. Deshalb liest ein Gast aus dem echten localStorage nur `theme` - nie den Zwischenspeicher eines Kontos.
- Lokal testen: ohne Sitzungscookie `http://127.0.0.1:8790/` oeffnen.
- **Anmeldemaske ueber den Einstellungen:** `#lock` hat z-index 4000. Darunter laege sie am PC unter der Einstellungsseite (3000) - sichtbar "aktiv" laut Klasse, aber nicht bedienbar. Beim Testen die Sichtbarkeit mit `elementFromPoint` oder Bild pruefen, nicht nur `.hidden`.
- **Termine als Gast:** `gast.js` meldet `schreiben: true` und haelt angelegte, geaenderte und geloeschte Termine im Arbeitsspeicher - beim Neuladen weg. Wiederholungen werden nicht ausgerollt.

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
speichert **eine** Liste (`{ boardId, categories, themen, todos }`). Es wird nur diese eine Liste ersetzt — so kann das Speichern nie eine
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

In der Oberfläche führt der Weg dorthin über „Zugriff verwalten" im Blatt der Liste. Der Einstieg erscheint, **sobald ein Link besteht** — auch ohne
Beitritte, denn auch dann will man den Link wieder loswerden können.

### Listenwahl am Titel

Der Titel über den ToDos ist der Listenname mit Pfeil (`.lw-anker` / `.lw-titelknopf`, gesetzt in `dAktualisieren`), dahinter die Zahl der offenen ToDos. Ein Tipp öffnet „Liste wählen“: am Handy als Blatt, am PC/iPad als Fenster rechts. Steht am PC nur ein einzelner Bereich da, ist der große Titel ausgeblendet (`d-ein-bereich`), dann ist die Überschrift „Bereiche · Liste“ in der Seitenleiste derselbe Knopf (`.lw-seitenknopf`).

- `listenwahl.js` zeichnet das Fenster. Die Aktionen selbst liegen in `app.js`: `loescheListe(b, fragen)`, `verlasseListe(b, fragen)`, `neueListeAnlegen(vorgabe)`.
- Im Bearbeiten-Modus stehen Griff (Ziehen = Reihenfolge), Name und „›“. „›“ öffnet `listeBlatt`: Name, „In Heute zeigen“, Teilen, Zugriff, Löschen. ✓ sichert Name und Schalter, der Rest wirkt sofort. „Neue Liste“ ist ab zwei eigenen Listen gesperrt (`LW_MAX_EIGENE`, muss zu `MAX_EIGENE_LISTEN` auf dem Server passen).
- **Reihenfolge** liegt je Person in `board_members.position` (`POST /api/listen/reihenfolge` mit `{ ids }`) und gilt auf allen Geräten. Schlägt das Speichern fehl, springt die Anzeige zurück.
- **„In Heute zeigen“** (`listeInHeute` / `setzeListeInHeute`) wirkt auf Heute, Wochenstreifen, Überfällig und die Zahlen der Seitenleiste, nicht auf den Kalender (dort gilt der Trichter). Es steht je Gerät und Konto im localStorage (`listenNichtInHeute`), nicht in der Datenbank. Push und WhatsApp-Morgenliste kennen den Schalter nicht.

### Mehrere Geräte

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

### Offline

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

Dabei gelten drei Regeln:

* **Kein `/index.html` im Cache.** Cloudflare Pages leitet `/index.html` per
  308 auf `/` um. `cache.addAll` legte die umgeleitete Antwort ab, und eine
  Antwort mit `redirected` lehnen Safari und Chrome bei einer Navigation ab.
  Die Installation holt die Dateien deshalb selbst und legt eine umgeleitete
  Antwort als neue `Response` ab (`ohneUmleitung()`); in den Cache kommen nur
  200er ohne Umleitung (`taugtFuerCache()`).
* **Navigationen fallen auf `/` zurück**, mit `ignoreSearch` und
  `ignoreVary`. Das deckt alte Home-Bildschirm-Symbole ab, die noch
  `./index.html` als Startadresse tragen (iOS liest das Manifest nur beim
  Hinzufügen), und Adressen mit `?beitreten=`/`?weiter=`. `start_url` im
  Manifest ist `/`.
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
geleerten Board wiederhergestellt. `loadState()` wartet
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

Eine neue Liste anlegen, umbenennen, löschen, teilen oder Mitglieder
verwalten bleibt bewusst online-only (eigene, sofortige Requests ohne
lokalen Fallback) — der Server vergibt dabei IDs und prüft Limits, das lässt
sich nicht sinnvoll offline vorwegnehmen.

**Termine ohne Netz anlegen**: neue Google-Termine warten
unter `terminWarteschlange` (je Konto) und gehen beim App-Start, beim
Zurückkehren in die App und beim `online`-Event raus; geschlossen sendet die App
nichts. Jeder Termin bringt seine Google-Kennung mit (`neueId`): meldet Google
409, wird der vorhandene Termin mit dem aktuellen Stand überschrieben statt
doppelt angelegt. Änderungen an Einzelterminen warten in derselben Schlange
(`art: "aendern"`) samt `basis`, dem Stand vor der Änderung; weicht Google davon
ab, antwortet `PUT` mit `konflikt` (bzw. `weg`) und die App fragt nach.
Serientermine ändern und jedes Löschen brauchen weiter Netz. Eine offline angelegte Serie zeigt bis zum Senden nur den ersten Tag.
Abmelden verwirft Wartendes (wie bei den Gewohnheiten).

### Start und Server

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
  Tagesansicht nicht mehr ein zweites Mal nach. Sonst rechnet der Browser die Stile je Zeichnen 8 bis 10 Mal neu statt 2 Mal.
* **Falle:** ausserhalb von "Heute" ist `#geschafftHeute` nicht im Dokument. Wer ihn
  braucht, nimmt `geschafftEl` bzw. `dGeschafft`, nicht `getElementById`.
* **Server:** `GET /api/todos` liest in einem `batch`. Die Listen mit ihrem `stand`
  muessen davor gelesen werden: ein Stand, der neuer ist als der Inhalt, liesse beim
  Speichern fremde Aenderungen unbemerkt ueberschreiben.

- **`json()`** steht nur in `_lib/antwort.js`; `_lib/listen.js` reicht es weiter.

## Warteliste und Verwaltung

Auf dem Anmeldebildschirm führt „Noch keinen Zugang? Eintragen" zu einem
Formular (Name + Adresse) → `/api/waitlist`. Der Eintrag landet in der Tabelle
`waitlist`; der Eintragende bekommt eine Bestätigung, die Verwaltung eine
Benachrichtigung.

Unter **[/admin](https://todo.it-wolf.org/admin)** stehen offene Anfragen und
die Nutzerliste. Freischalten legt das Konto an und verschickt eine
Willkommensmail; Ablehnen setzt nur den Status — bewusst ohne Mail.

**Eine Zugangsspalte: `users.todo_zugang`.** Sie gilt für die ganze App, auch für Gewohnheiten und Zeiterfassung. Freischalten setzt sie
immer (`admin/waitlist.js`, `admin/genehmigen.js`).

**Gesperrt heißt gesperrt** (Hendriks Entscheidung): Ein Konto
ohne `todo_zugang` kann sich nicht selbst freischalten. Code anfordern,
Code eingeben und die Warteliste antworten mit 403 (`GESPERRT_TEXT` in
`_lib/zugang.js`), ein noch gültiger Anmeldelink führt auf `/?login=gesperrt`.
**Gesperrte finden und freischalten:** `/admin` → Filter „Gesperrt“ → Menü `···`
bei der Person → „ToDo-Zugang“. Beim eigenen Konto ist der Schalter gesperrt:
`/admin` hängt zwar an `role`, aber ohne `todo_zugang` klappt keine neue
Anmeldung mehr.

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

**Adminrechte** vergibt man in der Verwaltung über das Menü `···` der Person („Administrator“). Man kann sie sich nicht selbst entziehen — sonst sperrt sich der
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

### Oberfläche der Verwaltung

- **Aufbau** (`admin.js`, Klassen `vw-*` am Ende von `style.css`): Offene Anfragen = eine Zeile je Anfrage mit Freischalten/Ablehnen (am Handy beide gleich breit darunter). Nutzer = Suchfeld + Segment Alle/Admins/Gesperrt (mit Zahlen), darunter eine ruhige Zeile je Person: Kreis mit Anfangsbuchstaben (Farbe nach Nutzer-ID), Name mit Marken (Du / Admin / Gesperrt), Adresse, Datum, "···".
- **Alle Aktionen im "···"-Menue:** Administrator und ToDo-Zugang als Haken-Zeilen, abgesetzt "Daten loeschen ..." und "Konto loeschen ..." (rot). Am PC kleines Menue am Knopf (`position: fixed`, schliesst bei Klick daneben, Escape, Scrollen, Drehen), am Handy (unter 700 px) Blatt von unten mit Abdunklung und Abbrechen. Pfeiltasten wandern durch die Eintraege, Fokus geht beim Schliessen zurueck auf "···".

- **Rückfragen:** jede Aktion läuft durch `rueckfrage()` in `admin.js`, Daten löschen und Konto löschen je zweistufig. Am Handy bildet `alsBlatt()` das Blatt der App nach (`blatt.js` hängt an `app.js` und läuft hier nicht). Darunter bleibt das Fenster der Person stehen.

- **Eigenes Konto:** alle vier Eintraege ausgegraut, dazu ein Satz (eigene Daten loescht man in der App unter Einstellungen > Konto). Der Server verweigert die Aenderungen ohnehin.
- **Datum bleibt auffaellig** (Hendrik 19.12.): am PC rechts zweizeilig, Tag in Textfarbe fett, Uhrzeit darunter; am Handy klein unter der Adresse ("seit ...").
- **Falle:** `admin.js` ist LF, `style.css` CRLF. Filter und Suche wirken nur auf die Nutzer-Liste, nicht auf die Anfragen. Beim Neuladen nach einer Aktion (`laden()`) bleiben Suchtext und Filter stehen.
- **Texte stimmen mit dem Server:** Ablehnen schickt keine Mail (Kommentar in `waitlist.js`), Freischalten legt das Konto mit ToDo-Zugang an und schickt die Willkommensmail, ToDo-Zugang entziehen setzt nur das Flag (Daten bleiben), Loeschen verschickt eine Benachrichtigung.
- **Darkmode:** `style.css` ganz unten: `:root[data-theme="dark"]:has(body.verwaltung)` setzt `--bg: #1c1c1e; --row: #2c2c2e; --line: rgba(84,84,88,.5)` - dieselben Werte wie "Darkmode A" in `design-d.css`. `admin.html` laedt `design-d.css` NICHT (haette hunderte `html.d-gross`-Regeln dabei), darum die drei Variablen hier noch einmal.

### Bot-Schutz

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

## ToDos

### Ansichten und Navigation

- **Handy** (`html.d-klein`): Leiste unten mit Heute | ToDos | Neu (zartblauer Kreis, mittig) | Kalender | Konto (Initialen, öffnet die Einstellungen), seit 01.01.2027. Oben rechts steht die Uhr, laufend als Kapsel mit der Zeit (`.kopf-knoepfe`). Kein Zahnrad mehr, auch nicht im Kalender; Zeit ist in der Leiste ausgeblendet, damit das ＋ mittig bleibt.
- **PC und iPad** (`html.d-gross`): Seitenleiste `#dSeite` statt Leiste: Heute, Überfällig, Kalender, Alle ToDos, je Bereich ein Eintrag, Zeit; ganz oben „＋ Neu“, unten Initialen-Kreis mit Namen (`.d-konto`, öffnet die Einstellungen, seit 01.01.2027). Die Knöpfe werden beim Laden über `.timer-knopf` / `.neu-knopf` / `.ein-knopf` eingesammelt und stehen deshalb fest im HTML.
- `dAnsicht` ist `heute`, `todos` oder `ueber` (gemerkt in localStorage), dazu `dFilter` (`alle` oder Bereichs-ID). Der Kalender ist kein Wert davon, sondern die Klasse `kal-ansicht` aus `kalender.js`. `ansichten.js` umwickelt `render()` aus `app.js`, damit Seitenleiste und Zahlen nach jeder Änderung stimmen.
- Der Filter wirkt über ein eigenes `<style id="dFilterStil">`, weil `render()` die Spalten jedes Mal neu baut. `dFilterPruefen()` stellt auf „alle“ zurück, wenn der gewählte Bereich nicht mehr da ist.
- **„Alle ToDos“ ist am PC/iPad eine Spalte** (680 px, `uebersichtGross()` in `app.js`). Zwei Spalten hat Hendrik verworfen. „n erledigt“ steht im Bereichskopf, leere Bereiche sind Kopfzeilen am Ende mit ihrem ＋, erledigte ToDos ohne Bereich stehen zuletzt. Am Handy gibt es ein gemeinsames „Erledigt“, leere Bereiche rutschen ebenfalls nach unten.
- **Überfällig** zeigt eine Karte wie Heute mit denselben Knöpfen zum Verschieben (Heute, Morgen, Datum, „Alle auf heute“).

### Matrix und „wichtig“

Seit 01.01.2027. Eisenhower in vier Feldern (`dMatrixZeichnen` in `ansichten.js`): Sofort machen, Einplanen, Kurz erledigen, Irgendwann. **Wichtig** setzt man selbst (Schalter-Zeile im Neu- und Bearbeiten-Fenster, Spalte `todos.wichtig`), **eilig** ergibt sich aus dem Datum (`D_EILIG_TAGE`: überfällig oder in höchstens 3 Tagen; die rote Markierung `isUrgent` bleibt bei morgen). Nur die offenen ToDos der aktiven Liste, ohne Bereichsfilter. Die Reihenfolge der normalen Listen und „Heute“ ändert der Stern bewusst nicht.

- Handy: Umschalter Liste | Matrix unter dem Titel in ToDos (`#dUmschalter`). PC/iPad: Eintrag in der Seitenleiste. `dAnsicht` hat dafür den Wert `matrix`.
- Fehlt beim Speichern das Feld `wichtig` (alte App aus dem Cache), behält die API den gespeicherten Wert.
- Die Klasse `d-matrix` gehört an `<html>`; der Behälter heißt `.d-felder` (gleicher Name blendet die ganze Seite aus).

### Bereichsfenster am Handy

Unter „ToDos“ öffnet der Knopf links vom Titel ein Fenster von links (`#dFenster`, Logik `dFensterZeichnen` / `dFensterOeffnen` / `dFensterSchliessen` in `ansichten.js`): „Alle ToDos“ und alle Bereiche der aktiven Liste mit Farbpunkt, Zahl und rotem Punkt bei Überfälligem.

- **Zu geht es** per Tipp auf den Schleier, Wischen nach links, Escape, Wahl eines Eintrags oder Wechsel der Ansicht. Wischen vom linken Rand zum **Öffnen** gibt es bewusst nicht (Kollision mit der Zurück-Geste von Safari).
- Die Sichtbarkeit läuft über `visibility` und die Klasse `.offen`, nicht über `[hidden]`: So gleitet es auch wieder hinaus.

### Karte: Tippen, Wischen, Werkzeuge

- **PC/iPad:** ein Klick auf das ToDo öffnet das Detailfenster rechts. **Handy:** Tipp = Bearbeiten, nach links wischen = Werkzeuge.
- **Wischen:** runde Kapseln mit Abstand. Die Konstanten `WISCH_KNOPF` und `WISCH_RAND_ZU` in `app.js` müssen zu den Maßen in `style.css` passen, die Anzahl der Knöpfe kommt als `--aktionen` aus `renderTodo`. Beim Loslassen entscheidet das Tempo (ab 0,3 px/ms), sonst die Stelle; jenseits des Endes zieht `gummiband()`. Eine Zeile ist offen, ein Tipp irgendwo klappt sie erst zu. Senkrecht bleibt Scrollen, langes Drücken bleibt Ziehen, die rechten 24 px gehören der Kalender-Geste.
- `zeigeWerkzeuge()` setzt `.werkzeuge-offen` direkt am DOM statt über `render()`: ein Neubau des Boards kassierte jede offene Eingabe ein. `renderTodo()` liest `werkzeugeFuer` beim nächsten echten Neubau, sonst wären die Knöpfe nach jedem Sync weg.
- **Die Werkzeuge am Handy nicht dauerhaft zeigen** und den Haken nicht vom ersten Tipp abhängig machen. Beides hat Hendrik abgelehnt.

**Falle: Am Touchscreen frisst `:hover` den ersten Tipp.** Mobile Browser liefern einen Tipp, der einen `:hover`-Effekt sichtbar macht, zuerst als Hover aus und verschlucken den Klick. Alle Hover-Regeln der ToDo-Zeile stehen deshalb in `@media (hover: hover)`.

- **Die Tippfläche des Hakens ist am Finger 40 statt 32 px** (`.check-tap`, ein `<label>` um die Checkbox). Der negative Rand wächst mit, das sichtbare Kästchen bleibt an seinem Platz.

* **Notizen ohne große Lücken**: `notizKompakt()` in `app.js` macht beim
  Anzeigen (Karte, Fokus) aus mehreren Leerzeilen eine; gespeichert bleibt,
  was getippt wurde.
* **Abhaken mit Rückmeldung** (`hakeAbMitAnimation` in `app.js`, am Board und unter Heute): Haken, Zeile streicht sich durch und gleitet weg
  (320 ms), dann erst „Erledigt“. Nur beim Abhaken, nicht beim Öffnen; ein
  zweiter Tipp in der Zeit zählt nicht; mit „weniger Bewegung“ sofort.

- **Kopieren:** Der Kopier-Knopf an jeder offenen Karte nutzt `todoAlsText`, mit dem Rahmen des Themas, sonst dem des Bereichs, sonst nur das ToDo. Die Zeilen kommen aus `todoKopierZeilen` (gemeinsam mit `bereichAlsText`).
- **Kopier-Rahmen:** Texte davor und danach liegen in `prompt_vor` / `prompt_nach` an `lists` und `themen` (Fenster Bereich bzw. Thema). Nur Bereiche mit Rahmen haben den Knopf im Kopf und an jedem nicht leeren Thema.

### Ziehen und Ablegen

**Aus dem Bereich lösen** geht auf zwei Wegen: neben den Spalten loslassen oder auf der Ablage, die während des Zugs über dem Board erscheint (nur, wenn das ToDo in einem Bereich liegt). Beides landet in „Ohne Bereich“ (`loeseAusBereich()`). „Neben den Spalten“ hängt an der ganzen `.app`-Fläche, unter der kürzesten Spalte bliebe sonst kaum etwas zu treffen.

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

- Maus und Finger teilen sich `verschiebeToDo()`.
- ToDo mit der Maus auf einen Bereich der Seitenleiste ziehen verschiebt es dorthin, ohne Thema (Listener am Container `#dSeiteBereiche`). Am Finger geht das nicht.

### Bereiche und Themen

- **Fenster „Bereich“** (`bereichFenster` in `app.js`): Name, zwölf Farben oder keine, Kopier-Rahmen, „Bereich löschen“ mit Rückfrage. Öffnet sich mit einem Klick auf den Bereichsnamen und am ＋ der Zeile „Bereich“ in Neu und Bearbeiten. Beim Speichern schlägt es den Bereich frisch nach: Ein Abgleich im Hintergrund ersetzt die Objekte, sonst gingen Änderungen verloren.
- **Fenster „Thema“** (`themaFenster()`): Tipp auf den Themennamen; Pfeil und Zähler klappen. Es trägt die Klasse `bereich-fenster` und erbt daher Kopf, Blatt und Haken. Hat der Bereich einen Kopiertext für alle, zeigt es keine eigenen Felder.
- **Neues Thema:** `addThema(catId)` fragt über `themaNameFenster()` und gibt die neue ID oder `null` zurück.
- **Rundes ＋** im Kopf von Bereich und Thema öffnet Neu mit dieser Vorauswahl (`oeffneAnlegen({ bereich, thema })`).
- **Ein leeres Thema klappt nicht** (`leer` in `renderThemaGruppe()`): Zu und offen sähen gleich aus. Ein gemerktes „zu“ wird nur ignoriert, nicht gelöscht.

**Thema in einen anderen Bereich ziehen.** Ein Über-Thema lässt sich per
Drag komplett (mit allen ToDos) in einen anderen Bereich verschieben, nicht
nur innerhalb der eigenen Spalte umsortieren. Dabei müssen ToDos und Thema
gemeinsam ihre `categoryId` ändern (`verschiebeThema()` in `app.js`) — sonst
erkennt `PUT /api/todos` sie beim nächsten Speichern als verwaist (die
`categoryId` passt nicht mehr zum `thema_id`-Ziel) und setzt `thema_id`
still auf NULL, siehe Kommentar dort. Die gespeicherte Reihenfolge
(`themen.position`) zählt nur relativ innerhalb derselben `categoryId` —
Themen anderer Bereiche dazwischen im Array stören nicht.

### Unterpunkte

Eine Checkliste INNERHALB eines ToDos, eigene Tabelle `unterpunkte`
(`todo_id` → `todos.id`, echter Fremdschlüssel mit CASCADE — anders als
`todos.thema_id`, das bewusst ohne Fremdschlüssel auskommt, weil ein ToDo
ein verschwundenes Thema überleben soll; ein Unterpunkt ohne sein ToDo
ergibt dagegen keinen Sinn). Verwalten (anlegen/ändern/löschen) nur im
Bearbeiten-Dialog, Abhaken zusätzlich direkt auf der Karte — blendet sich
dort aus, sobald das ToDo selbst erledigt ist, wie die Notiz auch.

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

- **Unterpunkte im Bearbeiten-Fenster** sind `textarea` (rows=1) und wachsen wie
  die Notiz (`passeNotizHoeheAn(feld, true)` - zweiter Parameter = ohne 45%-Deckel,
  weil das Blatt selbst blaettert). Mehrzeilig, siehe unten.
- **Falle:** `schliesseBearbeiten` versteckt das Fenster,
  waehrend das Feld noch Fokus hat - ein verstecktes Feld feuert kein `change`.
  Deshalb uebernimmt `uebernimmUnterpunktTexte()` vor dem Verstecken alle Felder
  (auch bei Abbrechen/✕/Escape: Unterpunkte gelten ja sofort).
- **Mehrzeilig:** Enter macht ueberall
  eine neue Zeile, auch im Feld "Unterpunkt hinzufuegen" (Hendriks Wahl); der neue
  Punkt entsteht beim Verlassen des Felds (`change`) oder beim Schliessen des
  Fensters. Leer geraeumt und verlassen = Punkt geloescht. Neu gezeichnet wird
  per `setTimeout`, damit ein Klick in einen anderen Punkt dort ankommt
  (`zeichneBearbeitenUnterpunkte` stellt Fokus + Auswahl per `data-up-id` wieder
  her). Gruppe Unterpunkte steht direkt unter Titel/Notiz. Karte, Fenster und
  Fokus-Bildschirm: Haken an der ersten Zeile (`align-items: flex-start`),
  `white-space: pre-line` + `overflow-wrap: anywhere`. Kopier-Text rueckt
  Folgezeilen unter den Text ein.
- **An der Karte:** `baueUnterpunkteAnzeige` liefert `.unterpunkte-huelle` mit
  Knopf "☑ 1 von 4 ›"; aufgeklappt pro ToDo in localStorage `unterpunkteOffen`.
  Der Knopf ist ein `button` - Tipp-/Doppelklick-Bearbeiten lassen ihn aus.

### Termin heißt „bis“: Vorlauf unter Heute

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
(unter Heute und im Tag des Kalenders), alles über
`todosFuerTag()` in `kalender.js`, das auch die Zahl der zugeklappten
Tagesansicht liefert. Unverändert beim Termintag bleiben: Kalenderraster (Mathe
stünde sonst in acht Zellen), ein anderer gewählter Tag, Board, Push, Zahl am
App-Symbol und die WhatsApp-Morgenliste (sonst käme jeden Morgen dieselbe
Liste).

**Auch an der Karte steht „bis“.** „📅 heute“, „📅 bis morgen“, „📅 bis Di 10.11.“, „📅 überfällig
seit Mi 28.10.“, das Jahr nur, wenn es nicht dieses ist (`terminText()` in `app.js`). Erledigte nur „📅 10.11.“. Beim
Drüberfahren das ausgeschriebene Datum (`DATUM_LANG`). Verworfen: „noch X Tage“ auch an der Karte (B) - das steht
unter Heute, das Board bleibt ruhig.

### Notizfeld

Wächst mit dem Inhalt nach unten statt zu scrollen — im Anlege-Feld wie im
Bearbeiten-Dialog (`passeNotizHoeheAn()` in `app.js`). Drei Fallen stecken in
den paar Zeilen:

- **Erst `height:auto`, dann messen.** Ohne das kennt `scrollHeight` nur die
  bisherige, größere Höhe, und das Feld schrumpft beim Löschen nie wieder.
- **Rahmen dazurechnen.** `scrollHeight` zählt Inhalt + Innenabstand, aber
  nicht den Rahmen; bei `box-sizing: border-box` (gilt global) frisst der
  Rahmen sonst zwei Pixel vom Inhalt und die letzte Zeile bleibt angeschnitten.
- **Erst messen, wenn das Feld im Dokument hängt.** Vor dem Einblenden ist `scrollHeight` schlicht 0 und das Feld bliebe
  einzeilig.

Gedeckelt auf 45 % der Fensterhöhe, ab da scrollt es doch; sonst schöbe eine
sehr lange Notiz die Knopfzeile aus dem Bild. Der Deckel wird bei `resize` neu
gerechnet, sonst stimmt er nach dem Drehen des Handys nicht mehr. `resize` ist
im CSS auf `none`: ein von Hand gezogenes Feld würde beim nächsten Tastendruck
ohnehin überschrieben.

### Heute geschafft

`geschafft.js`, `#geschafftHeute`, nur auf PC und iPad am Ende von Heute (am Handy war es Hendrik zu viel). Zeigt je ToDo eine Zeile: heute abgehakt (`completedAt`), Unterpunkte abgehakt (`unterpunkte.erledigt_am`, gesetzt in `toggleUnterpunkt`, **nicht** beim Nachziehen durch das Haupt-Häkchen) oder heute Zeit gebucht. Der Block folgt dem gewählten Tag; für Zukunft und leere Tage gibt es ihn nicht. Er ist standardmäßig zugeklappt, nur die Bilanz steht da.

## Heute

Die Tagesansicht (`#tagOben`, gezeichnet von `zeichneTagOben` / `zeichneTagesliste` in `kalender.js`, Stil in `design-d.css`, dort als „Heute: Runde 19.12.2026“ bezeichnet) ist auf allen Geräten gleich aufgebaut. Darüber liegt der Wochenstreifen mit drei Tagen davor und danach.

**Reihenfolge:** Ganztägige Termine → Tagesplan → „Als Nächstes“ → Überfällig → ToDos → Gewohnheiten. Leere Abschnitte entfallen, ein leerer Tag zeigt nur „Heute frei“ bzw. „Frei“ (`schlank`). „Nichts fällig“ und „Nächstes ToDo“ waren eingebaut und sind wieder weg.

- **Ganztägige** stehen in einem eigenen Block (`baueGanztags`, „Tag x von y“), der Fortschritt ist eine Füllung in der Terminfarbe.
- **Tagesplan** ist die Zeitleiste der Termine mit Uhrzeit (`baueZeitleiste` / `fuelleZeitleiste` / `zlZeile`): je Termin ein Strich in seiner Farbe, nur der laufende ist hinterlegt. Zustände `zl-vorbei`, `zl-laeuft` („noch 30 Min“), `zl-naechster` („in 2 Std“), `zl-kommt`. Vergangene sind eingeklappt. Lücken ab `ZL_FREI_AB_MIN` (30) stehen als „1½ Std frei“ da. Andere Tage (`fremd`) zeigen dieselbe Leiste ohne Jetzt-Linie und Restzeit.
- **Minutentakt:** `aktualisiereZeitleisten` zeichnet alle 30 s und bei `visibilitychange` **nur** die `.zl`-Boxen neu, nicht den Tag. Offene Eingaben und Züge bleiben unberührt.
- **„Als Nächstes“** (`baueAlsNaechstes`) sucht bis zu 14 Tage weit und zeigt auch ToDos. Es ist überall eine schlichte Zeile ohne Karte und tritt zurück, solange heute noch ein Termin ansteht. Es sieht nur, was von Google geladen ist: am Monatsende kann der Folgemonat fehlen.
- **Überfällig** ist nur über die Schriftfarbe rot, ohne Balken oder Fläche. `faelligKapsel(iso, relativ)` schreibt „gestern“, „vor N Tagen“ (bis 6), danach das Datum. Verschieben geht einzeln oder mit „alle auf heute“.
- **Termine nur mit Google:** Ohne Verknüpfung gibt es den Abschnitt unter Heute nicht. In den Tagen des Kalenders bleibt er samt „Mit Google verbinden“ stehen.
- **Gewohnheiten nur am heutigen Tag** (`fokusOben(tag === heute, …)`): Der Haken schreibt immer auf heute, unter einem anderen Tag wäre er irreführend. Nachtragen geht über den Verlauf.
- **Abgehakte Gewohnheiten verschwinden** nach `FOK_BLEIBT_MS` (900 ms), damit die Liste nicht unter dem Finger springt; zurück geht es über „Rückgängig“ oder den Verlauf. Ist alles erledigt, bleibt nur die graue Überschrift „Heute alle Gewohnheiten erledigt“.

## Kalender

`kalender.js` lädt nach `app.js` und liest dessen Zustand direkt (`daten`, `listen`, `aktiveListe`), die Reihenfolge der `<script>`-Tags ist deshalb Pflicht. Umgekehrt ruft `render()` nur `window.kalenderNeuZeichnen?.()` auf.

- Der Kalender ist eine eigene Ansicht, nie neben der Liste. `setzePanel()` merkt sich beim **Wechsel** die Scrollposition der Liste (`listeScroll`), weil `display: none` sie wegwirft, und legt einen Verlaufseintrag an: Der Zurück-Knopf führt zur Liste, nicht aus der App.
- **Die Zurück-Taste schließt am Handy die oberste Ebene**, nicht gleich den Kalender. `schliesseObersteEbene()` teilt sich die Reihenfolge mit Escape. Der `popstate`-Handler setzt den abgeräumten Eintrag sofort wieder, so braucht keine Ebene einen eigenen.

**Monatswechsel wählt immer einen Tag** (`zeigeMonat`): im aktuellen Monat
heute, sonst den Ersten (Hendriks Wahl). Am Handy bleibt es bei „heute oder nichts“: neben
dem Raster steht dort keine Tagesliste.

**Falle:** das Sofort-Zeichnen aus dem Zwischenspeicher in
`ladeGoogle()` ruft über die Tagesansicht wieder `ladeGoogle()`. Deshalb steht `googleLaedt = true` VOR diesem Zeichnen, sonst ging dieselbe Anfrage
zweimal hinaus.

**Offline:** Nach einem Fehlschlag gilt der Monat als geladen (`googleGeladen`), ein `online`-Ereignis setzt das zurück. Bliebe er offen, riefe das Neuzeichnen sofort wieder `ladeGoogle()`: ein Kreis aus Anfrage und Zeichnen.

### Raster: Spuren, Balken, Farben

- **Randtage statt Leerzellen.** `fuelleRaster()` füllt die Zellen vor dem Ersten und
  nach dem Letzten mit den Tagen der Nachbarmonate (Klasse `nachbar`, `data-nachbar`
  = -1/+1). Es kommt keine Zeile dazu: ein Monat, der in vier Zeilen passt, bleibt
  bei vier. Die Randtage tragen Termine und ToDos wie jeder andere Tag, nur mit
  `opacity: .45` auf Zahl, Balken und ToDo-Liste (nicht auf der Zelle: Rahmen und
  Heute-Ring bleiben).
- **Spuren je Woche** zählen die Randtage mit: die Zeile über dem Monatswechsel
  steht in beiden Monaten da und muss gleich hoch sein. Mehrtägige Balken reißen an
  der Grenze Randtage/Monat ab und beginnen neu (`weiter-rechts`/`weiter-links`),
  sonst wäre der Teil über den Tagen des Monats auch blass.
- **Tipp auf einen Randtag** blättert in dessen Monat und wählt den Tag
  (`blaettere("monat", schritt, tag)` → `zeigeMonat(…, tag)`); am Handy öffnet sich dabei wie bei jedem Tipp das Tages-Blatt. Verworfen: Tag öffnen, Monat bleibt.

**Punkt = ToDo, Balken = Termin.** Die Unterscheidung läuft über die Form, nicht über den Farbton: Bereichsfarben und Google-Farben können sich gleichen. Farbige Ringe als Termin-Punkt waren gebaut und bei 6 px nicht zu erkennen.

**Durchgezogene Linie über mehrere Tage.** `termineNachTagen()` legt je Termin
UND Tag einen Eintrag an und vermerkt, ob der Termin links bzw. rechts
weitergeht; das Raster zieht den Balken dann mit negativen Rändern über die
Zellgrenze (3 px Innenabstand + 1 px Zellrand + 2 px Rasterlücke + 1 px + 3 px
= 10 px zwischen zwei Balken, also −5 px je Seite). Am Wochenrand endet die
Linie bewusst — Spalte 0 bekommt keinen linken, Spalte 6 keinen rechten
Anschluss, sonst zöge der Balken quer über den Zeilenumbruch.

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

**Jeder Balken trägt seinen Titel, auch der eintägige.** Hendriks Entscheidung nach einem Versuch ohne: Ein abgeschnittener Name sagt mehr als ein namenloser
Farbbalken: im Raster stand sonst nur „da ist was", ohne zu verraten, was.
`title` und `aria-label` sitzen zusätzlich am Balken und tragen den
vollständigen Namen.

**Nicht erneut vorschlagen**, den Titel an eine Mindestbreite oder eine
Mindestspanne zu hängen — beides war gebaut und ist bewusst gefallen.

**Falle: `1fr` waechst mit dem Inhalt.** Mit `repeat(7, 1fr)` zog der
ueberbreite Balken die Rasterspalten mit auf — ein Sieben-Tage-Balken war
837 px statt 320 breit und schob das ganze Raster aus dem Panel.
`repeat(7, minmax(0, 1fr))` nimmt den Spalten das automatische Mindestmass.

**Feste Spuren im Raster.** `baueSpurenplan()` gibt jedem Termin EINE Reihe,
die er über alle seine Tage behält; freie Reihen werden als unsichtbare
Platzhalter mitgezeichnet. Ohne feste Reihen risse die durchgezogene Linie auf, sobald an einem Tag ein Einzeltermin dazukommt. Sortiert wird nach **Länge
zuerst**: lange Termine belegen ihre Spur als Erste, an einem vollen Tag weicht
also eher ein Einzeltermin unter das „+". Wie viele eine Zelle zeichnet, entscheidet die WOCHE, nicht der Tag — sonst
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
eines fremden Kalenders. Wer so einen Kalender abonniert hat, schaltet ihn im Filter ab — sonst zeichnet er zusätzlich seine Balken.

**Farben.** Der Server liefert je Termin eine fertig aufgelöste Farbe: die
EIGENE Farbe des Termins (`colorId`, in Google pro Termin einstellbar) schlägt
die Farbe seines Kalenders. Die Palette dahinter (`/colors`) wird nur geholt,
wenn im Zeitraum überhaupt ein Termin eine eigene Farbe trägt — sonst wäre es
eine Google-Anfrage umsonst. Vor dem Einsetzen in einen `style`-Wert prüft
`farbWert()` gegen `#rrggbb`; alles andere wäre fremder Text in unserem CSS.

- **Kräftig oder dezent:** Ob ein Termin eine getönte Fläche hat oder nur farbige Schrift (`.kal-balken.serie`), entscheidet allein die Farbwahl im Filter („Kräftig“ / „Dezent“), auch bei Serien. Sie gilt je `colorId` bzw. Kalenderfarbe und nur auf diesem Gerät (`kalFarbenDezent`). Ohne Google-Verbindung fehlt die Gruppe.
- **Tönung:** im Hellen dunkle Schrift auf heller Terminfarbe, im Dunkeln weiße Schrift auf 62 % Terminfarbe. Mischung und Kontraste stehen im CSS bei `.kal-balken`.

- **Kalenderraster ab 1500 px Fensterbreite:** 12 px Schrift statt 10, Zeilen 19 px statt 15 (`--kal-schrift`, `--kal-zeile` in style.css). `zeileHoch()` in kalender.js liest `--kal-zeile` und rechnet damit, wie viele Eintraege in eine Zelle passen - Hoehe also nur im CSS aendern. Schmaler (PC-Fenster, iPad, Handy) bleibt es bei 10 px, weil sonst weniger Buchstaben in die Zelle passen.

- **Tagesliste** (`.kal-termin-zeile`): `baueTerminZeile` setzt `--termin-farbe`, darunter liegt eine zarte Fläche (hell 6 %, dunkel 10 %). Mehr war Hendrik zu viel Farbe.

Das Raster füllt die Höhe seines Behälters (`flex: 1 1 auto`, `grid-auto-rows: minmax(0, 1fr)`), die Zellen haben deshalb keine eigene Mindesthöhe. Der gewählte Tag trägt einen Ring (`box-shadow: inset`), keine Füllung, die Balken und Zahl schluckte.

**Welcher Tag angetippt wurde, entscheidet die Lage, nicht das Element** (`zelleUnter()`): Der Balken eines mehrtägigen Termins hängt an der Zelle seines ersten Tages und ragt über die folgenden hinaus. Ohne Koordinaten (Enter) gilt die Zelle des Elements.

### Tagesspalte und Tages-Blatt

`#kalTagPopup` zeigt den Inhalt des gewählten Tages wie unter Heute.

- **PC/iPad:** eine Spalte rechts ohne Schleier. Ab 1000 px Breite steht sie immer offen (`tagSpalteFest()`, `TAGSPALTE_FEST_AB`), ohne ✕; Escape schließt den Kalender samt Spalte. Darunter öffnet sie ein Klick auf einen Tag, und solange sie offen ist, weicht die Seitenleiste, weil Seitenleiste, Kalender und Spalte nicht nebeneinander passen. `ebeneOffen()` zählt die Spalte nicht als sperrend, Mausrad und Pfeiltasten blättern weiter.
- **Handy:** ein Blatt von unten. Kopf hochziehen = groß, herunterziehen oder derselbe Tag noch einmal = zu, seitlich wischen = Nachbartag. `setzeBlatt()` schiebt das Raster mit `translate` (nicht `transform`, das gehört dem Monatswisch) so weit hoch, dass die gewählte Woche sichtbar bleibt. Das ＋ der Leiste legt für den gewählten Tag an.
- Das Panel endet am Handy an der gemessenen Oberkante der Leiste (`setzeLeistenPlatz()`), sonst ist die letzte Woche abgeschnitten.

### Kopf, Monatswahl, Filter

**Monat/Jahr ist ein Drehrad**: zwei Walzen nebeneinander,
Monat links, Jahr rechts.

**Gedreht wird zuerst nur in einem Entwurf** (`wahlJahr` / `wahlMonat`), erst der Haken trägt ihn in den Kalender; ✕, Escape und ein Tipp daneben
verwerfen. Sofortiges Übernehmen war ausprobiert: Der Kalender sprang bei jedem Vorbeidrehen mit.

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

- Das Rad meldet sich bei jedem Scroll-Ereignis. Nach einem Tipp auf einen Wert bleibt der markiert, bis das Rad dort ist.
- Am PC hängt die Monatswahl unter dem Monatsnamen (`setzeWahlPosition()` setzt `--wahl-x` / `--wahl-y`), am Handy ist sie ein Blatt.
- ‹ › Trichter Heute stehen am PC/iPad direkt hinter dem Monatsnamen. Der hat dort eine feste Mindestbreite, damit die Pfeile beim Blättern nicht wandern. „Heute“ erscheint nur, wenn man woanders ist.
- **Falle:** `.kal-monat.offen` ist gleich stark wie die Handy-Regel und steht später. Der Handy-Block braucht deshalb eigens `.kal-monat.offen, .kal-monat:hover { flex: 1 1 auto }`.
- **Filter** (Trichter, `#kalFilterBlatt`): eine Zeile je ToDo-Liste und Google-Kalender, dazu die KW-Spalte (Schlüssel `kw`; aus = Klasse `.ohne-kw`) und die Farbwahl. Zwei localStorage-Mengen: `kalQuellenAus` (abgewählt) und `kalQuellenBekannt` (je gesehen). Ein neu auftauchender Kalender startet ausgeschaltet, außer dem Hauptkalender. Eine eigene Entscheidung wird davon nie überschrieben.

### Blättern und Wischen

**Karussell** (`blaettere()`, `gleite()`): Das Raster ist ein Streifen aus drei Monaten (`#kalRasterBahn`, die Mitte ist `#kalRaster`). Beim Wischen folgt er dem Finger 1:1, beim Loslassen gleitet er zum Nachbarn (ab 22 % der Breite oder mit einem Schubs) oder zurück. Erst **nach** dem Gleiten wird neu gezeichnet, und der Streifen springt im selben Zug auf null. Die Tage am Handy gleiten genauso.

- **Mausrad** über Kopf und Raster (`#kalOben`, nicht über der Tagesliste, nicht über
  dem Quellen-Menü, nicht mit Strg): nach unten = nächster Monat. Aufsummiert bis
  `RAD_SCHWELLE` (50 px; ein Rasten sind ~100), danach `RAD_SPERRE` (380 ms) Ruhe,
  damit das Trackpad mit seiner Trägheit nicht fünf Monate auf einmal blättert.
- **Pfeil links/rechts** blättert den Monat, außer in Eingabefeldern, mit Modifikator oder wenn irgendein Fenster offen ist
  (`ebeneOffen()`, dieselben Ebenen wie `darfGeste()`).

- **Auf `transitionend` ist kein Verlass**, es bleibt aus, wenn der Streifen schon am Ziel steht, bei reduzierter Bewegung oder in einem Tab, der nicht zeichnet. `gleite()` hat deshalb einen Zeitgeber als Netz, und `gleitEnde` schließt eine laufende Bewegung sofort ab, sobald ein neuer Finger aufsetzt.
- **Die Nachbarmonate brauchen ihre Termine schon beim Hereingleiten.** Der Google-Abruf deckt deshalb Vor-, angezeigten und Folgemonat ab (`zeitraumDesMonats()`).
- Die Lücken zwischen den Nachbarn stehen doppelt: in `style.css` (`[data-schritt]`) und als `RASTER_LUECKE` / `KARTEN_LUECKE` in `kalender.js`. Laufen sie auseinander, gleitet der Streifen zu weit oder zu kurz.
- **Gesten sind nach Bereich aufgeteilt** (`gestenZone()`): über dem Raster der Monat, über dem Tag der Tag, sonst schließt der Wisch den Kalender. In Eingabefeldern greift keine Geste.
- **Nach einem Wisch schiebt der Browser noch einen `click` nach**, und der trifft die Zelle, über der der Finger endet. `klickSchlucken` riegelt ab, sobald aus der Berührung ein Wisch geworden ist, und löst sich beim nächsten `touchstart`.
- Ein Tageswechsel hängt nur die Klasse `gewaehlt` um (`aktualisiereAuswahl()`). Ein Neubau des Rasters nähme der Zelle unter der Maus ihr `:hover`.

### Termin-Fenster

`formularFelder.modus` sagt, was geht: `ansicht` (bestehender Termin mit Schreibrecht), `lesen` (ohne Schreibrecht), `bearbeiten`, `neu`.

- **Ansicht** (`baueTerminAnsicht()`): Titel und Zeiten als Text, Ort, Wiederholung und Notiz nur, wenn es sie gibt. Oben rechts Teilen und Stift. Ein Tipp auf einen Wert (`antippbar`) wechselt ins Bearbeiten und gleich in das Feld; Links bleiben Links.
- **Bearbeiten:** oben ✕, Papierkorb und Haken. ✕ und Escape verwerfen.
- **Wechsel auf einen anderen Termin sichert im Hintergrund** (`sichereOffenenTermin`). Ein geänderter Serientermin fragt vorher nach dem Umfang, am geänderten Termin; „Abbrechen“ bleibt dort, Serien werden nie still gesichert.
- **Farbe:** ein Menü unter dem Farbpunkt (`.kal-farbwahl`). Es schließt sich in der Einfangphase, damit ein Tipp daneben nicht das ganze Fenster schließt.
- Kalenderkonto, Erinnerung, Videokonferenz, Anhang und Teilnehmer sind bewusst weggelassen.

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

**Formularwerte liegen in `formularFelder`, nicht im DOM.** Das Fenster baut sich bei jeder Änderung neu auf; ein halb ausgefülltes Formular wäre sonst weg.
Gleiche Überlegung wie bei `anlegenText`.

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

**Teilen als Kalenderdatei** (`baueIcs(f, id)` / `teileTermin(f)`): Am Handy und iPad öffnet `navigator.share({files})` das Teilen-Blatt, am PC lädt es die Datei herunter. Geteilt wird ein einzelner Termin ohne Wiederholungsregel. Ganztägig ist `DTEND` der Tag **nach** dem Ende, Zeilen werden nach 74 Oktetten gefaltet, in der Datei steht kein Hinweis auf „IT Wolf“. `share` muss direkt im Klick laufen (kein `await` davor), sonst verweigert iOS es.

### Wiederholung und Serien

**Wiederholung** ist eine eigene Seite im selben Dialog (`seite:
"wiederholung"`), mit „‹“ zurück: Nicht wiederholen · Jeden [n] Tag / Woche /
Monat / Jahr (ab 2: „Alle 2 Wochen“) und darunter die Laufzeit: für immer,
bestimmte Anzahl oder bis Datum. Woche heißt Wochentag des Beginns, Monat
derselbe Tag im Monat — eine Wochentags-Auswahl gibt es nicht. Die Seite baut sich nicht neu, solange sie offen
ist, sonst verlöre eine Zahl nach jeder Ziffer den Fokus.

Die App baut die RRULE selbst (`baueRegel()`); `UNTIL` ist bei ganztägigen ein
Datum, sonst der UTC-Zeitpunkt am Ende des gewählten Tages in Ortszeit.
Umgekehrt liest `regelAlsWiederholung()` die Regel einer Serie. Was sie nicht
abbilden kann (etwa „jeden 3. Mittwoch“, mehrere Wochentage), heißt „Eigene
Regel aus Google“ und **bleibt unangetastet**, solange man die Wiederholung
nicht anfasst. Google liefert die Regel bei aufgelösten Einzelterminen nicht
mit — das Formular holt sie beim Öffnen über `GET /api/google/termin?serie=`,
bis dahin ist die Zeile gesperrt („Wird geladen …“).

**Serientermin ändern oder löschen — drei Wege** (wie bei Google), abgefragt über `frage()` / `frageUmfang()`:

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

## Google Kalender

Verknüpftes Google-Konto je Nutzer, liest und schreibt **nur den Hauptkalender** (`calendar.calendarlist.readonly` und `calendar.events.owned`). Die Termine erscheinen im Kalender-Panel neben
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

**Der Verbinden-Knopf steht an zwei Stellen**: in den
Einstellungen (`#googleVerbinden`, app.js) und direkt im Tag - unter „Kein Google-Kalender verbunden." im Tag des Kalenders (`baueGoogleVerbinden()` in `kalender.js`, `.kal-google-verbinden`).
Beide tun dasselbe (`location.href = "/api/google/start"`). Der im Tag erscheint nur,
wenn `googleZustand.moeglich` stimmt (Zugangsdaten im Pages-Projekt hinterlegt,
sonst liefe er in einen Fehler) und nur im bedienbaren Tag, nicht in den Nachbartagen. Lokal führt er mit der Test-Client-ID zu Googles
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

**Verifizierung bei Google (Antrag eingereicht am 21.12.2026).** Grund: Die App hat mehrere Konten, und die Warnung zeigt die Adresse des Betreibers. Live dafür: die
Datenschutzerklärung `datenschutz.html` (Adresse `/datenschutz`, deutsch mit englischer
Zusammenfassung und dem Limited-Use-Satz), der Link dorthin auf der Anmeldemaske
(`.lock-fuss`) und ganz unten in den Einstellungen (`.ein-rechtsfuss`), und die
**schmalere Berechtigung**:
`calendar.calendarlist.readonly` statt `calendar.readonly` (Kalenderliste und Farbpalette), dazu `calendar.events.owned` für Termine (siehe „Scope verengt“). Die Schritte für Hendrik, die
englischen Begründungen und das Video-Drehbuch stehen in `ToDo/Google-Verifizierung.md`
(außerhalb des Repos, weil `web/` komplett öffentlich ausgeliefert wird). Kein Impressum:
Hendrik will seine Anschrift nicht veröffentlichen.
**Teilweise erteilte Berechtigungen:** Googles Dialog hat ein Häkchen je Berechtigung, bei nicht
verifizierten Apps stehen sie zunächst alle leer. `callback.js` prüft deshalb mit `kalenderRechteVollstaendig()`,
ob Kalenderliste UND Termine erteilt wurden; sonst wird nichts gespeichert, der Zugriff bei Google gleich
widerrufen und die App zeigt `?google=unvollstaendig`. Google verlangt diesen Umgang mit Teil-Zustimmung.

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

**Nur der Hauptkalender.** `termine.js` filtert die Kalenderliste auf `primary`. Über diesen Schalter statt über Namensmuster: Eine Erkennung an der Beschriftung bräche, sobald ein abonnierter Kalender anders heißt.

**Name statt E-Mail-Adresse.** Google gibt für den Hauptkalender die
E-Mail-Adresse als Bezeichnung heraus, einen Anzeigenamen liefert die
Kalender-Schnittstelle nicht mit. `kalenderName()` setzt deshalb den Namen aus
dem ToDo-Konto (`eigenerName`) ein. Der echte Google-Anzeigename bräuchte die
zusätzliche `profile`-Berechtigung und ein erneutes Verknüpfen — bewusst nicht
gemacht. In den Einstellungen steht weiterhin die Adresse („verbunden als …"),
dort beantwortet sie die Frage, WELCHES Konto hängt dran.

**Termine.** `/api/google/termine?von=&bis=&kalender=` liefert immer die
Kalenderliste (für den Filter) und die Termine der angefragten Kalender;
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

**Der letzte Terminstand liegt im Browser** (`kalTermineSpeicher`). Beim Öffnen wird der gemerkte Stand **sofort** gezeichnet und
die Anfrage an Google ersetzt ihn still; sonst spränge das Raster, sobald die Termine eintreffen. Der Preis, bewusst in Kauf genommen:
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

**Das Raster fällt beim Nachladen nicht flach zusammen.** `spurenVorher`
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

Google-Termine zählen **nicht** in den Überfällig-Abschnitt und nicht in die
App-Icon-Badge — das sind keine Aufgaben. Beschreibungen kommen teils als HTML
und werden entschärft (Tags raus) und als reiner Text gesetzt.

**Schreiben in Google.** `functions/api/google/termin.js` legt an (POST),
ändert (PUT) und löscht (DELETE) — immer im Hauptkalender. Das Formular deckt
Titel, ganztägig/Uhrzeit, Start- und Enddatum (auch mehrtägig), Farbe aus
Googles Palette, Ort, Notiz und die Wiederholung ab. Richtung Google geht ein **PATCH**, kein PUT:
was das Formular nicht kennt (Gäste, Erinnerungen), bleibt damit stehen
statt still gelöscht zu werden. Drei Eigenheiten stecken in `terminRumpf()`:
ganztägig braucht `{date}` mit dem Ende als erstem Tag DANACH, terminiert
`{dateTime}` samt Zeitzone (die schickt der Browser mit). Drittens führt PATCH `start`/`end` bei Google zusammen, statt sie zu ersetzen; beim Umstellen ganztägig ↔ Uhrzeit bliebe das alte Feld stehen („Invalid start time“). `terminRumpf(felder, true)` setzt für PATCH das jeweils andere
Feld auf `null` (bei Uhrzeit `date`, bei ganztägig `dateTime` und
`timeZone`); so löscht Google es. Gilt für alle PATCH-Wege in `aendere()` (`serien.js`: Einzeltermin, „dieser“, „alle“). POST
bleibt ohne die `null`-Felder. Die Beschreibung
wird beim LESEN großzügig gekappt (8000 Zeichen), nicht knapp — sie geht beim
Bearbeiten wieder zurück an Google, und was hier fehlte, wäre dort weg. `google_konten.scopes` hält fest, was Google tatsächlich erteilt hat (der Nutzer kann im Dialog
einzelne Häkchen abwählen — angefragt ist nicht gleich erteilt), und
`darfSchreiben()` entscheidet daran. Der Weg zum Schreibrecht ist einmal
trennen und neu verbinden.

**Scope verengt (21.12.2026).** Für die Google-Verifizierung `calendar.events` → `calendar.events.owned`:
die App liest ohnehin nur den Hauptkalender (`termine.js`), und Google fragt nach dem engsten Scope. Alte
Verknüpfungen mit `calendar.events` (Obermenge) laufen weiter, `darfSchreiben()` und
`kalenderRechteVollstaendig()` akzeptieren beide (`SCOPE_SCHREIBEN_ALT`), Vergleich auf ganze Wörter, weil
`calendar.events` als Text auch in `calendar.events.owned.readonly` steckt. Datenschutzseite mit angepasst.

**Trennen fragt nach.** Der Knopf liegt direkt unter dem Verbunden-Text, und
der Weg zurück führt durch den ganzen Google-Zustimmungsdialog, deshalb die Rückfrage.

**Falle beim lokalen Testen mit einem Schein-Google-Konto:** Eine von Hand in
`google_konten` eingetragene Zeile überlebt das Öffnen der App nicht. Der
Kalender fragt sofort bei Google an, Google lehnt das Schein-Token ab (401),
und der Endpunkt löscht die Zeile wie vorgesehen („getrennt“). Anfragen zum Prüfen der Eingaben deshalb von `/robots.txt` aus schicken.

- **Blase nach dem Rueckweg von Google** (`start.js`, Ende): Text je nach Ergebnis. Verbunden: "Deinen Google-Kalender findest du kuenftig in den Einstellungen." Nicht verbunden (abgebrochen): "Verbinden kannst du Google jederzeit in den Einstellungen." Die Startkarte-Regel bleibt: nach dem Antippen ist der Eintrag weg, auch bei Abbruch.

## Gewohnheiten

Die frühere Fokus-App (`fokus.it-wolf.org`) ist im Oktober 2026 hier aufgegangen und seit dem 21.11.2026 abgebaut. Die Daten lagen schon immer in derselben D1 (`schema-fokus.sql`).

**Wo was liegt:**

| Teil | Datei |
|---|---|
| Daten, Regel-Spiegel, Offline-Warteschlange, einziger Schreibweg fuer Tage (`gewSchreibeTag`) | `gewohnheiten-daten.js` |
| Gewohnheiten unter Heute | `fokus.js` |
| Fenster "Gewohnheiten" (Verlauf, Statistik) und die Gewohnheiten-Liste in den Einstellungen | `gewohnheiten.js` |
| Dialoge anlegen/bearbeiten und Tag nachtragen, Einstellungsabschnitte | `gewohnheiten-dialoge.js` |
| Endpunkte | `functions/api/gewohnheiten/*`, `functions/api/fokus/*` (nur noch die Zaehlweise der Flamme) |
| Regeln (Status, Flamme, heute dran/ruht/offen) | `functions/_lib/tag.js`, `heute.js`, `fokus.js` |
| Zeiterfassung | `zeiterfassung.js`, eigenes Kapitel "Zeiterfassung" |
| Abend-Erinnerung | `functions/_lib/erinnerung.js` (siehe "Benachrichtigungen") |

Die Skripte laden in dieser Reihenfolge: `app.js`, `kalender.js`,
`gewohnheiten-daten.js`, `fokus.js`, `gewohnheiten.js`,
`gewohnheiten-dialoge.js`, `zeiterfassung.js`. Alle Namen dort auf oberster Ebene beginnen mit
`gew`, alle CSS-Klassen mit `gw-`. Wer sich
aendert, meldet es ueber `gewMeldeAenderung()`; Heute und Fenster hoeren zu (`gewBeiAenderung`) und zeichnen sich neu.

**Jedes Konto bekommt Gewohnheiten und Zeiterfassung** (Hendriks Entscheidung,
gefragt). Die Endpunkte pruefen `todo_zugang` ueber `_lib/zugang.js` wie alles
hier. Solange es keine Gewohnheit gibt (`aktive: 0`), entfaellt der Abschnitt unter Heute.

- **Falle beim Exportieren nach `window`:** Eine Funktionsdeklaration auf oberster Ebene eines klassischen Skripts **ist** schon `window.<name>`. Wer `window.gewIstOffen = () => gewIstOffen() || …` schreibt, überschreibt die Funktion selbst, sie ruft sich endlos auf. Deshalb heißt der kombinierte Test für `kalender.js` `window.gewEinFensterOffen`.

Die Zaehlweise gilt pro KONTO (`fokus_einstellungen`). `GET /api/fokus` liefert sie in `einstellungen`, `PUT
/api/fokus/einstellungen` setzt sie. Die Spalte `arbeit_min` (Standarddauer des
alten Countdowns) steht noch in der Tabelle und wird nicht mehr gelesen.

Die Heute-Liste kommt **fertig gerechnet**
(`GET /api/gewohnheiten/heute`): die Oberflaeche entscheidet nichts selbst.
Das Fenster braucht dagegen den ganzen Bestand (`GET /api/gewohnheiten`) und
rechnet Kalenderfarben mit den Spiegeln in `gewohnheiten-daten.js`
(`gewStatusVon`, `gewStillerTagZaehlt`, ...). Aendert sich eine Regel in
`_lib/tag.js` oder `heute.js`, muss sie dort mit.

**Wiederoeffnen hat ein Rueckgaengig** (Snackbar): aus
"50 von 60" wird beim Tipp auf den Haken eine 0, ohne Rueckfrage.

Nach jedem Haken wird **zweimal** aktualisiert: sofort aus der Antwort von
`log` (Menge, Ziel, Zustand, Flamme stehen dort drin) und gleich danach die
ganze Liste frisch. Das zweite ist nötig, weil sich das Drumherum ändern kann —
die Tagesbilanz, und bei „X Mal die Woche" verschwindet die Gewohnheit mit dem
erreichten Ziel ganz aus der Liste.

**Offline geht Abhaken trotzdem**: der Haken landet in einer Warteschlange im localStorage
(`gew_warteschlange`, ein Eintrag je Gewohnheit und Tag), die Karte springt
sofort um und traegt "↻ nicht gespeichert". Nachgeliefert wird bei `online`,
beim Zurueckkehren in die App und nach dem Start. Die Heute-Liste des letzten
Ladens liegt unter `gew_heute` (gilt nur am selben Tag), der Bestand des
Fensters unter `gew_stand`; beides faellt beim Abmelden weg (`gewVergiss`).
Flamme und "x von 3 diese Woche" stimmen erst nach dem Nachliefern wieder.
Anlegen, Bearbeiten und die Zeiterfassung brauchen Netz - bei der Uhr mit
Absicht: sie rechnet aus dem Startzeitpunkt des Servers, nachgereicht waere der
Eintrag gelogen.

### Verlauf und Nachtragen

- **Tipp auf die Karte** (`.fok-gew-haupt` in `fokus.js`) öffnet „Gewohnheiten“ auf dem Verlauf genau dieser Gewohnheit (`gewFensterOeffnen("verlauf", g.id)`). Bearbeiten läuft über den Stift neben ihrem Namen dort. Einen sichtbaren Knopf je Karte will Hendrik nicht.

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

- **Alle Gewohnheiten untereinander:** `gewZeichneVerlauf` baut je aktiver Gewohnheit einen Block (`gewZeichneBlock`), Reihenfolge wie in den Einstellungen. Das ist Hendriks Wahl statt Umschalt-Pillen oder Wochen-Tabelle.

- **Ein Monat für alle.** `gewVerlauf.monat` gilt für jeden Kalender; Pfeile und
  Wischen (die Gesten horchen auf der ganzen Liste) blättern alle zugleich. Der
  Monatskopf klebt beim Scrollen oben (`position: sticky`, `top` gleicht das
  Polster von `.gw-blaettern` aus, Hintergrund `--row`, sonst schienen die Tage
  durch).
- **Sprung zur Gewohnheit:** Der Tipp auf einen Namen unter „heute“ übergibt ihre
  ID (`gewFensterOeffnen("verlauf", id)` → `gewVerlauf.springeZu`), und
  `gewSpringeZuBlock` scrollt ihren Kalender knapp unter den Monatskopf. Das Ziel
  wird nach dem Öffnen gelöscht, damit das Neuzeichnen nach einem Haken nicht
  wegspringt.
- **Legende und Hinweis** fassen alle Kalender zusammen: „teilweise“, sobald es
  eine Mindestens-Menge gibt, „überschritten“ bei einer Obergrenze, „nicht
  geplant“, wenn irgendein Kalender so einen Tag im Monat hat.

### Anlegen, Bearbeiten, Sortieren

- `#gewTyp` (Abhaken | Mit Zielmenge), `#gewRichtung` (Mindestens | Höchstens) und `#gewRhythmus` (Täglich | Feste Wochentage | X Mal die Woche) sind Schieber mit Linse aus `schalter.js`. Hat die Gewohnheit schon Einträge, sind Knöpfe gesperrt; `schalter.js` startet dann auch kein Ziehen.
- **Sortieren** in den Einstellungen am Griff (`.gw-griff`, Pointer-Events) oder mit den Pfeiltasten am fokussierten Griff; `PUT /api/gewohnheiten/reihenfolge` bekommt alle IDs. Der Schritt beim Ziehen ist der **Zeilenabstand** (`r[1].top - r[0].top`), nicht die Zeilenhöhe.
- „Tag nachtragen“ (`#gewTagDialog`) liegt über dem Verlauf; Escape schließt erst den Tag, dann den Verlauf (`gewSchliesseOberste`).

## Zeiterfassung

Hendriks Auftrag: „Zeit auf ein ToDo buchen, das heißt, ich drücke oben die Stoppuhr und kann ein ToDo auswählen, woran ich arbeite.“ Code: `zeiterfassung.js` (Präfix `zt`/`zt-`), `functions/_lib/zeit.js` und `functions/api/zeit/*`, Tabelle `zeiteintraege` (`schema-fokus.sql`).

**Hendriks Entscheidungen:**

- **Zweck: alles** - Dauer einzelner Aufgaben, Summe pro Liste/Bereich, fokussiert
  bleiben, Nachweis. Dazu sein Satz: „Die Zeit ist eine Ergänzung, sollte nicht auf
  den ersten Blick zu sehen sein, sonst wird das überladen." Deshalb steht **an den
  ToDo-Karten keine Zeit**, und der Einstieg ist **nur der Knopf ⏱**.

- **Stoppuhr, zählt hoch.** Kein Countdown.

- **ToDo optional** („Ohne ToDo starten").

- **Jeder Eintrag hat echte Von-bis-Zeiten.** „Pause“ im Fokus-Bildschirm beendet den Eintrag, „Weiter“ ist ein neuer.

- **Bearbeiten, löschen, nachtragen** - alles erlaubt.
- **Deckel bei 4 h + Hinweis**, falls man das Stoppen vergisst.
- **Statistik gruppiert und aufklappbar**: Liste › Bereich › ToDo, darunter die
  Einträge; **CSV-Export**; **Serien-ToDos zusammen**.
- **Abhaken stoppt die Uhr**, wenn sie auf genau diesem ToDo läuft.

**Weitere Festlegungen:** Einträge unter 10 Sekunden werden verworfen (`MIN_SEK`, Fehlgriff); die Zeit ist persönlich, auch bei geteilten Listen; Woche ab Montag mit KW, Monat, Jahr.

- **Umhängen bei laufender Uhr fragt nach**: stand die Uhr schon
  auf einem ToDo und er wählt im Dropdown ein anderes (oder „Ohne ToDo"), kommt
  vorher `bestaetigen()` („Zeit umbuchen?", die bisherige Dauer, von › auf). So bleibt das Korrigieren eines Fehlgriffs möglich. **Ohne ToDo bis dahin bleibt
  sofort**, so war es gewollt („dann wird von Beginn an die Zeit darauf
  gebucht"). `bestaetigen()` hat dafür die Option `neutral: true` (blauer statt
  roter Knopf).

**Uhr auf ein ToDo ziehen:** Am Rechner zieht man ⏱ auf eine Karte oder eine ToDo-Zeile unter Heute, und die Uhr läuft darauf.

- **Läuft die Uhr schon, wird neu gestartet**, nicht umgebucht: die bisherige
  Zeit bleibt beim alten ToDo („42 Min auf „Mathe“ gebucht, Uhr läuft auf
  „Englisch““). Geht über `/start`, das eine laufende Uhr ohnehin beendet und
  bucht (unter 10 s verworfen). Gleiches ToDo noch einmal: nur „läuft schon“.
- **Nur Ziehen**, kein ⏱ an den Karten (auch nicht beim Drüberfahren).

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
| `GET /api/zeit?heute=` | laufende Uhr, heute fertig Gebuchtes, gekappte Einträge (Hinweis). |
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

### Zeit-Fenster und Statistik

- **Auswahl des ToDos als eigene Seite** (`ztDropdown`): Im Fenster steht nur eine Zeile mit dem gewählten ToDo, ein Tipp legt die Seite (`.zt-seite`) in den Kasten, der dann `.zt-seite-offen` trägt. Gegliedert nach Bereich und Thema, Haken am gewählten, zurück mit „‹ Zurück“ oder Escape.

- **Heute gebucht:** eine Zeile mit der Summe (`#ztHeuteKopf`), ein Tipp klappt die
  Einträge mit `datum` = heute auf (neueste zuerst, Stift öffnet `#ztDialog`). Jedes
  Öffnen des Fensters startet zu. Die laufende Uhr zählt nicht mit.
- **Neu gezeichnet** bei jedem `render()` der App (`window.zeitNeuZeichnen`), damit
  ein umbenanntes oder erledigtes ToDo sofort stimmt; geladen beim Öffnen, nach
  jeder Aktion und beim Zurückkehren in den Tab.
- **Abhaken:** `toggleDone` in `app.js` ruft `window.zeitBeiAbhaken(id)`.
- **Schließen von innen nach außen** (offenes Dropdown, Dialog, Statistik, Fenster): Escape in der
  Einfangphase, Zurück-Taste über `window.zeitSchliesseOberste` in
  `schliesseObersteEbene` (kalender.js). Solange eines offen ist, keine
  Rand-Wischgeste (`window.zeitFensterOffen` in `darfGeste`).
- **Reihenfolge im DOM:** `#timerPopup`, `#zeitFenster`, `#ztDialog` - der Dialog
  muss hinter beiden stehen, er wird aus beiden geöffnet und legt sich bei
  gleichem z-index nur über das, was vor ihm steht.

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

### Fokus-Bildschirm

- **Pause / Weiter** (`zfPauseOderWeiter`): Die große Uhr zählt die Sitzung durch. `zfSitzung` (localStorage `zeitFokusSitzung`) merkt sich ToDo, Summe der Abschnitte davor und die ID des laufenden Abschnitts. `zfSitzungAbgleichen` verwirft sie, sobald ein anderes ToDo oder ein fremder Abschnitt läuft. Ausblenden in der Pause beendet die Sitzung.
- **Erledigt** fragt bei offenen Unterpunkten: nur die Uhr stoppen oder alles erledigen. Dafür kann `bestaetigen` einen eigenen zweiten Knopf (`abText`), der „ab“ liefert.
- Notiz und Unterpunkte stehen in `#zfRechts`, ab 1000 px rechts neben der Uhr, sonst darunter. Solange der Bildschirm offen ist, scrollt die Seite dahinter nicht.
- **„Heute gebucht“** unter der Uhr (`#zfZusatz`) ist die Summe von `ztHeute` ohne die laufende Uhr. „Gestartet 14:02“ fehlt bewusst: Nach Pause/Weiter wäre es der Start des letzten Abschnitts, nicht der Sitzung.
- `zfSitzung` ist `var`, weil `ztZeichneKnoepfe` weiter oben im Skript laufen kann.

## Fenster

### Kopf, Haken, Rückfragen

- **Kopf** (`blattKopf()` in `app.js`): links ✕, rechts höchstens zwei Knöpfe, der wichtigste ist der blaue Haken (`.d-speichern`). Kein „Speichern“, „Anlegen“ oder „Fertig“ als Text (Hendrik). `text` in `blattKopf({pille})` ist nur der Name für Vorleser und Tooltip, nicht per `textContent` überschreiben.
- **Der Haken ist grau, solange es nichts zu sichern gibt.** Ein neues Fenster setzt entweder selbst `disabled` oder trägt sich in `hakenGrau()` (`blatt.js`) ein.
- Kopf-Knöpfe im HTML tragen `data-klickt="<id>"` und lösen den eigentlichen Knopf aus: eine Logik je Aktion. `click()` auf einen gesperrten Knopf tut nichts.
- **Papierkorb** (`.kopf-korb`) im Kopf, immer mit Rückfrage. „Archivieren“ bei Gewohnheiten bleibt ein Link, dabei geht nichts verloren.
- **✕ und Escape verwerfen, der Haken und ein Klick daneben speichern** (ToDo und Termin). Bei Bereich, Thema, Gewohnheit und Zeit-Eintrag ist der Klick daneben Abbrechen.

### PC und iPad: Fenster rechts

- Alle Bearbeiten-Fenster stehen rechts, 400 px breit, und **schieben** den Inhalt ab 700 px. Der Mechanismus ist reines CSS (Block „Seitenfenster rechts schieben den Inhalt“ in `design-d.css`): Das Überlagerungs-Element bekommt `pointer-events: none`, `body` bzw. `.kalender` bekommen per `:has(…)` Platz. Unter 1000 px weicht solange die Seitenleiste.
- **Ausnahme:** Über dem Fokus-Bildschirm bleibt das rechte Fenster eine Unterfrage mit Schleier, nichts schiebt.
- **Klick daneben:** Wegen `pointer-events: none` kommt er nicht mehr am Schleier an. `klickDraussenSchliesst(fenster, zu)` in `app.js` bzw. eigene Fänger in `bearbeiten.js`, `kalender.js` und `anlegen.js` horchen deshalb in der Einfangphase am Dokument. Sie zählen nur, wenn schon das **Drücken** draußen begann, und halten still, solange ein `.eingabe-popup` darüberliegt.
- Kleine Fenster aus der App tragen `seiten-fenster`. Kurze Rückfragen bleiben mittig, außer sie kommen aus den Einstellungen (`nebenEinstellungen()`).

**Detailfenster** (`#bearbeitenPopup.d-detail`, `bearbeiten.js`):

- `detailGeaendert` merkt offene Änderungen, gespeichert wird gesammelt; der Wechsel auf ein anderes ToDo speichert. Unterpunkte gelten sofort.
- `editingId` bleibt hier `null`, sonst sperrte `touchend` jeden weiteren Tipp und das Nachladen vom Server.
- `bearbeitenRender()` wartet, solange ein Zeiger gedrückt ist: Verliert das Titelfeld beim Klick auf ein anderes ToDo den Fokus, baute `render()` die Liste neu, **bevor** die Maus losgelassen ist, und der Klick fände seine Karte nicht.
- `window.bearbeitenNachRender` markiert die Zeile (`.d-gewaehlt`), holt Änderungen von anderswo ins Fenster (nie unter einem Feld mit Fokus oder bei offenen Änderungen) und schließt es, wenn das ToDo weg ist.

### Handy: Blätter (`blatt.js`)

- Termin, ToDo, Neu, Bereich, Thema, Gewohnheit, Zeit-Eintrag und Konto öffnen am Handy als Blatt mit drei Stufen (Mitte, oben, zu); mit Tastatur
  immer oben. Wegwischen wirkt wie ✕, bei Änderungen mit Rückfrage.
- Es ist immer nur ein Blatt sichtbar; der Haken ist grau, solange nichts zu
  sichern ist.
- iOS-Fallen: Fokus abgeben, **bevor** ein Feld aus der Seite verschwindet;
  beim Wechsel ToDo | Termin den Fokus direkt weitergeben; nichts
  fokussieren, während das Blatt noch hereinfährt; `autocomplete=off` reicht
  nicht gegen „Kontakt autom. ausfüllen“ — das Titelfeld muss beim Termin so
  heißen wie beim ToDo.
* `blattGanzZu` (blatt.js, auch fuer das Tages-Blatt): Hoehe beim Loslassen minus
  Tempo mal `BLATT_AUSLAUF` (200 ms) unter der Zu-Grenze der Mitte = zu. Fuehlt es
  sich zu leicht oder zu schwer an, diese Zahl aendern.
* Das Tempo ist der Schnitt der letzten 100 ms (`blattTempo`), nicht mehr
  der Abstand der letzten zwei Ereignisse.
* Beim Schliessen ohne Rueckfrage bleibt `zieht` am Kasten, sonst spraenge das
  Blatt mit offener Tastatur erst hoch und glitte dann hinaus.

- **Ein weiteres Fenster wird ein Blatt** durch die Klasse `blatt-fenster` am Überlagerungs-Element und einen Kopf aus `blattKopf`. Auch `bestaetigen()` und `frage()` sind am Handy Blätter (`rueckfrage-blatt`), das ✕ ersetzt „Abbrechen“.
- Unterseiten der Einstellungen wandern ins Blatt und zurück (`oeffneEinBlatt`), Felder und Zuhörer bleiben dieselben. Bewusst **kein** Blatt: Einstellungen, Hilfe, Gewohnheiten, Zeit-Statistik – das sind ganze Seiten.
- Während „Änderungen verwerfen?“ offen ist, lässt sich nur diese Rückfrage bewegen.

### Neu-Fenster

- **ToDo und Termin sind zwei Fenster** (`#anlegenPopup`, `#kalTerminPopup.wie-neu`), die sich als eins ausgeben. Beide tragen `data-schalter="anlegen"`, so gleitet die Linse hinüber. Kopf, Umschalter und Titelfeld müssen deckungsgleich sitzen: Wer in einem die Abstände ändert, zieht das andere nach.
- **Falle beim Umschalten:** `html.d-wechsel` unterdrückt die zweite Einfahrt und darf erst fallen, wenn **beide** Fenster zu sind (MutationObserver am Ende von `ansichten.js`).
- Im Kalender startet Neu beim Termin für den gewählten Tag (`oeffneAnlegen({ art: "termin" })`).
- **Ohne Google** ist der Umschalter trotzdem da, solange `googleZustand.moeglich` gilt; unter „Termin“ steht dann „Mit Google verbinden“ (`#anlegenGoogleHinweis`).
- Klick daneben legt mit Titel an, ohne Titel schließt er nur. Enter im Titel legt nichts an.
- Das ＋ an „Bereich“ und „Thema“ legt an und wählt gleich aus, das Fenster bleibt offen. Aus dem Kalender heraus fehlt das ＋ am Bereich.
- Unterpunkte liegen in `anlegenPunkte` und gehen mit dem ToDo in **einem** `save` raus: Zwei direkt hintereinander könnten sich um den Stand (409) streiten.
- **Tastatur am Handy:** iOS öffnet sie nur, wenn `focus()` noch im selben Tipp läuft.

### Escape schließt nur das Innerste

`app.js` und `kalender.js` hängen beide am `document`, `kalender.js` kommt danach. Es gilt: **Hat Escape etwas geschlossen, ist es verbraucht.** Der Handler in `app.js`
ruft dann `stopImmediatePropagation()` auf (Einfangphase unnötig, weil `app.js`
vor `kalender.js` lädt — bei geänderter Skript-Reihenfolge prüfen), die Eingabefelder
(ToDo bearbeiten: Titel und Notiz, Anlegefeld: Titel und Notiz, Bereich und
Thema umbenennen, Listentitel umbenennen) rufen `e.stopPropagation()`. Ein
neues Eingabefeld mit eigenem Escape braucht dieselbe Zeile.
**Offener Rest:** Escape bei Fokus auf einem Knopf, Datums- oder Auswahlfeld
*im* ToDo-Bearbeiten bricht das Bearbeiten nicht ab und schließt weiter den Kalender.

## Einstellungen

- **PC/iPad:** `#einstellungenPopup` ist eine Seite rechts der Seitenleiste. Ab 1000 px endet sie immer 400 px vor dem Rand, dort stehen die Unterfenster. Zurück geht es mit einem zweiten Tipp aufs Zahnrad, mit Escape oder über die Seitenleiste (`NAV_KNOEPFE`), nicht mit einem Klick auf den Hintergrund. **Handy:** eine ganze Seite, Unterseiten als Blatt.
- **Nichts klappt auf:** Jede Zeile mit › öffnet eine eigene Ansicht (`EIN_BLAETTER` / `oeffneEinBlatt` in `app.js`: Listen, Gewohnheiten, Konto, Google Kalender, App-Installation, Zugriff, Löschen). Die Ansicht wandert samt Zuhörern ins Fenster und zurück.
- `#gewFenster`, `#zeitFenster` und `#hilfeFenster` sind ebenfalls Seiten mit denselben Regeln. „‹ Einstellungen“ öffnet auch das Unterfenster wieder, aus dem man kam (`zurueckBlatt`).
- **Fallen:** Das Fenster rechts trägt `eingabe-popup`; die Escape-Handler der Gewohnheiten und der Zeiterfassung nehmen es deshalb ausdrücklich aus (`:not(.ein-blatt)`). Es hängt direkt hinter `#einstellungenPopup` im Dokument, damit „Neue Gewohnheit“ bei gleichem `z-index` darüberliegt. Den Archiv-Abschnitt sieht man nur mit einer archivierten Gewohnheit.

**„Zoom mit zwei Fingern", Standard AUS.** Die Sperre steht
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

### Hilfe

Eine Zeile in den Einstellungen (`#hilfeOeffnen`), öffnet das Fenster
`#hilfeFenster` (`hilfe.js`). Viele Funktionen stecken hinter Klick, Doppelklick, Ziehen oder Wischen. Sieben aufklappbare Abschnitte als EIN Akkordeon.

- **Aufbau eines Abschnitts:** Jeder Abschnitt zeigt zuerst einen **Spickzettel**
  (`dl.hilfe-zeilen`, je Zeile `div.hilfe-zeile` mit `dt` = was man will,
  `dd` = wie es geht, höchstens ein Satzstück), danach `details.hilfe-mehr`
  „Mehr dazu“ mit Sonderfällen und Feinheiten. Erste Schritte ist nummeriert
  (`.hilfe-nummeriert`), Farben
  nutzt die echten `.col-count`-Pillen (`.hilfe-schmal` = schmale linke
  Spalte). Gesten stehen als „2× antippen“ da und werden einmal oben erklärt
  (`.hilfe-vorab`: am Rechner ein Doppelklick) statt in jeder Zeile doppelt.
  **Falle:** `hilfe.js` zählt nur `details.ein-abschnitt` zum Akkordeon —
  `hilfe-mehr` darf diese Klasse nie bekommen, sonst klappt es die Abschnitte
  zu; es geht mit seinem Abschnitt zu (Öffnen und Zuklappen). Neue Bedienung
  gehört als Zeile in den Spickzettel, wenn sie eine Hauptsache ist, sonst
  unter „Mehr dazu“.
- **Der Text steht fest in `index.html`.** Wer eine Bedienung ändert (Geste,
  Symbol, Farbe, Ort einer Einstellung), passt die Hilfe im selben Commit mit
  an — sonst erklärt sie bald etwas, das es nicht mehr gibt. Gesten stehen
  immer für beide Geräte da („Doppelklick (am Handy zweimal tippen)“).
- **Erster Start:** die Hilfe geht nicht von selbst auf.
  Den Einstieg machen die Startkarte und die Erst-Tipps, siehe Abschnitt „Erststart“.
- **Escape** in der Einfangphase mit `stopImmediatePropagation` (wie die
  Fenster der Zeiterfassung), sonst schlösse derselbe Druck den Kalender
  dahinter. Die Zurück-Taste am Handy erreicht die Hilfe über
  `schliesseObersteEbene()` in `kalender.js`.
- Die Farbmuster im Abschnitt „Farben“ benutzen dieselben Variablen wie die
  Karten (`--red`, `--yellow`, `--accent`) und folgen damit beiden Themen.

### Erststart: Standardliste, Startkarte, Erst-Tipps

- **Standardliste "Meine ToDos".** Hat ein Konto gar keine Liste, legt der Server sie beim Abruf an (`sorgeFuerListe()` in `functions/_lib/listen.js`, aufgerufen in `functions/api/todos.js`; ein einziger D1-Batch mit `WHERE NOT EXISTS`, damit zwei Geraete gleichzeitig nicht zwei Listen erzeugen). Die Antwort traegt dann `neuesKonto: true`. Loescht oder verlaesst jemand die LETZTE Liste, legt `entferneListeLokal()` (app.js) gleich eine neue "Meine ToDos" an (`neueListeAnlegen`). Damit gibt es Heute und Neu immer.
- **Startkarte** (`start.js`, `startkarteEinsetzen()`, von `zeichneTagOben()` in kalender.js nach der Tagesliste gerufen, nur fuer heute): bis zu drei Knoepfe, jeder nur solange etwas fehlt - "ToDo anlegen" (kein einziges ToDo in irgendeiner Liste), "Kalender verbinden" (`googleZustand.moeglich && !verbunden`), "Gewohnheit anlegen" (`fokusGewohnheitFehlt()` aus fokus.js: geladen und `aktive === 0`). Sind alle erledigt, gibt es die Karte nicht. Die Karte merkt sich ihre Knopf-Auswahl (`data-arten`) und baut nur bei Aenderung neu. fokus.js und kalender.js melden sich mit `startkarteNachziehen()`, wenn Gewohnheiten bzw. Google erst nach dem Zeichnen da sind.
- **Gewohnheiten-Abschnitt:** solange es keine Gewohnheit gibt, ist er ganz weg (`fokOhneGewohnheit()` in `fokPlatziere`). Weitere legt man in den Einstellungen an.
- **Erst-Tipps:** NUR neue Konten (der Server meldet `neuesKonto`, app.js ruft `startNeuesKonto()`). `localStorage.tippsOffen` (per `kontoSchluessel`) ist ein Array der noch offenen Menuepunkte (heute, ueber, kalender, alle, zeit, neu, einstellungen). Ein Klick in der Einfangphase auf den Punkt (Seitenleiste, Kopfzeile, Handy-Leiste - Zuordnung in `TIPP_ORTE`) entfernt den Schluessel und zeigt kurz darauf die Sprechblase (siehe unten). Jeder Tipp kommt genau einmal. `logout()` raeumt `tippsOffen` (`startVergiss()`), sonst erbte das naechste Konto im selben Browser die Reste. Dauerhafte Tipp-Streifen hat Hendrik abgelehnt.
- **Startkarte** (`start.js`): die Knoepfe tragen die Klassen ihrer Gegenstuecke: `btn primary` ("＋ ToDo anlegen", wie unter Alle ToDos), `btn google-btn` (wie im Kalender/in den Einstellungen, `GOOGLE_G_SVG` aus kalender.js), `btn` ("＋ Gewohnheit anlegen"), mittig untereinander unter "Zum Start" (CSS: design-d.css, `.startkarte`).
- **Benutzt = weg:** `startBenutzt(art)` merkt die Art in `localStorage.startGenutzt` (pro Konto und Geraet, `kontoSchluessel`), `startFehlt()` laesst benutzte Arten weg, auch wenn nichts angelegt wurde. Zuruecksetzen: `startNeuesKonto()` (Server meldet neues/leer geraeumtes Konto) und `startVergiss()` (Abmelden, Konto/Daten loeschen via `leereKontoSpeicher()`).
- **Ablauf:** ToDo -> `oeffneAnlegen()`, Gewohnheit -> `gewOeffneNeu()`; sobald das Fenster (`#anlegenPopup` / `#gewDialog`) wieder zu ist (MutationObserver auf `hidden`), kommt 0,4 s spaeter die Blase am echten Knopf (Neu bzw. Einstellungen) mit kurzem Aufleuchten. Kalender: echter Seitenwechsel zu Google, deshalb merkt `localStorage.startHinweis` die Blase fuer den Rueckweg (2,6 s nach dem Laden, am Zahnrad).
- **Sprechblase** `zeigeHinweisAm(ziel, text, {leuchten, dauer})` (start.js, global): `position: fixed`, Platz rechts neben Menuepunkten der Seitenleiste, darueber (untere Haelfte und Fuss der Seitenleiste), sonst darunter; Pfeil per `--pfeil-x/-y`; 5,5 s oder naechster Tipp. Ist das Ziel nicht sichtbar, kommt der Text als Toast. Dunkel `#3a3a3c` (heller als die Seitenleiste, sonst verschwindet sie). Die Erst-Tipps nutzen dieselbe Blase direkt am angetippten Menuepunkt; alle anderen Meldungen (angelegt, Rueckgaengig ...) bleiben unten.
- **Falle beim Testen:** In der Browser-Pane laufen Uebergaenge und `requestAnimationFrame` nur, wenn ein Bild gezeichnet wird; `getComputedStyle(...).opacity` liest dort 0, obwohl die Blase im Screenshot voll da ist. Ausmessen deshalb mit `offsetWidth` (die Blase startet mit scale .96).

## Benachrichtigungen

Zwei Bausteine, unabhaengig voneinander nutzbar: eine echte Push-Meldung
("3 ToDos sind fällig") und eine Zahl auf dem App-Icon (Badge), sobald die
App auf dem Handy zum Home-Bildschirm hinzugefuegt wurde.

**Web Push von Hand, ohne Bibliothek** (`functions/_lib/webpush.js`): das
Projekt hat bewusst kein `package.json`/Build-Schritt, deshalb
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

**Die Zahl haengt am Benachrichtigungs-Schalter**. Steht er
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

Beim ersten Prüfen des Tages geht zusätzlich eine WhatsApp mit den **Namen** der fälligen und überfälligen ToDos an Hendrik.

- **Gleiche Regel wie der Push:** nicht erledigt, `due` gesetzt, `due <= heute`
  (Berlin), ueber alle Listen, in denen das Konto Mitglied ist, auch geteilte.
  ToDos ohne Termin und erledigte kommen nie vor. Ueberfaellige tragen das
  Datum ("seit 10.10."), hoechstens 8 Eintraege, danach "+ N weitere". Lange
  Texte werden auf 80 Zeichen gekuerzt, Zeilenumbrueche zu Leerzeichen.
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

### Abendlauf: offene Gewohnheiten

Im Lauf ab 15 Uhr Berliner Zeit (praktisch der 17-Uhr-Anpinger) nennt die
Push-Meldung zusaetzlich die heute noch offenen Gewohnheiten. Wer nur offene
Gewohnheiten hat, bekommt die Meldung trotzdem. Rechnung in
`functions/_lib/erinnerung.js` (`istAbendlauf`, `offeneGewohnheitenJeNutzer`,
`baueErinnerung`), "offen" wie unter Heute ueber `nochOffen()` aus
`_lib/heute.js`: eine Obergrenze ohne Eintrag ruht und zaehlt nicht mit.

**Texte** (Hendriks Wahl "Antreibend + Serie"):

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
  Historie, Einheit aus
  `flammenEinheit()` (x-pro-Woche im Reihen-Modus zaehlt Wochen). Eine Flamme steht
  erst ab 2 - "1 Tag" ist noch keine Serie. Kostet je Nutzer mit Abo zwei Abfragen pro Abendlauf.
- **Datenschutz-Nebenwirkung:** die Namen der ToDos und Gewohnheiten stehen im Push-Text, also auch auf dem gesperrten Bildschirm. Der Push selbst ist
  Ende-zu-Ende verschluesselt (Web-Push-Standard); sichtbar ist der Text nur dort, wo
  das Geraet ihn anzeigt.
- **Badge** = Zahl der faelligen ToDos.
- **Die Badge-Zahl bleibt die der ToDos** (Hendriks Entscheidung, gefragt).
  Kommt die Meldung nur wegen Gewohnheiten, steht `badge: 0` im Payload - der
  Service Worker setzt das Icon damit auf null, was zu "keine ToDos faellig"
  passt.
- **Nicht morgens und mittags:** um 7 Uhr waeren alle Gewohnheiten offen, das
  waere Rauschen. Die verworfene Alternative war "in jedem Lauf und im Badge".
- **Zum Testen:** `?abend=jetzt` erzwingt den Abendteil, `?trocken=1` rechnet
  nur und schickt nichts (weder Push noch WhatsApp); die Antwort enthaelt dann
  `vorschau` mit Text und Badge je Nutzer. Beides braucht das Geheimnis.

## Aussehen

- `style.css` trägt die Grundstile, `design-d.css` lädt danach und bestimmt das heutige Aussehen. Gegenregeln in `style.css` sind teils sehr stark, deshalb stehen dort Selektoren mit `html:root` davor.
- **Klassen-Falle:** `html` trägt Zustandsklassen (`d-ueber`, `d-heute`, `d-todos` …). Kein Element darin darf eine gleichnamige Klasse haben: Ein Punkt namens `.d-ueber` machte einmal die ganze Seite zum 6-px-Punkt. Ebenso erbte ein Punkt mit der Klasse `todo` die Karten-Stile.

- **Klassen, die nur zusammengesetzt vorkommen** und deshalb bei einer Textsuche tot aussehen, es aber nicht sind: `zl-…` und `mehr-…` (kalender.js), `ein-listen/-gewohnheiten/-mitglieder` (app.js, `ein-${name}`), `farbe-…`.

### Lesbarkeit

- **Farben fuer kleine Schrift:** `--muted` hell #5d5d61, dunkel #a9a9b0; `--rot-text` und `--blau-text` (design-d.css) fuer rote/blaue Schrift, wo `--red`/`--accent` unter 4,5:1 lagen. Symbole und Flaechen behalten `--red`/`--accent`.
- **Bewusst unter 4,5:1 gelassen:** "Neu" in der Seitenleiste und die weisse Zahl im blauen Heute-Kreis (Apples Blau), Tage des Nachbarmonats, die rote Zahl an der gerade gewaehlten Zeile "Ueberfaellig" (dunkel 4,2:1).
- Trichter im Kalender mit groesserem unsichtbarem Tippfeld, unsichtbare Hauptueberschrift (`h1.nur-vorlesen`) fuer Vorleseprogramme.

- **Touch-Ziele:** Häkchen und Löschen sind optisch klein, haben aber ein größeres unsichtbares Tippfeld (WCAG 2.2 verlangt mindestens 24 px, Apple und Google empfehlen etwa 44 px; die kompakte Zeile lässt nicht mehr zu, ohne Nachbarn zu überlappen).
- **Schalter** (`.switch`): Die Beschriftung steht vor dem Schalter. `.switch input:checked ~ .switch-track` braucht deshalb `~` statt `+`.

### Knöpfe, Glas, Linse

Maßstab ist Apples Verhalten. Lichtfleck, Farbschein und Leuchten hat Hendrik abgelehnt.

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

- *Glas im Dunkeln*: flach und durchscheinend wie Apples Systemfüllung, kein Verlauf. Aktive Schrift und Symbole in `#2997ff`.

- **Falle:** Aeltere Regeln in `style.css` setzen `background:` als Kurzform und `opacity`/`filter` im Hover; die Regeln im Block „Liquid Glass reagiert“ haben deshalb `!important` (Glas-Gruppen: `background: var(--glas-fuell) !important`).

- **Schalter-Linse** (`schalter.js`): gleitet an `.anlegen-reiter`, `.ein-reiter` und `.gw-pillen`. Sie ist das `::before` des Behälters (Klasse `.hat-linse`), dessen Lage `--lx/--lb/--lt/--lh` das Skript setzt. Ein Pseudo-Element statt eines echten Kindes, weil andere Skripte über `.children` laufen. Tippen gleitet auf der Feder (`--feder`), Ziehen folgt dem Finger, beim Loslassen wählt der nächste Knopf (`schalterKlickSperre` schluckt den Nachklick).

- **Testen im Browser-Pane:** unter 768 px Breite emuliert `resize_window` ein Touch-Gerät, dann gilt
  `(hover: hover)` NICHT - Hover bei ≥ 768 px prüfen, danach `resize`-Ereignis auslösen. Laufende
  Übergänge bleiben auf dem Startwert; zum Messen `html *:not(#a):not(#b):not(#c){transition:none !important}`
  einhängen. Den Druck per `el.setAttribute("data-druck","")` nachstellen. Nach CSS-Änderungen den
  Service Worker samt Cache im Pane löschen, sonst sieht man das alte Stylesheet.

### Handy-Leiste

- Der aktive Reiter ist nur blau, ohne Kachel oder Linse. „Neu“ ist ein blauer Kreis, seine Beschriftung gibt es nur für Vorleser. Beim Druck wird der Reiter blasser, Neu schrumpft einen Hauch.

- **Mindesthoehe fuer jede Ansicht:** `body { min-height: calc(100vh + safe-top + 1px) }` (style.css bei
  "iPhone als Homescreen-App", nur <= 560 px, `display-mode: standalone`, iOS-WebKit); lange Seiten merken nichts davon.
- **Festhalten auf 0 auch auf kurzen Seiten:** `kalSeiteIstKurz()` (kalender.js) = Kalender, oder Handy (`d-klein`) mit
  `.app.offsetHeight <= innerHeight`; dann setzt `kalAnsichtNachOben()` `html.seite-kurz` (kein Nachfedern) und scrollt auf 0.
  Dazu ein `ResizeObserver` an `.app` (Wechsel Heute/ToDos, Abhaken, Loeschen aendern die Seitenhoehe ohne Scroll-Ereignis).

**iPhone, Homescreen-App: die Leiste rutscht im Kalender sonst nach oben**. In der Kalenderansicht gibt es auf Seitenebene nichts zu
scrollen; steht die Seite trotzdem verschoben, wandert in Safari alles
Feststehende mit. Zwei Auslöser: das Kappen der alten Scrollposition, wenn
`.app` beim Wechsel verschwindet, und die Tastatur (iOS schiebt die Seite für
ein Feld hoch und lässt sie beim Zuklappen oft stehen). Darum:

* `setzePanel()` setzt beim Wechsel in den Kalender ausdrücklich auf 0 -
  **erst nach `pushState`**. Davor gesetzt, merkte sich der Browser 0 als
  Position des Listen-Eintrags und stellte beim Zurück diese 0 wieder her: die Liste landete ganz oben statt dort, wo man sie verlassen hatte.
* `kalAnsichtNachOben()` setzt nach `focusout`, bei wachsendem
  `visualViewport` und bei jedem `scroll` zurück auf 0 - nur in der
  Kalenderansicht und nie, solange ein Feld den Fokus hat (dann gehört die
  Verschiebung der Tastatur).
* `html.kal-ansicht { overscroll-behavior: none }` - kein Nachfedern.

**iPhone als Homescreen-App: Inhalt 24 px tiefer.** iOS legt dort einen Unschärfe-Streifen unter die Statusleiste. **Neue Elemente, die oben kleben, müssen `var(--oben)` nehmen** statt `env(safe-area-inset-top)`, sonst landen sie darin.

### Darkmode

- Block "Darkmode A" am ENDE von `design-d.css` (laedt nach `style.css`, schlaegt "Darkmode D" und "Kalender D" dort).
- Falle: `.tag-gruppe`, `.fok-oben`, `.fok-heute .fok-inhalt`, `.hinweis`, `.offline-banner` haben `#1c1c1e` FEST in `style.css`
  (nicht `--row`) - sie gingen im Grund unter und stehen deshalb im Block eigens auf #2c2c2e.
- Falle: die ganzseitigen Handy-Ansichten (Einstellungen, Gewohnheiten, Zeit, Hilfe, Timer, Termin) setzen `--row` in `style.css` auf #1c1c1e zurueck. Mit Grund #1c1c1e waeren die Gruppen unsichtbar; der Block setzt sie wieder auf #2c2c2e
  (`@media (max-width: 560px)`, gleicher Selektor wie in style.css).
- Spezifitaet: Gegenregeln in style.css sind teils (0,6,0) (`.column:not(.drop-target):not(:has(.col-koerper:empty))`), deshalb
  `html:root[data-theme="dark"]` davor und der `:has`-Teil wiederholt. "Ohne Bereich" leer bleibt ohne Flaeche.
- Pruefen im Browser-Pane: Service Worker + Cache loeschen, sonst steht das alte Stylesheet (die Pane-Werte stammten erst aus dem Cache).
  Wechsel hell/dunkel per `setAttribute` zeigt im Pane Zwischenwerte der Uebergaenge - fuer saubere Bilder frisches Chrome-Profil
  (`ToDo-Entwurf-Dunkel/aufnahme.mjs`).

### Ruhiger Look für ToDos und Heute

- **Bereich:** `.column` ohne Fläche, Titel frei über der weißen Gruppe (`.col-koerper`), die Bereichsfarbe ist nur ein Punkt davor. Ein einzelner Bereich am PC hat einen großen Titel (`html.d-gross.d-ein-bereich`).
- **Dringlichkeit steht nur in der Schrift** der Fälligkeit: überfällig rot, heute orange, sonst grau. Ampel-Balken und Kapseln sind bewusst weg.
- **Ablageziel beim Ziehen:** `.column.drop-target` braucht seine eigene Regel für den gestrichelten Rahmen, sonst frisst ihn `outline: 0`.

### App-Icon und Link-Vorschau

- Icon nach Apples App-Icon-Regeln (Entwurf G, Vorlage `ToDo-Entwurf-Icon/g-hell.svg`): Blauverlauf, zwei zarte weisse Scheiben (10 % und 12 %), weisser Haken davor; randloses Quadrat ohne eingebauten Schatten oder Glanz. `icon-192.png` und `icon-512.png` stammen aus dem 1024-px-Export (Chrome-Rendering der SVG, Pillow LANCZOS, RGB ohne Alpha).
- `og-bild.png` (1200x630): Blauverlauf wie im App-Icon, darauf dessen Motiv ohne Kachel (zwei zarte Scheiben, weisser Haken), Titel "ToDo-Liste" und Untertitel. Der weisse Inhalt liegt in x 306 bis 892, also innerhalb des mittleren Quadrats (285 bis 915) - quadratische Zuschnitte verlieren nichts.
- Quelle ist `ToDo-Entwurf-Icon/og-quelle.html` (ausserhalb des Repos), gerendert mit Chrome headless (`--window-size=1200,630 --screenshot`), Schrift Segoe UI. Das Bild steht nicht in `SHELL_FILES`.

## Sicherheit

- **Fremder Text in HTML-Mails** immer durch `maskiere()` aus `_lib/mail.js` - `absatz()`, `kasten()` usw. setzen ihren Inhalt unveraendert ein. Namen auf der Warteliste verlieren auch Steuerzeichen.
- **Login-Code:** Der Versuch wird verbucht, BEVOR verglichen wird (bedingtes UPDATE). Zaehlen nach dem Vergleich liesse gleichzeitige Anfragen ueber die Fuenfer-Grenze.
- **Push-Abo:** nur https-Adressen ohne Sonderport, Schluessel nur in Base64-Zeichen. Konten ohne `todo_zugang` bekommen keine Push-Erinnerung.
- **ToDos speichern:** `note`, `due`, `createdAt`, `completedAt` werden auf Text geprueft (sonst 400).
- **`_headers`**: Die App laesst sich nicht in fremde Seiten einbetten (`frame-ancestors`, `X-Frame-Options`), der Browser raet keine Dateitypen (`nosniff`). Gilt nur fuer Dateien; Antworten unter `/api/` bekommen `nosniff` aus `_lib/antwort.js`. Bewusst keine Vorgabe fuer Skripte und Styles: Turnstile, das Skript in admin.html und die vielen Inline-Styles muessten einzeln erlaubt werden.
