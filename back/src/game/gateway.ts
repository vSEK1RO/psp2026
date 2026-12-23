import { Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import type { Server } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import { JwtAuth } from '../auth/jwt.js';
import type { User } from '../repo/user.js';
import { applyMove, createGameState, parseGamemode } from './engine.js';
import { GameService } from './service.js';
import { publicPlayer, SessionsService, type Session } from './sessions.js';
import type { Coord, Side } from './types.js';

type ClientRole = 'host' | 'guest';

interface Connection {
  user: User;
  sessionId: number | null;
  role: ClientRole | null;
}

@Injectable()
export class GameGateway implements OnModuleDestroy {
  private readonly logger = new Logger(GameGateway.name);
  private readonly connections = new Map<WebSocket, Connection>();
  private wss: WebSocketServer | null = null;

  constructor(
    private readonly sessions: SessionsService,
    private readonly gameService: GameService,
    private readonly jwtAuth: JwtAuth,
  ) {}

  attach(server: Server) {
    this.wss = new WebSocketServer({ server, path: '/api/game' });
    this.wss.on('connection', (ws, request) => {
      void this.handleConnection(ws, request.headers.cookie);
    });
  }

  onModuleDestroy() {
    this.wss?.close();
  }

  private async handleConnection(ws: WebSocket, cookieHeader: string | undefined) {
    let user: User | null = null;
    try {
      user = await this.jwtAuth.userFromCookieHeader(cookieHeader);
    } catch {
      user = null;
    }

    if (!user) {
      ws.close(1008, 'Unauthorized');
      return;
    }

    const connection: Connection = { user, sessionId: null, role: null };
    this.connections.set(ws, connection);

    ws.on('message', data => {
      void this.handleMessage(ws, connection, data.toString());
    });
    ws.on('close', () => {
      void this.handleClose(ws, connection);
    });
    ws.on('error', error => {
      this.logger.warn(`WebSocket error: ${error.message}`);
    });
  }

  private async handleMessage(ws: WebSocket, connection: Connection, raw: string) {
    let message: Record<string, unknown>;
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        this.sendDeclined(ws, 'Malformed message');
        return;
      }
      message = parsed as Record<string, unknown>;
    } catch {
      this.sendDeclined(ws, 'Malformed message');
      return;
    }

    const type = typeof message.type === 'string' ? message.type.toLowerCase() : '';
    try {
      switch (type) {
        case 'create':
          await this.onCreate(ws, connection, message);
          break;
        case 'enter':
          await this.onEnter(ws, connection, message);
          break;
        case 'accept':
          await this.onAccept(ws, connection);
          break;
        case 'decline':
          await this.onDecline(ws, connection);
          break;
        case 'cancel':
          await this.onCancel(ws, connection);
          break;
        case 'turn':
        case 'build':
          await this.onMove(ws, connection, type, message);
          break;
        case 'resign':
          await this.onResign(ws, connection);
          break;
        case 'sync':
          await this.onSync(ws, connection, message);
          break;
        default:
          this.sendDeclined(ws, 'Unknown message type');
      }
    } catch (error) {
      this.logger.error('WebSocket message failed', error instanceof Error ? error.stack : String(error));
      this.sendDeclined(ws, 'Internal server error');
    }
  }

  private async onCreate(ws: WebSocket, connection: Connection, message: Record<string, unknown>) {
    if (!this.releaseFinished(connection)) {
      this.sendDeclined(ws, 'Already in a session');
      return;
    }

    let gamemode;
    try {
      gamemode = parseGamemode(message.gamemode);
    } catch {
      this.sendDeclined(ws, 'Unknown gamemode');
      return;
    }

    const hostElo = await this.gameService.getVisibleElo(connection.user, gamemode);
    const session = this.sessions.create({
      host: connection.user,
      hostWs: ws,
      gamemode,
      hostElo,
    });

    connection.sessionId = session.id;
    connection.role = 'host';

    this.send(ws, {
      type: 'created',
      sessionId: session.id,
      state: this.snapshot(session, connection.user),
    });
  }

  private async onEnter(ws: WebSocket, connection: Connection, message: Record<string, unknown>) {
    if (!this.releaseFinished(connection)) {
      this.sendDeclined(ws, 'Already in a session');
      return;
    }

    const sessionId = Number(message.sessionId ?? message.id);
    const session = Number.isInteger(sessionId) ? this.sessions.get(sessionId) : null;

    if (!session || session.guest || session.hostState !== 'OPPONENT_WAITING') {
      this.sendDeclined(ws, 'Session is not available');
      return;
    }
    if (session.host.id === connection.user.id) {
      this.sendDeclined(ws, 'Cannot join your own session');
      return;
    }

    const guestElo = await this.gameService.getVisibleElo(connection.user, session.gamemode);
    session.guest = connection.user;
    session.guestWs = ws;
    session.guestElo = guestElo;
    session.hostState = 'MASTER_ACCEPTING';
    session.guestState = 'SLAVE_ACCEPTING';

    connection.sessionId = session.id;
    connection.role = 'guest';

    this.send(session.hostWs, {
      type: 'entered',
      sessionId: session.id,
      role: 'master',
      user: publicPlayer(connection.user, guestElo),
    });
    this.send(ws, {
      type: 'entered',
      sessionId: session.id,
      role: 'slave',
      host: publicPlayer(session.host, session.hostElo),
      state: this.snapshot(session, connection.user),
    });
  }

  private onAccept(ws: WebSocket, connection: Connection) {
    const session = this.getSession(connection);
    if (!session || connection.role !== 'host' || session.hostState !== 'MASTER_ACCEPTING' || !session.guest || !session.guestWs) {
      this.sendDeclined(ws, 'No pending join request');
      return;
    }

    session.hostState = 'MASTER_STARTING';
    session.guestState = 'SLAVE_STARTING';

    this.send(session.guestWs, {
      type: 'accepted',
      sessionId: session.id,
      state: this.snapshot(session, session.guest),
    });
    this.send(ws, {
      type: 'accepted',
      sessionId: session.id,
      state: this.snapshot(session, connection.user),
    });

    session.state = createGameState(session.gamemode);
    session.lastMove = null;
    session.hostState = 'TURN_THINKING';
    session.guestState = 'TURN_WAITING';

    this.send(session.hostWs, {
      type: 'started',
      sessionId: session.id,
      state: this.snapshot(session, session.host),
    });
    this.send(session.guestWs, {
      type: 'started',
      sessionId: session.id,
      state: this.snapshot(session, session.guest),
    });
  }

  private onDecline(ws: WebSocket, connection: Connection) {
    const session = this.getSession(connection);
    if (!session || connection.role !== 'host' || !session.guest || !session.guestWs) {
      this.sendDeclined(ws, 'No join request to decline');
      return;
    }

    const guestWs = session.guestWs;
    const guestConnection = this.connections.get(guestWs);
    if (guestConnection) {
      guestConnection.sessionId = null;
      guestConnection.role = null;
    }

    session.guest = null;
    session.guestWs = null;
    session.guestElo = null;
    session.guestState = 'START';
    session.hostState = 'OPPONENT_WAITING';

    this.send(guestWs, { type: 'declined', sessionId: session.id, reason: 'Host declined your request' });
    this.send(ws, { type: 'state', state: this.snapshot(session, connection.user) });
  }

  private async onCancel(ws: WebSocket, connection: Connection) {
    const session = this.getSession(connection);
    if (!session) {
      this.sendDeclined(ws, 'No active session');
      return;
    }

    if (session.result) {
      connection.sessionId = null;
      connection.role = null;
      this.send(ws, { type: 'cancelled', sessionId: session.id });
      return;
    }

    if (connection.role === 'host') {
      if (session.state && !session.result && session.guest) {
        await this.finishGame(session, 2, 'opponent cancelled');
        return;
      }

      if (session.guestWs) {
        this.send(session.guestWs, { type: 'cancelled', sessionId: session.id });
        const guestConnection = this.connections.get(session.guestWs);
        if (guestConnection) {
          guestConnection.sessionId = null;
          guestConnection.role = null;
        }
      }

      this.sessions.delete(session.id);
      connection.sessionId = null;
      connection.role = null;
      this.send(ws, { type: 'cancelled', sessionId: session.id });
      return;
    }

    if (session.state) {
      await this.finishGame(session, 1, 'opponent cancelled');
      return;
    }

    if (session.guestWs) {
      const guestConnection = this.connections.get(session.guestWs);
      if (guestConnection) {
        guestConnection.sessionId = null;
        guestConnection.role = null;
      }
    }
    session.guest = null;
    session.guestWs = null;
    session.guestElo = null;
    session.guestState = 'START';
    session.hostState = 'OPPONENT_WAITING';

    if (session.hostWs) {
      const hostConnection = this.connections.get(session.hostWs);
      if (hostConnection) {
        this.send(session.hostWs, {
          type: 'state',
          sessionId: session.id,
          state: this.snapshot(session, hostConnection.user),
        });
      }
    }
    connection.sessionId = null;
    connection.role = null;
    this.send(ws, { type: 'cancelled', sessionId: session.id });
  }

  private async onMove(
    ws: WebSocket,
    connection: Connection,
    type: string,
    message: Record<string, unknown>,
  ) {
    const session = this.getSession(connection);
    if (!session || !session.state || session.result || session.hostState === 'FINISH') {
      this.sendDeclined(ws, 'Game is not active');
      return;
    }

    if (type === 'turn' && session.gamemode !== 'draughts') {
      this.sendDeclined(ws, 'Use build for renju');
      return;
    }
    if (type === 'build' && session.gamemode !== 'renju') {
      this.sendDeclined(ws, 'Use turn for draughts');
      return;
    }

    const side: Side = connection.role === 'host' ? 1 : 2;
    const move = (message.move && typeof message.move === 'object' ? message.move : message) as Record<string, unknown>;
    const result = applyMove(session.gamemode, session.state, side, move);

    if (!result.ok) {
      this.sendDeclined(ws, result.error);
      return;
    }

    session.state = result.state;
    session.lastMove = this.lastMoveOf(type, move);

    if (result.finished) {
      await this.finishGame(session, result.winner, result.reason ?? 'game over');
      return;
    }

    session.hostState = result.state.turn === 1 ? 'TURN_THINKING' : 'TURN_WAITING';
    session.guestState = result.state.turn === 2 ? 'TURN_THINKING' : 'TURN_WAITING';

    if (session.hostWs) {
      this.send(session.hostWs, {
        type: 'turned',
        sessionId: session.id,
        moveType: type,
        state: this.snapshot(session, session.host),
      });
    }
    if (session.guestWs && session.guest) {
      this.send(session.guestWs, {
        type: 'turned',
        sessionId: session.id,
        moveType: type,
        state: this.snapshot(session, session.guest),
      });
    }
  }

  private async onResign(ws: WebSocket, connection: Connection) {
    const session = this.getSession(connection);
    if (!session || !session.state || session.result) {
      this.sendDeclined(ws, 'No active game');
      return;
    }
    const side: Side = connection.role === 'host' ? 1 : 2;
    const winner: Side = side === 1 ? 2 : 1;
    await this.finishGame(session, winner, 'resign');
  }

  private async onSync(ws: WebSocket, connection: Connection, message: Record<string, unknown>) {
    const sessionId = Number(message.sessionId ?? message.id);
    const session = Number.isInteger(sessionId) ? this.sessions.get(sessionId) : null;
    if (!session) {
      this.sendDeclined(ws, 'Session not found');
      return;
    }

    if (session.result) {
      if (session.host.id !== connection.user.id && session.guest?.id !== connection.user.id) {
        this.sendDeclined(ws, 'You are not a participant of this session');
        return;
      }
      this.send(ws, {
        type: 'state',
        sessionId: session.id,
        state: this.snapshot(session, connection.user),
      });
      return;
    }

    if (session.host.id === connection.user.id) {
      if (session.hostWs !== ws) {
        try { session.hostWs.close(4000, 'Replaced by another connection'); } catch { /* ignore */ }
      }
      session.hostWs = ws;
      connection.sessionId = session.id;
      connection.role = 'host';
    } else if (session.guest?.id === connection.user.id) {
      if (session.guestWs && session.guestWs !== ws) {
        try { session.guestWs.close(4000, 'Replaced by another connection'); } catch { /* ignore */ }
      }
      session.guestWs = ws;
      connection.sessionId = session.id;
      connection.role = 'guest';
    } else {
      this.sendDeclined(ws, 'You are not a participant of this session');
      return;
    }

    this.send(ws, {
      type: 'state',
      sessionId: session.id,
      state: this.snapshot(session, connection.user),
    });
  }

  private async finishGame(session: Session, winnerSide: Side | null, reason: string) {
    if (session.result) return;

    session.hostState = 'FINISH';
    session.guestState = 'FINISH';

    const winnerId = winnerSide === 1 ? session.host.id : winnerSide === 2 ? session.guest?.id ?? null : null;
    const result = {
      winnerId,
      winnerSide,
      reason,
    } as NonNullable<Session['result']>;
    session.result = result;

    if (session.guest) {
      try {
        const stored = await this.gameService.recordMatch(
          session.host.id,
          session.guest.id,
          session.gamemode,
          winnerId,
        );
        result.host = stored.host;
        result.guest = stored.guest;
      } catch (error) {
        this.logger.error('Failed to persist match result', error instanceof Error ? error.stack : String(error));
      }
    }

    if (session.hostWs) {
      this.send(session.hostWs, {
        type: 'finished',
        sessionId: session.id,
        state: this.snapshot(session, session.host),
      });
    }
    if (session.guestWs && session.guest) {
      this.send(session.guestWs, {
        type: 'finished',
        sessionId: session.id,
        state: this.snapshot(session, session.guest),
      });
    }

    const hostConnection = this.connections.get(session.hostWs);
    if (hostConnection) {
      hostConnection.sessionId = null;
      hostConnection.role = null;
    }
    if (session.guestWs) {
      const guestConnection = this.connections.get(session.guestWs);
      if (guestConnection) {
        guestConnection.sessionId = null;
        guestConnection.role = null;
      }
    }
  }

  private async handleClose(ws: WebSocket, connection: Connection) {
    this.connections.delete(ws);
    const session = this.getSession(connection);
    if (!session) return;

    if (session.result) {
      return;
    }

    if (connection.role === 'host') {
      if (session.state && session.guest) {
        await this.finishGame(session, 2, 'disconnected');
        return;
      }
      if (session.guestWs) {
        this.send(session.guestWs, { type: 'cancelled', sessionId: session.id });
        const guestConnection = this.connections.get(session.guestWs);
        if (guestConnection) {
          guestConnection.sessionId = null;
          guestConnection.role = null;
        }
      }
      this.sessions.delete(session.id);
      return;
    }

    if (session.state) {
      await this.finishGame(session, 1, 'disconnected');
      return;
    }

    const hostConnection = this.connections.get(session.hostWs);
    if (hostConnection) {
      session.hostState = 'OPPONENT_WAITING';
      this.send(session.hostWs, {
        type: 'state',
        sessionId: session.id,
        state: this.snapshot(session, hostConnection.user),
      });
    }
    session.guest = null;
    session.guestWs = null;
    session.guestElo = null;
    session.guestState = 'START';
  }

  private getSession(connection: Connection) {
    return connection.sessionId === null ? null : this.sessions.get(connection.sessionId);
  }

  private releaseFinished(connection: Connection) {
    if (connection.sessionId === null) return true;
    const session = this.sessions.get(connection.sessionId);
    if (session && !session.result) return false;
    connection.sessionId = null;
    connection.role = null;
    return true;
  }

  private snapshot(session: Session, user: User) {
    const side: Side = user.id === session.host.id ? 1 : 2;
    return {
      sessionId: session.id,
      gamemode: session.gamemode,
      board: session.state?.board ?? [],
      turn: session.state?.turn ?? null,
      continuation: session.state?.continuation ?? null,
      lastMove: session.lastMove,
      host: publicPlayer(session.host, session.hostElo),
      guest: session.guest ? publicPlayer(session.guest, session.guestElo) : null,
      yourId: user.id,
      yourSide: side,
      yourState: side === 1 ? session.hostState : session.guestState,
      hostState: session.hostState,
      guestState: session.guestState,
      finished: session.result !== null,
      result: session.result,
    };
  }

  private lastMoveOf(type: string, move: Record<string, unknown>): Coord | null {
    if (type === 'build') {
      const row = Number(move.row);
      const col = Number(move.col);
      return Number.isInteger(row) && Number.isInteger(col) ? [row, col] : null;
    }
    if (Array.isArray(move.to) && move.to.length === 2) {
      return [Number(move.to[0]), Number(move.to[1])];
    }
    return null;
  }

  private sendDeclined(ws: WebSocket, reason: string) {
    this.send(ws, { type: 'declined', reason });
  }

  private send(ws: WebSocket, payload: unknown) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }
}
