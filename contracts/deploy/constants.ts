import { parseAbi, type Address } from 'viem';

/**
 * Verified official Zama Protocol addresses on BNB Smart Chain Testnet (Chain ID 97).
 * Source: zama-ai/protocol-registry (testnet.json & tokenlist/bsc_testnet.tokenlist.json)
 *         and @fhevm/solidity@0.14.9 (ZamaConfig.sol).
 */
export const BSC_TESTNET = {
  chainId: 97,
  name: 'BNB Smart Chain Testnet',
  explorerUrl: 'https://testnet.bscscan.com',
  defaultRpcUrl: 'https://bsc-testnet-rpc.publicnode.com',
  relayerUrl: 'https://relayer.testnet.zama.org',
  contracts: {
    cUSDCMock: '0xbD875FBC6048461f703691793049Da082CeF9e78' as Address,
    USDCMock: '0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC' as Address,
    ACL: '0x9Adac873Ae2f737AF011f0778305Cff0B220ac36' as Address,
    FHEVMExecutor: '0x24f6bBCd97E2FE90E43cb9C32B89A9828d8Ece08' as Address,
    KMSVerifier: '0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB' as Address,
    InputVerifier: '0xDd378841F0125656b97818d9d371e1027Df4c424' as Address,
    WrappersRegistry: '0x84c5B9669b1BA109D31096c64AFEF1473Ac4Db43' as Address,
  },
} as const;

export const USDC_MOCK_ABI = parseAbi([
  'function name() external view returns (string)',
  'function symbol() external view returns (string)',
  'function decimals() external view returns (uint8)',
  'function balanceOf(address account) external view returns (uint256)',
  'function allowance(address owner, address spender) external view returns (uint256)',
  'function approve(address spender, uint256 amount) external returns (bool)',
  'function mint(address to, uint256 amount) external',
]);

export const CUSDC_MOCK_ABI = parseAbi([
  'function name() external view returns (string)',
  'function symbol() external view returns (string)',
  'function decimals() external view returns (uint8)',
  'function underlying() external view returns (address)',
  'function rate() external view returns (uint256)',
  'function confidentialBalanceOf(address account) external view returns (bytes32)',
  'function wrap(address to, uint256 amount) external returns (bytes32)',
  'function unwrap(address from, address to, bytes32 encryptedAmount, bytes inputProof) external returns (bytes32)',
  'function confidentialTransferAndCall(address to, bytes32 encryptedAmount, bytes inputProof, bytes data) external returns (bytes32)',
  'function confidentialTransfer(address to, bytes32 encryptedAmount, bytes inputProof) external returns (bytes32)',
  'function setOperator(address operator, uint48 until) external',
  'function isOperator(address holder, address spender) external view returns (bool)',
  'event ConfidentialTransfer(address indexed from, address indexed to, bytes32 indexed amount)',
]);

export const ZAMA_ACL_ABI = parseAbi([
  'function delegateForUserDecryption(address delegate, address contractAddress, uint64 expirationDate) external',
  'function revokeDelegationForUserDecryption(address delegate, address contractAddress) external',
  'function getUserDecryptionDelegationExpirationDate(address delegator, address delegate, address contractAddress) external view returns (uint64)',
  'function isHandleDelegatedForUserDecryption(address delegator, address delegate, address contractAddress, bytes32 handle) external view returns (bool)',
  'function isAllowed(bytes32 handle, address account) external view returns (bool)',
  'function persistAllowed(bytes32 handle, address account) external view returns (bool)',
]);
