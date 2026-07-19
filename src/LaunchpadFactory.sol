// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {BondingCurveToken} from "./BondingCurveToken.sol";

/// @title LaunchpadFactory
/// @notice Factory for deploying pump.fun-style bonding-curve tokens on Robinhood Chain.
contract LaunchpadFactory is Ownable, ReentrancyGuard {
    struct CurveConfig {
        uint256 totalSupplyCap;
        uint256 tokensForSale;
        uint256 virtualEthReserve;
        uint256 graduationEthTarget;
        uint16 protocolFeeBps;
    }

    uint256 public creationFee;
    address public feeRecipient;
    address public uniswapRouter;
    CurveConfig public curveConfig;

    address[] public allTokens;
    mapping(address => bool) public isLaunchedToken;
    mapping(address => address[]) public creatorTokens;

    error InvalidFeeRecipient();
    error InvalidConfig();
    error InsufficientCreationFee();
    error TransferFailed();

    event TokenCreated(
        address indexed token,
        address indexed creator,
        string name,
        string symbol,
        string metadataURI,
        uint256 creationFeePaid
    );
    event CreationFeeUpdated(uint256 creationFee);
    event FeeRecipientUpdated(address indexed feeRecipient);
    event UniswapRouterUpdated(address indexed router);
    event CurveConfigUpdated(
        uint256 totalSupplyCap,
        uint256 tokensForSale,
        uint256 virtualEthReserve,
        uint256 graduationEthTarget,
        uint16 protocolFeeBps
    );

    constructor(
        address owner_,
        address feeRecipient_,
        address uniswapRouter_,
        uint256 creationFee_,
        CurveConfig memory config_
    ) Ownable(owner_) {
        if (feeRecipient_ == address(0)) revert InvalidFeeRecipient();
        _validateConfig(config_);

        feeRecipient = feeRecipient_;
        uniswapRouter = uniswapRouter_;
        creationFee = creationFee_;
        curveConfig = config_;
    }

    /// @notice Launch a new bonding-curve token. Pays `creationFee` in native ETH.
    function createToken(string calldata name, string calldata symbol, string calldata metadataURI)
        external
        payable
        nonReentrant
        returns (address token)
    {
        if (msg.value < creationFee) revert InsufficientCreationFee();

        CurveConfig memory cfg = curveConfig;

        BondingCurveToken deployed = new BondingCurveToken(
            BondingCurveToken.InitParams({
                name: name,
                symbol: symbol,
                metadataURI: metadataURI,
                creator: msg.sender,
                feeRecipient: feeRecipient,
                uniswapRouter: uniswapRouter,
                totalSupplyCap: cfg.totalSupplyCap,
                tokensForSale: cfg.tokensForSale,
                virtualEthReserve: cfg.virtualEthReserve,
                graduationEthTarget: cfg.graduationEthTarget,
                protocolFeeBps: cfg.protocolFeeBps
            })
        );

        token = address(deployed);
        isLaunchedToken[token] = true;
        allTokens.push(token);
        creatorTokens[msg.sender].push(token);

        if (creationFee > 0) {
            _sendEth(feeRecipient, creationFee);
        }

        // Refund excess creation payment.
        uint256 refund = msg.value - creationFee;
        if (refund > 0) {
            _sendEth(msg.sender, refund);
        }

        emit TokenCreated(token, msg.sender, name, symbol, metadataURI, creationFee);
    }

    function allTokensLength() external view returns (uint256) {
        return allTokens.length;
    }

    function creatorTokensLength(address creator) external view returns (uint256) {
        return creatorTokens[creator].length;
    }

    function setCreationFee(uint256 newFee) external onlyOwner {
        creationFee = newFee;
        emit CreationFeeUpdated(newFee);
    }

    function setFeeRecipient(address newRecipient) external onlyOwner {
        if (newRecipient == address(0)) revert InvalidFeeRecipient();
        feeRecipient = newRecipient;
        emit FeeRecipientUpdated(newRecipient);
    }

    function setUniswapRouter(address router) external onlyOwner {
        uniswapRouter = router;
        emit UniswapRouterUpdated(router);
    }

    function setCurveConfig(CurveConfig calldata config_) external onlyOwner {
        _validateConfig(config_);
        curveConfig = config_;
        emit CurveConfigUpdated(
            config_.totalSupplyCap,
            config_.tokensForSale,
            config_.virtualEthReserve,
            config_.graduationEthTarget,
            config_.protocolFeeBps
        );
    }

    /// @notice Push a router update to an already-launched token (e.g. before it graduates).
    function setTokenRouter(address token, address router) external onlyOwner {
        require(isLaunchedToken[token], "unknown token");
        BondingCurveToken(payable(token)).setUniswapRouter(router);
    }

    function _validateConfig(CurveConfig memory cfg) internal pure {
        if (
            cfg.totalSupplyCap == 0 || cfg.tokensForSale == 0
                || cfg.tokensForSale >= cfg.totalSupplyCap || cfg.virtualEthReserve == 0
                || cfg.graduationEthTarget == 0 || cfg.protocolFeeBps >= 10_000
        ) {
            revert InvalidConfig();
        }
    }

    function _sendEth(address to, uint256 amount) internal {
        (bool ok,) = to.call{value: amount}("");
        if (!ok) revert TransferFailed();
    }
}
