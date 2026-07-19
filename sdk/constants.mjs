/** Robinhood Chain + SushiSwap deployments used by The Forge launchpad. */
export const ROBINHOOD_CHAIN_ID = 4663;
export const ROBINHOOD_TESTNET_CHAIN_ID = 46630;

export const NATIVE_ETH = '0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE';

/** From sushi-labs/sushi SDK */
export const SUSHISWAP = {
  weth: '0x0bd7D308f8E1639FaB988dF18a8011F41eACAD73',
  v3Factory: '0xe51960F1B45f1c9FB6D166e6A884f866FC70433b',
  v3PositionManager: '0x51D0e5188AFE12d502e29D982D20C190E7816107',
  v3Quoter: '0x3e290E5E01818002A0b672148BdC7514d861C7B3',
  v2Factory: '0xe52Abd50ad151EcDF56427eFFd715e703696A6b1',
  v2Router: '0x9A55D3d0c0F09859c7869510f53ED0A30b340766',
  redSnwapper: '0x8e6Fd69A77E88Ee20ba4B4FBd59dfCDA3Ec0E98a',
  defaultPoolFee: 10_000,
};

export const QUOTE_API = (chainId = ROBINHOOD_CHAIN_ID) =>
  `https://api.sushi.com/quote/v7/${chainId}`;

export const SWAP_API = (chainId = ROBINHOOD_CHAIN_ID) =>
  `https://api.sushi.com/swap/v7/${chainId}`;
