# Kita Sonnenschein – Digitale Arbeitszeiterfassung

Schulprojekt (BBS 2 Leer, FI WIT 3). Beschäftigte tragen nur ihre freien Zeiten ein. Das System kennt die
Zeiten aus dem Dienstplan und berechnet Tagesarbeitszeit, Ist, Soll und Plus/Minus selbst.
Alle Daten im Projekt sind erfunden.

## Technik

React 18 + Vite (Web), Node.js + Express (Server), SQLite über `better-sqlite3`, `zod` für die
Eingabeprüfung, `bcryptjs` für Passwörter, Vitest + React Testing Library für Tests. Alles kostenlos,
keine Cloud, keine CDNs.

```
packages/core   Rechenlogik und Regeln (reine Funktionen, am besten getestet)
apps/server     REST-API, Datenbank, Login, Löschjob, Sicherung
apps/web        Oberfläche (Mobile First)
```

## Installation auf dem Büro-PC

Voraussetzung: Node.js ab Version 22 (https://nodejs.org).

1. Projektordner auf den PC kopieren und darin eine Eingabeaufforderung öffnen.
2. Abhängigkeiten installieren: `npm install`
3. Datei `.env.example` nach `.env` kopieren und `SESSION_SECRET` durch einen langen Zufallswert
   (mindestens 16 Zeichen) ersetzen. Die Datei `.env` niemals weitergeben.
4. Oberfläche bauen: `npm run build`
5. Demo-Konten anlegen (nur zum Ausprobieren): `npm run seed`
6. Starten: `npm start`

Der Server läuft dann auf Port 3000. Im Kita-WLAN ist die Seite unter `http://<IP-des-Büro-PCs>:3000`
erreichbar (IP mit `ipconfig` herausfinden). Eventuell muss die Windows-Firewall Port 3000 im
privaten Netzwerk erlauben.

Die Datenbank liegt in `data/kita.db`. Ein anderer Ort geht über `DATABASE_FILE` in der `.env`.

## Entwicklung

```
npm run dev        # Server (Port 3000) und Web (Port 5173) parallel, Web leitet /api an den Server weiter
npm test           # alle Tests (core, server, web)
npm run typecheck  # TypeScript-Prüfung aller Pakete
```

Für `npm run dev` braucht es ebenfalls eine `.env` mit `SESSION_SECRET`.

## Demo-Logins (nach `npm run seed`)

Alle Demo-Konten haben das Passwort `Sonnenschein2026`. Bitte im echten Betrieb nicht verwenden:
Die Leitung legt echte Konten selbst an und vergibt Startpasswörter.

Angemeldet wird mit dem Namen (Groß-/Kleinschreibung egal).

| Name (Anmeldung) | Rolle | Arbeitszeitmodell |
|---|---|---|
| `Frau Leitung` | Leitung (ADMIN) | Mo–Fr 8–13, VZ 10 Std. |
| `Tina Team` | Teamleitung | Mo–Fr 8–14, VZ 3 Std. |
| `Anna Test` | Mitarbeiterin | Mo–Fr 8–13, VZ 2 Std. (Tagesarbeitszeit 5 Std. 24 Min.) |
| `Ben Beispiel` | Mitarbeiter | Mo 8–17, Di 14–17, Mi 8–17, Do 14–17, VZ 4 Std. (6 Std. 45 Min.) |

Die Modelle gelten ab dem ersten Tag des Monats, in dem `npm run seed` lief.

Tina, Anna und Ben sind im Team „Sonnengruppe“. Die Leitung hat kein Team und sieht alle.
Eine Teamleitung sieht nur die Zeiten ihres eigenen Teams. Teams legt die Leitung unter „Leitung → Teams“ an.

## Sicherung (N07)

Leitung → „Sicherung herunterladen“ lädt die komplette Datenbank als eine `.db`-Datei. Zum
Wiederherstellen den Server stoppen, die Datei als `data/kita.db` ablegen und neu starten.

## Offene Punkte

- **Löschung nach 2 Jahren und Übertrag:** Der Übertrag wird immer aus allen Tagen seit dem ersten
  Arbeitszeitmodell berechnet. Löscht F06 alte Einträge, zählen diese Tage danach nur noch nach
  Dienstplan, und der Stand verschiebt sich. Muss vor dem ersten Löschlauf mit dem Kunden geklärt
  werden. Möglicher Weg: vor dem Löschen den Stand am Löschdatum einmal als Startwert speichern.

## Manuelle Prüfung (T26, T27)

T26 (N01, Stoppuhr):

- [ ] Testperson ohne Einweisung anmelden lassen (Handy).
- [ ] Aufgabe: „Trag für heute 15:00–16:00 Einkauf als Verfügungszeit ein.“
- [ ] Zeit vom Tipp auf „+ Zeit eintragen“ bis „Speichern“ messen: höchstens 30 Sekunden.

T27 (N02, N06):

- [ ] Browser-Entwicklertools, Gerätegröße 360 × 780: alle Seiten ohne waagerechtes Scrollen
      (Meine Woche, Eintragen, Abwesenheit, Monatsnachweis, Team, Leitung, Person bearbeiten).
- [ ] Dasselbe auf Tablet (768 px) und PC.
- [ ] Alle Texte auf Deutsch, Zeiten als „5 Std. 24 Min.“, nie mit Komma.
- [ ] Monatsnachweis → „Drucken / als PDF speichern“: ohne Navigation und Knöpfe.

Stand der letzten Prüfung durch Claude Code (04.12.2026): Alle Seiten bei 360 px ohne waagerechtes
Scrollen geprüft. T26 und die Prüfung auf echten Geräten muss das Team selbst machen.
