/** Procedural AAA dark-fantasy palette & drawing helpers for Phaser Graphics. */

export const PALETTE = {
  void: 0x0a0c10,
  ink: 0x12161f,
  mossDeep: 0x0d1f18,
  moss: 0x1a3a2a,
  fern: 0x2d6a4f,
  leaf: 0x40916c,
  rune: 0x7b5ea7,
  runeGlow: 0xb794f4,
  ember: 0xc45c26,
  emberHot: 0xff8c42,
  gold: 0xd4a017,
  goldBright: 0xffd700,
  mist: 0x8fa3b8,
  bone: 0xe8dcc8,
  blood: 0x8b1e1e,
  steel: 0x6b7c8a,
  steelDark: 0x3a4550,
  leather: 0x5c3d2e,
  bark: 0x3b2a1a,
  stone: 0x4a5560,
  stoneLight: 0x6b7785,
  shadow: 0x050608,
};

export function hslToHex(h: number, s: number, l: number): number {
  h = ((h % 360) + 360) % 360;
  s = Math.max(0, Math.min(1, s));
  l = Math.max(0, Math.min(1, l));
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0,
    g = 0,
    b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const to = (v: number) => Math.round((v + m) * 255);
  return (to(r) << 16) | (to(g) << 8) | to(b);
}

export function shade(color: number, factor: number): number {
  const r = Math.min(255, Math.max(0, ((color >> 16) & 0xff) * factor));
  const g = Math.min(255, Math.max(0, ((color >> 8) & 0xff) * factor));
  const b = Math.min(255, Math.max(0, (color & 0xff) * factor));
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b);
}

export type Appearance = {
  race: string;
  className: string;
  skinTone: number;
  hairStyle: number;
  hairColor: number;
  dyePrimary: number;
  dyeSecondary: number;
};

const SKIN_TONES = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0x5c3317, 0xc0c0c8];

export function skinColor(tone: number): number {
  return SKIN_TONES[Math.max(0, Math.min(SKIN_TONES.length - 1, tone))] ?? SKIN_TONES[2]!;
}

