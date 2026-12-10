# CLAUDE.md – Kita Sonnenschein: Digitale Arbeitszeiterfassung

Schulprojekt (BBS 2 Leer, FI WIT 3, LF10a/LF11a). Team aus Azubis Fachinformatik Anwendungsentwicklung.
Kunde (fiktiv): Kita „Sonnenschein“, Leitung Frau Berends, 14–16 Beschäftigte gleichzeitig im Dienst.

**Ziel:** Beschäftigte tragen nur noch ihre freien Zeiten ein. Das System kennt die festen Zeiten aus dem
Dienstplan und rechnet Tagesarbeitszeit, Ist, Soll und Plus/Minus selbst aus. Niemand muss mehr von Hand rechnen.

**Wichtigste Regel für dich (Claude):** Eine einfache, korrekt rechnende Lösung ist besser als eine große,
unvollständige. Erst alle **Muss**-Anforderungen, dann Soll, dann Kann. Ändere keine Anforderung oder
Rechenregel eigenmächtig – frag nach. Nur **erfundene Daten** verwenden (Anna Test, Ben Beispiel …).

---

## 1. Rahmenbedingungen (vom Kunden vorgegeben)

- **Keine Kosten:** nur kostenlose Open-Source-Bibliotheken, keine Abos, keine bezahlten Dienste.
- **Keine Cloud:** Der Server läuft auf einem Büro-PC der Kita. Zugriff per Browser im Kita-WLAN
  (Handy, Gruppentablet, Mitarbeiter-PC). Keine externen APIs, keine CDNs zur Laufzeit.
- **Mobile First:** muss ab 360 px Breite ohne waagerechtes Scrollen funktionieren (N02).
- **Oberfläche komplett auf Deutsch** (N06), einfache Sprache. Code-Bezeichner auf Englisch.
- Zielgruppe kann mit Handy-Apps umgehen, aber nicht mit Excel → wenige Felder, große Buttons.

## 2. Technik

| Teil | Wahl | Grund |
|---|---|---|
| Frontend | React 18 + TypeScript + Vite, React Router | Vorgabe Team (React) |
| Server | Node.js + Express + TypeScript | gleiche Sprache wie Frontend |
| Datenbank | SQLite über `better-sqlite3` | eine Datei, kein DB-Server, kostenlos, läuft auf Büro-PC |
| Validierung | `zod` (gemeinsam für Client und Server) | |
| Passwörter | `bcryptjs` (nur Hash speichern, N05) | |
| Login | Session-Cookie (`express-session`, HttpOnly) | |
| Unit-Tests | Vitest | schnell, passt zu Vite |
| Komponenten-Tests | React Testing Library + Vitest (jsdom) | |
| Server-Unit-Tests | Vitest, Funktionen direkt aufrufen, SQLite in-memory (`:memory:`) | keine HTTP-/API-Tests |
| Styling | einfaches CSS (CSS Modules), `@media print` für den Monatsnachweis | keine UI-Bibliothek nötig |

### Ordnerstruktur (npm workspaces)

```
/
├─ CLAUDE.md
├─ package.json            # workspaces: packages/*, apps/*
├─ packages/core/          # REINE Rechenlogik, keine DB, kein React → am besten testbar
│  ├─ src/time.ts          # Minuten-Helfer, formatDuration, parseTime
│  ├─ src/pause.ts         # Pausenregel
│  ├─ src/dailyTarget.ts   # Tagesarbeitszeit (Tagessoll)
│  ├─ src/holidays.ts      # Feiertage Niedersachsen (Ostern berechnet)
│  ├─ src/day.ts           # Ist eines Tages aus Plan, Einträgen, Abwesenheit
│  ├─ src/week.ts          # Wochen-Soll/Ist/Saldo
│  ├─ src/month.ts         # Monatsnachweis-Daten inkl. Übertrag
│  ├─ src/rules.ts         # Nachtragsfrist, Löschfrist, Rechte (canRead/canEdit), Validierung
│  ├─ src/team.ts          # Teamübersicht, Personalplan, Urlaubsübersicht
│  └─ test/*.test.ts       # T-Fälle als Unit-Tests
├─ apps/server/
│  ├─ src/db/schema.sql, migrate.ts, seed.ts
│  ├─ src/repo/*.ts        # DB-Zugriff (Funktionen, nehmen db als Parameter)
│  ├─ src/routes/*.ts      # REST-API, dünn: ruft repo + core auf
│  ├─ src/auth.ts          # Login, Passwort-Hash, Rollenprüfung (nutzt core/rules)
│  ├─ src/jobs/retention.ts# automatische Löschung (F06)
│  └─ test/*.test.ts       # Server-Unit-Tests (repo, auth, retention, backup) mit In-Memory-DB
└─ apps/web/
   ├─ src/pages/, src/components/, src/api.ts
   └─ test/*.test.tsx      # Komponenten-Tests
```

