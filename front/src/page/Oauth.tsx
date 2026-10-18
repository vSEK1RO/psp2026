import { useNavigate, useParams } from "react-router"
import { api, GlobCtx } from "../main"
import { useContext, useEffect, useState } from "react"
import Centainer from "../component/Centainer"
import { OauthRes, OauthReq } from '../dto'

export default function OauthPage() {
  const { service } = useParams()
  const [result, setResult] = useState<string>('Please wait a little bit...');
  const globCtx = useContext(GlobCtx)!
  const navigate = useNavigate()

  const params = new URLSearchParams(
    window.location.hash.slice(1),
  )

  let code = ''

  switch (service) {
    case 'google': code = params.get('access_token')!; break
    case 'yandex': code = params.get('access_token')!; break
    default: throw new Error(`oauth service unknown: ${service}`)
  }

  useEffect(() => {
    const req: OauthReq = { code }
    api.post<OauthRes>(`/auth/oauth/${service}`, req)
      .then(res => {
        globCtx.setUser(res.data.user)
        navigate('/')
      })
      .catch(e => setResult(e.message))
  }, [service])

  return <Centainer>{result}</Centainer>
}
