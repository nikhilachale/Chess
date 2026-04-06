FROM node:22-alpine

# Set working directory
WORKDIR /app

# Enable corepack and prepare pnpm
RUN corepack enable && corepack prepare pnpm@9.12.0 --activate

# Copy workspace manifests first for caching
COPY package*.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/socket/package.json ./apps/socket/
COPY packages ./packages

# Install dependencies
RUN pnpm install --frozen-lockfile

# Build websocket app
COPY apps/socket ./apps/socket
RUN pnpm --filter socket run build

# Runtime env
ENV NODE_ENV=production
ENV PORT=8080

EXPOSE 8080

# Start the socket app
CMD ["pnpm", "--filter", "socket", "start"]
