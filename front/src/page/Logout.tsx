import { useContext, useEffect } from "react"
import { api, GlobCtx } from "../main"
import { useNavigate } from "react-router"
import { gameSocket } from "../game/ws"

export default function LogoutPage() {
  const glob = useContext(GlobCtx)!
  const navigate = useNavigate()

  useEffect(() => {
    gameSocket.close()
    api.post('/auth/logout')
      .finally(() => {
        navigate('/')
        glob.setUser(null)
      })
  }, [])

  return <></>
}
