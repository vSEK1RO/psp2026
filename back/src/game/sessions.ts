import { Injectable } from '@nestjs/common';
import type { WebSocket } from 'ws';
import type { User } from '../repo/user.js';
import type { Coord, GameState, Gamemode, PlayerState, Side } from './types.js';

export interface SessionPlayer {
  id: number;
  name: string;
  picture: string;
  elo: number | null;
}

export interface SessionResult {
  winnerId: number | null;
  winnerSide: Side | null;
  reason: string;
  host?: { elo: number; wins: number; losses: number; draws: number };
  guest?: { elo: number; wins: number; losses: number; draws: number };
}

export interface Session {
  id: number;
  gamemode: Gamemode;
  host: User;
  hostWs: WebSocket;
  hostState: PlayerState;
  hostElo: number | null;
  guest: User | null;
  guestWs: WebSocket | null;
  guestState: PlayerState;
  guestElo: number | null;
  state: GameState | null;
  lastMove: Coord | null;
  result: SessionResult | null;
  createdAt: number;
}

export function publicPlayer(user: User, elo: number | null): SessionPlayer {
  return {
    id: user.id,
    name: user.name,
    picture: user.picture,
    elo: user.hiddenBy === null ? elo : null,
  };
}

@Injectable()
export class SessionsService {
  private nextId = 1;
  private readonly sessions = new Map<number, Session>();

  create(params: {
    host: User;
    hostWs: WebSocket;
    gamemode: Gamemode;
    hostElo: number | null;
  }): Session {
    const session: Session = {
      id: this.nextId++,
      gamemode: params.gamemode,
      host: params.host,
      hostWs: params.hostWs,
      hostState: 'OPPONENT_WAITING',
      hostElo: params.hostElo,
      guest: null,
      guestWs: null,
      guestState: 'START',
      guestElo: null,
      state: null,
      lastMove: null,
      result: null,
      createdAt: Date.now(),
    };

    this.sessions.set(session.id, session);
    return session;
  }

  get(id: number) {
    return this.sessions.get(id) ?? null;
  }

  delete(id: number) {
    this.sessions.delete(id);
  }

  findByWebSocket(ws: WebSocket) {
    for (const session of this.sessions.values()) {
      if (session.hostWs === ws) return { session, role: 'host' as const };
      if (session.guestWs === ws) return { session, role: 'guest' as const };
    }
    return null;
  }

  listOpen(gamemode: Gamemode) {
    return [...this.sessions.values()]
      .filter(s => s.gamemode === gamemode && s.hostState === 'OPPONENT_WAITING' && s.guest === null)
      .sort((a, b) => b.createdAt - a.createdAt)
      .map(s => ({
        id: s.id,
        hostId: s.host.id,
        hostName: s.host.name,
        hostPicture: s.host.picture,
        hostElo: s.host.hiddenBy === null ? s.hostElo : null,
        gamemode: s.gamemode,
      }));
  }
}
