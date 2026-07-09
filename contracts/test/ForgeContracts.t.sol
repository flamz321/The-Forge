// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {CharacterRegistry} from "../src/CharacterRegistry.sol";
import {ForgeToken} from "../src/ForgeToken.sol";
import {ItemMarketplace} from "../src/ItemMarketplace.sol";
import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";

contract MockItem is ERC721 {
    constructor() ERC721("Forge Item", "FITEM") {}

    function mint(address to, uint256 tokenId) external {
        _mint(to, tokenId);
    }
}

contract ForgeContractsTest is Test {
    CharacterRegistry internal registry;
    ForgeToken internal token;
    ItemMarketplace internal market;
    MockItem internal item;

    address internal owner = makeAddr("owner");
    address internal alice = makeAddr("alice");
    address internal bob = makeAddr("bob");
    address internal treasury = makeAddr("treasury");

    function setUp() public {
        registry = new CharacterRegistry(owner);
        token = new ForgeToken(owner, treasury, 1_000_000 ether);
        market = new ItemMarketplace(owner, address(token), treasury, 250);
        item = new MockItem();

        vm.prank(owner);
        token.mint(alice, 10_000 ether);
        vm.prank(owner);
        token.mint(bob, 10_000 ether);
    }

    function test_registerCharacter() public {
        vm.prank(alice);
        registry.registerCharacter("AliceHero", CharacterRegistry.StarterClass.Warrior);

        (string memory username, CharacterRegistry.StarterClass cls,, bool exists) =
            registry.getCharacter(alice);
        assertTrue(exists);
        assertEq(username, "AliceHero");
        assertEq(uint8(cls), uint8(CharacterRegistry.StarterClass.Warrior));
    }

    function test_usernameCaseInsensitiveUniqueness() public {
        vm.prank(alice);
        registry.registerCharacter("Shadow", CharacterRegistry.StarterClass.Rogue);

        vm.prank(bob);
        vm.expectRevert(CharacterRegistry.UsernameTaken.selector);
        registry.registerCharacter("shadow", CharacterRegistry.StarterClass.Mage);
    }

    function test_marketplaceBuyItem() public {
        item.mint(alice, 1);
        vm.startPrank(alice);
        item.setApprovalForAll(address(market), true);
        uint256 listingId = market.listItem(address(item), 1, 1, 100 ether);
        vm.stopPrank();

        vm.startPrank(bob);
        token.approve(address(market), 100 ether);
        market.buyItem(listingId);
        vm.stopPrank();

        assertEq(item.ownerOf(1), bob);
        assertEq(token.balanceOf(alice), 10_000 ether - 2.5 ether + 97.5 ether);
    }

    function test_pauseBlocksListing() public {
        item.mint(alice, 2);
        vm.prank(owner);
        market.pause();

        vm.startPrank(alice);
        item.setApprovalForAll(address(market), true);
        vm.expectRevert();
        market.listItem(address(item), 2, 1, 50 ether);
        vm.stopPrank();
    }
}
