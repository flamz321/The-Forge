import {
  ABILITIES,
  CLASS_PRIMARY,
  computeDamage,
  type ClassName,
  type StatBlock,
} from "@forge/shared";
import type { RuntimeEnemy, RuntimePlayer, WorldSimulation } from "../world/WorldSimulation.js";
import { ENEMY_MAP } from "@forge/shared";

export function resolvePlayerAttack(params: {
  world: WorldSimulation;
  attacker: RuntimePlayer;
  targetId: string;
  abilityId: string;
  stats: StatBlock;
  weaponBase: number;
  now: number;
}): { ok: true; events: Array<{ sourceId: string; targetId: string; damage: number; isCrit: boolean; abilityId: string }>; killed?: { enemyId: string; xp: number; gold: number } } | { ok: false; error: string } {
  const ability = ABILITIES.find((a) => a.id === params.abilityId);
  if (!ability) return { ok: false, error: "Unknown ability" };
  if (
    ability.className !== "All" &&
    ability.className !== params.attacker.className
  ) {
    return { ok: false, error: "Class cannot use ability" };
  }

  const cd = params.attacker.cooldowns.get(ability.id) ?? 0;
  if (params.now < cd) return { ok: false, error: "On cooldown" };
  if (params.attacker.mana < ability.manaCost) return { ok: false, error: "Not enough mana" };

  const target = params.world.enemies.get(params.targetId);
  if (!target || target.state === "dead" || target.zoneId !== params.attacker.zoneId) {
    return { ok: false, error: "Invalid target" };
  }

  const dist = Math.hypot(target.x - params.attacker.x, target.y - params.attacker.y);
  if (dist > ability.range + 24) return { ok: false, error: "Out of range" };

  params.attacker.mana -= ability.manaCost;
  params.attacker.cooldowns.set(ability.id, params.now + ability.cooldownMs);
  params.attacker.lastAttackAt = params.now;

  const primary = params.stats[CLASS_PRIMARY[params.attacker.className as ClassName]];
  const { damage, isCrit } = computeDamage({
    weaponBase: params.weaponBase,
    primaryStat: primary,
    level: params.attacker.level,
    abilityMultiplier: ability.multiplier,
    critChance: 0.05 + params.stats.dexterity * 0.001,
    rng: Math.random,
  });

  const events = [] as Array<{
    sourceId: string;
    targetId: string;
    damage: number;
    isCrit: boolean;
    abilityId: string;
  }>;

  const applyHit = (enemy: RuntimeEnemy, dmg: number, crit: boolean) => {
    enemy.hp = Math.max(0, enemy.hp - dmg);
    events.push({
      sourceId: params.attacker.characterId,
      targetId: enemy.id,
      damage: dmg,
      isCrit: crit,
      abilityId: ability.id,
    });
    const def = ENEMY_MAP[enemy.defId];
    if (def?.isBoss && def.phases && def.phases > 1) {
      const ratio = enemy.hp / enemy.maxHp;
      if (ratio < 0.66 && enemy.phase < 2) enemy.phase = 2;
      if (ratio < 0.33 && enemy.phase < 3) enemy.phase = 3;
    }
  };

  if (ability.kind === "aoe") {
    for (const enemy of params.world.enemies.values()) {
      if (enemy.zoneId !== params.attacker.zoneId || enemy.state === "dead") continue;
      const d = Math.hypot(enemy.x - params.attacker.x, enemy.y - params.attacker.y);
      if (d <= ability.range) {
        const splash = enemy.id === target.id ? damage : Math.floor(damage * 0.65);
        applyHit(enemy, splash, enemy.id === target.id && isCrit);
      }
    }
  } else if (ability.kind === "heal") {
    const heal = Math.floor(damage);
    params.attacker.hp = Math.min(params.attacker.maxHp, params.attacker.hp + heal);
    events.push({
      sourceId: params.attacker.characterId,
      targetId: params.attacker.characterId,
      damage: -heal,
      isCrit: false,
      abilityId: ability.id,
    });
  } else {
    applyHit(target, damage, isCrit);
    if (ability.id === "warlock_drain") {
      const leech = Math.floor(damage * 0.35);
      params.attacker.hp = Math.min(params.attacker.maxHp, params.attacker.hp + leech);
    }
  }

  let killed: { enemyId: string; xp: number; gold: number } | undefined;
  for (const e of events) {
    if (e.damage <= 0) continue;
    const enemy = params.world.enemies.get(e.targetId);
    if (enemy && enemy.hp <= 0 && enemy.state !== "dead") {
      const reward = params.world.killEnemy(enemy.id, params.attacker);
      if (reward) {
        killed = { enemyId: enemy.id, xp: reward.xp, gold: reward.gold };
      }
    }
  }

  return { ok: true, events, killed };
}
