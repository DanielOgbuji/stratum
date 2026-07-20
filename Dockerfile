FROM node:20-slim AS development-dependencies-env
RUN apt-get update && apt-get install -y python3 make g++ && rm -rf /var/lib/apt/lists/*
COPY . /app
WORKDIR /app
RUN npm ci --legacy-peer-deps

FROM node:20-slim AS production-dependencies-env
RUN apt-get update && apt-get install -y python3 make g++ && rm -rf /var/lib/apt/lists/*
COPY ./package.json package-lock.json /app/
WORKDIR /app
RUN npm pkg delete scripts.prepare && npm ci --omit=dev --legacy-peer-deps

FROM node:20-slim AS build-env
COPY . /app/
COPY --from=development-dependencies-env /app/node_modules /app/node_modules
WORKDIR /app
RUN npm run build

FROM node:20-slim
RUN apt-get update && apt-get install -y curl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --chown=node:node ./package.json package-lock.json /app/
COPY --chown=node:node --from=production-dependencies-env /app/node_modules /app/node_modules
COPY --chown=node:node --from=build-env /app/build /app/build
COPY --chown=node:node --from=build-env /app/server.js /app/server.js
USER node
CMD ["npm", "run", "start"]