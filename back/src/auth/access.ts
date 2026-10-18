import { BadRequestException } from "@nestjs/common"
import axios from "axios"
import z from "zod"
import { UserDTO } from "../dto.js"

const implementedServices = ['google']

const googleSchema = z.object({
  sub: z.string(),
  email: z.string(),
  name: z.string(),
  picture: z.string(),
})

async function accessGoogle(code: string): Promise<UserDTO> {
  const info = await axios.get('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${code}` }
  })

  const data = googleSchema.parse(info.data)

  return {
    email: data.email,
    name: data.name,
    picture: data.picture,
    role: 'user',
  }
}

export async function accessService(service: string, code: string) {

  if (!implementedServices.includes(service)) {
    throw new BadRequestException('service is not implemented')
  }

  switch (service) {
    case 'google': return await accessGoogle(code)
  }
}
