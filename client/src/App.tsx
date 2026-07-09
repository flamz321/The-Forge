import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { WagmiProvider } from "wagmi";
import { wagmiConfig } from "@/lib/wagmi/wagmi";
import { useGameStore } from "@/stores/gameStore";
import { LandingScreen } from "@/components/auth/LandingScreen";
import { CharacterCreateScreen } from "@/components/character/CharacterCreateScreen";
import { CharacterSelectScreen } from "@/components/character/CharacterSelectScreen";
import { GameScreen } from "@/components/game/GameScreen";
import { AdminPanel } from "@/components/admin/AdminPanel";
import { useEffect } from "react";
import { api } from "@/lib/api/client";

const queryClient = new QueryClient();

function Shell() {
  const screen = useGameStore((s) => s.screen);
  const token = useGameStore((s) => s.token);
  const setAuth = useGameStore((s) => s.setAuth);
  const setScreen = useGameStore((s) => s.setScreen);

  useEffect(() => {
    if (!token) return;
    api<{
      wallet: string;
      accountId: string;
      isAdmin: boolean;
      characters: never[];
    }>("/api/auth/me", { token })
      .then((me) => {
        setAuth({
          token,
          wallet: me.wallet,
          accountId: me.accountId,
          isAdmin: me.isAdmin,
          characters: me.characters as never,
        });
      })
      .catch(() => {
        useGameStore.getState().logout();
      });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const map: Record<string, () => void> = {
        i: () => useGameStore.getState().toggle("inventoryOpen"),
        c: () => useGameStore.getState().toggle("characterSheetOpen"),
        m: () => useGameStore.getState().toggle("marketplaceOpen"),
        k: () => useGameStore.getState().toggle("craftingOpen"),
        q: () => useGameStore.getState().toggle("questsOpen"),
        g: () => useGameStore.getState().toggle("guildsOpen"),
      };
      map[e.key.toLowerCase()]?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  void setScreen;

  switch (screen) {
    case "landing":
      return <LandingScreen />;
    case "create":
      return <CharacterCreateScreen />;
    case "select":
      return <CharacterSelectScreen />;
    case "game":
      return <GameScreen />;
    case "admin":
      return <AdminPanel />;
    default:
      return <LandingScreen />;
  }
}

export default function App() {
  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <Shell />
      </QueryClientProvider>
    </WagmiProvider>
  );
}
