import { Router } from "express";
import { z } from "zod";
import {
  createLoginChallenge,
  verifyLoginAndIssueJwt,
  revokeSession,
} from "../services/authService.js";
import { requireAuth, type AuthedRequest } from "../middleware/auth.js";
import { prisma } from "../config/db.js";
import type { Hex } from "viem";

export const authRouter = Router();

authRouter.post("/challenge", async (req, res) => {
  try {
    const wallet = z.string().parse(req.body.walletAddress);
    const challenge = await createLoginChallenge(wallet);
    res.json(challenge);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "Bad request" });
  }
});

authRouter.post("/verify", async (req, res) => {
  try {
    const body = z
      .object({
        walletAddress: z.string(),
        nonce: z.string(),
        issuedAt: z.number(),
        expiresAt: z.number(),
        signature: z.string(),
      })
      .parse(req.body);

    const result = await verifyLoginAndIssueJwt({
      ...body,
      signature: body.signature as Hex,
    });

    const characters = await prisma.character.findMany({
      where: { accountId: result.payload.accountId },
      select: {
        id: true,
        username: true,
        race: true,
        class: true,
        level: true,
        currentZone: true,
      },
    });

    res.json({
      token: result.token,
      wallet: result.payload.wallet,
      accountId: result.payload.accountId,
      isAdmin: result.payload.isAdmin,
      characters,
    });
  } catch (err) {
    res.status(401).json({ error: err instanceof Error ? err.message : "Auth failed" });
  }
});

authRouter.post("/logout", requireAuth, async (req: AuthedRequest, res) => {
  if (req.user?.jti) await revokeSession(req.user.jti);
  res.json({ ok: true });
});

authRouter.get("/me", requireAuth, async (req: AuthedRequest, res) => {
  const characters = await prisma.character.findMany({
    where: { accountId: req.user!.accountId },
  });
  res.json({
    wallet: req.user!.wallet,
    accountId: req.user!.accountId,
    isAdmin: req.user!.isAdmin,
    characters,
  });
});
