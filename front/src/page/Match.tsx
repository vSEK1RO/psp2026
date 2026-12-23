import {
  Alert,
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
  ListItemText,
  Pagination,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { Search } from '@mui/icons-material'
import { SportsEsports } from '@mui/icons-material'
import { useCallback, useContext, useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { api, gameModeOf, gameNames, GlobCtx } from '../main'
import type { MatchSession } from '../api'
import { gameSocket } from '../game/ws'

const PAGE_SIZE = 20

export default function MatchPage() {
  const globCtx = useContext(GlobCtx)!
  const navigate = useNavigate()

  const [name, setName] = useState('')
  const [eloMax, setEloMax] = useState('')
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [sessions, setSessions] = useState<MatchSession[]>([])
  const [loading, setLoading] = useState(false)
  const [pending, setPending] = useState<MatchSession | null>(null)
  const [joining, setJoining] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback((p = page) => {
    setLoading(true)
    const params: Record<string, string> = {
      gamemode: gameModeOf(globCtx.game),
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
  }, [page, name, eloMax, globCtx.game])

  useEffect(() => {
    load(page)
  }, [load, page])

  useEffect(() => {
    const unsubscribe = gameSocket.subscribe(message => {
      if (message.type === 'started') {
        setJoining(false)
        setPending(null)
        setError(null)
        navigate(`/game/${message.sessionId}`)
      } else if (message.type === 'declined') {
        setJoining(false)
        setPending(null)
        setError(message.reason)
        load(page)
      } else if (message.type === 'cancelled') {
        if (pending) {
          setJoining(false)
          setPending(null)
          setError('Session was cancelled')
          load(page)
        }
      }
    })
    return unsubscribe
  }, [navigate, load, page, pending])

  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE))

  function handleJoin(session: MatchSession) {
    if (!globCtx.user) { navigate('/login'); return }
    setPending(session)
    setError(null)
  }

  function confirmJoin() {
    if (!pending) return
    setJoining(true)
    setError(null)
    gameSocket.send({ type: 'enter', sessionId: pending.id })
  }

  function cancelJoin() {
    if (joining) {
      gameSocket.send({ type: 'cancel' })
    }
    setJoining(false)
    setPending(null)
  }

  return (
    <Stack spacing={2} sx={{ px: 2, pt: 2, pb: 10 }}>
      <Typography variant='h5'>Open sessions — {gameNames[Number(globCtx.game)]}</Typography>

      <Stack direction='row' spacing={2} sx={{ flexWrap: 'wrap', gap: 1 }}>
        <TextField
          size='small'
          label='Search by host name'
          value={name}
          onChange={e => { setName(e.target.value); setPage(1) }}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position='start'><Search fontSize='small' /></InputAdornment>
              ),
            },
          }}
        />
        <TextField
          size='small'
          label='Max host ELO'
          type='number'
          value={eloMax}
          onChange={e => { setEloMax(e.target.value); setPage(1) }}
          sx={{ width: 160 }}
        />
      </Stack>

      {error && <Alert severity='warning' onClose={() => setError(null)}>{error}</Alert>}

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

      <Dialog open={!!pending} onClose={() => !joining && setPending(null)}>
        <DialogTitle>Join session?</DialogTitle>
        <DialogContent>
          <Stack direction='row' spacing={2}>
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
            {joining
              ? 'Waiting for the host to accept your request...'
              : 'Your join request will be sent to the host. They can accept or reject it.'}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={cancelJoin}>Cancel</Button>
          <Button variant='contained' onClick={confirmJoin} disabled={joining}>
            {joining ? 'Connecting…' : 'Join'}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  )
}
