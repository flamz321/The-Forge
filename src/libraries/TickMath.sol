// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @notice Minimal tick helpers for full-range SushiSwap V3 positions.
library TickMath {
    int24 internal constant MIN_TICK = -887272;
    int24 internal constant MAX_TICK = 887272;

    /// @dev Round tick down (toward negative infinity) to a multiple of spacing.
    function nearestUsableTick(int24 tick, int24 tickSpacing) internal pure returns (int24) {
        require(tickSpacing > 0, "spacing");
        int24 compressed = tick / tickSpacing;
        if (tick < 0 && tick % tickSpacing != 0) compressed--;
        int24 usable = compressed * tickSpacing;
        if (usable < MIN_TICK) {
            return ((MIN_TICK / tickSpacing) + 1) * tickSpacing;
        }
        if (usable > MAX_TICK) {
            return (MAX_TICK / tickSpacing) * tickSpacing;
        }
        return usable;
    }

    function fullRangeTicks(int24 tickSpacing)
        internal
        pure
        returns (int24 tickLower, int24 tickUpper)
    {
        tickLower = nearestUsableTick(MIN_TICK, tickSpacing);
        tickUpper = nearestUsableTick(MAX_TICK, tickSpacing);
    }
}
