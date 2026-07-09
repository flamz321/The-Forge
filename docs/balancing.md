# The Forge — Combat, Progression & Economy Balancing

All formulas live in `@forge/shared` and are enforced server-side.

## Experience Curve (Level 0 → 100)

$$
XP_{required}(L) = \lfloor 100 L^{3} + 500 L^{2} + 1200 L + 1000 \rfloor
$$

| Level band | Feel | Approx XP to next |
|---|---|---|
| 0–10 | Snappy onboarding | 1k–16k |
| 11–40 | Steady adventure | 20k–400k |
| 41–70 | Dedicated grind | 0.5M–4M |
| 71–100 | Endgame prestige | multi-million |

## Health & Mana

- `maxHP = 50 + CON×8 + level×12`
- `maxMana = 30 + INT×6 + WIS×4 + level×8`

## Damage (d20-inspired)

```
base = weaponBase + floor(primaryStat × 0.6) + floor(level × 0.8)
variance = 0.85 + (d20/20) × 0.3
damage = floor(base × variance × abilityMultiplier)
crit (5% or nat 20) → ×1.75
```

Armor mitigation: `final = damage × (100 / (100 + armor))`

## Enemy Rewards

- XP: `(25 + L×18 + L²×0.4) × levelMod × tier`
- Gold: `floor(3 + L×1.8 + rng×L)`
- Drop chance by rarity: common 35%, uncommon 12%, rare 4%, epic 0.8%, legendary 0.1%

## Crafting

- Success rate per recipe (0.5–0.95). Failure consumes 50% materials.
- Quality tiers on success roll ≥ 0.95: +1 rarity step (capped at epic for craftable gear).
- Gold sink: recipe `goldCost` + repair (`itemSellPrice × 0.15` per death durability loss).

## Economy Sinks

1. Crafting gold costs
2. Repair after death (durability)
3. Marketplace listing tax (2.5% onchain feeBps)
4. Guild creation (500 gold) + weekly upkeep (50 gold)
5. Mount/pet feed (daily gold)

## Economy Sources

1. Mob kills / world bosses
2. Quest turn-ins
3. Gathering nodes (herbs, ore)
4. Marketplace sales (FORGE token / gold hybrid)

## PvP

- Open-world PvP zones: full loot of carried gold (capped 5%), no equipment drop.
- Duels: consensual, no loot, bragging rights + leaderboard rating ±25 Elo.
