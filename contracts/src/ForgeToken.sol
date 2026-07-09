// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC20Burnable} from "@openzeppelin/contracts/token/ERC20/extensions/ERC20Burnable.sol";
import {ERC20Pausable} from "@openzeppelin/contracts/token/ERC20/extensions/ERC20Pausable.sol";
import {Ownable2Step, Ownable} from "@openzeppelin/contracts/access/Ownable2Step.sol";

/// @title ForgeToken
/// @notice Native utility ERC-20 for The Forge marketplace settlements.
contract ForgeToken is ERC20, ERC20Burnable, ERC20Pausable, Ownable2Step {
    uint256 public constant MAX_SUPPLY = 1_000_000_000 ether;

    error CapExceeded();

    constructor(address initialOwner, address treasury, uint256 initialMint)
        ERC20("The Forge", "FORGE")
        Ownable(initialOwner)
    {
        if (initialMint > MAX_SUPPLY) revert CapExceeded();
        if (initialMint > 0) {
            _mint(treasury, initialMint);
        }
    }

    function mint(address to, uint256 amount) external onlyOwner {
        if (totalSupply() + amount > MAX_SUPPLY) revert CapExceeded();
        _mint(to, amount);
    }

    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }

    function _update(address from, address to, uint256 value)
        internal
        override(ERC20, ERC20Pausable)
    {
        super._update(from, to, value);
    }
}
