import { useState } from 'react';

interface PasswordInputProps {
  value: string;
  onChange: (value: string) => void;
  autoComplete: 'current-password' | 'new-password';
  required?: boolean;
}

/** Password field with a button that shows or hides the typed password. */
export function PasswordInput({ value, onChange, autoComplete, required }: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  return (
    <span style={{ display: 'flex', gap: '0.4rem' }}>
      <input
        type={visible ? 'text' : 'password'}
        autoComplete={autoComplete}
        autoCapitalize="none"
        spellCheck={false}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        required={required}
      />
      <button
        type="button"
        className="button"
        style={{ flex: 'none', padding: '0.4rem 0.7rem' }}
        aria-pressed={visible}
        onClick={() => setVisible((current) => !current)}
      >
        {visible ? 'Verbergen' : 'Anzeigen'}
      </button>
    </span>
  );
}
