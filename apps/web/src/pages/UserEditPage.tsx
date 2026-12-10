import {
  dailyTargetMinutes,
  findModelForDate,
  firstErrorMessage,
  formatDateGerman,
  formatDuration,
  parseTimeInput,
  ROLE_LABELS,
  ROLES,
  userCreateSchema,
  userUpdateSchema,
  WEEKDAY_NAMES,
  workModelInputSchema,
  type PlanBlock,
  type Role,
  type WorkModel,
} from '@kita/core';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, type Team, type User } from '../api';
import { PasswordInput } from '../components/PasswordInput';
import { SaveMessage, type SaveResult } from '../components/SaveMessage';
import { TimeInput, toTimeText } from '../components/TimeInput';
import { todayIso } from '../dates';

/** One weekday row of the model form. */
interface DayRow {
  active: boolean;
  start: string;
  end: string;
}

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7];

function emptyRows(): DayRow[] {
  return WEEKDAYS.map((weekday) => ({ active: weekday <= 5, start: '08:00', end: '13:00' }));
}

function rowsFromModel(model: WorkModel): DayRow[] {
  return WEEKDAYS.map((weekday) => {
    const block = model.blocks.find((planBlock) => planBlock.weekday === weekday);
    return block
      ? { active: true, start: toTimeText(block.startMin), end: toTimeText(block.endMin) }
      : { active: false, start: '08:00', end: '13:00' };
  });
}

function blocksFromRows(rows: DayRow[]): PlanBlock[] | null {
  const blocks: PlanBlock[] = [];
  for (const [index, row] of rows.entries()) {
    if (!row.active) {
      continue;
    }
    const startMin = parseTimeInput(row.start);
    const endMin = parseTimeInput(row.end);
    if (startMin === null || endMin === null) {
      return null;
    }
    blocks.push({ weekday: index + 1, startMin, endMin });
  }
  return blocks;
}

/** Create or change a person and the work model (F04, F07, F12). */
export function UserEditPage() {
  const { id } = useParams();
  // A new key resets all form state, so no message or password stays after a redirect.
  return <UserEditForm key={id} id={id} />;
}

