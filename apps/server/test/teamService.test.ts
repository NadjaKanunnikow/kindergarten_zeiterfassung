import { describe, expect, it } from 'vitest';
import { listTeams } from '../src/repo/teams';
import { findUserById } from '../src/repo/users';
import { changeTeam, createTeam, removeTeam } from '../src/services/teamService';
import { changeUser, createUser } from '../src/services/userService';
import { actorOf, createSeededDb } from './helpers';

describe('teamService', () => {
  it('seeds the demo team with everybody except the management', () => {
    // Arrange
    const db = createSeededDb();

    // Act
    const teams = listTeams(db);

    // Assert
    expect(teams.map((team) => team.name)).toEqual(['Sonnengruppe']);
    expect(actorOf(db, 'Tina Team').teamId).toBe(teams[0].id);
    expect(actorOf(db, 'Anna Test').teamId).toBe(teams[0].id);
    expect(actorOf(db, 'Frau Leitung').teamId).toBeNull();
  });

  it('creates and renames a team', () => {
    // Arrange
    const db = createSeededDb();

    // Act
    const created = createTeam(db, { name: ' Mondgruppe ' });
    const renamed = changeTeam(db, created.id, { name: 'Sternengruppe' });

    // Assert
    expect(created.name).toBe('Mondgruppe');
    expect(renamed).toEqual({ id: created.id, name: 'Sternengruppe' });
  });

  it('rejects a team name that already exists, also in other case', () => {
    // Arrange
    const db = createSeededDb();

    // Act & Assert
    expect(() => createTeam(db, { name: 'sonnengruppe' })).toThrow('gibt es schon');
  });

  it('keeps the members when a team is deleted, without a team', () => {
    // Arrange
    const db = createSeededDb();
    const anna = actorOf(db, 'Anna Test');

    // Act
    removeTeam(db, anna.teamId as number);

    // Assert
    expect(listTeams(db)).toEqual([]);
    expect(findUserById(db, anna.id)?.teamId).toBeNull();
  });

  it('assigns a person to a team and moves her to another team', () => {
    // Arrange
    const db = createSeededDb();
    const moonTeam = createTeam(db, { name: 'Mondgruppe' });
    const clara = createUser(db, { displayName: 'Clara Probe', role: 'MITARBEITER', password: 'Startpasswort1' });

    // Act
    const moved = changeUser(db, clara.id, { displayName: 'Clara Probe', role: 'MITARBEITER', jobTitle: null, teamId: moonTeam.id, active: true });

    // Assert
    expect(clara.teamId).toBeNull();
    expect(moved.teamId).toBe(moonTeam.id);
  });

  it('rejects a person for a team that does not exist', () => {
    // Arrange
    const db = createSeededDb();

    // Act & Assert
    expect(() => createUser(db, { displayName: 'Clara Probe', role: 'MITARBEITER', teamId: 999, password: 'Startpasswort1' })).toThrow(
      'gibt es nicht',
    );
  });
});
