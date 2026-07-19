// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";

/// @notice Encode a Uniswap V3 / SushiSwap V3 sqrtPriceX96 from token amounts.
library SqrtPriceMath {
    error ZeroAmount();

    /// @dev sqrtPriceX96 = sqrt(amount1 / amount0) * 2^96
    function encodeSqrtPriceX96(uint256 amount0, uint256 amount1) internal pure returns (uint160) {
        if (amount0 == 0 || amount1 == 0) revert ZeroAmount();
        uint256 ratioX192 = Math.mulDiv(amount1, 1 << 192, amount0);
        return uint160(Math.sqrt(ratioX192));
    }
}