**Grundsatz:** Alle Berechnungen und Regeln passieren in `packages/core` als **reine Funktionen** (Eingabe rein,
Ergebnis raus, kein Datum „heute“ intern – `today` wird als Parameter übergeben). Server und Frontend rufen
nur `core` auf. Routen bleiben dünn, damit **keine API-Tests nötig** sind: Was dort passiert, ist in `core`
oder `repo` getestet.

### Scripts (Ziel)

```
npm install
npm run dev        # Server + Web parallel
npm test           # alle Vitest-Tests (core, server, web)
npm run build && npm start   # Produktion auf dem Büro-PC, Port 3000
npm run seed       # Demo-Daten (Anna, Ben, Leitung, Teamleitung)
```

## 3. Fachliche Regeln (verbindlich)

### Zeit-Darstellung (N03, N04)
- Intern **immer ganze Minuten (Integer)**. Uhrzeiten = Minuten seit Mitternacht (8:00 → 480). Nie Dezimalstunden.
- Anzeige `formatDuration(min)`: `324 → "5 Std. 24 Min."`, `60 → "1 Std. 0 Min."`, `45 → "0 Std. 45 Min."`.
- Salden mit Vorzeichen: `+0 Std. 45 Min.`, `−0 Std. 6 Min.` (echtes Minuszeichen), `0 Std. 0 Min.` ohne Vorzeichen.

### Arten der Stundenerfassung
| Art | Wer trägt ein | Wie gezählt |
|---|---|---|
| Zeit am Kind | automatisch aus Dienstplan, pro Tag nur durch die Leitung anpassbar (F07) | geplante Zeit |
| Verfügungszeit | Mitarbeiter, Pflicht-Dropdown + Freitext (F08) | tatsächliche Zeit |
| Überstunden (länger geblieben, Vertretung) | Mitarbeiter, Pflicht-Dropdown + Freitext (F09) | tatsächliche Zeit |
| Fortbildung | Mitarbeiter, von–bis (F15) | tatsächliche Zeit, ersetzt Zeit am Kind |
| Urlaub, Krankheit, Entlastungstag | Mitarbeiter, ganzer Tag (F13) | Tagesarbeitszeit |
| Feiertag | automatisch, Niedersachsen (F10) | Tagesarbeitszeit, nur an Arbeitstagen |
| Betriebsferien | Leitung, einmal für alle (F11) | Tagesarbeitszeit, zählt als Urlaubstag |
| Freizeitausgleich | Mitarbeiter, ganzer Tag | Ist 0, Soll bleibt → Saldo sinkt um Tagesarbeitszeit |

Dropdown Verfügungszeit: Dienstbesprechung, Einkauf, Protokoll, Vorbereitung Angebot, Mappe/Portfolio, Sonstiges.
Dropdown Überstunden: Vertretung, Länger geblieben, Elterngespräch, Sonstiges.
Bei „Sonstiges“ ist der Freitext Pflicht.

### Tagesarbeitszeit (Tagessoll, F12)
`tagesarbeitszeit = (Zeit am Kind pro Woche + Verfügungszeit pro Woche) / Arbeitstage pro Woche`, auf ganze Minuten.
Zeit am Kind pro Woche = Summe der geplanten Tageszeiten **nach Pausenregel**.
Durchschnitt, nicht Plan des Tages (Annahme Q2).
- Anna: 5 × (8:00–13:00) = 25:00 + 2:00 VZ = 27:00 / 5 = **5:24**
- Ben: Mo 8–17 (8:30), Di 14–17 (3:00), Mi 8–17 (8:30), Do 14–17 (3:00) = 23:00 + 4:00 = 27:00 / 4 = **6:45**

Bei Rest beim Teilen: **abrunden** auf ganze Minuten (`Math.floor`). Festgelegt, siehe Abschnitt 8.