/** Draw a richly shaded top-down character into a Phaser Graphics object. */
export function drawCharacter(
  g: Phaser.GameObjects.Graphics,
  appearance: Appearance,
  dir: number,
  frame: number,
  scale = 1,
) {
  g.clear();
  const skin = skinColor(appearance.skinTone);
  const hair = hslToHex(appearance.hairColor, 0.55, 0.35);
  const primary = hslToHex(appearance.dyePrimary, 0.45, 0.32);
  const secondary = hslToHex(appearance.dyeSecondary, 0.4, 0.28);
  const metal = appearance.className === "Warrior" ? PALETTE.steel : PALETTE.leather;
  const breath = Math.sin(frame * 0.15) * 0.6;
  const walk = Math.sin(frame * 0.35) * 2.2;

  // Ground shadow
  g.fillStyle(PALETTE.shadow, 0.45);
  g.fillEllipse(0, 10 * scale, 18 * scale, 8 * scale);

  // Cloak / cape silhouette
  g.fillStyle(shade(secondary, 0.75), 1);
  g.fillRoundedRect(-11 * scale, -4 * scale + breath, 22 * scale, 16 * scale, 4 * scale);
  g.fillStyle(secondary, 1);
  g.fillRoundedRect(-9 * scale, -6 * scale + breath, 18 * scale, 14 * scale, 3 * scale);

  // Legs with walk cycle
  const legOff = dir % 2 === 0 ? walk : -walk;
  g.fillStyle(shade(primary, 0.7), 1);
  g.fillRoundedRect((-7 + legOff * 0.15) * scale, 6 * scale, 5 * scale, 8 * scale, 2);
  g.fillRoundedRect((2 - legOff * 0.15) * scale, 6 * scale, 5 * scale, 8 * scale, 2);

  // Torso armor / robe
  g.fillStyle(primary, 1);
  g.fillRoundedRect(-8 * scale, -8 * scale + breath, 16 * scale, 14 * scale, 3 * scale);
  g.fillStyle(shade(primary, 1.25), 0.55);
  g.fillRoundedRect(-6 * scale, -7 * scale + breath, 6 * scale, 10 * scale, 2 * scale);

  // Class accent
  if (appearance.className === "Mage" || appearance.className === "Warlock") {
    g.lineStyle(1.5 * scale, PALETTE.runeGlow, 0.85);
    g.strokeCircle(0, -2 * scale + breath, 5 * scale);
    g.fillStyle(PALETTE.rune, 0.5);
    g.fillCircle(0, -2 * scale + breath, 2.5 * scale);
  }
  if (appearance.className === "Warrior") {
    g.fillStyle(metal, 1);
    g.fillRoundedRect(-9 * scale, -6 * scale + breath, 18 * scale, 4 * scale, 1);
    g.fillStyle(shade(metal, 1.3), 0.6);
    g.fillRect(-8 * scale, -5.5 * scale + breath, 16 * scale, 1.5 * scale);
  }
  if (appearance.className === "Cleric") {
    g.fillStyle(PALETTE.gold, 1);
    g.fillCircle(0, -3 * scale + breath, 2.2 * scale);
  }

  // Head
  g.fillStyle(skin, 1);
  g.fillCircle(0, -12 * scale + breath * 0.5, 6.5 * scale);
  g.fillStyle(shade(skin, 1.15), 0.4);
  g.fillCircle(-1.5 * scale, -13.5 * scale + breath * 0.5, 2.5 * scale);

  // Hair
  g.fillStyle(hair, 1);
  if (appearance.hairStyle === 0) {
    g.fillEllipse(0, -15 * scale + breath * 0.5, 13 * scale, 7 * scale);
  } else if (appearance.hairStyle === 1) {
    g.fillTriangle(
      -7 * scale,
      -12 * scale,
      0,
      -20 * scale + breath,
      7 * scale,
      -12 * scale,
    );
  } else {
    g.fillEllipse(0, -14 * scale + breath * 0.5, 14 * scale, 8 * scale);
    g.fillRect(-7 * scale, -12 * scale, 3 * scale, 8 * scale);
    g.fillRect(4 * scale, -12 * scale, 3 * scale, 8 * scale);
  }

  // Facing indicator / eyes
  const eyeY = -12.5 * scale + breath * 0.5;
  const eyeDX = dir === 1 ? 2 : dir === 3 ? -2 : 0;
  g.fillStyle(PALETTE.void, 1);
  g.fillCircle((-2 + eyeDX) * scale, eyeY, 1.1 * scale);
  g.fillCircle((2 + eyeDX) * scale, eyeY, 1.1 * scale);
  g.fillStyle(0xffffff, 0.7);
  g.fillCircle((-1.7 + eyeDX) * scale, eyeY - 0.4 * scale, 0.4 * scale);

  // Weapon by class (simple silhouette)
  drawWeapon(g, appearance.className, dir, frame, scale);
}

function drawWeapon(
  g: Phaser.GameObjects.Graphics,
  className: string,
  dir: number,
  frame: number,
  scale: number,
) {
  const swing = Math.sin(frame * 0.4) * 0.15;
  const side = dir === 3 ? -1 : 1;
  if (className === "Warrior") {
    g.lineStyle(2.5 * scale, PALETTE.steel, 1);
    g.lineBetween(8 * side * scale, -4 * scale, (14 + swing * 10) * side * scale, (-16 + swing * 8) * scale);
    g.fillStyle(PALETTE.gold, 1);
    g.fillCircle(8 * side * scale, -4 * scale, 2 * scale);
  } else if (className === "Mage" || className === "Warlock") {
    g.lineStyle(2 * scale, PALETTE.bark, 1);
    g.lineBetween(7 * side * scale, 4 * scale, 9 * side * scale, -18 * scale);
    g.fillStyle(className === "Warlock" ? PALETTE.rune : PALETTE.emberHot, 0.9);
    g.fillCircle(9 * side * scale, -18 * scale, 3.5 * scale);
  } else if (className === "Rogue") {
    g.fillStyle(PALETTE.steel, 1);
    g.fillTriangle(
      8 * side * scale,
      -2 * scale,
      16 * side * scale,
      -8 * scale,
      10 * side * scale,
      2 * scale,
    );
  } else if (className === "Ranger") {
    g.lineStyle(1.5 * scale, PALETTE.bark, 1);
    g.beginPath();
    g.arc(9 * side * scale, -2 * scale, 8 * scale, -1.2, 1.2);
    g.strokePath();
    g.lineStyle(1 * scale, PALETTE.bone, 0.9);
    g.lineBetween(9 * side * scale, -8 * scale, 9 * side * scale, 4 * scale);
  } else if (className === "Cleric") {
    g.fillStyle(PALETTE.steelDark, 1);
    g.fillRoundedRect(7 * side * scale, -10 * scale, 5 * scale, 14 * scale, 1);
    g.fillStyle(PALETTE.gold, 1);
    g.fillRect(8 * side * scale, -12 * scale, 3 * scale, 3 * scale);
  }
}

