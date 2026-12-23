export const GAMEMODES = ['draughts', 'renju'] as const;
export type Gamemode = (typeof GAMEMODES)[number];

export type Coord = [number, number];
export type Side = 1 | 2;

export interface GameState {
  board: number[][];
  turn: Side;
  plies: number;
  continuation: Coord | null;
}

export type MoveResult =
  | {
      ok: true;
      state: GameState;
      finished: boolean;
      winner: Side | null;
      reason?: string;
    }
  | { ok: false; error: string };

export const PLAYER_STATES = [
  'START',
  'OPPONENT_WAITING',
  'MASTER_ACCEPTING',
  'SLAVE_ACCEPTING',
  'MASTER_STARTING',
  'SLAVE_STARTING',
  'TURN_THINKING',
  'TURN_WAITING',
  'FINISH',
] as const;

export type PlayerState = (typeof PLAYER_STATES)[number];
