import { BadRequestException } from '@nestjs/common';
import axios from 'axios';
import z from 'zod';

const implementedServices = ['google', 'yandex'];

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
const yandexSchema = z.object({
  id: z.string(),
  display_name: z.string(),
  default_email: z.string(),
  default_avatar_id: z.string().optional(),
});

async function accessYandex(code: string): Promise<UserInfo> {
  const info = await axios.get('https://login.yandex.ru/info', {
    headers: { Authorization: `OAuth ${code}` },
  });

  const data = yandexSchema.parse(info.data);

  return {
    sub: data.id,
    email: data.default_email,
    name: data.display_name,
    picture: data.default_avatar_id
      ? `https://avatars.yandex.net/get-yapic/${data.default_avatar_id}/islands-200`
      : '',
  };
}

export async function accessService(
  service: string,
  code: string,
): Promise<UserInfo> {
  if (!implementedServices.includes(service)) {
    throw new BadRequestException('service is not implemented');
  }

  switch (service) {
    case 'google':
      return await accessGoogle(code);
    case 'yandex':
      return await accessYandex(code);
    default:
      throw new BadRequestException('service is not implemented');
  }
}