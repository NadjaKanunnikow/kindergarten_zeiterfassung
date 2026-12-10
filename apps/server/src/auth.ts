import bcrypt from 'bcryptjs';
import type { NextFunction, Request, Response } from 'express';
import type { Role } from '@kita/core';
import type { Db } from './db/connection';
import { forbidden, ServiceError } from './errors';
import { findLoginByName, findUserById, type User } from './repo/users';

const BCRYPT_ROUNDS = 10;

declare module 'express-session' {
  interface SessionData {
    userId?: number;
  }
}

declare global {
  namespace Express {
    interface Request {
      /** The logged-in user. Set by requireLogin. */
      user?: User;
    }
  }
}

/** Creates a bcrypt hash. Only the hash is stored, never the password (N05). */
export function hashPassword(password: string): string {
  return bcrypt.hashSync(password, BCRYPT_ROUNDS);
}

/** Checks a password against a stored bcrypt hash. */
export function verifyPassword(password: string, passwordHash: string): boolean {
  return bcrypt.compareSync(password, passwordHash);
}

/** Returns the active user for correct credentials, otherwise null. The login name is the person's name. */
export function authenticate(db: Db, name: string, password: string): User | null {
  const login = findLoginByName(db, name.trim().replace(/\s+/g, ' '));
  if (login === null || !login.user.active) {
    return null;
  }
  return verifyPassword(password, login.passwordHash) ? login.user : null;
}

/** Middleware: loads the logged-in user from the session or answers 401. */
export function requireLogin(db: Db) {
  return (request: Request, response: Response, next: NextFunction): void => {
    const userId = request.session.userId;
    const user = userId === undefined ? null : findUserById(db, userId);
    if (user === null || !user.active) {
      response.status(401).json({ error: 'Bitte melde dich an.' });
      return;
    }
    request.user = user;
    next();
  };
}

/** Middleware: allows only the given roles. Use it after requireLogin. */
export function requireRole(...roles: Role[]) {
  return (request: Request, _response: Response, next: NextFunction): void => {
    if (!request.user || !roles.includes(request.user.role)) {
      next(forbidden());
      return;
    }
    next();
  };
}

/** Returns the logged-in user. Throws when a route forgot requireLogin. */
export function currentUser(request: Request): User {
  if (!request.user) {
    throw new ServiceError(401, 'Bitte melde dich an.');
  }
  return request.user;
}
