import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  Coins,
  ExternalLink,
  Eye,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Wallet,
  XCircle,
} from 'lucide-react';
import { getAddress, isAddress, zeroHash, type Hex } from 'viem';
import { useAccount, useSwitchChain } from 'wagmi';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { HoldToConfirmButton, ShieldSlashIcon } from '@/components/ui/HoldToConfirmButton';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { BSC_TESTNET_CHAIN_ID, CONTRACTS, explorerTxUrl } from '@/config/contracts';
import { useAclDelegation, type DelegationStatusInfo } from '@/hooks/useAclDelegation';
import { DEAL_STATUS_LABEL, useDealsByRole, useTokenHandles } from '@/hooks/useEscrowDeals';
import type { FheActivityState, SessionTxEntry } from '@/hooks/useFheEscrow';
import { SPRING_SETTLE, TRANSITION_DECRYPT_REVEAL, TRANSITION_PANEL } from '@/lib/motion';
import {
  extractErrorMessage,
  formatTimestamp,
  formatUsdc,
  parseUsdcInput,
  shortenAddress,
  shortenHandle,
} from '@/lib/utils';

interface ClientTabProps {
  fhe: {
    activity: FheActivityState;
    mintAndWrap: (amountRaw: bigint) => Promise<{ mintHash: Hex; approveHash: Hex; wrapHash: Hex }>;
    createAndFundDeal: (
      vendor: `0x${string}`,
      amountRaw: bigint,
      invoiceRef: string,
    ) => Promise<{ fundHash: Hex; encryptedHandle: Hex }>;
    releaseDeal: (dealId: bigint) => Promise<Hex>;
    cancelDeal: (dealId: bigint) => Promise<Hex>;
    decryptValue: (handle: Hex, contractAddress: `0x${string}`) => Promise<bigint>;
  };
  onTxRecorded: (tx: SessionTxEntry) => void;
  onOpenWalletModal: () => void;
}

