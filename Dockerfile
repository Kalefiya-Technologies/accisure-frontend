
FROM node:22-alpine

WORKDIR /app

ENV NODE_TLS_REJECT_UNAUTHORIZED=0

COPY package*.json ./

RUN npm ci --strict-ssl=false \
  && cp -a /app/node_modules /opt/node_modules

COPY . .

EXPOSE 3000

# Anonymous/named node_modules volumes start empty and hide image deps.
# Seed from the image copy when motion (or node_modules) is missing.
CMD ["sh", "-c", "if [ ! -f node_modules/motion/dist/es/react.mjs ]; then rm -rf node_modules/*; cp -a /opt/node_modules/. node_modules/; fi; npm run dev -- --hostname 0.0.0.0"]
