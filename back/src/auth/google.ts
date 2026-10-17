import { config } from '../config.js'
import axios from 'axios'
export type GoogleProfile = {
    sub: string
    email: string
    email_verified: boolean
    name: string
    picture: string
    given_name: string
    family_name: string
}
export async function verifyToken(accessToken: string): Promise<GoogleProfile>{
    const info = await axios.get('https://oauth2.googleapis.com/tokeninfo', {
        params:{access_token: accessToken}, timeout: 5000
    })
    if (info.data.aud !== config.googleClientId) {
        throw new Error('token issued for another client')
    }
    const res = await axios.get<GoogleProfile>('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${accessToken}` },
        timeout: 5000,
    })
    if (!res.data.email_verified) {
        throw new Error('email not verified')
    }
    return res.data
}