function defaultExpiryLocalInput(hoursAhead = 24): string {
  const date = new Date(Date.now() + hoursAhead * 3600 * 1000);
  const offsetMs = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

function sanitizeDecimalAmount(raw: string): { value: string; warning: string | null } {
  if (raw === '') return { value: '', warning: null };
  let warning: string | null = null;
  let cleaned = raw;

  if (/[^0-9.]/.test(cleaned)) {
    warning = 'Numbers only (0-9 and decimal point).';
    cleaned = cleaned.replace(/[^0-9.]/g, '');
  }

  const parts = cleaned.split('.');
  if (parts.length > 2) {
    warning = 'Only one decimal point is allowed.';
    cleaned = `${parts[0]}.${parts.slice(1).join('')}`;
  }

  const [whole, frac] = cleaned.split('.');
  if (frac !== undefined && frac.length > 6) {
    warning = 'Maximum 6 decimal places for cUSDC.';
    cleaned = `${whole}.${frac.slice(0, 6)}`;
  }

  return { value: cleaned, warning };
}

export function ClientTab({ fhe, onTxRecorded, onOpenWalletModal }: ClientTabProps) {
  const { address, chainId, isConnected } = useAccount();
  const { switchChain, isPending: isSwitching } = useSwitchChain();
  const isReady = isConnected && chainId === BSC_TESTNET_CHAIN_ID;

  const ensureWalletReady = (): boolean => {
    if (!isConnected) {
      onOpenWalletModal();
      return false;
    }
    if (chainId !== BSC_TESTNET_CHAIN_ID) {
      switchChain({ chainId: BSC_TESTNET_CHAIN_ID });
      return false;
    }
    return true;
  };

  const { deals, isLoading: isLoadingDeals, refetch: refetchDeals } = useDealsByRole(
    'client',
    isReady ? address : undefined,
  );
  const {
    usdcBalance,
    cUsdcHandle,
    isLoading: isLoadingBal,
    refetch: refetchBal,
  } = useTokenHandles(isReady ? address : undefined);

  const acl = useAclDelegation(onTxRecorded);

  const [clientSection, setClientSection] = useState<'new' | 'deals' | 'treasury' | 'acl'>('new');
  const [wrapInput, setWrapInput] = useState('100');
  const [wrapInputAlert, setWrapInputAlert] = useState<string | null>(null);
  const [decryptedCBalance, setDecryptedCBalance] = useState<bigint | null>(null);
  const [wrapFeedback, setWrapFeedback] = useState<{ type: 'ok' | 'err'; text: string; tx?: Hex } | null>(
    null,
  );

  const [vendorInput, setVendorInput] = useState('');
  const [dealAmountInput, setDealAmountInput] = useState('25');
  const [dealAmountAlert, setDealAmountAlert] = useState<string | null>(null);
  const [invoiceRef, setInvoiceRef] = useState('');
  const [dealFeedback, setDealFeedback] = useState<{ type: 'ok' | 'err'; text: string; tx?: Hex } | null>(
    null,
  );
  const [lockOpen, setLockOpen] = useState(false);
  const lockTimerRef = useRef<number | null>(null);
  const dealAlertTimerRef = useRef<number | null>(null);
  const wrapAlertTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (lockTimerRef.current !== null) window.clearTimeout(lockTimerRef.current);
      if (dealAlertTimerRef.current !== null) window.clearTimeout(dealAlertTimerRef.current);
      if (wrapAlertTimerRef.current !== null) window.clearTimeout(wrapAlertTimerRef.current);
    };
  }, []);

  const handleDealAmountChange = (raw: string) => {
    const { value, warning } = sanitizeDecimalAmount(raw);
    setDealAmountInput(value);
    if (dealAlertTimerRef.current !== null) {
      window.clearTimeout(dealAlertTimerRef.current);
      dealAlertTimerRef.current = null;
    }
    setDealAmountAlert(warning);
    if (warning) {
      dealAlertTimerRef.current = window.setTimeout(() => {
        setDealAmountAlert(null);
        dealAlertTimerRef.current = null;
      }, 3500);
    }
  };

  const handleWrapAmountChange = (raw: string) => {
    const { value, warning } = sanitizeDecimalAmount(raw);
    setWrapInput(value);
    if (wrapAlertTimerRef.current !== null) {
      window.clearTimeout(wrapAlertTimerRef.current);
      wrapAlertTimerRef.current = null;
    }
    setWrapInputAlert(warning);
    if (warning) {
      wrapAlertTimerRef.current = window.setTimeout(() => {
        setWrapInputAlert(null);
        wrapAlertTimerRef.current = null;
      }, 3500);
    }
  };

  const triggerLockUnlock = () => {
    if (lockTimerRef.current !== null) window.clearTimeout(lockTimerRef.current);
    setLockOpen(true);
    lockTimerRef.current = window.setTimeout(() => {
      setLockOpen(false);
      lockTimerRef.current = null;
    }, 950);
  };

  const [decryptedDeals, setDecryptedDeals] = useState<Record<string, bigint>>({});
  const [busyDealId, setBusyDealId] = useState<string | null>(null);
  const [listFeedback, setListFeedback] = useState<{ type: 'ok' | 'err'; text: string; tx?: Hex } | null>(
    null,
  );

  const [auditorInput, setAuditorInput] = useState('');
  const [expiryInput, setExpiryInput] = useState(() => defaultExpiryLocalInput(24));
  const [aclStatus, setAclStatus] = useState<DelegationStatusInfo | null>(null);
  const [aclFeedback, setAclFeedback] = useState<{ type: 'ok' | 'err'; text: string; tx?: Hex } | null>(
    null,
  );
  const [delegateSuccessTick, setDelegateSuccessTick] = useState(0);
  const [aclCheckTick, setAclCheckTick] = useState(0);

  const handleMintAndWrap = async () => {
    setWrapFeedback(null);
    if (!ensureWalletReady()) return;
    const parsed = parseUsdcInput(wrapInput);
    if (!parsed) {
      setWrapFeedback({ type: 'err', text: 'Enter a valid positive amount (e.g., 100).' });
      return;
    }
    try {
      const { wrapHash } = await fhe.mintAndWrap(parsed);
      setDecryptedCBalance(null);
      await refetchBal();
      setWrapFeedback({
        type: 'ok',
        text: `Minted and wrapped ${formatUsdc(parsed)} cUSDCMock.`,
        tx: wrapHash,
      });
    } catch (err) {
      setWrapFeedback({ type: 'err', text: extractErrorMessage(err) });
    }
  };

  const handleDecryptBalance = async () => {
    setWrapFeedback(null);
    if (!ensureWalletReady()) return;
    if (cUsdcHandle === zeroHash) {
      setDecryptedCBalance(0n);
      return;
    }
    try {
      const clear = await fhe.decryptValue(cUsdcHandle, CONTRACTS.cUSDCMock);
      setDecryptedCBalance(clear);
    } catch (err) {
      setWrapFeedback({ type: 'err', text: extractErrorMessage(err) });
    }
  };

  const handleFundDeal = async (e: FormEvent) => {
    e.preventDefault();
    setDealFeedback(null);
    if (!ensureWalletReady()) return;

    if (!isAddress(vendorInput.trim())) {
      setDealFeedback({ type: 'err', text: 'Enter a valid Vendor wallet address (0x...).' });
      return;
    }
    const vendor = getAddress(vendorInput.trim());
    if (address && vendor.toLowerCase() === address.toLowerCase()) {
      setDealFeedback({ type: 'err', text: 'Vendor address cannot match your Client wallet.' });
      return;
    }
    const parsed = parseUsdcInput(dealAmountInput);
    if (!parsed) {
      setDealFeedback({ type: 'err', text: 'Enter a valid positive cUSDC amount (max 6 decimals).' });
      return;
    }

    try {
      const { fundHash } = await fhe.createAndFundDeal(vendor, parsed, invoiceRef);
      setDecryptedCBalance(null);
      await Promise.all([refetchDeals(), refetchBal()]);
      setVendorInput('');
      setInvoiceRef('');
      setDealFeedback({
        type: 'ok',
        text: 'Deal funded in 1 encrypted transaction. Amount stays sealed on BscScan.',
        tx: fundHash,
      });
    } catch (err) {
      setDealFeedback({ type: 'err', text: extractErrorMessage(err) });
    }
  };

  const handleDecryptDeal = async (dealId: bigint, handle: Hex) => {
    const key = dealId.toString();
    setBusyDealId(key);
    setListFeedback(null);
    try {
      const clear = await fhe.decryptValue(handle, CONTRACTS.SealEscrow);
      setDecryptedDeals((prev) => ({ ...prev, [key]: clear }));
    } catch (err) {
      setListFeedback({ type: 'err', text: extractErrorMessage(err) });
    } finally {
      setBusyDealId(null);
    }
  };

  const handleRelease = async (dealId: bigint) => {
    const key = dealId.toString();
    setBusyDealId(key);
    setListFeedback(null);
    try {
      const hash = await fhe.releaseDeal(dealId);
      await refetchDeals();
      setListFeedback({ type: 'ok', text: `Deal #${key} released to Vendor.`, tx: hash });
    } catch (err) {
      setListFeedback({ type: 'err', text: extractErrorMessage(err) });
    } finally {
      setBusyDealId(null);
    }
  };

  const handleCancel = async (dealId: bigint) => {
    const key = dealId.toString();
    setBusyDealId(key);
    setListFeedback(null);
    try {
      const hash = await fhe.cancelDeal(dealId);
      setDecryptedCBalance(null);
      await Promise.all([refetchDeals(), refetchBal()]);
      setListFeedback({ type: 'ok', text: `Deal #${key} cancelled and refunded.`, tx: hash });
    } catch (err) {
      setListFeedback({ type: 'err', text: extractErrorMessage(err) });
    } finally {
      setBusyDealId(null);
    }
  };

  const handleCheckAclStatus = async () => {
    setAclFeedback(null);
    if (!ensureWalletReady()) return;
    if (!address || !isAddress(auditorInput.trim())) {
      setAclFeedback({ type: 'err', text: 'Enter a valid Auditor address to check ACL status.' });
      return;
    }
    try {
      const status = await acl.queryDelegationStatus(address, getAddress(auditorInput.trim()));
      setAclStatus(status);
    } catch (err) {
      setAclFeedback({ type: 'err', text: extractErrorMessage(err) });
    }
  };

  const handleGrantDelegation = async () => {
    setAclFeedback(null);
    if (!ensureWalletReady()) return;
    const ms = Date.parse(expiryInput);
    if (Number.isNaN(ms)) {
      setAclFeedback({ type: 'err', text: 'Select a valid future expiration date and time.' });
      return;
    }
    const expiryUnixSec = BigInt(Math.floor(ms / 1000));
    try {
      const hash = await acl.grantAuditorAccess(auditorInput, expiryUnixSec);
      if (address && isAddress(auditorInput.trim())) {
        const status = await acl.queryDelegationStatus(address, getAddress(auditorInput.trim()));
        setAclStatus(status);
      }
      setDelegateSuccessTick((n) => n + 1);
      setAclFeedback({
        type: 'ok',
        text: 'Auditor read access delegated directly on Zama ACL.',
        tx: hash,
      });
    } catch (err) {
      setAclFeedback({ type: 'err', text: extractErrorMessage(err) });
    }
  };

  const handleRevokeDelegation = async () => {
    setAclFeedback(null);
    if (!ensureWalletReady()) return;
    try {
      const hash = await acl.revokeAuditorAccess(auditorInput);
      if (address && isAddress(auditorInput.trim())) {
        const status = await acl.queryDelegationStatus(address, getAddress(auditorInput.trim()));
        setAclStatus(status);
      }
      setAclFeedback({
        type: 'ok',
        text: 'Auditor delegation revoked on Zama ACL.',
        tx: hash,
      });
    } catch (err) {
      setAclFeedback({ type: 'err', text: extractErrorMessage(err) });
    }
  };

  const CLIENT_SECTIONS: { id: 'new' | 'deals' | 'treasury' | 'acl'; label: string }[] = [
    { id: 'new', label: 'New Deal' },
    { id: 'deals', label: `Deals (${deals.length})` },
    { id: 'treasury', label: 'Treasury' },
    { id: 'acl', label: 'ACL' },
  ];

  return (
    <Card className="p-2">
      {/* Full-Pill Segmented Bar (1:1 visual sibling to navbar role pill) */}
      <div className="p-2 pb-0">
        <div
          role="tablist"
          aria-label="Client actions"
          className="relative grid h-[40px] grid-cols-4 gap-1 rounded-full bg-[var(--surface-2)] p-[4px]"
        >
          {CLIENT_SECTIONS.map((sec) => {
            const isActive = clientSection === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setClientSection(sec.id)}
                className={`relative z-10 inline-flex h-[32px] min-w-0 items-center justify-center whitespace-nowrap rounded-full px-1.5 text-[11px] font-medium transition-[color,box-shadow] duration-150 focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)] sm:px-2 sm:text-xs ${
                  isActive
                    ? 'text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="sealescrow-client-subtab"
                    transition={SPRING_SETTLE}
                    className="absolute inset-0 -z-10 rounded-full bg-[var(--surface-1)] shadow-thumb"
                  />
                )}
                <span>{sec.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={clientSection}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={TRANSITION_PANEL}
          className="p-4 pt-5"
        >
          {clientSection === 'new' && (
            <form onSubmit={handleFundDeal} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="vendor-addr">Vendor Wallet Address</Label>
                <Input
                  id="vendor-addr"
                  value={vendorInput}
                  onChange={(e) => setVendorInput(e.target.value)}
                  placeholder="0x..."
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="deal-amount">Amount (cUSDC)</Label>
                  <Input
                    id="deal-amount"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    spellCheck={false}
                    value={dealAmountInput}
                    onChange={(e) => handleDealAmountChange(e.target.value)}
                    placeholder="25"
                  />
                  {dealAmountAlert && (
                    <p
                      role="alert"
                      className="rounded-[6px] bg-[var(--status-danger-bg)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--status-danger-text)]"
                    >
                      {dealAmountAlert}
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="invoice-ref">Invoice Memo (Optional)</Label>
                  <Input
                    id="invoice-ref"
                    value={invoiceRef}
                    onChange={(e) => setInvoiceRef(e.target.value)}
                    placeholder="INV-2026-001"
                  />
                </div>
              </div>

              <Button
                type="submit"
                size="lg"
                className={`sealescrow-lock-btn group w-full ${lockOpen ? 'sealescrow-lock-open' : ''}`}
                onClick={triggerLockUnlock}
                disabled={fhe.activity !== 'idle' || isSwitching}
              >
                {['encrypting', 'submitting'].includes(fhe.activity) || isSwitching ? (
                  <Loader2 className="size-4 animate-spin stroke-[1.5]" />
                ) : !isConnected ? (
                  <Wallet className="size-4 stroke-[1.6]" />
                ) : (
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="size-4 overflow-visible"
                    aria-hidden="true"
                  >
                    <path className="sealescrow-lock-shackle" d="M7 11V7a5 5 0 0 1 10 0v4" />
                    <rect className="sealescrow-lock-body" width="18" height="11" x="3" y="11" rx="2" ry="2" />
                  </svg>
                )}
                <span>
                  {!isConnected
                    ? 'Connect Wallet to Encrypt & Fund'
                    : chainId !== BSC_TESTNET_CHAIN_ID
                      ? 'Switch to BSC Testnet (97)'
                      : fhe.activity === 'encrypting'
                        ? 'Encrypting with Zama FHE...'
                        : fhe.activity === 'submitting'
                          ? 'Confirming 1-Tx Callback...'
                          : 'Encrypt & Fund Escrow Deal'}
                </span>
              </Button>

              {dealFeedback && (
                <div
                  className={`break-words rounded-[8px] px-4 py-3 text-xs [overflow-wrap:anywhere] ${
                    dealFeedback.type === 'ok'
                      ? 'bg-[var(--status-ok-bg)] text-[var(--status-ok-text)]'
                      : 'bg-[var(--status-danger-bg)] text-[var(--status-danger-text)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span>{dealFeedback.text}</span>
                    {dealFeedback.tx && (
                      <a
                        href={explorerTxUrl(dealFeedback.tx)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex shrink-0 items-center gap-1 underline"
                      >
                        <span>BscScan</span>
                        <ExternalLink className="size-3 stroke-[1.5]" />
                      </a>
                    )}
                  </div>
                </div>
              )}
            </form>
          )}

          {clientSection === 'deals' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--text-muted)]">
                  On-Chain Deals ({deals.length})
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void refetchDeals()}
                  disabled={isLoadingDeals}
                >
                  <RefreshCw className={`size-3.5 stroke-[1.5] ${isLoadingDeals ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </Button>
              </div>

              {listFeedback && (
                <div
                  className={`break-words rounded-[8px] px-4 py-3 text-xs [overflow-wrap:anywhere] ${
                    listFeedback.type === 'ok'
                      ? 'bg-[var(--status-ok-bg)] text-[var(--status-ok-text)]'
                      : 'bg-[var(--status-danger-bg)] text-[var(--status-danger-text)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span>{listFeedback.text}</span>
                    {listFeedback.tx && (
                      <a
                        href={explorerTxUrl(listFeedback.tx)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex shrink-0 items-center gap-1 underline"
                      >
                        <span>BscScan</span>
                        <ExternalLink className="size-3 stroke-[1.5]" />
                      </a>
                    )}
                  </div>
                </div>
              )}

              {!isConnected ? (
                <div className="flex min-h-[140px] flex-col items-center justify-center gap-3 rounded-[8px] bg-[var(--surface-2)] px-6 py-8 text-center">
                  <p className="text-sm text-[var(--text-secondary)]">
                    Connect your wallet to load and manage your encrypted deals.
                  </p>
                  <Button size="sm" onClick={onOpenWalletModal}>
                    <Wallet className="size-3.5 stroke-[1.6]" />
                    <span>Connect Wallet</span>
                  </Button>
                </div>
              ) : isLoadingDeals ? (
                <div className="flex min-h-[140px] items-center justify-center gap-2 rounded-[8px] bg-[var(--surface-2)] py-10 text-sm text-[var(--text-secondary)]">
                  <Loader2 className="size-4 animate-spin stroke-[1.5]" />
                  <span>Loading deals...</span>
                </div>
              ) : deals.length === 0 ? (
                <div className="flex min-h-[140px] items-center justify-center rounded-[8px] bg-[var(--surface-2)] px-6 py-10 text-center text-sm text-[var(--text-secondary)]">
                  No deals funded yet. Switch to New Deal to create your first escrow.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {deals.map((deal) => {
                    const idKey = deal.id.toString();
                    const decrypted = decryptedDeals[idKey];
                    const isDealBusy = busyDealId === idKey;

                    return (
                      <div
                        key={idKey}
                        className="sealescrow-tile flex flex-col justify-between gap-3 rounded-[8px] bg-[var(--surface-2)] p-4 sm:flex-row sm:items-center"
                      >
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-sm font-semibold text-[var(--text-primary)]">
                              #{idKey}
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
                          <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-[var(--text-secondary)] [overflow-wrap:anywhere]">
                            <code className="text-[var(--text-primary)]">
                              {shortenAddress(deal.vendor, 4)}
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

                        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                          <Button
                            size="sm"
                            variant="secondary"
                            className="sealescrow-deal-btn"
                            disabled={isDealBusy || fhe.activity !== 'idle'}
                            onClick={() => void handleDecryptDeal(deal.id, deal.amount)}
                          >
                            {isDealBusy && fhe.activity === 'decrypting' ? (
                              <Loader2 className="size-3.5 animate-spin stroke-[1.5]" />
                            ) : (
                              <Eye className="size-3.5 stroke-[1.5]" />
                            )}
                            <span>Decrypt</span>
                          </Button>
                          {deal.status === 0 && (
                            <>
                              <Button
                                size="sm"
                                variant="secondary"
                                className="sealescrow-deal-btn"
                                disabled={isDealBusy || fhe.activity !== 'idle'}
                                onClick={() => void handleRelease(deal.id)}
                              >
                                <CheckCircle2 className="size-3.5 stroke-[1.6] text-[#16a34a] dark:text-[#4ade80]" />
                                <span>Release</span>
                              </Button>
                              <Button
                                size="sm"
                                variant="secondary"
                                className="sealescrow-deal-btn"
                                disabled={isDealBusy || fhe.activity !== 'idle'}
                                onClick={() => void handleCancel(deal.id)}
                              >
                                <XCircle className="size-3.5 stroke-[1.6] text-[#dc2626] dark:text-[#f87171]" />
                                <span>Cancel</span>
                              </Button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {clientSection === 'treasury' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-[8px] bg-[var(--surface-2)] p-4">
                  <p className="text-[11px] font-medium uppercase leading-none tracking-[0.08em] text-[var(--text-muted)]">
                    Public USDCMock
                  </p>
                  <p className="mt-2 flex min-h-[28px] items-center font-mono text-lg font-bold leading-[1.1] tracking-[-0.03em] text-[var(--text-primary)]">
                    {formatUsdc(usdcBalance)}
                  </p>
                </div>
                <div className="min-w-0 rounded-[8px] bg-[var(--surface-2)] p-4">
                  <p className="text-[11px] font-medium uppercase leading-none tracking-[0.08em] text-[var(--text-muted)]">
                    Encrypted cUSDC
                  </p>
                  {decryptedCBalance !== null ? (
                    <motion.p
                      initial={{ opacity: 0, filter: 'blur(6px)' }}
                      animate={{ opacity: 1, filter: 'blur(0px)' }}
                      transition={TRANSITION_DECRYPT_REVEAL}
                      className="mt-2 flex min-h-[28px] items-center font-mono text-lg font-bold leading-[1.1] tracking-[-0.03em] text-[var(--status-ok-text)]"
                    >
                      {formatUsdc(decryptedCBalance)}
                    </motion.p>
                  ) : (
                    <p className="mt-2 flex min-h-[28px] items-center truncate font-mono text-xs text-[var(--text-secondary)]">
                      {cUsdcHandle === zeroHash ? '0.00' : shortenHandle(cUsdcHandle)}
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="wrap-amount">Mint &amp; Wrap Amount (cUSDC)</Label>
                <Input
                  id="wrap-amount"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  spellCheck={false}
                  value={wrapInput}
                  onChange={(e) => handleWrapAmountChange(e.target.value)}
                  placeholder="100"
                />
                {wrapInputAlert && (
                  <p
                    role="alert"
                    className="rounded-[6px] bg-[var(--status-danger-bg)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--status-danger-text)]"
                  >
                    {wrapInputAlert}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Button
                  variant="secondary"
                  onClick={handleMintAndWrap}
                  disabled={fhe.activity !== 'idle'}
                >
                  {['minting', 'approving', 'wrapping'].includes(fhe.activity) ? (
                    <Loader2 className="size-4 animate-spin stroke-[1.5]" />
                  ) : (
                    <Coins className="size-4 stroke-[1.5]" />
                  )}
                  <span>Mint &amp; Wrap</span>
                </Button>
                <Button
                  variant="secondary"
                  onClick={handleDecryptBalance}
                  disabled={fhe.activity !== 'idle'}
                >
                  {fhe.activity === 'decrypting' ? (
                    <Loader2 className="size-4 animate-spin stroke-[1.5]" />
                  ) : (
                    <Eye className="size-4 stroke-[1.5]" />
                  )}
                  <span>Unmask</span>
                </Button>
              </div>

              <Button
                variant="secondary"
                size="sm"
                className="w-full"
                onClick={() => {
                  setDecryptedCBalance(null);
                  void refetchBal();
                }}
                disabled={isLoadingBal}
              >
                <RefreshCw className={`size-3.5 stroke-[1.5] ${isLoadingBal ? 'animate-spin' : ''}`} />
                <span>Sync Balances</span>
              </Button>

              {wrapFeedback && (
                <div
                  className={`rounded-[8px] px-4 py-3 text-xs ${
                    wrapFeedback.type === 'ok'
                      ? 'bg-[var(--status-ok-bg)] text-[var(--status-ok-text)]'
                      : 'bg-[var(--status-danger-bg)] text-[var(--status-danger-text)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span>{wrapFeedback.text}</span>
                    {wrapFeedback.tx && (
                      <a
                        href={explorerTxUrl(wrapFeedback.tx)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex shrink-0 items-center gap-1 underline"
                      >
                        <span>BscScan</span>
                        <ExternalLink className="size-3 stroke-[1.5]" />
                      </a>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {clientSection === 'acl' && (
            <div className="space-y-4">
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                Option A: direct EOA delegation to Zama ACL (
                <code className="text-[var(--text-primary)]">{shortenAddress(CONTRACTS.ACL, 4)}</code>
                ). Revocable and time-bounded.
              </p>

              <div className="space-y-2">
                <Label htmlFor="auditor-addr">Auditor Wallet Address</Label>
                <Input
                  id="auditor-addr"
                  value={auditorInput}
                  onChange={(e) => {
                    setAuditorInput(e.target.value);
                    setAclStatus(null);
                  }}
                  placeholder="0x..."
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="acl-expiry">Expiration</Label>
                  <div className="flex gap-1.5">
                    {[
                      { label: '+1h', hrs: 1 },
                      { label: '+24h', hrs: 24 },
                      { label: '+7d', hrs: 168 },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => setExpiryInput(defaultExpiryLocalInput(preset.hrs))}
                        className="rounded-[4px] bg-[var(--surface-2)] px-2 py-1 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-3)] hover:text-[var(--text-primary)] active:scale-[0.97]"
                      >
                        <span>{preset.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex h-11 w-full items-center justify-start rounded-[8px] bg-[var(--surface-2)] px-3 transition-[background-color,box-shadow] duration-150 focus-within:bg-[var(--surface-3)] focus-within:shadow-[var(--focus-ring)]">
                  <input
                    id="acl-expiry"
                    type="datetime-local"
                    value={expiryInput}
                    onChange={(e) => setExpiryInput(e.target.value)}
                    className="w-auto min-w-0 bg-transparent text-sm text-[var(--text-primary)] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Button
                  variant="secondary"
                  onClick={() => void handleGrantDelegation()}
                  disabled={acl.isPending}
                >
                  {acl.isPending ? (
                    <Loader2 className="size-4 animate-spin stroke-[1.5]" />
                  ) : (
                    <svg
                      key={delegateSuccessTick}
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className={`size-4 text-[#16a34a] dark:text-[#4ade80] ${
                        delegateSuccessTick > 0 ? 'sealescrow-shield-pop' : ''
                      }`}
                      aria-hidden="true"
                    >
                      <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
                      <path
                        d="m9 12 2 2 4-4"
                        className={delegateSuccessTick > 0 ? 'sealescrow-check-draw' : ''}
                      />
                    </svg>
                  )}
                  <span>Delegate</span>
                </Button>
                <HoldToConfirmButton
                  onConfirm={handleRevokeDelegation}
                  disabled={acl.isPending}
                  holdMs={1500}
                  holdingLabel="Keep holding..."
                  icon={<ShieldSlashIcon />}
                  title="Hold 1.5s to revoke auditor ACL access"
                >
                  Revoke
                </HoldToConfirmButton>
              </div>

              <Button
                variant="secondary"
                className="group w-full"
                onClick={() => {
                  setAclCheckTick((n) => n + 1);
                  void handleCheckAclStatus();
                }}
                disabled={acl.isPending}
              >
                <ShieldAlert
                  key={aclCheckTick}
                  className={`size-4 stroke-[1.6] text-[#dc2626] dark:text-[#f87171] sealescrow-alert-hover ${
                    aclCheckTick > 0 ? 'sealescrow-alert-shake' : ''
                  }`}
                />
                <span>Check On-Chain ACL Status</span>
              </Button>

              {aclStatus && (
                <div className="rounded-[8px] bg-[var(--surface-2)] p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge
                      variant={
                        aclStatus.isActive
                          ? 'success'
                          : aclStatus.isExpired
                            ? 'warning'
                            : 'destructive'
                      }
                    >
                      <span>
                        {aclStatus.isActive
                          ? 'Active'
                          : aclStatus.isExpired
                            ? 'Expired'
                            : 'Revoked / None'}
                      </span>
                    </Badge>
                    <span className="text-[var(--text-secondary)]">
                      {aclStatus.expiryTimestamp > 0n
                        ? formatTimestamp(aclStatus.expiryTimestamp)
                        : 'No delegation set'}
                    </span>
                  </div>
                </div>
              )}

              {aclFeedback && (
                <div
                  className={`rounded-[8px] px-4 py-3 text-xs ${
                    aclFeedback.type === 'ok'
                      ? 'bg-[var(--status-ok-bg)] text-[var(--status-ok-text)]'
                      : 'bg-[var(--status-danger-bg)] text-[var(--status-danger-text)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span>{aclFeedback.text}</span>
                    {aclFeedback.tx && (
                      <a
                        href={explorerTxUrl(aclFeedback.tx)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex shrink-0 items-center gap-1 underline"
                      >
                        <span>BscScan</span>
                        <ExternalLink className="size-3 stroke-[1.5]" />
                      </a>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </Card>
  );
}
