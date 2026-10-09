import { AccountCircle } from "@mui/icons-material"
import { Avatar, Button, Stack, Typography } from "@mui/material"
import { useContext } from "react"
import { GlobCtx } from "../main"
import { useNavigate } from "react-router"
import Row from "../component/Row"

export default function MiniProfile() {
  const navigate = useNavigate()
  const glob = useContext(GlobCtx)!

  return <>
    {glob.user === null ?
      <Button
        size='large'
        onClick={() => { navigate('/login') }}
        endIcon={<AccountCircle />}
      >
        login
      </Button>
      :
      <Button onClick={() => { navigate(`/user/${glob.user!.id}`) }}>
        <Row>
          <Stack sx={{ alignItems: 'end' }}>
            <Typography>{glob.user.name}</Typography>
            <Typography
              color='textSecondary'
              sx={{ fontSize: '0.75rem' }}
            >
              {glob.user.email}
            </Typography>
          </Stack>
          <Avatar src={glob.user.picture}></Avatar>
        </Row>
      </Button>
    }
  </>
}
