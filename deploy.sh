#!/usr/bin/env bash
#
# deploy.sh — развёртывание psp2026 на Ubuntu 24.04 LTS.
#
# Что делает скрипт:
#   1. Устанавливает Node.js, docker.io, docker compose v2 и Caddy.
#   2. Клонирует/обновляет https://github.com/vSEK1RO/psp2026 в /opt/psp2026.
#   3. Создаёт back/.env и front/.env, собирает frontend.
#   4. Поднимает PostgreSQL и API через docker compose (порты только на localhost).
#   5. Создаёт systemd-сервис psp2026.service для автозапуска.
#   6. Настраивает Caddy reverse proxy для https://borda.psp.dozen.mephi.ru:
#      статика frontend + проксирование /api (включая WebSocket /api/game).
#
# Запуск (от root):
#   sudo bash deploy.sh
#
# Переопределяемые переменные окружения:
#   DOMAIN=borda.psp.dozen.mephi.ru
#   REPO_URL=https://github.com/vSEK1RO/psp2026.git
#   APP_DIR=/opt/psp2026
#   BRANCH=main
#   NODE_MAJOR=24
#

set -Eeuo pipefail

DOMAIN="${DOMAIN:-borda.psp.dozen.mephi.ru}"
REPO_URL="${REPO_URL:-https://github.com/vSEK1RO/psp2026.git}"
APP_DIR="${APP_DIR:-/opt/psp2026}"
BRANCH="${BRANCH:-main}"
NODE_MAJOR="${NODE_MAJOR:-24}"
SERVICE_NAME="psp2026"
CADDYFILE="/etc/caddy/Caddyfile"
SYSTEMD_UNIT="/etc/systemd/system/${SERVICE_NAME}.service"

export DEBIAN_FRONTEND=noninteractive

log()  { printf '\n\033[1;34m[deploy]\033[0m %s\n' "$*"; }
warn() { printf '\n\033[1;33m[deploy][warn]\033[0m %s\n' "$*"; }
die()  { printf '\n\033[1;31m[deploy][error]\033[0m %s\n' "$*" >&2; exit 1; }

trap 'die "Команда завершилась с ошибкой на строке $LINENO"' ERR

[ "$(id -u)" -eq 0 ] || die "Запустите скрипт от root: sudo bash $0"

if [ -r /etc/os-release ]; then
  # shellcheck disable=SC1091
  . /etc/os-release
  if [ "${ID:-}" != "ubuntu" ] || [ "${VERSION_ID:-}" != "24.04" ]; then
    warn "Скрипт рассчитан на Ubuntu 24.04 LTS, обнаружено: ${PRETTY_NAME:-unknown}. Продолжаем."
  fi
fi

# ---------------------------------------------------------------------------
# 1. Базовые пакеты, Node.js, Docker, Caddy
# ---------------------------------------------------------------------------
log "Установка базовых пакетов"
apt-get update
apt-get install -y ca-certificates curl gnupg git openssl software-properties-common
add-apt-repository -y universe >/dev/null 2>&1 || true
apt-get update

log "Установка Node.js ${NODE_MAJOR}.x (NodeSource)"
need_node=1
if command -v node >/dev/null 2>&1; then
  current_node_major="$(node -p "process.versions.node.split('.')[0]" 2>/dev/null || echo 0)"
  if [ "${current_node_major}" -ge "${NODE_MAJOR}" ] && command -v npm >/dev/null 2>&1; then
    need_node=0
  fi
fi
if [ "${need_node}" -eq 1 ]; then
  curl -fsSL "https://deb.nodesource.com/setup_${NODE_MAJOR}.x" | bash -
  apt-get install -y nodejs
fi
log "Node.js: $(node -v), npm: $(npm -v)"

log "Установка docker.io и docker compose v2"
apt-get install -y docker.io docker-compose-v2 caddy
systemctl enable --now docker

if [ -n "${SUDO_USER:-}" ] && [ "${SUDO_USER}" != "root" ] && id "${SUDO_USER}" >/dev/null 2>&1; then
  usermod -aG docker "${SUDO_USER}" || true
  log "Пользователь ${SUDO_USER} добавлен в группу docker (нужен повторный вход)"
fi

