import { useCallback, useRef, useState } from 'react';
import { getAddress, isAddress, type Address, type Hex } from 'viem';
import { useAccount, usePublicClient, useWriteContract } from 'wagmi';
import { ABIS, BSC_TESTNET_CHAIN_ID, CONTRACTS } from '@/config/contracts';
import type { SessionTxEntry } from './useFheEscrow';

export interface DelegationStatusInfo {
  expiryTimestamp: bigint;
  blockTimestamp: bigint;
  isActive: boolean;
  isExpired: boolean;
  isRevokedOrNeverSet: boolean;
}

/**
 * Option A Auditor Delegation hook:
 * Client EOA calls Zama's official ACL contract directly
 * (`delegateForUserDecryption` / `revokeDelegationForUserDecryption`)
 * to avoid `SenderCannotBeContractAddress`.
 */
export function useAclDelegation(onTxRecorded: (tx: SessionTxEntry) => void) {
  const { address: clientAddress, chainId } = useAccount();
  const publicClient = usePublicClient({ chainId: BSC_TESTNET_CHAIN_ID });
  const { writeContractAsync } = useWriteContract();
  const [isPending, setIsPending] = useState(false);

  // Guard against double-submission in the same block for `(client, auditor, SealEscrow)`
  const lastActionBlockRef = useRef<Map<string, bigint>>(new Map());

  const tupleKey = (client: Address, auditor: Address) =>
    `${client.toLowerCase()}:${auditor.toLowerCase()}:${CONTRACTS.SealEscrow.toLowerCase()}`;

  const queryDelegationStatus = useCallback(
    async (delegator: Address, auditor: Address): Promise<DelegationStatusInfo> => {
      if (!publicClient) throw new Error('BSC Testnet RPC client unavailable.');
      const [expiryTimestamp, latestBlock] = await Promise.all([
        publicClient.readContract({
          address: CONTRACTS.ACL,
          abi: ABIS.ACL,
          functionName: 'getUserDecryptionDelegationExpirationDate',
          args: [delegator, auditor, CONTRACTS.SealEscrow],
        }) as Promise<bigint>,
        publicClient.getBlock(),
      ]);

      const blockTimestamp = latestBlock.timestamp;
      const isRevokedOrNeverSet = expiryTimestamp === 0n;
      const isExpired = !isRevokedOrNeverSet && expiryTimestamp <= blockTimestamp;
      const isActive = !isRevokedOrNeverSet && expiryTimestamp > blockTimestamp;

      return {
        expiryTimestamp,
        blockTimestamp,
        isActive,
        isExpired,
        isRevokedOrNeverSet,
      };
    },
    [publicClient],
  );

  const checkHandleDelegated = useCallback(
    async (delegator: Address, auditor: Address, handle: Hex): Promise<boolean> => {
      if (!publicClient) return false;
      return (await publicClient.readContract({
        address: CONTRACTS.ACL,
        abi: ABIS.ACL,
        functionName: 'isHandleDelegatedForUserDecryption',
        args: [delegator, auditor, CONTRACTS.SealEscrow, handle],
      })) as boolean;
    },
    [publicClient],
  );

  const assertSameBlockGuard = useCallback(
    async (client: Address, auditor: Address) => {
      if (!publicClient) throw new Error('BSC Testnet RPC client unavailable.');
      const key = tupleKey(client, auditor);
      const lastBlock = lastActionBlockRef.current.get(key);
      if (lastBlock !== undefined) {
        const currentBlock = await publicClient.getBlockNumber();
        if (currentBlock <= lastBlock) {
          throw new Error(
            'Already updated ACL delegation in this block. Wait ~3 seconds for the next BSC block before submitting again.',
          );
        }
      }
    },
    [publicClient],
  );

  const grantAuditorAccess = useCallback(
    async (auditorInput: string, expirationUnixSec: bigint) => {
      if (!clientAddress) throw new Error('Connect your Client wallet first.');
      if (chainId !== BSC_TESTNET_CHAIN_ID) {
        throw new Error('Switch wallet network to BNB Smart Chain Testnet (Chain ID 97).');
      }
      if (!publicClient) throw new Error('BSC Testnet RPC client unavailable.');
      if (!isAddress(auditorInput.trim())) {
        throw new Error('Enter a valid Auditor wallet address (0x...).');
      }

      const auditor = getAddress(auditorInput.trim());
      if (auditor.toLowerCase() === clientAddress.toLowerCase()) {
        throw new Error('Auditor address cannot be your own Client address.');
      }
      if (auditor.toLowerCase() === CONTRACTS.SealEscrow.toLowerCase()) {
        throw new Error('Auditor address cannot be the SealEscrow contract address.');
      }

      const latestBlock = await publicClient.getBlock();
      if (expirationUnixSec <= latestBlock.timestamp) {
        throw new Error('Expiration timestamp must be strictly in the future.');
      }

      await assertSameBlockGuard(clientAddress, auditor);

      setIsPending(true);
      try {
        const hash = await writeContractAsync({
          address: CONTRACTS.ACL,
          abi: ABIS.ACL,
          functionName: 'delegateForUserDecryption',
          args: [auditor, CONTRACTS.SealEscrow, expirationUnixSec],
          chainId: BSC_TESTNET_CHAIN_ID,
        });
        const receipt = await publicClient.waitForTransactionReceipt({ hash });
        lastActionBlockRef.current.set(tupleKey(clientAddress, auditor), receipt.blockNumber);

        onTxRecorded({
          id: `${hash}-delegate`,
          label: `ACL Delegate → ${auditor.slice(0, 6)}...${auditor.slice(-4)}`,
          hash,
          timestamp: Date.now(),
        });
        return hash;
      } finally {
        setIsPending(false);
      }
    },
    [assertSameBlockGuard, chainId, clientAddress, onTxRecorded, publicClient, writeContractAsync],
  );

  const revokeAuditorAccess = useCallback(
    async (auditorInput: string) => {
      if (!clientAddress) throw new Error('Connect your Client wallet first.');
      if (chainId !== BSC_TESTNET_CHAIN_ID) {
        throw new Error('Switch wallet network to BNB Smart Chain Testnet (Chain ID 97).');
      }
      if (!publicClient) throw new Error('BSC Testnet RPC client unavailable.');
      if (!isAddress(auditorInput.trim())) {
        throw new Error('Enter a valid Auditor wallet address (0x...).');
      }

      const auditor = getAddress(auditorInput.trim());
      await assertSameBlockGuard(clientAddress, auditor);

      setIsPending(true);
      try {
        const hash = await writeContractAsync({
          address: CONTRACTS.ACL,
          abi: ABIS.ACL,
          functionName: 'revokeDelegationForUserDecryption',
          args: [auditor, CONTRACTS.SealEscrow],
          chainId: BSC_TESTNET_CHAIN_ID,
        });
        const receipt = await publicClient.waitForTransactionReceipt({ hash });
        lastActionBlockRef.current.set(tupleKey(clientAddress, auditor), receipt.blockNumber);

        onTxRecorded({
          id: `${hash}-revoke`,
          label: `ACL Revoke → ${auditor.slice(0, 6)}...${auditor.slice(-4)}`,
          hash,
          timestamp: Date.now(),
        });
        return hash;
      } finally {
        setIsPending(false);
      }
    },
    [assertSameBlockGuard, chainId, clientAddress, onTxRecorded, publicClient, writeContractAsync],
  );

  return {
    isPending,
    queryDelegationStatus,
    checkHandleDelegated,
    grantAuditorAccess,
    revokeAuditorAccess,
  };
}
