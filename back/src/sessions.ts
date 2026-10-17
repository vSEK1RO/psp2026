import {randomBytes} from 'node:crypto'

export type User = {
    id : number,
    email : string,
    name : string,
    picture : string, 
    given_name : string,
    family_name : string,
    role : 'user' | 'admin'
}

const sessions = new Map<string, User>()
export function addSession(user : User){
    const id = randomBytes(32).toString('hex')
    sessions.set(id,user )
    return id
}
export function getSession(id : string){
    return sessions.get(id)
}
export function removeSession(id : string){
    sessions.delete(id)
}