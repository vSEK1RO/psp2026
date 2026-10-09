import {
  Avatar,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Typography,
} from '@mui/material'
import { SportsEsports } from '@mui/icons-material'
import { useContext, useState } from 'react'
import { useNavigate } from 'react-router'
import { api, gameNames, GlobCtx } from '../main'
import Centainer from '../component/Centainer'

type JoinRequest = {
  userId: number
  userName: string
  userPicture: string
  userElo: number | null
}

/**
 * StartMatchPage — экран создания/ожидания сессии и (в будущем) игровой экран.
 *
 * ─────────────────────────────────────────────────────────────────
 * МЕСТО ДЛЯ WEBSOCKET-КЛИЕНТА И CANVAS-ИГРЫ:
 *
 *  Шаг 1. После нажатия "Create session" → вызываем POST через WS /game
 *         с сообщением { type: 'create', gamemode }.
 *         Пока реализована заглушка: api.post('/match', ...).
 *
 *  Шаг 2. Когда сервер присылает { type: 'join_request', ... },
 *         показываем диалог (уже реализован — состояние joinRequest).
 *         Хост нажимает Accept/Reject → шлём { type: 'accept'/'reject' }.
 *
 *  Шаг 3. Когда сервер присылает { type: 'game_start' },
 *         скрываем экран ожидания и показываем <canvas>.
 *         Весь игровой цикл (ходы, синхронизация доски) реализуется
 *         в компоненте ниже, помеченном TODO CANVAS.
 *
 *  Вставьте WebSocket-логику в функции createSession() и
 *  в useEffect-хук очистки (закрытие ws при размонтировании).
 * ─────────────────────────────────────────────────────────────────
 */
