import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(32),
  JWT_EXPIRES_IN: z.string().default("24h"),
  EIP712_DOMAIN_NAME: z.string().default("The Forge"),
  EIP712_DOMAIN_VERSION: z.string().default("1"),
  CHALLENGE_TTL_SECONDS: z.coerce.number().default(300),
  CHAIN_ID: z.coerce.number().default(46630),
  RPC_URL: z.string().url(),
  WS_RPC_URL: z.string().optional(),
  CHARACTER_REGISTRY_ADDRESS: z.string().default("0x0000000000000000000000000000000000000000"),
  ITEM_MARKETPLACE_ADDRESS: z.string().default("0x0000000000000000000000000000000000000000"),
  FORGE_TOKEN_ADDRESS: z.string().default("0x0000000000000000000000000000000000000000"),
  TREASURY_WALLET: z.string().default("0x0000000000000000000000000000000000000000"),
  SERVER_HOST: z.string().default("0.0.0.0"),
  SERVER_PORT: z.coerce.number().default(4000),
  CORS_ORIGIN: z.string().default("http://localhost:5173"),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  TICK_RATE: z.coerce.number().default(20),
  WORLD_SEED: z.string().default("forge-prime-4663"),
  INDEXER_START_BLOCK: z.coerce.number().default(0),
  INDEXER_POLL_INTERVAL_MS: z.coerce.number().default(3000),
  BOOTSTRAP_ADMINS: z.string().default(""),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment configuration:", parsed.error.flatten().fieldErrors);
  if (process.env.NODE_ENV === "production") {
    process.exit(1);
  }
}

const raw = parsed.success
  ? parsed.data
  : {
      DATABASE_URL: process.env.DATABASE_URL ?? "postgresql://forge:forge@localhost:5432/the_forge",
      JWT_SECRET: process.env.JWT_SECRET ?? "dev-only-secret-change-me-32chars!!",
      JWT_EXPIRES_IN: "24h",
      EIP712_DOMAIN_NAME: "The Forge",
      EIP712_DOMAIN_VERSION: "1",
      CHALLENGE_TTL_SECONDS: 300,
      CHAIN_ID: Number(process.env.CHAIN_ID ?? 46630),
      RPC_URL: process.env.RPC_URL ?? "https://rpc.testnet.robinhood-chain.example",
      WS_RPC_URL: process.env.WS_RPC_URL,
      CHARACTER_REGISTRY_ADDRESS:
        process.env.CHARACTER_REGISTRY_ADDRESS ?? "0x0000000000000000000000000000000000000000",
      ITEM_MARKETPLACE_ADDRESS:
        process.env.ITEM_MARKETPLACE_ADDRESS ?? "0x0000000000000000000000000000000000000000",
      FORGE_TOKEN_ADDRESS:
        process.env.FORGE_TOKEN_ADDRESS ?? "0x0000000000000000000000000000000000000000",
      TREASURY_WALLET: process.env.TREASURY_WALLET ?? "0x0000000000000000000000000000000000000000",
      SERVER_HOST: "0.0.0.0",
      SERVER_PORT: Number(process.env.SERVER_PORT ?? 4000),
      CORS_ORIGIN: process.env.CORS_ORIGIN ?? "http://localhost:5173",
      NODE_ENV: (process.env.NODE_ENV as "development" | "production" | "test") ?? "development",
      TICK_RATE: 20,
      WORLD_SEED: "forge-prime-4663",
      INDEXER_START_BLOCK: 0,
      INDEXER_POLL_INTERVAL_MS: 3000,
      BOOTSTRAP_ADMINS: process.env.BOOTSTRAP_ADMINS ?? "",
    };

export const config = {
  ...raw,
  bootstrapAdmins: raw.BOOTSTRAP_ADMINS.split(",")
    .map((w) => w.trim().toLowerCase())
    .filter(Boolean),
  isDev: raw.NODE_ENV !== "production",
};

export type AppConfig = typeof config;
