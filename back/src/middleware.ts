import type {Request, Response, NextFunction} from 'express' // next- function - следующий обработчик
import { config} from './config.js'
import { getSession } from './sessions.js'

export function auth(req: Request, res: Response, next: NextFunction){
    const sid = req.cookies?.[config.cookieName] //вместо sid - [config.cookieName]
    if(typeof sid !== 'string' && sid !== ''){
        res.locals.user = getSession(sid)
    }
    next()
}
export function currentUser(res: Response){
    return res.locals.user
}
export function requireAuth(req : Request, res : Response, next : NextFunction){
    if(!currentUser(res)){
        res.status(400).json({error : 'need to auth'})
        return
    }
    next()
}