// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Script} from "forge-std/Script.sol";
import {ForgeToken} from "../src/ForgeToken.sol";
import {CharacterRegistry} from "../src/CharacterRegistry.sol";
import {ItemMarketplace} from "../src/ItemMarketplace.sol";

contract DeployForge is Script {
    function run() external {
        address deployer = vm.envAddress("DEPLOYER");
        address treasury = vm.envAddress("TREASURY");
        uint256 initialMint = vm.envOr("INITIAL_MINT", uint256(100_000_000 ether));
        uint16 feeBps = uint16(vm.envOr("MARKET_FEE_BPS", uint256(250)));

        vm.startBroadcast(deployer);

        ForgeToken token = new ForgeToken(deployer, treasury, initialMint);
        CharacterRegistry registry = new CharacterRegistry(deployer);
        ItemMarketplace market = new ItemMarketplace(deployer, address(token), treasury, feeBps);

        vm.stopBroadcast();

        vm.writeFile(
            "broadcast/deployed-addresses.txt",
            string.concat(
                "FORGE_TOKEN=",
                vm.toString(address(token)),
                "\nCHARACTER_REGISTRY=",
                vm.toString(address(registry)),
                "\nITEM_MARKETPLACE=",
                vm.toString(address(market)),
                "\n"
            )
        );
    }
}
