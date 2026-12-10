import { useState, type FormEvent } from 'react';
import { useAuth } from '../auth';
import { PasswordInput } from '../components/PasswordInput';

/** Login with the person's name and password. */
export function LoginPage() {
  const { login } = useAuth();
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(name, password);
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : 'Anmeldung fehlgeschlagen.');
      setBusy(false);
    }
  }

  return (
    <main style={{ maxWidth: 420, margin: '0 auto', padding: '2rem 1rem' }}>
      <h1>Kita Sonnenschein – Arbeitszeit</h1>
      <form className="card" onSubmit={handleSubmit}>
        {error && (
          <div className="message message-error" role="alert">
            {error}
          </div>
        )}
        <label className="field">
          <span>Name (Vor- und Nachname)</span>
          <input autoComplete="username" value={name} onChange={(event) => setName(event.target.value)} required />
        </label>
        <label className="field">
          <span>Passwort</span>
          <PasswordInput autoComplete="current-password" value={password} onChange={setPassword} required />
        </label>
        <button type="submit" className="button button-primary button-big" disabled={busy}>
          Anmelden
        </button>
      </form>
      <p className="muted">Passwort vergessen? Bitte bei der Leitung melden.</p>
    </main>
  );
}
