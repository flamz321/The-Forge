import { PrismaClient } from "@prisma/client";
import { MAX_LEVEL, xpRequiredForLevel } from "@forge/shared";

const prisma = new PrismaClient();

async function main() {
  let cumulative = 0n;
  for (let level = 0; level <= MAX_LEVEL; level++) {
    const required = level < MAX_LEVEL ? BigInt(xpRequiredForLevel(level)) : 0n;
    await prisma.xpLevelCache.upsert({
      where: { level },
      create: { level, xpRequired: required, cumulativeXp: cumulative },
      update: { xpRequired: required, cumulativeXp: cumulative },
    });
    cumulative += required;
  }
  console.log("Seeded XP level cache 0..100");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
