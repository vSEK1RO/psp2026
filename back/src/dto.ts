import z from 'zod'

export type OauthReq = z.infer<typeof OauthReq>
export const OauthReq = z.object({
  code: z.string()
})

export type Role = z.infer<typeof Role>
export const Role = z.enum(['user', 'admin'])

export type UserDTO = z.infer<typeof UserDTO>
export const UserDTO = z.object({
  email: z.string().nullable(), // null for other users if not admin
  name: z.string(),
  picture: z.string(),
  role: Role,
})

export type IdDTO = z.infer<typeof IdDTO>
export const IdDTO = z.object({ id: z.string() })

export type OauthRes = z.infer<typeof OauthRes>
export const OauthRes = z.object({
  user: UserDTO.or(IdDTO)
})