docker --version
docker compose version

# ---------------------------------------------------------------------------
# 2. Получение исходников
# ---------------------------------------------------------------------------
log "Получение исходников из ${REPO_URL} (ветка ${BRANCH})"
if [ -d "${APP_DIR}/.git" ]; then
  git -C "${APP_DIR}" remote set-url origin "${REPO_URL}"
  git -C "${APP_DIR}" fetch --prune origin
  git -C "${APP_DIR}" checkout "${BRANCH}"
  # Приводим рабочую копию к актуальному состоянию удалённой ветки.
  # Неотслеживаемые .env и docker-compose.override.yml сохраняются.
  git -C "${APP_DIR}" reset --hard "origin/${BRANCH}"
else
  mkdir -p "$(dirname "${APP_DIR}")"
  git clone --branch "${BRANCH}" --depth 1 "${REPO_URL}" "${APP_DIR}"
fi
[ -f "${APP_DIR}/back/docker-compose.yml" ] || die "Не найден ${APP_DIR}/back/docker-compose.yml"
[ -f "${APP_DIR}/front/package.json" ] || die "Не найден ${APP_DIR}/front/package.json"

# ---------------------------------------------------------------------------
# 3. Настройка окружения
# ---------------------------------------------------------------------------
log "Настройка backend/.env"
BACK_ENV="${APP_DIR}/back/.env"
if [ ! -f "${BACK_ENV}" ]; then
  umask 077
  DB_PASSWORD="$(openssl rand -hex 16)"
  JWT_SECRET="$(openssl rand -hex 32)"
  cat > "${BACK_ENV}" <<EOF
DB_USER=u_psp2026
DB_PASSWORD=${DB_PASSWORD}
DB_NAME=db_psp2026
JWT_SECRET=${JWT_SECRET}
EOF
  chmod 600 "${BACK_ENV}"
  log "Создан ${BACK_ENV} со случайными DB_PASSWORD и JWT_SECRET"
else
  chmod 600 "${BACK_ENV}"
  log "Существующий ${BACK_ENV} сохранён"
fi

# Проверяем обязательные ключи; отсутствующие добавляем со случайными значениями.
ensure_env_key() {
  local key="$1" value="$2"
  if ! grep -q "^${key}=" "${BACK_ENV}"; then
    printf '%s=%s\n' "${key}" "${value}" >> "${BACK_ENV}"
    log "В ${BACK_ENV} добавлен отсутствующий ключ ${key}"
  fi
}
ensure_env_key "DB_USER" "u_psp2026"
ensure_env_key "DB_PASSWORD" "$(openssl rand -hex 16)"
ensure_env_key "DB_NAME" "db_psp2026"
ensure_env_key "JWT_SECRET" "$(openssl rand -hex 32)"
chmod 600 "${BACK_ENV}"

# NODE_ENV=production отключил бы synchronize и включил Secure-cookie;
# в текущей версии миграций нет, поэтому backend работает в dev-режиме.
if grep -q '^NODE_ENV=' "${BACK_ENV}"; then
  if grep -q '^NODE_ENV=production' "${BACK_ENV}"; then
    warn "В ${BACK_ENV} задан NODE_ENV=production, но миграции в проекте не настроены — API может не создать таблицы. Удалите/измените NODE_ENV."
  fi
fi

log "Настройка frontend/.env"
cat > "${APP_DIR}/front/.env" <<EOF
VITE_ORIGIN=https://${DOMAIN}
EOF

