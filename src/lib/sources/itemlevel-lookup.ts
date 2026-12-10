// Looks up an item's level by id in the original game's item data, for items the armory
// no longer gives a level (see itemlevels.ts). Uses Blizzard's item API when Battle.net
// credentials are set, else Wowhead's Classic tooltips, which need none (the hosted poller has none).

import { blizzard, BlizzardApiError, hasCredentials } from '../blizzard/client.ts';
import type { ItemLevelSource } from '../itemlevels.ts';

/** The item's level, or null when the lookup doesn't know the item (e.g. an item new in Forever). Throws on other failures. */
export async function lookUpItemLevel(id: number): Promise<{ level: number; from: ItemLevelSource } | null> {
  if (hasCredentials()) {
    try {
      const item = await blizzard.classicItem(id);
      return typeof item.level === 'number' ? { level: item.level, from: 'blizzard' } : null;
    } catch (e) {
      if (e instanceof BlizzardApiError && e.status === 404) return null;
      throw e;
    }
  }
  return wowheadItemLevel(id);
}

/** Wowhead's Classic Era item data. */
const WOWHEAD_CLASSIC = 4;

async function wowheadItemLevel(id: number): Promise<{ level: number; from: ItemLevelSource } | null> {
  const res = await fetch(`https://nether.wowhead.com/tooltip/item/${id}?dataEnv=${WOWHEAD_CLASSIC}`, { cache: 'no-store' });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Wowhead ${res.status} for item ${id}`);
  const { tooltip } = (await res.json()) as { tooltip?: string };
  const level = tooltip?.match(/<!--ilvl-->(\d+)/)?.[1];
  return level ? { level: Number(level), from: 'wowhead' } : null;
}
