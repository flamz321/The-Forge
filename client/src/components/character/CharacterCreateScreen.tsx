import { useMemo, useState } from "react";
import { CLASSES, RACES, buildStartingStats, type ClassName, type Race } from "@forge/shared";
import { useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { api } from "@/lib/api/client";
import { useGameStore } from "@/stores/gameStore";
import { CONTRACTS, characterRegistryAbi } from "@/lib/wagmi/wagmi";
import { itemIconDataUrl } from "@/game/assets/procedural";

const CLASS_TO_ONCHAIN: Record<ClassName, number> = {
  Warrior: 0,
  Mage: 1,
  Rogue: 2,
  Cleric: 3,
  Ranger: 0,
  Warlock: 1,
};

export function CharacterCreateScreen() {
  const token = useGameStore((s) => s.token);
  const setCharacters = useGameStore((s) => s.setCharacters);
  const setScreen = useGameStore((s) => s.setScreen);
  const [username, setUsername] = useState("");
  const [race, setRace] = useState<Race>("Human");
  const [className, setClassName] = useState<ClassName>("Warrior");
  const [skinTone, setSkinTone] = useState(2);
  const [hairStyle, setHairStyle] = useState(0);
  const [hairColor, setHairColor] = useState(30);
  const [dyePrimary, setDyePrimary] = useState(140);
  const [dyeSecondary, setDyeSecondary] = useState(280);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [skipOnchain, setSkipOnchain] = useState(
    CONTRACTS.characterRegistry.startsWith("0x0000"),
  );

  const stats = useMemo(() => buildStartingStats(race, className), [race, className]);
  const { writeContractAsync } = useWriteContract();
  const [txHash, setTxHash] = useState<`0x${string}` | undefined>();
  const { isSuccess: txOk } = useWaitForTransactionReceipt({ hash: txHash });

  async function create() {
    setBusy(true);
    setError(null);
    try {
      let onchainTxHash: string | undefined;
      if (!skipOnchain) {
        const hash = await writeContractAsync({
          address: CONTRACTS.characterRegistry,
          abi: characterRegistryAbi,
          functionName: "registerCharacter",
          args: [username, CLASS_TO_ONCHAIN[className]],
        });
        setTxHash(hash);
        onchainTxHash = hash;
      }

      const result = await api<{ character: { id: string } }>("/api/characters", {
        method: "POST",
        token,
        body: JSON.stringify({
          username,
          race,
          className,
          skinTone,
          hairStyle,
          hairColor,
          dyePrimary,
          dyeSecondary,
          onchainTxHash,
        }),
      });

      const me = await api<{ characters: never[] }>("/api/characters", { token });
      setCharacters(me.characters as never);
      void result;
      void txOk;
      setScreen("select");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Creation failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex h-full min-h-screen items-center justify-center bg-forge-radial p-6">
      <div className="forge-panel rune-border grid w-full max-w-5xl gap-8 p-8 md:grid-cols-[1.1fr_0.9fr]">
        <div>
          <h1 className="forge-title mb-2 text-3xl">Forge Your Legend</h1>
          <p className="mb-6 font-body text-sm text-forge-mist">
            Choose race and class. Your silhouette, aura, and starting weapon shift with every
            selection.
          </p>

          <label className="mb-1 block font-ui text-xs uppercase tracking-wider text-forge-mist">
            Username
          </label>
          <input
            className="forge-input mb-4"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="3–24 letters, numbers, _"
            maxLength={24}
          />

          <div className="mb-4 grid grid-cols-3 gap-2">
            {RACES.map((r) => (
              <button
                key={r}
                className={`rounded-sm border px-2 py-2 font-ui text-xs ${
                  race === r
                    ? "border-forge-gold bg-forge-moss text-forge-gold"
                    : "border-forge-fern/40 text-forge-mist"
                }`}
                onClick={() => setRace(r)}
              >
                {r}
              </button>
            ))}
          </div>

          <div className="mb-4 grid grid-cols-3 gap-2">
            {CLASSES.map((c) => (
              <button
                key={c}
                className={`rounded-sm border px-2 py-2 font-ui text-xs ${
                  className === c
                    ? "border-forge-rune bg-forge-rune/20 text-forge-bone"
                    : "border-forge-fern/40 text-forge-mist"
                }`}
                onClick={() => setClassName(c)}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="mb-4 grid grid-cols-2 gap-3 font-ui text-xs">
            <label>
              Skin
              <input
                type="range"
                min={0}
                max={5}
                value={skinTone}
                onChange={(e) => setSkinTone(Number(e.target.value))}
                className="w-full"
              />
            </label>
            <label>
              Hair style
              <input
                type="range"
                min={0}
                max={2}
                value={hairStyle}
                onChange={(e) => setHairStyle(Number(e.target.value))}
                className="w-full"
              />
            </label>
            <label>
              Hair hue
              <input
                type="range"
                min={0}
                max={360}
                value={hairColor}
                onChange={(e) => setHairColor(Number(e.target.value))}
                className="w-full"
              />
            </label>
            <label>
              Armor dye
              <input
                type="range"
                min={0}
                max={360}
                value={dyePrimary}
                onChange={(e) => setDyePrimary(Number(e.target.value))}
                className="w-full"
              />
            </label>
          </div>

          <label className="mb-4 flex items-center gap-2 font-ui text-xs text-forge-mist">
            <input
              type="checkbox"
              checked={skipOnchain}
              onChange={(e) => setSkipOnchain(e.target.checked)}
            />
            Skip onchain mint (dev / unset registry address)
          </label>

          <button
            className="forge-btn-ember w-full"
            disabled={busy || username.length < 3}
            onClick={create}
          >
            {busy ? "Forging…" : skipOnchain ? "Create Character" : "Mint Onchain & Create"}
          </button>
          {error && <p className="mt-3 font-ui text-sm text-red-400">{error}</p>}
        </div>

        <div className="flex flex-col gap-4">
          <div className="relative flex flex-1 flex-col items-center justify-center overflow-hidden rounded-sm border border-forge-fern/30 bg-gradient-to-b from-forge-moss/40 to-forge-void p-6">
            <div
              className="mb-4 h-40 w-40 rounded-full"
              style={{
                background: `radial-gradient(circle at 40% 30%, hsl(${dyePrimary},45%,40%), #0a0c10 70%)`,
                boxShadow: `0 0 40px hsl(${dyeSecondary},50%,35%)`,
              }}
            />
            <p className="font-display text-2xl text-forge-gold">{username || "Unnamed"}</p>
            <p className="font-ui text-sm text-forge-mist">
              {race} {className}
            </p>
            <img
              alt="starter"
              className="mt-4 h-14 w-14"
              src={itemIconDataUrl("starter", dyePrimary, "common")}
            />
          </div>
          <div className="grid grid-cols-3 gap-2 font-ui text-xs">
            {Object.entries(stats).map(([k, v]) => (
              <div key={k} className="rounded-sm border border-forge-fern/30 bg-forge-void/60 px-2 py-2">
                <div className="uppercase text-forge-mist">{k.slice(0, 3)}</div>
                <div className="text-lg text-forge-bone">{v}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
