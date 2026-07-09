import type { EquipSlot, Rarity, StatBlock } from "./constants.js";

export type ItemDef = {
  id: string;
  name: string;
  description: string;
  rarity: Rarity;
  stackable: boolean;
  maxStack: number;
  slot?: EquipSlot;
  weaponBase?: number;
  armor?: number;
  stats?: Partial<StatBlock>;
  sellPrice: number;
  craftable?: boolean;
  material?: boolean;
  iconHue: number;
  tokenized?: boolean;
};

export const ITEMS: ItemDef[] = [
  {
    id: "gold_coin",
    name: "Forge Gold",
    description: "Standard currency of The Forge.",
    rarity: "common",
    stackable: true,
    maxStack: 999999,
    sellPrice: 1,
    iconHue: 45,
  },
  {
    id: "herb_emberleaf",
    name: "Emberleaf",
    description: "Warm herb used in basic potions.",
    rarity: "common",
    stackable: true,
    maxStack: 99,
    sellPrice: 4,
    material: true,
    iconHue: 20,
  },
  {
    id: "ore_iron",
    name: "Iron Ore",
    description: "Raw iron for weapons and armor.",
    rarity: "common",
    stackable: true,
    maxStack: 99,
    sellPrice: 6,
    material: true,
    iconHue: 210,
  },
  {
    id: "ore_mythril",
    name: "Mythril Ore",
    description: "Rare luminous metal.",
    rarity: "rare",
    stackable: true,
    maxStack: 50,
    sellPrice: 80,
    material: true,
    iconHue: 190,
  },
  {
    id: "potion_health_minor",
    name: "Minor Health Potion",
    description: "Restores 80 HP over 2 seconds.",
    rarity: "common",
    stackable: true,
    maxStack: 20,
    sellPrice: 12,
    iconHue: 0,
  },
  {
    id: "potion_mana_minor",
    name: "Minor Mana Potion",
    description: "Restores 60 Mana instantly.",
    rarity: "common",
    stackable: true,
    maxStack: 20,
    sellPrice: 12,
    iconHue: 220,
  },
  {
    id: "sword_rusty",
    name: "Rusty Longsword",
    description: "A battered starter blade.",
    rarity: "common",
    stackable: false,
    maxStack: 1,
    slot: "mainHand",
    weaponBase: 8,
    stats: { strength: 1 },
    sellPrice: 15,
    iconHue: 30,
  },
  {
    id: "staff_apprentice",
    name: "Apprentice Staff",
    description: "Knotted oak channeling weak arcana.",
    rarity: "common",
    stackable: false,
    maxStack: 1,
    slot: "mainHand",
    weaponBase: 7,
    stats: { intelligence: 2 },
    sellPrice: 15,
    iconHue: 270,
  },
  {
    id: "daggers_bone",
    name: "Bone Daggers",
    description: "Paired knives carved from beast bone.",
    rarity: "common",
    stackable: false,
    maxStack: 1,
    slot: "mainHand",
    weaponBase: 7,
    stats: { dexterity: 2 },
    sellPrice: 15,
    iconHue: 40,
  },
  {
    id: "mace_oak",
    name: "Oak Mace",
    description: "Weighted club blessed by grove wardens.",
    rarity: "common",
    stackable: false,
    maxStack: 1,
    slot: "mainHand",
    weaponBase: 7,
    stats: { wisdom: 2 },
    sellPrice: 15,
    iconHue: 50,
  },
  {
    id: "bow_ash",
    name: "Ashwood Bow",
    description: "Flexible bow for fledgling rangers.",
    rarity: "common",
    stackable: false,
    maxStack: 1,
    slot: "mainHand",
    weaponBase: 8,
    stats: { dexterity: 1, wisdom: 1 },
    sellPrice: 15,
    iconHue: 90,
  },
  {
    id: "wand_shadow",
    name: "Shadow Wand",
    description: "Whispers faintly when pointed at living things.",
    rarity: "common",
    stackable: false,
    maxStack: 1,
    slot: "mainHand",
    weaponBase: 7,
    stats: { intelligence: 1, charisma: 1 },
    sellPrice: 15,
    iconHue: 280,
  },
  {
    id: "armor_leather_chest",
    name: "Leather Jerkin",
    description: "Light chest armor for early forays.",
    rarity: "common",
    stackable: false,
    maxStack: 1,
    slot: "chest",
    armor: 6,
    stats: { constitution: 1 },
    sellPrice: 20,
    iconHue: 25,
  },
  {
    id: "armor_iron_chest",
    name: "Iron Cuirass",
    description: "Solid plate for mid-tier warriors.",
    rarity: "uncommon",
    stackable: false,
    maxStack: 1,
    slot: "chest",
    armor: 18,
    stats: { strength: 2, constitution: 2 },
    sellPrice: 120,
    craftable: true,
    iconHue: 200,
  },
  {
    id: "ring_ember",
    name: "Ember Ring",
    description: "Warmth pulses from the inset ruby.",
    rarity: "rare",
    stackable: false,
    maxStack: 1,
    slot: "ring1",
    stats: { strength: 3, intelligence: 2 },
    sellPrice: 350,
    iconHue: 10,
    tokenized: true,
  },
  {
    id: "cloak_mistwalker",
    name: "Mistwalker Cloak",
    description: "Shrouds the wearer in pale fog.",
    rarity: "epic",
    stackable: false,
    maxStack: 1,
    slot: "cloak",
    armor: 8,
    stats: { dexterity: 4, charisma: 2 },
    sellPrice: 900,
    iconHue: 170,
    tokenized: true,
  },
  {
    id: "blade_obsidian",
    name: "Obsidian Fang",
    description: "Volcanic glass blade that drinks light.",
    rarity: "legendary",
    stackable: false,
    maxStack: 1,
    slot: "mainHand",
    weaponBase: 42,
    stats: { strength: 8, dexterity: 4 },
    sellPrice: 5000,
    iconHue: 300,
    tokenized: true,
  },
];

export const ITEM_MAP = Object.fromEntries(ITEMS.map((i) => [i.id, i])) as Record<
  string,
  ItemDef
>;

export type Recipe = {
  id: string;
  name: string;
  outputId: string;
  outputAmount: number;
  ingredients: { itemId: string; amount: number }[];
  station: "forge" | "alchemy" | "loom";
  successRate: number;
  minLevel: number;
  goldCost: number;
};

export const RECIPES: Recipe[] = [
  {
    id: "craft_health_potion",
    name: "Brew Minor Health Potion",
    outputId: "potion_health_minor",
    outputAmount: 1,
    ingredients: [{ itemId: "herb_emberleaf", amount: 2 }],
    station: "alchemy",
    successRate: 0.9,
    minLevel: 0,
    goldCost: 5,
  },
  {
    id: "craft_iron_cuirass",
    name: "Forge Iron Cuirass",
    outputId: "armor_iron_chest",
    outputAmount: 1,
    ingredients: [
      { itemId: "ore_iron", amount: 8 },
      { itemId: "herb_emberleaf", amount: 1 },
    ],
    station: "forge",
    successRate: 0.75,
    minLevel: 8,
    goldCost: 40,
  },
];