export function drawEnemy(
  g: Phaser.GameObjects.Graphics,
  silhouette: string,
  primary: number,
  secondary: number,
  frame: number,
  phase = 1,
  scale = 1,
) {
  g.clear();
  const bob = Math.sin(frame * 0.12) * 1.2;
  g.fillStyle(PALETTE.shadow, 0.4);
  g.fillEllipse(0, 10 * scale, 16 * scale * (phase > 1 ? 1.2 : 1), 7 * scale);

  if (silhouette === "goblin") {
    g.fillStyle(primary, 1);
    g.fillCircle(0, -2 * scale + bob, 9 * scale);
    g.fillStyle(secondary, 1);
    g.fillTriangle(-10 * scale, -6 * scale, -4 * scale, -14 * scale, -2 * scale, -4 * scale);
    g.fillTriangle(10 * scale, -6 * scale, 4 * scale, -14 * scale, 2 * scale, -4 * scale);
    g.fillStyle(PALETTE.emberHot, 1);
    g.fillCircle(-3 * scale, -3 * scale + bob, 1.8 * scale);
    g.fillCircle(3 * scale, -3 * scale + bob, 1.8 * scale);
  } else if (silhouette === "wolf") {
    g.fillStyle(primary, 1);
    g.fillEllipse(0, 0 + bob, 22 * scale, 12 * scale);
    g.fillCircle(10 * scale, -4 * scale + bob, 6 * scale);
    g.fillStyle(secondary, 1);
    g.fillTriangle(8 * scale, -8 * scale, 6 * scale, -14 * scale, 12 * scale, -8 * scale);
    g.fillTriangle(14 * scale, -8 * scale, 12 * scale, -13 * scale, 16 * scale, -6 * scale);
    g.fillStyle(PALETTE.bone, 1);
    g.fillCircle(12 * scale, -4 * scale + bob, 1.2 * scale);
  } else if (silhouette === "skeleton") {
    g.fillStyle(PALETTE.bone, 1);
    g.fillCircle(0, -10 * scale + bob, 6 * scale);
    g.fillRoundedRect(-5 * scale, -4 * scale + bob, 10 * scale, 12 * scale, 2);
    g.lineStyle(2 * scale, PALETTE.bone, 1);
    g.lineBetween(-8 * scale, 0, -14 * scale, 6 * scale);
    g.lineBetween(8 * scale, 0, 14 * scale, 6 * scale);
    g.fillStyle(PALETTE.blood, 1);
    g.fillCircle(-2 * scale, -10 * scale + bob, 1.5 * scale);
    g.fillCircle(2 * scale, -10 * scale + bob, 1.5 * scale);
  } else if (silhouette === "orc") {
    g.fillStyle(primary, 1);
    g.fillRoundedRect(-10 * scale, -8 * scale + bob, 20 * scale, 18 * scale, 4 * scale);
    g.fillCircle(0, -12 * scale + bob, 8 * scale);
    g.fillStyle(secondary, 1);
    g.fillTriangle(-6 * scale, -10 * scale, -2 * scale, -6 * scale, -8 * scale, -4 * scale);
    g.fillTriangle(6 * scale, -10 * scale, 2 * scale, -6 * scale, 8 * scale, -4 * scale);
  } else if (silhouette === "troll") {
    const s = scale * 1.4;
    g.fillStyle(primary, 1);
    g.fillRoundedRect(-12 * s, -10 * s + bob, 24 * s, 22 * s, 5 * s);
    g.fillCircle(0, -16 * s + bob, 10 * s);
    g.fillStyle(secondary, 0.7);
    g.fillEllipse(0, -2 * s + bob, 16 * s, 10 * s);
  } else if (silhouette === "mage") {
    g.fillStyle(secondary, 1);
    g.fillTriangle(-10 * scale, 10 * scale, 0, -18 * scale + bob, 10 * scale, 10 * scale);
    g.fillStyle(primary, 1);
    g.fillCircle(0, -12 * scale + bob, 5 * scale);
    g.fillStyle(PALETTE.runeGlow, 0.8);
    g.fillCircle(6 * scale, -6 * scale + bob, 3 * scale);
  } else if (silhouette === "dragon") {
    const s = scale * (1 + (phase - 1) * 0.25);
    g.fillStyle(primary, 1);
    g.fillEllipse(0, 0 + bob, 36 * s, 16 * s);
    g.fillCircle(16 * s, -6 * s + bob, 10 * s);
    g.fillStyle(secondary, 0.85);
    g.fillTriangle(-4 * s, -4 * s, -20 * s, -18 * s * phase, 4 * s, -8 * s);
    g.fillTriangle(4 * s, -4 * s, 8 * s, -20 * s * phase, 14 * s, -6 * s);
    g.fillStyle(PALETTE.emberHot, 0.9);
    g.fillCircle(20 * s, -6 * s + bob, 2.5 * s);
  } else if (silhouette === "slime") {
    g.fillStyle(primary, 0.85);
    g.fillEllipse(0, 2 * scale + bob, 18 * scale, 14 * scale);
    g.fillStyle(shade(primary, 1.3), 0.5);
    g.fillEllipse(-3 * scale, -2 * scale + bob, 8 * scale, 6 * scale);
    g.fillStyle(PALETTE.void, 1);
    g.fillCircle(-3 * scale, 0 + bob, 1.8 * scale);
    g.fillCircle(4 * scale, 0 + bob, 1.8 * scale);
  } else {
    g.fillStyle(primary, 1);
    g.fillCircle(0, 0 + bob, 10 * scale);
  }
}

