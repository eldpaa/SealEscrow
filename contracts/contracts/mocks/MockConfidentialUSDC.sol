// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, euint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaMultiChainConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {ERC7984} from "@openzeppelin/confidential-contracts/token/ERC7984/ERC7984.sol";

/// @title MockConfidentialUSDC
/// @notice Local Hardhat test mock mimicking Zama's ERC-7984 cUSDCMock (6 decimals) on BSC Testnet.
/// @dev Strictly for local unit testing; never deployed to BSC Testnet.
contract MockConfidentialUSDC is ZamaMultiChainConfig, ERC7984 {
    constructor() ERC7984("Confidential USDC (Mock)", "cUSDCMock", "") {}

    /// @notice Mints an encrypted `amount` of mock cUSDC to `to` for local unit tests.
    function mint(address to, uint64 amount) external returns (euint64) {
        return _mint(to, FHE.asEuint64(amount));
    }
}
