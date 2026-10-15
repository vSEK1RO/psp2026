import express from 'express'
import {authRouter} from './auth/auth.controller.js'
export const api = express.Router()
api.use(authRouter)
api.get('/health', (req, res) => {res.json({ok : true})})
// api.get('/echo', (req, res) => {res.json({body : req.body , cookies : req.cookies})})