import { Router } from 'express'
import {
  users,
  sessions,
  findUserByEmail,
  createUser,
  generateToken,
} from '../db.js'
import { requireAuth } from '../middleware.js'

/**
 * POST /api/oauth/:service
 *
 * Заглушка OAuth: в реальном коде здесь нужно обменять access_token
 * на профиль пользователя через Google/Yandex API.
 * Сейчас возвращает фиктивного пользователя на основе service + token.
 *
 * Тело запроса: { code: string }
 * Ответ:        { user: { id, email, name, picture, given_name, family_name, role } }
 */
const router = Router()

router.post('/:service', (req, res) => {
  const { service } = req.params
  const { code } = req.body as { code?: string }

  if (!code) {
    res.status(400).json({ error: 'Missing code' })
    return
  }

  // ── STUB: определяем «пользователя» по сервису ───────────────
  // В реальности: сходить к Google/Yandex с access_token и получить профиль.
  // Ниже используем статичные данные для разработки.
  const stubProfiles: Record<string, {
    email: string; name: string; picture: string;
    given_name: string; family_name: string
  }> = {
    google: {
      email: 'dev@gmail.com',
      name: 'Dev User (Google)',
      picture: 'https://api.dicebear.com/9.x/bottts/svg?seed=google-dev',
      given_name: 'Dev',
      family_name: 'User',
    },
    yandex: {
      email: 'dev@yandex.ru',
      name: 'Dev User (Yandex)',
      picture: 'https://api.dicebear.com/9.x/bottts/svg?seed=yandex-dev',
      given_name: 'Dev',
      family_name: 'User',
    },
  }

  const profile = stubProfiles[service]
  if (!profile) {
    res.status(400).json({ error: `Unknown OAuth service: ${service}` })
    return
  }

  // Найти или создать пользователя
  let user = findUserByEmail(profile.email)
  if (!user) {
    user = createUser(profile)
  }

  // Создать сессию
  const token = generateToken()
  sessions.set(token, user.id)

  res
    .cookie('session_token', token, {
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 дней
    })
    .json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        picture: user.picture,
        given_name: user.given_name,
        family_name: user.family_name,
        role: user.role,
      },
    })
})

/** POST /api/logout */
router.post('/logout', requireAuth, (req, res) => {
  const token = req.cookies?.session_token as string | undefined
  if (token) sessions.delete(token)
  res.clearCookie('session_token').json({ ok: true })
})

export default router
