import { describe, expect, it } from "vitest";
import { canDelete, clearTiles, deleteTile, filledCount, filledTiles, moveOrSwapTile, placeTile, placedTiles, selectSlot, type TileRowState } from "../../src/shared/cipher-tiles";

describe("cipher tile editing", () => {
  it("starts with 9 empty slots and cursor at 0", () => {
    const state = clearTiles();
    expect(state.slots).toEqual([null, null, null, null, null, null, null, null, null]);
    expect(state.cursor).toBe(0);
  });

  it("selects a slot within 0..8 and ignores out-of-bounds indices", () => {
    const initial = clearTiles();
    const selected = selectSlot(initial, 4);
    expect(selected.cursor).toBe(4);
    expect(selectSlot(selected, -1).cursor).toBe(4);
    expect(selectSlot(selected, 9).cursor).toBe(4);
  });

  it("places tiles sequentially and advances cursor to the next empty slot", () => {
    let state = clearTiles();
    for (const tile of ["1", "2", "+"]) {
      state = placeTile(state, tile);
    }
    expect(state.slots).toEqual(["1", "2", "+", null, null, null, null, null, null]);
    expect(state.cursor).toBe(3);
  });

  it("replaces a selected slot in place without shifting neighbors and jumps to the next empty slot (wrapping around)", () => {
    let state = clearTiles();
    for (const tile of ["1", "2", "+", "4"]) {
      state = placeTile(state, tile);
    }
    // Select slot 1 ('2') and replace with '9': next empty is slot 4.
    state = selectSlot(state, 1);
    state = placeTile(state, "9");
    expect(state.slots).toEqual(["1", "9", "+", "4", null, null, null, null, null]);
    expect(state.cursor).toBe(4);

    // Leave slot 0 empty, fill slots 1..8 except 0, then replace slot 5 -> wraps to slot 0.
    state = { slots: [null, "2", "3", "+", "4", "=", "1", "2", "7"], cursor: 5 };
    state = placeTile(state, "−");
    expect(state.slots).toEqual([null, "2", "3", "+", "4", "−", "1", "2", "7"]);
    expect(state.cursor).toBe(0);
  });

  it("replaces a tile when all 9 slots are filled and keeps cursor in bounds", () => {
    let state = clearTiles();
    for (const tile of ["1", "2", "3", "+", "4", "=", "1", "2", "7"]) {
      state = placeTile(state, tile);
    }
    expect(state.cursor).toBe(8);
    state = selectSlot(state, 2);
    state = placeTile(state, "5");
    expect(state.slots).toEqual(["1", "2", "5", "+", "4", "=", "1", "2", "7"]);
    expect(state.cursor).toBe(3);

    state = selectSlot(state, 8);
    state = placeTile(state, "9");
    expect(state.slots).toEqual(["1", "2", "5", "+", "4", "=", "1", "2", "9"]);
    expect(state.cursor).toBe(8);
  });

  it("moves a placed tile onto an empty slot without shifting neighbors", () => {
    const start = { slots: ["1", "2", "+", null, null, null, null, null, null], cursor: 3 };
    // Move slot 0 ('1') onto empty slot 5: cursor stays at empty slot 3.
    const moved = moveOrSwapTile(start, 0, 5);
    expect(moved.slots).toEqual([null, "2", "+", null, null, "1", null, null, null]);
    expect(moved.cursor).toBe(3);

    // Move slot 1 ('2') directly onto the cursor slot 3: cursor advances to next empty slot (4).
    const movedToCursor = moveOrSwapTile(moved, 1, 3);
    expect(movedToCursor.slots).toEqual([null, null, "+", "2", null, "1", null, null, null]);
    expect(movedToCursor.cursor).toBe(4);
  });

  it("swaps two occupied tiles and updates cursor cleanly", () => {
    const partial = { slots: ["1", "2", "+", null, null, null, null, null, null], cursor: 3 };
    const swappedPartial = moveOrSwapTile(partial, 0, 2);
    expect(swappedPartial.slots).toEqual(["+", "2", "1", null, null, null, null, null, null]);
    expect(swappedPartial.cursor).toBe(3);

    const full = { slots: ["1", "2", "3", "+", "4", "=", "1", "2", "7"], cursor: 8 };
    const swappedFull = moveOrSwapTile(full, 0, 1);
    expect(swappedFull.slots).toEqual(["2", "1", "3", "+", "4", "=", "1", "2", "7"]);
    expect(swappedFull.cursor).toBe(1);
  });

  it("ignores moves from empty slots, self-drops, or out-of-bounds indices", () => {
    const start = { slots: ["1", null, "+", null, null, null, null, null, null], cursor: 1 };
    expect(moveOrSwapTile(start, 1, 0)).toBe(start);
    expect(moveOrSwapTile(start, 0, 0)).toBe(start);
    expect(moveOrSwapTile(start, -1, 0)).toBe(start);
    expect(moveOrSwapTile(start, 0, 9)).toBe(start);
  });

  it("deletes the occupied selected slot in place without shifting neighbors", () => {
    const start = { slots: ["1", "+", "2", "=", "3", null, null, null, null], cursor: 1 };
    const after = deleteTile(start);
    expect(after.slots).toEqual(["1", null, "2", "=", "3", null, null, null, null]);
    expect(after.cursor).toBe(1);
  });

  it("deletes the previous occupied slot when the selected slot is empty and moves cursor there", () => {
    // Contiguous backspace from cursor 3 -> deletes slot 2.
    let state: TileRowState = { slots: ["1", "+", "2", null, null, null, null, null, null], cursor: 3 };
    state = deleteTile(state);
    expect(state.slots).toEqual(["1", "+", null, null, null, null, null, null, null]);
    expect(state.cursor).toBe(2);

    // Pressing delete again from empty slot 2 -> deletes slot 1.
    state = deleteTile(state);
    expect(state.slots).toEqual(["1", null, null, null, null, null, null, null, null]);
    expect(state.cursor).toBe(1);

    // Skipping across a gap: cursor at 3 in ['1', null, null, null, '5', ...] deletes slot 0 without shifting slot 4.
    const gapped = { slots: ["1", null, null, null, "5", null, null, null, null], cursor: 3 };
    const afterGap = deleteTile(gapped);
    expect(afterGap.slots).toEqual([null, null, null, null, "5", null, null, null, null]);
    expect(afterGap.cursor).toBe(0);
  });

  it("does nothing on delete when no slot at or before cursor is occupied", () => {
    const empty = clearTiles();
    expect(canDelete(empty)).toBe(false);
    expect(deleteTile(empty)).toBe(empty);

    const onlyAfter = { slots: [null, null, "3", null, null, null, null, null, null], cursor: 1 };
    expect(canDelete(onlyAfter)).toBe(false);
    expect(deleteTile(onlyAfter)).toBe(onlyAfter);

    const atCursor = { slots: [null, null, "3", null, null, null, null, null, null], cursor: 2 };
    expect(canDelete(atCursor)).toBe(true);

    const afterCursor = { slots: ["1", null, null, null, null, null, null, null, null], cursor: 3 };
    expect(canDelete(afterCursor)).toBe(true);
  });

  it("reports filledTiles only when all 9 slots are filled", () => {
    const partial = { slots: ["1", "+", "2", null, "4", "=", "1", "2", "7"], cursor: 3 };
    expect(filledTiles(partial)).toBeNull();
    expect(placedTiles(partial)).toEqual(["1", "+", "2", "4", "=", "1", "2", "7"]);
    expect(filledCount(partial)).toBe(8);

    const complete = placeTile(partial, "3");
    expect(filledTiles(complete)).toEqual(["1", "+", "2", "3", "4", "=", "1", "2", "7"]);
    expect(placedTiles(complete)).toEqual(["1", "+", "2", "3", "4", "=", "1", "2", "7"]);
    expect(filledCount(complete)).toBe(9);
  });
});
