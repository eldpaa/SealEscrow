import { useState } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, Eye, Inbox, Loader2, RefreshCw, Wallet } from 'lucide-react';
import { zeroHash, type Hex } from 'viem';
import { useAccount, useSwitchChain } from 'wagmi';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { BSC_TESTNET_CHAIN_ID, CONTRACTS } from '@/config/contracts';
import { DEAL_STATUS_LABEL, useDealsByRole, useTokenHandles } from '@/hooks/useEscrowDeals';
import type { FheActivityState } from '@/hooks/useFheEscrow';
import { TRANSITION_DECRYPT_REVEAL } from '@/lib/motion';
import {
  extractErrorMessage,
  formatTimestamp,
  formatUsdc,
  shortenAddress,
  shortenHandle,
} from '@/lib/utils';

interface VendorTabProps {
  fhe: {
    activity: FheActivityState;
    decryptValue: (handle: Hex, contractAddress: `0x${string}`) => Promise<bigint>;
  };
  onOpenWalletModal: () => void;
}

export function VendorTab({ fhe, onOpenWalletModal }: VendorTabProps) {
  const { address, chainId, isConnected } = useAccount();
  const { switchChain, isPending: isSwitching } = useSwitchChain();
  const isReady = isConnected && chainId === BSC_TESTNET_CHAIN_ID;

  const { deals, isLoading, refetch } = useDealsByRole('vendor', isReady ? address : undefined);
  const { cUsdcHandle, refetch: refetchBal } = useTokenHandles(isReady ? address : undefined);

  const [decryptedBalance, setDecryptedBalance] = useState<bigint | null>(null);
  const [decryptedAmounts, setDecryptedAmounts] = useState<Record<string, bigint>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleDecryptBalance = async () => {
    setErrorMsg(null);
    if (cUsdcHandle === zeroHash) {
      setDecryptedBalance(0n);
      return;
    }
    try {
      const clear = await fhe.decryptValue(cUsdcHandle, CONTRACTS.cUSDCMock);
      setDecryptedBalance(clear);
    } catch (err) {
      setErrorMsg(extractErrorMessage(err));
    }
  };

  const handleDecryptDeal = async (dealId: bigint, handle: Hex) => {
    const key = dealId.toString();
    setBusyId(key);
    setErrorMsg(null);
    try {
      const clear = await fhe.decryptValue(handle, CONTRACTS.SealEscrow);
      setDecryptedAmounts((prev) => ({ ...prev, [key]: clear }));
    } catch (err) {
      setErrorMsg(extractErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  if (!isReady) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-5 p-6 text-center sm:p-8">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--surface-2)] text-[var(--text-primary)]">
            <Inbox className="size-5 stroke-[1.5]" />
          </div>
          <div className="space-y-3">
            <h2 className="font-serif text-[26px] font-medium leading-[1.14] tracking-[-0.02em] text-[var(--text-primary)]">
              Connect Vendor Wallet
            </h2>
            <p className="mx-auto max-w-[42ch] text-sm font-normal leading-[1.6] text-[var(--text-secondary)]">
              Switch to BSC Testnet (97) to inspect incoming commitments and decrypt exact locked
              cUSDCMock amounts before shipping work.
            </p>
          </div>
          {!isConnected ? (
            <Button size="lg" className="w-full" onClick={onOpenWalletModal}>
              <Wallet className="size-4 stroke-[1.5]" />
              <span>Connect Vendor Wallet</span>
            </Button>
          ) : (
            <Button
              size="lg"
              variant="destructive"
              className="w-full"
              disabled={isSwitching}
              onClick={() => switchChain({ chainId: BSC_TESTNET_CHAIN_ID })}
            >
              <span>Switch to BSC Testnet (97)</span>
            </Button>
          )}
        </CardContent>
      </Card>
    );
  }

  const fundedCount = deals.filter((d) => d.status === 0).length;
  const releasedCount = deals.filter((d) => d.status === 1).length;

  return (
    <Card className="p-2">
      <div className="space-y-5 p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="font-serif text-xl font-medium leading-[1.15] tracking-[-0.02em] text-[var(--text-primary)]">
              Vendor Balance
            </h3>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Encrypted ERC-7984 cUSDCMock holdings.
            </p>
          </div>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setDecryptedBalance(null);
              void Promise.all([refetch(), refetchBal()]);
            }}
          >
            <RefreshCw className={`size-3.5 stroke-[1.5] ${isLoading ? 'animate-spin' : ''}`} />
            <span>Sync</span>
          </Button>
        </div>

        <div className="rounded-[8px] bg-[var(--surface-2)] p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase leading-none tracking-[0.08em] text-[var(--text-muted)]">
                cUSDCMock Balance
              </p>
              {decryptedBalance !== null ? (
                <motion.p
                  initial={{ opacity: 0, filter: 'blur(6px)' }}
                  animate={{ opacity: 1, filter: 'blur(0px)' }}
                  transition={TRANSITION_DECRYPT_REVEAL}
                  className="mt-2 flex min-h-[32px] items-center font-mono text-2xl font-bold leading-[1.1] tracking-[-0.03em] text-[var(--status-ok-text)]"
                >
                  {formatUsdc(decryptedBalance)} <span className="ml-1 text-xs font-normal">cUSDC</span>
                </motion.p>
              ) : (
                <p className="mt-2 flex min-h-[32px] items-center truncate font-mono text-xs text-[var(--text-secondary)]">
                  {cUsdcHandle === zeroHash ? '0.00 cUSDC' : shortenHandle(cUsdcHandle)}
                </p>
              )}
            </div>
            <Button
              size="sm"
              className="shrink-0"
              disabled={fhe.activity !== 'idle'}
              onClick={() => void handleDecryptBalance()}
            >
              {fhe.activity === 'decrypting' && !busyId ? (
                <Loader2 className="size-3.5 animate-spin stroke-[1.5]" />
              ) : (
                <Eye className="size-3.5 stroke-[1.5]" />
              )}
              <span>Unmask</span>
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 text-center">
          <div className="space-y-1 rounded-[8px] bg-[var(--surface-2)] p-3">
            <p className="font-mono text-lg font-bold leading-[1.1] tracking-[-0.03em] text-[var(--text-primary)]">
              {fundedCount}
            </p>
            <p className="text-[11px] font-medium uppercase leading-none tracking-[0.08em] text-[var(--text-muted)]">
              Active Funded
            </p>
          </div>
          <div className="space-y-1 rounded-[8px] bg-[var(--surface-2)] p-3">
            <p className="font-mono text-lg font-bold leading-[1.1] tracking-[-0.03em] text-[var(--status-ok-text)]">
              {releasedCount}
            </p>
            <p className="text-[11px] font-medium uppercase leading-none tracking-[0.08em] text-[var(--text-muted)]">
              Released
            </p>
          </div>
        </div>

        <div className="space-y-3 pt-1">
          <p className="text-[11px] font-medium uppercase leading-none tracking-[0.08em] text-[var(--text-muted)]">
            Incoming Escrow Deals ({deals.length})
          </p>

          {errorMsg && (
            <div className="rounded-[8px] bg-[var(--status-danger-bg)] px-4 py-3 text-xs text-[var(--status-danger-text)]">
              {errorMsg}
            </div>
          )}

          {isLoading ? (
            <div className="flex items-center justify-center gap-2 rounded-[8px] bg-[var(--surface-2)] py-10 text-sm text-[var(--text-secondary)]">
              <Loader2 className="size-4 animate-spin stroke-[1.5]" />
              <span>Loading incoming deals...</span>
            </div>
          ) : deals.length === 0 ? (
            <div className="rounded-[8px] bg-[var(--surface-2)] px-6 py-10 text-center text-sm text-[var(--text-secondary)]">
              No incoming deals assigned to{' '}
              <code className="text-[var(--text-primary)]">{shortenAddress(address ?? '', 5)}</code>{' '}
              yet.
            </div>
          ) : (
            <div className="space-y-2.5">
              {deals.map((deal) => {
                const idKey = deal.id.toString();
                const decrypted = decryptedAmounts[idKey];
                const isBusy = busyId === idKey;

                return (
                  <div
                    key={idKey}
                    className="sealescrow-tile flex flex-col justify-between gap-3 rounded-[8px] bg-[var(--surface-2)] p-4 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-semibold text-[var(--text-primary)]">
                          Deal #{idKey}
                        </span>
                        <Badge
                          variant={
                            deal.status === 0
                              ? 'default'
                              : deal.status === 1
                                ? 'success'
                                : 'destructive'
                          }
                        >
                          <span>{DEAL_STATUS_LABEL[deal.status]}</span>
                        </Badge>
                        <span className="text-xs text-[var(--text-muted)]">
                          {formatTimestamp(deal.createdAt)}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-[var(--text-secondary)]">
                        <code className="text-[var(--text-primary)]">
                          {shortenAddress(deal.client, 4)}
                        </code>
                        <code className="text-[var(--text-muted)]">
                          {shortenHandle(deal.amount)}
                        </code>
                      </div>
                      {decrypted !== undefined && (
                        <motion.div
                          initial={{ opacity: 0, filter: 'blur(6px)', scale: 0.98 }}
                          animate={{ opacity: 1, filter: 'blur(0px)', scale: 1 }}
                          transition={TRANSITION_DECRYPT_REVEAL}
                          className="inline-flex h-7 w-fit items-center gap-1.5 rounded-full bg-[var(--surface-1)] px-3 font-mono text-xs font-semibold text-[var(--text-primary)] shadow-thumb"
                        >
                          <CheckCircle2 className="size-3.5 shrink-0 stroke-[1.7] text-[#16a34a] dark:text-[#4ade80]" />
                          <span>
                            {formatUsdc(decrypted)}{' '}
                            <span className="font-medium text-[var(--text-muted)]">cUSDC</span>
                          </span>
                        </motion.div>
                      )}
                    </div>

                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={isBusy || fhe.activity !== 'idle'}
                      onClick={() => void handleDecryptDeal(deal.id, deal.amount)}
                    >
                      {isBusy ? (
                        <Loader2 className="size-3.5 animate-spin stroke-[1.5]" />
                      ) : (
                        <Eye className="size-3.5 stroke-[1.5]" />
                      )}
                      <span>Decrypt</span>
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
