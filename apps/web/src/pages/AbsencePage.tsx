import { ABSENCE_LABELS, ABSENCE_TYPES, absenceInputSchema, firstErrorMessage, type AbsenceType } from '@kita/core';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { todayIso } from '../dates';
import { useLoad } from '../useLoad';

const ABSENCE_HINTS: Record<AbsenceType, string> = {
  URLAUB: 'Zählt mit deiner Tagesarbeitszeit und wird vom Urlaub abgezogen.',
  KRANK: 'Ganzer Tag krank. Zählt mit deiner Tagesarbeitszeit. Halber Tag: bitte die gearbeitete Zeit eintragen.',
  ENTLASTUNG: 'Zählt mit deiner Tagesarbeitszeit.',
  FREIZEITAUSGLEICH: 'Du baust Plusstunden ab: Der Tag zählt 0 Stunden.',
};

/** Form to enter whole-day absences for one day or a range (F03, F13), with the vacation overview (F21). */
export function AbsencePage() {
  const navigate = useNavigate();
  const [fromDate, setFromDate] = useState(todayIso());
  const [toDate, setToDate] = useState(todayIso());
  const [type, setType] = useState<AbsenceType>('URLAUB');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const year = Number(fromDate.slice(0, 4)) || new Date().getFullYear();
  const vacation = useLoad(() => api.vacation(year), [year]);

  function changeFromDate(value: string) {
    setFromDate(value);
    if (toDate < value) {
      setToDate(value);
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = absenceInputSchema.safeParse({ fromDate, toDate, type });
    if (!parsed.success) {
      setError(firstErrorMessage(parsed.error));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.createAbsences(parsed.data);
      navigate(`/?datum=${fromDate}`);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Speichern fehlgeschlagen.');
      setBusy(false);
    }
  }

  return (
    <>
      <h1>Abwesenheit eintragen</h1>
      <form className="card" onSubmit={handleSubmit} noValidate>
        {error && (
          <div className="message message-error" role="alert">
            {error}
          </div>
        )}
        <fieldset className="field" style={{ border: 'none', padding: 0, margin: '0 0 0.85rem' }}>
          <legend style={{ fontWeight: 600, marginBottom: '0.25rem' }}>Art</legend>
          <div className="segmented">
            {ABSENCE_TYPES.map((option) => (
              <label key={option}>
                <input type="radio" name="type" value={option} checked={type === option} onChange={() => setType(option)} />
                {ABSENCE_LABELS[option]}
              </label>
            ))}
          </div>
          <span className="muted">{ABSENCE_HINTS[type]}</span>
        </fieldset>
        <div className="field-row">
          <label className="field">
            <span>Von</span>
            <input type="date" value={fromDate} onChange={(event) => changeFromDate(event.target.value)} required />
          </label>
          <label className="field">
            <span>Bis</span>
            <input type="date" value={toDate} min={fromDate} onChange={(event) => setToDate(event.target.value)} required />
          </label>
        </div>
        <p className="muted">Freie Tage, Feiertage und Betriebsferien im Zeitraum werden übersprungen.</p>
        <button type="submit" className="button button-primary button-big" disabled={busy}>
          Speichern
        </button>
      </form>

      {vacation.data && (
        <section className="card" aria-label="Urlaubsübersicht">
          <h2 style={{ marginTop: 0 }}>Urlaub {vacation.data.year}</h2>
          <p style={{ margin: 0 }}>
            Anspruch: <strong>{vacation.data.entitlementDays} Tage</strong> · Genommen/geplant (mit Betriebsferien):{' '}
            <strong>{vacation.data.takenDays} Tage</strong> · Rest: <strong>{vacation.data.remainingDays} Tage</strong>
          </p>
        </section>
      )}
    </>
  );
}
