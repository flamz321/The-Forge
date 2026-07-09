# The Forge

AAA-quality dark-fantasy D&D MMORPG for the browser. Identity and marketplace settle on **Robinhood Chain** (Arbitrum Orbit L2, Chain ID `4663` mainnet / `46630` testnet, ETH gas). Movement, combat, inventory, crafting, quests, and leveling run on a **server-authoritative** Node.js + Socket.io backend with PostgreSQL (Prisma).

All in-game art is generated in code (Phaser Graphics, SVG data-URLs, particles, tweens) — no external sprite sheets required.

## Monorepo

```
/
├── client/                 # Vite + React 18 + Tailwind + Phaser 3 + Wagmi
│   └── src/game/assets/    # Procedural AAA character/enemy/terrain/icon generators
├── server/                 # Express + Socket.io + Prisma + combat/world sim
├── shared/                 # Balance formulas, items, abilities, enemies, XP curve
├── contracts/              # Foundry — ForgeToken, CharacterRegistry, ItemMarketplace
├── docs/balancing.md       # Explicit combat/economy formulas
├── docker-compose.yml
└── ecosystem.config.cjs    # PM2 for Hostinger VPS
```

## Quick Start

```bash
cp .env.example .env
# Edit DATABASE_URL, JWT_SECRET, RPC_URL, BOOTSTRAP_ADMINS

docker compose up -d postgres
npm install
npm run build:shared
npm run db:generate
npm run db:push
npm run db:seed

# Terminal A
npm run dev:server

# Terminal B
npm run dev:client
```

Open `http://localhost:5173`. Connect MetaMask (Robinhood Chain), sign the EIP-712 challenge, create a character (check “Skip onchain mint” until contracts are deployed), enter the world.

### Controls

| Key | Action |
|---|---|
| WASD / Arrows | Move |
| Click enemy | Attack with selected ability |
| 1–5 | Select ability |
| I / C / M / K / Q / G | Inventory / Character / Market / Craft / Quests / Guilds |

## Environment

See `.env.example`. Critical vars:

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection |
| `JWT_SECRET` | ≥32 char secret for sessions |
| `CHAIN_ID` / `RPC_URL` | Robinhood Chain RPC |
| `CHARACTER_REGISTRY_ADDRESS` | Onchain character mint |
| `ITEM_MARKETPLACE_ADDRESS` | FORGE-token marketplace |
| `FORGE_TOKEN_ADDRESS` | Native utility ERC-20 |
| `BOOTSTRAP_ADMINS` | Comma-separated wallets granted `superadmin` |
| `VITE_*` | Client mirrors of chain/API endpoints |

## Auth Flow

1. Wallet connects via Wagmi (injected / MetaMask).
2. `POST /api/auth/challenge` → EIP-712 typed data (wallet, nonce, timestamps, chainId).
3. Wallet signs; `POST /api/auth/verify` validates with viem and issues JWT.
4. Banned/suspended wallets are rejected on HTTP and Socket.io middleware.
5. Character creation writes Prisma rows; optional `CharacterRegistry.registerCharacter` onchain.
6. Socket `auth:hello` loads the character into the authoritative world sim.

## Leveling (0 → 100)

$$XP_{required}(L)=\lfloor 100L^{3}+500L^{2}+1200L+1000\rfloor$$

Implemented in `@forge/shared` and `server/src/game/levelingEngine.ts` (`addXp`), cached in `xp_level_cache` for SQL routes (`GET /api/admin/xp-curve`).

## Smart Contracts

```bash
cd contracts
forge install foundry-rs/forge-std OpenZeppelin/openzeppelin-contracts --no-commit
forge build
forge test
```

- `ForgeToken.sol` — capped ERC-20, pausable, Ownable2Step
- `CharacterRegistry.sol` — unique usernames + starter class, pausable
- `ItemMarketplace.sol` — escrow ERC-721/1155, settle in FORGE, fee + pause circuit-breaker

## Admin Panel

Wallets in `admins` (or `BOOTSTRAP_ADMINS`) receive `isAdmin` on JWT. UI at in-app **Admin**:

- `banPlayer` / suspend with duration
- `adjustPlayerStats` (level, XP, gold, D&D attrs)
- `spawnItem`
- Onchain `pause()` / `unpause()` for registry & marketplace

## Testing Guide

1. **Wallet login** — connect, sign challenge, JWT stored in `localStorage`.
2. **Character create** — race/class/dyes; starter gear granted.
3. **Combat loop** — click goblins in Ember Grove; floating combat text + XP/gold.
4. **Crafting** — gather Emberleaf (starter) → brew potion at Crafting (K).
5. **Marketplace** — list/buy with Forge Gold via `/api/game/marketplace/*`.
6. **Onchain market** — deploy contracts, set addresses, list/buy with FORGE via `ItemMarketplace`.
7. **Admin** — set `BOOTSTRAP_ADMINS`, re-login, ban/adjust/spawn, pause contracts.

## Asset Generation Notes

- Characters/enemies: `client/src/game/assets/procedural.ts` (`drawCharacter`, `drawEnemy`).
- Terrain: procedural tiles per biome with trees/ruins accents.
- Item icons: SVG data-URLs with rarity glow (`itemIconDataUrl`).
- VFX: soft particle fireflies, hit bursts, screen shake, camera flash on level-up.
- Extend by adding silhouettes in `drawEnemy` and entries in `shared/src/enemies.ts`.

## Production (Hostinger VPS)

```bash
npm run build
npm run db:migrate
pm2 start ecosystem.config.cjs
# or: docker compose up -d --build
```

Serve the Vite `client/dist` behind nginx; proxy `/api` and `/socket.io` to the Node server on `:4000`.

## Recommended Next Steps

1. Deploy Foundry contracts to Robinhood testnet; wire addresses into `.env`.
2. Index `CharacterRegistered` events to auto-seed DB (listener stub-ready via RPC poll).
3. Expand zones, raid instances, and multi-phase boss telegraphs.
4. Add housing instances + mount/pet entity drawers.
5. Harden anti-cheat (speed/ability rate limits already partially enforced in world sim).
6. Seasonal leaderboards and guild treasury onchain hooks.
