import {
  ABSENCE_LABELS,
  BLOCK_KIND_LABELS,
  formatDateGerman,
  formatDuration,
  formatTime,
  MONTH_NAMES,
  WEEKDAY_SHORT_NAMES,
  type DayResult,
} from '@kita/core';
import { useSearchParams } from 'react-router-dom';
import { api, type MonthView } from '../api';
import { useCurrentUser } from '../auth';
import { Balance } from '../components/Balance';
import { currentYearMonth } from '../dates';
import { useLoad } from '../useLoad';
import styles from './MonthPage.module.css';

function monthTitle(yearMonth: string): string {
  return `${MONTH_NAMES[Number(yearMonth.slice(5, 7))]} ${yearMonth.slice(0, 4)}`;
}

/** Monthly statement per person and month, printable as PDF from the browser (F20). */
export function MonthPage() {
  const user = useCurrentUser();
  const [searchParams, setSearchParams] = useSearchParams();
  const yearMonth = searchParams.get('monat') ?? currentYearMonth();
  const personParam = searchParams.get('person');
  const personId = personParam ? Number(personParam) : undefined;
  const seesTeam = user.role === 'ADMIN' || user.role === 'TEAMLEITUNG';
  const month = useLoad(() => api.month(yearMonth, personId), [yearMonth, personId]);
  const users = useLoad(() => (seesTeam ? api.users() : Promise.resolve([])), [seesTeam]);

  function setParameter(key: string, value: string) {
    const next = new URLSearchParams(searchParams);
    if (value) {
      next.set(key, value);
    } else {
      next.delete(key);
    }
    setSearchParams(next);
  }

  return (
    <>
      <div className={`${styles.controls} no-print`}>
        <label className="field">
          <span>Monat</span>
          <input type="month" value={yearMonth} onChange={(event) => setParameter('monat', event.target.value)} />
        </label>
        {seesTeam && users.data && (
          <label className="field">
            <span>Person</span>
            <select value={personId ?? ''} onChange={(event) => setParameter('person', event.target.value)}>
              <option value="">Ich selbst</option>
              {users.data
                .filter((other) => other.id !== user.id)
                .map((other) => (
                  <option key={other.id} value={other.id}>
                    {other.displayName}
                  </option>
                ))}
            </select>
          </label>
        )}
        <button type="button" className="button button-primary" onClick={() => window.print()}>
          Drucken / als PDF speichern
        </button>
      </div>
      {month.error && <div className="message message-error">{month.error}</div>}
      {month.data ? <MonthStatement view={month.data} /> : <p>{month.loading ? 'Lädt …' : ''}</p>}
    </>
  );
}

/** The printable statement itself. */
export function MonthStatement({ view }: { view: MonthView }) {
  const { month, user } = view;
  return (
    <section className="card">
      <h1>Monatsnachweis {monthTitle(month.yearMonth)}</h1>
      <p style={{ marginTop: 0 }}>
        <strong>{user.displayName}</strong>
        {user.jobTitle ? ` · ${user.jobTitle}` : ''} · Kita Sonnenschein
      </p>
      <dl className={styles.summary}>
        <div>
          <dt>Übertrag Vormonat</dt>
          <dd data-testid="carry-over">
            <Balance minutes={month.carryOverMinutes} />
          </dd>
        </div>
        <div>
          <dt>Soll</dt>
          <dd data-testid="target">{formatDuration(month.targetMinutes)}</dd>
        </div>
        <div>
          <dt>Ist</dt>
          <dd data-testid="actual">{formatDuration(month.actualMinutes)}</dd>
        </div>
        <div>
          <dt>Plus/Minus im Monat</dt>
          <dd data-testid="month-balance">
            <Balance minutes={month.balanceMinutes} />
          </dd>
        </div>
        <div>
          <dt>Neuer Stand</dt>
          <dd data-testid="new-balance">
            <Balance minutes={month.newBalanceMinutes} />
          </dd>
        </div>
      </dl>
      <table className={`table ${styles.monthTable}`}>
        <thead>
          <tr>
            <th>Tag</th>
            <th>Art und Zeiten</th>
            <th className="number">Soll</th>
            <th className="number">Ist</th>
            <th className="number">+/−</th>
          </tr>
        </thead>
        <tbody>
          {month.days.map((day) => (
            <MonthRow key={day.date} day={day} />
          ))}
        </tbody>
      </table>
      <div className={styles.signatures}>
        <div>Datum, Unterschrift Mitarbeiter/in</div>
        <div>Datum, Unterschrift Leitung</div>
      </div>
    </section>
  );
}

function MonthRow({ day }: { day: DayResult }) {
  const isFree = !day.isWorkday && day.blocks.length === 0;
  return (
    <tr className={isFree ? styles.freeRow : undefined}>
      <td>
        {WEEKDAY_SHORT_NAMES[day.weekday]} {formatDateGerman(day.date).slice(0, 6)}
      </td>
      <td>
        {day.absence && <span className={styles.blockLine}>{ABSENCE_LABELS[day.absence]}{day.holidayName ? ` (${day.holidayName})` : ''}</span>}
        {isFree && <span className={styles.blockLine}>frei{day.holidayName ? ` (${day.holidayName})` : ''}</span>}
        {day.blocks.map((block) => (
          <span key={`${block.kind}-${block.entryId ?? 'plan'}-${block.startMin}`} className={styles.blockLine}>
            {formatTime(block.startMin)}–{formatTime(block.endMin)} {BLOCK_KIND_LABELS[block.kind]}
            {block.category ? ` (${block.category}${block.note ? `: ${block.note}` : ''})` : block.note ? ` (${block.note})` : ''}
          </span>
        ))}
        {day.pauseMinutes > 0 && <span className={styles.blockLine}>Pause −{formatDuration(day.pauseMinutes)}</span>}
      </td>
      <td className="number" data-label="Soll">{isFree ? '' : formatDuration(day.targetMinutes)}</td>
      <td className="number" data-label="Ist">{isFree ? '' : formatDuration(day.actualMinutes)}</td>
      <td className="number" data-label="+/−">{isFree ? '' : <Balance minutes={day.balanceMinutes} />}</td>
    </tr>
  );
}
