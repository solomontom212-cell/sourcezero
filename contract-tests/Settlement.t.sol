// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;
import "../contracts/SourceZeroSettlement.sol";

interface Vm {
    function addr(uint256) external returns (address);
    function sign(uint256, bytes32) external returns (uint8, bytes32, bytes32);
    function deal(address, uint256) external;
    function prank(address) external;
    function expectRevert(bytes4) external;
    function warp(uint256) external;
}
contract SettlementTest {
    Vm constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
    SourceZeroSettlement gate;
    address agent = address(0xA11CE);
    uint256 constant KEY = 12345;
    uint256 constant OTHER = 67890;
    bytes32 constant TASK = keccak256("task");
    bytes32 constant SOURCE = keccak256("source");
    function setUp() public {
        gate = new SourceZeroSettlement();
        vm.deal(agent, 100);
        vm.prank(agent);
        gate.openTask{value: 20}(TASK);
    }
    function quote(uint256 key) internal returns (SourceZeroSettlement.Quote memory) {
        return SourceZeroSettlement.Quote(TASK, SOURCE, keccak256("receipt"), vm.addr(key),
            5, keccak256("nonce"), block.timestamp + 100);
    }
    function pay(SourceZeroSettlement.Quote memory q, uint256 key) internal {
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(key, gate.quoteDigest(agent,q));
        vm.prank(agent);
        gate.settle(q,v,r,s);
    }
    function reject(SourceZeroSettlement.Quote memory q, uint256 key, bytes4 reason) internal {
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(key, gate.quoteDigest(agent,q));
        vm.prank(agent);
        vm.expectRevert(reason);
        gate.settle(q,v,r,s);
    }
    function testPaysAndRefunds() public {
        SourceZeroSettlement.Quote memory q = quote(KEY);
        uint256 before = q.provider.balance;
        pay(q,KEY);
        (uint256 remaining,,) = gate.tasks(agent,TASK);
        require(remaining == 15 && q.provider.balance == before + 5);
        vm.prank(agent);
        gate.closeTask(TASK);
        require(agent.balance == 95);
        (uint256 finalRemaining,,bool closed) = gate.tasks(agent,TASK);
        require(finalRemaining == 0 && closed);
    }
    function testRejectsDuplicateAcrossProviders() public {
        pay(quote(KEY),KEY);
        SourceZeroSettlement.Quote memory q = quote(OTHER);
        reject(q,OTHER,SourceZeroSettlement.Duplicate.selector);
    }
    function testRejectsReplayWithDifferentSource() public {
        SourceZeroSettlement.Quote memory q = quote(KEY);
        pay(q,KEY);
        q.sourceId = keccak256("other");
        reject(q,KEY,SourceZeroSettlement.Replay.selector);
    }
    function testRejectsOverBudget() public {
        SourceZeroSettlement.Quote memory q = quote(KEY);
        q.amount = 21;
        reject(q,KEY,SourceZeroSettlement.Budget.selector);
    }
    function testRejectsWrongSigner() public {
        SourceZeroSettlement.Quote memory q = quote(KEY);
        reject(q,OTHER,SourceZeroSettlement.BadSignature.selector);
    }
    function testRejectsExpiredQuote() public {
        SourceZeroSettlement.Quote memory q = quote(KEY);
        vm.warp(q.expiresAt);
        reject(q,KEY,SourceZeroSettlement.Invalid.selector);
    }
    function testRejectsClosedTask() public {
        vm.prank(agent);
        gate.closeTask(TASK);
        SourceZeroSettlement.Quote memory q = quote(KEY);
        reject(q,KEY,SourceZeroSettlement.Inactive.selector);
    }
    function testRejectsOtherAgentUsingSignedQuote() public {
        SourceZeroSettlement.Quote memory q = quote(KEY);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(KEY,gate.quoteDigest(agent,q));
        address stranger = address(0xB0B);
        vm.deal(stranger,20);
        vm.prank(stranger);
        gate.openTask{value:20}(TASK);
        vm.prank(stranger);
        vm.expectRevert(SourceZeroSettlement.BadSignature.selector);
        gate.settle(q,v,r,s);
    }
}
