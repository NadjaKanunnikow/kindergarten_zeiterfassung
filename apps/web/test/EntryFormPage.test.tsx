import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../src/api';
import { EntryFormPage } from '../src/pages/EntryFormPage';

vi.mock('../src/api', () => ({
  api: { createEntry: vi.fn(), updateEntry: vi.fn(), entry: vi.fn(), deleteEntry: vi.fn() },
}));

vi.mock('../src/auth', () => ({
  useCurrentUser: () => ({ id: 3, displayName: 'Anna Test', role: 'MITARBEITER', jobTitle: null, teamId: null, active: true }),
}));

function renderForm() {
  render(
    <MemoryRouter initialEntries={['/eintragen?datum=2026-11-16']}>
      <Routes>
        <Route path="/eintragen" element={<EntryFormPage />} />
        <Route path="/" element={<p>Woche</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

async function fillTimes(start: string, end: string) {
  const user = userEvent.setup();
  const [startInput, endInput] = screen.getAllByDisplayValue('') as HTMLInputElement[];
  await user.type(startInput, start);
  await user.type(endInput, end);
  return user;
}

describe('EntryFormPage', () => {
  beforeEach(() => {
    vi.mocked(api.createEntry).mockReset();
  });

  it('T6a (web): VZ ohne Dropdown → Fehlermeldung, nichts gespeichert', async () => {
    // Arrange
    renderForm();
    const user = await fillTimes('15:00', '16:00');

    // Act
    await user.click(screen.getByRole('button', { name: 'Speichern' }));

    // Assert
    expect(screen.getByRole('alert')).toHaveTextContent('Bitte einen Grund aus der Liste wählen.');
    expect(api.createEntry).not.toHaveBeenCalled();
  });

  it('T6b (web): Von 17:00 Bis 16:00 → Fehlermeldung, nichts gespeichert', async () => {
    // Arrange
    renderForm();
    const user = await fillTimes('17:00', '16:00');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Grund' }), 'Einkauf');

    // Act
    await user.click(screen.getByRole('button', { name: 'Speichern' }));

    // Assert
    expect(screen.getByRole('alert')).toHaveTextContent('„Bis“ muss nach „Von“ liegen.');
    expect(api.createEntry).not.toHaveBeenCalled();
  });

  it('saves a valid Verfügungszeit and returns to the week', async () => {
    // Arrange
    vi.mocked(api.createEntry).mockResolvedValue({ id: 1, userId: 3, date: '2026-11-16', kind: 'VERFUEGUNGSZEIT', startMin: 900, endMin: 960 });
    renderForm();
    const user = await fillTimes('15:00', '16:00');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Grund' }), 'Einkauf');

    // Act
    await user.click(screen.getByRole('button', { name: 'Speichern' }));

    // Assert
    expect(api.createEntry).toHaveBeenCalledWith(
      { date: '2026-11-16', kind: 'VERFUEGUNGSZEIT', startMin: 900, endMin: 960, category: 'Einkauf', note: null },
      undefined,
    );
    expect(await screen.findByText('Woche')).toBeInTheDocument();
  });

  it('turns "1600" into "16:00" while typing', async () => {
    // Arrange
    renderForm();
    const [startInput] = screen.getAllByDisplayValue('') as HTMLInputElement[];
    const user = userEvent.setup();

    // Act
    await user.type(startInput, '1600');

    // Assert
    expect(startInput).toHaveValue('16:00');
  });

  it('does not offer the Zeit am Kind to an employee', () => {
    // Act
    renderForm();

    // Assert
    expect(screen.queryByLabelText(/Zeit am Kind/)).not.toBeInTheDocument();
    expect(screen.getByLabelText('Verfügungszeit')).toBeChecked();
  });
});
