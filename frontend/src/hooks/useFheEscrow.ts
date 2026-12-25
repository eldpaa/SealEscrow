import { useCallback, useState } from 'react';
import { useEncrypt, useZamaSDK } from '@zama-fhe/react-sdk';
import {
  encodeAbiParameters,
  keccak256,
  stringToHex,
  zeroHash,
  type Address,
  type Hex,
} from 'viem';
import { useAccount, usePublicClient, useWriteContract } from 'wagmi';
import { ABIS, BSC_TESTNET_CHAIN_ID, CONTRACTS } from '@/config/contracts';

export interface SessionTxEntry {
  id: string;
  label: string;
  hash: Hex;
  handle?: Hex;
  timestamp: number;
}

export type FheActivityState =
  | 'idle'
  | 'minting'
  | 'approving'
  | 'wrapping'
  | 'encrypting'
  | 'submitting'
  | 'decrypting'
  | 'delegating'
  | 'revoking';

export function useFheEscrow(onTxRecorded: (tx: SessionTxEntry) => void) {
  const sdk = useZamaSDK();
  const encryptMutation = useEncrypt();
  const { address, chainId } = useAccount();
  const publicClient = usePublicClient({ chainId: BSC_TESTNET_CHAIN_ID });
  const { writeContractAsync } = useWriteContract();
  const [activity, setActivity] = useState<FheActivityState>('idle');

  const assertReady = useCallback(() => {
    if (!address) throw new Error('Connect your wallet first.');
    if (chainId !== BSC_TESTNET_CHAIN_ID) {
      throw new Error('Switch wallet network to BNB Smart Chain Testnet (Chain ID 97).');
    }
    if (!publicClient) throw new Error('BSC Testnet RPC client unavailable.');
    return { address, publicClient };
  }, [address, chainId, publicClient]);

  const mintAndWrap = useCallback(
    async (amountRaw: bigint) => {
      const { address: user, publicClient: client } = assertReady();
      try {
        setActivity('minting');
        const mintHash = await writeContractAsync({
          address: CONTRACTS.USDCMock,
          abi: ABIS.USDCMock,
          functionName: 'mint',
          args: [user, amountRaw],
          chainId: BSC_TESTNET_CHAIN_ID,
        });
        await client.waitForTransactionReceipt({ hash: mintHash });
        onTxRecorded({
          id: `${mintHash}-mint`,
          label: 'Mint USDCMock',
          hash: mintHash,
          timestamp: Date.now(),
        });

        setActivity('approving');
        const approveHash = await writeContractAsync({
          address: CONTRACTS.USDCMock,
          abi: ABIS.USDCMock,
          functionName: 'approve',
          args: [CONTRACTS.cUSDCMock, amountRaw],
          chainId: BSC_TESTNET_CHAIN_ID,
        });
        await client.waitForTransactionReceipt({ hash: approveHash });

        setActivity('wrapping');
        const wrapHash = await writeContractAsync({
          address: CONTRACTS.cUSDCMock,
          abi: ABIS.cUSDCMock,
          functionName: 'wrap',
          args: [user, amountRaw],
          chainId: BSC_TESTNET_CHAIN_ID,
        });
        await client.waitForTransactionReceipt({ hash: wrapHash });
        onTxRecorded({
          id: `${wrapHash}-wrap`,
          label: 'Wrap USDCMock → cUSDCMock',
          hash: wrapHash,
          timestamp: Date.now(),
        });

        return { mintHash, approveHash, wrapHash };
      } finally {
        setActivity('idle');
      }
    },
    [assertReady, onTxRecorded, writeContractAsync],
  );

  const createAndFundDeal = useCallback(
    async (vendor: Address, amountRaw: bigint, invoiceRef: string) => {
      const { address: user, publicClient: client } = assertReady();
      try {
        setActivity('encrypting');
        const encrypted = await encryptMutation.mutateAsync({
          values: [{ value: amountRaw, type: 'euint64' }],
          contractAddress: CONTRACTS.cUSDCMock,
          userAddress: user,
        });

        const encryptedHandle = encrypted.encryptedValues[0];
        if (!encryptedHandle) {
          throw new Error('FHE encryption returned an empty handle.');
        }

        const memoHash: Hex = invoiceRef.trim()
          ? keccak256(stringToHex(invoiceRef.trim()))
          : zeroHash;

        const callbackData = encodeAbiParameters(
          [
            { name: 'vendor', type: 'address' },
            { name: 'memoHash', type: 'bytes32' },
          ],
          [vendor, memoHash],
        );

        setActivity('submitting');
        const fundHash = await writeContractAsync({
          address: CONTRACTS.cUSDCMock,
          abi: ABIS.cUSDCMock,
          functionName: 'confidentialTransferAndCall',
          args: [CONTRACTS.SealEscrow, encryptedHandle, encrypted.inputProof, callbackData],
          chainId: BSC_TESTNET_CHAIN_ID,
        });
        await client.waitForTransactionReceipt({ hash: fundHash });

        onTxRecorded({
          id: `${fundHash}-fund`,
          label: 'Fund Deal (1-Tx Confidential Callback)',
          hash: fundHash,
          handle: encryptedHandle,
          timestamp: Date.now(),
        });

        return { fundHash, encryptedHandle };
      } finally {
        setActivity('idle');
      }
    },
    [assertReady, encryptMutation, onTxRecorded, writeContractAsync],
  );

  const releaseDeal = useCallback(
    async (dealId: bigint) => {
      const { publicClient: client } = assertReady();
      try {
        setActivity('submitting');
        const hash = await writeContractAsync({
          address: CONTRACTS.SealEscrow,
          abi: ABIS.SealEscrow,
          functionName: 'releaseDeal',
          args: [dealId],
          chainId: BSC_TESTNET_CHAIN_ID,
        });
        await client.waitForTransactionReceipt({ hash });
        onTxRecorded({
          id: `${hash}-release`,
          label: `Release Deal #${dealId.toString()}`,
          hash,
          timestamp: Date.now(),
        });
        return hash;
      } finally {
        setActivity('idle');
      }
    },
    [assertReady, onTxRecorded, writeContractAsync],
  );

  const cancelDeal = useCallback(
    async (dealId: bigint) => {
      const { publicClient: client } = assertReady();
      try {
        setActivity('submitting');
        const hash = await writeContractAsync({
          address: CONTRACTS.SealEscrow,
          abi: ABIS.SealEscrow,
          functionName: 'cancelDeal',
          args: [dealId],
          chainId: BSC_TESTNET_CHAIN_ID,
        });
        await client.waitForTransactionReceipt({ hash });
        onTxRecorded({
          id: `${hash}-cancel`,
          label: `Cancel & Refund Deal #${dealId.toString()}`,
          hash,
          timestamp: Date.now(),
        });
        return hash;
      } finally {
        setActivity('idle');
      }
    },
    [assertReady, onTxRecorded, writeContractAsync],
  );

  const decryptValue = useCallback(
    async (handle: Hex, contractAddress: Address): Promise<bigint> => {
      assertReady();
      if (handle === zeroHash) return 0n;
      try {
        setActivity('decrypting');
        const result = await sdk.decryption.decryptValues([
          { encryptedValue: handle, contractAddress },
        ]);
        const value = result[handle];
        if (typeof value !== 'bigint') {
          throw new Error('Unexpected decrypted value type returned by Zama KMS.');
        }
        return value;
      } finally {
        setActivity('idle');
      }
    },
    [assertReady, sdk],
  );

  const decryptDelegatedValue = useCallback(
    async (handle: Hex, delegatorAddress: Address): Promise<bigint> => {
      assertReady();
      if (handle === zeroHash) return 0n;
      try {
        setActivity('decrypting');
        const result = await sdk.decryption.delegatedDecryptValues(
          [{ encryptedValue: handle, contractAddress: CONTRACTS.SealEscrow }],
          delegatorAddress,
          { waitForPropagation: false },
        );
        const value = result[handle];
        if (typeof value !== 'bigint') {
          throw new Error('Delegated decryption denied or returned an unexpected type.');
        }
        return value;
      } finally {
        setActivity('idle');
      }
    },
    [assertReady, sdk],
  );

  return {
    activity,
    mintAndWrap,
    createAndFundDeal,
    releaseDeal,
    cancelDeal,
    decryptValue,
    decryptDelegatedValue,
  };
}
