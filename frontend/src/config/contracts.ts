import type { Address, Hex } from 'viem';
import sealEscrowAbi from '@/abi/SealEscrow.json';
import cUsdcMockAbi from '@/abi/cUSDCMock.json';
import usdcMockAbi from '@/abi/USDCMock.json';
import aclAbi from '@/abi/ACL.json';

export const BSC_TESTNET_CHAIN_ID = 97;

export const BSC_TESTNET_RPC =
  (import.meta.env.VITE_BSC_TESTNET_RPC as string | undefined)?.trim() ||
  'https://bsc-testnet-rpc.publicnode.com';

export const SEPOLIA_RPC =
  (import.meta.env.VITE_SEPOLIA_RPC as string | undefined)?.trim() ||
  'https://ethereum-sepolia-rpc.publicnode.com';

export const EXPLORER_URL = 'https://testnet.bscscan.com';
export const SOURCIFY_URL =
  'https://sourcify.dev/server/repo-ui/97/0xB211039f1AEEBA5115934EfFab758CCD0773B9fc';

/**
 * Verified BSC Testnet (Chain ID 97) contract addresses.
 * - SealEscrow: deployed & verified in Phase 3 (Block 150008089, Protocol ID 10001).
 * - cUSDCMock, USDCMock, ACL: verified from zama-ai/protocol-registry & @fhevm/solidity@0.14.9.
 */
export const CONTRACTS = {
  SealEscrow: ((import.meta.env.VITE_SEAL_ESCROW_ADDRESS as string | undefined)?.trim() ||
    '0xB211039f1AEEBA5115934EfFab758CCD0773B9fc') as Address,
  cUSDCMock: '0xbD875FBC6048461f703691793049Da082CeF9e78' as Address,
  USDCMock: '0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC' as Address,
  ACL: '0x9Adac873Ae2f737AF011f0778305Cff0B220ac36' as Address,
} as const;

export const ABIS = {
  SealEscrow: sealEscrowAbi,
  cUSDCMock: cUsdcMockAbi,
  USDCMock: usdcMockAbi,
  ACL: aclAbi,
} as const;

export const VERIFIED_PROOF_TXS = {
  deployTx: '0xe15d4f1583dbb01b41a5fb07daf6c38d66f2669ef37cef86547b9e0146581495' as Hex,
  fundDeal1Tx: '0xd8b3b62871739d73648b6c205a49ae0b8d8fcdd42440f31733c772faf6d37df9' as Hex,
  releaseDeal1Tx: '0x8a6aafe1fa261fb84620534b307c312cc13b91d9a3df2e2cc4b66caa5b836145' as Hex,
  deal1EncryptedHandle:
    '0xd468a585ab1abfb77d727e3430d5275f33d3f3fe3cff00000000000000610500' as Hex,
} as const;

export function explorerTxUrl(hash: string): string {
  return `${EXPLORER_URL}/tx/${hash}`;
}

export function explorerAddressUrl(address: string): string {
  return `${EXPLORER_URL}/address/${address}`;
}
