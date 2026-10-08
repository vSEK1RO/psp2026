import { useContext, useEffect } from "react"
import { api, GlobCtx } from "../main"
import { useNavigate } from "react-router"

export default function LogoutPage() {
  const glob = useContext(GlobCtx)!
  glob.setUser(null)
  const navigate = useNavigate()

  useEffect(() => {
    async function _() {
      await api.post('/logout')
      navigate('/')
    }
    _()
  }, [])

  return <></>
}
