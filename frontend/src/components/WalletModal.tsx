import { useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ExternalLink, Loader2, Wallet, X } from 'lucide-react';
import { useAccount, useConnect, type Connector } from 'wagmi';
import { BSC_TESTNET_CHAIN_ID } from '@/config/contracts';
import {
  POPULAR_WALLETS,
  formatWalletError,
  getDappUrls,
  hasInjectedProvider,
  isMobileDevice,
  type PopularWalletInfo,
} from '@/lib/wallet';

interface WalletModalProps {
  open: boolean;
  onClose: () => void;
}

function WalletBrandBadge({ walletKey, name }: { walletKey: PopularWalletInfo['key']; name: string }) {
  return (
    <img
      src={`/wallets/${walletKey}.svg`}
      alt={name}
      width={36}
      height={36}
      className="h-9 w-9 shrink-0 rounded-xl object-cover ring-1 ring-black/5 dark:ring-white/10"
    />
  );
}

export function WalletModal({ open, onClose }: WalletModalProps) {
  const { isConnected } = useAccount();
  const { connect, connectors, isPending, error, reset, variables } = useConnect();

  useEffect(() => {
    if (open && isConnected) {
      onClose();
    }
  }, [open, isConnected, onClose]);

  useEffect(() => {
    if (!open) return;
    reset();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, reset]);

  const detectedConnectors = useMemo(() => {
    const eip6963 = connectors.filter((c) => c.id !== 'injected');
    if (eip6963.length > 0) return eip6963;
    if (hasInjectedProvider()) {
      return connectors.filter((c) => c.id === 'injected');
    }
    return [];
  }, [connectors]);

  const remainingPopularWallets = useMemo(() => {
    return POPULAR_WALLETS.filter(
      (wallet) =>
        !detectedConnectors.some(
          (c) => wallet.matchPattern.test(c.name) || wallet.matchPattern.test(c.id),
        ),
    );
  }, [detectedConnectors]);

  const mobile = isMobileDevice();
  const { fullUrl, hostPath } = getDappUrls();

  const handleSelectConnector = (connector: Connector) => {
    reset();
    connect({ connector, chainId: BSC_TESTNET_CHAIN_ID });
  };

  const handleOpenPopularWallet = (wallet: PopularWalletInfo) => {
    if (mobile && wallet.getMobileDeepLink) {
      window.location.href = wallet.getMobileDeepLink(fullUrl, hostPath);
      return;
    }
    window.open(wallet.downloadUrl, '_blank', 'noopener,noreferrer');
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="wallet-modal-title"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/45 backdrop-blur-[6px]"
          />

          {/* Modal Surface */}
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
            className="relative z-10 w-full max-w-[420px] overflow-hidden rounded-[24px] bg-[var(--surface-1)] p-5 shadow-card"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="wallet-modal-title"
                  className="font-serif text-[22px] font-medium leading-[1.15] tracking-[-0.02em] text-[var(--text-primary)]"
                >
                  Connect Wallet
                </h2>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  Choose any EVM wallet for BSC Testnet (Chain ID 97).
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close wallet dialog"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--surface-2)] text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-3)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]"
              >
                <X className="size-4 stroke-[1.75]" />
              </button>
            </div>

            {/* Body */}
            <div className="-mx-2 mt-4 max-h-[68vh] space-y-4 overflow-y-auto px-2 py-1.5">
              {/* Detected Wallets (EIP-6963 auto-discovery) */}
              {detectedConnectors.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--text-muted)]">
                    Detected in Browser
                  </p>
                  <div className="space-y-1.5">
                    {detectedConnectors.map((connector) => {
                      const isThisConnecting =
                        isPending &&
                        variables?.connector &&
                        typeof variables.connector !== 'function' &&
                        variables.connector.uid === connector.uid;

                      return (
                        <button
                          key={connector.uid}
                          type="button"
                          disabled={isPending}
                          onClick={() => handleSelectConnector(connector)}
                          className="sealescrow-tile flex w-full items-center justify-between gap-3 rounded-[14px] bg-[var(--surface-2)] px-3 py-2.5 text-left transition-[transform,background-color] duration-150 active:scale-[0.98] disabled:opacity-55 focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            {connector.icon ? (
                              <img
                                src={connector.icon}
                                alt=""
                                className="h-9 w-9 shrink-0 rounded-xl bg-[var(--surface-1)] object-contain p-1"
                              />
                            ) : (
                              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
                                <Wallet className="size-4 stroke-[1.75]" />
                              </span>
                            )}
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                                {connector.name === 'Injected' ? 'Browser Wallet' : connector.name}
                              </p>
                              <p className="text-[11px] text-[var(--text-muted)]">
                                Ready to connect
                              </p>
                            </div>
                          </div>
                          {isThisConnecting ? (
                            <Loader2 className="size-4 shrink-0 animate-spin text-[var(--accent-text)]" />
                          ) : (
                            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--surface-1)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] shadow-thumb">
                              <span className="h-1.5 w-1.5 rounded-full bg-[#16a34a] dark:bg-[#4ade80]" />
                              <span>Detected</span>
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Popular Wallets */}
              {remainingPopularWallets.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--text-muted)]">
                    {detectedConnectors.length > 0
                      ? 'Other Popular Wallets'
                      : mobile
                        ? 'Open in Wallet App'
                        : 'Popular Wallets'}
                  </p>
                  <div className="space-y-1.5">
                    {remainingPopularWallets.map((wallet) => (
                      <button
                        key={wallet.key}
                        type="button"
                        onClick={() => handleOpenPopularWallet(wallet)}
                        className="sealescrow-tile flex w-full items-center justify-between gap-3 rounded-[14px] bg-[var(--surface-2)] px-3 py-2.5 text-left transition-[transform,background-color] duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <WalletBrandBadge walletKey={wallet.key} name={wallet.name} />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                              {wallet.name}
                            </p>
                            <p className="truncate text-[11px] text-[var(--text-muted)]">
                              {wallet.tagline}
                            </p>
                          </div>
                        </div>
                        <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-[var(--text-secondary)]">
                          <span>{mobile && wallet.getMobileDeepLink ? 'Open' : 'Get'}</span>
                          <ExternalLink className="size-3 stroke-[1.75]" />
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Friendly Error Notice */}
              {error && (
                <div className="rounded-[12px] bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--status-danger-text)]">
                  {formatWalletError(error.message)}
                </div>
              )}
            </div>

            {/* Footer */}
            <p className="mt-4 text-center text-[11px] text-[var(--text-muted)]">
              Supports EIP-6963 browser extensions &amp; mobile wallet browsers.
            </p>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
