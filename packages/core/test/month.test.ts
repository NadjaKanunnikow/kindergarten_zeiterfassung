import { describe, expect, it } from 'vitest';
import { buildMonthReport, computeCarryOver, computeMonth, needsOvertimeHint } from '../src/month';
import { annaModel, at, overtime, person, vz } from './fixtures';

describe('month statement and carry-over (F20, F22)', () => {
  it('T20: Anna November, Übertrag +3:15, 20 Arbeitstage, Ist 106:30 → Soll 108:00, Monat −1:30, Stand +1:45', () => {
    // Arrange
    // November 2025 has exactly 20 workdays from Monday to Friday and no holiday in Niedersachsen.
    const data = person(annaModel('2025-11-01'), {
      entries: [
        vz('2025-11-03', at(14), at(15, 30)),
        vz('2025-11-04', at(14), at(15, 30)),
        vz('2025-11-05', at(14), at(15, 30)),
        vz('2025-11-06', at(14), at(15, 30)),
        vz('2025-11-07', at(14), at(14, 30)),
      ],
    });

    // Act
    const month = computeMonth(data, '2025-11', 3 * 60 + 15);

    // Assert
    expect(month.days.filter((day) => day.isWorkday)).toHaveLength(20);
    expect(month.targetMinutes).toBe(108 * 60);
    expect(month.actualMinutes).toBe(106 * 60 + 30);
    expect(month.balanceMinutes).toBe(-90);
    expect(month.newBalanceMinutes).toBe(60 + 45);
  });

  it('T20b: Stand Ende Dezember +12:30 → Übertrag Januar +12:30', () => {
    // Arrange
    const data = person(annaModel('2026-12-28'), {
      entries: [
        overtime('2026-12-28', at(14), at(17, 24)),
        overtime('2026-12-29', at(14), at(17, 24)),
        overtime('2026-12-30', at(14), at(17, 24)),
        // 31.12. is a half day: target 2:42 instead of 5:24.
        overtime('2026-12-31', at(14), at(15, 12)),
      ],
    });

    // Act
    const december = buildMonthReport(data, '2026-12');
    const januaryCarryOver = computeCarryOver(data, '2027-01');

    // Assert
    expect(december.newBalanceMinutes).toBe(12 * 60 + 30);
    expect(januaryCarryOver).toBe(12 * 60 + 30);
  });

  it('T20c: Nachtrag +1:00 im Oktober → Übertrag November steigt automatisch um +1:00', () => {
    // Arrange
    const withoutBackfill = person(annaModel('2026-10-01'));
    const withBackfill = person(annaModel('2026-10-01'), { entries: [vz('2026-10-28', at(17), at(18))] });

    // Act
    const carryOverBefore = computeCarryOver(withoutBackfill, '2026-11');
    const carryOverAfter = computeCarryOver(withBackfill, '2026-11');
    const octoberAfter = buildMonthReport(withBackfill, '2026-10');
    const octoberBefore = buildMonthReport(withoutBackfill, '2026-10');

    // Assert
    expect(carryOverAfter - carryOverBefore).toBe(60);
    expect(octoberAfter.balanceMinutes - octoberBefore.balanceMinutes).toBe(60);
  });

  it('starts the carry-over at the first work model', () => {
    // Arrange
    const data = person(annaModel('2026-11-01'), { entries: [vz('2026-10-15', at(15), at(16))] });

    // Act
    const carryOver = computeCarryOver(data, '2026-11');

    // Assert
    expect(carryOver).toBe(0);
  });

  it('T22: Hinweis erst über +40:00 (+39:30 nein, +41:00 ja)', () => {
    // Act & Assert
    expect(needsOvertimeHint(39 * 60 + 30)).toBe(false);
    expect(needsOvertimeHint(40 * 60)).toBe(false);
    expect(needsOvertimeHint(41 * 60)).toBe(true);
  });
});
