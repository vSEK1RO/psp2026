import { BadRequestException } from '@nestjs/common';
import { applyDraughtsMove, createDraughtsState } from './draughts.js';
import { applyRenjuMove, createRenjuState } from './renju.js';
import type { GameState, Gamemode, MoveResult, Side } from './types.js';

export function parseGamemode(value: unknown): Gamemode {
  if (value === undefined || value === null || value === '' || value === '0' || value === 'draughts') {
    return 'draughts';
  }
  if (value === '1' || value === 'renju') {
    return 'renju';
  }
  throw new BadRequestException(`Unknown gamemode: ${String(value)}`);
}

export function createGameState(gamemode: Gamemode): GameState {
  return gamemode === 'renju' ? createRenjuState() : createDraughtsState();
}

export function applyMove(
  gamemode: Gamemode,
  state: GameState,
  side: Side,
  move: Record<string, unknown>,
): MoveResult {
  if (gamemode === 'renju') {
    return applyRenjuMove(state, side, move);
  }
  return applyDraughtsMove(state, side, move);
}
