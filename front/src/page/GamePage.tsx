import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Paper,
  Stack,
  Typography,
} from '@mui/material'
import { useContext, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { GlobCtx } from '../main'
import { gameSocket } from '../game/ws'
import type { GameSnapshot } from '../game/protocol'
import DraughtsCanvas from '../game/DraughtsCanvas'
import RenjuCanvas from '../game/RenjuCanvas'
import Centainer from '../component/Centainer'

export default function GamePage() {
  const { sessionId } = useParams<{ sessionId: string }>()
  const id = Number(sessionId)
  const globCtx = useContext(GlobCtx)!
  const navigate = useNavigate()

  const [snapshot, setSnapshot] = useState<GameSnapshot | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!Number.isInteger(id)) {
      navigate('/')
      return
    }

    const unsubscribe = gameSocket.subscribe(message => {
      if (message.type === 'disconnected') {
        setError('Connection to game server was lost')
        return
      }

      if (
        message.type === 'state'
        || message.type === 'started'
        || message.type === 'turned'
        || message.type === 'finished'
      ) {
        if (message.state.sessionId === id) {
          setSnapshot(message.state)
          setError(null)
        }
        return
      }

      if (message.type === 'declined') {
        setError(message.reason)
        return
      }

      if (message.type === 'cancelled' && (!message.sessionId || message.sessionId === id)) {
        navigate('/')
      }
    })

    gameSocket.send({ type: 'sync', sessionId: id })
    return unsubscribe
  }, [id, navigate])

  if (!globCtx.user) {
    return <Centainer>
      <Stack spacing={2} sx={{ alignItems: 'center' }}>
        <Typography variant='h6'>You must be logged in to play</Typography>
        <Button variant='contained' onClick={() => navigate('/login')}>Log in</Button>
      </Stack>
    </Centainer>
  }

  if (!snapshot) {
    return <Centainer>
      <Stack spacing={2} sx={{ alignItems: 'center' }}>
        <CircularProgress />
        <Typography color='text.secondary'>Connecting to session #{sessionId}...</Typography>
        {error && <Alert severity='error'>{error}</Alert>}
        <Button onClick={() => navigate('/')}>Back</Button>
      </Stack>
    </Centainer>
  }

  const me = snapshot.yourSide === 1 ? snapshot.host : snapshot.guest
  const opponent = snapshot.yourSide === 1 ? snapshot.guest : snapshot.host
  const isMyTurn = snapshot.turn === snapshot.yourSide && snapshot.yourState === 'TURN_THINKING'
  const finished = snapshot.finished
  const winnerId = snapshot.result?.winnerId ?? null
  const resultText = winnerId === null
    ? 'Draw'
    : winnerId === globCtx.user.id
      ? 'You win!'
      : 'You lose'

  function sendMove(from: [number, number], to: [number, number]) {
    if (!isMyTurn) return
    gameSocket.send({ type: 'turn', move: { from, to } })
  }

  function sendBuild(row: number, col: number) {
    if (!isMyTurn) return
    gameSocket.send({ type: 'build', row, col })
  }

  function resign() {
    if (!finished) {
      gameSocket.send({ type: 'resign' })
    }
  }

  function leaveGame() {
    if (!finished) {
      gameSocket.send({ type: 'cancel' })
    }
    navigate('/match')
  }

  return <Centainer>
    <Stack spacing={2} sx={{ alignItems: 'center', width: '100%', pb: 4 }}>
      <Paper variant='outlined' sx={{ width: '100%', maxWidth: 760, p: 2 }}>
        <Stack direction='row' spacing={2} sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <Stack direction='row' spacing={1.5} sx={{ alignItems: 'center' }}>
            <Avatar src={me?.picture} alt={me?.name} />
            <Box>
              <Typography sx={{ fontWeight: 700 }}>{me?.name ?? 'You'}</Typography>
              <Typography variant='caption' color='text.secondary'>
                {me?.elo !== null && me?.elo !== undefined ? `ELO: ${me.elo}` : 'ELO hidden'}
              </Typography>
            </Box>
          </Stack>

          <Stack sx={{ alignItems: 'center' }}>
            <Chip
              color={finished ? 'default' : isMyTurn ? 'success' : 'warning'}
              label={
                finished
                  ? 'Finished'
                  : isMyTurn
                    ? 'Your turn'
                    : "Opponent's turn"
              }
            />
            <Typography variant='caption' color='text.secondary' sx={{ mt: 0.5 }}>
              {snapshot.gamemode === 'draughts' ? 'Russian draughts' : 'Renju'}
            </Typography>
          </Stack>

          <Stack direction='row' spacing={1.5} sx={{ alignItems: 'center' }}>
            <Box sx={{ textAlign: 'right' }}>
              <Typography sx={{ fontWeight: 700 }}>{opponent?.name ?? 'Waiting...'}</Typography>
              <Typography variant='caption' color='text.secondary'>
                {opponent?.elo !== null && opponent?.elo !== undefined ? `ELO: ${opponent.elo}` : 'ELO hidden'}
              </Typography>
            </Box>
            <Avatar src={opponent?.picture} alt={opponent?.name} />
          </Stack>
        </Stack>
      </Paper>

      {error && <Alert severity='warning' onClose={() => setError(null)} sx={{ width: '100%', maxWidth: 600 }}>
        {error}
      </Alert>}

      {snapshot.gamemode === 'draughts'
        ? <DraughtsCanvas snapshot={snapshot} onMove={sendMove} />
        : <RenjuCanvas snapshot={snapshot} onBuild={sendBuild} />}

      <Stack direction='row' spacing={2}>
        <Button variant='outlined' color='error' onClick={resign} disabled={finished}>
          Resign
        </Button>
        <Button variant='outlined' onClick={leaveGame}>
          {finished ? 'To sessions' : 'Forfeit and leave'}
        </Button>
      </Stack>
    </Stack>

    <Dialog open={finished}>
      <DialogTitle>{resultText}</DialogTitle>
      <DialogContent>
        <Typography color='text.secondary'>
          {snapshot.result?.reason === 'resign'
            ? 'Win by resignation'
            : snapshot.result?.reason === 'disconnected'
              ? 'Win by disconnect'
              : snapshot.result?.reason === 'draw'
                ? 'Draw'
                : snapshot.result?.reason === 'no-moves'
                  ? 'Opponent has no legal moves'
                  : snapshot.result?.reason === 'five-in-a-row'
                    ? 'Five in a row'
                    : 'Game finished'}
        </Typography>
        {snapshot.result?.host && snapshot.result?.guest && (
          <Stack spacing={0.5} sx={{ mt: 2 }}>
            <Typography variant='body2'>
              {snapshot.host.name}: {snapshot.result.host.elo} ELO
            </Typography>
            <Typography variant='body2'>
              {snapshot.guest?.name}: {snapshot.result.guest.elo} ELO
            </Typography>
          </Stack>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={() => navigate('/match')}>Open sessions</Button>
        <Button variant='contained' onClick={() => navigate('/')}>Home</Button>
      </DialogActions>
    </Dialog>
  </Centainer>
}
