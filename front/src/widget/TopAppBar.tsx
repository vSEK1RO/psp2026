import { AppBar, Container, MenuItem, Select, Toolbar, Typography, type SelectChangeEvent } from "@mui/material";
import { useContext } from "react";
import { gameNames, GlobCtx } from "../main";
import MiniProfile from "./MiniProfile";
import Row from "../component/Row";

export default function TopAppBar({ children }: any) {
  const globCtx = useContext(GlobCtx)!
  const gameComps = []

  for (let i = 0; i < gameNames.length; ++i) {
    gameComps.push(<MenuItem value={i}>{gameNames[i]}</MenuItem>)
  }

  function handleChange(e: SelectChangeEvent) {
    globCtx.setGame(e.target.value)
  }

  return <>
    <AppBar position='static' variant='outlined' sx={{ zIndex: 1000 }}>
      <Toolbar sx={{
        display: 'grid',
        gridTemplateColumns: '1fr auto 1fr',
        alignItems: 'center'
      }}>
        <Row>
          <Typography>1x1</Typography>
          <Select
            size='small'
            value={globCtx.game}
            onChange={handleChange}
          >
            {gameComps}
          </Select>
        </Row>
        <Container>
          {children}
        </Container>
        <Container sx={{ display: 'flex', justifyContent: 'end' }}>
          <MiniProfile />
        </Container>
      </Toolbar>
    </AppBar>
  </>
}
