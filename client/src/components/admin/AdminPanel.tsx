import { useEffect, useState } from "react";
import { useWriteContract } from "wagmi";
import { api } from "@/lib/api/client";
import { useGameStore } from "@/stores/gameStore";
import { CONTRACTS, characterRegistryAbi, marketplaceAbi } from "@/lib/wagmi/wagmi";

type PlayerRow = {
  id: string;
  username: string;
  level: number;
  gold: string;
  experience: string;
  isBanned: boolean;
  banReason: string | null;
  account: { walletAddress: string; isBanned: boolean };
};

export function AdminPanel() {
  const token = useGameStore((s) => s.token);
  const setScreen = useGameStore((s) => s.setScreen);
  const [players, setPlayers] = useState<PlayerRow[]>([]);
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<PlayerRow | null>(null);
  const [reason, setReason] = useState("Cheating / exploitation");
  const [duration, setDuration] = useState(0);
  const [statField, setStatField] = useState("gold");
  const [statValue, setStatValue] = useState("1000");
  const [itemTypeId, setItemTypeId] = useState("potion_health_minor");
  const [itemAmount, setItemAmount] = useState(1);
  const [logs, setLogs] = useState<unknown[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const { writeContractAsync } = useWriteContract();

  async function refresh() {
    if (!token) return;
    const data = await api<{ players: PlayerRow[] }>(
      `/api/admin/players${q ? `?q=${encodeURIComponent(q)}` : ""}`,
      { token },
    );
    setPlayers(data.players);
    const logData = await api<{ logs: unknown[] }>("/api/admin/logs", { token });
    setLogs(logData.logs);
  }

  useEffect(() => {
    refresh().catch(console.error);
  }, [token]);

  async function ban() {
    if (!selected || !token) return;
    await api("/api/admin/ban", {
      method: "POST",
      token,
      body: JSON.stringify({
        walletAddress: selected.account.walletAddress,
        reason,
        durationSeconds: duration > 0 ? duration : null,
      }),
    });
    setStatus(duration > 0 ? "Player suspended." : "Player banned.");
    await refresh();
  }

  async function unban() {
    if (!selected || !token) return;
    await api("/api/admin/unban", {
      method: "POST",
      token,
      body: JSON.stringify({ walletAddress: selected.account.walletAddress }),
    });
    setStatus("Player unbanned.");
    await refresh();
  }

  async function adjust() {
    if (!selected || !token) return;
    await api("/api/admin/stats", {
      method: "PATCH",
      token,
      body: JSON.stringify({
        walletAddress: selected.account.walletAddress,
        characterId: selected.id,
        field: statField,
        value: statValue,
      }),
    });
    setStatus(`Adjusted ${statField}.`);
    await refresh();
  }

  async function spawn() {
    if (!selected || !token) return;
    await api("/api/admin/spawn-item", {
      method: "POST",
      token,
      body: JSON.stringify({
        walletAddress: selected.account.walletAddress,
        characterId: selected.id,
        itemTypeId,
        amount: itemAmount,
      }),
    });
    setStatus(`Spawned ${itemAmount}× ${itemTypeId}.`);
  }

  async function pauseMarket(pause: boolean) {
    try {
      await writeContractAsync({
        address: CONTRACTS.itemMarketplace,
        abi: marketplaceAbi,
        functionName: pause ? "pause" : "unpause",
      });
      setStatus(pause ? "Marketplace paused onchain." : "Marketplace unpaused.");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Contract call failed");
    }
  }

  async function pauseRegistry(pause: boolean) {
    try {
      await writeContractAsync({
        address: CONTRACTS.characterRegistry,
        abi: characterRegistryAbi,
        functionName: pause ? "pause" : "unpause",
      });
      setStatus(pause ? "Registry paused." : "Registry unpaused.");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Contract call failed");
    }
  }

  return (
    <div className="min-h-screen overflow-y-auto bg-forge-radial p-6">
      <div className="mx-auto max-w-6xl">
        <div className="mb-6 flex items-center justify-between">
          <h1 className="forge-title text-3xl">Admin Command Panel</h1>
          <button className="forge-btn" onClick={() => setScreen("select")}>
            Back
          </button>
        </div>

        <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
          <div className="forge-panel rune-border p-4">
            <div className="mb-3 flex gap-2">
              <input
                className="forge-input"
                placeholder="Search username or wallet"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
              <button className="forge-btn" onClick={() => refresh()}>
                Search
              </button>
            </div>
            <div className="max-h-[480px] space-y-1 overflow-y-auto">
              {players.map((p) => (
                <button
                  key={p.id}
                  className={`block w-full rounded-sm border px-3 py-2 text-left font-ui text-xs ${
                    selected?.id === p.id
                      ? "border-forge-gold bg-forge-moss/40"
                      : "border-forge-fern/30 bg-forge-void/50"
                  }`}
                  onClick={() => setSelected(p)}
                >
                  <div className="text-forge-bone">
                    {p.username} · Lv{p.level} {p.isBanned || p.account.isBanned ? "🚫" : ""}
                  </div>
                  <div className="text-forge-mist">{p.account.walletAddress}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <div className="forge-panel rune-border p-4">
              <h2 className="mb-3 font-display text-lg text-forge-gold">Player Controls</h2>
              {!selected ? (
                <p className="font-ui text-sm text-forge-mist">Select a player.</p>
              ) : (
                <div className="space-y-3 font-ui text-sm">
                  <p>
                    {selected.username} · {selected.gold}g · XP {selected.experience}
                  </p>
                  <input
                    className="forge-input"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Ban reason"
                  />
                  <label className="block text-xs text-forge-mist">
                    Duration seconds (0 = permanent ban)
                    <input
                      className="forge-input mt-1"
                      type="number"
                      value={duration}
                      onChange={(e) => setDuration(Number(e.target.value))}
                    />
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <button className="forge-btn-ember" onClick={ban}>
                      Ban / Suspend
                    </button>
                    <button className="forge-btn" onClick={unban}>
                      Unban
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2">
                    <select
                      className="forge-input"
                      value={statField}
                      onChange={(e) => setStatField(e.target.value)}
                    >
                      {[
                        "level",
                        "experience",
                        "gold",
                        "strength",
                        "dexterity",
                        "constitution",
                        "intelligence",
                        "wisdom",
                        "charisma",
                      ].map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                    <input
                      className="forge-input"
                      value={statValue}
                      onChange={(e) => setStatValue(e.target.value)}
                    />
                  </div>
                  <button className="forge-btn w-full" onClick={adjust}>
                    Adjust Stat
                  </button>

                  <div className="grid grid-cols-2 gap-2 pt-2">
                    <input
                      className="forge-input"
                      value={itemTypeId}
                      onChange={(e) => setItemTypeId(e.target.value)}
                    />
                    <input
                      className="forge-input"
                      type="number"
                      value={itemAmount}
                      onChange={(e) => setItemAmount(Number(e.target.value))}
                    />
                  </div>
                  <button className="forge-btn w-full" onClick={spawn}>
                    Spawn Item
                  </button>
                </div>
              )}
            </div>

            <div className="forge-panel rune-border p-4">
              <h2 className="mb-3 font-display text-lg text-forge-gold">Onchain Circuit Breakers</h2>
              <div className="flex flex-wrap gap-2">
                <button className="forge-btn-ember" onClick={() => pauseMarket(true)}>
                  Pause Marketplace
                </button>
                <button className="forge-btn" onClick={() => pauseMarket(false)}>
                  Unpause Marketplace
                </button>
                <button className="forge-btn-ember" onClick={() => pauseRegistry(true)}>
                  Pause Registry
                </button>
                <button className="forge-btn" onClick={() => pauseRegistry(false)}>
                  Unpause Registry
                </button>
              </div>
              <p className="mt-2 font-ui text-[10px] text-forge-mist">
                Requires Ownable2Step owner wallet. Addresses from env.
              </p>
            </div>

            <div className="forge-panel rune-border p-4">
              <h2 className="mb-2 font-display text-lg text-forge-gold">Admin Logs</h2>
              <pre className="max-h-48 overflow-auto font-ui text-[10px] text-forge-mist">
                {JSON.stringify(logs.slice(0, 20), null, 2)}
              </pre>
            </div>
          </div>
        </div>
        {status && <p className="mt-4 font-ui text-sm text-forge-fern">{status}</p>}
      </div>
    </div>
  );
}
