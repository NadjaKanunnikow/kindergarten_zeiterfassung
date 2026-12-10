import type { PersonData } from '@kita/core';
import type { Db } from '../db/connection';
import { listAbsences } from './absences';
import { listClosures } from './closures';
import { listEntries } from './entries';
import { listWorkModels } from './workModels';

/** Loads everything the calculation in core needs for one person. */
export function loadPersonData(db: Db, userId: number): PersonData {
  return {
    models: listWorkModels(db, userId),
    entries: listEntries(db, userId),
    absences: listAbsences(db, userId),
    closures: listClosures(db),
  };
}
