// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, ebool, euint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaMultiChainConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {IERC7984} from "@openzeppelin/confidential-contracts/interfaces/IERC7984.sol";
import {IERC7984Receiver} from "@openzeppelin/confidential-contracts/interfaces/IERC7984Receiver.sol";

/// @title SealEscrow
/// @notice Confidential B2B milestone escrow using Zama FHEVM and ERC-7984 confidential tokens.
/// @dev Strictly follows Option A for auditor access: Client EOAs delegate/revoke read access
///      directly on Zama's ACL contract (`delegateForUserDecryption` / `revokeDelegationForUserDecryption`).
///      No auditor grant/revoke functions exist on this contract to avoid `SenderCannotBeContractAddress`.
contract SealEscrow is ZamaMultiChainConfig, ReentrancyGuard, IERC7984Receiver {
    enum DealStatus {
        Funded,
        Released,
        Cancelled
    }

    struct Deal {
        uint256 id;
        address client;
        address vendor;
        euint64 amount; // Actual transferred encrypted handle from ERC-7984 callback
        DealStatus status;
        uint64 createdAt;
        bytes32 memoHash; // Optional keccak256 hash of off-chain invoice reference
    }

    /// @notice Confidential ERC-7984 token accepted by this escrow (e.g., Zama cUSDCMock on BSC Testnet).
    IERC7984 public immutable token;

    /// @notice Auto-incrementing deal identifier starting at 1 so ID 0 is reserved as nonexistent.
    uint256 public nextDealId = 1;

    mapping(uint256 dealId => Deal) private _deals;
    mapping(address client => uint256[]) private _clientDealIds;
    mapping(address vendor => uint256[]) private _vendorDealIds;

    event DealFunded(
        uint256 indexed dealId,
        address indexed client,
        address indexed vendor,
        bytes32 memoHash,
        uint64 createdAt
    );
    event DealReleased(uint256 indexed dealId, address indexed client, address indexed vendor);
    event DealCancelled(uint256 indexed dealId, address indexed client);

    error InvalidTokenAddress();
    error UnauthorizedTokenCallback(address caller);
    error InvalidCallbackData();
    error InvalidClient(address client);
    error InvalidVendor(address vendor);
    error DealNotFound(uint256 dealId);
    error OnlyClient(address caller, address client);
    error InvalidDealStatus(uint256 dealId, DealStatus currentStatus);

    /// @param token_ Address of the ERC-7984 confidential token contract.
    constructor(address token_) {
        if (token_ == address(0)) revert InvalidTokenAddress();
        token = IERC7984(token_);
    }

    /// @inheritdoc IERC7984Receiver
    /// @notice Primary 1-tx funding entrypoint invoked by `token.confidentialTransferAndCall(...)`.
    /// @dev `amount` is the ACTUAL transferred handle emitted by ERC-7984 (encrypts 0 on insufficient balance),
    ///      protecting other clients' escrowed funds from silent-failure drainage.
    ///      `data` MUST be `abi.encode(address vendor, bytes32 memoHash)` (64 bytes).
    function onConfidentialTransferReceived(
        address,
        address from,
        euint64 amount,
        bytes calldata data
    ) external override nonReentrant returns (ebool) {
        if (msg.sender != address(token)) revert UnauthorizedTokenCallback(msg.sender);
        if (from == address(0)) revert InvalidClient(from);
        if (data.length != 64) revert InvalidCallbackData();

        (address vendor, bytes32 memoHash) = abi.decode(data, (address, bytes32));
        if (vendor == address(0) || vendor == from) revert InvalidVendor(vendor);

        uint256 dealId = nextDealId;
        unchecked {
            nextDealId = dealId + 1;
        }

        uint64 createdAt = uint64(block.timestamp);

        _deals[dealId] = Deal({
            id: dealId,
            client: from,
            vendor: vendor,
            amount: amount,
            status: DealStatus.Funded,
            createdAt: createdAt,
            memoHash: memoHash
        });

        _clientDealIds[from].push(dealId);
        _vendorDealIds[vendor].push(dealId);

        // Grant persistent ACL access to this contract, Client, and Vendor.
        FHE.allowThis(amount);
        FHE.allow(amount, from);
        FHE.allow(amount, vendor);

        emit DealFunded(dealId, from, vendor, memoHash, createdAt);

        // Return encrypted true and grant ACL access for ERC7984Utils check + token refund select.
        ebool accepted = FHE.asEbool(true);
        FHE.allowThis(accepted);
        FHE.allowTransient(accepted, msg.sender);
        return accepted;
    }

    /// @notice Releases the full escrowed amount to the deal's vendor. Callable only by the client.
    /// @param dealId Identifier of the funded deal to release.
    function releaseDeal(uint256 dealId) external nonReentrant {
        Deal storage deal = _deals[dealId];
        if (deal.client == address(0)) revert DealNotFound(dealId);
        if (msg.sender != deal.client) revert OnlyClient(msg.sender, deal.client);
        if (deal.status != DealStatus.Funded) revert InvalidDealStatus(dealId, deal.status);

        // Checks-Effects-Interactions: update state before external token transfer.
        deal.status = DealStatus.Released;

        FHE.allowTransient(deal.amount, address(token));
        token.confidentialTransfer(deal.vendor, deal.amount);

        emit DealReleased(dealId, deal.client, deal.vendor);
    }

    /// @notice Cancels a funded deal and refunds the full escrowed amount back to the client.
    /// @param dealId Identifier of the funded deal to cancel.
    function cancelDeal(uint256 dealId) external nonReentrant {
        Deal storage deal = _deals[dealId];
        if (deal.client == address(0)) revert DealNotFound(dealId);
        if (msg.sender != deal.client) revert OnlyClient(msg.sender, deal.client);
        if (deal.status != DealStatus.Funded) revert InvalidDealStatus(dealId, deal.status);

        // Checks-Effects-Interactions: update state before external token transfer.
        deal.status = DealStatus.Cancelled;

        FHE.allowTransient(deal.amount, address(token));
        token.confidentialTransfer(deal.client, deal.amount);

        emit DealCancelled(dealId, deal.client);
    }

    /// @notice Returns full metadata and encrypted amount handle for a deal.
    /// @param dealId Identifier of the deal.
    function getDeal(uint256 dealId) external view returns (Deal memory) {
        Deal memory deal = _deals[dealId];
        if (deal.client == address(0)) revert DealNotFound(dealId);
        return deal;
    }

    /// @notice Returns all deal IDs created by a given client.
    function getClientDealIds(address client) external view returns (uint256[] memory) {
        return _clientDealIds[client];
    }

    /// @notice Returns all deal IDs assigned to a given vendor.
    function getVendorDealIds(address vendor) external view returns (uint256[] memory) {
        return _vendorDealIds[vendor];
    }

    /// @notice Returns total number of created deals.
    function dealCount() external view returns (uint256) {
        return nextDealId - 1;
    }
}
