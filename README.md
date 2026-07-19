# The Forge — Bonding Curve Launchpad (Robinhood Chain)

Pump.fun-style token launchpad for **Robinhood Chain** (EVM / Arbitrum Orbit L2).

Creators deploy an ERC-20 through the factory. Traders buy and sell against a constant-product ETH bonding curve. When the raise target is hit, remaining inventory plus raised ETH are seeded into a Uniswap V2 pool and LP tokens are burned.

## Contracts

| Contract | Role |
|---|---|
| `LaunchpadFactory` | Creates tokens, holds curve config, creation fee, fee recipient, Uniswap router |
| `BondingCurveToken` | ERC-20 + buy/sell curve + automatic graduation |
| `BondingCurveMath` | Constant-product (`x * y = k`) quote helpers |

### Default curve parameters

| Param | Value |
|---|---|
| Total supply | 1,000,000,000 |
| Tokens on curve | 800,000,000 |
| Tokens for Uniswap LP | 200,000,000 |
| Virtual ETH reserve | 5 ETH |
| Graduation target | 10 ETH (real ETH into the curve) |
| Protocol fee | 1% on buys/sells |
| Creation fee | 0.01 ETH |

Virtual token reserves are seeded so that selling the full curve inventory raises approximately the graduation target:

```
virtualTokens = tokensForSale * (virtualEth + graduationEth) / graduationEth
```

## Robinhood Chain networks

| | Mainnet | Testnet |
|---|---|---|
| Chain ID | `4663` | `46630` |
| RPC | `https://rpc.mainnet.chain.robinhood.com` | `https://rpc.testnet.chain.robinhood.com` |
| Explorer | [Blockscout](https://robinhoodchain.blockscout.com) | [Blockscout](https://explorer.testnet.chain.robinhood.com) |
| Gas token | ETH | ETH |

## Quick start

```bash
# Install Foundry (https://book.getfoundry.sh)
curl -L https://foundry.paradigm.xyz | bash && foundryup

# Deps + tests
forge install
forge test -vv
```

## Deploy factory (testnet)

```bash
cp .env.example .env
# fill PRIVATE_KEY, RH_RPC_URL, optional FEE_RECIPIENT / UNISWAP_ROUTER

source .env

forge script script/Deploy.s.sol:Deploy \
  --rpc-url $RH_RPC_URL \
  --broadcast \
  --verify \
  --verifier blockscout \
  --verifier-url https://explorer.testnet.chain.robinhood.com/api/
```

Set `UNISWAP_ROUTER` to a Uniswap V2-compatible router on Robinhood Chain before any token graduates. You can also call `setUniswapRouter` / `setTokenRouter` later as owner.

## Create a token

```bash
export FACTORY=0xYourFactory
export TOKEN_NAME="My Token"
export TOKEN_SYMBOL="MTK"
export TOKEN_URI="ipfs://..."

forge script script/CreateToken.s.sol:CreateToken \
  --rpc-url $RH_RPC_URL \
  --broadcast
```

Or from a wallet / ethers / viem:

```solidity
factory.createToken{value: creationFee}("My Token", "MTK", "ipfs://...");
```

## Trade

```solidity
// Buy with ETH
token.buy{value: 0.1 ether}(minTokensOut, recipient);

// Sell tokens back to the curve
token.sell(tokenAmount, minEthOut, recipient);

// Quotes
(tokenOut, feeEth, ethToCurve) = token.getBuyQuote(ethAmount);
(ethOut, feeEth, ethFromCurve) = token.getSellQuote(tokenAmount);
```

When `realEthReserves >= graduationEthTarget`, the final buy triggers graduation:

1. Unsold curve tokens are burned
2. Reserved LP tokens + raised ETH are added via `UniswapV2Router.addLiquidityETH`
3. LP tokens are sent to `0xdead`
4. Further curve buys/sells revert

## Admin (factory owner)

- `setCreationFee`
- `setFeeRecipient`
- `setUniswapRouter`
- `setCurveConfig` — applies to **future** launches only
- `setTokenRouter` — update router on an existing ungraduated token

## Project layout

```
src/
  LaunchpadFactory.sol
  BondingCurveToken.sol
  libraries/BondingCurveMath.sol
  interfaces/IUniswapV2Router02.sol
script/
  Deploy.s.sol
  CreateToken.s.sol
test/
  Launchpad.t.sol
  mocks/MockUniswapV2.sol
```

## Security notes

- Contracts are unaudited reference implementations — review before mainnet use.
- Graduation requires a working Uniswap V2 router; set it before the raise completes.
- Never commit real private keys; use `.env` (gitignored).
