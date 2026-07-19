// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @notice Canonical SushiSwap + WETH deployments on Robinhood Chain mainnet (4663).
/// @dev Addresses from the official `sushi` SDK (`sushi-labs/sushi`).
library SushiRobinhood {
    uint256 internal constant CHAIN_ID = 4663;

    address internal constant WETH = 0x0Bd7D308f8E1639FAb988df18A8011f41EAcAD73;

    // SushiSwap V3 clAMM
    address internal constant V3_FACTORY = 0xE51960f1B45f1C9FB6D166E6a884F866fC70433B;
    address internal constant V3_POSITION_MANAGER = 0x51d0e5188afe12d502e29D982d20C190e7816107;
    address internal constant V3_QUOTER = 0x3E290e5E01818002A0b672148BdC7514D861C7B3;
    address internal constant V3_TICK_LENS = 0x80126A8D806D029Ac551Ac6f30BAF06b785175d1;
    address internal constant V3_POSITION_HELPER = 0x7906320f8247E36dD9b7B005C8DC740ED4EcC29D;

    // SushiSwap V2 cpAMM (available on RH; graduation uses clAMM)
    address internal constant V2_FACTORY = 0xE52abd50ad151ecDf56427effD715E703696a6B1;
    address internal constant V2_ROUTER = 0x9A55D3d0c0f09859c7869510f53eD0a30B340766;

    // Aggregator swap facade (Sushi Quote/Swap API tx target)
    address internal constant RED_SNWAPPER = 0x8E6fD69A77e88ee20Ba4B4fBd59DfCDA3EC0E98A;

    /// @dev Default graduation fee tier: 1% (meme-friendly).
    uint24 internal constant DEFAULT_POOL_FEE = 10_000;
}
