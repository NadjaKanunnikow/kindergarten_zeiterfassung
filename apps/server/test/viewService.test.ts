import { describe, expect, it } from 'vitest';
import { insertClosure } from '../src/repo/closures';
import { createEntry } from '../src/services/timeService';
import { buildHiddenEntries } from '../src/services/viewService';
import { actorOf, at, createSeededDb } from './helpers';

describe('viewService', () => {
  it('lists the entries that a new closure hides', () => {
    // Arrange
    const db = createSeededDb();
    const anna = actorOf(db, 'Anna Test');
    const clock = { today: '2026-11-18', now: '2026-11-18T10:00:00.000Z' };
    createEntry(db, anna, { date: '2026-11-16', kind: 'VERFUEGUNGSZEIT', startMin: at(15), endMin: at(16), category: 'Einkauf' }, clock);
    insertClosure(db, { startDate: '2026-11-16', endDate: '2026-11-20', label: 'Betriebsferien' });

    // Act
    const hidden = buildHiddenEntries(db, '2026-11-16', '2026-11-20');

    // Assert
    expect(hidden).toEqual([{ userId: anna.id, displayName: 'Anna Test', date: '2026-11-16', entryCount: 1 }]);
  });
});
