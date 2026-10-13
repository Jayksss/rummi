FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
ENV API_URL=http://backend:8080
RUN npm run build
ENV NODE_ENV=production
EXPOSE 3000
CMD ["npx","next","start","--hostname","0.0.0.0","--port","3000"]
