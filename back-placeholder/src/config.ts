export const config = {
    port : process.env.PORT ? Number(process.env.PORT) : 3000,
    cookieName: 'sid',
    googleClientId: process.env.GOOGLE_CLIENT_ID ?? '',
}