import {
  CLASS_PRIMARY,
  MAX_LEVEL,
  levelUpStatGains,
  maxHealth,
  maxMana,
  xpRequiredForLevel,
  type ClassName,
  type StatBlock,
} from "@forge/shared";
import { prisma } from "../config/db.js";

export { xpRequiredForLevel };

export type LevelUpResult = {
  leveled: boolean;
  levelsGained: number;
  level: number;
  experience: bigint;
  xpIntoLevel: bigint;
  xpForNext: number;
  stats: StatBlock;
  maxHp: number;
  maxMana: number;
};

function readStats(row: {
  strength: number;
  dexterity: number;
  constitution: number;
  intelligence: number;
  wisdom: number;
  charisma: number;
}): StatBlock {
  return {
    strength: row.strength,
    dexterity: row.dexterity,
    constitution: row.constitution,
    intelligence: row.intelligence,
    wisdom: row.wisdom,
    charisma: row.charisma,
  };
}

/** Apply cubic XP curve and distribute milestone stat rewards. */
export async function addXp(characterId: string, amount: number): Promise<LevelUpResult> {
  if (amount <= 0) {
    const c = await prisma.character.findUniqueOrThrow({ where: { id: characterId } });
    return {
      leveled: false,
      levelsGained: 0,
      level: c.level,
      experience: c.experience,
      xpIntoLevel: c.experience,
      xpForNext: xpRequiredForLevel(c.level),
      stats: readStats(c),
      maxHp: maxHealth(c.level, c.constitution),
      maxMana: maxMana(c.level, c.intelligence, c.wisdom),
    };
  }

  const character = await prisma.character.findUniqueOrThrow({ where: { id: characterId } });
  if (character.level >= MAX_LEVEL) {
    return {
      leveled: false,
      levelsGained: 0,
      level: character.level,
      experience: character.experience,
      xpIntoLevel: 0n,
      xpForNext: 0,
      stats: readStats(character),
      maxHp: maxHealth(character.level, character.constitution),
      maxMana: maxMana(character.level, character.intelligence, character.wisdom),
    };
  }

  let level = character.level;
  let xp = character.experience + BigInt(Math.floor(amount));
  let levelsGained = 0;
  const stats = readStats(character);
  const className = character.class as ClassName;

  while (level < MAX_LEVEL) {
    const need = BigInt(xpRequiredForLevel(level));
    if (xp < need) break;
    xp -= need;
    level += 1;
    levelsGained += 1;
    const gains = levelUpStatGains(className, level, Math.random);
    for (const key of Object.keys(gains) as (keyof StatBlock)[]) {
      stats[key] += gains[key] ?? 0;
    }
  }

  if (level >= MAX_LEVEL) {
    level = MAX_LEVEL;
    xp = 0n;
  }

  const maxHp = maxHealth(level, stats.constitution);
  const maxMp = maxMana(level, stats.intelligence, stats.wisdom);

  await prisma.character.update({
    where: { id: characterId },
    data: {
      level,
      experience: xp,
      strength: stats.strength,
      dexterity: stats.dexterity,
      constitution: stats.constitution,
      intelligence: stats.intelligence,
      wisdom: stats.wisdom,
      charisma: stats.charisma,
      currentHp: maxHp,
      currentMana: maxMp,
    },
  });

  return {
    leveled: levelsGained > 0,
    levelsGained,
    level,
    experience: xp,
    xpIntoLevel: xp,
    xpForNext: xpRequiredForLevel(level),
    stats,
    maxHp,
    maxMana: maxMp,
  };
}

export function getPrimaryStat(className: ClassName, stats: StatBlock): number {
  return stats[CLASS_PRIMARY[className]];
}

/** Seed xp_level_cache for SQL-side calculation routes. */
export async function seedXpLevelCache(): Promise<void> {
  let cumulative = 0n;
  for (let level = 0; level < MAX_LEVEL; level++) {
    const required = BigInt(xpRequiredForLevel(level));
    await prisma.xpLevelCache.upsert({
      where: { level },
      create: { level, xpRequired: required, cumulativeXp: cumulative },
      update: { xpRequired: required, cumulativeXp: cumulative },
    });
    cumulative += required;
  }
  await prisma.xpLevelCache.upsert({
    where: { level: MAX_LEVEL },
    create: { level: MAX_LEVEL, xpRequired: 0n, cumulativeXp: cumulative },
    update: { xpRequired: 0n, cumulativeXp: cumulative },
  });
}
