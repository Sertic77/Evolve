FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates sqlite3 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY prisma ./prisma
RUN npx prisma generate
COPY src ./src
COPY tsconfig.json ./
ENV PORT=3001 DATABASE_URL=file:/data/evolve.db
VOLUME ["/data"]
EXPOSE 3001
CMD ["sh", "-c", "npx prisma db push --skip-generate && npx tsx src/index.ts"]
