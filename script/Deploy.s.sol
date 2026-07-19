// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {LaunchpadFactory} from "../src/LaunchpadFactory.sol";
import {SushiRobinhood} from "../src/libraries/SushiRobinhood.sol";

/// @notice Deploy the bonding-curve launchpad factory to Robinhood Chain.
///         Graduation targets SushiSwap V3 clAMM by default.
///
/// Usage:
///   export PRIVATE_KEY=0x...
///   export FEE_RECIPIENT=0x...                 # defaults to deployer
///   export SUSHI_POSITION_MANAGER=0x...        # defaults to RH mainnet NPM
///   export WETH=0x...                          # defaults to RH WETH
///   forge script script/Deploy.s.sol:Deploy \
///     --rpc-url $RH_RPC_URL \
///     --broadcast \
///     --verify \
///     --verifier blockscout \
///     --verifier-url https://explorer.testnet.chain.robinhood.com/api/
contract Deploy is Script {
    uint256 internal constant TOTAL_SUPPLY = 1_000_000_000 ether;
    uint256 internal constant TOKENS_FOR_SALE = 800_000_000 ether;
    uint256 internal constant VIRTUAL_ETH = 5 ether;
    uint256 internal constant GRADUATION_ETH = 10 ether;
    uint16 internal constant PROTOCOL_FEE_BPS = 100; // 1%
    uint256 internal constant CREATION_FEE = 0.01 ether;

    function run() external returns (LaunchpadFactory factory) {
        uint256 pk = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(pk);

        address feeRecipient = vm.envOr("FEE_RECIPIENT", deployer);
        address positionManager =
            vm.envOr("SUSHI_POSITION_MANAGER", SushiRobinhood.V3_POSITION_MANAGER);
        address weth = vm.envOr("WETH", SushiRobinhood.WETH);

        console2.log("Deployer:", deployer);
        console2.log("Fee recipient:", feeRecipient);
        console2.log("Sushi V3 Position Manager:", positionManager);
        console2.log("WETH:", weth);

        LaunchpadFactory.CurveConfig memory cfg = LaunchpadFactory.CurveConfig({
            totalSupplyCap: TOTAL_SUPPLY,
            tokensForSale: TOKENS_FOR_SALE,
            virtualEthReserve: VIRTUAL_ETH,
            graduationEthTarget: GRADUATION_ETH,
            protocolFeeBps: PROTOCOL_FEE_BPS,
            poolFee: SushiRobinhood.DEFAULT_POOL_FEE
        });

        vm.startBroadcast(pk);
        factory =
            new LaunchpadFactory(deployer, feeRecipient, positionManager, weth, CREATION_FEE, cfg);
        vm.stopBroadcast();

        console2.log("LaunchpadFactory deployed at:", address(factory));
    }
}