# ---------------------------------------------------------------------------
# 4. Сборка frontend
# ---------------------------------------------------------------------------
log "Сборка frontend (npm ci && npm run build)"
(
  cd "${APP_DIR}/front"
  npm ci --include=dev --no-audit --no-fund
  if [ ! -d "${APP_DIR}/front/node_modules/zod" ]; then
    warn "zod не установился через npm ci — устанавливаю явно"
    npm install --no-save --include=dev zod
  fi
  [ -d "${APP_DIR}/front/node_modules/zod" ] || die "В ${APP_DIR}/front/node_modules отсутствует zod, сборка невозможна"

  # front/src/dto.ts — симлинк на back/src/dto.ts, который импортирует zod.
  # Резолвер идёт по реальному пути back/src и ищет back/node_modules/zod,
  # а на сервере node_modules backend нет (они только в контейнере).
  # На время сборки подставляем туда zod из front/node_modules.
  BACK_NM="${APP_DIR}/back/node_modules"
  ZOD_LINK="${BACK_NM}/zod"
  cleanup_zod=0
  created_back_nm=0
  if [ ! -d "${ZOD_LINK}" ]; then
    if [ -L "${BACK_NM}" ] && [ ! -e "${BACK_NM}" ]; then
      rm -f "${BACK_NM}"
    fi
    if [ ! -e "${BACK_NM}" ]; then
      mkdir -p "${BACK_NM}"
      created_back_nm=1
    elif [ ! -d "${BACK_NM}" ]; then
      printf 'Путь %s существует и не является каталогом — удалите его и повторите запуск.\n' "${BACK_NM}" >&2
      exit 1
    fi
    ln -s ../../front/node_modules/zod "${ZOD_LINK}"
    cleanup_zod=1
    trap 'rm -f "${ZOD_LINK}"; [ "${created_back_nm}" = 1 ] && rmdir "${BACK_NM}" 2>/dev/null || true' EXIT
  fi
  npm run build
)
[ -f "${APP_DIR}/front/dist/index.html" ] || die "Сборка frontend не создала ${APP_DIR}/front/dist/index.html"
chmod -R a+rX "${APP_DIR}/front/dist"
chmod a+x "${APP_DIR}" "${APP_DIR}/front" 2>/dev/null || true

# ---------------------------------------------------------------------------
# 5. Запуск backend + PostgreSQL через docker compose
# ---------------------------------------------------------------------------
log "Подготовка docker compose override (порты только на 127.0.0.1)"
OVERRIDE="${APP_DIR}/back/docker-compose.override.yml"
cat > "${OVERRIDE}" <<'EOF'
# Сгенерировано deploy.sh: API и PostgreSQL доступны только локально,
# наружу публикуется только Caddy (порты 80/443).
services:
  api:
    ports: !override
      - "127.0.0.1:3000:3000"
    # Страховка: если node_modules в образе/томе оказался пустым,
    # ставим dev-зависимости (включая @nestjs/cli) перед запуском.
    command:
      - sh
      - -c
      - |
        if [ ! -x node_modules/.bin/nest ]; then
          npm install --include=dev --no-audit --no-fund
        fi
        exec npm run dev
  postgres:
    ports: !override
      - "127.0.0.1:5432:5432"
EOF

cd "${APP_DIR}/back"

# Хостовый node_modules не нужен (зависимости API работают в контейнере) и
# мешает сборке: COPY . . в Dockerfile перезаписал бы им node_modules образа,
# а пустой/битый каталог ломает запуск (nest: not found).
rm -rf "${APP_DIR}/back/node_modules"

# Исключаем из контекста сборки артефакты и секреты.
cat > "${APP_DIR}/back/.dockerignore" <<'EOF'
node_modules
dist
*.tsbuildinfo
.env
.git
EOF

if ! docker compose config -q >/dev/null 2>&1; then
  warn "docker compose не поддерживает тег !override или конфигурация некорректна — удаляю override и продолжаю без ограничения портов."
  rm -f "${OVERRIDE}"
  docker compose config -q
fi

log "Сборка образа API без кэша (docker compose build --no-cache api)"
docker compose build --no-cache api

log "Запуск контейнеров"
# --renew-anon-volumes: пересоздать анонимный том node_modules из свежего образа,
# --force-recreate: не переиспользовать старый контейнер с пустым томом.
docker compose up -d --no-build --remove-orphans --force-recreate --renew-anon-volumes

log "Ожидание готовности API на http://127.0.0.1:3000 ..."
api_ready=0
for _ in $(seq 1 60); do
  if curl --noproxy '*' -fsS --max-time 5 \
      "http://127.0.0.1:3000/api/match?gamemode=draughts" >/dev/null 2>&1; then
    api_ready=1
    break
  fi
  sleep 2
