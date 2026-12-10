import { describe, expect, it } from 'vitest';
import { dayInputFor } from '../src/day';
import { buildMonthReport } from '../src/month';
import {
  canEdit,
  canEditEntry,
  canManage,
  canRead,
  deadlineError,
  entryInputSchema,
  isExpired,
  isWithinDeadline,
  retentionCutoff,
  teamInputSchema,
  validateAbsenceForDay,
  validateEntryForDay,
  workModelInputSchema,
} from '../src/rules';
import type { Actor, Entry } from '../src/types';
import { absence, annaModel, at, overtime, person, vz, WEEK } from './fixtures';

const SUN_TEAM = 1;
const MOON_TEAM = 2;
const anna: Actor = { id: 3, role: 'MITARBEITER', teamId: SUN_TEAM };
const ben: Actor = { id: 4, role: 'MITARBEITER', teamId: SUN_TEAM };
const clara: Actor = { id: 5, role: 'MITARBEITER', teamId: MOON_TEAM };
const teamLead: Actor = { id: 2, role: 'TEAMLEITUNG', teamId: SUN_TEAM };
const management: Actor = { id: 1, role: 'ADMIN', teamId: null };

describe('entry input (F08, F09)', () => {
  it('T6a: VZ ohne Dropdown → Fehler', () => {
    // Act
    const result = entryInputSchema.safeParse({ date: WEEK.monday, kind: 'VERFUEGUNGSZEIT', startMin: at(15), endMin: at(16) });

    // Assert
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe('Bitte einen Grund aus der Liste wählen.');
  });

  it('T6b: Von 17:00 Bis 16:00 → Fehler', () => {
    // Act
    const result = entryInputSchema.safeParse({ date: WEEK.monday, kind: 'VERFUEGUNGSZEIT', startMin: at(17), endMin: at(16), category: 'Einkauf' });

    // Assert
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => issue.message)).toContain('„Bis“ muss nach „Von“ liegen.');
  });

  it('requires a free text for "Sonstiges"', () => {
    // Act
    const withoutNote = entryInputSchema.safeParse({ date: WEEK.monday, kind: 'UEBERSTUNDEN', startMin: at(13), endMin: at(14), category: 'Sonstiges' });
    const withNote = entryInputSchema.safeParse({ date: WEEK.monday, kind: 'UEBERSTUNDEN', startMin: at(13), endMin: at(14), category: 'Sonstiges', note: 'Fest' });

    // Assert
    expect(withoutNote.success).toBe(false);
    expect(withNote.success).toBe(true);
  });

  it('rejects an overtime category for Verfügungszeit', () => {
    // Act
    const result = entryInputSchema.safeParse({ date: WEEK.monday, kind: 'VERFUEGUNGSZEIT', startMin: at(15), endMin: at(16), category: 'Vertretung' });

    // Assert
    expect(result.success).toBe(false);
  });
});