export default function StartMatchPage() {
  const globCtx = useContext(GlobCtx)!
  const navigate = useNavigate()

  const [phase, setPhase] = useState<'idle' | 'waiting' | 'game'>('idle')
  const [sessionId, setSessionId] = useState<number | null>(null)
  const [joinRequest, setJoinRequest] = useState<JoinRequest | null>(null)
  const [loading, setLoading] = useState(false)

  // ── TODO: WEBSOCKET ──────────────────────────────────────────
  // const wsRef = useRef<WebSocket | null>(null)
  //
  // useEffect(() => {
  //   return () => { wsRef.current?.close() }
  // }, [])
  //
  // function openWS(sid: number) {
  //   const ws = new WebSocket(
  //     `${location.origin.replace('http', 'ws')}/game?session=${sid}`
  //   )
  //   wsRef.current = ws
  //   ws.onmessage = (e) => {
  //     const msg = JSON.parse(e.data)
  //     switch (msg.type) {
  //       case 'join_request':
  //         setJoinRequest(msg)
  //         break
  //       case 'game_start':
  //         setJoinRequest(null)
  //         setPhase('game')
  //         break
  //     }
  //   }
  // }
  // ─────────────────────────────────────────────────────────────

  if (!globCtx.user) {
    return (
      <Centainer>
        <Stack spacing={2} alignItems='center'>
          <Typography variant='h6'>You must be logged in to create or join a session.</Typography>
          <Button variant='contained' onClick={() => navigate('/login')}>Log in</Button>
        </Stack>
      </Centainer>
    )
  }

  async function createSession() {
    setLoading(true)
    try {
      // ── TODO: заменить REST-вызов на WebSocket { type: 'create', gamemode } ──
      const r = await api.post<{ id: number }>('/match', { gamemode: globCtx.game })
      setSessionId(r.data.id)
      setPhase('waiting')
      // openWS(r.data.id)  // ← раскомментировать после реализации WS
    } catch (e: any) {
      console.error('Failed to create session', e)
    } finally {
      setLoading(false)
    }
  }

  function handleAccept() {
    // ── TODO: wsRef.current?.send(JSON.stringify({ type: 'accept' })) ──
    console.warn('TODO: send accept via WebSocket')
    setJoinRequest(null)
  }

  function handleReject() {
    // ── TODO: wsRef.current?.send(JSON.stringify({ type: 'reject' })) ──
    console.warn('TODO: send reject via WebSocket')
    setJoinRequest(null)
  }

  function cancelSession() {
    // ── TODO: wsRef.current?.close() ──
    setPhase('idle')
    setSessionId(null)
  }

  // ── Фаза idle — предложение создать сессию ──────────────────
  if (phase === 'idle') {
    return (
      <Centainer>
        <Stack spacing={3} alignItems='center' sx={{ textAlign: 'center' }}>
          <SportsEsports sx={{ fontSize: 64, color: 'primary.main' }} />
          <Typography variant='h5'>
            Start a new session
          </Typography>
          <Typography color='text.secondary'>
            Game: <strong>{gameNames[Number(globCtx.game)]}</strong>
          </Typography>
          <Button
            variant='contained'
            size='large'
            onClick={createSession}
            disabled={loading}
            startIcon={loading ? <CircularProgress size={18} /> : <SportsEsports />}
          >
            {loading ? 'Creating…' : 'Create session'}
          </Button>
        </Stack>
      </Centainer>
    )
  }

  // ── Фаза waiting — ожидание второго игрока ───────────────────
  if (phase === 'waiting') {
    return (
      <Centainer>
        <Stack spacing={3} alignItems='center'>
          <CircularProgress size={56} />
          <Typography variant='h6'>Waiting for an opponent…</Typography>
          <Typography color='text.secondary'>Session #{sessionId}</Typography>
          <Button variant='outlined' onClick={cancelSession}>Cancel</Button>
        </Stack>

        {/* Диалог — кто-то хочет присоединиться */}
        <Dialog open={!!joinRequest} onClose={() => {}}>
          <DialogTitle>Join request</DialogTitle>
          <DialogContent>
            <Stack direction='row' spacing={2} alignItems='center'>
              <Avatar
                src={joinRequest?.userPicture}
                sx={{ width: 56, height: 56 }}
              />
              <Box>
                <Typography variant='h6'>{joinRequest?.userName}</Typography>
                {joinRequest?.userElo !== null && (
                  <Typography color='text.secondary'>
                    ELO: {joinRequest?.userElo}
                  </Typography>
                )}
              </Box>
            </Stack>
            <Typography sx={{ mt: 2 }} color='text.secondary'>
              wants to join your session. Accept or reject?
            </Typography>
          </DialogContent>
          <DialogActions>
            <Button color='error' onClick={handleReject}>Reject</Button>
            <Button variant='contained' onClick={handleAccept}>Accept</Button>
          </DialogActions>
        </Dialog>
      </Centainer>
    )
  }

  // ── Фаза game — CANVAS-ИГРА ───────────────────────────────────
  // ─────────────────────────────────────────────────────────────
  // TODO CANVAS: здесь нужно разместить компонент с <canvas>.
  //
  // Пример структуры:
  //   <Box sx={{ width: '100%', height: '100%' }}>
  //     <canvas ref={canvasRef} />
  //   </Box>
  //
  // Игровой цикл принимает ходы через WS:
  //   ws.onmessage = (e) => {
  //     const msg = JSON.parse(e.data)
  //     if (msg.type === 'move') applyMove(msg.move)
  //     if (msg.type === 'game_over') showResult(msg.result)
  //   }
  //
  // Для отправки хода:
  //   ws.send(JSON.stringify({ type: 'move', move: {...} }))
  // ─────────────────────────────────────────────────────────────
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        height: '80vh',
        gap: 2,
      }}
    >
      <Typography variant='h4' color='text.secondary'>
        🎮 Game screen
      </Typography>
      <Typography color='text.secondary'>
        Canvas игры ({gameNames[Number(globCtx.game)]}) будет здесь.
      </Typography>
      <Typography variant='caption' color='text.disabled'>
        Session #{sessionId} · реализуйте WebSocket-клиент и canvas-рендер
      </Typography>
    </Box>
  )
}
