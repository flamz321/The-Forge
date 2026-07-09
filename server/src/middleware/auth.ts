import type { NextFunction, Request, Response } from "express";
import { assertNotBanned, verifyJwt, type JwtPayload } from "../services/authService.js";
import { prisma } from "../config/db.js";

export type AuthedRequest = Request & { user?: JwtPayload };

export async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) {
      res.status(401).json({ error: "Missing bearer token" });
      return;
    }
    const token = header.slice(7);
    const payload = verifyJwt(token);
    const session = await prisma.session.findUnique({ where: { jti: payload.jti } });
    if (!session || session.revokedAt || session.expiresAt.getTime() < Date.now()) {
      res.status(401).json({ error: "Session revoked or expired" });
      return;
    }
    await assertNotBanned(payload.wallet);
    req.user = payload;
    next();
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unauthorized";
    const status = message.toLowerCase().includes("ban") || message.toLowerCase().includes("suspend")
      ? 403
      : 401;
    res.status(status).json({ error: message });
  }
}

export async function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  await requireAuth(req, res, async () => {
    try {
      if (!req.user?.isAdmin) {
        res.status(403).json({ error: "Admin privileges required" });
        return;
      }
      const admin = await prisma.admin.findUnique({
        where: { walletAddress: req.user.wallet.toLowerCase() },
      });
      if (!admin) {
        res.status(403).json({ error: "Admin record missing" });
        return;
      }
      req.user.roleLevel = admin.roleLevel;
      next();
    } catch (err) {
      res.status(403).json({ error: err instanceof Error ? err.message : "Forbidden" });
    }
  });
}

export function requireRole(...roles: Array<"moderator" | "admin" | "superadmin">) {
  const rank = { moderator: 1, admin: 2, superadmin: 3 } as const;
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    const role = (req.user?.roleLevel ?? "moderator") as keyof typeof rank;
    const needed = Math.min(...roles.map((r) => rank[r]));
    if (rank[role] < needed) {
      res.status(403).json({ error: "Insufficient admin role" });
      return;
    }
    next();
  };
}