done
if [ "${api_ready}" -ne 1 ]; then
  warn "API не ответил за 120 секунд. Диагностика:"
  docker compose ps -a || true
  printf '\n--- docker compose logs api ---\n'
  docker compose logs --tail=100 api || true
  printf '\n--- docker compose logs postgres ---\n'
  docker compose logs --tail=50 postgres || true
  printf '\n--- curl /api/match ---\n'
  curl --noproxy '*' -i --max-time 5 \
    "http://127.0.0.1:3000/api/match?gamemode=draughts" || true
  die "API не ответил за отведённое время"
fi
log "API доступен"

# ---------------------------------------------------------------------------
# 6. systemd-сервис автозапуска
# ---------------------------------------------------------------------------
log "Создание systemd-сервиса ${SERVICE_NAME}.service"
cat > "${SYSTEMD_UNIT}" <<EOF
[Unit]
Description=psp2026 web platform (Docker Compose: API + PostgreSQL)
Requires=docker.service
After=docker.service network-online.target
Wants=network-online.target

[Service]
Type=oneshot
RemainAfterExit=yes
WorkingDirectory=${APP_DIR}/back
ExecStart=/usr/bin/docker compose up -d --remove-orphans
ExecStop=/usr/bin/docker compose down
ExecReload=/usr/bin/docker compose up -d --build --remove-orphans
TimeoutStartSec=600
TimeoutStopSec=120

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable --now "${SERVICE_NAME}.service"
systemctl is-enabled "${SERVICE_NAME}.service"

# ---------------------------------------------------------------------------
# 7. Caddy reverse proxy
# ---------------------------------------------------------------------------
log "Настройка Caddy для https://${DOMAIN}"
if [ -f "${CADDYFILE}" ] && ! grep -q "Managed by psp2026 deploy.sh" "${CADDYFILE}"; then
  backup="${CADDYFILE}.bak.$(date +%Y%m%d_%H%M%S)"
  cp -a "${CADDYFILE}" "${backup}"
  warn "Прежний ${CADDYFILE} сохранён как ${backup}"
fi

cat > "${CADDYFILE}" <<EOF
# Managed by psp2026 deploy.sh
${DOMAIN} {
    encode zstd gzip

    # API и WebSocket (/api/game); путь /api сохраняется
    handle /api/* {
        reverse_proxy 127.0.0.1:3000
    }

    # SPA frontend
    handle {
        root * ${APP_DIR}/front/dist
        try_files {path} /index.html
        file_server
    }
}
EOF

caddy validate --config "${CADDYFILE}" --adapter caddyfile
systemctl enable --now caddy
systemctl reload caddy || systemctl restart caddy
systemctl is-enabled caddy

# Открываем HTTP/HTTPS в UFW, если он активен (SSH-порт не трогаем).
if command -v ufw >/dev/null 2>&1 && ufw status 2>/dev/null | grep -q "Status: active"; then
  ufw allow 80/tcp || true
  ufw allow 443/tcp || true
  log "В UFW разрешены порты 80/tcp и 443/tcp"
fi

# ---------------------------------------------------------------------------
# 8. Итог
# ---------------------------------------------------------------------------
log "Развёртывание завершено"
cat <<EOF

Проверьте:
  - DNS A/AAAA записи ${DOMAIN} должны указывать на этот сервер;
  - порты 80 и 443 должны быть открыты (Caddy выпустит TLS-сертификат автоматически);
  - в Google/Yandex OAuth добавьте redirect URI:
      https://${DOMAIN}/oauth/google
      https://${DOMAIN}/oauth/yandex
  - приложение: https://${DOMAIN}
  - Swagger API (локально): http://127.0.0.1:3000/swagger

Полезные команды:
  systemctl status ${SERVICE_NAME} caddy
  systemctl restart ${SERVICE_NAME}
  docker compose -f ${APP_DIR}/back/docker-compose.yml ps
  docker compose -f ${APP_DIR}/back/docker-compose.yml logs -f api
  journalctl -u ${SERVICE_NAME} -n 100 --no-pager
  cat ${BACK_ENV}   # секреты (доступ только root)

Файлы:
  исходники: ${APP_DIR}
  backend .env: ${BACK_ENV}
  frontend dist: ${APP_DIR}/front/dist
  Caddyfile: ${CADDYFILE}
  systemd unit: ${SYSTEMD_UNIT}
EOF
