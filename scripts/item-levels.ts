// Learns item levels for GearScore (see src/lib/itemlevels.ts) and saves them to data/item-levels.json.
// The poller runs this after every poll; `npm run item-levels` runs it on its own.
import { idsToLookUp, recordArmoryLevels } from '../src/lib/itemlevels.ts';
import { lookUpItemLevel } from '../src/lib/sources/itemlevel-lookup.ts';
import { readItemLevels, readSnapshots, writeItemLevels } from '../src/lib/store.ts';

export async function updateItemLevels() {
  const snapshots = await readSnapshots();
  const book = recordArmoryLevels(await readItemLevels(), snapshots);
  const now = Date.now();
  const ids = idsToLookUp(snapshots.at(-1), book, now);
  let found = 0;
  let failed = 0;
  for (const id of ids) {
    try {
      const hit = await lookUpItemLevel(id);
      if (hit) {
        book.levels[id] = hit;
        delete book.notFound[id];
        found++;
      } else {
        book.notFound[id] = now;
      }
    } catch (e) {
      // Left out of the book, so the next poll tries again.
      failed++;
      console.log(`  ⚠ item ${id}: ${(e as Error).message}`);
    }
  }
  await writeItemLevels(book);
  if (ids.length) console.log(`Item levels: looked up ${ids.length}, found ${found}, unknown ${ids.length - found - failed}, failed ${failed}.`);
}

if (import.meta.main) await updateItemLevels();
