FROM node:20-alpine

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY . .
RUN mkdir -p uploads

ENV HOST=0.0.0.0
ENV PORT=5000

EXPOSE 5000

CMD ["node", "server.js"]
