FROM node:20-alpine AS build
WORKDIR /app
COPY package.json package-lock.json* ./
COPY shared ./shared
COPY client ./client
RUN npm install --workspace=@forge/shared --workspace=@forge/client
RUN npm run build -w @forge/shared
RUN npm run build -w @forge/client

FROM nginx:alpine
COPY client/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/client/dist /usr/share/nginx/html
EXPOSE 80
