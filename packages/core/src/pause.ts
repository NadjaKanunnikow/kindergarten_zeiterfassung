import type { TimeSpan } from './types';

/** A gap must be at least this long to count as a taken break. */
export const MIN_BREAK_GAP_MINUTES = 15;

/** Result of the break rule (F16, ArbZG § 4) for one day. */
export interface PauseResult {
  /** Sum of all time blocks before the deduction. */
  grossMinutes: number;
  /** Break required by law for the gross time. */
  requiredMinutes: number;
  /** Gaps of at least 15 minutes between blocks. */
  takenMinutes: number;
  /** Minutes that are deducted because the break was not taken. */
  deductionMinutes: number;
  /** grossMinutes minus deductionMinutes. */
  netMinutes: number;
}

/** Required break for a gross working time: 0 up to 6 h, 30 up to 9 h, 45 above. */
export function requiredBreakMinutes(grossMinutes: number): number {
  if (grossMinutes > 540) {
    return 45;
  }
  if (grossMinutes > 360) {
    return 30;
  }
  return 0;
}

/** Applies the break rule to all blocks of one day. Blocks must not overlap. */
export function applyPauseRule(blocks: readonly TimeSpan[]): PauseResult {
  const sortedBlocks = [...blocks].sort((first, second) => first.startMin - second.startMin);
  const grossMinutes = sortedBlocks.reduce((sum, block) => sum + (block.endMin - block.startMin), 0);
  const takenMinutes = sumBreakGaps(sortedBlocks);
  const requiredMinutes = requiredBreakMinutes(grossMinutes);
  const deductionMinutes = Math.max(0, requiredMinutes - takenMinutes);
  return {
    grossMinutes,
    requiredMinutes,
    takenMinutes,
    deductionMinutes,
    netMinutes: grossMinutes - deductionMinutes,
  };
}

function sumBreakGaps(sortedBlocks: readonly TimeSpan[]): number {
  let takenMinutes = 0;
  for (let index = 1; index < sortedBlocks.length; index++) {
    const gap = sortedBlocks[index].startMin - sortedBlocks[index - 1].endMin;
    if (gap >= MIN_BREAK_GAP_MINUTES) {
      takenMinutes += gap;
    }
  }
  return takenMinutes;
}
