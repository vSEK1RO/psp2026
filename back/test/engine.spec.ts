import { describe, expect, it } from 'vitest';
import { applyDraughtsMove, createDraughtsState } from '../src/game/draughts.js';
import { applyRenjuMove, createRenjuState } from '../src/game/renju.js';

describe('draughts', () => {
  it('moves a man diagonally and switches turn', () => {
    const state = createDraughtsState();
    const result = applyDraughtsMove(state, 1, { from: [2, 1], to: [3, 2] });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.state.turn).toBe(2);
      expect(result.state.board[2][1]).toBe(0);
      expect(result.state.board[3][2]).toBe(1);
    }
  });

  it('requires a capture when available', () => {
    const state = createDraughtsState();
    state.board[3][2] = 3;
    const result = applyDraughtsMove(state, 1, { from: [2, 1], to: [3, 0] });
    expect(result.ok).toBe(false);
  });

  it('captures and removes the jumped piece', () => {
    const state = createDraughtsState();
    state.board[4][3] = 3;
    const result = applyDraughtsMove(state, 1, { from: [3, 2], to: [5, 4] });
    expect(result.ok).toBe(false);

    const captureState = createDraughtsState();
    captureState.board[4][3] = 3;
    captureState.board[5][4] = 0;
    captureState.board[6][5] = 0;
    captureState.board[3][2] = 1;
    const capture = applyDraughtsMove(captureState, 1, { from: [3, 2], to: [5, 4] });
    expect(capture.ok).toBe(true);
    if (capture.ok) {
      expect(capture.state.board[4][3]).toBe(0);
      expect(capture.state.board[5][4]).toBe(1);
    }
  });
});

describe('renju', () => {
  it('detects five in a row for black', () => {
    const state = createRenjuState();
    for (let col = 0; col < 4; col++) {
      state.board[7][col] = 1;
    }
    const result = applyRenjuMove(state, 1, { row: 7, col: 4 });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.finished).toBe(true);
      expect(result.winner).toBe(1);
    }
  });

  it('rejects occupied cells', () => {
    const state = createRenjuState();
    state.board[7][7] = 1;
    const result = applyRenjuMove(state, 2, { row: 7, col: 7 });
    expect(result.ok).toBe(false);
  });
});
