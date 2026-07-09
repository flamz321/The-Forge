import { Router } from "express";
import { z } from "zod";
import { ITEM_MAP, RECIPES, INVENTORY_SLOTS } from "@forge/shared";
import { prisma } from "../config/db.js";
import { requireAuth, type AuthedRequest } from "../middleware/auth.js";

export const gameRouter = Router();

gameRouter.get("/catalog", (_req, res) => {
  res.json({ items: Object.values(ITEM_MAP), recipes: RECIPES });
});

gameRouter.get("/inventory/:characterId", requireAuth, async (req: AuthedRequest, res) => {
  const characterId = String(req.params.characterId);
  const character = await prisma.character.findFirst({
    where: { id: characterId, accountId: req.user!.accountId },
    include: { inventory: true, equipment: true },
  });
  if (!character) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  res.json({
    gold: character.gold.toString(),
    inventory: character.inventory,
    equipment: character.equipment,
  });
});

gameRouter.post("/craft", requireAuth, async (req: AuthedRequest, res) => {
  try {
    const body = z
      .object({ characterId: z.string(), recipeId: z.string() })
      .parse(req.body);
    const recipe = RECIPES.find((r) => r.id === body.recipeId);
    if (!recipe) {
      res.status(404).json({ error: "Recipe not found" });
      return;
    }

    const character = await prisma.character.findFirst({
      where: { id: body.characterId, accountId: req.user!.accountId },
      include: { inventory: true },
    });
    if (!character) {
      res.status(404).json({ error: "Character not found" });
      return;
    }
    if (character.level < recipe.minLevel) {
      res.status(400).json({ error: "Level too low" });
      return;
    }
    if (character.gold < BigInt(recipe.goldCost)) {
      res.status(400).json({ error: "Not enough gold" });
      return;
    }

    for (const ing of recipe.ingredients) {
      const owned = character.inventory
        .filter((i) => i.itemTypeId === ing.itemId)
        .reduce((s, i) => s + i.amount, 0);
      if (owned < ing.amount) {
        res.status(400).json({ error: `Missing ${ing.itemId}` });
        return;
      }
    }

    const success = Math.random() <= recipe.successRate;
    await prisma.$transaction(async (tx) => {
      await tx.character.update({
        where: { id: character.id },
        data: { gold: { decrement: BigInt(recipe.goldCost) } },
      });

      for (const ing of recipe.ingredients) {
        let remaining = success ? ing.amount : Math.ceil(ing.amount * 0.5);
        const stacks = await tx.inventoryItem.findMany({
          where: { characterId: character.id, itemTypeId: ing.itemId },
          orderBy: { amount: "asc" },
        });
        for (const stack of stacks) {
          if (remaining <= 0) break;
          const take = Math.min(stack.amount, remaining);
          remaining -= take;
          if (stack.amount - take <= 0) {
            await tx.inventoryItem.delete({ where: { id: stack.id } });
          } else {
            await tx.inventoryItem.update({
              where: { id: stack.id },
              data: { amount: stack.amount - take },
            });
          }
        }
      }

      if (success) {
        const def = ITEM_MAP[recipe.outputId]!;
        const existing = def.stackable
          ? await tx.inventoryItem.findFirst({
              where: { characterId: character.id, itemTypeId: recipe.outputId },
            })
          : null;
        if (existing) {
          await tx.inventoryItem.update({
            where: { id: existing.id },
            data: {
              amount: Math.min(def.maxStack, existing.amount + recipe.outputAmount),
              source: "craft",
            },
          });
        } else {
          const count = await tx.inventoryItem.count({ where: { characterId: character.id } });
          if (count >= INVENTORY_SLOTS) throw new Error("Inventory full");
          await tx.inventoryItem.create({
            data: {
              characterId: character.id,
              itemTypeId: recipe.outputId,
              amount: recipe.outputAmount,
              slotIndex: count,
              source: "craft",
            },
          });
        }
      }
    });

    res.json({ success, outputId: success ? recipe.outputId : null });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "Craft failed" });
  }
});

