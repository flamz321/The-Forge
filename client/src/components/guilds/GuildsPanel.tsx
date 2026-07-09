import { useEffect, useState } from "react";
import { api } from "@/lib/api/client";
import { useGameStore } from "@/stores/gameStore";

type Guild = {
  id: string;
  name: string;
  tag: string;
  description: string;
  memberCount: number;
  treasuryGold: string;
};

export function GuildsPanel() {
  const open = useGameStore((s) => s.guildsOpen);
  const toggle = useGameStore((s) => s.toggle);
  const token = useGameStore((s) => s.token);
  const character = useGameStore((s) => s.activeCharacter);
  const [guilds, setGuilds] = useState<Guild[]>([]);
  const [name, setName] = useState("");
  const [tag, setTag] = useState("");
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    api<{ guilds: Guild[] }>("/api/game/guilds").then((d) => setGuilds(d.guilds));
  }, [open]);

  if (!open) return null;

  async function create() {
    if (!character || !token) return;
    try {
      await api("/api/game/guilds", {
        method: "POST",
        token,
        body: JSON.stringify({ name, tag, characterId: character.id }),
      });
      setStatus("Guild founded (500 gold sunk).");
      const d = await api<{ guilds: Guild[] }>("/api/game/guilds");
      setGuilds(d.guilds);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed");
    }
  }

  return (
    <div className="absolute left-1/2 top-1/2 z-40 w-full max-w-md -translate-x-1/2 -translate-y-1/2">
      <div className="forge-panel rune-border p-4">
        <div className="mb-3 flex justify-between">
          <h2 className="font-display text-xl text-forge-gold">Guilds</h2>
          <button className="font-ui text-xs text-forge-mist" onClick={() => toggle("guildsOpen")}>
            Close
          </button>
        </div>
        <div className="mb-4 space-y-2">
          {guilds.map((g) => (
            <div key={g.id} className="rounded-sm border border-forge-fern/30 bg-forge-void/50 p-2">
              <div className="font-ui text-sm text-forge-bone">
                [{g.tag}] {g.name}
              </div>
              <div className="font-ui text-xs text-forge-mist">
                {g.memberCount} members · treasury {g.treasuryGold}g
              </div>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-[1fr_80px] gap-2">
          <input className="forge-input" placeholder="Guild name" value={name} onChange={(e) => setName(e.target.value)} />
          <input className="forge-input" placeholder="TAG" value={tag} onChange={(e) => setTag(e.target.value)} maxLength={6} />
        </div>
        <button className="forge-btn mt-2 w-full" onClick={create}>
          Found Guild (500g)
        </button>
        {status && <p className="mt-2 font-ui text-xs text-forge-fern">{status}</p>}
      </div>
    </div>
  );
}
