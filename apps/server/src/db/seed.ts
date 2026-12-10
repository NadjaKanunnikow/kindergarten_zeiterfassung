import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { todayIso } from '../clock';
import { openDatabase } from './connection';
import { DEMO_PASSWORD, seedDatabase } from './seedData';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const databaseFile = process.env.DATABASE_FILE ?? path.join(projectRoot, 'data', 'kita.db');

mkdirSync(path.dirname(databaseFile), { recursive: true });
const db = openDatabase(databaseFile);
const firstOfMonth = `${todayIso().slice(0, 7)}-01`;
const created = seedDatabase(db, firstOfMonth);
db.close();

if (created.length === 0) {
  console.log('Demo-Konten gibt es schon. Nichts geändert.');
} else {
  console.log(`Demo-Konten angelegt: ${created.join(', ')} (Passwort: ${DEMO_PASSWORD}, Arbeitszeitmodell ab ${firstOfMonth}).`);
}
