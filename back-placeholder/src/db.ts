// ─── In-memory "база данных" ────────────────────────────────────
// Вся эта логика — заглушка. Замените на реальную БД (PostgreSQL и т.д.)

export type Role = 'user' | 'admin'

export type User = {
  id: number
  email: string
  name: string
  picture: string
  given_name: string
  family_name: string
  role: Role
  hidden: boolean
  hiddenByAdmin: boolean   // если true — игрок не может самостоятельно открыть профиль
  elo: Record<string, number>      // gamemode → elo
  wins: Record<string, number>
  losses: Record<string, number>
}

export type Session = {
  id: number
  hostId: number
  gamemode: string
  guestId: number | null
  state: 'waiting' | 'playing' | 'finished'
}

export type MatchRecord = {
  id: number
  gamemode: string
  player1Id: number
  player2Id: number
  winnerId: number | null   // null → draw
  playedAt: string
}

// ─── Seed данные ─────────────────────────────────────────────────

let nextUserId = 3
let nextSessionId = 1
let nextMatchId = 1

export const users = new Map<number, User>([
  [1, {
    id: 1,
    email: 'alice@example.com',
    name: 'Alice',
    picture: 'https://api.dicebear.com/9.x/bottts/svg?seed=alice',
    given_name: 'Alice',
    family_name: 'Example',
    role: 'admin',
    hidden: false,
    hiddenByAdmin: false,
    elo: { '0': 1350, '1': 1200 },
    wins: { '0': 15, '1': 8 },
    losses: { '0': 5, '1': 3 },
  }],
  [2, {
    id: 2,
    email: 'bob@example.com',
    name: 'Bob',
    picture: 'https://api.dicebear.com/9.x/bottts/svg?seed=bob',
    given_name: 'Bob',
    family_name: 'Example',
    role: 'user',
    hidden: false,
    hiddenByAdmin: false,
    elo: { '0': 1100, '1': 1450 },
    wins: { '0': 7, '1': 20 },
    losses: { '0': 10, '1': 4 },
  }],
])

// Сессии по токену (cookie session_token → userId)
export const sessions = new Map<string, number>()  // token → userId

// Игровые сессии
export const gameSessions = new Map<number, Session>()

// История матчей
export const matchHistory: MatchRecord[] = []

// Добавим несколько матчей в историю
for (let i = 0; i < 5; i++) {
  matchHistory.push({
    id: nextMatchId++,
    gamemode: '0',
    player1Id: 1,
    player2Id: 2,
    winnerId: i % 2 === 0 ? 1 : 2,
    playedAt: new Date(Date.now() - i * 86_400_000).toISOString(),
  })
}

// ─── Хелперы ─────────────────────────────────────────────────────

export function createUser(data: Omit<User, 'id' | 'role' | 'hidden' | 'hiddenByAdmin' | 'elo' | 'wins' | 'losses'>): User {
  const id = nextUserId++
  const user: User = {
    ...data,
    id,
    role: 'user',
    hidden: false,
    hiddenByAdmin: false,
    elo: { '0': 1000, '1': 1000 },
    wins: { '0': 0, '1': 0 },
    losses: { '0': 0, '1': 0 },
  }
  users.set(id, user)
  return user
}

export function findUserByEmail(email: string): User | undefined {
  for (const u of users.values()) {
    if (u.email === email) return u
  }
}

export function createSession(hostId: number, gamemode: string): Session {
  const id = nextSessionId++
  const s: Session = { id, hostId, gamemode, guestId: null, state: 'waiting' }
  gameSessions.set(id, s)
  return s
}

export function createMatchRecord(
  gamemode: string, p1: number, p2: number, winnerId: number | null
): MatchRecord {
  const id = nextMatchId++
  const rec: MatchRecord = {
    id, gamemode,
    player1Id: p1, player2Id: p2,
    winnerId,
    playedAt: new Date().toISOString(),
  }
  matchHistory.push(rec)

  // Обновить статистику игроков
  const u1 = users.get(p1)!
  const u2 = users.get(p2)!
  if (winnerId === p1) {
    u1.wins[gamemode] = (u1.wins[gamemode] ?? 0) + 1
    u2.losses[gamemode] = (u2.losses[gamemode] ?? 0) + 1
  } else if (winnerId === p2) {
    u2.wins[gamemode] = (u2.wins[gamemode] ?? 0) + 1
    u1.losses[gamemode] = (u1.losses[gamemode] ?? 0) + 1
  }

  // Простой ELO-расчёт (K=32)
  const K = 32
  const elo1 = u1.elo[gamemode] ?? 1000
  const elo2 = u2.elo[gamemode] ?? 1000
  const e1 = 1 / (1 + Math.pow(10, (elo2 - elo1) / 400))
  const e2 = 1 - e1
  const s1 = winnerId === null ? 0.5 : winnerId === p1 ? 1 : 0
  const s2 = 1 - s1
  u1.elo[gamemode] = Math.round(elo1 + K * (s1 - e1))
  u2.elo[gamemode] = Math.round(elo2 + K * (s2 - e2))

  return rec
}

export function generateToken(): string {
  return Math.random().toString(36).slice(2) + Date.now().toString(36)
}
