import { useState } from "react";
import { RECIPES, ITEM_MAP } from "@forge/shared";
import { api } from "@/lib/api/client";
import { useGameStore } from "@/stores/gameStore";

export function CraftingPanel() {
  const open = useGameStore((s) => s.craftingOpen);
  const toggle = useGameStore((s) => s.toggle);
  const token = useGameStore((s) => s.token);
  const character = useGameStore((s) => s.activeCharacter);
  const [status, setStatus] = useState<string | null>(null);

  if (!open) return null;

  async function craft(recipeId: string) {
    if (!character || !token) return;
    try {
      const res = await api<{ success: boolean; outputId: string | null }>("/api/game/craft", {
        method: "POST",
        token,
        body: JSON.stringify({ characterId: character.id, recipeId }),
      });
      setStatus(
        res.success
          ? `Success — forged ${ITEM_MAP[res.outputId!]?.name ?? res.outputId}`
          : "The forge sputters — materials partially lost.",
      );
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Craft failed");
    }
  }

  return (
    <div className="absolute left-1/2 top-1/2 z-40 w-full max-w-md -translate-x-1/2 -translate-y-1/2">
      <div className="forge-panel rune-border p-4">
        <div className="mb-3 flex justify-between">
          <h2 className="font-display text-xl text-forge-gold">Crafting</h2>
          <button className="font-ui text-xs text-forge-mist" onClick={() => toggle("craftingOpen")}>
            Close
          </button>
        </div>
        <div className="space-y-3">
          {RECIPES.map((r) => (
            <div key={r.id} className="rounded-sm border border-forge-fern/30 bg-forge-void/50 p-3">
              <div className="font-ui text-sm text-forge-bone">{r.name}</div>
              <div className="font-ui text-xs text-forge-mist">
                {r.ingredients.map((i) => `${i.amount}× ${ITEM_MAP[i.itemId]?.name ?? i.itemId}`).join(", ")}
                {" · "}
                {r.goldCost}g · {(r.successRate * 100).toFixed(0)}% · Lv{r.minLevel}+
              </div>
              <button className="forge-btn mt-2 !py-1 text-xs" onClick={() => craft(r.id)}>
                Craft
              </button>
            </div>
          ))}
        </div>
        {status && <p className="mt-3 font-ui text-xs text-forge-fern">{status}</p>}
      </div>
    </div>
  );
}
