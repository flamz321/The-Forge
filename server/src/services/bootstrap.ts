import { MAX_LEVEL, xpRequiredForLevel, cumulativeXpToReach } from "@forge/shared";
import { prisma } from "../config/db.js";
import { config } from "../config/env.js";
import { seedXpLevelCache } from "../game/levelingEngine.js";

const QUESTS = [
  {
    id: "q_ember_welcome",
    name: "Sparks of the Grove",
    description: "Slay 5 Goblin Scouts and gather 3 Emberleaf to prove your worth.",
    zoneId: "tutorial_grove",
    minLevel: 0,
    objectives: [
      { type: "kill", target: "goblin_scout", count: 5 },
      { type: "collect", target: "herb_emberleaf", count: 3 },
    ],
    rewards: { xp: 400, gold: 40, items: [{ id: "potion_health_minor", amount: 3 }] },
    nextQuestId: "q_wolf_threat",
  },
  {
    id: "q_wolf_threat",
    name: "Teeth in the Mist",
    description: "Grey Wolves stalk the eastern trail. Thin their numbers.",
    zoneId: "tutorial_grove",
    minLevel: 2,
    objectives: [{ type: "kill", target: "wolf_grey", count: 8 }],
    rewards: { xp: 900, gold: 80, items: [{ id: "ore_iron", amount: 5 }] },
    nextQuestId: null,
  },
  {
    id: "q_ashen_bones",
    name: "Ashen Vigil",
    description: "Clear Skeleton Warriors from the ruined chapel.",
    zoneId: "ashen_ruins",
    minLevel: 10,
    objectives: [{ type: "kill", target: "skeleton_warrior", count: 12 }],
    rewards: { xp: 4500, gold: 250, items: [{ id: "ring_ember", amount: 1 }] },
    nextQuestId: null,
  },
];

export async function bootstrapDatabase() {
  for (const q of QUESTS) {
    await prisma.questDefinition.upsert({
      where: { id: q.id },
      create: {
        id: q.id,
        name: q.name,
        description: q.description,
        zoneId: q.zoneId,
        minLevel: q.minLevel,
        objectives: q.objectives,
        rewards: q.rewards,
        nextQuestId: q.nextQuestId,
      },
      update: {
        name: q.name,
        description: q.description,
        objectives: q.objectives,
        rewards: q.rewards,
      },
    });
  }

  const cacheCount = await prisma.xpLevelCache.count();
  if (cacheCount < MAX_LEVEL + 1) {
    await seedXpLevelCache();
  }

  for (const wallet of config.bootstrapAdmins) {
    const account = await prisma.account.upsert({
      where: { walletAddress: wallet },
      create: { walletAddress: wallet },
      update: {},
    });
    await prisma.admin.upsert({
      where: { walletAddress: wallet },
      create: {
        walletAddress: wallet,
        roleLevel: "superadmin",
        displayName: "Bootstrap Admin",
        createdBy: "system",
      },
      update: { roleLevel: "superadmin" },
    });
    void account;
  }

  // Ensure formula route data sanity
  const sample = xpRequiredForLevel(10);
  const cum = cumulativeXpToReach(10);
  console.log(`[forge] XP curve ready — L10 next=${sample} cumulative=${cum}`);
}
