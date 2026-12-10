import { applyPauseRule } from './pause';
import type { PlanBlock, WorkModel } from './types';

/** Returns the work model that is valid on the date, or null before the first model. */
export function findModelForDate(models: readonly WorkModel[], isoDate: string): WorkModel | null {
  let matchingModel: WorkModel | null = null;
  for (const model of models) {
    if (model.validFrom <= isoDate && (matchingModel === null || model.validFrom > matchingModel.validFrom)) {
      matchingModel = model;
    }
  }
  return matchingModel;
}

/** Planned child-time blocks of one weekday, sorted by start. */
export function planBlocksForWeekday(model: WorkModel, weekday: number): PlanBlock[] {
  return model.blocks
    .filter((block) => block.weekday === weekday)
    .sort((first, second) => first.startMin - second.startMin);
}

/** Weekdays (1-7) on which the model plans child time. */
export function workdaysOfModel(model: WorkModel): number[] {
  return [...new Set(model.blocks.map((block) => block.weekday))].sort((first, second) => first - second);
}

/** Returns true when the model plans child time on this weekday. */
export function isWorkday(model: WorkModel | null, weekday: number): boolean {
  return model !== null && model.blocks.some((block) => block.weekday === weekday);
}

/** Planned child time per week, with the break rule applied per day. */
export function weeklyChildMinutes(model: WorkModel): number {
  return workdaysOfModel(model).reduce(
    (sum, weekday) => sum + applyPauseRule(planBlocksForWeekday(model, weekday)).netMinutes,
    0,
  );
}

/**
 * Daily target (Tagesarbeitszeit, F12): (child time per week + VZ per week) / workdays per week.
 * A remainder is rounded down to whole minutes.
 */
export function dailyTargetMinutes(model: WorkModel): number {
  const workdayCount = workdaysOfModel(model).length;
  if (workdayCount === 0) {
    return 0;
  }
  return Math.floor((weeklyChildMinutes(model) + model.vzMinutesPerWeek) / workdayCount);
}
