import Phaser from "phaser";
import { WorldScene } from "./scenes/WorldScene";
import type { Appearance } from "./assets/procedural";

export type ForgeGameHandles = {
  game: Phaser.Game;
  world: WorldScene;
};

export type CreateForgeGameOpts = {
  localId: string;
  biome?: string;
  appearance?: Appearance;
  spawn?: { x: number; y: number };
  onMove?: (p: { x: number; y: number; dir: number; seq: number }) => void;
  onAttack?: (p: { targetId: string; abilityId: string; seq: number }) => void;
};

export function createForgeGame(
  parent: HTMLElement,
  opts: CreateForgeGameOpts,
): ForgeGameHandles {
  const world = new WorldScene();
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: parent.clientWidth || 1280,
    height: parent.clientHeight || 720,
    backgroundColor: "#0a0c10",
    scene: [world],
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    render: {
      antialias: true,
      pixelArt: false,
      roundPixels: false,
    },
    fps: { target: 60 },
  });

  game.scene.start("WorldScene", opts);
  return { game, world };
}
