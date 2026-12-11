/** Pure 9-slot tile-editing state and operations for The Cipher's Secret and Guess rows. */

export type TileSlot = string | null;

export interface TileRowState {
  readonly slots: readonly TileSlot[];
  readonly cursor: number;
}

export const CIPHER_SLOTS = 9;

/** Resets all slots to empty and puts the cursor at slot 0. */
export function clearTiles(length = CIPHER_SLOTS): TileRowState {
  return { slots: Array<TileSlot>(length).fill(null), cursor: 0 };
}

/** Selects a slot in bounds without changing placed tiles. */
export function selectSlot(state: TileRowState, index: number): TileRowState {
  if (!Number.isInteger(index) || index < 0 || index >= state.slots.length) return state;
  if (index === state.cursor) return state;
  return { slots: state.slots, cursor: index };
}

function nextEmptySlot(slots: readonly TileSlot[], from: number): number | null {
  const len = slots.length;
  for (let offset = 1; offset < len; offset++) {
    const idx = (from + offset) % len;
    if (slots[idx] === null) return idx;
  }
  return null;
}

/** Places or replaces the tile at the cursor without shifting neighbors, then advances to the next empty slot. */
export function placeTile(state: TileRowState, tile: string): TileRowState {
  const slots = [...state.slots];
  slots[state.cursor] = tile;
  const next = nextEmptySlot(slots, state.cursor);
  const cursor = next ?? Math.min(state.cursor + 1, slots.length - 1);
  return { slots, cursor };
}

function inBounds(index: number, length: number): boolean {
  return Number.isInteger(index) && index >= 0 && index < length;
}

/** Moves a placed tile to an empty slot, or swaps two occupied slots without shifting neighbors. */
export function moveOrSwapTile(state: TileRowState, fromIndex: number, toIndex: number): TileRowState {
  const len = state.slots.length;
  if (!inBounds(fromIndex, len) || !inBounds(toIndex, len) || fromIndex === toIndex) return state;
  const fromTile = state.slots[fromIndex];
  if (fromTile === null || fromTile === undefined) return state;
  const slots = [...state.slots];
  slots[fromIndex] = slots[toIndex] ?? null;
  slots[toIndex] = fromTile;
  const cursor = slots[state.cursor] === null ? state.cursor : (nextEmptySlot(slots, state.cursor) ?? toIndex);
  return { slots, cursor };
}

/** Clears the selected slot if occupied, or the previous occupied slot if empty, without shifting neighbors. */
export function deleteTile(state: TileRowState): TileRowState {
  if (state.slots[state.cursor] !== null) {
    const slots = [...state.slots];
    slots[state.cursor] = null;
    return { slots, cursor: state.cursor };
  }
  for (let i = state.cursor - 1; i >= 0; i--) {
    if (state.slots[i] !== null) {
      const slots = [...state.slots];
      slots[i] = null;
      return { slots, cursor: i };
    }
  }
  return state;
}

/** Returns all 9 tiles in slot order when every slot is filled, or null otherwise. */
export function filledTiles(state: TileRowState): string[] | null {
  return state.slots.every((t): t is string => t !== null) ? [...state.slots] : null;
}

/** Returns only the non-null tiles in slot order. */
export function placedTiles(state: TileRowState): string[] {
  return state.slots.filter((t): t is string => t !== null);
}

/** Returns the number of filled slots. */
export function filledCount(state: TileRowState): number {
  return state.slots.reduce((n, t) => n + (t !== null ? 1 : 0), 0);
}
