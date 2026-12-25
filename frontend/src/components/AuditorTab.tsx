import { useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  Eye,
  Loader2,
  Search,
  ShieldAlert,
  ShieldCheck,
  ShieldX,
} from 'lucide-react';
import { getAddress, isAddress, type Address, type Hex } from 'viem';
import { useAccount, usePublicClient } from 'wagmi';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ABIS, BSC_TESTNET_CHAIN_ID, CONTRACTS } from '@/config/contracts';
import { useAclDelegation, type DelegationStatusInfo } from '@/hooks/useAclDelegation';
import { DEAL_STATUS_LABEL, fetchSingleDeal, type OnChainDeal } from '@/hooks/useEscrowDeals';
import type { FheActivityState, SessionTxEntry } from '@/hooks/useFheEscrow';
import { TRANSITION_DECRYPT_REVEAL } from '@/lib/motion';
import {
  extractErrorMessage,
  formatTimestamp,
  formatUsdc,
  shortenAddress,
  shortenHandle,
} from '@/lib/utils';

interface AuditorTabProps {
  fhe: {
    activity: FheActivityState;
    decryptDelegatedValue: (handle: Hex, delegatorAddress: Address) => Promise<bigint>;
  };
  onTxRecorded: (tx: SessionTxEntry) => void;
}

const DEMO_DEPLOYER_CLIENT = '0x0A9d0F1fBB9dCDd71D87CFB9Ef6101F4280231Fb';

type AuditResult =
  | { status: 'decrypted'; amount: bigint }
  | { status: 'denied'; reason: string };