### Soll und Ist eines Tages
- Kein Arbeitstag laut Modell → Soll 0, Ist = nur Eingetragenes (Feiertag dort ohne Gutschrift).
- Arbeitstag → Soll = Tagesarbeitszeit.
- Abwesenheit (Urlaub, Krankheit, Entlastungstag, Feiertag, Betriebsferien) → Ist = Tagesarbeitszeit,
  Zeit am Kind entfällt. Zusätzlich eingetragene Zeiten an diesem Tag: nicht erlaubt (Fehlermeldung).
- Freizeitausgleich → Ist = 0, Zeit am Kind entfällt.
- Fortbildung → Zeit am Kind entfällt, gezählt wird die Fortbildungszeit (+ evtl. weitere Einträge).
- Normaler Tag → Ist = Zeit am Kind + Verfügungszeit + Überstunden, danach Pausenregel auf den ganzen Tag.

### Pausenregel (F16, ArbZG § 4)
Pro Tag über alle Zeitblöcke (Zeit am Kind, VZ, Überstunden, Fortbildung):
1. `gesamt` = Summe aller Blöcke (Überlappungen sind verboten, siehe Validierung).
2. `pflicht` = 0 bei gesamt ≤ 360 · 30 bei gesamt > 360 und ≤ 540 · 45 bei gesamt > 540.
3. `genommen` = Summe der Lücken zwischen Blöcken, die **mindestens 15 Min.** lang sind.
4. `abzug = max(0, pflicht − genommen)`. Ist = gesamt − abzug. Abzug als eigene Zeile „Pause“ zeigen.

### Woche, Monat
- Wochensaldo (F02) = Σ Ist − Σ Soll (Mo–So).
- Monatsnachweis (F20) = alle Tage mit Arten, Zeiten, Soll, Ist, Plus/Minus des Monats, **Übertrag Vormonat** und
  **neuer Stand** (= Übertrag + Ist − Soll); druckbar (`@media print`) – „Als PDF drucken“ im Browser reicht.
- Übertrag = Summe aller Monatssalden ab Beginn des ersten Arbeitszeitmodells, läuft über den Jahreswechsel weiter.
  Wird immer berechnet, nie gespeichert (ändert sich automatisch bei Nachträgen).
- Ab einem Stand von **über +40:00** Hinweis (F22, Kann).

### Validierung
- „Bis“ muss nach „Von“ liegen; keine Überlappung mit anderen Blöcken am Tag; Dropdown Pflicht; Freitext Pflicht bei „Sonstiges“.
- Höchstens 10 Std. Arbeitszeit pro Tag (Ist nach Pause, ArbZG § 3). Ein Eintrag, der den Tag darüber bringt, wird abgelehnt.
- 24.12. und 31.12. sind halbe Arbeitstage: Soll = halbe Tagesarbeitszeit (abgerundet), Urlaub oder Betriebsferien an diesem Tag zählen 0,5 Urlaubstage.
- Nachtragsfrist (F17/F18): Leitung stellt Tag des Folgemonats ein (Standard 10). Einträge für Monat M sind bis
  einschließlich Tag X des Monats M+1 anlegbar/änderbar, danach abgelehnt mit Hinweis. Wert 0 = unbegrenzt.
- Nach jeder Änderung Salden sofort neu berechnen (berechnen statt speichern → Salden nie in der DB ablegen).

### Rollen (F05)
| Rolle | Darf |
|---|---|
| `ADMIN` (Leitung) | Mitarbeiter anlegen, Teams anlegen und Personen zuordnen, Arbeitszeitmodelle, Betriebsferien, Nachtragsfrist, Sicherung, alles lesen |
| `TEAMLEITUNG` | Zeiten des **eigenen Teams** lesen, Teamübersicht des eigenen Teams |
| `MITARBEITER` | nur eigene Zeiten lesen und bearbeiten |

Leitung/Teamleitung ändern **keine** Zeiteinträge anderer (Annahme Q7). Ausnahme: Die Zeit am Kind legt nur die Leitung fest und passt sie pro Person und Tag an; Mitarbeiter können sie nicht selbst ändern. Die Leitung trägt ihre eigenen Zeiten wie alle ein.
Teams: Die Leitung legt Teams an und ordnet jede Person **höchstens einem** Team zu. Ein Team kann eine oder mehrere
Teamleitungen haben (Personen mit Rolle `TEAMLEITUNG` in diesem Team). Eine Teamleitung ohne Team sieht nur sich selbst.
Rechte werden **im Server** geprüft (Middleware), nicht nur im Frontend versteckt.