describe('day validation', () => {
  it('rejects an overlap with the planned child time', () => {
    // Arrange
    const day = dayInputFor(person(annaModel()), WEEK.monday);

    // Act
    const errors = validateEntryForDay(vz(WEEK.monday, at(12), at(14)), day);

    // Assert
    expect(errors).toEqual(['Die Zeit überschneidet sich mit 8:00–13:00 Uhr.']);
  });

  it('allows a block that starts when the child time ends', () => {
    // Arrange
    const day = dayInputFor(person(annaModel()), WEEK.monday);

    // Act
    const errors = validateEntryForDay(vz(WEEK.monday, at(13), at(14)), day);

    // Assert
    expect(errors).toEqual([]);
  });

  it('rejects an overlap with another entry but allows a child-time adjustment over the plan', () => {
    // Arrange
    const day = dayInputFor(person(annaModel(), { entries: [vz(WEEK.monday, at(15), at(16))] }), WEEK.monday);
    const adjustment: Entry = { date: WEEK.monday, kind: 'KIND_ANPASSUNG', startMin: at(7), endMin: at(12) };

    // Act
    const overlapErrors = validateEntryForDay(vz(WEEK.monday, at(15, 30), at(17)), day);
    const adjustmentErrors = validateEntryForDay(adjustment, day);

    // Assert
    expect(overlapErrors).toHaveLength(1);
    expect(adjustmentErrors).toEqual([]);
  });

  it('rejects an entry when the day would have more than 10 hours after the break', () => {
    // Arrange
    const day = dayInputFor(person(annaModel()), WEEK.monday);

    // Act
    const tooLong = validateEntryForDay(overtime(WEEK.monday, at(13), at(18, 46)), day);
    const exactlyTen = validateEntryForDay(overtime(WEEK.monday, at(13), at(18, 45)), day);

    // Assert
    expect(tooLong[0]).toContain('höchstens 10 Std.');
    expect(exactlyTen).toEqual([]);
  });

  it('allows a training over the planned child time, because training replaces it', () => {
    // Arrange
    const day = dayInputFor(person(annaModel()), WEEK.thursday);
    const training: Entry = { date: WEEK.thursday, kind: 'FORTBILDUNG', startMin: at(9), endMin: at(15, 30) };

    // Act
    const errors = validateEntryForDay(training, day);

    // Assert
    expect(errors).toEqual([]);
  });

  it('rejects times on an absence day and on a holiday', () => {
    // Arrange
    const vacationDay = dayInputFor(person(annaModel(), { absences: [absence(WEEK.monday, 'URLAUB')] }), WEEK.monday);
    const holiday = dayInputFor(person(annaModel()), '2026-04-06');

    // Act
    const vacationErrors = validateEntryForDay(vz(WEEK.monday, at(15), at(16)), vacationDay);
    const holidayErrors = validateEntryForDay(vz('2026-04-06', at(15), at(16)), holiday);

    // Assert
    expect(vacationErrors[0]).toContain('Urlaub');
    expect(holidayErrors[0]).toContain('Feiertag');
  });

  it('rejects absences on free days, holidays and days with entries', () => {
    // Act
    const saturday = validateAbsenceForDay(dayInputFor(person(annaModel()), '2026-11-21'));
    const holiday = validateAbsenceForDay(dayInputFor(person(annaModel()), '2026-04-06'));
    const withEntries = validateAbsenceForDay(dayInputFor(person(annaModel(), { entries: [vz(WEEK.monday, at(15), at(16))] }), WEEK.monday));
    const normal = validateAbsenceForDay(dayInputFor(person(annaModel()), WEEK.monday));

    // Assert
    expect(saturday).toHaveLength(1);
    expect(holiday).toHaveLength(1);
    expect(withEntries).toHaveLength(1);
    expect(normal).toEqual([]);
  });

  it('rejects a work model with overlapping blocks on one weekday', () => {
    // Act
    const result = workModelInputSchema.safeParse({
      validFrom: '2026-01-01',
      vzMinutesPerWeek: 120,
      vacationDaysPerYear: 30,
      blocks: [
        { weekday: 1, startMin: at(8), endMin: at(13) },
        { weekday: 1, startMin: at(12), endMin: at(14) },
      ],
    });

    // Assert
    expect(result.success).toBe(false);
  });
});

describe('team input', () => {
  it('requires a team name', () => {
    // Act
    const empty = teamInputSchema.safeParse({ name: '  ' });
    const valid = teamInputSchema.safeParse({ name: ' Sonnengruppe ' });

    // Assert
    expect(empty.success).toBe(false);
    expect(valid.data?.name).toBe('Sonnengruppe');
  });
});

