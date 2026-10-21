#!/bin/bash -eu

if ! command -v openssl >/dev/null; then
  echo "install openssl"
  exit 1
fi

echo "DB_USER=u_psp2026
DB_PASSWORD=psp2026
DB_NAME=db_psp2026
JWT_SECRET=$(openssl rand -base64 32)" > .env