### Löschung (F06)
Einträge, Abwesenheiten und Historie mit Datum älter als 2 Jahre vor `today` werden automatisch gelöscht
(Job beim Serverstart und täglich). T19: heute 01.12.2026 → 30.11.2024 weg, 02.12.2024 bleibt.

## 4. Datenbank (SQLite)

```sql
CREATE TABLE users (
  id INTEGER PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,         -- Anmeldename = display_name (ein Feld im Formular)
  password_hash TEXT NOT NULL,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('ADMIN','TEAMLEITUNG','MITARBEITER')),
  job_title TEXT,                         -- z. B. Gruppenleitung, Zweitkraft
  team_id INTEGER REFERENCES teams(id) ON DELETE SET NULL,  -- höchstens ein Team
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE teams (                      -- von der Leitung angelegt
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE
);

-- Arbeitszeitmodell mit "gültig ab", damit alte Monate unverändert bleiben
CREATE TABLE work_models (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  valid_from TEXT NOT NULL,               -- YYYY-MM-DD
  vz_minutes_per_week INTEGER NOT NULL,   -- Verfügungszeit, z. B. 120
  vacation_days_per_year INTEGER NOT NULL DEFAULT 30
);
CREATE TABLE work_model_blocks (          -- Zeit am Kind je Wochentag (mehrere Blöcke möglich)
  id INTEGER PRIMARY KEY,
  model_id INTEGER NOT NULL REFERENCES work_models(id) ON DELETE CASCADE,
  weekday INTEGER NOT NULL CHECK (weekday BETWEEN 1 AND 7),  -- 1 = Montag
  start_min INTEGER NOT NULL, end_min INTEGER NOT NULL
);

-- Zeitblöcke, die Mitarbeiter eintragen
CREATE TABLE entries (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  date TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('VERFUEGUNGSZEIT','UEBERSTUNDEN','FORTBILDUNG','KIND_ANPASSUNG')),
  start_min INTEGER NOT NULL, end_min INTEGER NOT NULL,
  category TEXT,                          -- Dropdown-Wert
  note TEXT,                              -- Freitext
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
-- KIND_ANPASSUNG ersetzt an diesem Datum die geplante Zeit am Kind (F07)

CREATE TABLE absences (                   -- ganze Tage
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  date TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('URLAUB','KRANK','ENTLASTUNG','FREIZEITAUSGLEICH')),
  status TEXT NOT NULL DEFAULT 'BESTAETIGT' CHECK (status IN ('OFFEN','BESTAETIGT')),  -- F23 (Kann)
  UNIQUE (user_id, date)
);

CREATE TABLE closures (                   -- Betriebsferien (F11)
  id INTEGER PRIMARY KEY,
  start_date TEXT NOT NULL, end_date TEXT NOT NULL, label TEXT NOT NULL
);

CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
-- 'nachtragsfrist_tag' = '10', 'retention_months' = '24'

CREATE TABLE entry_history (              -- F19 Versionierung (Kann)
  id INTEGER PRIMARY KEY,
  entity TEXT NOT NULL,                   -- 'entry' | 'absence'
  entity_id INTEGER NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('CREATE','UPDATE','DELETE')),
  old_json TEXT, new_json TEXT,
  changed_by INTEGER NOT NULL REFERENCES users(id),
  changed_at TEXT NOT NULL,
  ref_date TEXT NOT NULL                  -- Datum des betroffenen Eintrags (für Löschfrist)
);
```

Feiertage werden **berechnet** (core/holidays.ts), nicht gespeichert:
Neujahr, Karfreitag, Ostermontag, 1. Mai, Christi Himmelfahrt, Pfingstmontag, 3. Oktober, Reformationstag (31.10.), 25./26. Dezember.

### Seed (`npm run seed`, nur erfundene Daten)
- „Frau Leitung“ (ADMIN, kein Team), „Tina Team“ (TEAMLEITUNG). Angemeldet wird mit dem Namen.
- Team „Sonnengruppe“ mit Tina Team, Anna Test und Ben Beispiel.
- „Anna Test“, MITARBEITER, Mo–Fr 8:00–13:00, VZ 120 Min., 30 Urlaubstage
- „Ben Beispiel“, MITARBEITER, Mo 8–17, Di 14–17, Mi 8–17, Do 14–17, VZ 240 Min.
- Demo-Passwort für alle Konten steht nur in `seed.ts` und in der README, nicht hier.

