// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test, console2} from "forge-std/Test.sol";
import {LaunchpadFactory} from "../src/LaunchpadFactory.sol";
import {BondingCurveToken} from "../src/BondingCurveToken.sol";
import {BondingCurveMath} from "../src/libraries/BondingCurveMath.sol";
import {MockUniswapV2Router, MockWETH} from "./mocks/MockUniswapV2.sol";

contract LaunchpadTest is Test {
    LaunchpadFactory internal factory;
    MockUniswapV2Router internal router;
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
    uint256 internal constant CREATION_FEE = 0.01 ether;

    function setUp() public {
        weth = new MockWETH();
        router = new MockUniswapV2Router(address(weth));

        LaunchpadFactory.CurveConfig memory cfg = LaunchpadFactory.CurveConfig({
            totalSupplyCap: TOTAL_SUPPLY,
            tokensForSale: TOKENS_FOR_SALE,
            virtualEthReserve: VIRTUAL_ETH,
            graduationEthTarget: GRADUATION_ETH,
            protocolFeeBps: FEE_BPS
        });

        factory = new LaunchpadFactory(owner, feeRecipient, address(router), CREATION_FEE, cfg);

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
        assertTrue(factory.isLaunchedToken(address(token)));
        assertEq(factory.allTokensLength(), 1);
        assertEq(factory.creatorTokensLength(alice), 1);
        assertEq(feeRecipient.balance - feeBalBefore, CREATION_FEE);

        // Virtual tokens seeded so full sale ~= graduation target.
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
        // Round-trip loses the protocol fee both ways.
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

    function test_GraduationOnFullRaise() public {
        BondingCurveToken token = _createToken();

        // Buy in chunks until the curve graduates. Account for 1% fee so net ETH to curve = 10.
        // Gross needed ≈ 10 / 0.99
        uint256 gross = (GRADUATION_ETH * 10_000) / (10_000 - FEE_BPS) + 0.05 ether;

        vm.prank(bob);
        token.buy{value: gross}(0, bob);

        assertTrue(token.graduated());
        assertEq(token.realEthReserves(), 0);
        assertTrue(token.pair() != address(0));

        // Curve trading disabled after graduation.
        vm.prank(alice);
        vm.expectRevert(BondingCurveToken.AlreadyGraduated.selector);
        token.buy{value: 0.1 ether}(0, alice);
    }

    function test_GraduationBurnsUnsoldAndLocksLP() public {
        BondingCurveToken token = _createToken();

        uint256 gross = (GRADUATION_ETH * 10_000) / (10_000 - FEE_BPS) + 0.05 ether;
        vm.prank(bob);
        token.buy{value: gross}(0, bob);

        assertTrue(token.graduated());
        // Contract should hold no leftover inventory after burn.
        assertEq(token.balanceOf(address(token)), 0);
        // LP minted to dead address by mock router.
        address pair = token.pair();
        assertGt(IERC20Like(pair).balanceOf(address(0xdead)), 0);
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
        // Selling exactly what was bought (ignoring fees) returns nearly 1 ETH.
        assertApproxEqRel(ethOut, 1 ether, 0.001e18);
    }

    function test_OnlyOwnerCanUpdateConfig() public {
        LaunchpadFactory.CurveConfig memory cfg = LaunchpadFactory.CurveConfig({
            totalSupplyCap: TOTAL_SUPPLY,
            tokensForSale: TOKENS_FOR_SALE,
            virtualEthReserve: 3 ether,
            graduationEthTarget: 8 ether,
            protocolFeeBps: 50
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
            uint16 protocolFeeBps
        ) = factory.curveConfig();

        assertEq(virtualEthReserve, 3 ether);
        assertEq(graduationEthTarget, 8 ether);
        assertEq(protocolFeeBps, 50);
        assertEq(totalSupplyCap, TOTAL_SUPPLY);
        assertEq(tokensForSale, TOKENS_FOR_SALE);
    }

    function test_InsufficientCreationFeeReverts() public {
        vm.prank(alice);
        vm.expectRevert(LaunchpadFactory.InsufficientCreationFee.selector);
        factory.createToken{value: CREATION_FEE - 1}("X", "X", "uri");
    }
}

interface IERC20Like {
    function balanceOf(address) external view returns (uint256);
}
