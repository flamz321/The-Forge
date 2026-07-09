import { Router } from "express";
import { z } from "zod";
import {
  CLASSES,
  RACES,
  buildStartingStats,
  maxHealth,
  maxMana,
  type ClassName,
  type Race,
} from "@forge/shared";
import { prisma } from "../config/db.js";
import { requireAuth, type AuthedRequest } from "../middleware/auth.js";

export const characterRouter = Router();

const STARTER_WEAPONS: Record<ClassName, string> = {
  Warrior: "sword_rusty",
  Mage: "staff_apprentice",
  Rogue: "daggers_bone",
  Cleric: "mace_oak",
  Ranger: "bow_ash",
  Warlock: "wand_shadow",
};

characterRouter.get("/", requireAuth, async (req: AuthedRequest, res) => {
  const characters = await prisma.character.findMany({
    where: { accountId: req.user!.accountId },
    include: { inventory: true, equipment: true },
  });
  res.json({ characters });
});

characterRouter.post("/", requireAuth, async (req: AuthedRequest, res) => {
  try {
    const body = z
      .object({
        username: z
          .string()
          .min(3)
          .max(24)
          .regex(/^[A-Za-z0-9_]+$/),
        race: z.enum(RACES as unknown as [Race, ...Race[]]),
        className: z.enum(CLASSES as unknown as [ClassName, ...ClassName[]]),
        skinTone: z.number().int().min(0).max(5).default(2),
        hairStyle: z.number().int().min(0).max(5).default(0),
        hairColor: z.number().int().min(0).max(360).default(30),
        dyePrimary: z.number().int().min(0).max(360).default(140),
        dyeSecondary: z.number().int().min(0).max(360).default(280),
        onchainTxHash: z.string().optional(),
      })
      .parse(req.body);

    const existingCount = await prisma.character.count({
      where: { accountId: req.user!.accountId },
    });
    if (existingCount >= 5) {
      res.status(400).json({ error: "Maximum 5 characters per wallet" });
      return;
    }

    const taken = await prisma.character.findUnique({ where: { username: body.username } });
    if (taken) {
      res.status(409).json({ error: "Username taken" });
      return;
    }

    const stats = buildStartingStats(body.race, body.className);
    const hp = maxHealth(0, stats.constitution);
    const mp = maxMana(0, stats.intelligence, stats.wisdom);

    const character = await prisma.character.create({
      data: {
        accountId: req.user!.accountId,
        username: body.username,
        race: body.race,
        class: body.className,
        level: 0,
        experience: 0n,
        gold: 25n,
        ...stats,
        currentHp: hp,
        currentMana: mp,
        currentZone: "tutorial_grove",
        posX: 512 + Math.random() * 64,
        posY: 512 + Math.random() * 64,
        skinTone: body.skinTone,
        hairStyle: body.hairStyle,
        hairColor: body.hairColor,
        dyePrimary: body.dyePrimary,
        dyeSecondary: body.dyeSecondary,
        onchainTxHash: body.onchainTxHash,
        inventory: {
          create: [
            {
              itemTypeId: STARTER_WEAPONS[body.className],
              amount: 1,
              slotIndex: 0,
              source: "starter",
            },
            {
              itemTypeId: "armor_leather_chest",
              amount: 1,
              slotIndex: 1,
              source: "starter",
            },
            {
              itemTypeId: "potion_health_minor",
              amount: 5,
              slotIndex: 2,
              source: "starter",
            },
            {
              itemTypeId: "herb_emberleaf",
              amount: 3,
              slotIndex: 3,
              source: "starter",
            },
          ],
        },
      },
      include: { inventory: true },
    });

    res.status(201).json({ character });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "Create failed" });
  }
});

characterRouter.get("/:id", requireAuth, async (req: AuthedRequest, res) => {
  const id = String(req.params.id);
  const character = await prisma.character.findFirst({
    where: { id, accountId: req.user!.accountId },
    include: { inventory: true, equipment: true, questProgress: true, skillNodes: true },
  });
  if (!character) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  res.json({ character });
});
