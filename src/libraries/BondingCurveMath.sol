// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title BondingCurveMath
/// @notice Constant-product (x*y=k) helpers used by the launchpad bonding curve.
library BondingCurveMath {
    error InsufficientLiquidity();
    error InsufficientOutput();
    error ZeroInput();

    /// @dev Tokens received when spending `ethIn` against virtual reserves.
    function getTokensOut(uint256 ethIn, uint256 virtualEth, uint256 virtualTokens)
        internal
        pure
        returns (uint256 tokensOut)
    {
        if (ethIn == 0) revert ZeroInput();
        if (virtualEth == 0 || virtualTokens == 0) revert InsufficientLiquidity();

        uint256 k = virtualEth * virtualTokens;
        uint256 newVirtualEth = virtualEth + ethIn;
        tokensOut = virtualTokens - (k / newVirtualEth);
        if (tokensOut == 0) revert InsufficientOutput();
    }

    /// @dev ETH received when selling `tokensIn` against virtual reserves.
    function getEthOut(uint256 tokensIn, uint256 virtualEth, uint256 virtualTokens)
        internal
        pure
        returns (uint256 ethOut)
    {
        if (tokensIn == 0) revert ZeroInput();
        if (virtualEth == 0 || virtualTokens == 0) revert InsufficientLiquidity();

        uint256 k = virtualEth * virtualTokens;
        uint256 newVirtualTokens = virtualTokens + tokensIn;
        ethOut = virtualEth - (k / newVirtualTokens);
        if (ethOut == 0) revert InsufficientOutput();
    }

    /// @dev ETH required to buy exactly `tokensOut` (approx inverse of getTokensOut).
    function getEthInForTokens(uint256 tokensOut, uint256 virtualEth, uint256 virtualTokens)
        internal
        pure
        returns (uint256 ethIn)
    {
        if (tokensOut == 0) revert ZeroInput();
        if (tokensOut >= virtualTokens) revert InsufficientLiquidity();

        uint256 k = virtualEth * virtualTokens;
        uint256 newVirtualTokens = virtualTokens - tokensOut;
        ethIn = (k / newVirtualTokens) - virtualEth;
        if (ethIn == 0) revert InsufficientOutput();
    }
}
