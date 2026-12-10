import { Router } from 'express';
import { currentUser } from '../auth';
import { nowIso, todayIso } from '../clock';
import type { Db } from '../db/connection';
import { notFound } from '../errors';
import { findEntryById } from '../repo/entries';
import { changeEntry, createAbsences, createEntry, removeAbsence, removeEntry, type ChangeClock } from '../services/timeService';
import { buildMonthView, buildVacationView, buildWeekView } from '../services/viewService';

function clock(): ChangeClock {
  return { today: todayIso(), now: nowIso() };
}

/** Own times of the logged-in user (prefix /api/me). Needs requireLogin before. */
export function meRoutes(db: Db): Router {
  const router = Router();

  router.get('/week', (request, response) => {
    response.json(buildWeekView(db, currentUser(request).id, request.query.date, todayIso()));
  });

  router.get('/month', (request, response) => {
    response.json(buildMonthView(db, currentUser(request).id, request.query.month, todayIso()));
  });

  router.get('/vacation', (request, response) => {
    response.json(buildVacationView(db, currentUser(request).id, request.query.year, todayIso()));
  });

  router.get('/entries/:id', (request, response) => {
    const entry = findEntryById(db, Number(request.params.id));
    if (entry === null || entry.userId !== currentUser(request).id) {
      throw notFound('Der Eintrag wurde nicht gefunden.');
    }
    response.json(entry);
  });

  router.post('/entries', (request, response) => {
    response.status(201).json(createEntry(db, currentUser(request), request.body, clock()));
  });

  router.put('/entries/:id', (request, response) => {
    response.json(changeEntry(db, currentUser(request), Number(request.params.id), request.body, clock()));
  });

  router.delete('/entries/:id', (request, response) => {
    removeEntry(db, currentUser(request), Number(request.params.id), clock());
    response.json({ ok: true });
  });

  router.post('/absences', (request, response) => {
    response.status(201).json(createAbsences(db, currentUser(request), request.body, clock()));
  });

  router.delete('/absences/:id', (request, response) => {
    removeAbsence(db, currentUser(request), Number(request.params.id), clock());
    response.json({ ok: true });
  });

  return router;
}