export function drawTerrainTile(
  g: Phaser.GameObjects.Graphics,
  biome: string,
  x: number,
  y: number,
  size: number,
  variant: number,
) {
  let base = PALETTE.moss;
  let accent = PALETTE.fern;
  if (biome === "ruins") {
    base = PALETTE.stone;
    accent = PALETTE.stoneLight;
  } else if (biome === "swamp") {
    base = 0x1a2f24;
    accent = 0x3a5a40;
  } else if (biome === "volcanic") {
    base = 0x2a1a18;
    accent = 0x5a3030;
  } else if (biome === "crater") {
    base = 0x1a1518;
    accent = 0x4a3038;
  }

  g.fillStyle(shade(base, 0.85 + (variant % 5) * 0.03), 1);
  g.fillRect(x, y, size, size);
  g.fillStyle(accent, 0.15 + (variant % 3) * 0.05);
  g.fillCircle(x + size * 0.3, y + size * 0.4, size * 0.15);
  g.fillCircle(x + size * 0.7, y + size * 0.65, size * 0.1);

  if (biome === "forest" && variant % 7 === 0) {
    g.fillStyle(PALETTE.bark, 1);
    g.fillRect(x + size * 0.45, y + size * 0.4, size * 0.1, size * 0.45);
    g.fillStyle(PALETTE.fern, 0.9);
    g.fillCircle(x + size * 0.5, y + size * 0.35, size * 0.28);
    g.fillStyle(PALETTE.leaf, 0.7);
    g.fillCircle(x + size * 0.4, y + size * 0.3, size * 0.18);
  }
  if (biome === "ruins" && variant % 5 === 0) {
    g.fillStyle(PALETTE.stoneLight, 0.7);
    g.fillRect(x + 4, y + 4, size - 8, size * 0.25);
    g.fillStyle(PALETTE.rune, 0.35);
    g.fillRect(x + size * 0.3, y + 8, size * 0.4, 3);
  }
}

/** Generate an SVG data-URL item icon. */
export function itemIconDataUrl(itemId: string, hue: number, rarity: string): string {
  const glow =
    rarity === "legendary"
      ? "#ff8000"
      : rarity === "epic"
        ? "#a335ee"
        : rarity === "rare"
          ? "#0070dd"
          : rarity === "uncommon"
            ? "#1eff00"
            : "#888";
  const fill = `hsl(${hue}, 55%, 42%)`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
  <defs>
    <radialGradient id="g" cx="35%" cy="30%" r="70%">
      <stop offset="0%" stop-color="#fff" stop-opacity="0.35"/>
      <stop offset="100%" stop-color="${fill}"/>
    </radialGradient>
    <filter id="glow"><feGaussianBlur stdDeviation="2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  </defs>
  <rect x="4" y="4" width="56" height="56" rx="8" fill="#12161f" stroke="${glow}" stroke-width="2"/>
  <rect x="10" y="10" width="44" height="44" rx="6" fill="url(#g)" filter="url(#glow)"/>
  <path d="M32 16 L40 28 L32 48 L24 28 Z" fill="#e8dcc8" opacity="0.85"/>
  <circle cx="32" cy="28" r="4" fill="${glow}"/>
  <text x="32" y="58" text-anchor="middle" font-size="6" fill="${glow}" font-family="serif">${itemId.slice(0, 6)}</text>
</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
