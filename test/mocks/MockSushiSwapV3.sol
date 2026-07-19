// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {INonfungiblePositionManager} from "../../src/interfaces/ISushiSwapV3.sol";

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

contract MockSushiSwapV3Pool {
    address public immutable token0;
    address public immutable token1;
    uint24 public immutable fee;
    uint160 public sqrtPriceX96;

    constructor(address token0_, address token1_, uint24 fee_) {
        token0 = token0_;
        token1 = token1_;
        fee = fee_;
    }

    function initialize(uint160 sqrtPriceX96_) external {
        require(sqrtPriceX96 == 0, "initialized");
        sqrtPriceX96 = sqrtPriceX96_;
    }

    function slot0() external view returns (uint160, int24, uint16, uint16, uint16, uint8, bool) {
        return (sqrtPriceX96, 0, 0, 0, 0, 0, true);
    }
}

contract MockSushiSwapV3Factory {
    mapping(address => mapping(address => mapping(uint24 => address))) public getPool;
    mapping(uint24 => int24) public feeAmountTickSpacing;

    constructor() {
        feeAmountTickSpacing[100] = 1;
        feeAmountTickSpacing[500] = 10;
        feeAmountTickSpacing[3000] = 60;
        feeAmountTickSpacing[10_000] = 200;
    }

    function createPool(address tokenA, address tokenB, uint24 fee)
        external
        returns (address pool)
    {
        require(tokenA != tokenB, "identical");
        (address token0, address token1) = tokenA < tokenB ? (tokenA, tokenB) : (tokenB, tokenA);
        require(getPool[token0][token1][fee] == address(0), "exists");
        pool = address(new MockSushiSwapV3Pool(token0, token1, fee));
        getPool[token0][token1][fee] = pool;
        getPool[token1][token0][fee] = pool;
    }
}

/// @dev Minimal SushiSwap V3 NonfungiblePositionManager stub for graduation tests.
contract MockNonfungiblePositionManager is ERC721 {
    MockSushiSwapV3Factory public immutable factoryContract;
    address public immutable WETH9;
    uint256 private _nextId = 1;

    constructor(address weth_) ERC721("Sushi V3 Positions NFT", "SUSHI-V3-POS") {
        factoryContract = new MockSushiSwapV3Factory();
        WETH9 = weth_;
    }

    function factory() external view returns (address) {
        return address(factoryContract);
    }

    function createAndInitializePoolIfNecessary(
        address token0,
        address token1,
        uint24 fee,
        uint160 sqrtPriceX96
    ) external payable returns (address pool) {
        require(token0 < token1, "order");
        pool = factoryContract.getPool(token0, token1, fee);
        if (pool == address(0)) {
            pool = factoryContract.createPool(token0, token1, fee);
        }
        MockSushiSwapV3Pool(pool).initialize(sqrtPriceX96);
    }

    function mint(INonfungiblePositionManager.MintParams calldata params)
        external
        payable
        returns (uint256 tokenId, uint128 liquidity, uint256 amount0, uint256 amount1)
    {
        amount0 = params.amount0Desired;
        amount1 = params.amount1Desired;
        require(IERC20(params.token0).transferFrom(msg.sender, address(this), amount0), "t0");
        require(IERC20(params.token1).transferFrom(msg.sender, address(this), amount1), "t1");

        liquidity = uint128(amount0 + amount1 == 0 ? 1 : amount0 + amount1);
        tokenId = _nextId++;
        _safeMint(params.recipient, tokenId);
    }

    function refundETH() external payable {}

    function burn(uint256 tokenId) external {
        _burn(tokenId);
    }
}
