import type { ReactElement } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import type { Role } from '@kita/core';
import { useAuth } from './auth';
import { Layout } from './components/Layout';
import { AbsencePage } from './pages/AbsencePage';
import { AdminPage } from './pages/AdminPage';
import { EntryFormPage } from './pages/EntryFormPage';
import { LoginPage } from './pages/LoginPage';
import { MonthPage } from './pages/MonthPage';
import { TeamPage } from './pages/TeamPage';
import { UserEditPage } from './pages/UserEditPage';
import { WeekPage } from './pages/WeekPage';

function OnlyFor({ roles, children }: { roles: Role[]; children: ReactElement }) {
  const { user } = useAuth();
  return user && roles.includes(user.role) ? children : <Navigate to="/" replace />;
}

/** Routes of the application. Without login only the login page is shown. */
export function App() {
  const { user, loading } = useAuth();
  if (loading) {
    return <p style={{ padding: '1rem' }}>Lädt …</p>;
  }
  if (user === null) {
    return <LoginPage />;
  }
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<WeekPage />} />
        <Route path="eintragen" element={<EntryFormPage />} />
        <Route path="eintragen/:id" element={<EntryFormPage />} />
        <Route path="abwesenheit" element={<AbsencePage />} />
        <Route path="monat" element={<MonthPage />} />
        <Route
          path="team"
          element={
            <OnlyFor roles={['ADMIN', 'TEAMLEITUNG']}>
              <TeamPage />
            </OnlyFor>
          }
        />
        <Route
          path="leitung"
          element={
            <OnlyFor roles={['ADMIN']}>
              <AdminPage />
            </OnlyFor>
          }
        />
        <Route
          path="leitung/person/:id"
          element={
            <OnlyFor roles={['ADMIN']}>
              <UserEditPage />
            </OnlyFor>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
