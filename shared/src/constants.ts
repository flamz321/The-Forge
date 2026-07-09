export const MAX_LEVEL = 100;
export const START_LEVEL = 0;
export const TICK_RATE = 20;
export const MOVE_SPEED_BASE = 180;
export const ATTACK_RANGE_MELEE = 64;
export const ATTACK_RANGE_RANGED = 220;
export const INVENTORY_SLOTS = 40;
export const HOTBAR_SLOTS = 8;
export const GUILD_MAX_MEMBERS = 50;
export const WORLD_CHUNK_SIZE = 512;
export const VIEW_RADIUS = 1200;

export const ROBINHOOD_MAINNET = {
  id: 4663,
  name: "Robinhood Chain",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
} as const;

export const ROBINHOOD_TESTNET = {
  id: 46630,
  name: "Robinhood Chain Testnet",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
} as const;

export const RACES = [
  "Human",
  "Elf",
  "Dwarf",
  "Orc",
  "Undead",
  "Dragonkin",
] as const;

export const CLASSES = [
  "Warrior",
  "Mage",
  "Rogue",
  "Cleric",
  "Ranger",
  "Warlock",
] as const;

export type Race = (typeof RACES)[number];
export type ClassName = (typeof CLASSES)[number];

export const RARITIES = [
  "common",
  "uncommon",
  "rare",
  "epic",
  "legendary",
  "mythic",
] as const;

export type Rarity = (typeof RARITIES)[number];

export const RARITY_COLORS: Record<Rarity, string> = {
  common: "#c8c8c8",
  uncommon: "#1eff00",
  rare: "#0070dd",
  epic: "#a335ee",
  legendary: "#ff8000",
  mythic: "#e6cc80",
};

export type StatBlock = {
  strength: number;
  dexterity: number;
  constitution: number;
  intelligence: number;
  wisdom: number;
  charisma: number;
};

export const BASE_STATS: StatBlock = {
  strength: 10,
  dexterity: 10,
  constitution: 10,
  intelligence: 10,
  wisdom: 10,
  charisma: 10,
};

export const RACE_MODIFIERS: Record<Race, Partial<StatBlock>> = {
  Human: { strength: 1, dexterity: 1, constitution: 1, intelligence: 1, wisdom: 1, charisma: 1 },
  Elf: { dexterity: 3, intelligence: 2, constitution: -1 },
  Dwarf: { constitution: 3, strength: 2, charisma: -1 },
  Orc: { strength: 3, constitution: 2, intelligence: -1 },
  Undead: { intelligence: 2, wisdom: 2, constitution: 1, charisma: -2 },
  Dragonkin: { strength: 2, intelligence: 2, charisma: 1 },
};

export const CLASS_MODIFIERS: Record<ClassName, Partial<StatBlock>> = {
  Warrior: { strength: 3, constitution: 2 },
  Mage: { intelligence: 4, wisdom: 1 },
  Rogue: { dexterity: 4, charisma: 1 },
  Cleric: { wisdom: 3, constitution: 2 },
  Ranger: { dexterity: 3, wisdom: 2 },
  Warlock: { intelligence: 3, charisma: 2 },
};

export const CLASS_PRIMARY: Record<ClassName, keyof StatBlock> = {
  Warrior: "strength",
  Mage: "intelligence",
  Rogue: "dexterity",
  Cleric: "wisdom",
  Ranger: "dexterity",
  Warlock: "intelligence",
};

export const EQUIP_SLOTS = [
  "head",
  "chest",
  "legs",
  "feet",
  "mainHand",
  "offHand",
  "ring1",
  "ring2",
  "amulet",
  "cloak",
] as const;

export type EquipSlot = (typeof EQUIP_SLOTS)[number];

export type Vec2 = { x: number; y: number };

export const ZONES = [
  {
    id: "tutorial_grove",
    name: "Ember Grove",
    minLevel: 0,
    pvp: false,
    biome: "forest",
    bounds: { x: 0, y: 0, w: 4096, h: 4096 },
  },
  {
    id: "ashen_ruins",
    name: "Ashen Ruins",
    minLevel: 10,
    pvp: false,
    biome: "ruins",
    bounds: { x: 4096, y: 0, w: 4096, h: 4096 },
  },
  {
    id: "mistfang_wilds",
    name: "Mistfang Wilds",
    minLevel: 20,
    pvp: true,
    biome: "swamp",
    bounds: { x: 0, y: 4096, w: 4096, h: 4096 },
  },
  {
    id: "obsidian_spire",
    name: "Obsidian Spire",
    minLevel: 40,
    pvp: true,
    biome: "volcanic",
    bounds: { x: 4096, y: 4096, w: 4096, h: 4096 },
  },
  {
    id: "dragonfall_crater",
    name: "Dragonfall Crater",
    minLevel: 70,
    pvp: true,
    biome: "crater",
    bounds: { x: 8192, y: 4096, w: 4096, h: 4096 },
  },
] as const;

