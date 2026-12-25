import { useEffect, useState, type MouseEvent } from 'react';
import { flushSync } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Briefcase,
  Inbox,
  Loader2,
  LogOut,
  Moon,
  ShieldCheck,
  Sun,
  Wallet,
} from 'lucide-react';
import { useAccount, useConnect, useDisconnect, useSwitchChain } from 'wagmi';
import { Button } from '@/components/ui/button';
import { BSC_TESTNET_CHAIN_ID } from '@/config/contracts';
import type { FheActivityState } from '@/hooks/useFheEscrow';
import { SPRING_FLUID_BOUNCY } from '@/lib/motion';
import { shortenAddress } from '@/lib/utils';
import { formatWalletError } from '@/lib/wallet';

export type RoleTab = 'client' | 'vendor' | 'auditor';

const ROLE_TABS: { id: RoleTab; label: string; icon: typeof Briefcase }[] = [
  { id: 'client', label: 'Client', icon: Briefcase },
  { id: 'vendor', label: 'Vendor', icon: Inbox },
  { id: 'auditor', label: 'Auditor', icon: ShieldCheck },
];

interface HeaderBarProps {
  activeTab: RoleTab;
  onTabChange: (tab: RoleTab) => void;
  fheActivity: FheActivityState;
  sdkReady: boolean;
  onOpenWalletModal: () => void;
}

const ACTIVITY_LABELS: Record<FheActivityState, string> = {
  idle: '97',
  minting: 'Minting...',
  approving: 'Approving...',
  wrapping: 'Wrapping...',
  encrypting: 'Encrypting...',
  submitting: 'Confirming...',
  decrypting: 'Decrypting...',
  delegating: 'Delegating...',
  revoking: 'Revoking...',
};

