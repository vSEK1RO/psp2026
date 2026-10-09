import type { Request, Response, NextFunction } from 'express'
import { sessions, users, type User } from './db.js'

// Расширяем Request чтобы хранить текущего пользователя
declare global {
  namespace Express {
    interface Request {
      user?: User
    }
  }
}

/** Читает cookie session_token и кладёт req.user */
export function authMiddleware(req: Request, res: Response, next: NextFunction) {
  const token = req.cookies?.session_token as string | undefined
  if (token) {
    const userId = sessions.get(token)
    if (userId !== undefined) {
      req.user = users.get(userId)
    }
  }
  next()
}

/** Возвращает 401 если не авторизован */
export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.user) {
    res.status(401).json({ error: 'Unauthorized' })
    return
  }
  next()
}

/** Возвращает 403 если не администратор */
export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (req.user?.role !== 'admin') {
    res.status(403).json({ error: 'Forbidden' })
    return
  }
  next()
}
