import type { IncomingMessage } from 'http'
import { WebSocketServer, WebSocket } from 'ws'
import { gameSessions, sessions, users, createMatchRecord } from './db.js'

/**
 * WebSocket-сервер: ws://<host>/game
 *
 * ─── Протокол сообщений ──────────────────────────────────────────
 *
 * КЛИЕНТ → СЕРВЕР:
 *   { type: 'create',   gamemode: string }          — создать сессию (хост)
 *   { type: 'join',     sessionId: number }          — запрос на подключение (гость)
 *   { type: 'accept' }                               — хост принимает гостя
 *   { type: 'reject' }                               — хост отклоняет гостя
 *   { type: 'move',     move: unknown }              — ход в игре
 *   { type: 'resign' }                               — сдаться
 *
 * СЕРВЕР → КЛИЕНТ:
 *   { type: 'session_created', sessionId: number }   — сессия создана
 *   { type: 'join_request', userId, userName, userPicture, userElo }
 *   { type: 'accepted',  sessionId: number }         — гость принят
 *   { type: 'rejected' }                             — заявка отклонена
 *   { type: 'game_start', role: 'host'|'guest' }     — игра началась
 *   { type: 'move',      move: unknown }             — ход оппонента
 *   { type: 'game_over', result: 'win'|'loss'|'draw' }
 *   { type: 'error',     message: string }
 *
 * ─────────────────────────────────────────────────────────────────
 * TODO: при получении { type: 'move' } вызывать логику конкретной игры
 *       (проверку легальности хода и определение победителя).
 *       Создайте src/games/<gamemode>.ts и вызывайте здесь.
 * ─────────────────────────────────────────────────────────────────
 */

type Conn = {
  ws:        WebSocket
  userId:    number
  sessionId: number | null
  role:      'host' | 'guest' | null
}

// sessionId → { host?, guest? }
const gameConns = new Map<number, { host?: Conn; guest?: Conn }>()

function send(ws: WebSocket, msg: object) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg))
  }
}

/** Читает cookie session_token из заголовка */
function getSessionToken(req: IncomingMessage): string | undefined {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const [k, v] = part.trim().split('=')
    if (k === 'session_token') return decodeURIComponent(v ?? '')
  }
}

/** Завершить игровую сессию и записать результат */
function finishGame(sid: number, winnerId: number | null) {
  const pair = gameConns.get(sid)
  const gs   = gameSessions.get(sid)
  if (!gs || gs.state !== 'playing') return

  gs.state = 'finished'

  if (pair?.host)  send(pair.host.ws,  { type: 'game_over', result: gs.hostId  === winnerId ? 'win' : winnerId === null ? 'draw' : 'loss' })
  if (pair?.guest) send(pair.guest.ws, { type: 'game_over', result: gs.guestId === winnerId ? 'win' : winnerId === null ? 'draw' : 'loss' })

  createMatchRecord(gs.gamemode, gs.hostId, gs.guestId!, winnerId)
  gameConns.delete(sid)
}

let nextSid = 1000  // WS-созданные сессии начинаются с 1000

