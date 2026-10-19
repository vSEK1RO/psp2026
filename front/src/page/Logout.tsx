import { useContext, useEffect } from "react"
import { api, GlobCtx } from "../main"
import { useNavigate } from "react-router"

export default function LogoutPage() {
  const glob = useContext(GlobCtx)!
  const navigate = useNavigate()

  useEffect(() => {
    api.post('/auth/logout')
      .finally(() => {
        navigate('/')
        glob.setUser(null)
      })
  }, [])

  return <></>
}
