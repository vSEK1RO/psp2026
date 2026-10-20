import { BadRequestException } from '@nestjs/common';
import axios from 'axios';
import z from 'zod';

const implementedServices = ['google'];

const googleSchema = z.object({
  sub: z.string(),
  email: z.string(),
  name: z.string(),
  picture: z.string(),
});

export type UserInfo = z.infer<typeof googleSchema>

async function accessGoogle(code: string): Promise<UserInfo> {
  const info = await axios.get(
    'https://www.googleapis.com/oauth2/v3/userinfo',
    {
      headers: { Authorization: `Bearer ${code}` },
    },
  );

  const data = googleSchema.parse(info.data);

  return {
    sub: data.sub,
    email: data.email,
    name: data.name,
    picture: data.picture,
  }
}

export async function accessService(service: string, code: string): Promise<UserInfo> {
  if (!implementedServices.includes(service)) {
    throw new BadRequestException('service is not implemented');
  }

  switch (service) {
    case 'google':
    default: // aah typescript (try delete this line)
      return await accessGoogle(code);
  }
}
