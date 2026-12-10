import {
  ABSENCE_LABELS,
  BLOCK_KIND_LABELS,
  addDays,
  formatDateGerman,
  formatDuration,
  formatTime,
  WEEKDAY_NAMES,
  type DayBlock,
  type DayResult,
} from '@kita/core';
import { Link, useSearchParams } from 'react-router-dom';
import { api, type StoredAbsence, type WeekView } from '../api';
import { useCurrentUser } from '../auth';
import { Balance } from '../components/Balance';
import { useLoad } from '../useLoad';
import styles from './WeekPage.module.css';

function shortDate(isoDate: string): string {
  return formatDateGerman(isoDate).slice(0, 6);
}

function blockDetails(block: DayBlock): string {
  const parts = [block.category, block.note].filter((part): part is string => Boolean(part));
  return parts.length > 0 ? ` – ${parts.join(': ')}` : '';
}

/** The start page: own week with days, blocks, break and balances (F02). */
export function WeekPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const date = searchParams.get('datum') ?? undefined;
  const personParam = searchParams.get('person');
  const personId = personParam ? Number(personParam) : undefined;
  const { data, error, loading, reload } = useLoad(() => api.week(date, personId), [date, personId]);
  const currentUser = useCurrentUser();

  function goToWeek(newDate: string) {
    const next = new URLSearchParams(searchParams);
    next.set('datum', newDate);
    setSearchParams(next);
  }

  if (error) {
    return <div className="message message-error">{error}</div>;
  }
  if (!data) {
    return <p>{loading ? 'Lädt …' : ''}</p>;
  }

  const readOnly = personId !== undefined;
  const editRights: EditRights = { canEditOwn: !readOnly, canAdjustChildTime: currentUser.role === 'ADMIN', personId };
  return (
    <>
      <h1>{readOnly ? `Woche von ${data.user.displayName}` : 'Meine Woche'}</h1>
      <div className={styles.weekNav}>
        <button type="button" className="button" onClick={() => goToWeek(addDays(data.week.startDate, -7))} aria-label="Vorige Woche">
          ◀
        </button>
        <div className={styles.weekTitle}>
          {shortDate(data.week.startDate)} – {formatDateGerman(data.week.endDate)}
          {(data.today < data.week.startDate || data.today > data.week.endDate) && (
            <div>
              <button type="button" className="button" onClick={() => goToWeek(data.today)}>
                Diese Woche
              </button>
            </div>
          )}
        </div>
        <button type="button" className="button" onClick={() => goToWeek(addDays(data.week.startDate, 7))} aria-label="Nächste Woche">
          ▶
        </button>
      </div>

      <WeekSummary view={data} />

      {!readOnly && (
        <div className={styles.actions}>
          <Link to={`/eintragen?datum=${data.today >= data.week.startDate && data.today <= data.week.endDate ? data.today : data.week.startDate}`} className="button button-primary button-big">
            + Zeit eintragen
          </Link>
          <Link to="/abwesenheit" className="button">
            Urlaub, Krankheit … eintragen
          </Link>
        </div>
      )}

      {data.week.days.map((day) => (
        <DayCard key={day.date} day={day} today={data.today} editRights={editRights} absences={data.absences} onChanged={reload} />
      ))}
    </>
  );
}

function WeekSummary({ view }: { view: WeekView }) {
  return (
    <section className="card" aria-label="Zusammenfassung der Woche">
      {view.overtimeHint && (
        <div className="message message-warning">Du hast mehr als 40 Stunden Plus. Bitte sprich mit der Leitung über einen Ausgleich.</div>
      )}
      <div className={styles.summary}>
        <div className={styles.summaryItem}>
          <span className={styles.summaryLabel}>Soll (Woche)</span>
          <span className={styles.summaryValue}>{formatDuration(view.week.targetMinutes)}</span>
        </div>
        <div className={styles.summaryItem}>
          <span className={styles.summaryLabel}>Ist (Woche)</span>
          <span className={styles.summaryValue}>{formatDuration(view.week.actualMinutes)}</span>
        </div>
        <div className={styles.summaryItem}>
          <span className={styles.summaryLabel}>Plus/Minus (Woche)</span>
          <span className={styles.summaryValue}>
            <Balance minutes={view.week.balanceMinutes} />
          </span>
        </div>
        <div className={styles.summaryItem}>
          <span className={styles.summaryLabel}>Verfügungszeit noch offen</span>
          <span className={styles.summaryValue}>{formatDuration(view.week.vzOpenMinutes)}</span>
        </div>
        <div className={styles.summaryItem}>
          <span className={styles.summaryLabel}>Stand gesamt (bis heute)</span>
          <span className={styles.summaryValue}>
            <Balance minutes={view.balanceTodayMinutes} />
          </span>
        </div>
      </div>
    </section>
  );
}

/** What the viewer may change in the shown week. */
interface EditRights {
  /** The week is the viewer's own week. */
  canEditOwn: boolean;
  /** The viewer is the management and may adjust the Zeit am Kind (F07). */
  canAdjustChildTime: boolean;
  /** Shown person when it is not the viewer. */
  personId: number | undefined;
}

interface DayCardProps {
  day: DayResult;
  today: string;
  editRights: EditRights;
  absences: StoredAbsence[];
  onChanged: () => void;
}

