FROM node:22-alpine

WORKDIR /app

COPY package*.json ./

RUN npm ci \
  && cp -a /app/node_modules /opt/node_modules

COPY . .

ARG NEXT_PUBLIC_USE_NEST_API=true
ARG NEXT_PUBLIC_API_BASE_URL=
ARG BACKEND_API_URL=http://backend:3001
ENV NEXT_PUBLIC_USE_NEST_API=$NEXT_PUBLIC_USE_NEST_API
ENV NEXT_PUBLIC_API_BASE_URL=$NEXT_PUBLIC_API_BASE_URL
ENV BACKEND_API_URL=$BACKEND_API_URL
ENV NODE_ENV=production

RUN npm run build

EXPOSE 3000

CMD ["npx", "next", "start", "--hostname", "0.0.0.0", "--port", "3000"]
