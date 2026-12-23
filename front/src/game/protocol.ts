export type Gamemode = 'draughts' | 'renju'
export type Coord = [number, number]
export type Side = 1 | 2

export const GAMEMODES: Gamemode[] = ['draughts', 'renju']

export type PlayerState =
  | 'START'
  | 'OPPONENT_WAITING'
  | 'MASTER_ACCEPTING'
  | 'SLAVE_ACCEPTING'
  | 'MASTER_STARTING'
  | 'SLAVE_STARTING'
  | 'TURN_THINKING'
  | 'TURN_WAITING'
  | 'FINISH'

export interface PublicPlayer {
  id: number
  name: string
  picture: string
  elo: number | null
}

export interface PlayerStats {
  elo: number
  wins: number
  losses: number
  draws: number
}

export interface SessionResult {
  winnerId: number | null
  winnerSide: Side | null
  reason: string
  host?: PlayerStats
  guest?: PlayerStats
}

export interface GameSnapshot {
  sessionId: number
  gamemode: Gamemode
  board: number[][]
  turn: Side | null
  continuation: Coord | null
  lastMove: Coord | null
  host: PublicPlayer
  guest: PublicPlayer | null
  yourId: number
  yourSide: Side
  yourState: PlayerState
  hostState: PlayerState
  guestState: PlayerState
  finished: boolean
  result: SessionResult | null
}

export type ClientMessage =
  | { type: 'create'; gamemode: Gamemode }
  | { type: 'enter'; sessionId: number }
  | { type: 'accept' }
  | { type: 'decline' }
  | { type: 'cancel' }
  | { type: 'turn'; move: { from: Coord; to: Coord } }
  | { type: 'build'; row: number; col: number }
  | { type: 'resign' }
  | { type: 'sync'; sessionId: number }

export type ServerMessage =
  | { type: 'created'; sessionId: number; state: GameSnapshot }
  | { type: 'entered'; sessionId: number; role: 'master'; user: PublicPlayer }
  | { type: 'entered'; sessionId: number; role: 'slave'; host: PublicPlayer; state: GameSnapshot }
  | { type: 'accepted'; sessionId: number; state: GameSnapshot }
  | { type: 'started'; sessionId: number; state: GameSnapshot }
  | { type: 'turned'; sessionId: number; moveType: 'turn' | 'build'; state: GameSnapshot }
  | { type: 'finished'; sessionId: number; state: GameSnapshot }
  | { type: 'state'; sessionId?: number; state: GameSnapshot }
  | { type: 'declined'; reason: string; sessionId?: number }
  | { type: 'cancelled'; sessionId?: number; state?: GameSnapshot }
  | { type: 'disconnected' }
