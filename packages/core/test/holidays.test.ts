import { describe, expect, it } from 'vitest';
import { easterSunday, holidayName, holidaysOfYear } from '../src/holidays';

describe('holidays Niedersachsen (F10)', () => {
  it('calculates Easter Sunday', () => {
    // Act & Assert
    expect(easterSunday(2024)).toBe('2024-03-31');
    expect(easterSunday(2025)).toBe('2025-04-20');
    expect(easterSunday(2026)).toBe('2026-04-05');
    expect(easterSunday(2027)).toBe('2027-03-28');
  });

  it('lists the ten holidays of 2026', () => {
    // Act
    const holidays = holidaysOfYear(2026);

    // Assert
    expect([...holidays.keys()].sort()).toEqual([
      '2026-01-01',
      '2026-04-03',
      '2026-04-06',
      '2026-05-01',
      '2026-05-14',
      '2026-05-25',
      '2026-10-03',
      '2026-10-31',
      '2026-12-25',
      '2026-12-26',
    ]);
  });

  it('returns the name of a holiday or null', () => {
    // Act & Assert
    expect(holidayName('2026-10-31')).toBe('Reformationstag');
    expect(holidayName('2026-11-16')).toBeNull();
  });
});
