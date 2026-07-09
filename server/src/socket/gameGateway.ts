import type { Server, Socket } from "socket.io";
import {
  maxHealth,
  maxMana,
  type ClassName,
  type StatBlock,
  type ZoneId,
} from "@forge/shared";
import { prisma } from "../config/db.js";
import { config } from "../config/env.js";
import { assertNotBanned, verifyJwt } from "../services/authService.js";
import { addXp } from "../game/levelingEngine.js";
import { WorldSimulation, type RuntimePlayer } from "../game/world/WorldSimulation.js";
import { resolvePlayerAttack } from "../game/combat/combatResolver.js";
import { ITEM_MAP } from "@forge/shared";

type SockData = {
  characterId?: string;
  accountId?: string;
  wallet?: string;
};

export function createGameGateway(io: Server) {
  const world = new WorldSimulation(config.WORLD_SEED);
  const socketToChar = new Map<string, string>();

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token as string | undefined;
      if (!token) return next(new Error("Auth required"));
      const payload = verifyJwt(token);
      await assertNotBanned(payload.wallet);
      (socket.data as SockData).accountId = payload.accountId;
      (socket.data as SockData).wallet = payload.wallet;
      next();
    } catch (err) {
      next(err instanceof Error ? err : new Error("Unauthorized"));
    }
  });

  io.on("connection", (socket: Socket) => {
    socket.on("auth:hello", async (msg: { characterId: string }) => {
      try {
        const data = socket.data as SockData;
        const character = await prisma.character.findFirst({
          where: { id: msg.characterId, accountId: data.accountId },
          include: { equipment: { include: { inventoryItem: true } }, inventory: true },
        });
        if (!character) {
          socket.emit("auth:error", { reason: "Character not found" });
          return;
        }
        if (character.isBanned) {
          socket.emit("auth:error", { reason: character.banReason ?? "Banned" });
          socket.disconnect(true);
          return;
        }
        if (character.suspensionEndsAt && character.suspensionEndsAt.getTime() > Date.now()) {
          socket.emit("auth:error", { reason: "Suspended" });
          socket.disconnect(true);
          return;
        }

        const stats: StatBlock = {
          strength: character.strength,
          dexterity: character.dexterity,
          constitution: character.constitution,
          intelligence: character.intelligence,
          wisdom: character.wisdom,
          charisma: character.charisma,
        };
        const maxHp = maxHealth(character.level, stats.constitution);
        const maxMp = maxMana(character.level, stats.intelligence, stats.wisdom);

        const player: RuntimePlayer = {
          characterId: character.id,
          accountId: character.accountId,
          socketId: socket.id,
          username: character.username,
          race: character.race,
          className: character.class,
          level: character.level,
          x: character.posX,
          y: character.posY,
          dir: 2,
          hp: Math.min(character.currentHp, maxHp),
          maxHp,
          mana: Math.min(character.currentMana, maxMp),
          maxMana: maxMp,
          zoneId: character.currentZone as ZoneId,
          seq: 0,
          lastAttackAt: 0,
          cooldowns: new Map(),
          alive: character.currentHp > 0,
          dyePrimary: character.dyePrimary,
          dyeSecondary: character.dyeSecondary,
          skinTone: character.skinTone,
          hairStyle: character.hairStyle,
          hairColor: character.hairColor,
        };

        world.addPlayer(player);
        socketToChar.set(socket.id, character.id);
        data.characterId = character.id;
        socket.join(`zone:${player.zoneId}`);
        socket.emit("auth:ok", { characterId: character.id, zoneId: player.zoneId });
        socket.emit("world:snapshot", world.snapshotFor(character.id));
      } catch (err) {
        socket.emit("auth:error", {
          reason: err instanceof Error ? err.message : "Join failed",
        });
      }
    });

    socket.on(
      "player:move",
      (msg: { x: number; y: number; dir: number; seq: number }) => {
        const id = socketToChar.get(socket.id);
        if (!id) return;
        world.applyMove(id, msg.x, msg.y, msg.dir, msg.seq, 1 / config.TICK_RATE);
      },
    );

    socket.on(
      "player:attack",
      async (msg: { targetId: string; abilityId: string; seq: number }) => {
        const id = socketToChar.get(socket.id);
        if (!id) return;
        const attacker = world.players.get(id);
        if (!attacker || !attacker.alive) return;

        const character = await prisma.character.findUnique({
          where: { id },
          include: { equipment: { include: { inventoryItem: true } } },
        });
        if (!character) return;

        const stats: StatBlock = {
          strength: character.strength,
          dexterity: character.dexterity,
          constitution: character.constitution,
          intelligence: character.intelligence,
          wisdom: character.wisdom,
          charisma: character.charisma,
        };

        let weaponBase = 5;
        for (const eq of character.equipment) {
          if (eq.slot === "mainHand") {
            const def = ITEM_MAP[eq.inventoryItem.itemTypeId];
            if (def?.weaponBase) weaponBase = def.weaponBase;
          }
        }

        const result = resolvePlayerAttack({
          world,
          attacker,
          targetId: msg.targetId,
          abilityId: msg.abilityId,
          stats,
          weaponBase,
          now: Date.now(),
        });

        if (!result.ok) return;

        for (const ev of result.events) {
          io.to(`zone:${attacker.zoneId}`).emit("combat:event", ev);
        }

        if (result.killed) {
          const levelResult = await addXp(id, result.killed.xp);
          await prisma.character.update({
            where: { id },
            data: { gold: { increment: BigInt(result.killed.gold) } },
          });
          attacker.level = levelResult.level;
          attacker.maxHp = levelResult.maxHp;
          attacker.maxMana = levelResult.maxMana;
          if (levelResult.leveled) {
            attacker.hp = levelResult.maxHp;
            attacker.mana = levelResult.maxMana;
            socket.emit("player:levelUp", {
              level: levelResult.level,
              stats: levelResult.stats,
            });
          }
        }
      },
    );

    socket.on(
      "chat:send",
      (msg: { channel: "global" | "zone" | "party" | "guild"; message: string }) => {
        const id = socketToChar.get(socket.id);
        if (!id) return;
        const p = world.players.get(id);
        if (!p) return;
        const text = String(msg.message ?? "").slice(0, 240).trim();
        if (!text) return;
        const payload = {
          channel: msg.channel,
          from: p.username,
          message: text,
          at: Date.now(),
        };
        if (msg.channel === "global") io.emit("chat:message", payload);
        else io.to(`zone:${p.zoneId}`).emit("chat:message", payload);
      },
    );

    socket.on("disconnect", async () => {
      const id = socketToChar.get(socket.id);
      if (!id) return;
      const p = world.players.get(id);
      if (p) {
        await prisma.character.update({
          where: { id },
          data: {
            posX: p.x,
            posY: p.y,
            currentHp: p.hp,
            currentMana: p.mana,
            currentZone: p.zoneId,
          },
        }).catch(() => undefined);
        world.removePlayer(id);
      }
      socketToChar.delete(socket.id);
    });
  });

  const tickMs = 1000 / config.TICK_RATE;
  setInterval(() => {
    world.step(tickMs / 1000, Date.now());
    const combat = world.drainCombatEvents();
    for (const ev of combat) {
      const targetPlayer = world.players.get(ev.targetId);
      if (targetPlayer) {
        io.to(`zone:${targetPlayer.zoneId}`).emit("combat:event", ev);
        if (!targetPlayer.alive) {
          io.to(`zone:${targetPlayer.zoneId}`).emit("player:death", {
            characterId: targetPlayer.characterId,
            killerId: ev.sourceId,
          });
        }
      }
    }

    for (const p of world.players.values()) {
      const snap = world.snapshotFor(p.characterId);
      io.to(p.socketId).emit("world:delta", snap);
    }
  }, tickMs);

  // Periodic world boss announcement
  setInterval(() => {
    io.emit("event:announce", {
      title: "The Forge Trembles",
      body: "An Ashwing Drake stirs in Dragonfall Crater. Gather your party.",
    });
  }, 15 * 60 * 1000);

  return world;
}
