import { describe, expect, it } from 'vitest';
import { dailyTargetMinutes } from '../src/dailyTarget';
import {
  addDays,
  addMonths,
  formatBalance,
  parseTimeInput,
  formatDuration,
  formatTime,
  isIsoDate,
  isoWeekday,
  parseTime,
  startOfWeek,
} from '../src/time';
import { annaModel } from './fixtures';

describe('parseTimeInput', () => {
  it('accepts the short forms people type', () => {
    // Act & Assert
    expect(parseTimeInput('16')).toBe(16 * 60);
    expect(parseTimeInput('1600')).toBe(16 * 60);
    expect(parseTimeInput('930')).toBe(9 * 60 + 30);
    expect(parseTimeInput('16:30')).toBe(16 * 60 + 30);
    expect(parseTimeInput('16.30')).toBe(16 * 60 + 30);
    expect(parseTimeInput(' 8,15 ')).toBe(8 * 60 + 15);
  });

  it('rejects invalid times', () => {
    // Act & Assert
    expect(parseTimeInput('')).toBeNull();
    expect(parseTimeInput('25')).toBeNull();
    expect(parseTimeInput('1675')).toBeNull();
    expect(parseTimeInput('abc')).toBeNull();
  });
});

describe('time', () => {
  it('T28a: 3 × 0:20 → "1 Std. 0 Min."', () => {
    // Arrange
    const total = 20 + 20 + 20;

    // Act
    const text = formatDuration(total);

    // Assert
    expect(text).toBe('1 Std. 0 Min.');
  });

  it('T28b: 27:00 / 5 → "5 Std. 24 Min."', () => {
    // Act
    const text = formatDuration(dailyTargetMinutes(annaModel()));

    // Assert
    expect(text).toBe('5 Std. 24 Min.');
  });

  it('T28c: balances with sign, zero without sign, real minus sign', () => {
    // Act & Assert
    expect(formatBalance(45)).toBe('+0 Std. 45 Min.');
    expect(formatBalance(-6)).toBe('−0 Std. 6 Min.');
    expect(formatBalance(0)).toBe('0 Std. 0 Min.');
    expect(formatDuration(45)).toBe('0 Std. 45 Min.');
  });

  it('parses and formats clock times', () => {
    // Act & Assert
    expect(parseTime('8:00')).toBe(480);
    expect(parseTime('08:15')).toBe(495);
    expect(parseTime('24:00')).toBe(1440);
    expect(parseTime('25:00')).toBeNull();
    expect(parseTime('8.00')).toBeNull();
    expect(formatTime(990)).toBe('16:30');
  });

  it('calculates calendar values in ISO dates', () => {
    // Act & Assert
    expect(isoWeekday('2026-11-16')).toBe(1);
    expect(isoWeekday('2026-11-22')).toBe(7);
    expect(startOfWeek('2026-11-22')).toBe('2026-11-16');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addMonths('2026-03-31', -1)).toBe('2026-02-28');
    expect(isIsoDate('2026-02-30')).toBe(false);
    expect(isIsoDate('2026-02-28')).toBe(true);
  });
});