function DayCard({ day, today, editRights, absences, onChanged }: DayCardProps) {
  const readOnly = !editRights.canEditOwn;
  const ownAbsence = absences.find((absence) => absence.date === day.date);
  const isEmptyFreeDay = !day.isWorkday && day.blocks.length === 0;
  const canAddTime = editRights.canEditOwn && day.absence === null;

  async function handleDeleteAbsence() {
    if (!ownAbsence || !window.confirm('Abwesenheit wirklich löschen?')) {
      return;
    }
    try {
      await api.deleteAbsence(ownAbsence.id);
      onChanged();
    } catch (deleteError) {
      window.alert(deleteError instanceof Error ? deleteError.message : 'Löschen fehlgeschlagen.');
    }
  }

  return (
    <article className={`card ${day.date === today ? styles.today : ''}`} aria-label={`${WEEKDAY_NAMES[day.weekday]} ${formatDateGerman(day.date)}`}>
      <div className={styles.dayHeader}>
        <span className={styles.dayName}>
          {WEEKDAY_NAMES[day.weekday]}, {shortDate(day.date)}
        </span>
        {!isEmptyFreeDay && <span className={styles.dayTotal}>{formatDuration(day.actualMinutes)}</span>}
      </div>

      {day.absence && (
        <div className={styles.absence}>
          {ABSENCE_LABELS[day.absence]}
          {day.absence === 'FEIERTAG' && day.holidayName ? ` (${day.holidayName})` : ''}
          {!readOnly && ownAbsence && day.absence !== 'FEIERTAG' && day.absence !== 'BETRIEBSFERIEN' && (
            <button type="button" className="button button-danger" style={{ marginLeft: '0.5rem', minHeight: 32, padding: '0.2rem 0.6rem' }} onClick={handleDeleteAbsence}>
              Löschen
            </button>
          )}
        </div>
      )}
      {day.halfDayName && day.isWorkday && <div className="muted">{day.halfDayName}: halber Arbeitstag, Soll und Urlaub zählen halb.</div>}
      {day.pendingAbsence &&<div className="muted">{ABSENCE_LABELS[day.pendingAbsence.type]} – wartet auf Bestätigung</div>}
      {isEmptyFreeDay && <div className={styles.free}>{day.holidayName ? `Feiertag (${day.holidayName}) – ` : ''}frei</div>}

      {day.blocks.length > 0 && (
        <ul className={styles.blockList}>
          {day.blocks.map((block) => (
            <li key={`${block.kind}-${block.entryId ?? 'plan'}-${block.startMin}`} className={`${styles.block} ${blockColorClass(block)}`}>
              <span className={styles.blockText}>
                <span className={styles.blockTime}>
                  {formatTime(block.startMin)}–{formatTime(block.endMin)}
                </span>{' '}
                {BLOCK_KIND_LABELS[block.kind]}
                {blockDetails(block)}
              </span>
              <BlockLink block={block} date={day.date} editRights={editRights} />
            </li>
          ))}
          {day.pauseMinutes > 0 && (
            <li className={`${styles.block} ${styles.pause}`}>
              <span>Pause (automatisch abgezogen)</span>
              <span className={styles.blockTime}>−{formatDuration(day.pauseMinutes)}</span>
            </li>
          )}
        </ul>
      )}

      {day.ignoredBlocks.length > 0 && (
        <div className="message message-warning" style={{ margin: '0.4rem 0 0' }}>
          Diese Zeiten zählen nicht, weil der Tag als „{day.absence ? ABSENCE_LABELS[day.absence] : ''}“ zählt. Bitte prüfen und löschen:
          <ul className={styles.blockList}>
            {day.ignoredBlocks.map((block) => (
              <li key={`ignored-${block.entryId ?? block.startMin}`} className={styles.block}>
                <span className={styles.blockText}>
                  {formatTime(block.startMin)}–{formatTime(block.endMin)} {BLOCK_KIND_LABELS[block.kind]}
                  {blockDetails(block)}
                </span>
                <BlockLink block={block} date={day.date} editRights={editRights} />
              </li>
            ))}
          </ul>
        </div>
      )}

      {!isEmptyFreeDay && (
        <div className={styles.dayFooter}>
          <span>
            Soll {formatDuration(day.targetMinutes)} · Plus/Minus <Balance minutes={day.balanceMinutes} />
          </span>
          {canAddTime && (
            <Link className={styles.addLink} to={`/eintragen?datum=${day.date}`}>
              + Zeit
            </Link>
          )}
        </div>
      )}
    </article>
  );
}

function blockColorClass(block: DayBlock): string {
  if (block.kind === 'KIND' || block.kind === 'KIND_ANPASSUNG') {
    return styles.blockChild;
  }
  if (block.kind === 'VERFUEGUNGSZEIT') {
    return styles.blockVz;
  }
  return styles.blockOther;
}

/** "Anpassen" link of a block, or nothing when the viewer may not change it. */
function BlockLink({ block, date, editRights }: { block: DayBlock; date: string; editRights: EditRights }) {
  const isChildTime = block.kind === 'KIND' || block.kind === 'KIND_ANPASSUNG';
  const allowed = isChildTime ? editRights.canAdjustChildTime : editRights.canEditOwn;
  if (!allowed) {
    return null;
  }
  const personQuery = editRights.personId !== undefined ? `person=${editRights.personId}` : '';
  const target =
    block.entryId !== undefined
      ? `/eintragen/${block.entryId}${personQuery ? `?${personQuery}` : ''}`
      : `/eintragen?datum=${date}&art=KIND_ANPASSUNG&von=${block.startMin}&bis=${block.endMin}${personQuery ? `&${personQuery}` : ''}`;
  return (
    <Link className={styles.blockLink} to={target}>
      Anpassen
    </Link>
  );
}
