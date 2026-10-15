import express from 'express'
import {authRouter} from './auth/auth.controller.js'
import {auth} from './middleware.js'
export const api = express.Router()
api.use(auth)
api.use(authRouter)
api.get('/health', (req, res) => {res.json({ok : true})})
// api.get('/echo', (req, res) => {res.json({body : req.body , cookies : req.cookies})})