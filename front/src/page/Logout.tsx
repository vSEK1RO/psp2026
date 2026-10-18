import { useContext, useEffect } from "react"
import { api, GlobCtx } from "../main"
import { useNavigate } from "react-router"

export default function LogoutPage() {
  const glob = useContext(GlobCtx)!
  glob.setUser(null)
  const navigate = useNavigate()

  useEffect(() => {
    api.post('/auth/logout')
      .finally(() => navigate('/'))
  }, [])

  return <></>
}
