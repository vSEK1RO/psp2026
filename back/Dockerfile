FROM node:26-alpine AS base
WORKDIR /usr/src/app
COPY package*.json ./

FROM base AS dev
RUN npm ci -v
COPY . .
CMD ["npm", "run", "dev"]

FROM node:26-alpine AS prod
WORKDIR /usr/src/app
ENV NODE_ENV=production

USER node

COPY --from=build --chown=node:node /usr/src/app/node_modules ./node_modules
COPY --from=build --chown=node:node /usr/src/app/dist ./dist
COPY --from=build --chown=node:node /usr/src/app/package.json ./package.json

EXPOSE 3000
CMD ["node", "dist/main.js"]
