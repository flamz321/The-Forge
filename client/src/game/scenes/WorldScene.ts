import Phaser from "phaser";
import { ENEMY_MAP } from "@forge/shared";
import {
  PALETTE,
  drawCharacter,
  drawEnemy,
  drawTerrainTile,
  type Appearance,
} from "../assets/procedural";

export type NetPlayer = {
  id: string;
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
  alive: boolean;
  dyePrimary: number;
  dyeSecondary: number;
  skinTone: number;
  hairStyle: number;
  hairColor: number;
};

export type NetEnemy = {
  id: string;
  defId: string;
  name: string;
  level: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  state: string;
  phase: number;
};

type EntityVisual = {
  root: Phaser.GameObjects.Container;
  gfx: Phaser.GameObjects.Graphics;
  nameTag: Phaser.GameObjects.Text;
  hpBar: Phaser.GameObjects.Graphics;
  frame: number;
};

export class WorldScene extends Phaser.Scene {
  localId = "";
  biome = "forest";
  cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  wasd!: { W: Phaser.Input.Keyboard.Key; A: Phaser.Input.Keyboard.Key; S: Phaser.Input.Keyboard.Key; D: Phaser.Input.Keyboard.Key };
  players = new Map<string, EntityVisual>();
  enemies = new Map<string, EntityVisual>();
  localPos = { x: 512, y: 512, dir: 2 };
  seq = 0;
  targetId: string | null = null;
  onMove?: (payload: { x: number; y: number; dir: number; seq: number }) => void;
  onAttack?: (payload: { targetId: string; abilityId: string; seq: number }) => void;
  abilityId = "basic_strike";
  particles!: Phaser.GameObjects.Particles.ParticleEmitter;
  fog!: Phaser.GameObjects.Graphics;
  frameCounter = 0;
  localAppearance: Appearance = {
    race: "Human",
    className: "Warrior",
    skinTone: 2,
    hairStyle: 0,
    hairColor: 30,
    dyePrimary: 140,
    dyeSecondary: 280,
  };

  constructor() {
    super("WorldScene");
  }

  init(data: {
    localId: string;
    biome?: string;
    appearance?: Appearance;
    onMove?: WorldScene["onMove"];
    onAttack?: WorldScene["onAttack"];
    spawn?: { x: number; y: number };
  }) {
    this.localId = data.localId;
    this.biome = data.biome ?? "forest";
    if (data.appearance) this.localAppearance = data.appearance;
    this.onMove = data.onMove;
    this.onAttack = data.onAttack;
    if (data.spawn) this.localPos = { ...data.spawn, dir: 2 };
  }

