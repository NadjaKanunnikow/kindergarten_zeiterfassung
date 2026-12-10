import { Router } from 'express';
import { currentUser, requireRole } from '../auth';
import { todayIso } from '../clock';
import type { Db } from '../db/connection';
import { buildBalanceOverview, buildStaffPlan, buildTeamAbsences } from '../services/viewService';

/** Team overviews for management and team lead, filtered by read permission (prefix /api/team). Needs requireLogin before. */
export function teamRoutes(db: Db): Router {
  const router = Router();
  router.use(requireRole('ADMIN', 'TEAMLEITUNG'));

  router.get('/absences', (request, response) => {
    response.json(buildTeamAbsences(db, currentUser(request), request.query.from, request.query.to, todayIso()));
  });

  router.get('/plan', (request, response) => {
    response.json(buildStaffPlan(db, currentUser(request), request.query.date, todayIso()));
  });

  router.get('/balances', (request, response) => {
    response.json(buildBalanceOverview(db, currentUser(request), todayIso()));
  });

  return router;
}
