import { create } from "zustand";
import type { ClassName, Race } from "@forge/shared";

export type CharacterSummary = {
  id: string;
  username: string;
  race: Race | string;
  class: ClassName | string;
  level: number;
  currentZone?: string;
  strength?: number;
  dexterity?: number;
  constitution?: number;
  intelligence?: number;
  wisdom?: number;
  charisma?: number;
  gold?: string;
  experience?: string;
  currentHp?: number;
  currentMana?: number;
  posX?: number;
  posY?: number;
  skinTone?: number;
  hairStyle?: number;
  hairColor?: number;
  dyePrimary?: number;
  dyeSecondary?: number;
};

type ChatMsg = { channel: string; from: string; message: string; at: number };

type GameStore = {
  token: string | null;
  wallet: string | null;
  accountId: string | null;
  isAdmin: boolean;
  characters: CharacterSummary[];
  activeCharacter: CharacterSummary | null;
  screen: "landing" | "create" | "select" | "game" | "admin";
  chat: ChatMsg[];
  announcement: { title: string; body: string } | null;
  inventoryOpen: boolean;
  characterSheetOpen: boolean;
  marketplaceOpen: boolean;
  craftingOpen: boolean;
  questsOpen: boolean;
  guildsOpen: boolean;
  setAuth: (data: {
    token: string;
    wallet: string;
    accountId: string;
    isAdmin: boolean;
    characters: CharacterSummary[];
  }) => void;
  setCharacters: (characters: CharacterSummary[]) => void;
  selectCharacter: (c: CharacterSummary) => void;
  setScreen: (s: GameStore["screen"]) => void;
  pushChat: (m: ChatMsg) => void;
  setAnnouncement: (a: { title: string; body: string } | null) => void;
  toggle: (key: keyof Pick<
    GameStore,
    | "inventoryOpen"
    | "characterSheetOpen"
    | "marketplaceOpen"
    | "craftingOpen"
    | "questsOpen"
    | "guildsOpen"
  >) => void;
  logout: () => void;
};

export const useGameStore = create<GameStore>((set) => ({
  token: localStorage.getItem("forge_token"),
  wallet: localStorage.getItem("forge_wallet"),
  accountId: localStorage.getItem("forge_account"),
  isAdmin: localStorage.getItem("forge_admin") === "1",
  characters: [],
  activeCharacter: null,
  screen: "landing",
  chat: [],
  announcement: null,
  inventoryOpen: false,
  characterSheetOpen: false,
  marketplaceOpen: false,
  craftingOpen: false,
  questsOpen: false,
  guildsOpen: false,
  setAuth: ({ token, wallet, accountId, isAdmin, characters }) => {
    localStorage.setItem("forge_token", token);
    localStorage.setItem("forge_wallet", wallet);
    localStorage.setItem("forge_account", accountId);
    localStorage.setItem("forge_admin", isAdmin ? "1" : "0");
    set({
      token,
      wallet,
      accountId,
      isAdmin,
      characters,
      screen: characters.length ? "select" : "create",
    });
  },
  setCharacters: (characters) => set({ characters }),
  selectCharacter: (c) => set({ activeCharacter: c, screen: "game" }),
  setScreen: (screen) => set({ screen }),
  pushChat: (m) => set((s) => ({ chat: [...s.chat.slice(-80), m] })),
  setAnnouncement: (announcement) => set({ announcement }),
  toggle: (key) => set((s) => ({ [key]: !s[key] })),
  logout: () => {
    localStorage.removeItem("forge_token");
    localStorage.removeItem("forge_wallet");
    localStorage.removeItem("forge_account");
    localStorage.removeItem("forge_admin");
    set({
      token: null,
      wallet: null,
      accountId: null,
      isAdmin: false,
      characters: [],
      activeCharacter: null,
      screen: "landing",
    });
  },
}));