## 5. API (REST, JSON, Prefix `/api`)

| Methode + Pfad | Rolle | Zweck |
|---|---|---|
| POST `/auth/login`, POST `/auth/logout`, GET `/auth/me` | alle | Anmeldung |
| GET `/me/week?date=` | alle | eigene Woche: Tage, Blöcke, Pause, Soll, Ist, Saldo, offene VZ |
| GET `/me/month?month=YYYY-MM` | alle | Monatsnachweis-Daten |
| POST/PUT/DELETE `/me/entries[/:id]` | alle | eigene Zeitblöcke (Frist + Validierung) |
| POST/DELETE `/me/absences[/:id]` | alle | eigene Abwesenheiten |
| GET `/users` | ADMIN, TEAMLEITUNG | Personen, die man lesen darf |
| POST `/users`, PUT `/users/:id` | ADMIN | Mitarbeiter verwalten, inkl. Team (`teamId`) |
| GET/POST/PUT/DELETE `/teams[/:id]` | ADMIN | Teams verwalten |
| POST `/users/:id/work-models` | ADMIN | Arbeitszeitmodell mit gültig ab |
| GET/POST/PUT/DELETE `/users/:id/entries[/:entryId]` | ADMIN | Zeit am Kind einer Person anpassen (nur Art KIND_ANPASSUNG) |
| GET `/users/:id/week`, `/users/:id/month` | ADMIN, TEAMLEITUNG (nur eigenes Team) | lesen |
| GET/POST/DELETE `/closures` | ADMIN (GET alle) | Betriebsferien |
| GET/PUT `/settings` | ADMIN | Nachtragsfrist |
| GET `/team/absences?from=&to=` | ADMIN, TEAMLEITUNG (nur eigenes Team) | Teamübersicht (F14, Kann) |
| GET `/backup` | ADMIN | Datei-Download der SQLite-DB (N07, Soll) |

## 6. Seiten (Frontend)

1. **Login**
2. **Meine Woche** (Startseite, Mobile First): Tage als Karten, je Tag Blöcke + Zeile „Pause“, oben Soll/Ist/Saldo
   und „Verfügungszeit noch offen“. Großer Button „+ Zeit eintragen“.
3. **Eintragen** (Formular): Datum, Art, Von, Bis, Dropdown, Freitext. Ziel N01: in ≤ 30 s fertig.
4. **Abwesenheit eintragen**: Datum (später Zeitraum), Art.
5. **Monatsnachweis**: Tabelle + Drucken-Button, Druck-CSS ohne Navigation.
6. **Leitung**: Mitarbeiter, Arbeitszeitmodell, Betriebsferien, Einstellungen (Nachtragsfrist), Sicherung.
7. **Teamübersicht** (Kann).

Alle Texte deutsch, keine Fachwörter ohne Erklärung („Saldo“ → „Plus/Minus“).

## 7. Umsetzungsreihenfolge

1. **core** + Unit-Tests: time, pause, dailyTarget, holidays, day, week, month → T1–T14, T20, T28 grün.
1b. **core/rules** + Unit-Tests: Nachtragsfrist, Löschfrist, Rechte → T15–T19 grün.
2. **server**: Schema, Migration, Seed, Login, Rollen-Middleware, Einträge/Abwesenheiten, Löschjob → Server-Unit-Tests T19, T21, T29, T30.
3. **web Mitarbeiter**: Login, Meine Woche, Eintragen, Abwesenheit.
4. **web Leitung**: Mitarbeiter + Arbeitszeitmodell, Betriebsferien, Nachtragsfrist.
5. Monatsnachweis + Druck, Löschjob, Historie.
6. Manuelle Prüfung T26 und T27 (Handy 360 px, Tablet, PC) – Checkliste in der README.
7. Soll/Kann: Urlaubsübersicht (F21), Sicherung (N07), Hinweis +40 h, Teamübersicht, Bestätigung, Personalplan.

Nach jedem Schritt: `npm test` muss grün sein. Kein Schritt gilt als fertig ohne Tests.

## 8. Anforderungen (Stand Anforderungsanalyse)

