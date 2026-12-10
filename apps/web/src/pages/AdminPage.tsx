import { closureInputSchema, DEFAULT_RETENTION_MONTHS, firstErrorMessage, formatDateGerman, retentionCutoff, ROLE_LABELS, type HiddenEntriesLine } from '@kita/core';
import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { SaveMessage, type SaveResult } from '../components/SaveMessage';
import { todayIso } from '../dates';
import { useLoad } from '../useLoad';

/** Management page: people, company closures, deadline and backup (F04, F11, F18, N07). */
export function AdminPage() {
  return (
    <>
      <h1>Leitung</h1>
      <UsersSection />
      <ClosuresSection />
      <SettingsSection />
      <section className="card">
        <h2 style={{ marginTop: 0 }}>Sicherung</h2>
        <p className="muted">Lädt alle Daten als eine Datei herunter. Bitte z. B. einmal pro Woche auf einem USB-Stick speichern.</p>
        <a className="button" href="/api/backup" download>
          Sicherung herunterladen
        </a>
      </section>
      <section className="card">
        <h2 style={{ marginTop: 0 }}>Automatische Löschung</h2>
        <p className="muted" style={{ margin: 0 }}>
          Zeiten, Abwesenheiten und Änderungsverlauf werden nach 2 Jahren automatisch gelöscht. Heute betrifft das alles vor dem{' '}
          {formatDateGerman(retentionCutoff(todayIso(), DEFAULT_RETENTION_MONTHS))}. Der Server prüft das beim Start und danach jede Stunde.
        </p>
      </section>
    </>
  );
}

function UsersSection() {
  const users = useLoad(() => api.users(), []);
  return (
    <section className="card">
      <h2 style={{ marginTop: 0 }}>Mitarbeitende</h2>
      {users.error && <div className="message message-error">{users.error}</div>}
      <table className="table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Rolle</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {(users.data ?? []).map((user) => (
            <tr key={user.id}>
              <td>
                {user.displayName}
                {!user.active && <span className="muted"> (inaktiv)</span>}
                <div className="muted">{user.jobTitle}</div>
              </td>
              <td>{ROLE_LABELS[user.role]}</td>
              <td className="number">
                <div style={{ display: 'grid', gap: '0.2rem', justifyItems: 'end' }}>
                  <Link to={`/?person=${user.id}`}>Woche</Link>
                  <Link to={`/monat?person=${user.id}`}>Monat</Link>
                  <Link to={`/leitung/person/${user.id}`}>Bearbeiten</Link>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="button-row">
        <Link className="button button-primary" to="/leitung/person/neu">
          + Person anlegen
        </Link>
      </div>
    </section>
  );
}

function ClosuresSection() {
  const closures = useLoad(() => api.closures(), []);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [label, setLabel] = useState('Betriebsferien');
  const [error, setError] = useState<string | null>(null);
  const [hiddenEntries, setHiddenEntries] = useState<HiddenEntriesLine[]>([]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setHiddenEntries([]);
    const parsed = closureInputSchema.safeParse({ startDate, endDate, label });
    if (!parsed.success) {
      setError(firstErrorMessage(parsed.error));
      return;
    }
    try {
      const saved = await api.createClosure(parsed.data);
      setHiddenEntries(saved.hiddenEntries);
      setError(null);
      setStartDate('');
      setEndDate('');
      closures.reload();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Speichern fehlgeschlagen.');
    }
  }

  async function handleDelete(id: number | undefined) {
    if (id === undefined || !window.confirm('Betriebsferien wirklich löschen?')) {
      return;
    }
    await api.deleteClosure(id).catch((deleteError: unknown) => setError(deleteError instanceof Error ? deleteError.message : 'Löschen fehlgeschlagen.'));
    closures.reload();
  }

  return (
    <section className="card">
      <h2 style={{ marginTop: 0 }}>Betriebsferien</h2>
      <p className="muted">Gelten für alle. Jeder Arbeitstag zählt mit der Tagesarbeitszeit und als Urlaubstag.</p>
      <ul>
        {(closures.data ?? []).map((closure) => (
          <li key={closure.id}>
            {formatDateGerman(closure.startDate)} – {formatDateGerman(closure.endDate)}: {closure.label}{' '}
            <button type="button" className="button button-danger" style={{ minHeight: 32, padding: '0.1rem 0.5rem' }} onClick={() => void handleDelete(closure.id)}>
              Löschen
            </button>
          </li>
        ))}
        {closures.data?.length === 0 && <li className="muted">Noch keine Betriebsferien eingetragen.</li>}
      </ul>
      {hiddenEntries.length > 0 && (
        <div className="message message-warning" role="status">
          <strong>Achtung:</strong> An diesen Tagen sind schon Zeiten eingetragen. Sie zählen jetzt nicht mehr, weil die Betriebsferien
          mit der Tagesarbeitszeit zählen. Bitte die Personen informieren, damit sie die Einträge prüfen oder löschen:
          <ul style={{ margin: '0.4rem 0 0' }}>
            {hiddenEntries.map((line) => (
              <li key={`${line.userId}-${line.date}`}>
                {line.displayName}, {formatDateGerman(line.date)}: {line.entryCount} {line.entryCount === 1 ? 'Eintrag' : 'Einträge'}
              </li>
            ))}
          </ul>
        </div>
      )}
      <form onSubmit={handleSubmit} noValidate>
        {error && <div className="message message-error">{error}</div>}
        <div className="field-row">
          <label className="field">
            <span>Von</span>
            <input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
          </label>
          <label className="field">
            <span>Bis</span>
            <input type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} />
          </label>
        </div>
        <label className="field">
          <span>Bezeichnung</span>
          <input value={label} onChange={(event) => setLabel(event.target.value)} />
        </label>
        <button type="submit" className="button button-primary">
          Betriebsferien eintragen
        </button>
      </form>
    </section>
  );
}

function SettingsSection() {
  const settings = useLoad(() => api.settings(), []);
  const [deadlineDay, setDeadlineDay] = useState('');
  const [message, setMessage] = useState<SaveResult | null>(null);

  useEffect(() => {
    if (settings.data) {
      setDeadlineDay(String(settings.data.deadlineDay));
    }
  }, [settings.data]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    try {
      const saved = await api.saveSettings(Number(deadlineDay));
      setDeadlineDay(String(saved.deadlineDay));
      setMessage({ text: saved.deadlineDay === 0 ? 'Gespeichert: Nachträge ohne Frist.' : `Gespeichert: Nachträge bis zum ${saved.deadlineDay}. des Folgemonats.`, error: false });
    } catch (saveError) {
      setMessage({ text: saveError instanceof Error ? saveError.message : 'Speichern fehlgeschlagen.', error: true });
    }
  }

  return (
    <section className="card">
      <h2 style={{ marginTop: 0 }}>Nachtragsfrist</h2>
      <form onSubmit={handleSubmit}>
        <label className="field">
          <span>Zeiten eines Monats können bis zu diesem Tag im Folgemonat geändert werden (0 = ohne Frist)</span>
          <input type="number" min={0} max={28} inputMode="numeric" value={deadlineDay} onChange={(event) => setDeadlineDay(event.target.value)} />
        </label>
        <button type="submit" className="button button-primary">
          Speichern
        </button>
        <SaveMessage result={message} />
      </form>
    </section>
  );
}
