# The Forge — Bonding Curve Launchpad (Robinhood Chain + SushiSwap)

Pump.fun-style token launchpad for **Robinhood Chain**. Creators deploy an ERC-20 through the factory; traders buy/sell on a constant-product ETH bonding curve. When the raise target is hit, remaining inventory + raised ETH seed a **SushiSwap V3 (clAMM)** full-range position and the position NFT is locked forever.

Post-graduation trading uses the [Sushi Quote](https://docs.sushi.com/api/examples/quote) / [Swap](https://docs.sushi.com/api/examples/swap) APIs (and Red Snwapper onchain).

## Contracts

| Contract | Role |
|---|---|
| `LaunchpadFactory` | Creates tokens; holds curve config, fees, Sushi V3 position manager + WETH |
| `BondingCurveToken` | ERC-20 + buy/sell curve + automatic clAMM graduation |
| `BondingCurveMath` | Constant-product (`x * y = k`) quote helpers |
| `SushiRobinhood` | Canonical Sushi + WETH addresses on Robinhood mainnet |

### Graduation (SushiSwap clAMM)

On raise completion the token:

1. Burns unsold curve inventory
2. Wraps raised ETH → WETH
3. `createAndInitializePoolIfNecessary` on the Sushi V3 NonfungiblePositionManager
4. Mints a **full-range** liquidity position at the final curve price
5. Transfers the position NFT to `0xdead`

See [Sushi clAMM docs](https://docs.sushi.com/contracts/clamm).

### Robinhood mainnet Sushi addresses (from `sushi` SDK)

| Contract | Address |
|---|---|
| WETH | `0x0bd7D308f8E1639FaB988dF18a8011F41eACAD73` |
| V3 Factory | `0xe51960F1B45f1c9FB6D166e6A884f866FC70433b` |
| V3 Position Manager | `0x51D0e5188AFE12d502e29D982D20C190E7816107` |
| V3 Quoter | `0x3e290E5E01818002A0b672148BdC7514d861C7B3` |
| V2 Factory | `0xe52Abd50ad151EcDF56427eFFd715e703696A6b1` |
| V2 Router | `0x9A55D3d0c0F09859c7869510f53ED0A30b340766` |
| Red Snwapper | `0x8e6Fd69A77E88Ee20ba4B4FBd59dfCDA3Ec0E98a` |

### Default curve parameters

| Param | Value |
|---|---|
| Total supply | 1,000,000,000 |
| Tokens on curve | 800,000,000 |
| Tokens for Sushi LP | 200,000,000 |
| Virtual ETH reserve | 5 ETH |
| Graduation target | 10 ETH |
| Protocol fee | 1% on buys/sells |
| Creation fee | 0.01 ETH |
| clAMM pool fee | 1% (`10000`) |

## Robinhood Chain networks

| | Mainnet | Testnet |
|---|---|---|
| Chain ID | `4663` | `46630` |
| RPC | `https://rpc.mainnet.chain.robinhood.com` | `https://rpc.testnet.chain.robinhood.com` |
| Explorer | [Blockscout](https://robinhoodchain.blockscout.com) | [Blockscout](https://explorer.testnet.chain.robinhood.com) |

## Quick start

```bash
curl -L https://foundry.paradigm.xyz | bash && foundryup
forge install
forge test -vv
```

## Deploy factory

```bash
cp .env.example .env
# fill PRIVATE_KEY + RH_RPC_URL
# SUSHI_POSITION_MANAGER / WETH default to Robinhood mainnet Sushi deployments

source .env

forge script script/Deploy.s.sol:Deploy \
  --rpc-url $RH_RPC_URL \
  --broadcast \
  --verify \
  --verifier blockscout \
  --verifier-url https://explorer.testnet.chain.robinhood.com/api/
```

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

## Trade on the curve

```solidity
token.buy{value: 0.1 ether}(minTokensOut, recipient);
token.sell(tokenAmount, minEthOut, recipient);

(tokenOut, feeEth, ethToCurve) = token.getBuyQuote(ethAmount);
(ethOut, feeEth, ethFromCurve) = token.getSellQuote(tokenAmount);
```

## Trade after graduation (Sushi API)

Helpers live in `sdk/` and match the official Sushi examples:

```bash
# Quote ETH → graduated token on Robinhood
TOKEN_OUT=0xYourToken AMOUNT=1000000000000000 node sdk/quote.mjs

# Build swap calldata (does not broadcast)
SENDER=0xYourWallet TOKEN_OUT=0xYourToken AMOUNT=1000000000000000 node sdk/swap.mjs
```

Endpoints used:

- Quote: `https://api.sushi.com/quote/v7/4663`
- Swap: `https://api.sushi.com/swap/v7/4663`

Optional `SUSHI_API_KEY` from [sushi.com/portal](https://sushi.com/portal).

## Admin (factory owner)

- `setCreationFee` / `setFeeRecipient`
- `setPositionManager` / `setWeth`
- `setCurveConfig` — future launches only
- `setTokenPositionManager` — update an ungraduated token

## Project layout

```
src/
  LaunchpadFactory.sol
  BondingCurveToken.sol
  interfaces/ISushiSwapV3.sol
  libraries/{BondingCurveMath,SqrtPriceMath,TickMath,SushiRobinhood}.sol
script/
  Deploy.s.sol
  CreateToken.s.sol
sdk/
  quote.mjs
  swap.mjs
  constants.mjs
test/
  Launchpad.t.sol
  mocks/MockSushiSwapV3.sol
```

## Security notes

- Unaudited reference implementation — review before mainnet use.
- Graduation requires the Sushi V3 position manager + WETH (defaults wired for Robinhood mainnet).
- Never commit real private keys.
