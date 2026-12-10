import { describe, expect, it } from 'vitest';
import { applyPauseRule } from '../src/pause';
import { at } from './fixtures';

describe('applyPauseRule (F16)', () => {
  it('T4a: 8–14 → 6:00 (keine Pause)', () => {
    // Act
    const result = applyPauseRule([{ startMin: at(8), endMin: at(14) }]);

    // Assert
    expect(result.netMinutes).toBe(360);
    expect(result.deductionMinutes).toBe(0);
  });

  it('T4b: 8:00–15:00 → 6:30 (30 Min. Pause)', () => {
    // Act
    const result = applyPauseRule([{ startMin: at(8), endMin: at(15) }]);

    // Assert
    expect(result.netMinutes).toBe(390);
    expect(result.deductionMinutes).toBe(30);
  });

  it('T4c: 8–13 + 14–17 → 8:00 (Lücke 1 Std. ist Pause genug)', () => {
    // Act
    const result = applyPauseRule([
      { startMin: at(14), endMin: at(17) },
      { startMin: at(8), endMin: at(13) },
    ]);

    // Assert
    expect(result.netMinutes).toBe(480);
    expect(result.takenMinutes).toBe(60);
    expect(result.deductionMinutes).toBe(0);
  });

  it('T4d: 8–17 → 8:30 (genau 9 Std. → 30 Min.)', () => {
    // Act
    const result = applyPauseRule([{ startMin: at(8), endMin: at(17) }]);

    // Assert
    expect(result.netMinutes).toBe(510);
  });

  it('T4e: 8–18:30 → 9:45 (45 Min. Pause)', () => {
    // Act
    const result = applyPauseRule([{ startMin: at(8), endMin: at(18, 30) }]);

    // Assert
    expect(result.netMinutes).toBe(585);
    expect(result.deductionMinutes).toBe(45);
  });

  it('gaps shorter than 15 minutes do not count as break', () => {
    // Act
    const result = applyPauseRule([
      { startMin: at(8), endMin: at(12) },
      { startMin: at(12, 10), endMin: at(15) },
    ]);

    // Assert
    expect(result.takenMinutes).toBe(0);
    expect(result.deductionMinutes).toBe(30);
  });

  it('a partial break of 20 minutes reduces the deduction to 10', () => {
    // Act
    const result = applyPauseRule([
      { startMin: at(8), endMin: at(12) },
      { startMin: at(12, 20), endMin: at(15) },
    ]);

    // Assert
    expect(result.deductionMinutes).toBe(10);
  });
});
