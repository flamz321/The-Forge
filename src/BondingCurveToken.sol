// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {BondingCurveMath} from "./libraries/BondingCurveMath.sol";
import {SqrtPriceMath} from "./libraries/SqrtPriceMath.sol";
import {TickMath} from "./libraries/TickMath.sol";
import {
    INonfungiblePositionManager,
    ISushiSwapV3Factory,
    IWETH9
} from "./interfaces/ISushiSwapV3.sol";

/// @title BondingCurveToken
/// @notice Pump.fun-style ERC-20 with a constant-product ETH bonding curve that
///         graduates into a SushiSwap V3 (clAMM) pool once the raise target is hit.
contract BondingCurveToken is ERC20, ReentrancyGuard {
    uint256 public constant FEE_DENOMINATOR = 10_000;
    address public constant DEAD = address(0xdead);

    /// @dev Packed constructor args to avoid stack-too-deep.
    struct InitParams {
        string name;
        string symbol;
        string metadataURI;
        address creator;
        address feeRecipient;
        address positionManager;
        address weth;
        uint24 poolFee;
        uint256 totalSupplyCap;
        uint256 tokensForSale;
        uint256 virtualEthReserve;
        uint256 graduationEthTarget;
        uint16 protocolFeeBps;
    }

    address public immutable factory;
    address public immutable creator;
    address public immutable feeRecipient;
    address public immutable weth;

    uint256 public immutable totalSupplyCap;
    uint256 public immutable tokensForSale;
    uint256 public immutable tokensForLiquidity;
    uint256 public immutable virtualEthReserve;
    uint256 public immutable graduationEthTarget;
    uint16 public immutable protocolFeeBps;
    uint24 public immutable poolFee;

    string public metadataURI;
    address public positionManager;

    uint256 public virtualEth;
    uint256 public virtualTokens;
    uint256 public realEthReserves;
    uint256 public tokensSold;
    bool public graduated;
    address public pool;
    uint256 public positionTokenId;

    error OnlyFactory();
    error AlreadyGraduated();
    error CurveNotComplete();
    error SlippageExceeded();
    error InvalidAmount();
    error TransferFailed();
    error PositionManagerNotSet();
    error DirectEthNotAllowed();

    event Buy(address indexed buyer, uint256 ethIn, uint256 tokensOut, uint256 feeEth);
    event Sell(address indexed seller, uint256 tokensIn, uint256 ethOut, uint256 feeEth);
    event Graduated(
        address indexed pool,
        uint256 indexed positionTokenId,
        uint256 ethLiquidity,
        uint256 tokenLiquidity,
        uint128 liquidity
    );
    event MetadataURIUpdated(string metadataURI);
    event PositionManagerUpdated(address indexed positionManager);

    modifier onlyFactory() {
        if (msg.sender != factory) revert OnlyFactory();
        _;
    }

    modifier notGraduated() {
        if (graduated) revert AlreadyGraduated();
        _;
    }

    constructor(InitParams memory p) ERC20(p.name, p.symbol) {
        require(p.creator != address(0) && p.feeRecipient != address(0), "zero addr");
        require(p.weth != address(0), "weth");
        require(p.tokensForSale > 0 && p.tokensForSale < p.totalSupplyCap, "supply");
        require(p.virtualEthReserve > 0 && p.graduationEthTarget > 0, "curve");
        require(p.protocolFeeBps < FEE_DENOMINATOR, "fee");
        require(p.poolFee > 0, "pool fee");

        factory = msg.sender;
        creator = p.creator;
        feeRecipient = p.feeRecipient;
        metadataURI = p.metadataURI;
        positionManager = p.positionManager;
        weth = p.weth;
        poolFee = p.poolFee;

        totalSupplyCap = p.totalSupplyCap;
        tokensForSale = p.tokensForSale;
        tokensForLiquidity = p.totalSupplyCap - p.tokensForSale;
        virtualEthReserve = p.virtualEthReserve;
        graduationEthTarget = p.graduationEthTarget;
        protocolFeeBps = p.protocolFeeBps;

        // Seed virtual reserves so selling `tokensForSale` raises ~graduationEthTarget.
        virtualEth = p.virtualEthReserve;
        virtualTokens = (p.tokensForSale * (p.virtualEthReserve + p.graduationEthTarget))
            / p.graduationEthTarget;

        _mint(address(this), p.totalSupplyCap);
    }

    // -------------------------------------------------------------------------
    // Quotes
    // -------------------------------------------------------------------------

    function getBuyQuote(uint256 ethAmount)
        public
        view
        returns (uint256 tokensOut, uint256 feeEth, uint256 ethToCurve)
    {
        if (ethAmount == 0 || graduated) return (0, 0, 0);

        feeEth = (ethAmount * protocolFeeBps) / FEE_DENOMINATOR;
        ethToCurve = ethAmount - feeEth;

        uint256 remaining = graduationEthTarget - realEthReserves;
        if (ethToCurve > remaining) {
            ethToCurve = remaining;
            if (protocolFeeBps == 0) {
                feeEth = 0;
            } else {
                uint256 gross = (ethToCurve * FEE_DENOMINATOR) / (FEE_DENOMINATOR - protocolFeeBps);
                feeEth = gross - ethToCurve;
            }
        }

        tokensOut = BondingCurveMath.getTokensOut(ethToCurve, virtualEth, virtualTokens);
        uint256 remainingTokens = tokensForSale - tokensSold;
        if (tokensOut > remainingTokens) {
            tokensOut = remainingTokens;
        }
    }

    function getSellQuote(uint256 tokenAmount)
        public
        view
        returns (uint256 ethOut, uint256 feeEth, uint256 ethFromCurve)
    {
        if (tokenAmount == 0 || graduated) return (0, 0, 0);

        ethFromCurve = BondingCurveMath.getEthOut(tokenAmount, virtualEth, virtualTokens);
        if (ethFromCurve > realEthReserves) {
            ethFromCurve = realEthReserves;
        }
        feeEth = (ethFromCurve * protocolFeeBps) / FEE_DENOMINATOR;
        ethOut = ethFromCurve - feeEth;
    }

    function marketCap() external view returns (uint256) {
        if (virtualTokens <= 1e18) return 0;
        uint256 ethForOne = BondingCurveMath.getEthInForTokens(1e18, virtualEth, virtualTokens);
        return (ethForOne * totalSupplyCap) / 1e18;
    }

    function progressBps() external view returns (uint256) {
        return (realEthReserves * FEE_DENOMINATOR) / graduationEthTarget;
    }

    // -------------------------------------------------------------------------
    // Trading
    // -------------------------------------------------------------------------

    function buy(uint256 minTokensOut, address to)
        external
        payable
        nonReentrant
        notGraduated
        returns (uint256 tokensOut)
    {
        if (msg.value == 0) revert InvalidAmount();
        if (to == address(0)) to = msg.sender;

        (uint256 quoteTokens, uint256 feeEth, uint256 ethToCurve) = getBuyQuote(msg.value);
        if (quoteTokens < minTokensOut) revert SlippageExceeded();
        if (quoteTokens == 0 || ethToCurve == 0) revert InvalidAmount();

        uint256 totalUsed = ethToCurve + feeEth;
        if (msg.value > totalUsed) {
            _sendEth(msg.sender, msg.value - totalUsed);
        }

        if (feeEth > 0) {
            _sendEth(feeRecipient, feeEth);
        }

        virtualEth += ethToCurve;
        virtualTokens -= quoteTokens;
        realEthReserves += ethToCurve;
        tokensSold += quoteTokens;

        _transfer(address(this), to, quoteTokens);

        emit Buy(to, ethToCurve, quoteTokens, feeEth);

        if (realEthReserves >= graduationEthTarget || tokensSold >= tokensForSale) {
            _graduate();
        }

        return quoteTokens;
    }

    function sell(uint256 tokenAmount, uint256 minEthOut, address to)
        external
        nonReentrant
        notGraduated
        returns (uint256 ethOut)
    {
        if (tokenAmount == 0) revert InvalidAmount();
        if (to == address(0)) to = msg.sender;

        (uint256 quoteEth, uint256 feeEth, uint256 ethFromCurve) = getSellQuote(tokenAmount);
        if (quoteEth < minEthOut) revert SlippageExceeded();
        if (quoteEth == 0) revert InvalidAmount();

        _transfer(msg.sender, address(this), tokenAmount);

        virtualTokens += tokenAmount;
        virtualEth -= ethFromCurve;
        realEthReserves -= ethFromCurve;
        tokensSold -= tokenAmount;

        if (feeEth > 0) {
            _sendEth(feeRecipient, feeEth);
        }
        _sendEth(to, quoteEth);

        emit Sell(msg.sender, tokenAmount, quoteEth, feeEth);
        return quoteEth;
    }

    function graduate() external nonReentrant notGraduated {
        if (realEthReserves < graduationEthTarget && tokensSold < tokensForSale) {
            revert CurveNotComplete();
        }
        _graduate();
    }

    // -------------------------------------------------------------------------
    // Admin
    // -------------------------------------------------------------------------

    function setPositionManager(address manager) external onlyFactory {
        positionManager = manager;
        emit PositionManagerUpdated(manager);
    }

    function setMetadataURI(string calldata uri) external {
        if (msg.sender != creator && msg.sender != factory) revert OnlyFactory();
        metadataURI = uri;
        emit MetadataURIUpdated(uri);
    }

    // -------------------------------------------------------------------------
    // Internals
    // -------------------------------------------------------------------------

    function _graduate() internal {
        if (graduated) revert AlreadyGraduated();
        graduated = true;

        address npm = positionManager;
        if (npm == address(0)) revert PositionManagerNotSet();

        uint256 ethLiquidity = realEthReserves;
        uint256 tokenLiquidity = balanceOf(address(this));

        if (tokenLiquidity > tokensForLiquidity) {
            _burn(address(this), tokenLiquidity - tokensForLiquidity);
            tokenLiquidity = tokensForLiquidity;
        }

        realEthReserves = 0;

        // Wrap ETH → WETH for the clAMM mint.
        IWETH9(weth).deposit{value: ethLiquidity}();

        address token0 = address(this) < weth ? address(this) : weth;
        address token1 = address(this) < weth ? weth : address(this);
        bool tokenIsToken0 = address(this) < weth;

        uint256 amount0Desired = tokenIsToken0 ? tokenLiquidity : ethLiquidity;
        uint256 amount1Desired = tokenIsToken0 ? ethLiquidity : tokenLiquidity;

        uint160 sqrtPriceX96 = SqrtPriceMath.encodeSqrtPriceX96(amount0Desired, amount1Desired);

        pool = INonfungiblePositionManager(npm)
            .createAndInitializePoolIfNecessary(token0, token1, poolFee, sqrtPriceX96);

        int24 tickSpacing = ISushiSwapV3Factory(INonfungiblePositionManager(npm).factory())
            .feeAmountTickSpacing(poolFee);
        if (tickSpacing == 0) {
            // Fallback for mocks / unusual fee tiers: 1% → 200 tick spacing.
            tickSpacing = 200;
        }
        (int24 tickLower, int24 tickUpper) = TickMath.fullRangeTicks(tickSpacing);

        _approve(address(this), npm, tokenLiquidity);
        IERC20(weth).approve(npm, ethLiquidity);

        (uint256 tokenId, uint128 liquidity, uint256 amount0, uint256 amount1) = INonfungiblePositionManager(
                npm
            )
            .mint(
                INonfungiblePositionManager.MintParams({
                token0: token0,
                token1: token1,
                fee: poolFee,
                tickLower: tickLower,
                tickUpper: tickUpper,
                amount0Desired: amount0Desired,
                amount1Desired: amount1Desired,
                amount0Min: 0,
                amount1Min: 0,
                recipient: address(this),
                deadline: block.timestamp
            })
            );

        positionTokenId = tokenId;

        // Permanently lock the position NFT.
        INonfungiblePositionManager(npm).safeTransferFrom(address(this), DEAD, tokenId);

        // Burn leftover launch tokens; unwrap leftover WETH dust.
        uint256 leftoverTokens = balanceOf(address(this));
        if (leftoverTokens > 0) {
            _burn(address(this), leftoverTokens);
        }
        uint256 leftoverWeth = IWETH9(weth).balanceOf(address(this));
        if (leftoverWeth > 0) {
            IWETH9(weth).withdraw(leftoverWeth);
        }

        uint256 ethUsed = tokenIsToken0 ? amount1 : amount0;
        uint256 tokenUsed = tokenIsToken0 ? amount0 : amount1;
        emit Graduated(pool, tokenId, ethUsed, tokenUsed, liquidity);
    }

    function _sendEth(address to, uint256 amount) internal {
        (bool ok,) = to.call{value: amount}("");
        if (!ok) revert TransferFailed();
    }

    receive() external payable {
        // Accept ETH from WETH unwrap and from the position manager refunds.
        if (msg.sender != weth && msg.sender != positionManager) revert DirectEthNotAllowed();
    }

    /// @dev Accept the position NFT during mint (recipient = this) before transferring to DEAD.
    function onERC721Received(address, address, uint256, bytes calldata)
        external
        pure
        returns (bytes4)
    {
        return this.onERC721Received.selector;
    }
}
