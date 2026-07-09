import type { ClassName } from "./constants.js";

export type AbilityDef = {
  id: string;
  name: string;
  className: ClassName | "All";
  cooldownMs: number;
  manaCost: number;
  range: number;
  multiplier: number;
  kind: "melee" | "ranged" | "aoe" | "heal" | "buff";
  description: string;
  color: string;
};

export const ABILITIES: AbilityDef[] = [
  {
    id: "basic_strike",
    name: "Strike",
    className: "All",
    cooldownMs: 800,
    manaCost: 0,
    range: 64,
    multiplier: 1,
    kind: "melee",
    description: "A basic weapon strike.",
    color: "#d4af37",
  },
  {
    id: "warrior_cleave",
    name: "Cleave",
    className: "Warrior",
    cooldownMs: 4000,
    manaCost: 15,
    range: 80,
    multiplier: 1.45,
    kind: "aoe",
    description: "Sweeping blow hitting nearby foes.",
    color: "#c0392b",
  },
  {
    id: "warrior_shield_bash",
    name: "Shield Bash",
    className: "Warrior",
    cooldownMs: 6000,
    manaCost: 20,
    range: 64,
    multiplier: 1.1,
    kind: "melee",
    description: "Stun-focused bash with reduced damage.",
    color: "#7f8c8d",
  },
  {
    id: "mage_firebolt",
    name: "Firebolt",
    className: "Mage",
    cooldownMs: 1200,
    manaCost: 18,
    range: 260,
    multiplier: 1.35,
    kind: "ranged",
    description: "Hurls a searing bolt of flame.",
    color: "#e67e22",
  },
  {
    id: "mage_frost_nova",
    name: "Frost Nova",
    className: "Mage",
    cooldownMs: 8000,
    manaCost: 35,
    range: 120,
    multiplier: 0.9,
    kind: "aoe",
    description: "Freezes nearby enemies in place.",
    color: "#3498db",
  },
  {
    id: "rogue_backstab",
    name: "Backstab",
    className: "Rogue",
    cooldownMs: 5000,
    manaCost: 22,
    range: 56,
    multiplier: 2.1,
    kind: "melee",
    description: "Devastating strike from stealth angles.",
    color: "#9b59b6",
  },
  {
    id: "rogue_fan_knives",
    name: "Fan of Knives",
    className: "Rogue",
    cooldownMs: 7000,
    manaCost: 28,
    range: 140,
    multiplier: 1.15,
    kind: "aoe",
    description: "Throws a ring of blades.",
    color: "#8e44ad",
  },
  {
    id: "cleric_smite",
    name: "Smite",
    className: "Cleric",
    cooldownMs: 2000,
    manaCost: 16,
    range: 200,
    multiplier: 1.25,
    kind: "ranged",
    description: "Holy light scorches the wicked.",
    color: "#f1c40f",
  },
  {
    id: "cleric_heal",
    name: "Divine Mend",
    className: "Cleric",
    cooldownMs: 5000,
    manaCost: 30,
    range: 180,
    multiplier: 1.6,
    kind: "heal",
    description: "Restores health to self or ally.",
    color: "#2ecc71",
  },
  {
    id: "ranger_aimed_shot",
    name: "Aimed Shot",
    className: "Ranger",
    cooldownMs: 2500,
    manaCost: 14,
    range: 300,
    multiplier: 1.55,
    kind: "ranged",
    description: "Precise long-range arrow.",
    color: "#27ae60",
  },
  {
    id: "warlock_drain",
    name: "Soul Drain",
    className: "Warlock",
    cooldownMs: 3500,
    manaCost: 24,
    range: 220,
    multiplier: 1.2,
    kind: "ranged",
    description: "Drains life and returns a portion as health.",
    color: "#6c3483",
  },
];

export function abilitiesForClass(className: ClassName): AbilityDef[] {
  return ABILITIES.filter((a) => a.className === "All" || a.className === className);
}