export function setupWS(wss: WebSocketServer) {
  wss.on('connection', (ws: WebSocket, req: IncomingMessage) => {

    // ── Авторизация ───────────────────────────────────────────────
    const token  = getSessionToken(req)
    const userId = token ? sessions.get(token) : undefined
    if (!userId) {
      send(ws, { type: 'error', message: 'Unauthorized' })
      ws.close(1008, 'Unauthorized')
      return
    }
    const user = users.get(userId)!
    const conn: Conn = { ws, userId, sessionId: null, role: null }

    // ── Входящие сообщения ────────────────────────────────────────
    ws.on('message', (raw) => {
      let msg: Record<string, unknown>
      try {
        msg = JSON.parse(raw.toString()) as Record<string, unknown>
      } catch {
        send(ws, { type: 'error', message: 'Invalid JSON' })
        return
      }

      const type = msg.type as string

      // ── create ────────────────────────────────────────────────
      if (type === 'create') {
        const gamemode = (msg.gamemode as string | undefined) ?? '0'

        // Если у хоста уже есть ожидающая сессия — вернуть её
        let gs = [...gameSessions.values()].find(s => s.hostId === userId && s.state === 'waiting')
        if (!gs) {
          const id = nextSid++
          gs = { id, hostId: userId, gamemode, guestId: null, state: 'waiting' }
          gameSessions.set(id, gs)
        }

        conn.sessionId = gs.id
        conn.role      = 'host'
        gameConns.set(gs.id, { host: conn })
        send(ws, { type: 'session_created', sessionId: gs.id })
        return
      }

      // ── join ──────────────────────────────────────────────────
      if (type === 'join') {
        const sid = msg.sessionId as number
        const gs  = gameSessions.get(sid)
        if (!gs || gs.state !== 'waiting') {
          send(ws, { type: 'error', message: 'Session not available' })
          return
        }
        conn.sessionId = sid
        conn.role      = 'guest'
        const pair = gameConns.get(sid) ?? {}
        pair.guest = conn
        gameConns.set(sid, pair)

        // Уведомить хоста
        if (pair.host) {
          send(pair.host.ws, {
            type:        'join_request',
            userId:      user.id,
            userName:    user.name,
            userPicture: user.picture,
            userElo:     user.hidden ? null : (user.elo[gs.gamemode] ?? 1000),
          })
        }
        return
      }

      // ── accept ────────────────────────────────────────────────
      if (type === 'accept') {
        const sid = conn.sessionId
        if (!sid || conn.role !== 'host') return
        const pair = gameConns.get(sid)
        const gs   = gameSessions.get(sid)
        if (!pair?.guest || !gs) return

        gs.state   = 'playing'
        gs.guestId = pair.guest.userId

        send(pair.host!.ws, { type: 'game_start', role: 'host' })
        send(pair.guest.ws,  { type: 'accepted',   sessionId: sid })
        send(pair.guest.ws,  { type: 'game_start', role: 'guest' })
        return
      }

      // ── reject ────────────────────────────────────────────────
      if (type === 'reject') {
        const sid = conn.sessionId
        if (!sid || conn.role !== 'host') return
        const pair = gameConns.get(sid)
        if (pair?.guest) {
          send(pair.guest.ws, { type: 'rejected' })
          pair.guest.sessionId = null
          pair.guest = undefined
        }
        return
      }

      // ── move ──────────────────────────────────────────────────
      if (type === 'move') {
        const sid = conn.sessionId
        if (!sid) return
        const pair = gameConns.get(sid)
        if (!pair) return
        const opponent = conn.role === 'host' ? pair.guest : pair.host
        if (opponent) {
          send(opponent.ws, { type: 'move', move: msg.move })
        }

        // ── TODO: GAME LOGIC ─────────────────────────────────────
        // 1. Вызвать валидатор хода: isLegal(gs.gamemode, state, msg.move)
        // 2. Применить ход к состоянию доски
        // 3. Проверить победу: const winner = checkWinner(state)
        // 4. Если winner !== null → finishGame(sid, winnerUserId)
        // ─────────────────────────────────────────────────────────
        return
      }

      // ── resign ────────────────────────────────────────────────
      if (type === 'resign') {
        const sid = conn.sessionId
        if (!sid) return
        const gs = gameSessions.get(sid)
        if (!gs || gs.state !== 'playing') return
        const winnerId = conn.role === 'host' ? gs.guestId : gs.hostId
        finishGame(sid, winnerId!)
        return
      }

      send(ws, { type: 'error', message: `Unknown message type: ${type}` })
    })

    // ── Разрыв соединения ─────────────────────────────────────────
    ws.on('close', () => {
      const sid = conn.sessionId
      if (!sid) return
      const gs = gameSessions.get(sid)
      if (!gs) return

      if (gs.state === 'playing' && gs.guestId !== null) {
        // Противник побеждает при дисконнекте
        const winnerId = conn.role === 'host' ? gs.guestId : gs.hostId
        finishGame(sid, winnerId)
      } else if (gs.state === 'waiting' && conn.role === 'host') {
        // Хост отвалился — убрать сессию из списка
        gs.state = 'finished'
        gameConns.delete(sid)
      }
    })
  })
}
