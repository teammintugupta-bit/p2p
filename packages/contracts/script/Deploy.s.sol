// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {P2PEscrow} from "../src/P2PEscrow.sol";

/// @dev Usage:
///   forge script script/Deploy.s.sol --rpc-url base_sepolia --broadcast --verify
/// Requires env vars: PRIVATE_KEY, ARBITER_ADDRESS, OWNER_ADDRESS
contract DeployScript is Script {
    function run() external returns (P2PEscrow) {
        uint256 deployerKey = vm.envUint("PRIVATE_KEY");
        address arbiter = vm.envAddress("ARBITER_ADDRESS");
        address owner = vm.envAddress("OWNER_ADDRESS");

        vm.startBroadcast(deployerKey);
        P2PEscrow escrow = new P2PEscrow(arbiter, owner);
        vm.stopBroadcast();

        console.log("P2PEscrow deployed at:", address(escrow));
        return escrow;
    }
}
