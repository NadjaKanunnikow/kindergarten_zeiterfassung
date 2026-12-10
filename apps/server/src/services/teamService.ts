import { firstErrorMessage, teamInputSchema } from '@kita/core';
import type { Db } from '../db/connection';
import { badRequest, notFound } from '../errors';
import { deleteTeam, findTeamById, insertTeam, renameTeam, teamNameExists, type Team } from '../repo/teams';

function parseTeamName(db: Db, rawInput: unknown, exceptTeamId?: number): string {
  const parsed = teamInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw badRequest(firstErrorMessage(parsed.error));
  }
  if (teamNameExists(db, parsed.data.name, exceptTeamId)) {
    throw badRequest(`Das Team „${parsed.data.name}“ gibt es schon.`);
  }
  return parsed.data.name;
}

/** Creates a team. Team names are unique, upper and lower case do not matter. */
export function createTeam(db: Db, rawInput: unknown): Team {
  const id = insertTeam(db, parseTeamName(db, rawInput));
  return findTeamById(db, id) as Team;
}

/** Renames a team. */
export function changeTeam(db: Db, teamId: number, rawInput: unknown): Team {
  if (findTeamById(db, teamId) === null) {
    throw notFound('Das Team wurde nicht gefunden.');
  }
  renameTeam(db, teamId, parseTeamName(db, rawInput, teamId));
  return findTeamById(db, teamId) as Team;
}

/** Deletes a team. Its members stay and have no team afterwards. */
export function removeTeam(db: Db, teamId: number): void {
  if (!deleteTeam(db, teamId)) {
    throw notFound('Das Team wurde nicht gefunden.');
  }
}

/** Throws when a team id is given that does not exist. */
export function assertTeamExists(db: Db, teamId: number | null | undefined): void {
  if (teamId !== null && teamId !== undefined && findTeamById(db, teamId) === null) {
    throw badRequest('Das gewählte Team gibt es nicht.');
  }
}
