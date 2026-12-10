import { describe, expect, it } from 'vitest';
import { authenticate, hashPassword, verifyPassword } from '../src/auth';
import { findLoginByName } from '../src/repo/users';
import { createSeededDb } from './helpers';

describe('auth (N05)', () => {
  it('T29a: hashPassword speichert nur einen bcrypt-Hash, nie Klartext', () => {
    // Arrange
    const db = createSeededDb();

    // Act
    const hash = hashPassword('Geheim12345');
    const stored = findLoginByName(db, 'Anna Test');

    // Assert
    expect(hash).toMatch(/^\$2[aby]\$/);
    expect(hash).not.toContain('Geheim12345');
    expect(stored?.passwordHash).toMatch(/^\$2[aby]\$/);
    expect(stored?.passwordHash).not.toContain('Testpasswort123');
    expect(verifyPassword('Geheim12345', hash)).toBe(true);
  });

  it('T29b: Login mit richtigem Passwort ja, mit falschem nein', () => {
    // Arrange
    const db = createSeededDb();

    // Act
    const correct = authenticate(db, 'Anna Test', 'Testpasswort123');
    const wrong = authenticate(db, 'Anna Test', 'falsch');
    const unknown = authenticate(db, 'Niemand', 'Testpasswort123');

    // Assert
    expect(correct?.displayName).toBe('Anna Test');
    expect(wrong).toBeNull();
    expect(unknown).toBeNull();
  });

  it('accepts the name in any upper or lower case and with extra spaces', () => {
    // Arrange
    const db = createSeededDb();

    // Act
    const user = authenticate(db, '  anna   test ', 'Testpasswort123');

    // Assert
    expect(user?.displayName).toBe('Anna Test');
  });

  it('rejects the login of a deactivated user', () => {
    // Arrange
    const db = createSeededDb();
    db.prepare("UPDATE users SET active = 0 WHERE display_name = 'Anna Test'").run();

    // Act
    const user = authenticate(db, 'Anna Test', 'Testpasswort123');

    // Assert
    expect(user).toBeNull();
  });
});
