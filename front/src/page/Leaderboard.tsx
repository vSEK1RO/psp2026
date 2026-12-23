import {
  Avatar,
  Box,
  CircularProgress,
  Chip,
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
import { useCallback, useContext, useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { api, gameModeOf, gameNames, GlobCtx } from '../main'
import type { UserShort } from '../api'

const PAGE_SIZE = 20

export default function LeaderboardPage() {
  const globCtx = useContext(GlobCtx)!
  const navigate = useNavigate()

  const [name, setName] = useState('')
  const [eloMax, setEloMax] = useState('')
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [users, setUsers] = useState<UserShort[]>([])
  const [loading, setLoading] = useState(false)

  const load = useCallback((p = page) => {
    setLoading(true)
    const params: Record<string, string> = {
      gamemode: gameModeOf(globCtx.game),
      pagination: String(p),
    }
    if (name.trim()) params.name = name.trim()
    if (eloMax.trim()) params['elo-max'] = eloMax.trim()

    api
      .get<{ users: UserShort[]; total: number }>('/user', { params })
      .then(r => {
        setUsers(r.data.users)
        setTotal(r.data.total)
      })
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [page, name, eloMax, globCtx.game])

  useEffect(() => {
    load(page)
  }, [load, page])

  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <Stack spacing={2} sx={{ px: 2, pt: 2, pb: 10 }}>
      <Typography variant='h5'>Leaderboard — {gameNames[Number(globCtx.game)]}</Typography>

      <Stack direction='row' spacing={2} sx={{ flexWrap: 'wrap', gap: 1 }}>
        <TextField
          size='small'
          label='Search by name'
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
          label='Max ELO'
          type='number'
          value={eloMax}
          onChange={e => { setEloMax(e.target.value); setPage(1) }}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position='start'><EmojiEvents fontSize='small' /></InputAdornment>
              ),
            },
          }}
          sx={{ width: 140 }}
        />
      </Stack>

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', pt: 4 }}>
          <CircularProgress />
        </Box>
      ) : (
        <List disablePadding>
          {users.map((u, idx) => (
            <Box key={u.id}>
              <ListItem disablePadding>
                <ListItemButton onClick={() => navigate(`/user/${u.id}`)}>
                  <Typography sx={{ minWidth: 32, color: 'text.secondary', mr: 1 }}>
                    {(page - 1) * PAGE_SIZE + idx + 1}.
                  </Typography>
                  <ListItemAvatar>
                    <Avatar src={u.picture} alt={u.name} />
                  </ListItemAvatar>
                  <ListItemText
                    primary={u.name}
                    secondary={u.hidden ? 'Profile hidden' : `${u.wins}W / ${u.losses}L`}
                  />
                  {u.elo !== null && (
                    <Chip
                      icon={<EmojiEvents />}
                      label={u.elo}
                      size='small'
                      color='primary'
                      variant='outlined'
                    />
                  )}
                </ListItemButton>
              </ListItem>
              <Divider component='li' />
            </Box>
          ))}
          {users.length === 0 && (
            <Typography color='text.secondary' sx={{ textAlign: 'center', pt: 4 }}>
              No players found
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
    </Stack>
  )
}