### Funktional
| Nr. | Anforderung | Prio |
|---|---|---|
| F01 | Anwesenheiten mit Typen (Verfügungszeit, Zeit am Kind) eintragen | Muss |
| F02 | Automatische Berechnung und Anzeige des Wochensaldos | Muss |
| F03 | Abwesenheiten mit Typen (Fortbildung, Urlaub, Krankheit, Entlastungstag, Feiertag, Betriebsferien, Freizeitausgleich) | Muss |
| F04 | Mitarbeiteraccount mit Name, Rolle, Arbeitszeitmodell durch Leitung anlegbar | Muss |
| F05 | Rollen Admin, Teamleitung, Mitarbeiter | Muss |
| F06 | Automatische Löschung der Daten nach 2 Jahren | Muss |
| F07 | Zeit am Kind automatisch nach Dienstplan, Anpassungen möglich | Muss |
| F08 | Verfügungszeit mit Datum, von–bis, Pflicht-Dropdown + Freitext | Muss |
| F09 | Überstunden mit Datum, von–bis, Pflicht-Dropdown + Freitext | Muss |
| F10 | Gesetzliche Feiertage automatisch, mit Tagesarbeitszeit | Muss |
| F11 | Leitung trägt Betriebsferien für alle ein | Muss |
| F12 | Tagesarbeitszeit für Abwesenheiten automatisch (Zeit am Kind + VZ) | Muss |
| F13 | Abwesenheiten mit Datum, Tag zählt mit Tagesarbeitszeit | Muss |
| F14 | Teamübersicht für Abwesenheiten | Kann |
| F15 | Fortbildung mit Datum und von–bis | Muss |
| F16 | Pausen automatisch berechnen und abziehen | Muss |
| F17 | Rückwirkend anlegen/ändern innerhalb der Nachtragsfrist, Salden sofort neu | Muss |
| F18 | Nachtragsfrist von Leitung einstellbar | Muss |
| F19 | Versionierung | Kann |
| F20 | Monatsnachweis je Person und Monat zum Drucken | Muss |
| F21 | Urlaubsübersicht: Anspruch, genommen (inkl. Betriebsferien), Rest | Soll |
| F22 | Ab +40 Std. Hinweis an Person und Leitung | Kann |
| F23 | Abwesenheiten müssen von Leitung bestätigt werden | Kann |
| F24 | Tagesübersicht Personalplan | Kann |

### Nicht-funktional
| Nr. | Anforderung | Prio |
|---|---|---|
| N01 | Verfügungszeit ohne Einweisung in ≤ 30 s eingetragen | Muss |
| N02 | Smartphone ab 360 px, Tablet, PC ohne waagerechtes Scrollen, Mobile First | Muss |
| N03 | Anzeige „5 Std. 24 Min.“, Salden mit Vorzeichen, nie Dezimal | Muss |
| N04 | Intern ganze Minuten | Muss |
| N05 | Daten nur auf Kita-Geräten, Passwörter gehasht | Muss |
| N06 | Oberfläche auf Deutsch | Muss |
| N07 | Sicherung aller Daten mit einem Klick | Soll |

### Nicht im Umfang
Lohnabrechnung, Dienstplan-Erstellung, Stempeluhr, Anbindung an Stay Informed, Daten über Kinder/Eltern,
Bedienung per Tastenhandy, elektronische Unterschrift.

