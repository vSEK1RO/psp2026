import { AppBar, Box, MenuItem, Select, Stack, Toolbar, Typography, type SelectChangeEvent } from "@mui/material";
import { useContext } from "react";
import { gameNames, GlobCtx } from "../main";
import MiniProfile from "./MiniProfile";

export default function TopAppBar({ children }: any) {
  const globCtx = useContext(GlobCtx)!
  const gameComps = []

  for (let i = 0; i < gameNames.length; ++i) {
    gameComps.push(<MenuItem key={i} value={i}>{gameNames[i]}</MenuItem>)
  }

  function handleChange(e: SelectChangeEvent) {
    globCtx.setGame(e.target.value)
  }

  return <>
    <AppBar position='static' variant='outlined' sx={{ zIndex: 1000, width: '100%' }}>
      <Toolbar
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 1,
          minWidth: 0,
          px: { xs: 1.5, sm: 3 },
        }}
      >
        <Stack
          direction='row'
          spacing={1}
          sx={{ alignItems: 'center', minWidth: 0, flexShrink: 0 }}
        >
          <Typography sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>1x1</Typography>
          <Select
            size='small'
            value={globCtx.game}
            onChange={handleChange}
            sx={{
              minWidth: { xs: 96, sm: 150 },
              maxWidth: { xs: 130, sm: 210 },
              fontSize: { xs: '0.8rem', sm: '0.875rem' },
              '& .MuiSelect-select': {
                py: { xs: 0.5, sm: 0.75 },
                pl: { xs: 1, sm: 1.5 },
                pr: { xs: 2.5, sm: 3.5 },
              },
            }}
          >
            {gameComps}
          </Select>
        </Stack>

        {!globCtx.isMobile && (
          <Box sx={{ flex: 1, display: 'flex', justifyContent: 'center', minWidth: 0, overflow: 'hidden' }}>
            {children}
          </Box>
        )}

        <Box sx={{ display: 'flex', justifyContent: 'flex-end', minWidth: 0, overflow: 'hidden' }}>
          <MiniProfile />
        </Box>
      </Toolbar>
    </AppBar>
  </>
}
