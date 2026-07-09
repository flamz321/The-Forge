import { http, createConfig } from "wagmi";
import { injected } from "@wagmi/connectors";
import { ROBINHOOD_MAINNET, ROBINHOOD_TESTNET } from "@forge/shared";

const rpcUrl =
  import.meta.env.VITE_RPC_URL ?? "https://rpc.testnet.robinhood-chain.example";
const chainId = Number(import.meta.env.VITE_CHAIN_ID ?? 46630);

/** Robinhood Chain — Arbitrum Orbit L2, ETH gas token. */
export const robinhoodMainnet = {
  id: ROBINHOOD_MAINNET.id,
  name: ROBINHOOD_MAINNET.name,
  nativeCurrency: ROBINHOOD_MAINNET.nativeCurrency,
  rpcUrls: {
    default: { http: [rpcUrl] },
    public: { http: [rpcUrl] },
  },
  blockExplorers: {
    default: {
      name: "Robinhood Explorer",
      url: "https://explorer.robinhood-chain.example",
    },
  },
} as const;

export const robinhoodTestnet = {
  id: ROBINHOOD_TESTNET.id,
  name: ROBINHOOD_TESTNET.name,
  nativeCurrency: ROBINHOOD_TESTNET.nativeCurrency,
  rpcUrls: {
    default: { http: [rpcUrl] },
    public: { http: [rpcUrl] },
  },
  blockExplorers: {
    default: {
      name: "Robinhood Testnet Explorer",
      url: "https://explorer.testnet.robinhood-chain.example",
    },
  },
} as const;

export const activeChain = chainId === 4663 ? robinhoodMainnet : robinhoodTestnet;

export const wagmiConfig = createConfig({
  chains: [activeChain],
  connectors: [injected({ shimDisconnect: true })],
  transports: {
    [robinhoodMainnet.id]: http(rpcUrl),
    [robinhoodTestnet.id]: http(rpcUrl),
  },
});

export const CONTRACTS = {
  characterRegistry: (import.meta.env.VITE_CHARACTER_REGISTRY_ADDRESS ??
    "0x0000000000000000000000000000000000000000") as `0x${string}`,
  itemMarketplace: (import.meta.env.VITE_ITEM_MARKETPLACE_ADDRESS ??
    "0x0000000000000000000000000000000000000000") as `0x${string}`,
  forgeToken: (import.meta.env.VITE_FORGE_TOKEN_ADDRESS ??
    "0x0000000000000000000000000000000000000000") as `0x${string}`,
};

export const characterRegistryAbi = [
  {
    type: "function",
    name: "isRegistered",
    stateMutability: "view",
    inputs: [{ name: "wallet", type: "address" }],
    outputs: [{ type: "bool" }],
  },
  {
    type: "function",
    name: "getCharacter",
    stateMutability: "view",
    inputs: [{ name: "wallet", type: "address" }],
    outputs: [
      { name: "username", type: "string" },
      { name: "starterClass", type: "uint8" },
      { name: "registeredAt", type: "uint64" },
      { name: "exists", type: "bool" },
    ],
  },
  {
    type: "function",
    name: "usernameAvailable",
    stateMutability: "view",
    inputs: [{ name: "username", type: "string" }],
    outputs: [{ type: "bool" }],
  },
  {
    type: "function",
    name: "registerCharacter",
    stateMutability: "nonpayable",
    inputs: [
      { name: "username", type: "string" },
      { name: "starterClass", type: "uint8" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "pause",
    stateMutability: "nonpayable",
    inputs: [],
    outputs: [],
  },
  {
    type: "function",
    name: "unpause",
    stateMutability: "nonpayable",
    inputs: [],
    outputs: [],
  },
  {
    type: "event",
    name: "CharacterRegistered",
    inputs: [
      { name: "wallet", type: "address", indexed: true },
      { name: "username", type: "string", indexed: false },
      { name: "starterClass", type: "uint8", indexed: false },
      { name: "registeredAt", type: "uint64", indexed: false },
    ],
  },
] as const;

export const marketplaceAbi = [
  {
    type: "function",
    name: "listItem",
    stateMutability: "nonpayable",
    inputs: [
      { name: "assetContract", type: "address" },
      { name: "tokenId", type: "uint256" },
      { name: "amount", type: "uint256" },
      { name: "price", type: "uint256" },
    ],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "buyItem",
    stateMutability: "nonpayable",
    inputs: [{ name: "listingId", type: "uint256" }],
    outputs: [],
  },
  {
    type: "function",
    name: "pause",
    stateMutability: "nonpayable",
    inputs: [],
    outputs: [],
  },
  {
    type: "function",
    name: "unpause",
    stateMutability: "nonpayable",
    inputs: [],
    outputs: [],
  },
] as const;
