import { ROLE_LABELS } from '@kita/core';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth, useCurrentUser } from '../auth';
import styles from './Layout.module.css';

function navClass({ isActive }: { isActive: boolean }): string {
  return isActive ? `${styles.navLink} ${styles.navLinkActive}` : styles.navLink;
}

/** Page frame with header and navigation. The navigation is hidden in print. */
export function Layout() {
  const user = useCurrentUser();
  const { logout } = useAuth();
  const seesTeam = user.role === 'ADMIN' || user.role === 'TEAMLEITUNG';

  return (
    <>
      <header className={`${styles.header} no-print`}>
        <div className={styles.headerInner}>
          <span className={styles.brand}>Kita Sonnenschein</span>
          <span className={styles.userLine}>
            {user.displayName} ({ROLE_LABELS[user.role]})
            <button type="button" className={styles.logout} onClick={() => void logout()}>
              Abmelden
            </button>
          </span>
        </div>
      </header>
      <nav className={`${styles.nav} no-print`} aria-label="Hauptmenü">
        <div className={styles.navInner}>
          <NavLink to="/" end className={navClass}>
            Meine Woche
          </NavLink>
          <NavLink to="/abwesenheit" className={navClass}>
            Abwesenheit
          </NavLink>
          <NavLink to="/monat" className={navClass}>
            Monatsnachweis
          </NavLink>
          {seesTeam && (
            <NavLink to="/team" className={navClass}>
              Team
            </NavLink>
          )}
          {user.role === 'ADMIN' && (
            <NavLink to="/leitung" className={navClass}>
              Leitung
            </NavLink>
          )}
        </div>
      </nav>
      <main className={styles.main}>
        <Outlet />
      </main>
    </>
  );
}
