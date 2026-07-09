import { useGameStore } from "@/stores/gameStore";

export function CharacterSelectScreen() {
  const characters = useGameStore((s) => s.characters);
  const selectCharacter = useGameStore((s) => s.selectCharacter);
  const setScreen = useGameStore((s) => s.setScreen);
  const isAdmin = useGameStore((s) => s.isAdmin);
  const logout = useGameStore((s) => s.logout);

  return (
    <div className="flex h-full min-h-screen items-center justify-center bg-forge-radial p-6">
      <div className="forge-panel rune-border w-full max-w-3xl p-8">
        <div className="mb-6 flex items-end justify-between">
          <div>
            <h1 className="forge-title text-3xl">Choose Your Champion</h1>
            <p className="font-body text-sm text-forge-mist">Up to five souls per wallet.</p>
          </div>
          <div className="flex gap-2">
            {isAdmin && (
              <button className="forge-btn" onClick={() => setScreen("admin")}>
                Admin
              </button>
            )}
            <button className="forge-btn" onClick={logout}>
              Logout
            </button>
          </div>
        </div>

        <div className="mb-6 grid gap-3">
          {characters.map((c) => (
            <button
              key={c.id}
              className="flex items-center justify-between rounded-sm border border-forge-fern/40 bg-forge-void/70 px-4 py-3 text-left transition hover:border-forge-gold/60 hover:shadow-ember"
              onClick={() => selectCharacter(c)}
            >
              <div>
                <div className="font-display text-lg text-forge-gold">{c.username}</div>
                <div className="font-ui text-xs text-forge-mist">
                  {c.race} {c.class} · Level {c.level} · {c.currentZone ?? "tutorial_grove"}
                </div>
              </div>
              <span className="font-ui text-xs uppercase tracking-widest text-forge-fern">
                Enter
              </span>
            </button>
          ))}
          {characters.length === 0 && (
            <p className="font-body text-sm text-forge-mist">No characters yet.</p>
          )}
        </div>

        {characters.length < 5 && (
          <button className="forge-btn-ember w-full" onClick={() => setScreen("create")}>
            Create New Character
          </button>
        )}
      </div>
    </div>
  );
}
