import { Router } from 'express';
import { authenticate, currentUser, requireLogin } from '../auth';
import type { Db } from '../db/connection';

/** Login, logout and "who am I" (prefix /api/auth). */
export function authRoutes(db: Db): Router {
  const router = Router();

  router.post('/login', (request, response, next) => {
    const { name, password } = (request.body ?? {}) as { name?: unknown; password?: unknown };
    const user = typeof name === 'string' && typeof password === 'string' ? authenticate(db, name, password) : null;
    if (user === null) {
      response.status(401).json({ error: 'Name oder Passwort ist falsch.' });
      return;
    }
    request.session.regenerate((error) => {
      if (error) {
        next(error);
        return;
      }
      request.session.userId = user.id;
      response.json(user);
    });
  });

  router.post('/logout', (request, response) => {
    request.session.destroy(() => {
      response.clearCookie('kita.sid');
      response.json({ ok: true });
    });
  });

  router.get('/me', requireLogin(db), (request, response) => {
    response.json(currentUser(request));
  });

  return router;
}
