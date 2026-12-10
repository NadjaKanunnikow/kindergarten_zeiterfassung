import { describe, expect, it } from 'vitest';
import { entriesHiddenByClosures, staffPlan, teamAbsences, vacationOverview, type TeamMember } from '../src/team';
import { computeWeek } from '../src/week';
import { absence, annaModel, at, benModel, person, vz, WEEK } from './fixtures';

describe('team views and vacation (F11, F14, F21, F24)', () => {
  it('counts vacation on 24.12. and 31.12. as half days with half the daily target', () => {
    // Arrange
    const data = person(annaModel(), { absences: [absence('2026-12-24', 'URLAUB'), absence('2026-12-31', 'URLAUB')] });

    // Act
    const overview = vacationOverview(data, 2026);
    const christmasEve = computeWeek(data, '2026-12-24').days[3];

    // Assert
    expect(overview.takenDays).toBe(1);
    expect(overview.remainingDays).toBe(29);
    expect(christmasEve).toMatchObject({ halfDayName: 'Heiligabend', targetMinutes: 162, actualMinutes: 162, balanceMinutes: 0 });
  });

  it('halves only the target on a worked 24.12.', () => {
    // Act
    const christmasEve = computeWeek(person(annaModel()), '2026-12-24').days[3];

    // Assert
    expect(christmasEve).toMatchObject({ targetMinutes: 162, actualMinutes: 300, balanceMinutes: 138 });
  });

  it('T13:2 Wochen Betriebsferien (10 Arbeitstage) → 54:00, Saldo 0:00, Urlaub Rest 20', () => {
    // Arrange
    const data = person(annaModel(), { closures: [{ startDate: '2026-07-20', endDate: '2026-07-31', label: 'Sommerferien' }] });

    // Act
    const firstWeek = computeWeek(data, '2026-07-20');
    const secondWeek = computeWeek(data, '2026-07-27');
    const vacation = vacationOverview(data, 2026);

    // Assert
    expect(firstWeek.actualMinutes + secondWeek.actualMinutes).toBe(54 * 60);
    expect(firstWeek.balanceMinutes + secondWeek.balanceMinutes).toBe(0);
    expect(firstWeek.days[0].absence).toBe('BETRIEBSFERIEN');
    expect(vacation.takenDays).toBe(10);
    expect(vacation.remainingDays).toBe(20);
  });

  it('T23: Anna Mo Urlaub, Ben Di krank → Teamübersicht zeigt beide', () => {
    // Arrange
    const members: TeamMember[] = [
      { userId: 3, displayName: 'Anna Test', data: person(annaModel(), { absences: [absence(WEEK.monday, 'URLAUB')] }) },
      { userId: 4, displayName: 'Ben Beispiel', data: person(benModel(), { absences: [absence(WEEK.tuesday, 'KRANK')] }) },
    ];

    // Act
    const absences = teamAbsences(members, WEEK.monday, WEEK.sunday);

    // Assert
    expect(absences).toEqual([
      { userId: 3, displayName: 'Anna Test', date: WEEK.monday, type: 'URLAUB', status: 'BESTAETIGT' },
      { userId: 4, displayName: 'Ben Beispiel', date: WEEK.tuesday, type: 'KRANK', status: 'BESTAETIGT' },
    ]);
  });

  it('T25: Tagesübersicht Montag → Anna 8–13, Ben 8–17', () => {
    // Arrange
    const members: TeamMember[] = [
      { userId: 3, displayName: 'Anna Test', data: person(annaModel()) },
      { userId: 4, displayName: 'Ben Beispiel', data: person(benModel()) },
    ];

    // Act
    const plan = staffPlan(members, WEEK.monday);

    // Assert
    expect(plan.map((line) => line.childBlocks.map((block) => [block.startMin, block.endMin]))).toEqual([
      [[at(8), at(13)]],
      [[at(8), at(17)]],
    ]);
  });

  it('lists entries that a closure hides, only on workdays', () => {
    // Arrange
    const closure = { startDate: WEEK.monday, endDate: WEEK.sunday, label: 'Betriebsferien' };
    const members: TeamMember[] = [
      { userId: 3, displayName: 'Anna Test', data: person(annaModel(), { closures: [closure], entries: [vz(WEEK.monday, at(15), at(16))] }) },
      { userId: 4, displayName: 'Ben Beispiel', data: person(benModel(), { closures: [closure], entries: [vz(WEEK.friday, at(9), at(10))] }) },
    ];

    // Act
    const hidden = entriesHiddenByClosures(members, WEEK.monday, WEEK.sunday);

    // Assert
    expect(hidden).toEqual([{ userId: 3, displayName: 'Anna Test', date: WEEK.monday, entryCount: 1 }]);
  });

  it('counts confirmed vacation days, not open ones', () => {
    // Arrange
    const data = person(annaModel(), {
      absences: [absence(WEEK.monday, 'URLAUB'), absence(WEEK.tuesday, 'URLAUB', 'OFFEN'), absence(WEEK.wednesday, 'KRANK')],
    });

    // Act
    const vacation = vacationOverview(data, 2026);

    // Assert
    expect(vacation.takenDays).toBe(1);
    expect(vacation.remainingDays).toBe(29);
  });
});
