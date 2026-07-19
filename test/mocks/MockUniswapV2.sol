// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

contract MockWETH is ERC20 {
    constructor() ERC20("Wrapped Ether", "WETH") {}

    function deposit() external payable {
        _mint(msg.sender, msg.value);
    }

    function withdraw(uint256 amount) external {
        _burn(msg.sender, amount);
        (bool ok,) = msg.sender.call{value: amount}("");
        require(ok, "weth withdraw");
    }

    receive() external payable {
        _mint(msg.sender, msg.value);
    }
}

contract MockUniswapV2Pair is ERC20 {
    address public token0;
    address public token1;

    constructor(address tokenA, address tokenB) ERC20("UNI-V2", "UNI-V2") {
        (token0, token1) = tokenA < tokenB ? (tokenA, tokenB) : (tokenB, tokenA);
    }

    function mint(address to, uint256 liquidity) external {
        _mint(to, liquidity);
    }
}

contract MockUniswapV2Factory {
    mapping(address => mapping(address => address)) public getPair;
    address[] public allPairs;

    function createPair(address tokenA, address tokenB) external returns (address pair) {
        require(tokenA != tokenB, "identical");
        (address token0, address token1) = tokenA < tokenB ? (tokenA, tokenB) : (tokenB, tokenA);
        require(getPair[token0][token1] == address(0), "exists");

        pair = address(new MockUniswapV2Pair(token0, token1));
        getPair[token0][token1] = pair;
        getPair[token1][token0] = pair;
        allPairs.push(pair);
    }
}

/// @dev Minimal Uniswap V2 router stub for graduation tests.
contract MockUniswapV2Router {
    MockUniswapV2Factory public immutable factoryContract;
    address public immutable WETH;

    constructor(address weth_) {
        factoryContract = new MockUniswapV2Factory();
        WETH = weth_;
    }

    function factory() external view returns (address) {
        return address(factoryContract);
    }

    function addLiquidityETH(
        address token,
        uint256 amountTokenDesired,
        uint256, /* amountTokenMin */
        uint256, /* amountETHMin */
        address to,
        uint256 /* deadline */
    ) external payable returns (uint256 amountToken, uint256 amountETH, uint256 liquidity) {
        amountToken = amountTokenDesired;
        amountETH = msg.value;

        require(IERC20(token).transferFrom(msg.sender, address(this), amountToken), "transferFrom");

        address pair = factoryContract.getPair(token, WETH);
        if (pair == address(0)) {
            pair = factoryContract.createPair(token, WETH);
        }

        // Keep assets in the router (stand-in for the pair) and mint LP to `to`.
        liquidity = amountETH == 0 ? amountToken : amountETH;
        if (liquidity == 0) liquidity = 1;
        MockUniswapV2Pair(pair).mint(to, liquidity);
    }
}
