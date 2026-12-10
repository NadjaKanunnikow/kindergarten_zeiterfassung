import {
  categoriesForKind,
  entryInputSchema,
  firstErrorMessage,
  OTHER_CATEGORY,
  parseTimeInput,
  type EntryKind,
} from '@kita/core';
import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { useCurrentUser } from '../auth';
import { TimeInput, toTimeText } from '../components/TimeInput';
import { todayIso } from '../dates';

const KIND_OPTIONS: Array<{ kind: EntryKind; label: string }> = [
  { kind: 'VERFUEGUNGSZEIT', label: 'Verfügungszeit' },
  { kind: 'UEBERSTUNDEN', label: 'Überstunden' },
  { kind: 'FORTBILDUNG', label: 'Fortbildung' },
  { kind: 'KIND_ANPASSUNG', label: 'Zeit am Kind (Leitung)' },
];

const KIND_HINTS: Record<EntryKind, string> = {
  VERFUEGUNGSZEIT: 'Zeit für Vorbereitung, Besprechung, Einkauf usw.',
  UEBERSTUNDEN: 'Länger geblieben oder Vertretung.',
  FORTBILDUNG: 'Ersetzt an diesem Tag die Zeit am Kind.',
  KIND_ANPASSUNG: 'Ersetzt an diesem Tag die Zeit am Kind aus dem Dienstplan.',
};

function minutesToInput(value: string | null): string {
  if (value === null || value === '' || Number.isNaN(Number(value))) {
    return '';
  }
  return toTimeText(Number(value));
}

/**
 * Form to enter or adjust a time block (F07, F08, F09, F15). Goal N01: done in 30 seconds.
 * With ?person= the management adjusts the Zeit am Kind of that person.
 */
export function EntryFormPage() {
  const navigate = useNavigate();
  const currentUser = useCurrentUser();
  const { id } = useParams();
  const entryId = id ? Number(id) : undefined;
  const [searchParams] = useSearchParams();
  const personParam = searchParams.get('person');
  const ownerId = personParam ? Number(personParam) : undefined;
  const isManagement = currentUser.role === 'ADMIN';
  const kindOptions = KIND_OPTIONS.filter((option) =>
    ownerId !== undefined ? option.kind === 'KIND_ANPASSUNG' : option.kind !== 'KIND_ANPASSUNG' || isManagement,
  );
  const kindParam = searchParams.get('art');
  const initialKind = kindOptions.find((option) => option.kind === kindParam)?.kind ?? kindOptions[0].kind;

  const [date, setDate] = useState(searchParams.get('datum') ?? todayIso());
  const [kind, setKind] = useState<EntryKind>(initialKind);
  const [startText, setStartText] = useState(minutesToInput(searchParams.get('von')));
  const [endText, setEndText] = useState(minutesToInput(searchParams.get('bis')));
  const [category, setCategory] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (entryId === undefined) {
      return;
    }
    api
      .entry(entryId, ownerId)
      .then((entry) => {
        setDate(entry.date);
        setKind(entry.kind);
        setStartText(minutesToInput(String(entry.startMin)));
        setEndText(minutesToInput(String(entry.endMin)));
        setCategory(entry.category ?? '');
        setNote(entry.note ?? '');
      })
      .catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : 'Laden fehlgeschlagen.'));
  }, [entryId, ownerId]);

  const categories = categoriesForKind(kind);
  const weekLink = `/?datum=${date}${ownerId !== undefined ? `&person=${ownerId}` : ''}`;

  function changeKind(newKind: EntryKind) {
    setKind(newKind);
    if (!categoriesForKind(newKind).includes(category)) {
      setCategory('');
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const startMin = parseTimeInput(startText);
    const endMin = parseTimeInput(endText);
    if (startMin === null || endMin === null) {
      setError('Bitte „Von“ und „Bis“ als Uhrzeit eingeben, z. B. 15:00.');
      return;
    }
    const parsed = entryInputSchema.safeParse({
      date,
      kind,
      startMin,
      endMin,
      category: categories.length > 0 ? category || null : null,
      note: note.trim() || null,
    });
    if (!parsed.success) {
      setError(firstErrorMessage(parsed.error));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (entryId === undefined) {
        await api.createEntry(parsed.data, ownerId);
      } else {
        await api.updateEntry(entryId, parsed.data, ownerId);
      }
      navigate(`/?datum=${parsed.data.date}${ownerId !== undefined ? `&person=${ownerId}` : ''}`);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Speichern fehlgeschlagen.');
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (entryId === undefined || !window.confirm('Eintrag wirklich löschen?')) {
      return;
    }
    try {
      await api.deleteEntry(entryId, ownerId);
      navigate(weekLink);
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Löschen fehlgeschlagen.');
    }
  }

  return (
    <>
      <h1>{entryId === undefined ? (ownerId !== undefined ? 'Zeit am Kind anpassen' : 'Zeit eintragen') : 'Eintrag anpassen'}</h1>
      <form className="card" onSubmit={handleSubmit} noValidate>
        {error && (
          <div className="message message-error" role="alert">
            {error}
          </div>
        )}
        <label className="field">
          <span>Datum</span>
          <input type="date" value={date} onChange={(event) => setDate(event.target.value)} required />
        </label>

        {kindOptions.length > 1 && (
          <fieldset className="field" style={{ border: 'none', padding: 0, margin: '0 0 0.85rem' }}>
            <legend style={{ fontWeight: 600, marginBottom: '0.25rem' }}>Art</legend>
            <div className="segmented">
              {kindOptions.map((option) => (
                <label key={option.kind}>
                  <input type="radio" name="kind" value={option.kind} checked={kind === option.kind} onChange={() => changeKind(option.kind)} />
                  {option.label}
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <p className="muted" style={{ marginTop: 0 }}>
          {KIND_HINTS[kind]}
        </p>

        <div className="field-row">
          <label className="field">
            <span>Von</span>
            <TimeInput value={startText} onChange={setStartText} />
          </label>
          <label className="field">
            <span>Bis</span>
            <TimeInput value={endText} onChange={setEndText} />
          </label>
        </div>

        {categories.length > 0 && (
          <label className="field">
            <span>Grund</span>
            <select value={category} onChange={(event) => setCategory(event.target.value)} required>
              <option value="">Bitte wählen …</option>
              {categories.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>
        )}

        {kind !== 'KIND_ANPASSUNG' && (
          <label className="field">
            <span>{category === OTHER_CATEGORY ? 'Beschreibung (Pflicht)' : kind === 'FORTBILDUNG' ? 'Thema (freiwillig)' : 'Notiz (freiwillig)'}</span>
            <input value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} />
          </label>
        )}

        <button type="submit" className="button button-primary button-big" disabled={busy}>
          Speichern
        </button>
        <div className="button-row">
          <button type="button" className="button" onClick={() => navigate(-1)}>
            Abbrechen
          </button>
          {entryId !== undefined && (
            <button type="button" className="button button-danger" onClick={handleDelete}>
              Löschen
            </button>
          )}
        </div>
      </form>
    </>
  );
}
