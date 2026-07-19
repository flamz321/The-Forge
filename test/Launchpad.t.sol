// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {LaunchpadFactory} from "../src/LaunchpadFactory.sol";
import {BondingCurveToken} from "../src/BondingCurveToken.sol";
import {BondingCurveMath} from "../src/libraries/BondingCurveMath.sol";
import {SqrtPriceMath} from "../src/libraries/SqrtPriceMath.sol";
import {SushiRobinhood} from "../src/libraries/SushiRobinhood.sol";
import {MockNonfungiblePositionManager, MockWETH} from "./mocks/MockSushiSwapV3.sol";

contract LaunchpadTest is Test {
    LaunchpadFactory internal factory;
    MockNonfungiblePositionManager internal npm;
    MockWETH internal weth;

    address internal owner = makeAddr("owner");
    address internal feeRecipient = makeAddr("feeRecipient");
    address internal alice = makeAddr("alice");
    address internal bob = makeAddr("bob");

    uint256 internal constant TOTAL_SUPPLY = 1_000_000_000 ether;
    uint256 internal constant TOKENS_FOR_SALE = 800_000_000 ether;
    uint256 internal constant VIRTUAL_ETH = 5 ether;
    uint256 internal constant GRADUATION_ETH = 10 ether;
    uint16 internal constant FEE_BPS = 100; // 1%
    uint24 internal constant POOL_FEE = 10_000; // 1% clAMM fee
    uint256 internal constant CREATION_FEE = 0.01 ether;

    function setUp() public {
        weth = new MockWETH();
        npm = new MockNonfungiblePositionManager(address(weth));

        LaunchpadFactory.CurveConfig memory cfg = LaunchpadFactory.CurveConfig({
            totalSupplyCap: TOTAL_SUPPLY,
            tokensForSale: TOKENS_FOR_SALE,
            virtualEthReserve: VIRTUAL_ETH,
            graduationEthTarget: GRADUATION_ETH,
            protocolFeeBps: FEE_BPS,
            poolFee: POOL_FEE
        });

        factory = new LaunchpadFactory(
            owner, feeRecipient, address(npm), address(weth), CREATION_FEE, cfg
        );

        vm.deal(alice, 100 ether);
        vm.deal(bob, 100 ether);
    }

    function _createToken() internal returns (BondingCurveToken token) {
        vm.prank(alice);
        address tokenAddr =
            factory.createToken{value: CREATION_FEE}("Pepe RH", "PRH", "ipfs://pepe");
        token = BondingCurveToken(payable(tokenAddr));
    }

    function test_CreateToken() public {
        uint256 feeBalBefore = feeRecipient.balance;

        BondingCurveToken token = _createToken();

        assertEq(token.name(), "Pepe RH");
        assertEq(token.symbol(), "PRH");
        assertEq(token.creator(), alice);
        assertEq(token.totalSupply(), TOTAL_SUPPLY);
        assertEq(token.balanceOf(address(token)), TOTAL_SUPPLY);
        assertEq(token.tokensForSale(), TOKENS_FOR_SALE);
        assertEq(token.tokensForLiquidity(), TOTAL_SUPPLY - TOKENS_FOR_SALE);
        assertEq(token.positionManager(), address(npm));
        assertEq(token.weth(), address(weth));
        assertEq(token.poolFee(), POOL_FEE);
        assertTrue(factory.isLaunchedToken(address(token)));
        assertEq(factory.allTokensLength(), 1);
        assertEq(feeRecipient.balance - feeBalBefore, CREATION_FEE);
        assertEq(
            token.virtualTokens(),
            (TOKENS_FOR_SALE * (VIRTUAL_ETH + GRADUATION_ETH)) / GRADUATION_ETH
        );
    }

    function test_CreateToken_RefundsExcessFee() public {
        uint256 aliceBefore = alice.balance;
        vm.prank(alice);
        factory.createToken{value: 1 ether}("A", "A", "uri");
        assertEq(aliceBefore - alice.balance, CREATION_FEE);
    }

    function test_BuyAndSellRoundTrip() public {
        BondingCurveToken token = _createToken();

        uint256 feeBefore = feeRecipient.balance;
        vm.prank(bob);
        uint256 bought = token.buy{value: 1 ether}(0, bob);

        assertGt(bought, 0);
        assertEq(token.balanceOf(bob), bought);
        assertGt(token.realEthReserves(), 0);
        assertGt(feeRecipient.balance, feeBefore);

        uint256 ethBefore = bob.balance;
        vm.prank(bob);
        uint256 ethOut = token.sell(bought, 0, bob);

        assertGt(ethOut, 0);
        assertEq(token.balanceOf(bob), 0);
        assertEq(bob.balance - ethBefore, ethOut);
        assertLt(ethOut, 1 ether);
    }

    function test_BuyQuoteMatchesExecution() public {
        BondingCurveToken token = _createToken();
        (uint256 tokensOut, uint256 feeEth, uint256 ethToCurve) = token.getBuyQuote(0.5 ether);

        vm.prank(bob);
        uint256 bought = token.buy{value: 0.5 ether}(tokensOut, bob);

        assertEq(bought, tokensOut);
        assertEq(token.realEthReserves(), ethToCurve);
        assertEq(feeRecipient.balance, CREATION_FEE + feeEth);
    }

    function test_SlippageRevertsOnBuy() public {
        BondingCurveToken token = _createToken();
        (uint256 tokensOut,,) = token.getBuyQuote(0.1 ether);

        vm.prank(bob);
        vm.expectRevert(BondingCurveToken.SlippageExceeded.selector);
        token.buy{value: 0.1 ether}(tokensOut + 1, bob);
    }

    function test_GraduationToSushiClamm() public {
        BondingCurveToken token = _createToken();

        uint256 gross = (GRADUATION_ETH * 10_000) / (10_000 - FEE_BPS) + 0.05 ether;
        vm.prank(bob);
        token.buy{value: gross}(0, bob);

        assertTrue(token.graduated());
        assertEq(token.realEthReserves(), 0);
        assertTrue(token.pool() != address(0));
        assertGt(token.positionTokenId(), 0);
        // Position NFT locked at dead address.
        assertEq(npm.ownerOf(token.positionTokenId()), address(0xdead));

        vm.prank(alice);
        vm.expectRevert(BondingCurveToken.AlreadyGraduated.selector);
        token.buy{value: 0.1 ether}(0, alice);
    }

    function test_GraduationBurnsUnsoldInventory() public {
        BondingCurveToken token = _createToken();

        uint256 gross = (GRADUATION_ETH * 10_000) / (10_000 - FEE_BPS) + 0.05 ether;
        vm.prank(bob);
        token.buy{value: gross}(0, bob);

        assertTrue(token.graduated());
        assertEq(token.balanceOf(address(token)), 0);
    }

    function test_ProgressAndMarketCap() public {
        BondingCurveToken token = _createToken();
        assertEq(token.progressBps(), 0);
        assertGt(token.marketCap(), 0);

        vm.prank(bob);
        token.buy{value: 1 ether}(0, bob);

        assertGt(token.progressBps(), 0);
        assertLt(token.progressBps(), 10_000);
    }

    function test_MathLibrary() public pure {
        uint256 vEth = 5 ether;
        uint256 vTok = 1_200_000_000 ether;
        uint256 tokensOut = BondingCurveMath.getTokensOut(1 ether, vEth, vTok);
        assertGt(tokensOut, 0);

        uint256 ethOut = BondingCurveMath.getEthOut(tokensOut, vEth + 1 ether, vTok - tokensOut);
        assertApproxEqRel(ethOut, 1 ether, 0.001e18);

        uint160 sqrtP = SqrtPriceMath.encodeSqrtPriceX96(200_000_000 ether, 10 ether);
        assertGt(uint256(sqrtP), 0);
    }

    function test_SushiRobinhoodAddresses() public pure {
        assertEq(SushiRobinhood.CHAIN_ID, 4663);
        assertEq(SushiRobinhood.V3_POSITION_MANAGER, 0x51d0e5188afe12d502e29D982d20C190e7816107);
        assertEq(SushiRobinhood.WETH, 0x0Bd7D308f8E1639FAb988df18A8011f41EAcAD73);
        assertEq(SushiRobinhood.DEFAULT_POOL_FEE, 10_000);
    }

    function test_OnlyOwnerCanUpdateConfig() public {
        LaunchpadFactory.CurveConfig memory cfg = LaunchpadFactory.CurveConfig({
            totalSupplyCap: TOTAL_SUPPLY,
            tokensForSale: TOKENS_FOR_SALE,
            virtualEthReserve: 3 ether,
            graduationEthTarget: 8 ether,
            protocolFeeBps: 50,
            poolFee: 3000
        });

        vm.prank(alice);
        vm.expectRevert();
        factory.setCurveConfig(cfg);

        vm.prank(owner);
        factory.setCurveConfig(cfg);

        (
            uint256 totalSupplyCap,
            uint256 tokensForSale,
            uint256 virtualEthReserve,
            uint256 graduationEthTarget,
            uint16 protocolFeeBps,
            uint24 poolFee
        ) = factory.curveConfig();

        assertEq(virtualEthReserve, 3 ether);
        assertEq(graduationEthTarget, 8 ether);
        assertEq(protocolFeeBps, 50);
        assertEq(poolFee, 3000);
        assertEq(totalSupplyCap, TOTAL_SUPPLY);
        assertEq(tokensForSale, TOKENS_FOR_SALE);
    }

    function test_InsufficientCreationFeeReverts() public {
        vm.prank(alice);
        vm.expectRevert(LaunchpadFactory.InsufficientCreationFee.selector);
        factory.createToken{value: CREATION_FEE - 1}("X", "X", "uri");
    }

    function test_FactoryDefaultsToSushiRobinhoodWhenZero() public {
        LaunchpadFactory.CurveConfig memory cfg = LaunchpadFactory.CurveConfig({
            totalSupplyCap: TOTAL_SUPPLY,
            tokensForSale: TOKENS_FOR_SALE,
            virtualEthReserve: VIRTUAL_ETH,
            graduationEthTarget: GRADUATION_ETH,
            protocolFeeBps: FEE_BPS,
            poolFee: POOL_FEE
        });

        LaunchpadFactory f =
            new LaunchpadFactory(owner, feeRecipient, address(0), address(0), CREATION_FEE, cfg);

        assertEq(f.positionManager(), SushiRobinhood.V3_POSITION_MANAGER);
        assertEq(f.weth(), SushiRobinhood.WETH);
    }
}