function UserEditForm({ id }: { id: string | undefined }) {
  const navigate = useNavigate();
  const isNew = id === 'neu';
  const userId = isNew ? undefined : Number(id);

  const [user, setUser] = useState<User | null>(null);
  const [models, setModels] = useState<WorkModel[]>([]);
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState<Role>('MITARBEITER');
  const [jobTitle, setJobTitle] = useState('');
  const [teamId, setTeamId] = useState<number | null>(null);
  const [teams, setTeams] = useState<Team[]>([]);
  const [active, setActive] = useState(true);
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState<SaveResult | null>(null);

  useEffect(() => {
    api
      .teams()
      .then(setTeams)
      .catch((loadError: unknown) => setMessage({ text: loadError instanceof Error ? loadError.message : 'Teams konnten nicht geladen werden.', error: true }));
  }, []);

  useEffect(() => {
    if (userId === undefined) {
      return;
    }
    api
      .user(userId)
      .then((loaded) => {
        setUser(loaded.user);
        setModels(loaded.models);
        setDisplayName(loaded.user.displayName);
        setRole(loaded.user.role);
        setJobTitle(loaded.user.jobTitle ?? '');
        setTeamId(loaded.user.teamId);
        setActive(loaded.user.active);
      })
      .catch((loadError: unknown) => setMessage({ text: loadError instanceof Error ? loadError.message : 'Laden fehlgeschlagen.', error: true }));
  }, [userId]);

  async function handleSaveUser(event: FormEvent) {
    event.preventDefault();
    try {
      if (isNew) {
        const parsed = userCreateSchema.safeParse({ displayName, role, jobTitle: jobTitle || null, teamId, password });
        if (!parsed.success) {
          setMessage({ text: firstErrorMessage(parsed.error), error: true });
          return;
        }
        const created = await api.createUser(parsed.data);
        navigate(`/leitung/person/${created.id}`, { replace: true });
        return;
      }
      const parsed = userUpdateSchema.safeParse({ displayName, role, jobTitle: jobTitle || null, teamId, active, password: password || null });
      if (!parsed.success) {
        setMessage({ text: firstErrorMessage(parsed.error), error: true });
        return;
      }
      setUser(await api.updateUser(userId as number, parsed.data));
      setPassword('');
      setMessage({ text: `Personendaten von ${parsed.data.displayName} gespeichert.`, error: false });
    } catch (saveError) {
      setMessage({ text: saveError instanceof Error ? saveError.message : 'Speichern fehlgeschlagen.', error: true });
    }
  }

  return (
    <>
      <p className="no-print">
        <Link to="/leitung">← Zurück zur Übersicht</Link>
      </p>
      <h1>{isNew ? 'Person anlegen' : (user?.displayName ?? 'Person')}</h1>
      <form className="card" onSubmit={handleSaveUser} noValidate>
        <label className="field">
          <span>Name (damit meldet sich die Person an)</span>
          <input value={displayName} onChange={(event) => setDisplayName(event.target.value)} />
        </label>
        <label className="field">
          <span>Stelle (z. B. Gruppenleitung, Zweitkraft)</span>
          <input value={jobTitle} onChange={(event) => setJobTitle(event.target.value)} />
        </label>
        <label className="field">
          <span>Rolle</span>
          <select value={role} onChange={(event) => setRole(event.target.value as Role)}>
            {ROLES.map((option) => (
              <option key={option} value={option}>
                {ROLE_LABELS[option]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Team</span>
          <select value={teamId ?? ''} onChange={(event) => setTeamId(event.target.value === '' ? null : Number(event.target.value))}>
            <option value="">kein Team</option>
            {teams.map((team) => (
              <option key={team.id} value={team.id}>
                {team.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>{isNew ? 'Startpasswort (mindestens 8 Zeichen)' : 'Neues Passwort (leer lassen = unverändert)'}</span>
          <PasswordInput autoComplete="new-password" value={password} onChange={setPassword} />
        </label>
        {!isNew && (
          <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginBottom: '0.85rem' }}>
            <input type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} />
            Konto aktiv (inaktive Personen können sich nicht anmelden)
          </label>
        )}
        <button type="submit" className="button button-primary">
          {isNew ? 'Anlegen und weiter zum Arbeitszeitmodell' : 'Personendaten speichern'}
        </button>
        <SaveMessage result={message} />
      </form>

      {userId !== undefined && user && <WorkModelSection userId={userId} models={models} onSaved={setModels} />}
      {userId !== undefined && user && (
        <p>
          <Link to={`/?person=${userId}`}>Woche ansehen</Link> · <Link to={`/monat?person=${userId}`}>Monatsnachweis ansehen</Link>
        </p>
      )}
    </>
  );
}

interface WorkModelSectionProps {
  userId: number;
  models: WorkModel[];
  onSaved: (models: WorkModel[]) => void;
}

function WorkModelSection({ userId, models, onSaved }: WorkModelSectionProps) {
  const currentModel = findModelForDate(models, todayIso()) ?? models[models.length - 1] ?? null;
  const [validFrom, setValidFrom] = useState(todayIso());
  const [vzHours, setVzHours] = useState('2');
  const [vzMinutes, setVzMinutes] = useState('0');
  const [vacationDays, setVacationDays] = useState('30');
  const [rows, setRows] = useState<DayRow[]>(emptyRows());
  const [message, setMessage] = useState<SaveResult | null>(null);

  useEffect(() => {
    if (currentModel) {
      setRows(rowsFromModel(currentModel));
      setVzHours(String(Math.floor(currentModel.vzMinutesPerWeek / 60)));
      setVzMinutes(String(currentModel.vzMinutesPerWeek % 60));
      setVacationDays(String(currentModel.vacationDaysPerYear));
    }
  }, [currentModel?.id]);

  const draft = useMemo(() => {
    const blocks = blocksFromRows(rows);
    const vzMinutesPerWeek = Number(vzHours || 0) * 60 + Number(vzMinutes || 0);
    return { validFrom, vzMinutesPerWeek, vacationDaysPerYear: Number(vacationDays), blocks: blocks ?? [] };
  }, [rows, validFrom, vzHours, vzMinutes, vacationDays]);
  const draftIsValid = workModelInputSchema.safeParse(draft).success;

  function updateRow(index: number, change: Partial<DayRow>) {
    setRows((current) => current.map((row, rowIndex) => (rowIndex === index ? { ...row, ...change } : row)));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = workModelInputSchema.safeParse(draft);
    if (!parsed.success || blocksFromRows(rows) === null) {
      setMessage({ text: parsed.success ? 'Bitte alle Uhrzeiten ausfüllen.' : firstErrorMessage(parsed.error), error: true });
      return;
    }
    try {
      onSaved(await api.addWorkModel(userId, parsed.data));
      setMessage({ text: `Arbeitszeitmodell ab ${formatDateGerman(parsed.data.validFrom)} gespeichert.`, error: false });
    } catch (saveError) {
      setMessage({ text: saveError instanceof Error ? saveError.message : 'Speichern fehlgeschlagen.', error: true });
    }
  }

  return (
    <form className="card" onSubmit={handleSubmit} noValidate>
      <h2 style={{ marginTop: 0 }}>Arbeitszeitmodell (Dienstplan)</h2>
      {models.length > 0 ? (
        <ul className="muted">
          {models.map((model) => (
            <li key={model.id}>
              ab {formatDateGerman(model.validFrom)}: Tagesarbeitszeit {formatDuration(dailyTargetMinutes(model))}, Verfügungszeit{' '}
              {formatDuration(model.vzMinutesPerWeek)} pro Woche, {model.vacationDaysPerYear} Urlaubstage
            </li>
          ))}
        </ul>
      ) : (
        <div className="message message-warning">Noch kein Arbeitszeitmodell. Ohne Modell wird nichts berechnet.</div>
      )}
      <label className="field">
        <span>Gültig ab (ältere Monate bleiben unverändert)</span>
        <input type="date" value={validFrom} onChange={(event) => setValidFrom(event.target.value)} />
      </label>
      <p style={{ fontWeight: 600, margin: '0 0 0.35rem' }}>Zeit am Kind pro Wochentag</p>
      {rows.map((row, index) => (
        <div key={WEEKDAYS[index]} style={{ display: 'grid', gridTemplateColumns: '6.8rem minmax(0, 1fr) minmax(0, 1fr)', gap: '0.5rem', alignItems: 'center', marginBottom: '0.4rem' }}>
          <label style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
            <input type="checkbox" checked={row.active} onChange={(event) => updateRow(index, { active: event.target.checked })} />
            {WEEKDAY_NAMES[index + 1]}
          </label>
          <TimeInput aria-label={`${WEEKDAY_NAMES[index + 1]} von`} value={row.start} disabled={!row.active} onChange={(start) => updateRow(index, { start })} />
          <TimeInput aria-label={`${WEEKDAY_NAMES[index + 1]} bis`} value={row.end} disabled={!row.active} onChange={(end) => updateRow(index, { end })} />
        </div>
      ))}
      <div className="field-row" style={{ marginTop: '0.75rem' }}>
        <label className="field">
          <span>Verfügungszeit pro Woche: Std.</span>
          <input type="number" min={0} inputMode="numeric" value={vzHours} onChange={(event) => setVzHours(event.target.value)} />
        </label>
        <label className="field">
          <span>Min.</span>
          <input type="number" min={0} max={59} inputMode="numeric" value={vzMinutes} onChange={(event) => setVzMinutes(event.target.value)} />
        </label>
      </div>
      <label className="field">
        <span>Urlaubstage pro Jahr</span>
        <input type="number" min={0} max={60} inputMode="numeric" value={vacationDays} onChange={(event) => setVacationDays(event.target.value)} />
      </label>
      {draftIsValid && (
        <div className="message message-info">
          Tagesarbeitszeit: <strong>{formatDuration(dailyTargetMinutes(draft))}</strong> (Zeit am Kind nach Pausenregel + Verfügungszeit, geteilt durch die Arbeitstage)
        </div>
      )}
      <button type="submit" className="button button-primary">
        Arbeitszeitmodell speichern
      </button>
      <SaveMessage result={message} />
    </form>
  );
}
