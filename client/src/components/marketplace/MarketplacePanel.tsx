import { useEffect, useState } from "react";
import { ITEM_MAP } from "@forge/shared";
import { api } from "@/lib/api/client";
import { useGameStore } from "@/stores/gameStore";
import { itemIconDataUrl } from "@/game/assets/procedural";

type Listing = {
  id: string;
  itemTypeId: string;
  amount: number;
  priceGold: string | null;
};

export function MarketplacePanel() {
  const open = useGameStore((s) => s.marketplaceOpen);
  const toggle = useGameStore((s) => s.toggle);
  const token = useGameStore((s) => s.token);
  const character = useGameStore((s) => s.activeCharacter);
  const [listings, setListings] = useState<Listing[]>([]);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    api<{ listings: Listing[] }>("/api/game/marketplace").then((d) => setListings(d.listings));
  }, [open]);

  if (!open) return null;

  async function buy(listingId: string) {
    if (!character || !token) return;
    try {
      await api("/api/game/marketplace/buy", {
        method: "POST",
        token,
        body: JSON.stringify({ listingId, characterId: character.id }),
      });
      setStatus("Purchase complete.");
      const d = await api<{ listings: Listing[] }>("/api/game/marketplace");
      setListings(d.listings);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Buy failed");
    }
  }

  return (
    <div className="absolute left-1/2 top-1/2 z-40 w-full max-w-xl -translate-x-1/2 -translate-y-1/2">
      <div className="forge-panel rune-border p-4">
        <div className="mb-3 flex justify-between">
          <h2 className="font-display text-xl text-forge-gold">Marketplace</h2>
          <button className="font-ui text-xs text-forge-mist" onClick={() => toggle("marketplaceOpen")}>
            Close
          </button>
        </div>
        <p className="mb-3 font-body text-xs text-forge-mist">
          Soft-currency listings settle offchain. Tokenized assets use ItemMarketplace.sol on
          Robinhood Chain (FORGE ERC-20).
        </p>
        <div className="max-h-80 space-y-2 overflow-y-auto">
          {listings.map((l) => {
            const def = ITEM_MAP[l.itemTypeId];
            return (
              <div
                key={l.id}
                className="flex items-center gap-3 rounded-sm border border-forge-fern/30 bg-forge-void/60 p-2"
              >
                <img
                  src={itemIconDataUrl(l.itemTypeId, def?.iconHue ?? 40, def?.rarity ?? "common")}
                  className="h-10 w-10"
                  alt=""
                />
                <div className="flex-1">
                  <div className="font-ui text-sm text-forge-bone">
                    {def?.name ?? l.itemTypeId} ×{l.amount}
                  </div>
                  <div className="font-ui text-xs text-forge-gold">{l.priceGold} gold</div>
                </div>
                <button className="forge-btn !px-3 !py-1 text-xs" onClick={() => buy(l.id)}>
                  Buy
                </button>
              </div>
            );
          })}
          {listings.length === 0 && (
            <p className="font-ui text-sm text-forge-mist">No active listings.</p>
          )}
        </div>
        {status && <p className="mt-2 font-ui text-xs text-forge-fern">{status}</p>}
      </div>
    </div>
  );
}
