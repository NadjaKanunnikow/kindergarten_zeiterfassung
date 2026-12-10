import type { Actor } from '@kita/core';
import { openDatabase, type Db } from '../src/db/connection';
import { seedDatabase } from '../src/db/seedData';
import { findLoginByName } from '../src/repo/users';

/** Fresh in-memory database with the demo team and people, work models valid from 2026-01-01. */
export function createSeededDb(): Db {
  const db = openDatabase(':memory:');
  seedDatabase(db, '2026-01-01', 'Testpasswort123');
  return db;
}

/** The actor of a seeded user. */
export function actorOf(db: Db, name: string): Actor {
  const login = findLoginByName(db, name);
  if (login === null) {
    throw new Error(`Unknown test user ${name}`);
  }
  return { id: login.user.id, role: login.user.role, teamId: login.user.teamId };
}

/** Builds minutes since midnight. */
export function at(hours: number, minutes = 0): number {
  return hours * 60 + minutes;
}
