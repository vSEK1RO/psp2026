import z from 'zod';

export type OauthReq = z.infer<typeof OauthReq>;
export const OauthReq = z.object({
  code: z.string(),
});

export type IdDTO = z.infer<typeof IdDTO>
export const IdDTO = z.number()

export type UserDTO = z.infer<typeof UserDTO>;
export const UserDTO = z.object({
  id: IdDTO,
  email: z.string().nullable(), // null for other users if not admin
  name: z.string(),
  picture: z.string(),
  role: z.enum(['user', 'admin']),
  hiddenBy: IdDTO.nullable(),
});

export type OauthRes = z.infer<typeof OauthRes>;
export const OauthRes = z.object({
  user: UserDTO,
});