### Festgelegte Entscheidungen (verbindlich, nicht mehr offen)
| Thema | Entscheidung | Grund |
|---|---|---|
| Übertrag in den Folgemonat | Wird umgesetzt (Muss): Monatsnachweis zeigt Übertrag Vormonat und neuen Stand, läuft über den Jahreswechsel weiter | Kunde will es ausdrücklich („ob er im Plus oder Minus ist“, „Übertrag wird genau berechnet“) |
| „Leitung“ in F04 | = Rolle `ADMIN` | Leitung pflegt Mitarbeiter und Dienstpläne |
| Teams | Leitung legt Teams an, jede Person in höchstens einem Team, ein Team kann mehrere Teamleitungen haben. Teamleitung liest nur das eigene Team, Leitung liest alle | Kundenwunsch (12/2026) |
| Träger | Kein eigenes Konto; bekommt bei Bedarf den ausgedruckten Monatsnachweis | F05 nennt nur drei Rollen; weniger Konten = weniger Datenschutzrisiko |
| Löschung (F06) | Automatisch nach 2 Jahren, ohne Bestätigung | F06 sagt automatisch; ArbZG § 16 verlangt mind. 2 Jahre |
| Rest beim Teilen der Tagesarbeitszeit | Abrunden auf ganze Minuten | Einfach, nachvollziehbar; Abweichung höchstens wenige Minuten pro Woche |
| Zugriff von zu Hause | Nur im Kita-WLAN | Keine Cloud, keine Kosten, kein Server im Internet |
| Betriebsferien | Zählen wie Urlaub (Tagesarbeitszeit, Urlaubstage werden abgezogen) | Annahme Q1 |
| Pause | Wird nie eingetippt, sondern automatisch berechnet (Regel in Abschnitt 3) | Annahme Q3 |
| Korrektur fremder Einträge | Niemand ändert Einträge anderer; die Person korrigiert selbst | Annahme Q7 |
| Halber Krankheitstag | Gearbeitete Zeit eintragen, Tag zählt nicht als Krankheitstag | Annahme Q8 |
| Zeit am Kind anpassen | Nur die Leitung, pro Person und Tag; Mitarbeiter tragen nur VZ, Überstunden, Fortbildung ein | Kundenwunsch nach Test (12/2026) |
| 24.12. und 31.12. | Halbe Arbeitstage: halbes Soll, Urlaub zählt 0,5 Tage | Kundenwunsch nach Test (12/2026) |
| Höchstarbeitszeit | 10 Std. pro Tag nach Pause, mehr wird abgelehnt | ArbZG § 3, Kundenwunsch |
| Anmeldung | Nur ein Feld „Name“; Anmeldename = Anzeigename, Groß-/Kleinschreibung egal | Kundenwunsch nach Test (12/2026) |
| Offene Verfügungszeit | Wochen-VZ wird um den Anteil der Abwesenheitstage gekürzt (abgerundet) | Abwesenheitstage enthalten ihren VZ-Anteil schon |
| Nachtragsfrist Standard | Bis zum 10. des Folgemonats, Wert 0 = unbegrenzt | Annahme Q9 |

Falls der Kunde später anders entscheidet, ändert das Team diese Tabelle – erst dann den Code anpassen.

## 9. Testfälle (Pflicht als automatisierte Tests)

Anna = Mo–Fr 8:00–13:00 Zeit am Kind + 2:00 VZ (27:00/Woche, Tagesarbeitszeit 5:24, 30 Urlaubstage).
Ben = Mo–Do wie oben, 27:00/Woche, Tagesarbeitszeit 6:45. Kurzform h:mm.
Ebenen: **core** = Unit-Test reiner Funktionen · **server** = Unit-Test einer Server-Funktion mit In-Memory-DB (kein HTTP) · **web** = Komponenten-Test · **manuell** = Checkliste in der README.
Jeder Test bekommt die ID im Namen, z. B. `it('T4b: 8:00–15:00 → 6:30 (30 Min. Pause)')`.

