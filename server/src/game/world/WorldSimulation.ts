import {
  ENEMIES,
  ENEMY_MAP,
  MOVE_SPEED_BASE,
  VIEW_RADIUS,
  ZONES,
  enemyXpReward,
  goldDrop,
  type ZoneId,
} from "@forge/shared";
import { randomUUID } from "node:crypto";

export type RuntimePlayer = {
  characterId: string;
  accountId: string;
  socketId: string;
  username: string;
  race: string;
  className: string;
  level: number;
  x: number;
  y: number;
  dir: number;
  hp: number;
  maxHp: number;
  mana: number;
  maxMana: number;
  zoneId: ZoneId;
  seq: number;
  lastAttackAt: number;
  cooldowns: Map<string, number>;
  targetId?: string;
  alive: boolean;
  dyePrimary: number;
  dyeSecondary: number;
  skinTone: number;
  hairStyle: number;
  hairColor: number;
};

export type RuntimeEnemy = {
  id: string;
  defId: string;
  name: string;
  level: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  zoneId: ZoneId;
  state: "idle" | "chase" | "attack" | "dead";
  targetId?: string;
  lastAttackAt: number;
  respawnAt: number;
  phase: number;
  homeX: number;
  homeY: number;
};

function hashSeed(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(a: number) {
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class WorldSimulation {
  players = new Map<string, RuntimePlayer>();
  enemies = new Map<string, RuntimeEnemy>();
  tick = 0;
  private rng: () => number;

  constructor(seed: string) {
    this.rng = mulberry32(hashSeed(seed));
    this.spawnInitialEnemies();
  }

  private spawnInitialEnemies() {
    for (const zone of ZONES) {
      const defs = ENEMIES.filter((e) => e.zones.includes(zone.id) && !e.isBoss);
      const count = zone.id === "tutorial_grove" ? 24 : 18;
      for (let i = 0; i < count; i++) {
        const def = defs[Math.floor(this.rng() * defs.length)];
        if (!def) continue;
        const x = zone.bounds.x + 200 + this.rng() * (zone.bounds.w - 400);
        const y = zone.bounds.y + 200 + this.rng() * (zone.bounds.h - 400);
        this.createEnemy(def.id, zone.id as ZoneId, x, y);
      }
      const bosses = ENEMIES.filter((e) => e.zones.includes(zone.id) && e.isBoss);
      for (const boss of bosses) {
        const x = zone.bounds.x + zone.bounds.w * 0.5;
        const y = zone.bounds.y + zone.bounds.h * 0.5;
        this.createEnemy(boss.id, zone.id as ZoneId, x, y);
      }
    }
  }

  createEnemy(defId: string, zoneId: ZoneId, x: number, y: number) {
    const def = ENEMY_MAP[defId];
    if (!def) return;
    const id = randomUUID();
    this.enemies.set(id, {
      id,
      defId,
      name: def.name,
      level: def.level,
      x,
      y,
      hp: def.hp,
      maxHp: def.hp,
      zoneId,
      state: "idle",
      lastAttackAt: 0,
      respawnAt: 0,
      phase: 1,
      homeX: x,
      homeY: y,
    });
  }

  addPlayer(player: RuntimePlayer) {
    this.players.set(player.characterId, player);
  }

  removePlayer(characterId: string) {
    this.players.delete(characterId);
  }

  applyMove(characterId: string, x: number, y: number, dir: number, seq: number, dt: number) {
    const p = this.players.get(characterId);
    if (!p || !p.alive) return;
    if (seq <= p.seq) return;
    p.seq = seq;

    const zone = ZONES.find((z) => z.id === p.zoneId);
    if (!zone) return;

    const maxStep = MOVE_SPEED_BASE * Math.max(dt, 0.05) * 1.35;
    const dx = x - p.x;
    const dy = y - p.y;
    const dist = Math.hypot(dx, dy);
    if (dist > maxStep) {
      const s = maxStep / dist;
      p.x += dx * s;
      p.y += dy * s;
    } else {
      p.x = x;
      p.y = y;
    }
    p.x = Math.max(zone.bounds.x + 16, Math.min(zone.bounds.x + zone.bounds.w - 16, p.x));
    p.y = Math.max(zone.bounds.y + 16, Math.min(zone.bounds.y + zone.bounds.h - 16, p.y));
    p.dir = dir;
  }

  step(dt: number, now: number) {
    this.tick += 1;
    for (const enemy of this.enemies.values()) {
      this.updateEnemy(enemy, dt, now);
    }
  }

  private updateEnemy(enemy: RuntimeEnemy, dt: number, now: number) {
    const def = ENEMY_MAP[enemy.defId];
    if (!def) return;

    if (enemy.state === "dead") {
      if (now >= enemy.respawnAt) {
        enemy.hp = enemy.maxHp;
        enemy.state = "idle";
        enemy.x = enemy.homeX;
        enemy.y = enemy.homeY;
        enemy.phase = 1;
        enemy.targetId = undefined;
      }
      return;
    }

    let nearest: RuntimePlayer | undefined;
    let nearestDist = Infinity;
    for (const p of this.players.values()) {
      if (!p.alive || p.zoneId !== enemy.zoneId) continue;
      const d = Math.hypot(p.x - enemy.x, p.y - enemy.y);
      if (d < nearestDist) {
        nearestDist = d;
        nearest = p;
      }
    }

    if (!nearest || nearestDist > def.aggroRange * 1.5) {
      enemy.state = "idle";
      enemy.targetId = undefined;
      const hx = enemy.homeX - enemy.x;
      const hy = enemy.homeY - enemy.y;
      const hd = Math.hypot(hx, hy);
      if (hd > 4) {
        enemy.x += (hx / hd) * def.speed * 0.4 * dt;
        enemy.y += (hy / hd) * def.speed * 0.4 * dt;
      }
      return;
    }

    enemy.targetId = nearest.characterId;
    if (nearestDist <= def.attackRange) {
      enemy.state = "attack";
      if (now - enemy.lastAttackAt >= def.attackCooldownMs) {
        enemy.lastAttackAt = now;
        const dmg = Math.max(1, Math.floor(def.damage * (0.85 + this.rng() * 0.3)));
        nearest.hp = Math.max(0, nearest.hp - dmg);
        if (nearest.hp <= 0) nearest.alive = false;
        this.lastCombatEvents.push({
          sourceId: enemy.id,
          targetId: nearest.characterId,
          damage: dmg,
          isCrit: false,
          abilityId: "enemy_melee",
        });
      }
    } else if (nearestDist <= def.aggroRange) {
      enemy.state = "chase";
      const dx = nearest.x - enemy.x;
      const dy = nearest.y - enemy.y;
      const d = Math.hypot(dx, dy) || 1;
      enemy.x += (dx / d) * def.speed * dt;
      enemy.y += (dy / d) * def.speed * dt;
    }
  }

  lastCombatEvents: Array<{
    sourceId: string;
    targetId: string;
    damage: number;
    isCrit: boolean;
    abilityId: string;
  }> = [];

  drainCombatEvents() {
    const events = this.lastCombatEvents;
    this.lastCombatEvents = [];
    return events;
  }

  killEnemy(enemyId: string, killer: RuntimePlayer) {
    const enemy = this.enemies.get(enemyId);
    if (!enemy || enemy.state === "dead") return null;
    const def = ENEMY_MAP[enemy.defId];
    if (!def) return null;
    enemy.state = "dead";
    enemy.hp = 0;
    enemy.respawnAt = Date.now() + (def.isBoss ? 300_000 : 25_000 + this.rng() * 20_000);
    const xp = enemyXpReward(def.level, killer.level, def.xpTier);
    const gold = goldDrop(def.level, this.rng);
    return { xp, gold, def };
  }

  snapshotFor(characterId: string) {
    const self = this.players.get(characterId);
    if (!self) return { players: [], enemies: [], tick: this.tick };
    const players = [...this.players.values()]
      .filter(
        (p) =>
          p.zoneId === self.zoneId &&
          Math.hypot(p.x - self.x, p.y - self.y) <= VIEW_RADIUS,
      )
      .map((p) => ({
        id: p.characterId,
        username: p.username,
        race: p.race,
        className: p.className,
        level: p.level,
        x: p.x,
        y: p.y,
        dir: p.dir,
        hp: p.hp,
        maxHp: p.maxHp,
        mana: p.mana,
        maxMana: p.maxMana,
        alive: p.alive,
        dyePrimary: p.dyePrimary,
        dyeSecondary: p.dyeSecondary,
        skinTone: p.skinTone,
        hairStyle: p.hairStyle,
        hairColor: p.hairColor,
      }));
    const enemies = [...this.enemies.values()]
      .filter(
        (e) =>
          e.zoneId === self.zoneId &&
          e.state !== "dead" &&
          Math.hypot(e.x - self.x, e.y - self.y) <= VIEW_RADIUS,
      )
      .map((e) => ({
        id: e.id,
        defId: e.defId,
        name: e.name,
        level: e.level,
        x: e.x,
        y: e.y,
        hp: e.hp,
        maxHp: e.maxHp,
        state: e.state,
        phase: e.phase,
      }));
    return { players, enemies, tick: this.tick };
  }
}
