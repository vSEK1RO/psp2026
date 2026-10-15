import {CookieOptions, Router} from 'express'
export const authRouter = Router()
import { addSession,removeSession , type User } from '../sessions.js'
import {config} from '../config.js'
const cookieOptions : CookieOptions ={
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
}
const sessionMaxAge = 7 * 24 * 3600 * 1000

const testUsr: User = {
    id : 1, email: 'test@', name : 'test', picture : '',
     given_name:'Test', family_name:'Usr', role : 'user',
}

authRouter.post('/oauth/:service', (req, res) => {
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
    const sid = addSession(testUsr)
res.cookie(config.cookieName, sid, { ...cookieOptions, maxAge: sessionMaxAge   })
    res.json({user : testUsr}) 
})
// :service - google/yandex