import { Router } from "express";
import { z } from "zod";
import { requireAdmin, requireRole, type AuthedRequest } from "../middleware/auth.js";
import {
  adjustPlayerStats,
  banPlayer,
  getAdminLogs,
  listPlayers,
  spawnItem,
  unbanPlayer,
} from "../admin/adminHandlers.js";
import { xpRequiredForLevel, seedXpLevelCache } from "../game/levelingEngine.js";
import { MAX_LEVEL } from "@forge/shared";
import { prisma } from "../config/db.js";
import { config } from "../config/env.js";

export const adminRouter = Router();

adminRouter.use(requireAdmin);

adminRouter.get("/players", async (req, res) => {
  const q = typeof req.query.q === "string" ? req.query.q : undefined;
  const players = await listPlayers(q);
  res.json({
    players: players.map((p) => ({
      ...p,
      experience: p.experience.toString(),
      gold: p.gold.toString(),
    })),
  });
});

adminRouter.post("/ban", requireRole("admin", "superadmin"), async (req: AuthedRequest, res) => {
  try {
    const result = await banPlayer(req.user!.wallet, req.body);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "Ban failed" });
  }
});

adminRouter.post("/unban", requireRole("admin", "superadmin"), async (req: AuthedRequest, res) => {
  try {
    const wallet = z.string().parse(req.body.walletAddress);
    const result = await unbanPlayer(req.user!.wallet, wallet);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "Unban failed" });
  }
});

adminRouter.patch(
  "/stats",
  requireRole("admin", "superadmin"),
  async (req: AuthedRequest, res) => {
    try {
      const result = await adjustPlayerStats(req.user!.wallet, req.body);
      res.json({
        ok: result.ok,
        character: {
          ...result.character,
          experience: result.character.experience.toString(),
          gold: result.character.gold.toString(),
        },
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "Adjust failed" });
    }
  },
);

adminRouter.post(
  "/spawn-item",
  requireRole("moderator", "admin", "superadmin"),
  async (req: AuthedRequest, res) => {
    try {
      const result = await spawnItem(req.user!.wallet, req.body);
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "Spawn failed" });
    }
  },
);

adminRouter.get("/logs", async (_req, res) => {
  const logs = await getAdminLogs(100);
  res.json({ logs });
});

adminRouter.get("/xp-curve", async (_req, res) => {
  const curve = [];
  for (let L = 0; L <= MAX_LEVEL; L++) {
    curve.push({ level: L, xpRequired: xpRequiredForLevel(L) });
  }
  res.json({ formula: "floor(100*L^3 + 500*L^2 + 1200*L + 1000)", curve });
});

adminRouter.post("/xp-curve/seed", requireRole("superadmin"), async (_req, res) => {
  await seedXpLevelCache();
  const rows = await prisma.xpLevelCache.findMany({ orderBy: { level: "asc" } });
  res.json({
    seeded: rows.length,
    rows: rows.map((r) => ({
      level: r.level,
      xpRequired: r.xpRequired.toString(),
      cumulativeXp: r.cumulativeXp.toString(),
    })),
  });
});

adminRouter.get("/contracts", async (_req, res) => {
  res.json({
    chainId: config.CHAIN_ID,
    characterRegistry: config.CHARACTER_REGISTRY_ADDRESS,
    itemMarketplace: config.ITEM_MARKETPLACE_ADDRESS,
    forgeToken: config.FORGE_TOKEN_ADDRESS,
    note: "pause()/unpause() are Ownable2Step owner calls from the admin wallet via the client UI",
  });
});
