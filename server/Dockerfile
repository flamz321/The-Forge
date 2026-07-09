FROM node:20-alpine AS build
WORKDIR /app
COPY package.json package-lock.json* ./
COPY shared ./shared
COPY server ./server
RUN npm install --workspace=@forge/shared --workspace=@forge/server
RUN npm run build -w @forge/shared
WORKDIR /app/server
RUN npx prisma generate
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/server/dist ./dist
COPY --from=build /app/server/package.json ./package.json
COPY --from=build /app/server/prisma ./prisma
COPY --from=build /app/server/node_modules ./node_modules
COPY --from=build /app/node_modules ./root_modules
COPY --from=build /app/shared ./shared
EXPOSE 4000
CMD ["node", "dist/index.js"]
