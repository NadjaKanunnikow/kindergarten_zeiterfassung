import type { WorkModel, WorkModelInput } from '@kita/core';
import type { Db } from '../db/connection';

interface ModelRow {
  id: number;
  valid_from: string;
  vz_minutes_per_week: number;
  vacation_days_per_year: number;
}

interface BlockRow {
  model_id: number;
  weekday: number;
  start_min: number;
  end_min: number;
}

/**
 * Saves a work model. A model with the same validFrom is replaced,
 * so the management can correct a typo without creating a second model.
 */
export function saveWorkModel(db: Db, userId: number, model: WorkModelInput): number {
  const save = db.transaction(() => {
    db.prepare('DELETE FROM work_models WHERE user_id = ? AND valid_from = ?').run(userId, model.validFrom);
    const result = db
      .prepare('INSERT INTO work_models (user_id, valid_from, vz_minutes_per_week, vacation_days_per_year) VALUES (?, ?, ?, ?)')
      .run(userId, model.validFrom, model.vzMinutesPerWeek, model.vacationDaysPerYear);
    const modelId = Number(result.lastInsertRowid);
    const insertBlock = db.prepare('INSERT INTO work_model_blocks (model_id, weekday, start_min, end_min) VALUES (?, ?, ?, ?)');
    for (const block of model.blocks) {
      insertBlock.run(modelId, block.weekday, block.startMin, block.endMin);
    }
    return modelId;
  });
  return save();
}

/** All work models of a user with their blocks, oldest first. */
export function listWorkModels(db: Db, userId: number): WorkModel[] {
  const models = db
    .prepare('SELECT id, valid_from, vz_minutes_per_week, vacation_days_per_year FROM work_models WHERE user_id = ? ORDER BY valid_from')
    .all(userId) as ModelRow[];
  const blocks = db
    .prepare(
      `SELECT b.model_id, b.weekday, b.start_min, b.end_min FROM work_model_blocks b
       JOIN work_models m ON m.id = b.model_id WHERE m.user_id = ? ORDER BY b.weekday, b.start_min`,
    )
    .all(userId) as BlockRow[];
  return models.map((model) => ({
    id: model.id,
    validFrom: model.valid_from,
    vzMinutesPerWeek: model.vz_minutes_per_week,
    vacationDaysPerYear: model.vacation_days_per_year,
    blocks: blocks
      .filter((block) => block.model_id === model.id)
      .map((block) => ({ weekday: block.weekday, startMin: block.start_min, endMin: block.end_min })),
  }));
}