export function HeaderBar({
  activeTab,
  onTabChange,
  fheActivity,
  sdkReady,
  onOpenWalletModal,
}: HeaderBarProps) {
  const { address, chainId, isConnected } = useAccount();
  const { isPending: isConnecting } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain, isPending: isSwitching, error: switchError } = useSwitchChain();
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    if (typeof window === 'undefined') return 'dark';
    return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0e0e11' : '#efefef');
    try {
      localStorage.setItem('sealescrow-theme', theme);
    } catch {
      // Ignore storage errors in restricted environments
    }
  }, [theme]);

  const toggleTheme = (e: MouseEvent<HTMLButtonElement>) => {
    const next: 'dark' | 'light' = theme === 'dark' ? 'light' : 'dark';
    const supportsViewTransition =
      typeof document !== 'undefined' &&
      'startViewTransition' in document &&
      typeof document.startViewTransition === 'function';
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!supportsViewTransition || prefersReducedMotion) {
      setTheme(next);
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y),
    );

    const transition = document.startViewTransition(() => {
      flushSync(() => {
        setTheme(next);
      });
      document.documentElement.classList.toggle('dark', next === 'dark');
    });

    void transition.ready.then(() => {
      document.documentElement.animate(
        {
          clipPath: [
            `circle(0px at ${x}px ${y}px)`,
            `circle(${endRadius}px at ${x}px ${y}px)`,
          ],
          filter: ['blur(10px)', 'blur(0px)'],
        },
        {
          duration: 780,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          pseudoElement: '::view-transition-new(root)',
        },
      );
    });
  };

  const isWrongNetwork = isConnected && chainId !== BSC_TESTNET_CHAIN_ID;
  const isBusy = fheActivity !== 'idle';

  const handleConnect = () => {
    onOpenWalletModal();
  };

  const statusKey = !isConnected
    ? 'standby'
    : isWrongNetwork
      ? 'wrong-network'
      : isBusy
        ? fheActivity
        : sdkReady
          ? 'ready'
          : 'init';

  const statusTitle = !isConnected
    ? 'Connect wallet to initialize Zama FHE'
    : isWrongNetwork
      ? `Wrong network (${chainId}) — switch to BSC Testnet (97)`
      : isBusy
        ? ACTIVITY_LABELS[fheActivity]
        : sdkReady
          ? 'Zama FHE Ready on BSC Testnet (97)'
          : 'Initializing Zama FHE SDK...';

  return (
    <>
      <div className="h-[46px] shrink-0" aria-hidden="true" />
      <div className="pointer-events-none fixed inset-x-0 top-4 z-30 flex flex-col items-center gap-2 px-2 sm:px-4">
        {/* Symmetrical 3-zone Floating Capsule: Shield logo always visible on left, Role Tabs centered on desktop, Theme+Wallet right.
            Outer h-[46px] p-[6px] (R=23px) => all inner controls uniformly h-[34px] rounded-full (concentric). */}
        <header className="pointer-events-auto sealescrow-float-pill flex h-[46px] w-full max-w-[680px] items-center justify-between gap-1 rounded-full p-[6px] shadow-pill sm:grid sm:grid-cols-[1fr_auto_1fr] sm:gap-2">
        {/* Zone 1 (Left): Brand — logo ALWAYS visible (never collapses to 0px) */}
        <div className="flex shrink-0 items-center justify-self-start gap-2 sm:min-w-0">
          <div className="flex h-[34px] w-[34px] shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--surface-2)] text-[var(--text-primary)]">
            <svg
              viewBox="0 0 34 34"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-full w-full"
              aria-hidden="true"
            >
              <path d="M19.2 34.5C15.2 32.8 11.4 30.2 10.1 25.8C9.2 22.8 10.1 20.6 12.2 20.4C13.5 20.3 14.5 21.1 15.6 21.8C18.2 22.9 21.2 21.8 21.9 19.3C22.6 16.9 20.8 15.1 17.5 14.3C14.1 13.5 12.3 11.8 12.8 9.2C13.3 6.7 15.7 5.3 18.2 5.9C19.8 6.3 20.9 7.3 21.3 8.8C21.8 10.4 23.2 10.5 24.4 9.1C25.9 7.2 26.8 3.6 27.1 -0.5" />
            </svg>
          </div>
          <span className="hidden truncate font-serif text-[16px] font-medium tracking-[-0.015em] text-[var(--text-primary)] md:inline">
            SealEscrow
          </span>
        </div>

        {/* Zone 2 (Center): Role Segmented Pill — mathematically centered */}
        <nav
          role="tablist"
          aria-label="Workspace role"
          className="relative inline-flex h-[34px] shrink-0 items-center justify-self-center rounded-full bg-[var(--surface-2)] p-[3px]"
        >
          {ROLE_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onTabChange(tab.id)}
                className={`relative z-10 inline-flex h-[28px] items-center justify-center whitespace-nowrap rounded-full px-2 text-[11px] font-medium transition-[color,box-shadow] duration-150 focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)] min-[380px]:text-xs sm:px-3 ${isActive
                    ? 'text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="sealescrow-role-pill"
                    transition={SPRING_FLUID_BOUNCY}
                    className="absolute inset-0 -z-10 rounded-full bg-[var(--surface-1)] shadow-thumb"
                  />
                )}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Zone 3 (Right): Theme Toggle + Wallet (status dot integrated cleanly) */}
        <div className="flex shrink-0 items-center justify-self-end gap-1 sm:gap-1.5">
          {/* Theme Toggle (Dark / Light) */}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-[34px] w-[34px] shrink-0 overflow-hidden rounded-full bg-[var(--surface-2)] hover:bg-[var(--surface-3)]"
            onClick={toggleTheme}
            title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={theme}
                initial={{ opacity: 0, scale: 0.72, filter: 'blur(2px)' }}
                animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                exit={{ opacity: 0, scale: 0.72, filter: 'blur(2px)' }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="flex items-center justify-center"
              >
                {theme === 'dark' ? (
                  <Sun className="size-3.5 stroke-[1.75] text-[var(--text-secondary)]" />
                ) : (
                  <Moon className="size-3.5 stroke-[1.75] text-[var(--text-secondary)]" />
                )}
              </motion.span>
            </AnimatePresence>
          </Button>

          {/* Wallet Control with integrated live FHE status indicator */}
          {!isConnected ? (
            <Button
              size="sm"
              onClick={handleConnect}
              disabled={isConnecting}
              className="h-[34px] shrink-0 gap-1 rounded-full px-2 text-xs sm:gap-2 sm:px-3.5"
            >
              {isConnecting ? (
                <Loader2 className="size-3.5 animate-spin stroke-[1.75]" />
              ) : (
                <Wallet className="size-3.5 stroke-[1.75]" />
              )}
              <span>{isConnecting ? '...' : 'Connect'}</span>
            </Button>
          ) : isWrongNetwork ? (
            <Button
              size="sm"
              variant="destructive"
              className="h-[34px] shrink-0 rounded-full px-3 text-xs"
              disabled={isSwitching}
              onClick={() => switchChain({ chainId: BSC_TESTNET_CHAIN_ID })}
            >
              {isSwitching ? (
                <Loader2 className="size-3.5 animate-spin stroke-[1.75]" />
              ) : (
                <AlertTriangle className="size-3.5 stroke-[1.75]" />
              )}
              <span>Switch 97</span>
            </Button>
          ) : (
            <div className="flex shrink-0 items-center gap-1.5">
              <div
                title={statusTitle}
                className="flex h-[34px] shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-[var(--surface-2)] px-3 font-mono text-[11px] text-[var(--text-primary)]"
              >
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={statusKey}
                    initial={{ opacity: 0, filter: 'blur(2px)' }}
                    animate={{ opacity: 1, filter: 'blur(0px)' }}
                    exit={{ opacity: 0, filter: 'blur(2px)' }}
                    transition={{ duration: 0.14 }}
                    className="flex items-center justify-center"
                  >
                    {isBusy || !sdkReady ? (
                      <Loader2 className="size-3 animate-spin stroke-[1.75] text-[var(--accent-text)]" />
                    ) : (
                      <span className="h-2 w-2 rounded-full bg-[var(--status-ok-text)]" />
                    )}
                  </motion.span>
                </AnimatePresence>
                <span className="hidden sm:inline">{shortenAddress(address ?? '', 3)}</span>
                <span className="sm:hidden">{shortenAddress(address ?? '', 2)}</span>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-[34px] w-[34px] shrink-0 rounded-full bg-[var(--surface-2)] hover:bg-[var(--surface-3)]"
                title="Disconnect wallet"
                aria-label="Disconnect wallet"
                onClick={() => disconnect()}
              >
                <LogOut className="size-3.5 stroke-[1.75] text-[var(--text-muted)]" />
              </Button>
            </div>
          )}
        </div>
      </header>

      {isWrongNetwork && (
        <div className="pointer-events-auto rounded-full bg-[var(--status-warn-bg)] px-4 py-1.5 text-xs text-[var(--status-warn-text)] shadow-pill">
          Locked to <strong>BSC Testnet (Chain ID 97)</strong> — switch network to use FHE.
        </div>
      )}

      {switchError && (
        <div className="pointer-events-auto max-w-[460px] rounded-2xl bg-[var(--status-danger-bg)] px-4 py-2 text-center text-xs text-[var(--status-danger-text)] shadow-pill">
          {formatWalletError(switchError.message)}
        </div>
      )}
      </div>
    </>
  );
}