export type ZoneId = (typeof ZONES)[number]["id"];

/**
 * XP required to advance from level L to L+1.
 * XP_required(L) = floor(100 * L^3 + 500 * L^2 + 1200 * L + 1000)
 */
export function xpRequiredForLevel(level: number): number {
  if (level < 0 || level >= MAX_LEVEL) return 0;
  const L = level;
  return Math.floor(100 * L ** 3 + 500 * L ** 2 + 1200 * L + 1000);
}

export function cumulativeXpToReach(level: number): number {
  let total = 0;
  for (let i = 0; i < level; i++) total += xpRequiredForLevel(i);
  return total;
}

export function levelFromTotalXp(totalXp: number): { level: number; remainder: number } {
  let level = 0;
  let remaining = Math.max(0, totalXp);
  while (level < MAX_LEVEL) {
    const need = xpRequiredForLevel(level);
    if (remaining < need) break;
    remaining -= need;
    level += 1;
  }
  return { level, remainder: remaining };
}

export function maxHealth(level: number, constitution: number): number {
  return Math.floor(50 + constitution * 8 + level * 12);
}

export function maxMana(level: number, intelligence: number, wisdom: number): number {
  return Math.floor(30 + intelligence * 6 + wisdom * 4 + level * 8);
}

export function computeDamage(params: {
  weaponBase: number;
  primaryStat: number;
  level: number;
  abilityMultiplier?: number;
  critChance?: number;
  rng: () => number;
}): { damage: number; isCrit: boolean; roll: number } {
  const abilityMultiplier = params.abilityMultiplier ?? 1;
  const critChance = params.critChance ?? 0.05;
  const roll = Math.floor(params.rng() * 20) + 1;
  const base =
    params.weaponBase +
    Math.floor(params.primaryStat * 0.6) +
    Math.floor(params.level * 0.8);
  const variance = 0.85 + (roll / 20) * 0.3;
  let damage = Math.max(1, Math.floor(base * variance * abilityMultiplier));
  const isCrit = params.rng() < critChance || roll === 20;
  if (isCrit) damage = Math.floor(damage * 1.75);
  return { damage, isCrit, roll };
}

export function enemyXpReward(enemyLevel: number, playerLevel: number, tier = 1): number {
  const base = 25 + enemyLevel * 18 + enemyLevel ** 2 * 0.4;
  const delta = enemyLevel - playerLevel;
  const levelMod = Math.max(0.25, 1 + delta * 0.08);
  return Math.floor(base * levelMod * tier);
}

export function goldDrop(enemyLevel: number, rng: () => number): number {
  return Math.floor(3 + enemyLevel * 1.8 + rng() * enemyLevel);
}

export function mergeStats(...blocks: Partial<StatBlock>[]): StatBlock {
  const out: StatBlock = { ...BASE_STATS };
  for (const b of blocks) {
    for (const key of Object.keys(out) as (keyof StatBlock)[]) {
      out[key] += b[key] ?? 0;
    }
  }
  return out;
}

export function buildStartingStats(race: Race, className: ClassName): StatBlock {
  return mergeStats(BASE_STATS, RACE_MODIFIERS[race], CLASS_MODIFIERS[className]);
}

export function levelUpStatGains(
  className: ClassName,
  newLevel: number,
  rng: () => number,
): Partial<StatBlock> {
  const primary = CLASS_PRIMARY[className];
  const gains: Partial<StatBlock> = {
    [primary]: 2,
    constitution: 1,
  };
  if (newLevel % 5 === 0) {
    const secondaries = (Object.keys(BASE_STATS) as (keyof StatBlock)[]).filter(
      (k) => k !== primary && k !== "constitution",
    );
    const pick = secondaries[Math.floor(rng() * secondaries.length)]!;
    gains[pick] = (gains[pick] ?? 0) + 1;
  }
  return gains;
}

export type SocketEvents = {
  "auth:hello": { token: string; characterId: string };
  "player:move": { x: number; y: number; dir: number; seq: number };
  "player:attack": { targetId: string; abilityId: string; seq: number };
  "player:useItem": { slot: number };
  "player:equip": { inventoryId: string; slot: EquipSlot };
  "chat:send": { channel: "global" | "zone" | "party" | "guild"; message: string };
  "duel:challenge": { targetId: string };
  "duel:accept": { challengerId: string };
  "auth:ok": { characterId: string; zoneId: string };
  "auth:error": { reason: string };
  "world:snapshot": { players: unknown[]; enemies: unknown[]; tick: number };
  "world:delta": { players: unknown[]; enemies: unknown[]; tick: number };
  "combat:event": {
    sourceId: string;
    targetId: string;
    damage: number;
    isCrit: boolean;
    abilityId: string;
  };
  "player:levelUp": { level: number; stats: StatBlock };
  "player:death": { characterId: string; killerId?: string };
  "chat:message": { channel: string; from: string; message: string; at: number };
  "event:announce": { title: string; body: string };
};
