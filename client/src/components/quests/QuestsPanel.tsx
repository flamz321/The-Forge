import { useEffect, useState } from "react";
import { api } from "@/lib/api/client";
import { useGameStore } from "@/stores/gameStore";

type Quest = {
  id: string;
  name: string;
  description: string;
  zoneId: string;
  minLevel: number;
  rewards: unknown;
};

export function QuestsPanel() {
  const open = useGameStore((s) => s.questsOpen);
  const toggle = useGameStore((s) => s.toggle);
  const token = useGameStore((s) => s.token);
  const [quests, setQuests] = useState<Quest[]>([]);

  useEffect(() => {
    if (!open || !token) return;
    api<{ quests: Quest[] }>("/api/game/quests", { token }).then((d) => setQuests(d.quests));
  }, [open, token]);

  if (!open) return null;

  return (
    <div className="absolute left-1/2 top-1/2 z-40 w-full max-w-md -translate-x-1/2 -translate-y-1/2">
      <div className="forge-panel rune-border p-4">
        <div className="mb-3 flex justify-between">
          <h2 className="font-display text-xl text-forge-gold">Quests</h2>
          <button className="font-ui text-xs text-forge-mist" onClick={() => toggle("questsOpen")}>
            Close
          </button>
        </div>
        <div className="max-h-96 space-y-3 overflow-y-auto">
          {quests.map((q) => (
            <div key={q.id} className="rounded-sm border border-forge-rune/30 bg-forge-void/50 p-3">
              <div className="font-display text-base text-forge-gold">{q.name}</div>
              <div className="font-ui text-[10px] uppercase tracking-wider text-forge-mist">
                {q.zoneId} · Lv{q.minLevel}+
              </div>
              <p className="mt-1 font-body text-sm text-forge-bone/90">{q.description}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
