// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// @notice Experimental task-scoped native-token settlement; not audited.
contract SourceZeroSettlement {
    struct Task { uint256 remaining; bool opened; bool closed; }
    struct Quote {
        bytes32 taskId;
        bytes32 sourceId;
        bytes32 receiptHash;
        address provider;
        uint256 amount;
        bytes32 nonce;
        uint256 expiresAt;
    }
    mapping(address => mapping(bytes32 => Task)) public tasks;
    mapping(address => mapping(bytes32 => mapping(bytes32 => bool))) public paidSource;
    mapping(address => mapping(bytes32 => mapping(address => mapping(bytes32 => bool)))) public usedNonce;
    bool private locked;
    error Invalid();
    error Inactive();
    error Duplicate();
    error Replay();
    error Budget();
    error BadSignature();
    error TransferFailed();
    error Reentrant();
    event TaskOpened(address indexed agent, bytes32 indexed taskId, uint256 budget);
    event SourcePaid(address indexed agent, bytes32 indexed taskId, bytes32 indexed sourceId,
        address provider, uint256 amount, bytes32 receiptHash);
    event TaskClosed(address indexed agent, bytes32 indexed taskId, uint256 refund);

    modifier nonReentrant() {
        if (locked) revert Reentrant();
        locked = true;
        _;
        locked = false;
    }

    function openTask(bytes32 taskId) external payable nonReentrant {
        if (taskId == bytes32(0) || msg.value == 0 || tasks[msg.sender][taskId].opened) revert Invalid();
        tasks[msg.sender][taskId] = Task(msg.value, true, false);
        emit TaskOpened(msg.sender, taskId, msg.value);
    }

    /// @notice Sign this digest using personal_sign / signMessage(bytes).
    function quoteDigest(address agent, Quote calldata q) public view returns (bytes32) {
        bytes32 raw = keccak256(abi.encode(
            keccak256("SourceZeroSettlement/quote/v1"), block.chainid, address(this), agent,
            q.taskId, q.sourceId, q.receiptHash, q.provider, q.amount, q.nonce, q.expiresAt
        ));
        return keccak256(abi.encodePacked("\x19Ethereum Signed Message:\n32", raw));
    }

    /// @notice The agent validates off-chain provenance before calling this.
    /// The EVM signature authorizes the quote, not the truth of the source claim.
    function settle(Quote calldata q, uint8 v, bytes32 r, bytes32 s) external nonReentrant {
        Task storage t = tasks[msg.sender][q.taskId];
        if (!t.opened || t.closed) revert Inactive();
        if (q.sourceId == bytes32(0) || q.receiptHash == bytes32(0) || q.provider == address(0)
            || q.provider == address(this) || q.amount == 0 || q.nonce == bytes32(0)
            || q.expiresAt <= block.timestamp) revert Invalid();
        if (paidSource[msg.sender][q.taskId][q.sourceId]) revert Duplicate();
        if (usedNonce[msg.sender][q.taskId][q.provider][q.nonce]) revert Replay();
        if (q.amount > t.remaining) revert Budget();
        if ((v != 27 && v != 28) || uint256(s) >
            0x7fffffffffffffffffffffffffffffff5d576e7357a4501ddfe92f46681b20a0
            || ecrecover(quoteDigest(msg.sender, q), v, r, s) != q.provider) revert BadSignature();
        paidSource[msg.sender][q.taskId][q.sourceId] = true;
        usedNonce[msg.sender][q.taskId][q.provider][q.nonce] = true;
        t.remaining -= q.amount;
        (bool ok,) = payable(q.provider).call{value: q.amount}("");
        if (!ok) revert TransferFailed();
        emit SourcePaid(msg.sender, q.taskId, q.sourceId, q.provider, q.amount, q.receiptHash);
    }

    function closeTask(bytes32 taskId) external nonReentrant {
        Task storage t = tasks[msg.sender][taskId];
        if (!t.opened || t.closed) revert Inactive();
        uint256 refund = t.remaining;
        t.closed = true;
        t.remaining = 0;
        if (refund != 0) {
            (bool ok,) = payable(msg.sender).call{value: refund}("");
            if (!ok) revert TransferFailed();
        }
        emit TaskClosed(msg.sender, taskId, refund);
    }
}