| Nr. | Anf. | Ausgangswerte | Erwartet | Ebene |
|---|---|---|---|---|
| T1 | F04, F12, N03 | Anna anlegen | Tagesarbeitszeit 5:24, Anzeige „5 Std. 24 Min.“ | core + server |
| T2 | F04, F12 | Ben | 6:45 | core |
| T3 | F07 | Anna Woche ohne Einträge; dann Mi Zeit am Kind 8–12 | 25:00 Zeit am Kind; danach Mi 4:00, Woche 24:00 | core |
| T4 | F16 | a) 8–14 b) 8–15 c) 8–13 + 14–17 d) 8–17 e) 8–18:30 | a) 6:00 b) 6:30 c) 8:00 d) 8:30 e) 9:45 | core |
| T5 | F01, F08 | 8–13 + VZ Einkauf 16–17 + Protokoll 17–17:15 | 6:15, keine Pause (Lücke 3 h) | core |
| T6 | F08 | VZ ohne Dropdown; Von 17:00 Bis 16:00 | Fehler, nichts gespeichert | core + web |
| T7 | F02 | Woche: 25:00 + VZ Mo 15–16, Mi 16:15–17, Mi 18–19 | Ist 27:45, Soll 27:00, +0:45 | core |
| T8 | F09, F16, F02 | Di Überstunden 13:00–14:30 „Vertretung“, VZ 2:00 | Di 6:00 (Pause 30), Woche 28:00, +1:00 | core |
| T9 | F03, F13, F02 | Mo Urlaub, Di–Fr 20:00, VZ 1:30 | Ist 26:54, −0:06 | core |
| T10 | F03, F13 | Woche krank | Ist 27:00, 0:00 | core |
| T11 | F03, F15, F16 | Do Fortbildung 9:00–15:30, VZ 2:00 | Do 6:00, Woche 28:00, +1:00 | core |
| T12 | F10 | Feiertag Mo (Anna); Feiertag Fr (Ben) | Anna 5:24; Ben Soll 0, Ist 0 | core |
| T13 | F11, F21 | 2 Wochen Betriebsferien (10 Arbeitstage) | 54:00, Saldo 0:00, Urlaub Rest 20 | core |
| T14 | F03, F02 | Stand +10:00; Fr Freizeitausgleich, Mo–Do 20:00 + VZ 1:36 | Ist 21:36, −5:24, Stand +4:36 | core |
| T15 | F17, F18 | Frist 10.; am 05.11. Nachtrag für 28.10. 17–18 | erlaubt, Oktober +1:00 | core |
| T16 | F17, F18 | gleiche Frist; am 11.11. für 28.10.; Frist 0 | abgelehnt mit Hinweis; bei 0 erlaubt | core |
| T17 | F17 | Eintrag 15–16 → 15–16:30 | Wochensaldo sofort +0:30 | core |
| T18 | F05 | Anna liest Ben; Teamleitung liest Person im eigenen Team / in anderem Team; Teamleitung ändert Annas Eintrag; Anna legt Mitarbeiter an | nein; ja / nein; nein; nein (`canRead`/`canEdit`) | core + server |
| T19 | F06 | today = 01.12.2026; Einträge 30.11.2024 und 02.12.2024 | erster gelöscht, zweiter bleibt | core + server |
| T20 | F20 | Anna November: Übertrag Oktober +3:15, 20 Arbeitstage, Ist 106:30 | Soll 108:00, Monat −1:30, neuer Stand +1:45 | core + web |
| T20b | F20 | Stand Ende Dezember +12:30 | Übertrag Januar +12:30 | core |
| T20c | F17, F20 | Nachtrag aus T15 (+1:00 im Oktober) | Übertrag November steigt automatisch um +1:00 | core |
| T21 | F19 | Änderung aus T17 | alte Version mit Person + Zeitpunkt in `entry_history` | server |
| T22 | F22 | Ben +39:30 → +41:00 | Hinweis erst bei +41:00 | core |
| T23 | F14 | Anna Mo Urlaub, Ben Di krank | Teamübersicht zeigt beide | core |
| T24 | F23 | Anna Fr Urlaub, dann Bestätigung | vorher „offen“, zählt nicht; danach 5:24 | core |
| T25 | F24 | Tagesübersicht Montag | Anna 8–13, Ben 8–17 | core |
| T26 | N01 | Testperson trägt VZ ein | ≤ 30 s (manuell mit Stoppuhr) | manuell |
| T27 | N02, N06 | 360 px (Browser-Entwicklertools), Tablet, PC | kein waagerechtes Scrollen, alles deutsch | manuell |
| T28 | N03, N04 | 3 × 0:20; 27:00 / 5 | „1 Std. 0 Min.“; „5 Std. 24 Min.“; Vorzeichen | core |
| T29 | N05 | `hashPassword('…')`, gespeicherten Wert prüfen | nur bcrypt-Hash (`$2…`), nie Klartext; Login mit richtigem/falschem Passwort ja/nein | server |
| T30 | N07 | `createBackup()` auf In-Memory-DB mit Seed | Datei enthält alle Tabellen und Zeilen | server |

**Ergebnisse dokumentieren:** Nach einem Testlauf die Spalte „Bestanden“ im Projektdokument (Word) aktualisieren –
dafür eine kurze Liste T1–T30 mit ja/nein ausgeben. Manuelle Tests (T26) klar als manuell kennzeichnen.

## 10. Arbeitsweise für Claude Code

- Kleine Schritte, nach jedem Schritt `npm test`. Fehlschlagende Tests nicht „passend machen“, sondern Ursache finden.
- Bei Widerspruch zwischen Code und diesem Dokument: nachfragen statt raten.
- Keine echten Personendaten, keine Secrets im Repo (`.env` in `.gitignore`, `SESSION_SECRET` aus `.env`).
- KI-Nutzung ist für die Kurzdokumentation offenzulegen: Am Ende jeder Sitzung kurz auflisten, was generiert wurde und
  was das Team selbst prüfen sollte.
- README.md pflegen: Installation, Start auf dem Büro-PC, Demo-Logins, Tests ausführen.