export function AuditorTab({ fhe, onTxRecorded }: AuditorTabProps) {
  const { address: auditorAddress, chainId, isConnected } = useAccount();
  const publicClient = usePublicClient({ chainId: BSC_TESTNET_CHAIN_ID });
  const acl = useAclDelegation(onTxRecorded);

  const [queryInput, setQueryInput] = useState('1');
  const [deals, setDeals] = useState<OnChainDeal[]>([]);
  const [delegationByClient, setDelegationByClient] = useState<
    Record<string, DelegationStatusInfo>
  >({});
  const [auditResults, setAuditResults] = useState<Record<string, AuditResult>>({});
  const [busyDealId, setBusyDealId] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const isWalletReady = isConnected && chainId === BSC_TESTNET_CHAIN_ID && Boolean(auditorAddress);

  const refreshDelegationStatuses = async (loadedDeals: OnChainDeal[]) => {
    if (!auditorAddress || loadedDeals.length === 0) return;
    const uniqueClients = Array.from(new Set(loadedDeals.map((d) => getAddress(d.client))));
    const entries = await Promise.all(
      uniqueClients.map(async (clientAddr) => {
        const status = await acl.queryDelegationStatus(clientAddr, auditorAddress);
        return [clientAddr, status] as const;
      }),
    );
    setDelegationByClient(Object.fromEntries(entries));
  };

  const handleLookup = async (e?: FormEvent, overrideQuery?: string) => {
    e?.preventDefault();
    if (!publicClient) return;
    const raw = (overrideQuery ?? queryInput).trim();
    setSearchError(null);
    setAuditResults({});
    setIsSearching(true);

    try {
      let loaded: OnChainDeal[] = [];
      if (isAddress(raw)) {
        const clientAddr = getAddress(raw);
        const ids = (await publicClient.readContract({
          address: CONTRACTS.SealEscrow,
          abi: ABIS.SealEscrow,
          functionName: 'getClientDealIds',
          args: [clientAddr],
        })) as bigint[];

        loaded = await Promise.all([...ids].reverse().map((id) => fetchSingleDeal(publicClient, id)));
        if (loaded.length === 0) {
          setSearchError(`No escrow deals found for client ${shortenAddress(clientAddr, 5)}.`);
        }
      } else if (/^\d+$/.test(raw) && BigInt(raw) > 0n) {
        const deal = await fetchSingleDeal(publicClient, BigInt(raw));
        loaded = [deal];
      } else {
        setSearchError('Enter a valid Client address (0x...) or positive Deal ID (e.g., 1).');
        setDeals([]);
        return;
      }

      setDeals(loaded);
      await refreshDelegationStatuses(loaded);
    } catch (err) {
      setDeals([]);
      setSearchError(extractErrorMessage(err));
    } finally {
      setIsSearching(false);
    }
  };

  const handleAuditorDecrypt = async (deal: OnChainDeal) => {
    const idKey = deal.id.toString();
    setBusyDealId(idKey);
    try {
      if (!isWalletReady || !auditorAddress) {
        throw new Error('Connect your Auditor wallet on BSC Testnet (Chain ID 97) first.');
      }

      const clientAddr = getAddress(deal.client);
      const status = await acl.queryDelegationStatus(clientAddr, auditorAddress);
      setDelegationByClient((prev) => ({ ...prev, [clientAddr]: status }));

      const handleAllowed = await acl.checkHandleDelegated(clientAddr, auditorAddress, deal.amount);
      if (!status.isActive || !handleAllowed) {
        const reason = status.isExpired
          ? `Delegation expired at ${formatTimestamp(status.expiryTimestamp)}.`
          : 'Zama ACL reports no active user decryption delegation for this Auditor wallet.';
        setAuditResults((prev) => ({ ...prev, [idKey]: { status: 'denied', reason } }));
        return;
      }

      const amount = await fhe.decryptDelegatedValue(deal.amount, clientAddr);
      setAuditResults((prev) => ({ ...prev, [idKey]: { status: 'decrypted', amount } }));
    } catch (err) {
      setAuditResults((prev) => ({
        ...prev,
        [idKey]: { status: 'denied', reason: extractErrorMessage(err) },
      }));
    } finally {
      setBusyDealId(null);
    }
  };

  return (
    <Card className="p-2">
      <div className="space-y-5 p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 font-serif text-xl font-medium leading-[1.15] tracking-[-0.02em] text-[var(--text-primary)]">
              <ShieldCheck className="size-4 stroke-[1.5] text-[var(--text-muted)]" />
              <span>Audit Lookup</span>
            </h3>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Decryption requires active Zama ACL delegation from the Client wallet.
            </p>
          </div>
          <Badge variant="secondary">Option A</Badge>
        </div>

        <form onSubmit={handleLookup} className="space-y-3">
          <div className="space-y-2">
            <Label htmlFor="auditor-query">Client Address (0x...) or Deal ID</Label>
            <Input
              id="auditor-query"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="1 or 0x0A9d0F..."
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Button type="submit" disabled={isSearching}>
              {isSearching ? (
                <Loader2 className="size-4 animate-spin stroke-[1.5]" />
              ) : (
                <Search className="size-4 stroke-[1.5]" />
              )}
              <span>Lookup Deals</span>
            </Button>
            <Button
              type="button"
              variant="secondary"
              className="border border-[#0066cc]/80 bg-[var(--surface-2)] text-[#0066cc] hover:bg-[#0066cc]/[0.06] dark:border-[#60a5fa]/70 dark:text-[#60a5fa] dark:hover:bg-[#60a5fa]/[0.1]"
              disabled={isSearching}
              onClick={() => {
                setQueryInput(DEMO_DEPLOYER_CLIENT);
                void handleLookup(undefined, DEMO_DEPLOYER_CLIENT);
              }}
            >
              <span>Load Demo Client</span>
            </Button>
          </div>
        </form>

        {!isWalletReady && (
          <div className="flex items-start gap-2 rounded-[8px] bg-[var(--status-warn-bg)] p-3.5 text-xs text-[var(--status-warn-text)]">
            <ShieldAlert className="mt-0.5 size-4 shrink-0 stroke-[1.5]" />
            <span>
              Metadata loads publicly. Connect your <strong>Auditor wallet (BSC 97)</strong> for
              delegated KMS decryption.
            </span>
          </div>
        )}

        {searchError && (
          <div className="rounded-[8px] bg-[var(--status-danger-bg)] p-3.5 text-xs text-[var(--status-danger-text)]">
            {searchError}
          </div>
        )}

        {deals.length > 0 && (
          <div className="space-y-2.5 pt-1">
            <p className="text-[11px] font-medium uppercase leading-none tracking-[0.08em] text-[var(--text-muted)]">
              Audit Ledger ({deals.length})
            </p>
            {deals.map((deal) => {
              const idKey = deal.id.toString();
              const clientAddr = getAddress(deal.client);
              const aclInfo = delegationByClient[clientAddr];
              const result = auditResults[idKey];
              const isBusy = busyDealId === idKey;

              return (
                <div
                  key={idKey}
                  className="sealescrow-tile space-y-3 rounded-[8px] bg-[var(--surface-2)] p-4"
                >
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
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
                        {aclInfo && (
                          <Badge
                            variant={
                              aclInfo.isActive
                                ? 'success'
                                : aclInfo.isExpired
                                  ? 'warning'
                                  : 'destructive'
                            }
                          >
                            <span>
                              {aclInfo.isActive
                                ? `ACL Active`
                                : aclInfo.isExpired
                                  ? 'ACL Expired'
                                  : 'No ACL'}
                            </span>
                          </Badge>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-[var(--text-secondary)]">
                        <code className="text-[var(--text-primary)]">
                          {shortenAddress(deal.client, 4)}
                        </code>
                        <code className="text-[var(--text-muted)]">
                          {shortenHandle(deal.amount)}
                        </code>
                      </div>
                    </div>

                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={!isWalletReady || isBusy || fhe.activity !== 'idle'}
                      onClick={() => void handleAuditorDecrypt(deal)}
                    >
                      {isBusy ? (
                        <Loader2 className="size-3.5 animate-spin stroke-[1.5]" />
                      ) : (
                        <Eye className="size-3.5 stroke-[1.5]" />
                      )}
                      <span>Decrypt</span>
                    </Button>
                  </div>

                  {result?.status === 'decrypted' && (
                    <motion.div
                      initial={{ opacity: 0, filter: 'blur(6px)', scale: 0.98 }}
                      animate={{ opacity: 1, filter: 'blur(0px)', scale: 1 }}
                      transition={TRANSITION_DECRYPT_REVEAL}
                      className="inline-flex h-8 w-fit items-center gap-2 rounded-full bg-[var(--surface-1)] px-3.5 text-xs font-medium text-[var(--text-primary)] shadow-thumb"
                    >
                      <CheckCircle2 className="size-4 shrink-0 stroke-[1.7] text-[#16a34a] dark:text-[#4ade80]" />
                      <span>
                        <strong>Approved:</strong>{' '}
                        <code className="font-mono font-semibold">
                          {formatUsdc(result.amount)} cUSDC
                        </code>
                      </span>
                    </motion.div>
                  )}

                  {result?.status === 'denied' && (
                    <motion.div
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={TRANSITION_DECRYPT_REVEAL}
                      className="flex items-start gap-2.5 rounded-[4px] bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-xs text-[var(--status-danger-text)]"
                    >
                      <ShieldX className="mt-0.5 size-4 shrink-0 stroke-[1.5]" />
                      <div>
                        <p className="font-semibold">Access Denied / Revoked</p>
                        <p className="mt-0.5 opacity-90">{result.reason}</p>
                      </div>
                    </motion.div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Card>
  );
}
