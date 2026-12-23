import {
  Alert,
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
import { useContext, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { gameModeOf, gameNames, GlobCtx } from '../main'
import Centainer from '../component/Centainer'
import { gameSocket } from '../game/ws'
import type { PublicPlayer } from '../game/protocol'

export default function StartMatchPage() {
  const globCtx = useContext(GlobCtx)!
  const navigate = useNavigate()

  const [phase, setPhase] = useState<'idle' | 'waiting' | 'game'>('idle')
  const [sessionId, setSessionId] = useState<number | null>(null)
  const [joinRequest, setJoinRequest] = useState<PublicPlayer | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const activeSessionRef = useRef<number | null>(null)
  const startedRef = useRef(false)

  useEffect(() => {
    const unsubscribe = gameSocket.subscribe(message => {
      switch (message.type) {
        case 'created':
          startedRef.current = false
          activeSessionRef.current = message.sessionId
          setSessionId(message.sessionId)
          setPhase('waiting')
          setLoading(false)
          setError(null)
          break
        case 'entered':
          if (message.role === 'master') {
            setJoinRequest(message.user)
            setError(null)
          }
          break
        case 'state':
          if (message.state.sessionId === activeSessionRef.current && message.state.hostState === 'OPPONENT_WAITING') {
            setJoinRequest(null)
          }
          break
        case 'accepted':
          setJoinRequest(null)
          break
        case 'started':
          startedRef.current = true
          setJoinRequest(null)
          setLoading(false)
          navigate(`/game/${message.sessionId}`)
          break
        case 'declined':
          setLoading(false)
          setError(message.reason)
          break
        case 'cancelled':
          activeSessionRef.current = null
          setPhase('idle')
          setSessionId(null)
          setJoinRequest(null)
          setLoading(false)
          break
        case 'disconnected':
          setLoading(false)
          if (activeSessionRef.current !== null) {
            activeSessionRef.current = null
            setPhase('idle')
            setSessionId(null)
            setJoinRequest(null)
            setError('Connection to server was lost')
          }
          break
      }
    })
    return unsubscribe
  }, [navigate])

  useEffect(() => {
    return () => {
      if (!startedRef.current && activeSessionRef.current !== null) {
        gameSocket.send({ type: 'cancel' })
      }
    }
  }, [])

  if (!globCtx.user) {
    return (
      <Centainer>
        <Stack spacing={2}>
          <Typography variant='h6'>You must be logged in to create or join a session.</Typography>
          <Button variant='contained' onClick={() => navigate('/login')}>Log in</Button>
        </Stack>
      </Centainer>
    )
  }

  function createSession() {
    setLoading(true)
    setError(null)
    gameSocket.send({ type: 'create', gamemode: gameModeOf(globCtx.game) })
  }

  function handleAccept() {
    gameSocket.send({ type: 'accept' })
    setJoinRequest(null)
  }

  function handleReject() {
    gameSocket.send({ type: 'decline' })
    setJoinRequest(null)
  }

  function cancelSession() {
    gameSocket.send({ type: 'cancel' })
  }

  if (phase === 'idle') {
    return (
      <Centainer>
        <Stack spacing={3} sx={{ textAlign: 'center' }}>
          <SportsEsports sx={{ fontSize: 64, color: 'primary.main' }} />
          <Typography variant='h5'>
            Start a new session
          </Typography>
          <Typography color='text.secondary'>
            Game: <strong>{gameNames[Number(globCtx.game)]}</strong>
          </Typography>
          {error && <Alert severity='error'>{error}</Alert>}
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

  return (
    <Centainer>
      <Stack spacing={3} sx={{ alignItems: 'center' }}>
        <CircularProgress size={56} />
        <Typography variant='h6'>Waiting for an opponent…</Typography>
        <Typography color='text.secondary'>Session #{sessionId}</Typography>
        {error && <Alert severity='warning'>{error}</Alert>}
        <Button variant='outlined' onClick={cancelSession}>Cancel</Button>
      </Stack>

      <Dialog open={!!joinRequest} onClose={() => { }}>
        <DialogTitle>Join request</DialogTitle>
        <DialogContent>
          <Stack direction='row' spacing={2}>
            <Avatar
              src={joinRequest?.picture}
              sx={{ width: 56, height: 56 }}
            />
            <Box>
              <Typography variant='h6'>{joinRequest?.name}</Typography>
              {joinRequest?.elo !== null && joinRequest?.elo !== undefined && (
                <Typography color='text.secondary'>
                  ELO: {joinRequest.elo}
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
