import { useState } from "react";
import { abilitiesForClass, xpRequiredForLevel, type ClassName } from "@forge/shared";
import { useGameStore, type CharacterSummary } from "@/stores/gameStore";

type Props = {
  character: CharacterSummary;
  hp: { hp: number; maxHp: number; mana: number; maxMana: number };
  level: number;
  ready: boolean;
  onChat: (channel: "global" | "zone", message: string) => void;
  onAbility: (id: string) => void;
};

export function GameHUD({ character, hp, level, ready, onChat, onAbility }: Props) {
  const chat = useGameStore((s) => s.chat);
  const announcement = useGameStore((s) => s.announcement);
  const setAnnouncement = useGameStore((s) => s.setAnnouncement);
  const toggle = useGameStore((s) => s.toggle);
  const setScreen = useGameStore((s) => s.setScreen);
  const [msg, setMsg] = useState("");
  const abilities = abilitiesForClass(character.class as ClassName);
  const xpNeed = xpRequiredForLevel(level);

  return (
    <>
      {/* Top bar */}
      <div className="pointer-events-none absolute left-0 right-0 top-0 z-20 flex items-start justify-between p-4">
        <div className="pointer-events-auto forge-panel rune-border min-w-[260px] p-3">
          <div className="mb-1 flex items-baseline justify-between">
            <span className="font-display text-lg text-forge-gold">{character.username}</span>
            <span className="font-ui text-xs text-forge-mist">Lv {level}</span>
          </div>
          <Bar value={hp.hp} max={hp.maxHp} color="from-red-700 to-red-400" label="HP" />
          <Bar value={hp.mana} max={hp.maxMana} color="from-blue-800 to-blue-400" label="MP" />
          <div className="mt-1 h-1.5 overflow-hidden rounded-sm bg-forge-void">
            <div className="h-full w-1/3 bg-gradient-to-r from-forge-gold/80 to-forge-ember" />
          </div>
          <p className="mt-1 font-ui text-[10px] text-forge-mist">
            Next level · {xpNeed.toLocaleString()} XP · {ready ? "Connected" : "Connecting…"}
          </p>
        </div>

        <div className="pointer-events-auto flex gap-2">
          {(
            [
              ["inventoryOpen", "Bag"],
              ["characterSheetOpen", "C"],
              ["marketplaceOpen", "M"],
              ["craftingOpen", "K"],
              ["questsOpen", "Q"],
              ["guildsOpen", "G"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              className="forge-btn !px-3 !py-1.5 text-xs"
              onClick={() => toggle(key)}
            >
              {label}
            </button>
          ))}
          <button className="forge-btn !px-3 !py-1.5 text-xs" onClick={() => setScreen("select")}>
            Exit
          </button>
        </div>
      </div>

      {/* Minimap */}
      <div className="absolute right-4 top-20 z-20 h-36 w-36 overflow-hidden rounded-sm border border-forge-fern/50 bg-forge-void/80 shadow-rune">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(45,106,79,0.35),transparent_70%)]" />
        <div className="absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-forge-gold shadow-ember" />
        <div className="absolute bottom-1 left-0 right-0 text-center font-ui text-[9px] uppercase tracking-widest text-forge-mist">
          {character.currentZone ?? "ember_grove"}
        </div>
        <svg className="absolute inset-2 opacity-30" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="40" fill="none" stroke="#7b5ea7" strokeWidth="0.5" />
          <path d="M20 70 Q50 40 80 65" fill="none" stroke="#2d6a4f" strokeWidth="1" />
        </svg>
      </div>

      {/* Hotbar */}
      <div className="absolute bottom-6 left-1/2 z-20 flex -translate-x-1/2 gap-2">
        {abilities.slice(0, 8).map((a, i) => (
          <button
            key={a.id}
            title={`${a.name} — ${a.description}`}
            className="group relative flex h-14 w-14 flex-col items-center justify-center rounded-sm border border-forge-gold/30 bg-forge-ink/90 shadow-rune transition hover:border-forge-gold"
            style={{ boxShadow: `inset 0 0 12px ${a.color}55` }}
            onClick={() => onAbility(a.id)}
          >
            <span
              className="h-6 w-6 rounded-sm"
              style={{
                background: `radial-gradient(circle at 30% 30%, #fff8, ${a.color})`,
              }}
            />
            <span className="absolute bottom-0.5 right-1 font-ui text-[9px] text-forge-mist">
              {i + 1}
            </span>
          </button>
        ))}
      </div>

      {/* Chat */}
      <div className="absolute bottom-6 left-4 z-20 w-80">
        <div className="forge-panel mb-2 max-h-40 overflow-y-auto p-2 font-ui text-xs">
          {chat.slice(-30).map((c, i) => (
            <div key={`${c.at}-${i}`} className="text-forge-mist">
              <span className="text-forge-gold">[{c.channel}]</span>{" "}
              <span className="text-forge-fern">{c.from}:</span> {c.message}
            </div>
          ))}
        </div>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!msg.trim()) return;
            onChat("zone", msg.trim());
            setMsg("");
          }}
        >
          <input
            className="forge-input !py-1.5 text-xs"
            value={msg}
            onChange={(e) => setMsg(e.target.value)}
            placeholder="Speak to the realm…"
          />
        </form>
      </div>

      {announcement && (
        <div className="absolute left-1/2 top-24 z-30 w-full max-w-md -translate-x-1/2">
          <div className="forge-panel rune-border p-4 text-center shadow-ember">
            <h2 className="font-display text-xl text-forge-gold">{announcement.title}</h2>
            <p className="mt-1 font-body text-sm text-forge-mist">{announcement.body}</p>
            <button
              className="forge-btn mt-3 !py-1 text-xs"
              onClick={() => setAnnouncement(null)}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
    </>
  );
}

function Bar({
  value,
  max,
  color,
  label,
}: {
  value: number;
  max: number;
  color: string;
  label: string;
}) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div className="mb-1">
      <div className="mb-0.5 flex justify-between font-ui text-[10px] text-forge-mist">
        <span>{label}</span>
        <span>
          {Math.floor(value)}/{Math.floor(max)}
        </span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-sm bg-forge-void">
        <div
          className={`h-full bg-gradient-to-r ${color} transition-all duration-300`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
