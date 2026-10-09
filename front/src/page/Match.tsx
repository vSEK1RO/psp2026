import {
  Avatar,
  Box,
  Button,
  CircularProgress,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  InputAdornment,
  List,
  ListItem,
  ListItemAvatar,
  ListItemButton,
  ListItemText,
  Pagination,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { Search, EmojiEvents } from '@mui/icons-material'
import { SportsEsports } from '@mui/icons-material'
import { useContext, useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { api, gameNames, GlobCtx } from '../main'
import type { MatchSession } from '../api'

const PAGE_SIZE = 20

/**
 * MatchPage — список открытых игровых сессий.
 * Позволяет:
 *  - фильтровать по имени хоста или максимальному рейтингу
 *  - подключиться к сессии (POST /match/{id}/join через WS /game)
 *
 * ─────────────────────────────────────────────────────────────────
 * МЕСТО ДЛЯ WEBSOCKET-КЛИЕНТА И CANVAS-ИГРЫ:
 *   Когда пользователь нажимает "Join", открывается диалог подтверждения.
 *   После того как хост принимает запрос, сервер должен прислать по WS
 *   сообщение { type: 'game_start', sessionId }.
 *   В этот момент нужно:
 *     1. Открыть WS-соединение: new WebSocket(`/game?session=${sessionId}`)
 *     2. Перейти на страницу игрового экрана (например /game/:sessionId)
 *     3. Там нарисовать canvas и реализовать игровой цикл.
 *   Заглушка с TODO находится в функции handleJoin() ниже.
 * ─────────────────────────────────────────────────────────────────
 */
export default function MatchPage() {
  const globCtx = useContext(GlobCtx)!
  const navigate = useNavigate()

  const [name, setName] = useState('')
  const [eloMax, setEloMax] = useState('')
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [sessions, setSessions] = useState<MatchSession[]>([])
  const [loading, setLoading] = useState(false)

  // Dialog state — показываем информацию о сессии перед подключением
  const [pending, setPending] = useState<MatchSession | null>(null)
  const [joining, setJoining] = useState(false)

  function load(p = page) {
    setLoading(true)
    const params: Record<string, string> = {
      gamemode: globCtx.game,
      pagination: String(p),
    }
    if (name.trim()) params.name = name.trim()
    if (eloMax.trim()) params['elo-max'] = eloMax.trim()

    api
      .get<{ sessions: MatchSession[]; total: number }>('/match', { params })
      .then(r => {
        setSessions(r.data.sessions)
        setTotal(r.data.total)
      })
      .catch(console.error)
      .finally(() => setLoading(false))
  }

  useEffect(() => { setPage(1); load(1) }, [name, eloMax, globCtx.game])
  useEffect(() => { load() }, [page])

  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE))

  function handleJoin(session: MatchSession) {
    if (!globCtx.user) { navigate('/login'); return }
    setPending(session)
  }

  function confirmJoin() {
    if (!pending) return
    setJoining(true)

    // ─── TODO: WEBSOCKET + CANVAS ────────────────────────────────
    // Здесь нужно:
    //   1. Отправить запрос на присоединение (или сделать это через WS).
    //      Пример: api.post(`/match/${pending.id}/join`)
    //   2. Открыть WS-соединение и ждать подтверждения от хоста:
    //      const ws = new WebSocket(`${location.origin.replace('http','ws')}/game?session=${pending.id}`)
    //      ws.onmessage = (e) => {
    //        const msg = JSON.parse(e.data)
    //        if (msg.type === 'accepted') navigate(`/game/${pending.id}`)
    //        if (msg.type === 'rejected') { setJoining(false); setPending(null) }
    //      }
    //   3. На странице /game/:sessionId нарисовать <canvas> и реализовать игровой цикл.
    // ────────────────────────────────────────────────────────────
    console.warn('TODO: connect WebSocket for session', pending.id)
    setJoining(false)
    setPending(null)
  }

  return (
    <Stack spacing={2} sx={{ px: 2, pt: 2, pb: 10 }}>
      <Typography variant='h5'>Open sessions — {gameNames[Number(globCtx.game)]}</Typography>

      {/* Filters */}
      <Stack direction='row' spacing={2} flexWrap='wrap'>
        <TextField
          size='small'
          label='Search by host name'
          value={name}
          onChange={e => setName(e.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position='start'><Search fontSize='small' /></InputAdornment>
            ),
          }}
        />
        <TextField
          size='small'
          label='Max host ELO'
          type='number'
          value={eloMax}
          onChange={e => setEloMax(e.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position='start'><EmojiEvents fontSize='small' /></InputAdornment>
            ),
          }}
          sx={{ width: 160 }}
        />
      </Stack>

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', pt: 4 }}>
          <CircularProgress />
        </Box>
      ) : (
        <List disablePadding>
          {sessions.map(s => (
            <Box key={s.id}>
              <ListItem disablePadding secondaryAction={
                <Button
                  variant='contained'
                  size='small'
                  onClick={() => handleJoin(s)}
                  startIcon={<SportsEsports />}
                >
                  Join
                </Button>
              }>
                <ListItemAvatar>
                  <Avatar src={s.hostPicture} alt={s.hostName} />
                </ListItemAvatar>
                <ListItemText
                  primary={s.hostName}
                  secondary={s.hostElo !== null ? `ELO: ${s.hostElo}` : 'ELO hidden'}
                />
              </ListItem>
              <Divider component='li' />
            </Box>
          ))}
          {sessions.length === 0 && (
            <Typography color='text.secondary' sx={{ textAlign: 'center', pt: 4 }}>
              No open sessions. Be the first — create one!
            </Typography>
          )}
        </List>
      )}

      <Box sx={{ display: 'flex', justifyContent: 'center' }}>
        <Pagination
          count={pageCount}
          page={page}
          onChange={(_, v) => setPage(v)}
          color='primary'
        />
      </Box>

      {/* Confirm-join dialog */}
      <Dialog open={!!pending} onClose={() => !joining && setPending(null)}>
        <DialogTitle>Join session?</DialogTitle>
        <DialogContent>
          <Stack direction='row' spacing={2} alignItems='center'>
            <Avatar src={pending?.hostPicture} sx={{ width: 56, height: 56 }} />
            <Box>
              <Typography variant='h6'>{pending?.hostName}</Typography>
              {pending?.hostElo !== null && (
                <Typography color='text.secondary'>ELO: {pending?.hostElo}</Typography>
              )}
              <Chip label={pending?.gamemode} size='small' sx={{ mt: 0.5 }} />
            </Box>
          </Stack>
          <Typography sx={{ mt: 2 }} color='text.secondary'>
            Your join request will be sent to the host. They can accept or reject it.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPending(null)} disabled={joining}>Cancel</Button>
          <Button variant='contained' onClick={confirmJoin} disabled={joining}>
            {joining ? 'Connecting…' : 'Join'}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  )
}
