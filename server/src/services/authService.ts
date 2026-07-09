import { randomBytes } from "node:crypto";
import jwt from "jsonwebtoken";
import {
  type Address,
  type Hex,
  createPublicClient,
  http,
  isAddress,
  verifyTypedData,
} from "viem";
import { prisma } from "../config/db.js";
import { config } from "../config/env.js";

export type JwtPayload = {
  sub: string;
  wallet: string;
  accountId: string;
  isAdmin: boolean;
  roleLevel?: string;
  jti: string;
};

const loginTypes = {
  Login: [
    { name: "wallet", type: "address" },
    { name: "nonce", type: "string" },
    { name: "issuedAt", type: "uint256" },
    { name: "expiresAt", type: "uint256" },
    { name: "chainId", type: "uint256" },
  ],
} as const;

export function eip712Domain() {
  return {
    name: config.EIP712_DOMAIN_NAME,
    version: config.EIP712_DOMAIN_VERSION,
    chainId: BigInt(config.CHAIN_ID),
  };
}

export function getPublicClient(): ReturnType<typeof createPublicClient> {
  return createPublicClient({
    transport: http(config.RPC_URL),
  });
}

export async function createLoginChallenge(walletAddress: string) {
  if (!isAddress(walletAddress)) {
    throw new Error("Invalid wallet address");
  }
  const wallet = walletAddress.toLowerCase() as Address;
  const nonce = `0x${randomBytes(32).toString("hex")}`;
  const issuedAt = Math.floor(Date.now() / 1000);
  const expiresAt = issuedAt + config.CHALLENGE_TTL_SECONDS;

  let account = await prisma.account.findUnique({ where: { walletAddress: wallet } });
  if (!account) {
    account = await prisma.account.create({ data: { walletAddress: wallet } });
  }

  await prisma.authChallenge.create({
    data: {
      accountId: account.id,
      walletAddress: wallet,
      nonce,
      expiresAt: new Date(expiresAt * 1000),
    },
  });

  const message = {
    wallet,
    nonce,
    issuedAt: BigInt(issuedAt),
    expiresAt: BigInt(expiresAt),
    chainId: BigInt(config.CHAIN_ID),
  };

  return {
    domain: eip712Domain(),
    types: loginTypes,
    primaryType: "Login" as const,
    message: {
      wallet,
      nonce,
      issuedAt,
      expiresAt,
      chainId: config.CHAIN_ID,
    },
    typedMessage: message,
  };
}

export async function verifyLoginAndIssueJwt(params: {
  walletAddress: string;
  nonce: string;
  issuedAt: number;
  expiresAt: number;
  signature: Hex;
}): Promise<{ token: string; payload: JwtPayload }> {
  const wallet = params.walletAddress.toLowerCase() as Address;
  if (!isAddress(wallet)) throw new Error("Invalid wallet");

  const challenge = await prisma.authChallenge.findUnique({ where: { nonce: params.nonce } });
  if (!challenge || challenge.walletAddress !== wallet) {
    throw new Error("Unknown challenge");
  }
  if (challenge.consumedAt) throw new Error("Challenge already used");
  if (challenge.expiresAt.getTime() < Date.now()) throw new Error("Challenge expired");

  const valid = await verifyTypedData({
    address: wallet,
    domain: eip712Domain(),
    types: loginTypes,
    primaryType: "Login",
    message: {
      wallet,
      nonce: params.nonce,
      issuedAt: BigInt(params.issuedAt),
      expiresAt: BigInt(params.expiresAt),
      chainId: BigInt(config.CHAIN_ID),
    },
    signature: params.signature,
  });

  if (!valid) throw new Error("Invalid signature");

  await assertNotBanned(wallet);

  await prisma.authChallenge.update({
    where: { nonce: params.nonce },
    data: { consumedAt: new Date() },
  });

  const account = await prisma.account.findUniqueOrThrow({ where: { walletAddress: wallet } });
  const admin = await prisma.admin.findUnique({ where: { walletAddress: wallet } });
  const jti = `0x${randomBytes(16).toString("hex")}`;
  const expiresMs = 24 * 60 * 60 * 1000;

  await prisma.session.create({
    data: {
      accountId: account.id,
      jti,
      isAdmin: Boolean(admin),
      expiresAt: new Date(Date.now() + expiresMs),
    },
  });

  const payload: JwtPayload = {
    sub: wallet,
    wallet,
    accountId: account.id,
    isAdmin: Boolean(admin),
    roleLevel: admin?.roleLevel,
    jti,
  };

  const token = jwt.sign(payload, config.JWT_SECRET, {
    expiresIn: config.JWT_EXPIRES_IN,
  } as jwt.SignOptions);

  return { token, payload };
}

export function verifyJwt(token: string): JwtPayload {
  return jwt.verify(token, config.JWT_SECRET) as JwtPayload;
}

export async function assertNotBanned(walletAddress: string): Promise<void> {
  const wallet = walletAddress.toLowerCase();
  const account = await prisma.account.findUnique({ where: { walletAddress: wallet } });
  if (!account) return;

  if (account.isBanned) {
    throw new Error(account.banReason ? `Banned: ${account.banReason}` : "Account banned");
  }
  if (account.suspensionEndsAt && account.suspensionEndsAt.getTime() > Date.now()) {
    throw new Error(
      account.banReason
        ? `Suspended until ${account.suspensionEndsAt.toISOString()}: ${account.banReason}`
        : `Suspended until ${account.suspensionEndsAt.toISOString()}`,
    );
  }

  const bannedChar = await prisma.character.findFirst({
    where: {
      accountId: account.id,
      OR: [
        { isBanned: true },
        { suspensionEndsAt: { gt: new Date() } },
      ],
    },
  });
  if (bannedChar?.isBanned) {
    throw new Error(bannedChar.banReason ? `Banned: ${bannedChar.banReason}` : "Character banned");
  }
  if (bannedChar?.suspensionEndsAt && bannedChar.suspensionEndsAt.getTime() > Date.now()) {
    throw new Error(`Character suspended until ${bannedChar.suspensionEndsAt.toISOString()}`);
  }
}

export async function revokeSession(jti: string): Promise<void> {
  await prisma.session.updateMany({
    where: { jti, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
