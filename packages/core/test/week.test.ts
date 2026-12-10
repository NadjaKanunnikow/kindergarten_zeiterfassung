import { describe, expect, it } from 'vitest';
import { computeDay, dayInputFor } from '../src/day';
import { computeBalanceUntil } from '../src/month';
import type { Entry } from '../src/types';
import { computeWeek } from '../src/week';
import { absence, annaModel, at, benModel, overtime, person, vz, WEEK } from './fixtures';

describe('day and week calculation (F02, F03, F07, F13, F15)', () => {
  it('T3: Anna ohne Einträge → 25:00; Mi Zeit am Kind 8–12 → Mi 4:00, Woche 24:00', () => {
    // Arrange
    const adjustment: Entry = { date: WEEK.wednesday, kind: 'KIND_ANPASSUNG', startMin: at(8), endMin: at(12) };

    // Act
    const weekBefore = computeWeek(person(annaModel()), WEEK.monday);
    const weekAfter = computeWeek(person(annaModel(), { entries: [adjustment] }), WEEK.monday);

    // Assert
    expect(weekBefore.actualMinutes).toBe(25 * 60);
    expect(weekAfter.days[2].actualMinutes).toBe(4 * 60);
    expect(weekAfter.actualMinutes).toBe(24 * 60);
  });

  it('T5: 8–13 + VZ Einkauf 16–17 + Protokoll 17–17:15 → 6:15, keine Pause', () => {
    // Arrange
    const data = person(annaModel(), {
      entries: [vz(WEEK.monday, at(16), at(17), 'Einkauf'), vz(WEEK.monday, at(17), at(17, 15), 'Protokoll')],
    });

    // Act
    const day = computeDay(dayInputFor(data, WEEK.monday));

    // Assert
    expect(day.actualMinutes).toBe(375);
    expect(day.pauseMinutes).toBe(0);
  });

  it('T7: 25:00 + VZ Mo 15–16, Mi 16:15–17, Mi 18–19 → Ist 27:45, Soll 27:00, +0:45', () => {
    // Arrange
    const data = person(annaModel(), {
      entries: [vz(WEEK.monday, at(15), at(16)), vz(WEEK.wednesday, at(16, 15), at(17)), vz(WEEK.wednesday, at(18), at(19))],
    });

    // Act
    const week = computeWeek(data, WEEK.monday);

    // Assert
    expect(week.actualMinutes).toBe(27 * 60 + 45);
    expect(week.targetMinutes).toBe(27 * 60);
    expect(week.balanceMinutes).toBe(45);
    expect(week.vzOpenMinutes).toBe(0);
  });

  it('T8: Di Überstunden 13:00–14:30 „Vertretung“ + VZ 2:00 → Di 6:00 (Pause 30), Woche 28:00, +1:00', () => {
    // Arrange
    const data = person(annaModel(), {
      entries: [overtime(WEEK.tuesday, at(13), at(14, 30), 'Vertretung'), vz(WEEK.thursday, at(15), at(17))],
    });

    // Act
    const week = computeWeek(data, WEEK.monday);

    // Assert
    expect(week.days[1].actualMinutes).toBe(360);
    expect(week.days[1].pauseMinutes).toBe(30);
    expect(week.actualMinutes).toBe(28 * 60);
    expect(week.balanceMinutes).toBe(60);
  });

  it('T9: Mo Urlaub, Di–Fr 20:00, VZ 1:30 → Ist 26:54, −0:06', () => {
    // Arrange
    const data = person(annaModel(), {
      absences: [absence(WEEK.monday, 'URLAUB')],
      entries: [vz(WEEK.tuesday, at(15), at(16, 30))],
    });

    // Act
    const week = computeWeek(data, WEEK.monday);

    // Assert
    expect(week.days[0].actualMinutes).toBe(324);
    expect(week.days[0].absence).toBe('URLAUB');
    expect(week.actualMinutes).toBe(26 * 60 + 54);
    expect(week.balanceMinutes).toBe(-6);
  });

  it('T10: ganze Woche krank → Ist 27:00, 0:00', () => {
    // Arrange
    const sickDays = [WEEK.monday, WEEK.tuesday, WEEK.wednesday, WEEK.thursday, WEEK.friday].map((date) => absence(date, 'KRANK'));
    const data = person(annaModel(), { absences: sickDays });

    // Act
    const week = computeWeek(data, WEEK.monday);

    // Assert
    expect(week.actualMinutes).toBe(27 * 60);
    expect(week.balanceMinutes).toBe(0);
  });

  it('T11: Do Fortbildung 9:00–15:30 + VZ 2:00 → Do 6:00, Woche 28:00, +1:00', () => {
    // Arrange
    const training: Entry = { date: WEEK.thursday, kind: 'FORTBILDUNG', startMin: at(9), endMin: at(15, 30), note: 'Sprachförderung' };
    const data = person(annaModel(), { entries: [training, vz(WEEK.monday, at(15), at(17))] });

    // Act
    const week = computeWeek(data, WEEK.monday);

    // Assert
    expect(week.days[3].actualMinutes).toBe(360);
    expect(week.days[3].blocks.some((block) => block.kind === 'KIND')).toBe(false);
    expect(week.actualMinutes).toBe(28 * 60);
    expect(week.balanceMinutes).toBe(60);
  });

  it('T12a: Feiertag Montag (Ostermontag 2026) zählt bei Anna 5:24', () => {
    // Act
    const day = computeDay(dayInputFor(person(annaModel()), '2026-04-06'));

    // Assert
    expect(day.absence).toBe('FEIERTAG');
    expect(day.holidayName).toBe('Ostermontag');
    expect(day.actualMinutes).toBe(324);
    expect(day.targetMinutes).toBe(324);
  });

  it('T12b: Feiertag Freitag (Karfreitag 2026) bei Ben → Soll 0, Ist 0', () => {
    // Act
    const day = computeDay(dayInputFor(person(benModel()), '2026-04-03'));

    // Assert
    expect(day.absence).toBeNull();
    expect(day.targetMinutes).toBe(0);
    expect(day.actualMinutes).toBe(0);
  });

  it('T14: Stand +10:00; Fr Freizeitausgleich, Mo–Do 20:00 + VZ 1:36 → Ist 21:36, −5:24, Stand +4:36', () => {
    // Arrange
    const previousWeekOvertime = ['2026-11-09', '2026-11-10', '2026-11-11', '2026-11-12'].map((date) => overtime(date, at(13), at(16)));
    const data = person(annaModel('2026-11-09'), {
      entries: [...previousWeekOvertime, overtime('2026-11-13', at(13), at(15, 30)), vz(WEEK.monday, at(15), at(16, 36))],
      absences: [absence(WEEK.friday, 'FREIZEITAUSGLEICH')],
    });

    // Act
    const balanceBefore = computeBalanceUntil(data, '2026-11-15');
    const week = computeWeek(data, WEEK.monday);
    const balanceAfter = computeBalanceUntil(data, WEEK.sunday);

    // Assert
    expect(balanceBefore).toBe(10 * 60);
    expect(week.days[4].actualMinutes).toBe(0);
    expect(week.actualMinutes).toBe(21 * 60 + 36);
    expect(week.balanceMinutes).toBe(-324);
    expect(balanceAfter).toBe(4 * 60 + 36);
  });

  it('T17: Eintrag 15–16 → 15–16:30 → Wochensaldo sofort +0:30', () => {
    // Arrange
    const original = vz(WEEK.monday, at(15), at(16));
    const changed = { ...original, endMin: at(16, 30) };

    // Act
    const before = computeWeek(person(annaModel(), { entries: [original] }), WEEK.monday);
    const after = computeWeek(person(annaModel(), { entries: [changed] }), WEEK.monday);

    // Assert
    expect(after.balanceMinutes - before.balanceMinutes).toBe(30);
  });

  it('T24: Fr Urlaub offen zählt nicht, nach Bestätigung 5:24', () => {
    // Act
    const openDay = computeDay(dayInputFor(person(annaModel(), { absences: [absence(WEEK.friday, 'URLAUB', 'OFFEN')] }), WEEK.friday));
    const confirmedDay = computeDay(dayInputFor(person(annaModel(), { absences: [absence(WEEK.friday, 'URLAUB', 'BESTAETIGT')] }), WEEK.friday));

    // Assert
    expect(openDay.absence).toBeNull();
    expect(openDay.pendingAbsence?.status).toBe('OFFEN');
    expect(openDay.actualMinutes).toBe(300);
    expect(confirmedDay.absence).toBe('URLAUB');
    expect(confirmedDay.actualMinutes).toBe(324);
  });

  it('keeps entries on a later closure day as ignored blocks, so they stay visible', () => {
    // Arrange
    const data = person(annaModel(), {
      entries: [vz(WEEK.monday, at(15), at(16))],
      closures: [{ startDate: WEEK.monday, endDate: WEEK.monday, label: 'Betriebsferien' }],
    });

    // Act
    const day = computeDay(dayInputFor(data, WEEK.monday));

    // Assert
    expect(day.absence).toBe('BETRIEBSFERIEN');
    expect(day.actualMinutes).toBe(324);
    expect(day.blocks).toEqual([]);
    expect(day.ignoredBlocks.map((block) => [block.startMin, block.endMin])).toEqual([[at(15), at(16)]]);
  });

  it('reduces the open Verfügungszeit by the share of absence days', () => {
    // Arrange
    const sickWeek = person(annaModel(), {
      absences: [WEEK.monday, WEEK.tuesday, WEEK.wednesday, WEEK.thursday, WEEK.friday].map((date) => absence(date, 'KRANK')),
    });
    const vacationMonday = person(annaModel(), { absences: [absence(WEEK.monday, 'URLAUB')] });

    // Act
    const sick = computeWeek(sickWeek, WEEK.monday);
    const oneDayOff = computeWeek(vacationMonday, WEEK.monday);

    // Assert
    expect(sick.vzOpenMinutes).toBe(0);
    expect(oneDayOff.vzPlannedMinutes).toBe(96);
  });

  it('shows the open Verfügungszeit of the week', () => {
    // Arrange
    const data = person(annaModel(), { entries: [vz(WEEK.monday, at(15), at(15, 45))] });

    // Act
    const week = computeWeek(data, WEEK.wednesday);

    // Assert
    expect(week.startDate).toBe(WEEK.monday);
    expect(week.vzOpenMinutes).toBe(75);
  });
});
