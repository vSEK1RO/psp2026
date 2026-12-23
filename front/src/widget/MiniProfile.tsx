import { AccountCircle } from "@mui/icons-material"
import { Avatar, Box, Button, Stack, Typography } from "@mui/material"
import { useContext } from "react"
import { GlobCtx } from "../main"
import { useNavigate } from "react-router"

export default function MiniProfile() {
  const navigate = useNavigate()
  const glob = useContext(GlobCtx)!

  return <>
    {glob.user === null ?
      <Button
        size='large'
        onClick={() => { navigate('/login') }}
        endIcon={<AccountCircle />}
        sx={{ whiteSpace: 'nowrap', minWidth: 0, px: { xs: 1, sm: 2 } }}
      >
        login
      </Button>
      :
      <Button
        onClick={() => { navigate(`/user/${glob.user!.id}`) }}
        sx={{ minWidth: 0, maxWidth: '100%', px: { xs: 0.5, sm: 1.5 }, py: 0.5 }}
      >
        <Stack
          direction='row'
          spacing={1}
          sx={{ alignItems: 'center', minWidth: 0, maxWidth: '100%' }}
        >
          <Box sx={{ minWidth: 0, textAlign: 'right', display: { xs: 'none', sm: 'block' } }}>
            <Typography noWrap sx={{ fontSize: '0.9rem', lineHeight: 1.2 }}>
              {glob.user.name}
            </Typography>
            <Typography
              color='textSecondary'
              noWrap
              sx={{ fontSize: '0.72rem', lineHeight: 1.2 }}
            >
              {glob.user.email}
            </Typography>
          </Box>
          <Avatar
            src={glob.user.picture}
            sx={{ width: { xs: 32, sm: 40 }, height: { xs: 32, sm: 40 } }}
          />
        </Stack>
      </Button>
    }
  </>
}
