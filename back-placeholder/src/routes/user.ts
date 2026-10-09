import { Router } from 'express'
import { users, matchHistory } from '../db.js'
import { requireAuth } from '../middleware.js'

const router = Router()

const PAGE_SIZE = 20

/**
 * GET /api/user
 * Query: name?, elo-max?, gamemode, pagination
 * → { users: UserShort[], total: number }
 */
router.get('/', (req, res) => {
  const { name, 'elo-max': eloMaxRaw, gamemode = '0', pagination = '1' } = req.query as Record<string, string>
  const eloMax = eloMaxRaw ? Number(eloMaxRaw) : null
  const page = Math.max(1, Number(pagination))
  const viewer = req.user

  let list = [...users.values()]

  // Фильтр по имени
  if (name) {
    const q = name.toLowerCase()
    list = list.filter(u => u.name.toLowerCase().includes(q))
  }

  // Фильтр по ELO (только если профиль не скрыт)
  if (eloMax !== null) {
    list = list.filter(u => {
      if (u.hidden) return false
      const elo = u.elo[gamemode] ?? 1000
      return elo <= eloMax
    })
  }

  // Сортировка по ELO убывает (скрытые — в конце)
  list.sort((a, b) => {
    const eloA = a.hidden ? -Infinity : (a.elo[gamemode] ?? 1000)
    const eloB = b.hidden ? -Infinity : (b.elo[gamemode] ?? 1000)
    return eloB - eloA
  })

  const total = list.length
  const slice = list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  const result = slice.map(u => {
    const isOwn = viewer?.id === u.id
    const isAdmin = viewer?.role === 'admin'
    const showElo = isOwn || isAdmin || !u.hidden
    return {
      id: u.id,
      name: u.name,
      picture: u.picture,
      elo: showElo ? (u.elo[gamemode] ?? 1000) : null,
      wins: u.wins[gamemode] ?? 0,
      losses: u.losses[gamemode] ?? 0,
      hidden: u.hidden,
    }
  })

  res.json({ users: result, total })
})

/**
 * GET /api/user/:id
 * → UserShort (elo виден если профиль открыт или это свой/admin)
 */
router.get('/:id', (req, res) => {
  const id = Number(req.params.id)
  const user = users.get(id)
  if (!user) { res.status(404).json({ error: 'User not found' }); return }

  const viewer = req.user
  const isOwn = viewer?.id === id
  const isAdmin = viewer?.role === 'admin'
  const showElo = isOwn || isAdmin || !user.hidden

  res.json({
    id: user.id,
    name: user.name,
    picture: user.picture,
    elo: showElo ? (user.elo['0'] ?? 1000) : null,
    wins: user.wins['0'] ?? 0,
    losses: user.losses['0'] ?? 0,
    hidden: user.hidden,
  })
})

/**
 * GET /api/user/:id/match
 * Query: gamemode, pagination
 * → { matches: MatchRecord[], total: number }
 */
router.get('/:id/match', (req, res) => {
  const id = Number(req.params.id)
  if (!users.has(id)) { res.status(404).json({ error: 'User not found' }); return }

  const { gamemode = '0', pagination = '1' } = req.query as Record<string, string>
  const page = Math.max(1, Number(pagination))

  const relevant = matchHistory
    .filter(m => m.gamemode === gamemode && (m.player1Id === id || m.player2Id === id))
    .sort((a, b) => new Date(b.playedAt).getTime() - new Date(a.playedAt).getTime())

  const total = relevant.length
  const slice = relevant.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  const result = slice.map(m => {
    const opponentId = m.player1Id === id ? m.player2Id : m.player1Id
    const opponent = users.get(opponentId)
    let result: 'win' | 'loss' | 'draw'
    if (m.winnerId === null) result = 'draw'
    else if (m.winnerId === id) result = 'win'
    else result = 'loss'
    return {
      id: m.id,
      gamemode: m.gamemode,
      opponentId,
      opponentName: opponent?.name ?? 'Unknown',
      opponentPicture: opponent?.picture ?? '',
      result,
      playedAt: m.playedAt,
    }
  })

  res.json({ matches: result, total })
})

/**
 * PUT /api/user/:id?hidden=0|1
 * Только свой профиль ИЛИ администратор.
 * Если admin скрывает чужой — ставит hiddenByAdmin = true (игрок не может открыть).
 */
router.put('/:id', requireAuth, (req, res) => {
  const targetId = Number(req.params.id)
  const target = users.get(targetId)
  if (!target) { res.status(404).json({ error: 'User not found' }); return }

  const viewer = req.user!
  const isOwn = viewer.id === targetId
  const isAdmin = viewer.role === 'admin'

  if (!isOwn && !isAdmin) {
    res.status(403).json({ error: 'Forbidden' })
    return
  }

  const hiddenParam = req.query.hidden
  if (hiddenParam === undefined) {
    res.status(400).json({ error: 'Missing query param: hidden' })
    return
  }
  const wantHidden = hiddenParam === '1'

  // Игрок не может открыть профиль если его скрыл администратор
  if (!isAdmin && target.hiddenByAdmin && !wantHidden) {
    res.status(403).json({ error: 'Profile is locked by admin' })
    return
  }

  target.hidden = wantHidden

  // Если администратор скрывает чужой профиль — фиксируем это
  if (isAdmin && !isOwn) {
    target.hiddenByAdmin = wantHidden
  }

  res.json({ ok: true, hidden: target.hidden, hiddenByAdmin: target.hiddenByAdmin })
})

export default router
