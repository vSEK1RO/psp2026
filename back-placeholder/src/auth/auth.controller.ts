import {CookieOptions, Router} from 'express'
export const authRouter = Router()
import { addSession,removeSession , type User } from '../sessions.js'
import {config} from '../config.js'
import { verifyToken } from './google.js'
const cookieOptions : CookieOptions ={
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
}
const sessionMaxAge = 7 * 24 * 3600 * 1000



authRouter.post('/oauth/:service', async (req, res) => {
    const service = req.params.service
    const code = req.body?.code //иначе ошибка сервера без проверки
    if (!(service == 'google' || service == 'yandex')){
        res.status(400).json({error : 'bad service'})
        return
    }
    if(typeof code !== 'string' || code == ''){
        res.status(400).json({error : 'bad code'})
        return
    }
    const g = await verifyToken(code)
    const testUsr: User = {
    id : 1, email: g.email, name: g.name, picture: g.picture,
            given_name: g.given_name, family_name: g.family_name,
            role: 'user',
}
    const sid = addSession(testUsr)
res.cookie(config.cookieName, sid, { ...cookieOptions, maxAge: sessionMaxAge   })
    res.json({user : testUsr}) 
})
// :service - google/yandex