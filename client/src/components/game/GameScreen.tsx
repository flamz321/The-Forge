import { useEffect, useRef, useState } from "react";
import { io, Socket } from "socket.io-client";
import { ZONES, abilitiesForClass, type ClassName } from "@forge/shared";
import { createForgeGame, type ForgeGameHandles } from "@/game/createGame";
import type { NetEnemy, NetPlayer, WorldScene } from "@/game/scenes/WorldScene";
import { useGameStore } from "@/stores/gameStore";
import { GameHUD } from "@/components/hud/GameHUD";
import { InventoryPanel } from "@/components/hud/InventoryPanel";
import { MarketplacePanel } from "@/components/marketplace/MarketplacePanel";
import { CraftingPanel } from "@/components/crafting/CraftingPanel";
import { QuestsPanel } from "@/components/quests/QuestsPanel";
import { GuildsPanel } from "@/components/guilds/GuildsPanel";

const WS_URL = import.meta.env.VITE_WS_URL ?? "";

export function GameScreen() {
  const token = useGameStore((s) => s.token);
  const character = useGameStore((s) => s.activeCharacter);
  const pushChat = useGameStore((s) => s.pushChat);
  const setAnnouncement = useGameStore((s) => s.setAnnouncement);
  const mountRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<ForgeGameHandles | null>(null);
  const socketRef = useRef<Socket | null>(null);
  const [ready, setReady] = useState(false);
  const [hp, setHp] = useState({ hp: 100, maxHp: 100, mana: 50, maxMana: 50 });
  const [level, setLevel] = useState(character?.level ?? 0);

  useEffect(() => {
    if (!mountRef.current || !character || !token) return;

    const zone = ZONES.find((z) => z.id === (character.currentZone ?? "tutorial_grove"));
    const appearance = {
      race: String(character.race),
      className: String(character.class),
      skinTone: character.skinTone ?? 2,
      hairStyle: character.hairStyle ?? 0,
      hairColor: character.hairColor ?? 30,
      dyePrimary: character.dyePrimary ?? 140,
      dyeSecondary: character.dyeSecondary ?? 280,
    };

    const socket = io(WS_URL || undefined, {
      auth: { token },
      transports: ["websocket", "polling"],
    });
    socketRef.current = socket;

    const handles = createForgeGame(mountRef.current, {
      localId: character.id,
      biome: zone?.biome ?? "forest",
      appearance,
      spawn: { x: character.posX ?? 512, y: character.posY ?? 512 },
      onMove: (payload) => socket.emit("player:move", payload),
      onAttack: (payload) => socket.emit("player:attack", payload),
    });
    gameRef.current = handles;

    socket.emit("auth:hello", { characterId: character.id });

    socket.on("auth:ok", () => setReady(true));
    socket.on("auth:error", (e: { reason: string }) => {
      console.error(e.reason);
      setAnnouncement({ title: "Connection Denied", body: e.reason });
    });

    const applyWorld = (msg: { players: NetPlayer[]; enemies: NetEnemy[] }) => {
      const scene = handles.world as WorldScene;
      scene.applySnapshot(msg.players, msg.enemies);
      const self = msg.players.find((p) => p.id === character.id);
      if (self) {
        setHp({
          hp: self.hp,
          maxHp: self.maxHp,
          mana: self.mana,
          maxMana: self.maxMana,
        });
      }
    };

    socket.on("world:snapshot", applyWorld);
    socket.on("world:delta", applyWorld);
    socket.on(
      "combat:event",
      (ev: {
        sourceId: string;
        targetId: string;
        damage: number;
        isCrit: boolean;
        abilityId: string;
      }) => {
        const scene = handles.world as WorldScene;
        const enemy = scene.enemies.get(ev.targetId);
        const player = scene.players.get(ev.targetId);
        const x = enemy?.root.x ?? player?.root.x ?? scene.localPos.x;
        const y = enemy?.root.y ?? player?.root.y ?? scene.localPos.y;
        if (ev.damage < 0) {
          scene.showCombatText(x, y, `+${-ev.damage}`, "#2ecc71");
        } else {
          scene.showCombatText(
            x,
            y,
            ev.isCrit ? `${ev.damage}!` : `${ev.damage}`,
            ev.isCrit ? "#ffd700" : "#ff6b6b",
          );
          scene.spawnHitBurst(x, y, ev.isCrit ? 0xffd700 : 0xc0392b);
          if (ev.isCrit) scene.cameras.main.shake(100, 0.006);
        }
      },
    );
    socket.on("player:levelUp", (msg: { level: number }) => {
      setLevel(msg.level);
      setAnnouncement({
        title: "Level Up",
        body: `You have reached level ${msg.level}. The Forge strengthens your soul.`,
      });
      handles.world.cameras.main.flash(400, 212, 160, 23);
    });
    socket.on("chat:message", pushChat);
    socket.on("event:announce", setAnnouncement);
    socket.on("player:death", (msg: { characterId: string }) => {
      if (msg.characterId === character.id) {
        setAnnouncement({
          title: "You Have Fallen",
          body: "Your spirit reforms at the grove shrine. Press on.",
        });
      }
    });

    const abilities = abilitiesForClass(character.class as ClassName);
    if (abilities[0]) handles.world.abilityId = abilities[0].id;

    return () => {
      socket.disconnect();
      handles.game.destroy(true);
      gameRef.current = null;
      socketRef.current = null;
    };
  }, [character, token, pushChat, setAnnouncement]);

  function sendChat(channel: "global" | "zone", message: string) {
    socketRef.current?.emit("chat:send", { channel, message });
  }

  if (!character) return null;

  return (
    <div className="relative h-full w-full">
      <div ref={mountRef} className="absolute inset-0" />
      <GameHUD
        character={character}
        hp={hp}
        level={level}
        ready={ready}
        onChat={sendChat}
        onAbility={(id) => {
          if (gameRef.current) gameRef.current.world.abilityId = id;
        }}
      />
      <InventoryPanel />
      <MarketplacePanel />
      <CraftingPanel />
      <QuestsPanel />
      <GuildsPanel />
    </div>
  );
}
