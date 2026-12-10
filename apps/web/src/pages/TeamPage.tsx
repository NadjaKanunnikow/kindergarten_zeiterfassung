import { ABSENCE_LABELS, addDays, formatDateGerman, formatTime, startOfWeek, WEEKDAY_SHORT_NAMES, isoWeekday } from '@kita/core';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { Balance } from '../components/Balance';
import { todayIso } from '../dates';
import { useLoad } from '../useLoad';

/** Team overview for management and team lead: balances (F22), absences (F14) and staff plan (F24). */
export function TeamPage() {
  return (
    <>
      <h1>Team</h1>
      <BalancesSection />
      <AbsencesSection />
      <StaffPlanSection />
    </>
  );
}

function BalancesSection() {
  const balances = useLoad(() => api.teamBalances(), []);
  return (
    <section className="card">
      <h2 style={{ marginTop: 0 }}>Plus/Minus bis heute</h2>
      {balances.error && <div className="message message-error">{balances.error}</div>}
      <table className="table">
        <tbody>
          {(balances.data ?? []).map((line) => (
            <tr key={line.user.id}>
              <td>
                {line.user.displayName}
                {line.overtimeHint && <div className="message message-warning" style={{ margin: '0.25rem 0 0', padding: '0.25rem 0.5rem' }}>Mehr als 40 Std. Plus</div>}
              </td>
              <td className="number">
                <Balance minutes={line.balanceTodayMinutes} />
              </td>
              <td className="number">
                <Link to={`/?person=${line.user.id}`}>Woche</Link> · <Link to={`/monat?person=${line.user.id}`}>Monat</Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function AbsencesSection() {
  const [fromDate, setFromDate] = useState(startOfWeek(todayIso()));
  const toDate = addDays(fromDate, 27);
  const absences = useLoad(() => api.teamAbsences(fromDate, toDate), [fromDate]);
  return (
    <section className="card">
      <h2 style={{ marginTop: 0 }}>Abwesenheiten (4 Wochen)</h2>
      <label className="field">
        <span>Ab</span>
        <input type="date" value={fromDate} onChange={(event) => event.target.value && setFromDate(event.target.value)} />
      </label>
      {absences.data?.length === 0 && <p className="muted">Keine Abwesenheiten bis {formatDateGerman(toDate)}.</p>}
      <ul>
        {(absences.data ?? []).map((absence) => (
          <li key={`${absence.userId}-${absence.date}`}>
            {WEEKDAY_SHORT_NAMES[isoWeekday(absence.date)]} {formatDateGerman(absence.date)}: {absence.displayName} – {ABSENCE_LABELS[absence.type]}
            {absence.status === 'OFFEN' ? ' (offen)' : ''}
          </li>
        ))}
      </ul>
    </section>
  );
}

function StaffPlanSection() {
  const [date, setDate] = useState(todayIso());
  const plan = useLoad(() => api.teamPlan(date), [date]);
  return (
    <section className="card">
      <h2 style={{ marginTop: 0 }}>Personalplan eines Tages</h2>
      <label className="field">
        <span>Tag</span>
        <input type="date" value={date} onChange={(event) => event.target.value && setDate(event.target.value)} />
      </label>
      <table className="table">
        <tbody>
          {(plan.data ?? []).map((line) => (
            <tr key={line.userId}>
              <td>{line.displayName}</td>
              <td>
                {line.absence
                  ? ABSENCE_LABELS[line.absence]
                  : line.childBlocks.length > 0
                    ? line.childBlocks.map((block) => `${formatTime(block.startMin)}–${formatTime(block.endMin)}`).join(', ')
                    : 'frei'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
