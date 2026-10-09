import express from 'express'
import cookieParser from 'cookie-parser'
import { createServer } from 'http'
import { WebSocketServer } from 'ws'

import { authMiddleware } from './middleware.js'
import { sessions } from './db.js'
import oauthRouter from './routes/oauth.js'
import userRouter from './routes/user.js'
import matchRouter from './routes/match.js'
import { setupWS } from './ws.js'

const PORT = process.env.PORT ? Number(process.env.PORT) : 3000

const app = express()

// ── Глобальные middleware ─────────────────────────────────────────
app.use(express.json())
app.use(cookieParser())
app.use(authMiddleware)   // кладёт req.user если есть cookie

// ── REST-роуты ────────────────────────────────────────────────────
app.use('/api/oauth',  oauthRouter)   // POST /api/oauth/:service
app.use('/api/user',   userRouter)    // GET/PUT /api/user[/:id][/match]
app.use('/api/match',  matchRouter)   // GET/POST /api/match

// POST /api/logout (алиас — основная логика в oauthRouter /logout)
app.post('/api/logout', (req, res) => {
  const token = req.cookies?.session_token as string | undefined
  if (token) sessions.delete(token)
  res.clearCookie('session_token').json({ ok: true })
})

// ── 404 fallback ─────────────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({ error: 'Not found' })
})

// ── HTTP-сервер + WebSocket ───────────────────────────────────────
const server = createServer(app)

// WS подключается только на путь /game
const wss = new WebSocketServer({ noServer: true })
setupWS(wss)

server.on('upgrade', (req, socket, head) => {
  const url = new URL(req.url ?? '/', `http://${req.headers.host}`)
  if (url.pathname === '/game') {
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req)
    })
  } else {
    socket.destroy()
  }
})

server.listen(PORT, () => {
  console.log(`✅  Backend listening on http://localhost:${PORT}`)
  console.log(`🔌  WebSocket available at  ws://localhost:${PORT}/game`)
  console.log('')
  console.log('REST endpoints:')
  console.log('  POST   /api/oauth/:service   (google | yandex)')
  console.log('  POST   /api/logout')
  console.log('  GET    /api/user             ?name=&elo-max=&gamemode=&pagination=')
  console.log('  GET    /api/user/:id')
  console.log('  GET    /api/user/:id/match   ?gamemode=&pagination=')
  console.log('  PUT    /api/user/:id         ?hidden=0|1')
  console.log('  GET    /api/match            ?name=&elo-max=&gamemode=&pagination=')
  console.log('  POST   /api/match')
})
