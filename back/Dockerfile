FROM node:26-alpine AS base
WORKDIR /usr/src/app
COPY package*.json ./

FROM base AS dev
RUN npm ci
COPY . .
CMD ["npm", "run", "start:dev"]

FROM base AS build
RUN npm ci
COPY . .
RUN npm run build
RUN npm ci --only=production && npm cache clean --force

FROM node:26-alpine AS prod
WORKDIR /usr/src/app
ENV NODE_ENV=production

USER node

COPY --from=build --chown=node:node /usr/src/app/node_modules ./node_modules
COPY --from=build --chown=node:node /usr/src/app/dist ./dist
COPY --from=build --chown=node:node /usr/src/app/package.json ./package.json

EXPOSE 3000
CMD ["node", "dist/main.js"]
