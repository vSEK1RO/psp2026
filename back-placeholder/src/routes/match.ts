import { Router } from 'express'
import { gameSessions, users, createSession } from '../db.js'
import { requireAuth } from '../middleware.js'

const router = Router()

const PAGE_SIZE = 20

/**
 * GET /api/match
 * Query: name?, elo-max?, gamemode, pagination
 * → { sessions: MatchSession[], total: number }
 *
 * Возвращает только сессии в состоянии 'waiting'.
 */
router.get('/', (req, res) => {
  const { name, 'elo-max': eloMaxRaw, gamemode = '0', pagination = '1' } = req.query as Record<string, string>
  const eloMax = eloMaxRaw ? Number(eloMaxRaw) : null
  const page = Math.max(1, Number(pagination))

  let list = [...gameSessions.values()].filter(s => s.state === 'waiting' && s.gamemode === gamemode)

  // Обогащаем данными хоста
  const enriched = list.map(s => {
    const host = users.get(s.hostId)
    const hostHidden = host?.hidden ?? false
    return {
      id: s.id,
      hostId: s.hostId,
      hostName: host?.name ?? 'Unknown',
      hostPicture: host?.picture ?? '',
      hostElo: hostHidden ? null : (host?.elo[gamemode] ?? 1000),
      gamemode: s.gamemode,
    }
  })

  // Фильтр по имени хоста
  let filtered = enriched
  if (name) {
    const q = name.toLowerCase()
    filtered = filtered.filter(s => s.hostName.toLowerCase().includes(q))
  }

  // Фильтр по ELO (не показываем сессии скрытых игроков при фильтре по ELO)
  if (eloMax !== null) {
    filtered = filtered.filter(s => s.hostElo !== null && s.hostElo <= eloMax)
  }

  const total = filtered.length
  const slice = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  res.json({ sessions: slice, total })
})

/**
 * POST /api/match
 * Тело: { gamemode: string }
 * → { id: number }
 *
 * Создаёт новую игровую сессию. Используется как временная REST-заглушка —
 * в финальной реализации заменить на WS { type: 'create', gamemode }.
 */
router.post('/', requireAuth, (req, res) => {
  const { gamemode = '0' } = req.body as { gamemode?: string }
  const user = req.user!

  // Не позволяем создать больше одной активной сессии
  const existing = [...gameSessions.values()].find(
    s => s.hostId === user.id && s.state === 'waiting'
  )
  if (existing) {
    res.json({ id: existing.id })
    return
  }

  const session = createSession(user.id, gamemode)
  res.status(201).json({ id: session.id })
})

export default router
