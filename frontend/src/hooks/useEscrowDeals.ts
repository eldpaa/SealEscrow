import { useCallback, useEffect, useState } from 'react';
import { type Address, type Hex, zeroHash } from 'viem';
import { usePublicClient } from 'wagmi';
import { ABIS, BSC_TESTNET_CHAIN_ID, CONTRACTS } from '@/config/contracts';

export type DealStatusCode = 0 | 1 | 2;

export interface OnChainDeal {
  id: bigint;
  client: Address;
  vendor: Address;
  amount: Hex;
  status: DealStatusCode;
  createdAt: bigint;
  memoHash: Hex;
}

export const DEAL_STATUS_LABEL: Record<DealStatusCode, 'Funded' | 'Released' | 'Cancelled'> = {
  0: 'Funded',
  1: 'Released',
  2: 'Cancelled',
};

type RawDealTuple = {
  id: bigint;
  client: Address;
  vendor: Address;
  amount: Hex;
  status: number;
  createdAt: bigint;
  memoHash: Hex;
};

export function useDealsByRole(role: 'client' | 'vendor', targetAddress?: Address) {
  const publicClient = usePublicClient({ chainId: BSC_TESTNET_CHAIN_ID });
  const [deals, setDeals] = useState<OnChainDeal[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refetch = useCallback(async () => {
    if (!publicClient || !targetAddress) {
      setDeals([]);
      setError(null);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const fnName = role === 'client' ? 'getClientDealIds' : 'getVendorDealIds';
      const ids = (await publicClient.readContract({
        address: CONTRACTS.SealEscrow,
        abi: ABIS.SealEscrow,
        functionName: fnName,
        args: [targetAddress],
      })) as bigint[];

      if (!ids || ids.length === 0) {
        setDeals([]);
        return;
      }

      const fetched = await Promise.all(
        [...ids]
          .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
          .map(async (dealId) => {
          const raw = (await publicClient.readContract({
            address: CONTRACTS.SealEscrow,
            abi: ABIS.SealEscrow,
            functionName: 'getDeal',
            args: [dealId],
          })) as RawDealTuple;
          return {
            id: raw.id,
            client: raw.client,
            vendor: raw.vendor,
            amount: raw.amount,
            status: raw.status as DealStatusCode,
            createdAt: raw.createdAt,
            memoHash: raw.memoHash,
          };
        }),
      );

      setDeals(fetched);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load deals from BSC Testnet.');
    } finally {
      setIsLoading(false);
    }
  }, [publicClient, role, targetAddress]);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  return { deals, isLoading, error, refetch };
}

export function useTokenHandles(account?: Address) {
  const publicClient = usePublicClient({ chainId: BSC_TESTNET_CHAIN_ID });
  const [usdcBalance, setUsdcBalance] = useState<bigint>(0n);
  const [cUsdcHandle, setCUsdcHandle] = useState<Hex>(zeroHash);
  const [isLoading, setIsLoading] = useState(false);

  const refetch = useCallback(async () => {
    if (!publicClient || !account) {
      setUsdcBalance(0n);
      setCUsdcHandle(zeroHash);
      return;
    }
    setIsLoading(true);
    try {
      const [pubBal, confHandle] = await Promise.all([
        publicClient.readContract({
          address: CONTRACTS.USDCMock,
          abi: ABIS.USDCMock,
          functionName: 'balanceOf',
          args: [account],
        }) as Promise<bigint>,
        publicClient.readContract({
          address: CONTRACTS.cUSDCMock,
          abi: ABIS.cUSDCMock,
          functionName: 'confidentialBalanceOf',
          args: [account],
        }) as Promise<Hex>,
      ]);
      setUsdcBalance(pubBal);
      setCUsdcHandle(confHandle);
    } catch {
      // Keep last known values if public RPC momentarily throttles
    } finally {
      setIsLoading(false);
    }
  }, [publicClient, account]);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  return { usdcBalance, cUsdcHandle, isLoading, refetch };
}

export async function fetchSingleDeal(
  publicClient: ReturnType<typeof usePublicClient>,
  dealId: bigint,
): Promise<OnChainDeal> {
  if (!publicClient) throw new Error('Public client not ready.');
  const raw = (await publicClient.readContract({
    address: CONTRACTS.SealEscrow,
    abi: ABIS.SealEscrow,
    functionName: 'getDeal',
    args: [dealId],
  })) as RawDealTuple;
  return {
    id: raw.id,
    client: raw.client,
    vendor: raw.vendor,
    amount: raw.amount,
    status: raw.status as DealStatusCode,
    createdAt: raw.createdAt,
    memoHash: raw.memoHash,
  };
}
