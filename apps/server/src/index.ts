import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app';
import { todayIso } from './clock';
import { openDatabase } from './db/connection';
import { scheduleRetention } from './jobs/retention';

const serverDir = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(serverDir, '../../..');

const port = Number(process.env.PORT ?? 3000);
const databaseFile = process.env.DATABASE_FILE ?? path.join(projectRoot, 'data', 'kita.db');
const sessionSecret = process.env.SESSION_SECRET;

if (!sessionSecret || sessionSecret.length < 16) {
  console.error('SESSION_SECRET fehlt oder ist zu kurz (mindestens 16 Zeichen). Bitte in der Datei .env eintragen, siehe README.');
  process.exit(1);
}

mkdirSync(path.dirname(databaseFile), { recursive: true });
const db = openDatabase(databaseFile);
scheduleRetention(db, () => todayIso(), (message) => console.log(message));

const app = createApp(db, { sessionSecret, staticDir: path.join(projectRoot, 'apps', 'web', 'dist') });
app.listen(port, () => {
  console.log(`Kita-Zeiterfassung läuft: http://localhost:${port} (Datenbank: ${databaseFile})`);
});
