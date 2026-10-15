import express from 'express'
import { config } from './config.js'
import {api } from './router.js'
import cookieParser from 'cookie-parser';
//import OidcHandler from './oidc/'
const app = express();

// app.get('/', (req, res) => {
//     res.status(200).json('Server to client')
// })
// app.get('/users', (req, res) => {
//     res.status(200).json('Server to client2')
// })
//app.use('/oidc', OidcHandler)
app.use(express.json())
app.use(cookieParser())
app.use('/api', api)
app.listen(config.port, () => console.log('Server running on port' + config.port));