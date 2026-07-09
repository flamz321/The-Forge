// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {IERC721} from "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import {IERC1155} from "@openzeppelin/contracts/token/ERC1155/IERC1155.sol";
import {Ownable2Step, Ownable} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {IERC721Receiver} from "@openzeppelin/contracts/token/ERC721/IERC721Receiver.sol";
import {IERC1155Receiver} from "@openzeppelin/contracts/token/ERC1155/IERC1155Receiver.sol";

/// @title ItemMarketplace
/// @notice Escrow marketplace for The Forge. Settlements use the native FORGE ERC-20 only.
contract ItemMarketplace is
    Ownable2Step,
    Pausable,
    ReentrancyGuard,
    IERC721Receiver,
    IERC1155Receiver
{
    using SafeERC20 for IERC20;

    enum AssetType {
        ERC721,
        ERC1155
    }

    struct Listing {
        address seller;
        address assetContract;
        uint256 tokenId;
        uint256 amount;
        uint256 price;
        AssetType assetType;
        bool active;
    }

    IERC20 public immutable paymentToken;
    uint256 public nextListingId = 1;
    uint16 public feeBps;
    address public feeRecipient;

    mapping(uint256 => Listing) public listings;

    event ItemListed(
        uint256 indexed listingId,
        address indexed seller,
        address indexed assetContract,
        uint256 tokenId,
        uint256 amount,
        uint256 price,
        AssetType assetType
    );
    event ItemSold(
        uint256 indexed listingId,
        address indexed buyer,
        address indexed seller,
        uint256 price,
        uint256 fee
    );
    event ListingCancelled(uint256 indexed listingId, address indexed seller);
    event FeeUpdated(uint16 feeBps, address feeRecipient);

    error InvalidAmount();
    error InvalidPrice();
    error InvalidFee();
    error ListingInactive();
    error NotSeller();
    error SelfPurchase();
    error UnsupportedAsset();

    constructor(address initialOwner, address forgeToken, address feeTo, uint16 initialFeeBps)
        Ownable(initialOwner)
    {
        if (forgeToken == address(0) || feeTo == address(0)) revert InvalidAmount();
        if (initialFeeBps > 1_000) revert InvalidFee();
        paymentToken = IERC20(forgeToken);
        feeRecipient = feeTo;
        feeBps = initialFeeBps;
    }

    /// @notice Escrow an asset and create a FORGE-priced listing.
    /// @dev amount == 1 treats the asset as ERC-721; amount > 1 as ERC-1155.
    function listItem(address assetContract, uint256 tokenId, uint256 amount, uint256 price)
        external
        whenNotPaused
        nonReentrant
        returns (uint256 listingId)
    {
        AssetType assetType = amount == 1 ? AssetType.ERC721 : AssetType.ERC1155;
        return _listItem(assetContract, tokenId, amount, price, assetType);
    }

    /// @notice Explicit asset-type listing for mixed collections.
    function listItem(
        address assetContract,
        uint256 tokenId,
        uint256 amount,
        uint256 price,
        AssetType assetType
    ) external whenNotPaused nonReentrant returns (uint256 listingId) {
        return _listItem(assetContract, tokenId, amount, price, assetType);
    }

    function _listItem(
        address assetContract,
        uint256 tokenId,
        uint256 amount,
        uint256 price,
        AssetType assetType
    ) private returns (uint256 listingId) {
        if (price == 0) revert InvalidPrice();
        if (assetContract == address(0)) revert UnsupportedAsset();

        if (assetType == AssetType.ERC721) {
            if (amount != 1) revert InvalidAmount();
            IERC721(assetContract).safeTransferFrom(msg.sender, address(this), tokenId);
        } else if (assetType == AssetType.ERC1155) {
            if (amount == 0) revert InvalidAmount();
            IERC1155(assetContract).safeTransferFrom(
                msg.sender, address(this), tokenId, amount, ""
            );
        } else {
            revert UnsupportedAsset();
        }

        listingId = nextListingId++;
        listings[listingId] = Listing({
            seller: msg.sender,
            assetContract: assetContract,
            tokenId: tokenId,
            amount: amount,
            price: price,
            assetType: assetType,
            active: true
        });

        emit ItemListed(listingId, msg.sender, assetContract, tokenId, amount, price, assetType);
    }

    /// @notice Purchase a listing. Buyer pays `price` in FORGE; asset is delivered from escrow.
    function buyItem(uint256 listingId) external whenNotPaused nonReentrant {
        Listing storage listing = listings[listingId];
        if (!listing.active) revert ListingInactive();
        if (listing.seller == msg.sender) revert SelfPurchase();

        listing.active = false;

        uint256 price = listing.price;
        uint256 fee = (price * feeBps) / 10_000;
        uint256 sellerProceeds = price - fee;

        paymentToken.safeTransferFrom(msg.sender, listing.seller, sellerProceeds);
        if (fee > 0) {
            paymentToken.safeTransferFrom(msg.sender, feeRecipient, fee);
        }

        _deliverAsset(listing, msg.sender);

        emit ItemSold(listingId, msg.sender, listing.seller, price, fee);
    }

    function cancelListing(uint256 listingId) external nonReentrant {
        Listing storage listing = listings[listingId];
        if (!listing.active) revert ListingInactive();
        if (listing.seller != msg.sender && msg.sender != owner()) revert NotSeller();

        listing.active = false;
        _deliverAsset(listing, listing.seller);

        emit ListingCancelled(listingId, listing.seller);
    }

    function setFee(uint16 newFeeBps, address newFeeRecipient) external onlyOwner {
        if (newFeeBps > 1_000) revert InvalidFee();
        if (newFeeRecipient == address(0)) revert InvalidAmount();
        feeBps = newFeeBps;
        feeRecipient = newFeeRecipient;
        emit FeeUpdated(newFeeBps, newFeeRecipient);
    }

    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }

    function onERC721Received(address, address, uint256, bytes calldata)
        external
        pure
        returns (bytes4)
    {
        return IERC721Receiver.onERC721Received.selector;
    }

    function onERC1155Received(address, address, uint256, uint256, bytes calldata)
        external
        pure
        returns (bytes4)
    {
        return IERC1155Receiver.onERC1155Received.selector;
    }

    function onERC1155BatchReceived(
        address,
        address,
        uint256[] calldata,
        uint256[] calldata,
        bytes calldata
    ) external pure returns (bytes4) {
        return IERC1155Receiver.onERC1155BatchReceived.selector;
    }

    function supportsInterface(bytes4 interfaceId) external pure returns (bool) {
        return interfaceId == type(IERC721Receiver).interfaceId
            || interfaceId == type(IERC1155Receiver).interfaceId
            || interfaceId == 0x01ffc9a7; // ERC165
    }

    function _deliverAsset(Listing storage listing, address to) private {
        if (listing.assetType == AssetType.ERC721) {
            IERC721(listing.assetContract).safeTransferFrom(address(this), to, listing.tokenId);
        } else {
            IERC1155(listing.assetContract).safeTransferFrom(
                address(this), to, listing.tokenId, listing.amount, ""
            );
        }
    }
}
