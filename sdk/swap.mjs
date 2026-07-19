/**
 * Sushi Swap API example for Robinhood Chain.
 * Docs: https://docs.sushi.com/api/examples/swap
 *
 * Builds calldata via api.sushi.com (usually targeting Red Snwapper).
 * Does NOT broadcast — prints the tx payload for your wallet / viem client.
 *
 * Usage:
 *   SENDER=0xYourWallet TOKEN_OUT=0xGraduatedToken AMOUNT=1000000000000000 node swap.mjs
 *
 * Optional: SUSHI_API_KEY from https://sushi.com/portal
 */
import {
  NATIVE_ETH,
  ROBINHOOD_CHAIN_ID,
  SUSHISWAP,
  SWAP_API,
} from './constants.mjs';

const chainId = Number(process.env.CHAIN_ID ?? ROBINHOOD_CHAIN_ID);
const tokenIn = process.env.TOKEN_IN ?? NATIVE_ETH;
const tokenOut = process.env.TOKEN_OUT ?? SUSHISWAP.weth;
const amount = process.env.AMOUNT ?? '1000000000000000';
const maxSlippage = process.env.MAX_SLIPPAGE ?? '0.005';
const sender = process.env.SENDER;

if (!sender) {
  console.error('Set SENDER=0xYourWallet');
  process.exit(1);
}

const url = new URL(SWAP_API(chainId));
url.searchParams.set('tokenIn', tokenIn);
url.searchParams.set('tokenOut', tokenOut);
url.searchParams.set('amount', amount);
url.searchParams.set('maxSlippage', maxSlippage);
url.searchParams.set('sender', sender);
if (process.env.SUSHI_API_KEY) {
  url.searchParams.set('apiKey', process.env.SUSHI_API_KEY);
}

console.log('GET', url.toString());
const res = await fetch(url);
const data = await res.json();

if (!res.ok) {
  console.error('Swap failed:', data);
  process.exit(1);
}

console.log(JSON.stringify(data, null, 2));

if (data.status === 'Success' && data.tx) {
  console.log('\n# Ready-to-send tx (viem / ethers)');
  console.log({
    to: data.tx.to,
    data: data.tx.data,
    value: data.tx.value ?? '0',
    // On Robinhood, aggregator swaps typically target Red Snwapper:
    expectedRouter: SUSHISWAP.redSnwapper,
  });
}
