FROM node:20-alpine AS development-dependencies-env
RUN apk add --no-cache libc6-compat python3 make g++
COPY . /app
WORKDIR /app
RUN npm ci --legacy-peer-deps

FROM node:20-alpine AS production-dependencies-env
RUN apk add --no-cache libc6-compat python3 make g++
COPY ./package.json package-lock.json /app/
WORKDIR /app
RUN npm pkg delete scripts.prepare && npm ci --omit=dev --legacy-peer-deps

FROM node:20-alpine AS build-env
RUN apk add --no-cache libc6-compat
COPY . /app/
COPY --from=development-dependencies-env /app/node_modules /app/node_modules
WORKDIR /app
RUN npm run build

FROM node:20-alpine
RUN apk add --no-cache libc6-compat
WORKDIR /app
COPY --chown=node:node ./package.json package-lock.json /app/
COPY --chown=node:node --from=production-dependencies-env /app/node_modules /app/node_modules
COPY --chown=node:node --from=build-env /app/build /app/build
COPY --chown=node:node --from=build-env /app/server.js /app/server.js
USER node
CMD ["npm", "run", "start"]