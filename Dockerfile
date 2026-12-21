FROM node:26.15.1-alpine3.24@sha256:dd6f241b9c59c6b93629e3b597f4581a834bce342b9834a68cd6cb264abe113f AS dependencies
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# Build stage
FROM dependencies AS build
COPY . .
RUN npm run build

# Production dependencies stage
FROM dependencies AS production-dependencies
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force

# Development stage
FROM dependencies AS development
COPY . .
ENV NODE_ENV=development
ENV HOST=0.0.0.0
ENV PORT=4321
EXPOSE 4321
CMD ["npm", "run", "dev"]

# Production stage
FROM node:26.15.1-alpine3.24@sha256:dd6f241b9c59c6b93629e3b597f4581a834bce342b9834a68cd6cb264abe113f AS production
WORKDIR /app

COPY --from=production-dependencies /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/package.json ./
COPY --from=build /app/server.mjs ./server.mjs

# The release tag, served at /version and in the X-Site-Version header. The
# label lets the deploy workflow tell its own images from any other build.
ARG SITE_VERSION=dev
LABEL com.milo-os.site-version=$SITE_VERSION

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=4321
ENV SITE_VERSION=$SITE_VERSION

EXPOSE 4321
CMD ["node", "./server.mjs"]
