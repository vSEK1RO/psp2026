import {
  Avatar,
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Pagination,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material'
import {
  EmojiEvents,
  Lock,
  LockOpen,
  Logout as LogoutIcon,
  AdminPanelSettings,
} from '@mui/icons-material'
import { useCallback, useContext, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { api, gameModeOf, gameNames, GlobCtx } from '../main'
import type { MatchRecord } from '../api'
import Row from '../component/Row'
import type { UserProfileDTO } from '../dto'

const MATCH_PAGE_SIZE = 10

export default function UserProfilePage() {
  const { id } = useParams<{ id: string }>()
  const globCtx = useContext(GlobCtx)!
  const navigate = useNavigate()

  const [profile, setProfile] = useState<UserProfileDTO | null>(null)
  const [loadingProfile, setLoadingProfile] = useState(true)
  const [matches, setMatches] = useState<MatchRecord[]>([])
  const [matchTotal, setMatchTotal] = useState(0)
  const [matchPage, setMatchPage] = useState(1)
  const [loadingMatches, setLoadingMatches] = useState(false)
  const [togglingHidden, setTogglingHidden] = useState(false)

  const isOwnProfile = globCtx.user?.id === Number(id)
  const isAdmin = globCtx.user?.role === 'admin'
  const hiddenByAdmin = profile !== null
    && profile.hiddenBy !== null
    && profile.hiddenBy !== profile.id
    && !isAdmin

  useEffect(() => {
    setLoadingProfile(true)
    api
      .get<UserProfileDTO>(`/user/${id}`, {
        params: { gamemode: gameModeOf(globCtx.game) },
      })
      .then(r => setProfile(r.data))
      .catch(console.error)
      .finally(() => setLoadingProfile(false))
  }, [id, globCtx.game])

  const loadMatches = useCallback((page: number) => {
    if (!id) return
    setLoadingMatches(true)
    api
      .get<{ matches: MatchRecord[]; total: number }>(`/user/${id}/match`, {
        params: { gamemode: gameModeOf(globCtx.game), pagination: String(page) },
      })
      .then(r => {
        setMatches(r.data.matches)
        setMatchTotal(r.data.total)
      })
      .catch(console.error)
      .finally(() => setLoadingMatches(false))
  }, [id, globCtx.game])

  useEffect(() => {
    loadMatches(matchPage)
  }, [loadMatches, matchPage])

  useEffect(() => {
    setMatchPage(1)
  }, [id, globCtx.game])

  async function toggleHidden() {
    if (!profile || !globCtx.user || hiddenByAdmin) return
    setTogglingHidden(true)

    const newHidden = profile.hiddenBy === null ? globCtx.user.id : null
    try {
      const r = await api.put<UserProfileDTO>(`/user/${id}`, null, {
        params: {
          hidden: newHidden ? 1 : 0,
          gamemode: gameModeOf(globCtx.game),
        },
      })
      setProfile(r.data)
    } catch (e) {
      console.error(e)
    } finally {
      setTogglingHidden(false)
    }
  }

  if (loadingProfile) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', pt: 8 }}>
        <CircularProgress />
      </Box>
    )
  }

  if (!profile) {
    return (
      <Box sx={{ textAlign: 'center', pt: 8 }}>
        <Typography color='text.secondary'>User not found.</Typography>
      </Box>
    )
  }

  const matchPageCount = Math.max(1, Math.ceil(matchTotal / MATCH_PAGE_SIZE))

  return (
    <Stack spacing={3} sx={{ px: 2, pt: 3, pb: 10, maxWidth: 640, mx: 'auto' }}>
      {/* ── Шапка профиля ── */}
      <Stack direction='row' spacing={3}>
        <Avatar src={profile.picture} alt={profile.name} sx={{ width: 80, height: 80 }} />
        <Box sx={{ flex: 1 }}>
          <Row>
            <Typography variant='h5'>{profile.name}</Typography>
            {profile.hiddenBy !== null && (
              <Chip icon={<Lock />} label='Hidden' size='small' color='default' />
            )}
            {isAdmin && !isOwnProfile && (
              <Chip icon={<AdminPanelSettings />} label='Admin view' size='small' color='warning' />
            )}
          </Row>

          {/* ELO — только если профиль открыт или смотришь свой */}
          {(isOwnProfile || profile.hiddenBy === null) && (
            <Row>
              <EmojiEvents color='primary' />
              <Typography>{profile.elo !== null ? profile.elo : '—'} ELO</Typography>
            </Row>
          )}

          <Typography color='text.secondary' sx={{ mt: 0.5 }}>
            {profile.wins}W / {profile.losses}L
          </Typography>
        </Box>
      </Stack>

      <Divider />

      {/* ── Действия ── */}
      <Stack direction='row' spacing={2} sx={{ flexWrap: 'wrap' }}>
        {/* Кнопка скрыть/открыть — для своего профиля или для администратора */}
        {(isOwnProfile || isAdmin) && (
          <Tooltip
            title={
              hiddenByAdmin
                ? 'Profile was hidden by an administrator'
                : isAdmin && !isOwnProfile && profile.hiddenBy !== null
                  ? 'Admin: profile is force-hidden (player cannot un-hide)'
                  : profile.hiddenBy !== null
                    ? 'Make profile visible'
                    : 'Hide profile'
            }
          >
            <span>
              <Button
                variant='outlined'
                startIcon={profile.hiddenBy !== null ? <LockOpen /> : <Lock />}
                onClick={() => toggleHidden()}
                disabled={togglingHidden || hiddenByAdmin}
              >
                {profile.hiddenBy !== null ? 'Show profile' : 'Hide profile'}
              </Button>
            </span>
          </Tooltip>
        )}

        {/* Logout — только на своём профиле */}
        {isOwnProfile && (
          <Button
            variant='outlined'
            color='error'
            startIcon={<LogoutIcon />}
            onClick={() => navigate('/logout')}
          >
            Logout
          </Button>
        )}
      </Stack>

      <Divider />

      {/* ── История матчей ── */}
      <Typography variant='h6'>
        Match history — {gameNames[Number(globCtx.game)]}
      </Typography>

      {loadingMatches ? (
        <Box sx={{ display: 'flex', justifyContent: 'center' }}>
          <CircularProgress />
        </Box>
      ) : (
        <List disablePadding>
          {matches.map(m => (
            <Box key={m.id}>
              <ListItem disablePadding>
                <ListItemAvatar>
                  <Avatar src={m.opponentPicture} alt={m.opponentName} />
                </ListItemAvatar>
                <ListItemText
                  primary={m.opponentName}
                  secondary={new Date(m.playedAt).toLocaleString()}
                />
                <Chip
                  label={m.result.toUpperCase()}
                  color={
                    m.result === 'win'
                      ? 'success'
                      : m.result === 'loss'
                        ? 'error'
                        : 'default'
                  }
                  size='small'
                  sx={{ ml: 1 }}
                />
              </ListItem>
              <Divider component='li' />
            </Box>
          ))}
          {matches.length === 0 && (
            <Typography color='text.secondary' sx={{ textAlign: 'center', pt: 2 }}>
              No matches played yet in this game mode.
            </Typography>
          )}
        </List>
      )}

      <Box sx={{ display: 'flex', justifyContent: 'center' }}>
        <Pagination
          count={matchPageCount}
          page={matchPage}
          onChange={(_, v) => setMatchPage(v)}
          color='primary'
        />
      </Box>
    </Stack>
  )
}
