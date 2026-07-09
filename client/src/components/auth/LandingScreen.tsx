import { useAccount, useConnect, useSignTypedData, useDisconnect } from "wagmi";
import { useState } from "react";
import { api } from "@/lib/api/client";
import { useGameStore, type CharacterSummary } from "@/stores/gameStore";
import { activeChain } from "@/lib/wagmi/wagmi";

export function LandingScreen() {
  const { address, isConnected } = useAccount();
  const { connect, connectors, isPending } = useConnect();
  const { disconnect } = useDisconnect();
  const { signTypedDataAsync } = useSignTypedData();
  const setAuth = useGameStore((s) => s.setAuth);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function login() {
    if (!address) return;
    setBusy(true);
    setError(null);
    try {
      const challenge = await api<{
        domain: Record<string, unknown>;
        types: Record<string, unknown>;
        primaryType: string;
        message: {
          wallet: `0x${string}`;
          nonce: string;
          issuedAt: number;
          expiresAt: number;
          chainId: number;
        };
      }>("/api/auth/challenge", {
        method: "POST",
        body: JSON.stringify({ walletAddress: address }),
      });

      const signature = await signTypedDataAsync({
        domain: {
          name: String(challenge.domain.name),
          version: String(challenge.domain.version),
          chainId: Number(challenge.domain.chainId ?? activeChain.id),
        },
        types: {
          Login: [
            { name: "wallet", type: "address" },
            { name: "nonce", type: "string" },
            { name: "issuedAt", type: "uint256" },
            { name: "expiresAt", type: "uint256" },
            { name: "chainId", type: "uint256" },
          ],
        },
        primaryType: "Login",
        message: {
          wallet: challenge.message.wallet,
          nonce: challenge.message.nonce,
          issuedAt: BigInt(challenge.message.issuedAt),
          expiresAt: BigInt(challenge.message.expiresAt),
          chainId: BigInt(challenge.message.chainId),
        },
      });

      const result = await api<{
        token: string;
        wallet: string;
        accountId: string;
        isAdmin: boolean;
        characters: CharacterSummary[];
      }>("/api/auth/verify", {
        method: "POST",
        body: JSON.stringify({
          walletAddress: address,
          nonce: challenge.message.nonce,
          issuedAt: challenge.message.issuedAt,
          expiresAt: challenge.message.expiresAt,
          signature,
        }),
      });

      setAuth(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative flex h-full min-h-screen flex-col items-center justify-center overflow-hidden bg-forge-radial px-6">
      <div className="pointer-events-none absolute inset-0 animate-fog-drift opacity-40">
        <div className="absolute -left-10 top-20 h-72 w-72 rounded-full bg-forge-rune/20 blur-3xl" />
        <div className="absolute bottom-10 right-10 h-96 w-96 rounded-full bg-forge-fern/25 blur-3xl" />
        <div className="absolute left-1/3 top-1/2 h-40 w-40 rounded-full bg-forge-ember/20 blur-2xl animate-ember-rise" />
      </div>

      <div className="rune-border forge-panel relative z-10 w-full max-w-xl px-10 py-12 text-center">
        <p className="mb-3 font-ui text-xs uppercase tracking-[0.35em] text-forge-mist animate-rune-pulse">
          Robinhood Chain · Chain ID {activeChain.id}
        </p>
        <h1 className="forge-title mb-2 text-5xl md:text-6xl">The Forge</h1>
        <p className="mx-auto mb-8 max-w-md font-body text-base text-forge-mist">
          A dark-fantasy D&D MMORPG. Bind your wallet, claim your name in the
          registry, and carve legend across misted wilds.
        </p>

        {!isConnected ? (
          <button
            className="forge-btn-ember w-full"
            disabled={isPending}
            onClick={() => connect({ connector: connectors[0]! })}
          >
            {isPending ? "Opening wallet…" : "Connect Wallet"}
          </button>
        ) : (
          <div className="space-y-3">
            <p className="font-ui text-xs text-forge-mist">
              Connected · {address?.slice(0, 6)}…{address?.slice(-4)}
            </p>
            <button className="forge-btn w-full" disabled={busy} onClick={login}>
              {busy ? "Verifying signature…" : "Sign EIP-712 Challenge"}
            </button>
            <button
              className="font-ui text-xs text-forge-mist underline"
              onClick={() => disconnect()}
            >
              Disconnect
            </button>
          </div>
        )}

        {error && (
          <p className="mt-4 font-ui text-sm text-red-400">{error}</p>
        )}
      </div>

      <p className="relative z-10 mt-8 font-ui text-[11px] uppercase tracking-widest text-forge-mist/60">
        Server-authoritative · Onchain identity · Offchain combat
      </p>
    </div>
  );
}
