FROM node:20-alpine

RUN apk add --no-cache openssl

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY prisma ./prisma
RUN npx prisma generate

COPY nest-cli.json tsconfig.json ./
COPY src ./src

RUN npm run compile

ENV NODE_ENV=production
EXPOSE 4000

CMD ["node", "dist/main.js"]
