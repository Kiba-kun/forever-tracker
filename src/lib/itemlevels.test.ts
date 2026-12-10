import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { emptyBook, idsToLookUp, recordArmoryLevels, RETRY_NOT_FOUND_MS, withItemLevels } from './itemlevels.ts';
import type { EquippedItem, Snapshot } from './model.ts';

const item = (id: number, itemLevel?: number): EquippedItem => ({ id, name: `Item ${id}`, quality: 'Rare', icon: null, slot: 'CLOAK', ...(itemLevel === undefined ? {} : { itemLevel }) });
const snap = (gear: EquippedItem[]) => ({ takenAt: 0, source: 'armory', errors: [], characters: [{ name: 'A', gear }] }) as unknown as Snapshot;

describe('item levels', () => {
  it('learns what the armory showed, over a lookup', () => {
    const book = { levels: { 1: { level: 24, from: 'blizzard' as const } }, notFound: { 2: 0 } };
    const learned = recordArmoryLevels(book, [snap([item(1, 22), item(2, 30), item(3)])]);
    assert.deepEqual(learned, { levels: { 1: { level: 22, from: 'armory' }, 2: { level: 30, from: 'armory' } }, notFound: {} });
  });

  it('looks up only missing items it does not know, retrying unknown ones after a week', () => {
    const now = 10 * RETRY_NOT_FOUND_MS;
    const book = { levels: { 1: { level: 20, from: 'armory' as const } }, notFound: { 2: now - 1, 3: now - RETRY_NOT_FOUND_MS } };
    assert.deepEqual(idsToLookUp(snap([item(1), item(2), item(3), item(4), item(4), item(5, 10)]), book, now), [3, 4]);
    assert.deepEqual(idsToLookUp(undefined, book, now), []);
  });

  it('fills missing item levels and keeps ones the armory gave', () => {
    const book = { ...emptyBook(), levels: { 1: { level: 20, from: 'blizzard' as const }, 2: { level: 99, from: 'blizzard' as const } } };
    assert.deepEqual(withItemLevels([item(1), item(2, 25), item(3)], book), [item(1, 20), item(2, 25), item(3)]);
    assert.equal(withItemLevels(null, book), null);
  });
});
