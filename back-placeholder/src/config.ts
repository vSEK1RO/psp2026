export const config = {
    port : process.env.PORT ? Number(process.env.PORT) : 3000,
    issuer: process.env.issuer ?? 'http://localhost:3000',
    cookieKeys: (process.env.COOKIE_KEYS ?? 'dev_key').split(':'),
    cookieName: 'sid',
}