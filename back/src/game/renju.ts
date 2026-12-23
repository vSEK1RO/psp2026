import type { GameState, MoveResult, Side } from './types.js';

const SIZE = 15;
const DIRECTIONS: [number, number][] = [[1, 0], [0, 1], [1, 1], [1, -1]];

export function createRenjuState(): GameState {
  const board = Array.from({ length: SIZE }, () => Array<number>(SIZE).fill(0));
  return { board, turn: 1, plies: 0, continuation: null };
}

function countLine(board: number[][], row: number, col: number, dr: number, dc: number, side: Side) {
  let count = 1;
  for (const sign of [-1, 1]) {
    let r = row + dr * sign;
    let c = col + dc * sign;
    while (r >= 0 && r < SIZE && c >= 0 && c < SIZE && board[r][c] === side) {
      count++;
      r += dr * sign;
      c += dc * sign;
    }
  }
  return count;
}

export function applyRenjuMove(
  state: GameState,
  side: Side,
  move: { row?: unknown; col?: unknown },
): MoveResult {
  if (state.turn !== side) {
    return { ok: false, error: 'Not your turn' };
  }

  const row = Number(move.row);
  const col = Number(move.col);
  if (!Number.isInteger(row) || !Number.isInteger(col) || row < 0 || row >= SIZE || col < 0 || col >= SIZE) {
    return { ok: false, error: 'Invalid coordinates' };
  }
  if (state.board[row][col] !== 0) {
    return { ok: false, error: 'Cell is occupied' };
  }

  const board = state.board.map(r => [...r]);
  board[row][col] = side;

  let maxLine = 1;
  for (const [dr, dc] of DIRECTIONS) {
    maxLine = Math.max(maxLine, countLine(board, row, col, dr, dc, side));
  }

  if (side === 1 && maxLine > 5) {
    return { ok: false, error: 'Overline is forbidden for black' };
  }

  const won = side === 1 ? maxLine === 5 : maxLine >= 5;
  const plies = state.plies + 1;
  const nextState: GameState = {
    board,
    turn: (3 - side) as Side,
    plies,
    continuation: null,
  };

  if (won) {
    return { ok: true, state: nextState, finished: true, winner: side, reason: 'five-in-a-row' };
  }

  if (plies >= SIZE * SIZE) {
    return { ok: true, state: nextState, finished: true, winner: null, reason: 'draw' };
  }

  return { ok: true, state: nextState, finished: false, winner: null };
}