gameRouter.get("/marketplace", async (_req, res) => {
  const listings = await prisma.marketListing.findMany({
    where: { status: "active" },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  res.json({
    listings: listings.map((l) => ({
      ...l,
      priceGold: l.priceGold?.toString() ?? null,
    })),
  });
});

gameRouter.post("/marketplace/list", requireAuth, async (req: AuthedRequest, res) => {
  try {
    const body = z
      .object({
        characterId: z.string(),
        inventoryItemId: z.string(),
        amount: z.number().int().min(1),
        priceGold: z.number().int().min(1),
      })
      .parse(req.body);

    const character = await prisma.character.findFirst({
      where: { id: body.characterId, accountId: req.user!.accountId },
    });
    if (!character) {
      res.status(404).json({ error: "Character not found" });
      return;
    }

    const item = await prisma.inventoryItem.findFirst({
      where: { id: body.inventoryItemId, characterId: character.id },
    });
    if (!item || item.amount < body.amount) {
      res.status(400).json({ error: "Item unavailable" });
      return;
    }

    await prisma.$transaction(async (tx) => {
      if (item.amount === body.amount) {
        await tx.inventoryItem.delete({ where: { id: item.id } });
      } else {
        await tx.inventoryItem.update({
          where: { id: item.id },
          data: { amount: item.amount - body.amount },
        });
      }
      await tx.marketListing.create({
        data: {
          sellerAccountId: req.user!.accountId,
          itemTypeId: item.itemTypeId,
          amount: body.amount,
          priceGold: BigInt(body.priceGold),
          status: "active",
        },
      });
    });

    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "List failed" });
  }
});

gameRouter.post("/marketplace/buy", requireAuth, async (req: AuthedRequest, res) => {
  try {
    const body = z
      .object({ listingId: z.string(), characterId: z.string() })
      .parse(req.body);

    const listing = await prisma.marketListing.findUnique({ where: { id: body.listingId } });
    if (!listing || listing.status !== "active" || !listing.priceGold) {
      res.status(404).json({ error: "Listing unavailable" });
      return;
    }
    if (listing.sellerAccountId === req.user!.accountId) {
      res.status(400).json({ error: "Cannot buy own listing" });
      return;
    }

    const buyer = await prisma.character.findFirst({
      where: { id: body.characterId, accountId: req.user!.accountId },
    });
    if (!buyer) {
      res.status(404).json({ error: "Character not found" });
      return;
    }
    if (buyer.gold < listing.priceGold) {
      res.status(400).json({ error: "Not enough gold" });
      return;
    }

    const sellerChar = await prisma.character.findFirst({
      where: { accountId: listing.sellerAccountId },
      orderBy: { createdAt: "asc" },
    });

    await prisma.$transaction(async (tx) => {
      await tx.character.update({
        where: { id: buyer.id },
        data: { gold: { decrement: listing.priceGold! } },
      });
      if (sellerChar) {
        await tx.character.update({
          where: { id: sellerChar.id },
          data: { gold: { increment: listing.priceGold! } },
        });
      }
      await tx.marketListing.update({
        where: { id: listing.id },
        data: { status: "sold", soldAt: new Date() },
      });
      const count = await tx.inventoryItem.count({ where: { characterId: buyer.id } });
      await tx.inventoryItem.create({
        data: {
          characterId: buyer.id,
          itemTypeId: listing.itemTypeId,
          amount: listing.amount,
          slotIndex: count,
          source: "marketplace",
        },
      });
    });

    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "Buy failed" });
  }
});

gameRouter.get("/quests", requireAuth, async (_req, res) => {
  const quests = await prisma.questDefinition.findMany();
  res.json({ quests });
});

gameRouter.get("/guilds", async (_req, res) => {
  const guilds = await prisma.guild.findMany({
    include: { _count: { select: { members: true } } },
    take: 50,
  });
  res.json({
    guilds: guilds.map((g) => ({
      ...g,
      treasuryGold: g.treasuryGold.toString(),
      memberCount: g._count.members,
    })),
  });
});

gameRouter.post("/guilds", requireAuth, async (req: AuthedRequest, res) => {
  try {
    const body = z
      .object({
        name: z.string().min(3).max(32),
        tag: z.string().min(2).max(6),
        characterId: z.string(),
      })
      .parse(req.body);

    const character = await prisma.character.findFirst({
      where: { id: body.characterId, accountId: req.user!.accountId },
    });
    if (!character) {
      res.status(404).json({ error: "Character not found" });
      return;
    }
    if (character.gold < 500n) {
      res.status(400).json({ error: "Need 500 gold to found a guild" });
      return;
    }

    const guild = await prisma.$transaction(async (tx) => {
      await tx.character.update({
        where: { id: character.id },
        data: { gold: { decrement: 500n } },
      });
      return tx.guild.create({
        data: {
          name: body.name,
          tag: body.tag.toUpperCase(),
          leaderWallet: req.user!.wallet,
          members: {
            create: {
              accountId: req.user!.accountId,
              rank: "leader",
            },
          },
        },
      });
    });

    res.status(201).json({ guild });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "Guild create failed" });
  }
});
