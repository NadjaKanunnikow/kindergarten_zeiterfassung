import { formatBalance } from '@kita/core';

/** A balance with sign and color: green for plus, red for minus. */
export function Balance({ minutes }: { minutes: number }) {
  const className = minutes > 0 ? 'plus' : minutes < 0 ? 'minus' : undefined;
  return <span className={className}>{formatBalance(minutes)}</span>;
}
