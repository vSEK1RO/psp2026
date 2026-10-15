import {Router} from 'express'
export const authRouter = Router()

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
    res.json({
        user: {
            id : 1,
            img : 'http://paint.ru/abob'
        }
    })
})
// :service - google/yandex