// Item levels by item id, kept in data/item-levels.json. The armory stopped sending item levels
// around 2026-11-27, and GearScore needs them. An item's level never changes, so each one is
// learned once: from what the armory showed before it stopped (Forever's own numbers, which
// differ from the original game's for a few items), else from a lookup of the original game's item.
// Items new in Forever exist in no public lookup, so some stay unknown.

import type { EquippedItem, Snapshot } from './model.ts';

export type ItemLevelSource = 'armory' | 'blizzard' | 'wowhead';

export interface ItemLevelBook {
  /** Known item levels by item id. */
  levels: Record<string, { level: number; from: ItemLevelSource }>;
  /** Item ids no lookup knew, with when that was last checked (epoch ms). */
  notFound: Record<string, number>;
}

export const emptyBook = (): ItemLevelBook => ({ levels: {}, notFound: {} });

/** How long to wait before looking up an item again that no lookup knew. */
export const RETRY_NOT_FOUND_MS = 7 * 24 * 3_600_000;

/** Adds every item level the armory showed in `snapshots`. The armory's number beats a lookup's. */
export function recordArmoryLevels(book: ItemLevelBook, snapshots: Snapshot[]): ItemLevelBook {
  const levels = { ...book.levels };
  const notFound = { ...book.notFound };
  for (const s of snapshots) {
    for (const c of s.characters) {
      for (const item of c.gear ?? []) {
        if (item.itemLevel === undefined) continue;
        levels[item.id] = { level: item.itemLevel, from: 'armory' };
        delete notFound[item.id];
      }
    }
  }
  return { levels, notFound };
}

/** Ids of equipped items with no item level that the book can't fill and that are due a lookup. */
export function idsToLookUp(snapshot: Snapshot | undefined, book: ItemLevelBook, now: number): number[] {
  const ids = new Set<number>();
  for (const c of snapshot?.characters ?? []) {
    for (const item of c.gear ?? []) {
      if (item.itemLevel !== undefined || book.levels[item.id]) continue;
      const checked = book.notFound[item.id];
      if (checked !== undefined && now - checked < RETRY_NOT_FOUND_MS) continue;
      ids.add(item.id);
    }
  }
  return [...ids];
}

/** The gear with every missing item level the book knows filled in. */
export function withItemLevels(gear: EquippedItem[] | null | undefined, book: ItemLevelBook): EquippedItem[] | null | undefined {
  if (!gear) return gear;
  return gear.map((item) => {
    const known = book.levels[item.id];
    return item.itemLevel === undefined && known ? { ...item, itemLevel: known.level } : item;
  });
}
