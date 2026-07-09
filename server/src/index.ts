import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { createServer } from "node:http";
import { Server } from "socket.io";
import { config } from "./config/env.js";
import { prisma } from "./config/db.js";
import { authRouter } from "./routes/auth.js";
import { characterRouter } from "./routes/characters.js";
import { adminRouter } from "./routes/admin.js";
import { gameRouter } from "./routes/game.js";
import { createGameGateway } from "./socket/gameGateway.js";
import { bootstrapDatabase } from "./services/bootstrap.js";

async function main() {
  const app = express();
  app.set("trust proxy", 1);
  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
  app.use(
    cors({
      origin: config.CORS_ORIGIN.split(",").map((s) => s.trim()),
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "1mb" }));
  app.use(
    rateLimit({
      windowMs: 60_000,
      max: 180,
      standardHeaders: true,
      legacyHeaders: false,
    }),
  );

  app.get("/health", (_req, res) => {
    res.json({ ok: true, service: "the-forge", chainId: config.CHAIN_ID });
  });

  app.use("/api/auth", authRouter);
  app.use("/api/characters", characterRouter);
  app.use("/api/admin", adminRouter);
  app.use("/api/game", gameRouter);

  const httpServer = createServer(app);
  const io = new Server(httpServer, {
    cors: {
      origin: config.CORS_ORIGIN.split(",").map((s) => s.trim()),
      credentials: true,
    },
  });

  createGameGateway(io);

  try {
    await bootstrapDatabase();
  } catch (err) {
    console.warn("[forge] bootstrap skipped/failed (DB may be offline):", err);
  }

  httpServer.listen(config.SERVER_PORT, config.SERVER_HOST, () => {
    console.log(
      `[forge] authoritative server listening on ${config.SERVER_HOST}:${config.SERVER_PORT}`,
    );
  });

  const shutdown = async () => {
    console.log("[forge] shutting down...");
    io.close();
    httpServer.close();
    await prisma.$disconnect();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