  create() {
    this.cameras.main.setBackgroundColor(PALETTE.void);
    this.cameras.main.setZoom(1.15);
    this.generateTerrain();
    this.createAtmosphere();

    this.cursors = this.input.keyboard!.createCursorKeys();
    this.wasd = this.input.keyboard!.addKeys("W,A,S,D") as typeof this.wasd;

    this.input.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
      if (!pointer.leftButtonDown()) return;
      const worldPoint = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      let best: string | null = null;
      let bestDist = 64;
      for (const [id, vis] of this.enemies) {
        const d = Phaser.Math.Distance.Between(worldPoint.x, worldPoint.y, vis.root.x, vis.root.y);
        if (d < bestDist) {
          bestDist = d;
          best = id;
        }
      }
      if (best) {
        this.targetId = best;
        this.onAttack?.({
          targetId: best,
          abilityId: this.abilityId,
          seq: ++this.seq,
        });
        this.cameras.main.shake(80, 0.004);
      }
    });

    this.cameras.main.startFollow(
      this.ensurePlayer(this.localId, {
        id: this.localId,
        username: "You",
        level: 0,
        x: this.localPos.x,
        y: this.localPos.y,
        dir: 2,
        hp: 100,
        maxHp: 100,
        mana: 50,
        maxMana: 50,
        alive: true,
        ...this.localAppearance,
      }).root,
      true,
      0.12,
      0.12,
    );
  }

  private generateTerrain() {
    const gfx = this.add.graphics();
    gfx.setDepth(-10);
    const tile = 64;
    const originX = Math.floor(this.localPos.x / 4096) * 4096;
    const originY = Math.floor(this.localPos.y / 4096) * 4096;
    for (let y = 0; y < 4096; y += tile) {
      for (let x = 0; x < 4096; x += tile) {
        const variant = ((x * 13 + y * 7) ^ (x >> 3)) & 31;
        drawTerrainTile(gfx, this.biome, originX + x, originY + y, tile, variant);
      }
    }

    // Parallax mist layers
    for (let i = 0; i < 3; i++) {
      const mist = this.add.graphics();
      mist.setDepth(-5 + i);
      mist.setAlpha(0.08 + i * 0.04);
      mist.fillStyle(PALETTE.mist, 1);
      for (let n = 0; n < 20; n++) {
        mist.fillEllipse(
          originX + Math.random() * 4096,
          originY + Math.random() * 4096,
          180 + Math.random() * 220,
          60 + Math.random() * 40,
        );
      }
      this.tweens.add({
        targets: mist,
        x: { from: -20, to: 20 },
        duration: 12000 + i * 3000,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });
    }
  }

  private createAtmosphere() {
    const g = this.make.graphics({ x: 0, y: 0 });
    g.fillStyle(0xffffff, 1);
    g.fillCircle(4, 4, 4);
    g.generateTexture("particle_soft", 8, 8);
    g.destroy();

    this.particles = this.add.particles(0, 0, "particle_soft", {
      speed: { min: 4, max: 18 },
      scale: { start: 0.35, end: 0 },
      alpha: { start: 0.45, end: 0 },
      lifespan: 2800,
      frequency: 80,
      tint: [PALETTE.gold, PALETTE.runeGlow, PALETTE.emberHot, PALETTE.mist],
      emitZone: {
        type: "random",
        source: new Phaser.Geom.Rectangle(-400, -300, 800, 600),
      } as Phaser.Types.GameObjects.Particles.ParticleEmitterConfig["emitZone"],
    });
    this.particles.setDepth(50);

    this.time.addEvent({
      delay: 32,
      loop: true,
      callback: () => {
        this.particles.setPosition(
          this.cameras.main.scrollX + this.cameras.main.width / 2,
          this.cameras.main.scrollY + this.cameras.main.height / 2,
        );
      },
    });
  }

  ensurePlayer(id: string, data: NetPlayer): EntityVisual {
    let vis = this.players.get(id);
    if (!vis) {
      const gfx = this.add.graphics();
      const nameTag = this.add
        .text(0, -28, data.username, {
          fontFamily: "Cinzel, serif",
          fontSize: "11px",
          color: "#e8dcc8",
          stroke: "#0a0c10",
          strokeThickness: 3,
        })
        .setOrigin(0.5);
      const hpBar = this.add.graphics();
      const root = this.add.container(data.x, data.y, [gfx, hpBar, nameTag]);
      root.setDepth(10);
      vis = { root, gfx, nameTag, hpBar, frame: Math.random() * 100 };
      this.players.set(id, vis);
    }
    return vis;
  }

  ensureEnemy(id: string, data: NetEnemy): EntityVisual {
    let vis = this.enemies.get(id);
    if (!vis) {
      const gfx = this.add.graphics();
      const nameTag = this.add
        .text(0, -26, `${data.name} [${data.level}]`, {
          fontFamily: "IBM Plex Sans, sans-serif",
          fontSize: "10px",
          color: "#ffb4a2",
          stroke: "#0a0c10",
          strokeThickness: 3,
        })
        .setOrigin(0.5);
      const hpBar = this.add.graphics();
      const root = this.add.container(data.x, data.y, [gfx, hpBar, nameTag]);
      root.setDepth(8);
      vis = { root, gfx, nameTag, hpBar, frame: Math.random() * 100 };
      this.enemies.set(id, vis);
    }
    return vis;
  }

  applySnapshot(players: NetPlayer[], enemies: NetEnemy[]) {
    const seenP = new Set<string>();
    for (const p of players) {
      seenP.add(p.id);
      const vis = this.ensurePlayer(p.id, p);
      if (p.id === this.localId) {
        // reconcile softly
        vis.root.x = Phaser.Math.Linear(vis.root.x, p.x, 0.35);
        vis.root.y = Phaser.Math.Linear(vis.root.y, p.y, 0.35);
        this.localPos.x = vis.root.x;
        this.localPos.y = vis.root.y;
      } else {
        vis.root.x = Phaser.Math.Linear(vis.root.x, p.x, 0.25);
        vis.root.y = Phaser.Math.Linear(vis.root.y, p.y, 0.25);
      }
      const appearance: Appearance = {
        race: p.race,
        className: p.className,
        skinTone: p.skinTone,
        hairStyle: p.hairStyle,
        hairColor: p.hairColor,
        dyePrimary: p.dyePrimary,
        dyeSecondary: p.dyeSecondary,
      };
      vis.frame += 1;
      drawCharacter(vis.gfx, appearance, p.dir, vis.frame, p.id === this.localId ? 1.05 : 1);
      this.drawHpBar(vis.hpBar, p.hp, p.maxHp, false);
      vis.nameTag.setText(`${p.username} · ${p.level}`);
      vis.root.setAlpha(p.alive ? 1 : 0.35);
    }
    for (const [id, vis] of this.players) {
      if (!seenP.has(id) && id !== this.localId) {
        vis.root.destroy(true);
        this.players.delete(id);
      }
    }

    const seenE = new Set<string>();
    for (const e of enemies) {
      seenE.add(e.id);
      const vis = this.ensureEnemy(e.id, e);
      vis.root.x = Phaser.Math.Linear(vis.root.x, e.x, 0.2);
      vis.root.y = Phaser.Math.Linear(vis.root.y, e.y, 0.2);
      vis.frame += 1;
      const def = ENEMY_MAP[e.defId];
      drawEnemy(
        vis.gfx,
        def?.silhouette ?? "goblin",
        def ? parseInt(def.colorPrimary.slice(1), 16) : PALETTE.fern,
        def ? parseInt(def.colorSecondary.slice(1), 16) : PALETTE.moss,
        vis.frame,
        e.phase,
        def?.isBoss ? 1.4 : 1,
      );
      this.drawHpBar(vis.hpBar, e.hp, e.maxHp, true);
      if (this.targetId === e.id) {
        vis.nameTag.setColor("#ffd700");
      } else {
        vis.nameTag.setColor("#ffb4a2");
      }
    }
    for (const [id, vis] of this.enemies) {
      if (!seenE.has(id)) {
        vis.root.destroy(true);
        this.enemies.delete(id);
      }
    }
  }

  private drawHpBar(g: Phaser.GameObjects.Graphics, hp: number, maxHp: number, enemy: boolean) {
    g.clear();
    const w = 28;
    const ratio = maxHp > 0 ? Math.max(0, hp / maxHp) : 0;
    g.fillStyle(0x000000, 0.55);
    g.fillRect(-w / 2, -22, w, 4);
    g.fillStyle(enemy ? 0xc0392b : 0x2ecc71, 1);
    g.fillRect(-w / 2, -22, w * ratio, 4);
    if (!enemy) {
      g.fillStyle(0x3498db, 1);
      g.fillRect(-w / 2, -17, w * 0.7, 2);
    }
  }

  showCombatText(x: number, y: number, text: string, color: string) {
    const t = this.add
      .text(x, y, text, {
        fontFamily: "Cinzel, serif",
        fontSize: "14px",
        color,
        stroke: "#000",
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(100);
    this.tweens.add({
      targets: t,
      y: y - 36,
      alpha: 0,
      duration: 900,
      ease: "Cubic.easeOut",
      onComplete: () => t.destroy(),
    });
  }

  spawnHitBurst(x: number, y: number, color: number) {
    const burst = this.add.particles(x, y, "particle_soft", {
      speed: { min: 40, max: 120 },
      scale: { start: 0.6, end: 0 },
      lifespan: 400,
      quantity: 12,
      tint: color,
      emitting: false,
    });
    burst.explode(14);
    this.time.delayedCall(500, () => burst.destroy());
  }

  update(_time: number, delta: number) {
    this.frameCounter += 1;
    const speed = 180;
    let dx = 0;
    let dy = 0;
    if (this.cursors.left.isDown || this.wasd.A.isDown) dx -= 1;
    if (this.cursors.right.isDown || this.wasd.D.isDown) dx += 1;
    if (this.cursors.up.isDown || this.wasd.W.isDown) dy -= 1;
    if (this.cursors.down.isDown || this.wasd.S.isDown) dy += 1;

    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy) || 1;
      dx /= len;
      dy /= len;
      this.localPos.x += dx * speed * (delta / 1000);
      this.localPos.y += dy * speed * (delta / 1000);
      this.localPos.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0;
      const vis = this.players.get(this.localId);
      if (vis) {
        vis.root.x = this.localPos.x;
        vis.root.y = this.localPos.y;
        vis.frame += 1;
        drawCharacter(vis.gfx, this.localAppearance, this.localPos.dir, vis.frame, 1.05);
      }
      if (this.frameCounter % 2 === 0) {
        this.onMove?.({
          x: this.localPos.x,
          y: this.localPos.y,
          dir: this.localPos.dir,
          seq: ++this.seq,
        });
      }
    }

    // Hotkeys 1-5 for abilities
    const keys = ["ONE", "TWO", "THREE", "FOUR", "FIVE"];
    const abilities = [
      "basic_strike",
      "warrior_cleave",
      "mage_firebolt",
      "rogue_backstab",
      "cleric_heal",
    ];
    keys.forEach((k, i) => {
      if (Phaser.Input.Keyboard.JustDown(this.input.keyboard!.addKey(k))) {
        this.abilityId = abilities[i] ?? "basic_strike";
        if (this.targetId) {
          this.onAttack?.({
            targetId: this.targetId,
            abilityId: this.abilityId,
            seq: ++this.seq,
          });
        }
      }
    });
  }
}
