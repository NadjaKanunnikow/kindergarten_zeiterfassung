import type {
  AbsenceInput,
  AbsenceStatus,
  AbsenceType,
  Closure,
  ClosureInput,
  Entry,
  EntryInput,
  HiddenEntriesLine,
  MonthResult,
  Role,
  StaffPlanLine,
  TeamAbsence,
  TeamInput,
  UserCreateInput,
  UserUpdateInput,
  VacationOverview,
  WeekResult,
  WorkModel,
  WorkModelInput,
} from '@kita/core';

/** A user as the server returns it. */
export interface User {
  id: number;
  displayName: string;
  role: Role;
  jobTitle: string | null;
  /** The team of the user, or null without a team. */
  teamId: number | null;
  active: boolean;
}

/** A team as the server returns it. */
export interface Team {
  id: number;
  name: string;
}

/** An absence as the server returns it. */
export interface StoredAbsence {
  id: number;
  userId: number;
  date: string;
  type: AbsenceType;
  status: AbsenceStatus;
}

/** An entry as the server returns it. */
export interface StoredEntry extends Entry {
  id: number;
  userId: number;
}

/** Response of the week endpoints. */
export interface WeekView {
  user: User;
  today: string;
  week: WeekResult;
  absences: StoredAbsence[];
  balanceTodayMinutes: number;
  overtimeHint: boolean;
  deadlineDay: number;
}

/** Response of the month endpoints. */
export interface MonthView {
  user: User;
  month: MonthResult;
}

/** One line of the balance overview. */
export interface BalanceLine {
  user: User;
  balanceTodayMinutes: number;
  overtimeHint: boolean;
}

/** An error from the server with the German message for the user. */
export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(method: string, url: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${url}`, {
      method,
      credentials: 'same-origin',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'Keine Verbindung zum Server. Bist du im Kita-WLAN?');
  }
  const payload = (await response.json().catch(() => null)) as { error?: string } | null;
  if (!response.ok) {
    throw new ApiError(response.status, payload?.error ?? 'Es ist ein Fehler aufgetreten.');
  }
  return payload as T;
}

function query(parameters: Record<string, string | number | undefined>): string {
  const entries = Object.entries(parameters).filter((entry): entry is [string, string | number] => entry[1] !== undefined && entry[1] !== '');
  return entries.length === 0 ? '' : `?${new URLSearchParams(entries.map(([key, value]) => [key, String(value)])).toString()}`;
}

/** All calls to the server API. */
export const api = {
  login: (name: string, password: string) => request<User>('POST', '/auth/login', { name, password }),
  logout: () => request<{ ok: true }>('POST', '/auth/logout'),
  me: () => request<User>('GET', '/auth/me'),

  week: (date?: string, userId?: number) => request<WeekView>('GET', `${userId ? `/users/${userId}` : '/me'}/week${query({ date })}`),
  month: (month: string, userId?: number) => request<MonthView>('GET', `${userId ? `/users/${userId}` : '/me'}/month${query({ month })}`),
  vacation: (year: number, userId?: number) => request<VacationOverview>('GET', `${userId ? `/users/${userId}` : '/me'}/vacation${query({ year })}`),

  entry: (id: number, userId?: number) => request<StoredEntry>('GET', `${userId ? `/users/${userId}` : '/me'}/entries/${id}`),
  createEntry: (input: EntryInput, userId?: number) => request<StoredEntry>('POST', `${userId ? `/users/${userId}` : '/me'}/entries`, input),
  updateEntry: (id: number, input: EntryInput, userId?: number) =>
    request<StoredEntry>('PUT', `${userId ? `/users/${userId}` : '/me'}/entries/${id}`, input),
  deleteEntry: (id: number, userId?: number) => request<{ ok: true }>('DELETE', `${userId ? `/users/${userId}` : '/me'}/entries/${id}`),
  createAbsences: (input: AbsenceInput) => request<StoredAbsence[]>('POST', '/me/absences', input),
  deleteAbsence: (id: number) => request<{ ok: true }>('DELETE', `/me/absences/${id}`),

  users: () => request<User[]>('GET', '/users'),
  user: (id: number) => request<{ user: User; models: WorkModel[] }>('GET', `/users/${id}`),
  createUser: (input: UserCreateInput) => request<User>('POST', '/users', input),
  updateUser: (id: number, input: UserUpdateInput) => request<User>('PUT', `/users/${id}`, input),
  addWorkModel: (id: number, input: WorkModelInput) => request<WorkModel[]>('POST', `/users/${id}/work-models`, input),

  teams: () => request<Team[]>('GET', '/teams'),
  createTeam: (input: TeamInput) => request<Team>('POST', '/teams', input),
  renameTeam: (id: number, input: TeamInput) => request<Team>('PUT', `/teams/${id}`, input),
  deleteTeam: (id: number) => request<Team[]>('DELETE', `/teams/${id}`),

  closures: () => request<Closure[]>('GET', '/closures'),
  createClosure: (input: ClosureInput) => request<{ closures: Closure[]; hiddenEntries: HiddenEntriesLine[] }>('POST', '/closures', input),
  deleteClosure: (id: number) => request<Closure[]>('DELETE', `/closures/${id}`),
  settings: () => request<{ deadlineDay: number }>('GET', '/settings'),
  saveSettings: (deadlineDay: number) => request<{ deadlineDay: number }>('PUT', '/settings', { deadlineDay }),

  teamAbsences: (from: string, to: string) => request<TeamAbsence[]>('GET', `/team/absences${query({ from, to })}`),
  teamPlan: (date: string) => request<StaffPlanLine[]>('GET', `/team/plan${query({ date })}`),
  teamBalances: () => request<BalanceLine[]>('GET', '/team/balances'),
};
