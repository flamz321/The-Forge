import { ITEM_MAP, INVENTORY_SLOTS } from "@forge/shared";
import { z } from "zod";
import { prisma } from "../config/db.js";
import { addXp } from "../game/levelingEngine.js";

const banSchema = z.object({
  walletAddress: z.string().min(42).max(42),
  reason: z.string().min(1).max(500),
  durationSeconds: z.number().int().min(0).nullable(),
});

const adjustSchema = z.object({
  walletAddress: z.string().min(42).max(42),
  characterId: z.string().optional(),
  field: z.enum([
    "level",
    "experience",
    "gold",
    "strength",
    "dexterity",
    "constitution",
    "intelligence",
    "wisdom",
    "charisma",
  ]),
  value: z.union([z.number(), z.string()]),
});

const spawnSchema = z.object({
  walletAddress: z.string().min(42).max(42),
  characterId: z.string().optional(),
  itemTypeId: z.string().min(1),
  amount: z.number().int().min(1).max(9999),
});

async function resolveCharacter(walletAddress: string, characterId?: string) {
  const wallet = walletAddress.toLowerCase();
  const account = await prisma.account.findUnique({
    where: { walletAddress: wallet },
    include: { characters: true },
  });
  if (!account) throw new Error("Account not found");
  if (characterId) {
    const c = account.characters.find((ch) => ch.id === characterId);
    if (!c) throw new Error("Character not found for wallet");
    return { account, character: c };
  }
  const character = account.characters[0];
  if (!character) throw new Error("No characters on account");
  return { account, character };
}

export async function banPlayer(
  adminWallet: string,
  input: z.infer<typeof banSchema>,
) {
  const data = banSchema.parse(input);
  const wallet = data.walletAddress.toLowerCase();
  const endsAt =
    data.durationSeconds && data.durationSeconds > 0
      ? new Date(Date.now() + data.durationSeconds * 1000)
      : null;
  const permanent = !endsAt;

  await prisma.account.update({
    where: { walletAddress: wallet },
    data: {
      isBanned: permanent,
      suspensionEndsAt: endsAt,
      banReason: data.reason,
    },
  });

  await prisma.character.updateMany({
    where: { account: { walletAddress: wallet } },
    data: {
      isBanned: permanent,
      suspensionEndsAt: endsAt,
      banReason: data.reason,
    },
  });

  await prisma.session.updateMany({
    where: { account: { walletAddress: wallet }, revokedAt: null },
    data: { revokedAt: new Date() },
  });

  await prisma.adminLog.create({
    data: {
      adminWallet: adminWallet.toLowerCase(),
      action: permanent ? "ban_player" : "suspend_player",
      targetWallet: wallet,
      payload: { reason: data.reason, durationSeconds: data.durationSeconds },
    },
  });

  return { ok: true, permanent, suspensionEndsAt: endsAt };
}

export async function unbanPlayer(adminWallet: string, walletAddress: string) {
  const wallet = walletAddress.toLowerCase();
  await prisma.account.update({
    where: { walletAddress: wallet },
    data: { isBanned: false, suspensionEndsAt: null, banReason: null },
  });
  await prisma.character.updateMany({
    where: { account: { walletAddress: wallet } },
    data: { isBanned: false, suspensionEndsAt: null, banReason: null },
  });
  await prisma.adminLog.create({
    data: {
      adminWallet: adminWallet.toLowerCase(),
      action: "unban_player",
      targetWallet: wallet,
      payload: {},
    },
  });
  return { ok: true };
}

export async function adjustPlayerStats(
  adminWallet: string,
  input: z.infer<typeof adjustSchema>,
) {
  const data = adjustSchema.parse(input);
  const { character } = await resolveCharacter(data.walletAddress, data.characterId);

  if (data.field === "experience") {
    const targetXp = BigInt(data.value);
    const delta = Number(targetXp - character.experience);
    if (delta > 0) {
      await addXp(character.id, delta);
    } else {
      await prisma.character.update({
        where: { id: character.id },
        data: { experience: targetXp < 0n ? 0n : targetXp },
      });
    }
  } else if (data.field === "gold") {
    await prisma.character.update({
      where: { id: character.id },
      data: { gold: BigInt(data.value) },
    });
  } else if (data.field === "level") {
    const level = Math.max(0, Math.min(100, Number(data.value)));
    await prisma.character.update({
      where: { id: character.id },
      data: { level, experience: 0n },
    });
  } else {
    const num = Number(data.value);
    await prisma.character.update({
      where: { id: character.id },
      data: { [data.field]: num },
    });
  }

  await prisma.adminLog.create({
    data: {
      adminWallet: adminWallet.toLowerCase(),
      action: "adjust_stats",
      targetWallet: data.walletAddress.toLowerCase(),
      payload: { field: data.field, value: data.value, characterId: character.id },
    },
  });

  const updated = await prisma.character.findUniqueOrThrow({ where: { id: character.id } });
  return { ok: true, character: updated };
}

export async function spawnItem(
  adminWallet: string,
  input: z.infer<typeof spawnSchema>,
) {
  const data = spawnSchema.parse(input);
  if (!ITEM_MAP[data.itemTypeId]) throw new Error("Unknown itemTypeId");

  const { character } = await resolveCharacter(data.walletAddress, data.characterId);
  const def = ITEM_MAP[data.itemTypeId]!;

  const existing = await prisma.inventoryItem.findFirst({
    where: { characterId: character.id, itemTypeId: data.itemTypeId, equippedAs: null },
  });

  let item;
  if (def.stackable && existing) {
    item = await prisma.inventoryItem.update({
      where: { id: existing.id },
      data: { amount: Math.min(def.maxStack, existing.amount + data.amount), source: "admin_spawn" },
    });
  } else {
    const count = await prisma.inventoryItem.count({ where: { characterId: character.id } });
    if (count >= INVENTORY_SLOTS) throw new Error("Inventory full");
    item = await prisma.inventoryItem.create({
      data: {
        characterId: character.id,
        itemTypeId: data.itemTypeId,
        amount: data.amount,
        slotIndex: count,
        source: "admin_spawn",
      },
    });
  }

  await prisma.adminLog.create({
    data: {
      adminWallet: adminWallet.toLowerCase(),
      action: "spawn_item",
      targetWallet: data.walletAddress.toLowerCase(),
      payload: {
        itemTypeId: data.itemTypeId,
        amount: data.amount,
        characterId: character.id,
        inventoryId: item.id,
      },
    },
  });

  return { ok: true, item };
}

export async function listPlayers(query?: string) {
  return prisma.character.findMany({
    where: query
      ? {
          OR: [
            { username: { contains: query, mode: "insensitive" } },
            { account: { walletAddress: { contains: query.toLowerCase() } } },
          ],
        }
      : undefined,
    include: { account: { select: { walletAddress: true, isBanned: true } } },
    orderBy: { updatedAt: "desc" },
    take: 50,
  });
}

export async function getAdminLogs(limit = 50) {
  return prisma.adminLog.findMany({
    orderBy: { createdAt: "desc" },
    take: limit,
  });
}
