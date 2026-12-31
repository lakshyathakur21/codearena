FROM node:22-alpine

# Install docker CLI to spawn ephemeral, isolated sandbox containers
RUN apk add --no-cache docker-cli

WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev
COPY src ./src

EXPOSE 4001
CMD ["node", "src/server.js"]
