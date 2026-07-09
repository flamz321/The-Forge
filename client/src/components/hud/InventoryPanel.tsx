import { useEffect, useState } from "react";
import { ITEM_MAP, RARITY_COLORS } from "@forge/shared";
import { api } from "@/lib/api/client";
import { useGameStore } from "@/stores/gameStore";
import { itemIconDataUrl } from "@/game/assets/procedural";

type InvItem = {
  id: string;
  itemTypeId: string;
  amount: number;
  slotIndex: number | null;
};

export function InventoryPanel() {
  const open = useGameStore((s) => s.inventoryOpen);
  const toggle = useGameStore((s) => s.toggle);
  const token = useGameStore((s) => s.token);
  const character = useGameStore((s) => s.activeCharacter);
  const sheetOpen = useGameStore((s) => s.characterSheetOpen);
  const [items, setItems] = useState<InvItem[]>([]);
  const [gold, setGold] = useState("0");
  const [tip, setTip] = useState<string | null>(null);

  useEffect(() => {
    if ((!open && !sheetOpen) || !character || !token) return;
    api<{ inventory: InvItem[]; gold: string }>(`/api/game/inventory/${character.id}`, {
      token,
    }).then((d) => {
      setItems(d.inventory);
      setGold(d.gold);
    }).catch(console.error);
  }, [open, sheetOpen, character, token]);

  if (!open && !sheetOpen) return null;

  return (
    <div className="absolute left-1/2 top-1/2 z-40 w-full max-w-lg -translate-x-1/2 -translate-y-1/2">
      <div className="forge-panel rune-border p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-xl text-forge-gold">
            {sheetOpen && !open ? "Character" : "Inventory"}
          </h2>
          <button
            className="font-ui text-xs text-forge-mist"
            onClick={() => {
              if (open) toggle("inventoryOpen");
              if (sheetOpen) toggle("characterSheetOpen");
            }}
          >
            Close
          </button>
        </div>
        <p className="mb-3 font-ui text-xs text-forge-mist">Forge Gold · {gold}</p>
        {sheetOpen && character && (
          <div className="mb-4 grid grid-cols-3 gap-2 font-ui text-xs">
            {(
              [
                "strength",
                "dexterity",
                "constitution",
                "intelligence",
                "wisdom",
                "charisma",
              ] as const
            ).map((stat) => (
              <div key={stat} className="rounded-sm border border-forge-fern/30 bg-forge-void/50 p-2">
                <div className="uppercase text-forge-mist">{stat.slice(0, 3)}</div>
                <div className="text-forge-bone">
                  {String(
                    (character as unknown as Record<string, number | undefined>)[stat] ?? "—",
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
        {open && (
          <div className="grid grid-cols-8 gap-1.5">
            {Array.from({ length: 40 }).map((_, i) => {
              const item = items.find((it) => it.slotIndex === i) ?? items[i];
              const def = item ? ITEM_MAP[item.itemTypeId] : null;
              return (
                <div
                  key={i}
                  className="relative flex h-12 w-12 items-center justify-center rounded-sm border border-forge-fern/30 bg-forge-void/70"
                  style={{
                    boxShadow: def
                      ? `inset 0 0 10px ${RARITY_COLORS[def.rarity]}55`
                      : undefined,
                  }}
                  onMouseEnter={() =>
                    setTip(def ? `${def.name} ×${item!.amount}\n${def.description}` : null)
                  }
                  onMouseLeave={() => setTip(null)}
                >
                  {def && item && (
                    <>
                      <img
                        src={itemIconDataUrl(def.id, def.iconHue, def.rarity)}
                        alt={def.name}
                        className="h-9 w-9"
                      />
                      {item.amount > 1 && (
                        <span className="absolute bottom-0 right-0 font-ui text-[9px] text-forge-bone">
                          {item.amount}
                        </span>
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
        {tip && (
          <pre className="mt-3 whitespace-pre-wrap rounded-sm border border-forge-rune/40 bg-forge-void p-2 font-ui text-xs text-forge-bone">
            {tip}
          </pre>
        )}
      </div>
    </div>
  );
}
