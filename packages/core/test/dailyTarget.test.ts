import { describe, expect, it } from 'vitest';
import { dailyTargetMinutes, findModelForDate, weeklyChildMinutes } from '../src/dailyTarget';
import { formatDuration } from '../src/time';
import { annaModel, at, benModel } from './fixtures';

describe('dailyTarget (F12)', () => {
  it('T1: Anna → Tagesarbeitszeit 5:24, Anzeige "5 Std. 24 Min."', () => {
    // Act
    const target = dailyTargetMinutes(annaModel());

    // Assert
    expect(weeklyChildMinutes(annaModel())).toBe(25 * 60);
    expect(target).toBe(324);
    expect(formatDuration(target)).toBe('5 Std. 24 Min.');
  });

  it('T2: Ben → 6:45 (Zeit am Kind nach Pausenregel 23:00)', () => {
    // Act
    const target = dailyTargetMinutes(benModel());

    // Assert
    expect(weeklyChildMinutes(benModel())).toBe(23 * 60);
    expect(target).toBe(405);
  });

  it('rounds a remainder down to whole minutes', () => {
    // Arrange
    const model = { ...annaModel(), vzMinutesPerWeek: 122 };

    // Act
    const target = dailyTargetMinutes(model);

    // Assert
    expect(target).toBe(324);
  });

  it('uses the model that is valid on the date', () => {
    // Arrange
    const oldModel = annaModel('2025-01-01');
    const newModel = { ...annaModel('2026-06-01'), blocks: [{ weekday: 1, startMin: at(8), endMin: at(12) }] };

    // Act & Assert
    expect(findModelForDate([newModel, oldModel], '2026-05-31')).toBe(oldModel);
    expect(findModelForDate([newModel, oldModel], '2026-06-01')).toBe(newModel);
    expect(findModelForDate([newModel, oldModel], '2024-12-31')).toBeNull();
  });
});
