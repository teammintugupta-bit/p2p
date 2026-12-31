// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {P2PEscrow} from "../src/P2PEscrow.sol";
import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

contract MockUSDC is ERC20 {
    constructor() ERC20("Mock USDC", "USDC") {
        _mint(msg.sender, 1_000_000e18);
    }
}

contract P2PEscrowTest is Test {
    P2PEscrow escrow;
    MockUSDC usdc;

    address seller = address(0xA11CE);
    address buyer = address(0xB0B);
    address arbiter = address(0xA2B17E2);
    address owner = address(this);

    function setUp() public {
        usdc = new MockUSDC();
        escrow = new P2PEscrow(arbiter, owner);

        usdc.transfer(seller, 1000e18);
        vm.prank(seller);
        usdc.approve(address(escrow), type(uint256).max);
    }

    function testHappyPath_lockMarkPaidRelease() public {
        vm.prank(seller);
        uint256 tradeId = escrow.lock(buyer, address(usdc), 100e18, 0);

        vm.prank(buyer);
        escrow.markFiatPaid(tradeId);

        vm.prank(seller);
        escrow.release(tradeId);

        assertEq(usdc.balanceOf(buyer), 100e18);
    }

    function testReclaimAfterTimeout() public {
        vm.prank(seller);
        uint256 tradeId = escrow.lock(buyer, address(usdc), 50e18, 1 hours);

        vm.warp(block.timestamp + 1 hours + 1);

        vm.prank(seller);
        escrow.reclaimAfterTimeout(tradeId);

        assertEq(usdc.balanceOf(seller), 1000e18 - 100e18 + 100e18 - 50e18 + 50e18); // seller gets refunded
    }

    function testDisputeResolvedToBuyer() public {
        vm.prank(seller);
        uint256 tradeId = escrow.lock(buyer, address(usdc), 75e18, 0);

        vm.prank(buyer);
        escrow.raiseDispute(tradeId, "seller never confirmed");

        vm.prank(arbiter);
        escrow.resolveDispute(tradeId, true);

        assertEq(usdc.balanceOf(buyer), 75e18);
    }

    function testOnlyArbiterCanResolve() public {
        vm.prank(seller);
        uint256 tradeId = escrow.lock(buyer, address(usdc), 10e18, 0);

        vm.prank(buyer);
        escrow.raiseDispute(tradeId, "test");

        vm.expectRevert(P2PEscrow.NotArbiter.selector);
        vm.prank(buyer);
        escrow.resolveDispute(tradeId, true);
    }
}