describe('deadline (F17, F18)', () => {
  it('T15: Frist 10.; am 05.11. Nachtrag für 28.10. 17–18 → erlaubt, Oktober +1:00', () => {
    // Arrange
    const before = person(annaModel('2026-10-01'));
    const after = person(annaModel('2026-10-01'), { entries: [vz('2026-10-28', at(17), at(18))] });

    // Act
    const allowed = isWithinDeadline('2026-10-28', '2026-11-05', 10);
    const octoberDifference = buildMonthReport(after, '2026-10').balanceMinutes - buildMonthReport(before, '2026-10').balanceMinutes;

    // Assert
    expect(allowed).toBe(true);
    expect(octoberDifference).toBe(60);
  });

  it('T16: am 11.11. für 28.10. → abgelehnt mit Hinweis; bei Frist 0 erlaubt', () => {
    // Act
    const rejected = isWithinDeadline('2026-10-28', '2026-11-11', 10);
    const message = deadlineError('2026-10-28', '2026-11-11', 10);
    const unlimited = isWithinDeadline('2026-10-28', '2026-11-11', 0);

    // Assert
    expect(rejected).toBe(false);
    expect(message).toContain('10.11.2026');
    expect(unlimited).toBe(true);
  });

  it('allows the deadline day itself and entries for the current month', () => {
    // Act & Assert
    expect(isWithinDeadline('2026-10-28', '2026-11-10', 10)).toBe(true);
    expect(isWithinDeadline('2026-11-02', '2026-11-30', 10)).toBe(true);
    expect(isWithinDeadline('2026-12-24', '2026-11-30', 10)).toBe(true);
  });
});

describe('permissions (F05)', () => {
  it('T18: Anna liest Ben nein; Teamleitung liest eigenes Team ja, anderes Team nein; Teamleitung ändert Annas Eintrag nein; Anna legt Mitarbeiter an nein', () => {
    // Act & Assert
    expect(canRead(anna, ben)).toBe(false);
    expect(canRead(teamLead, anna)).toBe(true);
    expect(canRead(teamLead, ben)).toBe(true);
    expect(canRead(teamLead, clara)).toBe(false);
    expect(canEdit(teamLead, anna.id)).toBe(false);
    expect(canManage(anna)).toBe(false);
  });

  it('lets the management read every team and everybody read themselves', () => {
    // Act & Assert
    expect(canRead(management, clara)).toBe(true);
    expect(canRead(clara, clara)).toBe(true);
  });

  it('lets a team lead without a team read only herself', () => {
    // Arrange
    const leadWithoutTeam: Actor = { id: 6, role: 'TEAMLEITUNG', teamId: null };
    const personWithoutTeam: Actor = { id: 7, role: 'MITARBEITER', teamId: null };

    // Act & Assert
    expect(canRead(leadWithoutTeam, personWithoutTeam)).toBe(false);
    expect(canRead(leadWithoutTeam, leadWithoutTeam)).toBe(true);
  });

  it('lets everybody edit only their own times, also the management', () => {
    // Act & Assert
    expect(canEdit(anna, anna.id)).toBe(true);
    expect(canEdit(management, anna.id)).toBe(false);
    expect(canManage(management)).toBe(true);
  });

  it('lets only the management adjust the Zeit am Kind, for everybody (F07)', () => {
    // Act & Assert
    expect(canEditEntry(anna, anna.id, 'KIND_ANPASSUNG')).toBe(false);
    expect(canEditEntry(teamLead, anna.id, 'KIND_ANPASSUNG')).toBe(false);
    expect(canEditEntry(management, anna.id, 'KIND_ANPASSUNG')).toBe(true);
    expect(canEditEntry(management, anna.id, 'VERFUEGUNGSZEIT')).toBe(false);
    expect(canEditEntry(anna, anna.id, 'UEBERSTUNDEN')).toBe(true);
  });
});

describe('retention (F06)', () => {
  it('T19: today 01.12.2026 → 30.11.2024 weg, 02.12.2024 bleibt', () => {
    // Act & Assert
    expect(retentionCutoff('2026-12-01', 24)).toBe('2024-12-01');
    expect(isExpired('2024-11-30', '2026-12-01', 24)).toBe(true);
    expect(isExpired('2024-12-01', '2026-12-01', 24)).toBe(false);
    expect(isExpired('2024-12-02', '2026-12-01', 24)).toBe(false);
  });
});
