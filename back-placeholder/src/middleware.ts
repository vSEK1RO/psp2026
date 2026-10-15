import type {Request, Response, NextFunction} from 'express' // next- function - следующий обработчик
import { config} from './config.js'

export function auth(req: Request, res: Response, next: NextFunction){
    const sid = req.cookies?.[config.cookieName] //вместо sid - [config.cookieName]
}