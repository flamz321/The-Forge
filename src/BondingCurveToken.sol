// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {BondingCurveMath} from "./libraries/BondingCurveMath.sol";
import {IUniswapV2Factory, IUniswapV2Router02} from "./interfaces/IUniswapV2Router02.sol";

/// @title BondingCurveToken
/// @notice Pump.fun-style ERC-20 with a constant-product ETH bonding curve that
///         graduates into a Uniswap V2 pool once the raise target is hit.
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
        address uniswapRouter;
        uint256 totalSupplyCap;
        uint256 tokensForSale;
        uint256 virtualEthReserve;
        uint256 graduationEthTarget;
        uint16 protocolFeeBps;
    }

    address public immutable factory;
    address public immutable creator;
    address public immutable feeRecipient;

    uint256 public immutable totalSupplyCap;
    uint256 public immutable tokensForSale;
    uint256 public immutable tokensForLiquidity;
    uint256 public immutable virtualEthReserve;
    uint256 public immutable graduationEthTarget;
    uint16 public immutable protocolFeeBps;

    string public metadataURI;
    address public uniswapRouter;

    uint256 public virtualEth;
    uint256 public virtualTokens;
    uint256 public realEthReserves;
    uint256 public tokensSold;
    bool public graduated;
    address public pair;

    error OnlyFactory();
    error AlreadyGraduated();
    error CurveNotComplete();
    error SlippageExceeded();
    error InvalidAmount();
    error TransferFailed();
    error RouterNotSet();
    error DirectEthNotAllowed();

    event Buy(address indexed buyer, uint256 ethIn, uint256 tokensOut, uint256 feeEth);
    event Sell(address indexed seller, uint256 tokensIn, uint256 ethOut, uint256 feeEth);
    event Graduated(
        address indexed pair, uint256 ethLiquidity, uint256 tokenLiquidity, uint256 lpTokensBurned
    );
    event MetadataURIUpdated(string metadataURI);
    event UniswapRouterUpdated(address indexed router);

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
        require(p.tokensForSale > 0 && p.tokensForSale < p.totalSupplyCap, "supply");
        require(p.virtualEthReserve > 0 && p.graduationEthTarget > 0, "curve");
        require(p.protocolFeeBps < FEE_DENOMINATOR, "fee");

        factory = msg.sender;
        creator = p.creator;
        feeRecipient = p.feeRecipient;
        metadataURI = p.metadataURI;
        uniswapRouter = p.uniswapRouter;

        totalSupplyCap = p.totalSupplyCap;
        tokensForSale = p.tokensForSale;
        tokensForLiquidity = p.totalSupplyCap - p.tokensForSale;
        virtualEthReserve = p.virtualEthReserve;
        graduationEthTarget = p.graduationEthTarget;
        protocolFeeBps = p.protocolFeeBps;

        // Seed virtual reserves so selling `tokensForSale` raises ~graduationEthTarget.
        // vToken0 = tokensForSale * (vEth0 + G) / G
        virtualEth = p.virtualEthReserve;
        virtualTokens = (p.tokensForSale * (p.virtualEthReserve + p.graduationEthTarget))
            / p.graduationEthTarget;

        // Mint full supply to this contract. Curve inventory is sold from here; LP remainder
        // stays locked until graduation.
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

        // Cap spend so the raise never overshoots the graduation target.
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

    /// @notice Spot market cap in wei using the current bonding-curve price of 1 token.
    function marketCap() external view returns (uint256) {
        if (virtualTokens <= 1e18) return 0;
        uint256 ethForOne = BondingCurveMath.getEthInForTokens(1e18, virtualEth, virtualTokens);
        return (ethForOne * totalSupplyCap) / 1e18;
    }

    /// @notice Raise progress toward graduation, in basis points (10_000 = 100%).
    function progressBps() external view returns (uint256) {
        return (realEthReserves * FEE_DENOMINATOR) / graduationEthTarget;
    }

    // -------------------------------------------------------------------------
    // Trading
    // -------------------------------------------------------------------------

    /// @notice Buy tokens with ETH along the bonding curve.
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

    /// @notice Sell tokens back to the bonding curve for ETH.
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

    /// @notice Permissionless kick if the curve is complete but graduation did not run.
    function graduate() external nonReentrant notGraduated {
        if (realEthReserves < graduationEthTarget && tokensSold < tokensForSale) {
            revert CurveNotComplete();
        }
        _graduate();
    }

    // -------------------------------------------------------------------------
    // Admin
    // -------------------------------------------------------------------------

    function setUniswapRouter(address router) external onlyFactory {
        uniswapRouter = router;
        emit UniswapRouterUpdated(router);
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

        address router = uniswapRouter;
        if (router == address(0)) revert RouterNotSet();

        uint256 ethLiquidity = realEthReserves;
        uint256 tokenLiquidity = balanceOf(address(this));

        if (tokenLiquidity > tokensForLiquidity) {
            _burn(address(this), tokenLiquidity - tokensForLiquidity);
            tokenLiquidity = tokensForLiquidity;
        }

        realEthReserves = 0;
        _approve(address(this), router, tokenLiquidity);

        (uint256 amountToken, uint256 amountETH, uint256 liquidity) = IUniswapV2Router02(router)
        .addLiquidityETH{value: ethLiquidity}(
            address(this), tokenLiquidity, 0, 0, DEAD, block.timestamp
        );

        uint256 leftoverTokens = balanceOf(address(this));
        if (leftoverTokens > 0) {
            _burn(address(this), leftoverTokens);
        }

        pair = _getPair(router);
        emit Graduated(pair, amountETH, amountToken, liquidity);
    }

    function _getPair(address router) internal view returns (address) {
        address factoryAddr = IUniswapV2Router02(router).factory();
        address weth = IUniswapV2Router02(router).WETH();
        if (factoryAddr == address(0) || weth == address(0)) return address(0);
        return IUniswapV2Factory(factoryAddr).getPair(address(this), weth);
    }

    function _sendEth(address to, uint256 amount) internal {
        (bool ok,) = to.call{value: amount}("");
        if (!ok) revert TransferFailed();
    }

    receive() external payable {
        if (msg.sender != uniswapRouter) revert DirectEthNotAllowed();
    }
}
