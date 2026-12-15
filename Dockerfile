FROM node:24-bookworm-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
COPY package*.json ./
COPY prisma ./prisma
RUN npm install --legacy-peer-deps --no-audit --no-fund && npx prisma generate
COPY . .
ENV NUXT_TELEMETRY_DISABLED=1
RUN npm run build
USER node
CMD ["sh","-c","./node_modules/.bin/prisma migrate deploy && node .output/server/index.mjs"]
