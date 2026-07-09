// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Ownable2Step, Ownable} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";

/// @title CharacterRegistry
/// @notice Onchain character identity registry for The Forge MMORPG.
/// @dev Username uniqueness and starter class are recorded onchain; leveling/stats live offchain.
contract CharacterRegistry is Ownable2Step, Pausable {
    enum StarterClass {
        Warrior,
        Mage,
        Rogue,
        Cleric
    }

    struct CharacterProfile {
        string username;
        StarterClass starterClass;
        uint64 registeredAt;
        bool exists;
    }

    mapping(address => CharacterProfile) private _profiles;
    mapping(bytes32 => address) private _usernameOwner;

    event CharacterRegistered(
        address indexed wallet,
        string username,
        StarterClass starterClass,
        uint64 registeredAt
    );
    event CharacterUsernameUpdated(
        address indexed wallet,
        string oldUsername,
        string newUsername
    );

    error AlreadyRegistered();
    error NotRegistered();
    error UsernameTaken();
    error InvalidUsername();
    error InvalidClass();

    constructor(address initialOwner) Ownable(initialOwner) {}

    /// @notice Claim a globally unique username and starter class for `msg.sender`.
    function registerCharacter(string calldata username, StarterClass starterClass)
        external
        whenNotPaused
    {
        if (_profiles[msg.sender].exists) revert AlreadyRegistered();
        if (uint8(starterClass) > uint8(StarterClass.Cleric)) revert InvalidClass();

        bytes32 usernameKey = _validateAndHashUsername(username);
        if (_usernameOwner[usernameKey] != address(0)) revert UsernameTaken();

        uint64 registeredAt = uint64(block.timestamp);
        _profiles[msg.sender] = CharacterProfile({
            username: username,
            starterClass: starterClass,
            registeredAt: registeredAt,
            exists: true
        });
        _usernameOwner[usernameKey] = msg.sender;

        emit CharacterRegistered(msg.sender, username, starterClass, registeredAt);
    }

    /// @notice Owner-only emergency rename used to resolve moderation disputes.
    function forceUpdateUsername(address wallet, string calldata newUsername)
        external
        onlyOwner
    {
        CharacterProfile storage profile = _profiles[wallet];
        if (!profile.exists) revert NotRegistered();

        bytes32 newKey = _validateAndHashUsername(newUsername);
        if (_usernameOwner[newKey] != address(0)) revert UsernameTaken();

        string memory oldUsername = profile.username;
        bytes32 oldKey = keccak256(bytes(_normalize(oldUsername)));
        delete _usernameOwner[oldKey];

        profile.username = newUsername;
        _usernameOwner[newKey] = wallet;

        emit CharacterUsernameUpdated(wallet, oldUsername, newUsername);
    }

    function getCharacter(address wallet)
        external
        view
        returns (string memory username, StarterClass starterClass, uint64 registeredAt, bool exists)
    {
        CharacterProfile storage profile = _profiles[wallet];
        return (profile.username, profile.starterClass, profile.registeredAt, profile.exists);
    }

    function isRegistered(address wallet) external view returns (bool) {
        return _profiles[wallet].exists;
    }

    function usernameAvailable(string calldata username) external view returns (bool) {
        bytes32 key = keccak256(bytes(_normalize(username)));
        return _usernameOwner[key] == address(0) && bytes(username).length >= 3
            && bytes(username).length <= 24;
    }

    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }

    function _validateAndHashUsername(string calldata username)
        private
        pure
        returns (bytes32)
    {
        bytes memory raw = bytes(username);
        uint256 len = raw.length;
        if (len < 3 || len > 24) revert InvalidUsername();

        for (uint256 i = 0; i < len; ) {
            bytes1 c = raw[i];
            bool ok = (c >= 0x30 && c <= 0x39) // 0-9
                || (c >= 0x41 && c <= 0x5A) // A-Z
                || (c >= 0x61 && c <= 0x7A) // a-z
                || c == 0x5F; // _
            if (!ok) revert InvalidUsername();
            unchecked {
                ++i;
            }
        }

        return keccak256(bytes(_normalize(username)));
    }

    function _normalize(string memory username) private pure returns (string memory) {
        bytes memory raw = bytes(username);
        for (uint256 i = 0; i < raw.length; ) {
            bytes1 c = raw[i];
            if (c >= 0x41 && c <= 0x5A) {
                raw[i] = bytes1(uint8(c) + 32);
            }
            unchecked {
                ++i;
            }
        }
        return string(raw);
    }
}
