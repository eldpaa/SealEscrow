import { useCallback, useState } from 'react';
import { useZamaSDK } from '@zama-fhe/react-sdk';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { Check, ChevronDown, Copy } from 'lucide-react';
import { AuditorTab } from '@/components/AuditorTab';
import { ClientTab } from '@/components/ClientTab';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { ExplorerProofPanel } from '@/components/ExplorerProofPanel';
import { HeaderBar, type RoleTab } from '@/components/HeaderBar';
import { VendorTab } from '@/components/VendorTab';
import { WalletModal } from '@/components/WalletModal';
import { CONTRACTS } from '@/config/contracts';
import { useFheEscrow, type SessionTxEntry } from '@/hooks/useFheEscrow';
import { TRANSITION_PANEL } from '@/lib/motion';
import { shortenAddress } from '@/lib/utils';

const CONTRACT_CHIPS = [
  { name: 'SealEscrow', addr: CONTRACTS.SealEscrow },
  { name: 'cUSDCMock', addr: CONTRACTS.cUSDCMock },
  { name: 'USDCMock', addr: CONTRACTS.USDCMock },
  { name: 'Zama ACL', addr: CONTRACTS.ACL },
];

const HERO_SUBTITLE: Record<RoleTab, string> = {
  client: 'Everything lives inside one calm surface. Encrypt, fund, and manage B2B escrow deals.',
  vendor: 'Inspect incoming encrypted commitments and unmask your cUSDCMock balance privately.',
  auditor: 'Verify on-chain deals using time-bounded, revocable Zama ACL user decryption.',
};

function SealEscrowWorkspace() {
  const sdk = useZamaSDK();
  const [activeTab, setActiveTab] = useState<RoleTab>('client');
  const [sessionTxs, setSessionTxs] = useState<SessionTxEntry[]>([]);
  const [showProof, setShowProof] = useState(false);
  const [copiedAddr, setCopiedAddr] = useState<string | null>(null);
  const [walletModalOpen, setWalletModalOpen] = useState(false);

  const handleTxRecorded = useCallback((entry: SessionTxEntry) => {
    setSessionTxs((prev) => [entry, ...prev].slice(0, 12));
  }, []);

  const fhe = useFheEscrow(handleTxRecorded);

  const handleCopy = (addr: string) => {
    void navigator.clipboard.writeText(addr);
    setCopiedAddr(addr);
    window.setTimeout(() => setCopiedAddr(null), 1400);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[var(--surface-0)] text-[var(--text-primary)]">
      {/* Floating Dynamic-Island Navbar */}
      <HeaderBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        fheActivity={fhe.activity}
        sdkReady={Boolean(sdk)}
        onOpenWalletModal={() => setWalletModalOpen(true)}
      />

      {/* Centered Single-Card Stage */}
      <main className="mx-auto flex w-full max-w-[600px] flex-1 flex-col justify-center gap-6 px-4 pb-12 pt-10 sm:pt-14">
        {/* Hero Section — Balanced (#2) line spacing & breathing room */}
        <div className="flex flex-col items-center gap-4 text-center">
          <p className="text-[12px] font-medium uppercase leading-[1.35] tracking-[0.08em] text-[var(--text-muted)]">
            Zama FHEVM · ERC-7984 · BSC Testnet
          </p>
          <h1 className="font-serif text-[36px] font-medium leading-[1.08] tracking-[-0.02em] text-[var(--text-primary)] sm:text-[50px]">
            Confidential Escrow
          </h1>
          <p className="mx-auto max-w-lg text-[16px] font-normal leading-[1.6] tracking-[0em] text-[var(--text-secondary)]">
            {HERO_SUBTITLE[activeTab]}
          </p>
        </div>

        {/* Role Workspace inside Centered Single-Card Stage */}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 6, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.99 }}
            transition={TRANSITION_PANEL}
          >
            {activeTab === 'client' && (
              <ClientTab
                fhe={fhe}
                onTxRecorded={handleTxRecorded}
                onOpenWalletModal={() => setWalletModalOpen(true)}
              />
            )}
            {activeTab === 'vendor' && (
              <VendorTab fhe={fhe} onOpenWalletModal={() => setWalletModalOpen(true)} />
            )}
            {activeTab === 'auditor' && (
              <AuditorTab fhe={fhe} onTxRecorded={handleTxRecorded} />
            )}
          </motion.div>
        </AnimatePresence>

        {/* Quiet Verified Contract Chips (copy on click) */}
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          {CONTRACT_CHIPS.map((c) => {
            const isCopied = copiedAddr === c.addr;
            return (
              <button
                key={c.name}
                type="button"
                onClick={() => handleCopy(c.addr)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-1)] px-3 py-1.5 font-mono text-[11px] text-[var(--text-secondary)] shadow-pill transition-[transform,background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-[var(--surface-2)] hover:text-[var(--text-primary)] active:scale-[0.97] active:duration-100"
              >
                <span>
                  {c.name}: {shortenAddress(c.addr, 4)}
                </span>
                {isCopied ? (
                  <Check className="size-3 stroke-[1.75] text-[var(--status-ok-text)]" />
                ) : (
                  <Copy className="size-3 stroke-[1.5] text-[var(--text-muted)]" />
                )}
              </button>
            );
          })}
        </div>

        {/* Optional Expandable Full Proof Panel Trigger */}
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => setShowProof((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)] active:scale-[0.97]"
          >
            <span>
              {showProof
                ? 'Hide On-Chain Proof'
                : `View On-Chain Proof${sessionTxs.length > 0 ? ` (${sessionTxs.length} TX)` : ''}`}
            </span>
            <ChevronDown
              className={`size-3.5 stroke-[1.75] transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] ${
                showProof ? 'rotate-180' : ''
              }`}
            />
          </button>
        </div>
      </main>

      {/* Wide Container for ExplorerProofPanel (never squished inside 600px card column) */}
      <AnimatePresence initial={false}>
        {showProof && (
          <motion.section
            initial={{ opacity: 0, y: 8, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.99 }}
            transition={TRANSITION_PANEL}
            className="mx-auto w-full max-w-[960px] px-4 pb-14"
          >
            <ExplorerProofPanel sessionTxs={sessionTxs} />
          </motion.section>
        )}
      </AnimatePresence>
      <WalletModal open={walletModalOpen} onClose={() => setWalletModalOpen(false)} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <SealEscrowWorkspace />
      </MotionConfig>
    </ErrorBoundary>
  );
}
