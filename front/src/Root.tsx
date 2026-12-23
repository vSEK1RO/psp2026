import { useContext } from "react";
import { Outlet, useLocation, useNavigate } from "react-router";
import { GlobCtx } from "./main";
import { BottomNavigation, BottomNavigationAction, Paper, Stack } from "@mui/material";
import { Link as LinkIcon, AddCircle, Leaderboard } from "@mui/icons-material";
import TopAppBar from "./widget/TopAppBar";

function Nav() {
  const navigate = useNavigate()
  const location = useLocation()

  function handleChange(_: any, value: string) {
    navigate(value)
  }

  return <BottomNavigation
    showLabels
    value={location.pathname}
    onChange={handleChange}
    sx={{
      width: '100%',
      overflow: 'hidden',
      '& .MuiBottomNavigationAction-root': {
        minWidth: 0,
        px: 0.5,
      },
      '& .MuiBottomNavigationAction-label': {
        fontSize: { xs: '0.68rem', sm: '0.75rem' },
        whiteSpace: 'nowrap',
      },
    }}
  >
    <BottomNavigationAction value='/user' label="Leaderboard" icon={<Leaderboard />} />
    <BottomNavigationAction value='/' label="New match" icon={<AddCircle />} />
    <BottomNavigationAction value='/match' label="Sessions" icon={<LinkIcon />} />
  </BottomNavigation>
}

export default function Root() {
  const globCtx = useContext(GlobCtx)!

  return <Stack sx={{ width: '100%', minWidth: 0, overflowX: 'clip' }}>
    <TopAppBar>
      {!globCtx.isMobile && <Nav />}
    </TopAppBar>
    <Outlet />
    {globCtx.isMobile &&
      <Paper
        variant='outlined'
        sx={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          width: '100%',
          maxWidth: '100vw',
          boxSizing: 'border-box',
          pb: 'env(safe-area-inset-bottom)',
          overflow: 'hidden',
          zIndex: theme => theme.zIndex.appBar,
        }}
      >
        <Nav />
      </Paper>}
  </Stack>
}
