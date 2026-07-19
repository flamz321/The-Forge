// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {LaunchpadFactory} from "../src/LaunchpadFactory.sol";

/// @notice Create a new bonding-curve token through an existing factory.
///
///   export PRIVATE_KEY=0x...
///   export FACTORY=0x...
///   export TOKEN_NAME="My Token"
///   export TOKEN_SYMBOL="MTK"
///   export TOKEN_URI="ipfs://..."
///   forge script script/CreateToken.s.sol:CreateToken --rpc-url $RH_RPC_URL --broadcast
contract CreateToken is Script {
    function run() external returns (address token) {
        uint256 pk = vm.envUint("PRIVATE_KEY");
        address factoryAddr = vm.envAddress("FACTORY");
        string memory name = vm.envString("TOKEN_NAME");
        string memory symbol = vm.envString("TOKEN_SYMBOL");
        string memory uri = vm.envOr("TOKEN_URI", string(""));

        LaunchpadFactory factory = LaunchpadFactory(payable(factoryAddr));
        uint256 fee = factory.creationFee();

        vm.startBroadcast(pk);
        token = factory.createToken{value: fee}(name, symbol, uri);
        vm.stopBroadcast();

        console2.log("Token deployed at:", token);
    }
}
