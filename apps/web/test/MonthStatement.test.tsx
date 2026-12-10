import { computeMonth, type WorkModel } from '@kita/core';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { MonthView } from '../src/api';
import { MonthStatement } from '../src/pages/MonthPage';

const annaModel: WorkModel = {
  validFrom: '2025-11-01',
  vzMinutesPerWeek: 120,
  vacationDaysPerYear: 30,
  blocks: [1, 2, 3, 4, 5].map((weekday) => ({ weekday, startMin: 480, endMin: 780 })),
};

function vz(date: string, startMin: number, endMin: number) {
  return { date, kind: 'VERFUEGUNGSZEIT' as const, startMin, endMin, category: 'Einkauf' };
}

describe('MonthStatement', () => {
  it('T20 (web): Übertrag +3:15, Soll 108:00, Ist 106:30, Monat −1:30, neuer Stand +1:45', () => {
    // Arrange
    const month = computeMonth(
      {
        models: [annaModel],
        entries: [vz('2025-11-03', 840, 930), vz('2025-11-04', 840, 930), vz('2025-11-05', 840, 930), vz('2025-11-06', 840, 930), vz('2025-11-07', 840, 870)],
        absences: [],
        closures: [],
      },
      '2025-11',
      195,
    );
    const view: MonthView = { user: { id: 3, displayName: 'Anna Test', role: 'MITARBEITER', jobTitle: 'Zweitkraft', teamId: null, active: true }, month };

    // Act
    render(<MonthStatement view={view} />);

    // Assert
    expect(screen.getByRole('heading')).toHaveTextContent('Monatsnachweis November 2025');
    expect(screen.getByTestId('carry-over')).toHaveTextContent('+3 Std. 15 Min.');
    expect(screen.getByTestId('target')).toHaveTextContent('108 Std. 0 Min.');
    expect(screen.getByTestId('actual')).toHaveTextContent('106 Std. 30 Min.');
    expect(screen.getByTestId('month-balance')).toHaveTextContent('−1 Std. 30 Min.');
    expect(screen.getByTestId('new-balance')).toHaveTextContent('+1 Std. 45 Min.');
    expect(screen.getAllByRole('row')).toHaveLength(31);
  });
});
