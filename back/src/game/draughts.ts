import type { Coord, GameState, MoveResult, Side } from './types.js';

const SIZE = 8;

type Capture = {
  from: Coord;
  to: Coord;
  captured: Coord;
};

function inside(row: number, col: number) {
  return row >= 0 && row < SIZE && col >= 0 && col < SIZE;
}

function sideOf(piece: number): Side | null {
  if (piece === 1 || piece === 2) return 1;
  if (piece === 3 || piece === 4) return 2;
  return null;
}

function isKing(piece: number) {
  return piece === 2 || piece === 4;
}

function promote(piece: number, row: number) {
  if (piece === 1 && row === SIZE - 1) return 2;
  if (piece === 3 && row === 0) return 4;
  return piece;
}

function cloneBoard(board: number[][]) {
  return board.map(row => [...row]);
}

function captureMoves(board: number[][], side: Side, onlyFrom?: Coord | null): Capture[] {
  const result: Capture[] = [];
  const directions: Coord[] = [[-1, -1], [-1, 1], [1, -1], [1, 1]];

  for (let row = 0; row < SIZE; row++) {
    for (let col = 0; col < SIZE; col++) {
      if (onlyFrom && (onlyFrom[0] !== row || onlyFrom[1] !== col)) continue;

      const piece = board[row][col];
      if (sideOf(piece) !== side) continue;

      if (isKing(piece)) {
        for (const [dr, dc] of directions) {
          let r = row + dr;
          let c = col + dc;

          while (inside(r, c) && board[r][c] === 0) {
            r += dr;
            c += dc;
          }

          if (!inside(r, c)) continue;
          if (sideOf(board[r][c]) === side) continue;

          const captured: Coord = [r, c];
          r += dr;
          c += dc;

          while (inside(r, c) && board[r][c] === 0) {
            result.push({ from: [row, col], to: [r, c], captured });
            r += dr;
            c += dc;
          }
        }
      } else {
        for (const [dr, dc] of directions) {
          const mr = row + dr;
          const mc = col + dc;
          const lr = row + dr * 2;
          const lc = col + dc * 2;

          if (!inside(lr, lc)) continue;
          if (sideOf(board[mr][mc]) !== 3 - side) continue;
          if (board[lr][lc] !== 0) continue;

          result.push({ from: [row, col], to: [lr, lc], captured: [mr, mc] });
        }
      }
    }
  }

  return result;
}

function simpleMoves(board: number[][], side: Side, onlyFrom?: Coord | null): { from: Coord; to: Coord }[] {
  const result: { from: Coord; to: Coord }[] = [];
  const forward = side === 1 ? 1 : -1;
  const directions: Coord[] = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  const manDirections: Coord[] = [[forward, -1], [forward, 1]];

  for (let row = 0; row < SIZE; row++) {
    for (let col = 0; col < SIZE; col++) {
      if (onlyFrom && (onlyFrom[0] !== row || onlyFrom[1] !== col)) continue;

      const piece = board[row][col];
      if (sideOf(piece) !== side) continue;

      if (isKing(piece)) {
        for (const [dr, dc] of directions) {
          let r = row + dr;
          let c = col + dc;
          while (inside(r, c) && board[r][c] === 0) {
            result.push({ from: [row, col], to: [r, c] });
            r += dr;
            c += dc;
          }
        }
      } else {
        for (const [dr, dc] of manDirections) {
          const r = row + dr;
          const c = col + dc;
          if (inside(r, c) && board[r][c] === 0) {
            result.push({ from: [row, col], to: [r, c] });
          }
        }
      }
    }
  }

  return result;
}

function hasAnyMove(board: number[][], side: Side) {
  return captureMoves(board, side).length > 0 || simpleMoves(board, side).length > 0;
}

export function createDraughtsState(): GameState {
  const board = Array.from({ length: SIZE }, () => Array<number>(SIZE).fill(0));

  for (let row = 0; row < SIZE; row++) {
    for (let col = 0; col < SIZE; col++) {
      if ((row + col) % 2 === 0) continue;
      if (row < 3) board[row][col] = 1;
      if (row > 4) board[row][col] = 3;
    }
  }

  return { board, turn: 1, plies: 0, continuation: null };
}

export function applyDraughtsMove(
  state: GameState,
  side: Side,
  move: { from?: unknown; to?: unknown },
): MoveResult {
  if (state.turn !== side) {
    return { ok: false, error: 'Not your turn' };
  }

  const from = parseCoord(move.from);
  const to = parseCoord(move.to);
  if (!from || !to) {
    return { ok: false, error: 'Invalid coordinates' };
  }

  if (state.continuation && (state.continuation[0] !== from[0] || state.continuation[1] !== from[1])) {
    return { ok: false, error: 'Continue capture with the same piece' };
  }

  const piece = state.board[from[0]][from[1]];
  if (sideOf(piece) !== side) {
    return { ok: false, error: 'No your piece on this square' };
  }

  const board = cloneBoard(state.board);
  const captures = captureMoves(board, side, state.continuation);
  let captured: Coord | null = null;

  if (captures.length > 0) {
    const capture = captures.find(c => c.from[0] === from[0] && c.from[1] === from[1] && c.to[0] === to[0] && c.to[1] === to[1]);
    if (!capture) {
      return { ok: false, error: 'Capture is mandatory' };
    }
    captured = capture.captured;
  } else {
    const moves = simpleMoves(board, side, state.continuation);
    const exists = moves.some(m => m.from[0] === from[0] && m.from[1] === from[1] && m.to[0] === to[0] && m.to[1] === to[1]);
    if (!exists) {
      return { ok: false, error: 'Invalid move' };
    }
  }

  board[from[0]][from[1]] = 0;
  if (captured) {
    board[captured[0]][captured[1]] = 0;
  }

  const movedPiece = promote(piece, to[0]);
  board[to[0]][to[1]] = movedPiece;

  let continuation: Coord | null = null;
  if (captured && captureMoves(board, side, to).length > 0) {
    continuation = to;
  }

  const nextTurn: Side = continuation ? side : (3 - side) as Side;
  const plies = state.plies + 1;
  const nextState: GameState = { board, turn: nextTurn, plies, continuation };

  if (continuation) {
    return { ok: true, state: nextState, finished: false, winner: null };
  }

  if (!hasAnyMove(board, nextTurn)) {
    return { ok: true, state: nextState, finished: true, winner: side, reason: 'no-moves' };
  }

  if (plies >= 200) {
    return { ok: true, state: nextState, finished: true, winner: null, reason: 'draw' };
  }

  return { ok: true, state: nextState, finished: false, winner: null };
}

function parseCoord(value: unknown): Coord | null {
  if (!Array.isArray(value) || value.length !== 2) return null;
  const [row, col] = value.map(Number);
  if (!Number.isInteger(row) || !Number.isInteger(col)) return null;
  if (!inside(row, col)) return null;
  return [row, col];
}
