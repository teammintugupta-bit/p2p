// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/// @title P2PEscrow
/// @notice Non-custodial escrow for fiat<->USDC (or any ERC20) P2P swaps.
/// @dev MVP design notes:
///      - Seller locks tokens into escrow when a trade is matched off-chain.
///      - Buyer sends fiat OFF-CHAIN (UPI/bank transfer/etc), then marks it paid.
///      - Seller confirms receipt -> tokens release to buyer.
///      - Disputes go to a single arbiter address for MVP (swap for a DAO/
///        multisig/voting mechanism once volume justifies decentralizing this).
///      - This contract does NOT touch KYC. KYC/ZK-KYC gating happens off-chain
///        in the API layer before an order is allowed to be created/matched;
///        the contract only ever sees wallet addresses.
contract P2PEscrow is ReentrancyGuard, Ownable {
    using SafeERC20 for IERC20;

    enum Status {
        None,
        Locked,
        FiatMarkedPaid,
        Released,
        Refunded,
        Disputed,
        Arbitrated
    }

    struct Trade {
        address seller;
        address buyer;
        address token;
        uint256 amount;
        Status status;
        uint64 lockedAt;
        uint64 fiatDeadline; // seller can reclaim via timeout if buyer never pays
        address disputeRaisedBy;
    }

    uint256 public nextTradeId = 1;
    mapping(uint256 => Trade) public trades;

    /// @notice Designated arbiter for MVP dispute resolution.
    /// Replace with a multisig or DAO-controlled address as the platform matures.
    address public arbiter;

    /// @notice Default window (seconds) the buyer has to mark fiat paid before
    /// the seller can reclaim the tokens unilaterally.
    uint64 public defaultFiatWindow = 2 hours;

    event TradeLocked(uint256 indexed tradeId, address indexed seller, address indexed buyer, address token, uint256 amount, uint64 fiatDeadline);
    event FiatMarkedPaid(uint256 indexed tradeId, address indexed buyer);
    event TradeReleased(uint256 indexed tradeId, address indexed buyer, uint256 amount);
    event TradeRefunded(uint256 indexed tradeId, address indexed seller, uint256 amount);
    event DisputeRaised(uint256 indexed tradeId, address indexed raisedBy, string reason);
    event DisputeResolved(uint256 indexed tradeId, bool releasedToBuyer);
    event ArbiterUpdated(address indexed newArbiter);

    error NotParticipant();
    error WrongStatus();
    error WindowNotElapsed();
    error ZeroAddress();
    error ZeroAmount();
    error NotArbiter();

    modifier onlyArbiter() {
        if (msg.sender != arbiter) revert NotArbiter();
        _;
    }

    constructor(address _arbiter, address _initialOwner) Ownable(_initialOwner) {
        if (_arbiter == address(0)) revert ZeroAddress();
        arbiter = _arbiter;
    }

    /// @notice Seller locks `amount` of `token` into escrow for a matched trade with `buyer`.
    /// @dev Caller (seller) must have approved this contract for `amount` beforehand.
    function lock(address buyer, address token, uint256 amount, uint64 fiatWindow)
        external
        nonReentrant
        returns (uint256 tradeId)
    {
        if (buyer == address(0) || token == address(0)) revert ZeroAddress();
        if (amount == 0) revert ZeroAmount();

        tradeId = nextTradeId++;
        uint64 window = fiatWindow == 0 ? defaultFiatWindow : fiatWindow;

        trades[tradeId] = Trade({
            seller: msg.sender,
            buyer: buyer,
            token: token,
            amount: amount,
            status: Status.Locked,
            lockedAt: uint64(block.timestamp),
            fiatDeadline: uint64(block.timestamp) + window,
            disputeRaisedBy: address(0)
        });

        IERC20(token).safeTransferFrom(msg.sender, address(this), amount);

        emit TradeLocked(tradeId, msg.sender, buyer, token, amount, trades[tradeId].fiatDeadline);
    }

    /// @notice Buyer calls this after sending fiat off-chain, to signal the seller.
    function markFiatPaid(uint256 tradeId) external {
        Trade storage t = trades[tradeId];
        if (msg.sender != t.buyer) revert NotParticipant();
        if (t.status != Status.Locked) revert WrongStatus();

        t.status = Status.FiatMarkedPaid;
        emit FiatMarkedPaid(tradeId, msg.sender);
    }

    /// @notice Seller confirms fiat was received off-chain -> releases tokens to buyer.
    function release(uint256 tradeId) external nonReentrant {
        Trade storage t = trades[tradeId];
        if (msg.sender != t.seller) revert NotParticipant();
        if (t.status != Status.FiatMarkedPaid && t.status != Status.Locked) revert WrongStatus();

        t.status = Status.Released;
        IERC20(t.token).safeTransfer(t.buyer, t.amount);

        emit TradeReleased(tradeId, t.buyer, t.amount);
    }

    /// @notice Seller reclaims tokens if buyer never marked fiat paid within the window.
    function reclaimAfterTimeout(uint256 tradeId) external nonReentrant {
        Trade storage t = trades[tradeId];
        if (msg.sender != t.seller) revert NotParticipant();
        if (t.status != Status.Locked) revert WrongStatus();
        if (block.timestamp < t.fiatDeadline) revert WindowNotElapsed();

        t.status = Status.Refunded;
        IERC20(t.token).safeTransfer(t.seller, t.amount);

        emit TradeRefunded(tradeId, t.seller, t.amount);
    }

    /// @notice Either party raises a dispute, freezing the trade for arbiter review.
    function raiseDispute(uint256 tradeId, string calldata reason) external {
        Trade storage t = trades[tradeId];
        if (msg.sender != t.seller && msg.sender != t.buyer) revert NotParticipant();
        if (t.status != Status.Locked && t.status != Status.FiatMarkedPaid) revert WrongStatus();

        t.status = Status.Disputed;
        t.disputeRaisedBy = msg.sender;

        emit DisputeRaised(tradeId, msg.sender, reason);
    }

    /// @notice Arbiter resolves a disputed trade: true -> release to buyer, false -> refund seller.
    /// @dev MVP: single arbiter address. Swap for multisig/DAO vote before mainnet launch at scale.
    function resolveDispute(uint256 tradeId, bool releaseToBuyer) external onlyArbiter nonReentrant {
        Trade storage t = trades[tradeId];
        if (t.status != Status.Disputed) revert WrongStatus();

        t.status = Status.Arbitrated;

        if (releaseToBuyer) {
            IERC20(t.token).safeTransfer(t.buyer, t.amount);
            emit TradeReleased(tradeId, t.buyer, t.amount);
        } else {
            IERC20(t.token).safeTransfer(t.seller, t.amount);
            emit TradeRefunded(tradeId, t.seller, t.amount);
        }

        emit DisputeResolved(tradeId, releaseToBuyer);
    }

    function setArbiter(address newArbiter) external onlyOwner {
        if (newArbiter == address(0)) revert ZeroAddress();
        arbiter = newArbiter;
        emit ArbiterUpdated(newArbiter);
    }

    function setDefaultFiatWindow(uint64 seconds_) external onlyOwner {
        defaultFiatWindow = seconds_;
    }

    function getTrade(uint256 tradeId) external view returns (Trade memory) {
        return trades[tradeId];
    }
}
