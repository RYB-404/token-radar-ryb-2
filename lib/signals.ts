// Signals derived only from the sealed snapshot. No protocol name is special-cased.
import type { Snapshot, SnapshotProtocol } from './model.ts';

/** A protocol deployed on more chains has a wider surface for a future launch. */
export function chainBreadth(p: SnapshotProtocol): number {
  return 1 + Math.min(p.chains.length, 4) * 0.03;
}

/** The snapshot's own seven-day trend, signed and clamped, used as a momentum signal. */
export function growthSignal(p: SnapshotProtocol): number {
  const g = typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : 0;
  return Math.max(-60, Math.min(120, g));
}

/** How many tracked protocols share this category: a crowded category is a validated one. */
export function categoryDepth(snapshot: Snapshot, p: SnapshotProtocol): number {
  if (p.category === null) return 1;
  const n = snapshot.protocols.filter((q) => q.category === p.category).length;
  return 1 + Math.min(n, 200) / 1000;
}
