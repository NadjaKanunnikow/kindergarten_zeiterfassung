import { Router } from 'express';
import { closureInputSchema, firstErrorMessage, settingsInputSchema } from '@kita/core';
import { currentUser, requireRole } from '../auth';
import { nowIso, todayIso } from '../clock';
import type { Db } from '../db/connection';
import { badRequest, notFound } from '../errors';
import { backupFileName, createBackup } from '../jobs/backup';
import { deleteClosure, insertClosure, listClosures } from '../repo/closures';
import { findEntryById } from '../repo/entries';
import { getDeadlineDay, setDeadlineDay } from '../repo/settings';
import { listTeams } from '../repo/teams';
import { findUserById } from '../repo/users';
import { listWorkModels } from '../repo/workModels';
import { changeEntry, createEntry, removeEntry, type ChangeClock } from '../services/timeService';
import { changeTeam, createTeam, removeTeam } from '../services/teamService';
import { addWorkModel, changeUser, createUser } from '../services/userService';
import { assertCanRead, buildHiddenEntries, buildMonthView, buildVacationView, buildWeekView, listReadableUsers } from '../services/viewService';

function changeClock(): ChangeClock {
  return { today: todayIso(), now: nowIso() };
}

/** Management and reading of other people's times (prefix /api). Needs requireLogin before. */
export function adminRoutes(db: Db): Router {
  const router = Router();
  const adminOnly = requireRole('ADMIN');
  const canReadOthers = requireRole('ADMIN', 'TEAMLEITUNG');

  router.get('/users', canReadOthers, (request, response) => {
    response.json(listReadableUsers(db, currentUser(request)));
  });

  router.get('/users/:id', adminOnly, (request, response) => {
    const userId = Number(request.params.id);
    const user = findUserById(db, userId);
    if (user === null) {
      throw notFound('Die Person wurde nicht gefunden.');
    }
    response.json({ user, models: listWorkModels(db, userId) });
  });

  router.post('/users', adminOnly, (request, response) => {
    response.status(201).json(createUser(db, request.body));
  });

  router.put('/users/:id', adminOnly, (request, response) => {
    response.json(changeUser(db, Number(request.params.id), request.body));
  });

  router.post('/users/:id/work-models', adminOnly, (request, response) => {
    response.status(201).json(addWorkModel(db, Number(request.params.id), request.body));
  });

  router.get('/users/:id/entries/:entryId', adminOnly, (request, response) => {
    const entry = findEntryById(db, Number(request.params.entryId));
    if (entry === null || entry.userId !== Number(request.params.id)) {
      throw notFound('Der Eintrag wurde nicht gefunden.');
    }
    response.json(entry);
  });

  router.post('/users/:id/entries', adminOnly, (request, response) => {
    response.status(201).json(createEntry(db, currentUser(request), request.body, changeClock(), Number(request.params.id)));
  });

  router.put('/users/:id/entries/:entryId', adminOnly, (request, response) => {
    response.json(changeEntry(db, currentUser(request), Number(request.params.entryId), request.body, changeClock()));
  });

  router.delete('/users/:id/entries/:entryId', adminOnly, (request, response) => {
    removeEntry(db, currentUser(request), Number(request.params.entryId), changeClock());
    response.json({ ok: true });
  });

  router.get('/users/:id/week', canReadOthers, (request, response) => {
    assertCanRead(db, currentUser(request), Number(request.params.id));
    response.json(buildWeekView(db, Number(request.params.id), request.query.date, todayIso()));
  });

  router.get('/users/:id/month', canReadOthers, (request, response) => {
    assertCanRead(db, currentUser(request), Number(request.params.id));
    response.json(buildMonthView(db, Number(request.params.id), request.query.month, todayIso()));
  });

  router.get('/users/:id/vacation', canReadOthers, (request, response) => {
    assertCanRead(db, currentUser(request), Number(request.params.id));
    response.json(buildVacationView(db, Number(request.params.id), request.query.year, todayIso()));
  });

  router.get('/teams', adminOnly, (_request, response) => {
    response.json(listTeams(db));
  });

  router.post('/teams', adminOnly, (request, response) => {
    response.status(201).json(createTeam(db, request.body));
  });

  router.put('/teams/:id', adminOnly, (request, response) => {
    response.json(changeTeam(db, Number(request.params.id), request.body));
  });

  router.delete('/teams/:id', adminOnly, (request, response) => {
    removeTeam(db, Number(request.params.id));
    response.json(listTeams(db));
  });

  router.get('/closures', (_request, response) => {
    response.json(listClosures(db));
  });

  router.post('/closures', adminOnly, (request, response) => {
    const parsed = closureInputSchema.safeParse(request.body);
    if (!parsed.success) {
      throw badRequest(firstErrorMessage(parsed.error));
    }
    insertClosure(db, parsed.data);
    const hiddenEntries = buildHiddenEntries(db, parsed.data.startDate, parsed.data.endDate);
    response.status(201).json({ closures: listClosures(db), hiddenEntries });
  });

  router.delete('/closures/:id', adminOnly, (request, response) => {
    if (!deleteClosure(db, Number(request.params.id))) {
      throw notFound('Die Betriebsferien wurden nicht gefunden.');
    }
    response.json(listClosures(db));
  });

  router.get('/settings', adminOnly, (_request, response) => {
    response.json({ deadlineDay: getDeadlineDay(db) });
  });

  router.put('/settings', adminOnly, (request, response) => {
    const parsed = settingsInputSchema.safeParse(request.body);
    if (!parsed.success) {
      throw badRequest(firstErrorMessage(parsed.error));
    }
    setDeadlineDay(db, parsed.data.deadlineDay);
    response.json({ deadlineDay: getDeadlineDay(db) });
  });

  router.get('/backup', adminOnly, (_request, response) => {
    const file = createBackup(db);
    response.setHeader('Content-Type', 'application/vnd.sqlite3');
    response.setHeader('Content-Disposition', `attachment; filename="${backupFileName(todayIso())}"`);
    response.send(file);
  });

  return router;
}
