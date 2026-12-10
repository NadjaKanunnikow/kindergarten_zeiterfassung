import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { api, ApiError } from '../src/api';
import { UserEditPage } from '../src/pages/UserEditPage';

vi.mock('../src/api', async (importOriginal) => {
  const original = await importOriginal<typeof import('../src/api')>();
  return {
    ...original,
    api: { createUser: vi.fn(), user: vi.fn(), updateUser: vi.fn(), addWorkModel: vi.fn(), teams: vi.fn().mockResolvedValue([{ id: 1, name: 'Sonnengruppe' }]) },
  };
});

const NAME_LABEL = 'Name (damit meldet sich die Person an)';

function renderPage(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/leitung/person/:id" element={<UserEditPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('UserEditPage', () => {
  it('clears the old error message and the start password after creating a person', async () => {
    // Arrange
    const user = userEvent.setup();
    vi.mocked(api.createUser)
      .mockRejectedValueOnce(new ApiError(400, 'Den Namen „Anna Test“ gibt es schon.'))
      .mockResolvedValueOnce({ id: 6, displayName: 'Clara Probe', role: 'MITARBEITER', jobTitle: null, teamId: null, active: true });
    vi.mocked(api.user).mockResolvedValue({
      user: { id: 6, displayName: 'Clara Probe', role: 'MITARBEITER', jobTitle: null, teamId: null, active: true },
      models: [],
    });
    renderPage('/leitung/person/neu');
    await user.type(screen.getByLabelText(NAME_LABEL), 'Anna Test');
    await user.type(screen.getByLabelText('Startpasswort (mindestens 8 Zeichen)'), 'Startpasswort1');
    await user.click(screen.getByRole('button', { name: /Anlegen/ }));
    expect(await screen.findByText('Den Namen „Anna Test“ gibt es schon.')).toBeInTheDocument();
    await user.clear(screen.getByLabelText(NAME_LABEL));
    await user.type(screen.getByLabelText(NAME_LABEL), 'Clara Probe');

    // Act
    await user.click(screen.getByRole('button', { name: /Anlegen/ }));

    // Assert
    expect(await screen.findByLabelText('Neues Passwort (leer lassen = unverändert)')).toHaveValue('');
    expect(screen.queryByText('Den Namen „Anna Test“ gibt es schon.')).not.toBeInTheDocument();
  });

  it('creates a person in the chosen team', async () => {
    // Arrange
    const user = userEvent.setup();
    vi.mocked(api.createUser).mockReset().mockResolvedValue({ id: 7, displayName: 'Clara Probe', role: 'MITARBEITER', jobTitle: null, teamId: 1, active: true });
    vi.mocked(api.user).mockResolvedValue({ user: { id: 7, displayName: 'Clara Probe', role: 'MITARBEITER', jobTitle: null, teamId: 1, active: true }, models: [] });
    renderPage('/leitung/person/neu');
    await user.type(screen.getByLabelText(NAME_LABEL), 'Clara Probe');
    await user.type(screen.getByLabelText('Startpasswort (mindestens 8 Zeichen)'), 'Startpasswort1');
    await user.selectOptions(screen.getByLabelText('Team'), await screen.findByRole('option', { name: 'Sonnengruppe' }));

    // Act
    await user.click(screen.getByRole('button', { name: /Anlegen/ }));

    // Assert
    expect(api.createUser).toHaveBeenCalledWith(expect.objectContaining({ displayName: 'Clara Probe', teamId: 1 }));
  });

  it('shows the typed password after a click on "Anzeigen"', async () => {
    // Arrange
    const user = userEvent.setup();
    renderPage('/leitung/person/neu');
    const passwordInput = screen.getByLabelText('Startpasswort (mindestens 8 Zeichen)');
    await user.type(passwordInput, 'Startpasswort1');

    // Act
    await user.click(screen.getByRole('button', { name: 'Anzeigen' }));

    // Assert
    expect(passwordInput).toHaveAttribute('type', 'text');
  });

  it('confirms a saved work model right below the button', async () => {
    // Arrange
    const user = userEvent.setup();
    vi.mocked(api.user).mockResolvedValue({ user: { id: 3, displayName: 'Anna Test', role: 'MITARBEITER', jobTitle: null, teamId: null, active: true }, models: [] });
    vi.mocked(api.addWorkModel).mockResolvedValue([]);
    renderPage('/leitung/person/3');
    const saveButton = await screen.findByRole('button', { name: 'Arbeitszeitmodell speichern' });

    // Act
    await user.click(saveButton);

    // Assert
    expect(await screen.findByRole('status')).toHaveTextContent('gespeichert');
    expect(saveButton.nextElementSibling).toHaveAttribute('role', 'status');
  });
});
