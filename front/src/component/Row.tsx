import { Stack } from "@mui/material";

export default function Row({ children }: any) {
  return <>
    <Stack
      direction='row'
      sx={{ alignItems: 'center' }}
      spacing={1}
    >
      {children}
    </Stack>
  </>
}
