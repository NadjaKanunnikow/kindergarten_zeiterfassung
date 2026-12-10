import { firstErrorMessage, userCreateSchema, userUpdateSchema, workModelInputSchema, type WorkModel } from '@kita/core';
import { hashPassword } from '../auth';
import type { Db } from '../db/connection';
import { badRequest, notFound } from '../errors';
import { findUserById, insertUser, nameExists, updatePasswordHash, updateUser, type User } from '../repo/users';
import { listWorkModels, saveWorkModel } from '../repo/workModels';
import { assertTeamExists } from './teamService';

function assertNameIsFree(db: Db, name: string, exceptUserId?: number): void {
  if (nameExists(db, name, exceptUserId)) {
    throw badRequest(`Den Namen „${name}“ gibt es schon. Bitte den Namen unterscheidbar machen, z. B. mit dem zweiten Vornamen.`);
  }
}

/** Creates a user account with a hashed password (F04). The name is also the login name. */
export function createUser(db: Db, rawInput: unknown): User {
  const parsed = userCreateSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw badRequest(firstErrorMessage(parsed.error));
  }
  const input = parsed.data;
  assertNameIsFree(db, input.displayName);
  assertTeamExists(db, input.teamId);
  const id = insertUser(db, {
    passwordHash: hashPassword(input.password),
    displayName: input.displayName,
    role: input.role,
    jobTitle: input.jobTitle ?? null,
    teamId: input.teamId ?? null,
  });
  return findUserById(db, id) as User;
}

/** Changes a user. A new password is only set when one is given. */
export function changeUser(db: Db, userId: number, rawInput: unknown): User {
  if (findUserById(db, userId) === null) {
    throw notFound('Die Person wurde nicht gefunden.');
  }
  const parsed = userUpdateSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw badRequest(firstErrorMessage(parsed.error));
  }
  const input = parsed.data;
  assertNameIsFree(db, input.displayName, userId);
  assertTeamExists(db, input.teamId);
  updateUser(db, userId, {
    displayName: input.displayName,
    role: input.role,
    jobTitle: input.jobTitle ?? null,
    teamId: input.teamId ?? null,
    active: input.active,
  });
  if (input.password) {
    updatePasswordHash(db, userId, hashPassword(input.password));
  }
  return findUserById(db, userId) as User;
}

/** Saves a work model with "valid from" for a user (F04, F07). */
export function addWorkModel(db: Db, userId: number, rawInput: unknown): WorkModel[] {
  if (findUserById(db, userId) === null) {
    throw notFound('Die Person wurde nicht gefunden.');
  }
  const parsed = workModelInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw badRequest(firstErrorMessage(parsed.error));
  }
  saveWorkModel(db, userId, parsed.data);
  return listWorkModels(db, userId);
}
