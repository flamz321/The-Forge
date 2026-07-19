/**
 * Sushi Quote API example for Robinhood Chain.
 * Docs: https://docs.sushi.com/api/examples/quote
 *
 * Usage:
 *   TOKEN_OUT=0xYourGraduatedToken AMOUNT=1000000000000000 node quote.mjs
 */
import {
  NATIVE_ETH,
  QUOTE_API,
  ROBINHOOD_CHAIN_ID,
  SUSHISWAP,
} from './constants.mjs';

const chainId = Number(process.env.CHAIN_ID ?? ROBINHOOD_CHAIN_ID);
const tokenIn = process.env.TOKEN_IN ?? NATIVE_ETH;
const tokenOut = process.env.TOKEN_OUT ?? SUSHISWAP.weth;
const amount = process.env.AMOUNT ?? '1000000000000000'; // 0.001 ETH
const maxSlippage = process.env.MAX_SLIPPAGE ?? '0.005';

const url = new URL(QUOTE_API(chainId));
url.searchParams.set('tokenIn', tokenIn);
url.searchParams.set('tokenOut', tokenOut);
url.searchParams.set('amount', amount);
url.searchParams.set('maxSlippage', maxSlippage);

console.log('GET', url.toString());
const res = await fetch(url);
const data = await res.json();

if (!res.ok) {
  console.error('Quote failed:', data);
  process.exit(1);
}

console.log(JSON.stringify(data, null, 2));
