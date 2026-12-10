import express, { type NextFunction, type Request, type Response } from 'express';
import session from 'express-session';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { requireLogin } from './auth';
import type { Db } from './db/connection';
import { ServiceError } from './errors';
import { adminRoutes } from './routes/adminRoutes';
import { authRoutes } from './routes/authRoutes';
import { meRoutes } from './routes/meRoutes';
import { teamRoutes } from './routes/teamRoutes';
import { SqliteSessionStore } from './sessionStore';

/** Options of the web application. */
export interface AppOptions {
  sessionSecret: string;
  /** Folder with the built frontend (apps/web/dist). Not served when missing. */
  staticDir?: string;
}

const SESSION_LIFETIME_MS = 12 * 60 * 60 * 1000;

/** Creates the Express application with API, login and (in production) the built frontend. */
export function createApp(db: Db, options: AppOptions): express.Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));
  app.use(
    session({
      name: 'kita.sid',
      secret: options.sessionSecret,
      store: new SqliteSessionStore(db),
      resave: false,
      saveUninitialized: false,
      rolling: true,
      cookie: { httpOnly: true, sameSite: 'strict', maxAge: SESSION_LIFETIME_MS },
    }),
  );

  app.use('/api/auth', authRoutes(db));
  app.use('/api/me', requireLogin(db), meRoutes(db));
  app.use('/api/team', requireLogin(db), teamRoutes(db));
  app.use('/api', requireLogin(db), adminRoutes(db));
  app.use('/api', (_request, response) => {
    response.status(404).json({ error: 'Nicht gefunden.' });
  });

  if (options.staticDir && existsSync(options.staticDir)) {
    const staticDir = options.staticDir;
    app.use(express.static(staticDir));
    app.get('*', (_request, response) => {
      response.sendFile(path.join(staticDir, 'index.html'));
    });
  }

  app.use((error: unknown, _request: Request, response: Response, _next: NextFunction) => {
    if (error instanceof ServiceError) {
      response.status(error.status).json({ error: error.message });
      return;
    }
    console.error(error);
    response.status(500).json({ error: 'Es ist ein Fehler aufgetreten. Bitte versuche es noch einmal.' });
  });

  return app;
}
