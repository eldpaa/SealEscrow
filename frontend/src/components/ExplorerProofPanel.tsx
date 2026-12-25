import { useState } from 'react';
import { Check, Copy, ExternalLink, FileCode2, Lock, ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  CONTRACTS,
  SOURCIFY_URL,
  VERIFIED_PROOF_TXS,
  explorerAddressUrl,
  explorerTxUrl,
} from '@/config/contracts';
import type { SessionTxEntry } from '@/hooks/useFheEscrow';
import { shortenAddress, shortenHandle } from '@/lib/utils';

interface ExplorerProofPanelProps {
  sessionTxs: SessionTxEntry[];
}

export function ExplorerProofPanel({ sessionTxs }: ExplorerProofPanelProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = (key: string, value: string) => {
    void navigator.clipboard.writeText(value);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1500);
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 space-y-2">
            <CardTitle className="flex items-start gap-2.5 text-[20px] font-medium leading-[1.2] tracking-[-0.02em] sm:text-[22px]">
              <FileCode2 className="mt-[4px] size-4 shrink-0 stroke-[1.5] text-[var(--text-muted)]" />
              <span className="min-w-0">
                On-Chain Explorer Proof{' '}
                <span className="whitespace-nowrap font-sans text-[12.5px] font-medium tracking-[0.02em] text-[var(--text-muted)]">
                  (BSC Testnet · 97)
                </span>
              </span>
            </CardTitle>
            <CardDescription className="max-w-[58ch] text-[13.5px] leading-[1.6] tracking-[0em] text-[var(--text-secondary)]">
              Verify live BscScan transactions directly — deal amounts appear strictly as opaque
              32-byte FHE ciphertext handles, never plaintext.
            </CardDescription>
          </div>
          <div className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full bg-[var(--surface-1)] px-3 text-[11.5px] font-medium tracking-[0.01em] text-[var(--text-primary)] shadow-thumb">
            <ShieldCheck className="size-3.5 shrink-0 stroke-[1.7] text-[#16a34a] dark:text-[#4ade80]" />
            <span>Sourcify Verified</span>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Verified Contracts Grid (concentric 8px radius, safe truncation, zero overflow) */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { name: 'SealEscrow', addr: CONTRACTS.SealEscrow },
            { name: 'cUSDCMock (ERC-7984)', addr: CONTRACTS.cUSDCMock },
            { name: 'USDCMock (ERC-20)', addr: CONTRACTS.USDCMock },
            { name: 'Zama ACL Host', addr: CONTRACTS.ACL },
          ].map((item) => (
            <div
              key={item.name}
              className="sealescrow-tile flex min-w-0 flex-col justify-between gap-2.5 rounded-[8px] bg-[var(--surface-2)] p-4"
            >
              <span className="truncate text-[11px] font-medium uppercase leading-none tracking-[0.08em] text-[var(--text-muted)]">
                {item.name}
              </span>
              <div className="flex min-w-0 items-center justify-between gap-2">
                <a
                  href={explorerAddressUrl(item.addr)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-w-0 items-center gap-1.5 font-mono text-xs text-[var(--text-primary)] hover:underline"
                >
                  <span className="truncate">{shortenAddress(item.addr, 4)}</span>
                  <ExternalLink className="size-3 shrink-0 stroke-[1.5] text-[var(--text-muted)]" />
                </a>
                <button
                  type="button"
                  onClick={() => handleCopy(item.name, item.addr)}
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[4px] text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-1)] hover:text-[var(--text-primary)] active:scale-[0.96]"
                  title={`Copy ${item.name} address`}
                  aria-label={`Copy ${item.name} address`}
                >
                  {copiedKey === item.name ? (
                    <Check className="size-3.5 stroke-[1.5] text-[var(--status-ok-text)]" />
                  ) : (
                    <Copy className="size-3.5 stroke-[1.5]" />
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Baseline Verified E2E Proof */}
        <div className="space-y-3 pt-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] font-medium uppercase leading-none tracking-[0.08em] text-[var(--text-muted)]">
              Verified BSC Testnet Confidentiality Proof (Deal #1)
            </p>
            <a
              href={SOURCIFY_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-text)] hover:underline"
            >
              <span>Sourcify Exact Match</span>
              <ExternalLink className="size-3 stroke-[1.5]" />
            </a>
          </div>
          <div className="grid gap-3 lg:grid-cols-12 lg:items-stretch">
            <div className="grid gap-3 sm:grid-cols-3 lg:col-span-7">
              {[
                { label: 'Deploy SealEscrow', hash: VERIFIED_PROOF_TXS.deployTx },
                { label: 'Fund Deal #1', hash: VERIFIED_PROOF_TXS.fundDeal1Tx },
                { label: 'Release Deal #1', hash: VERIFIED_PROOF_TXS.releaseDeal1Tx },
              ].map((tx) => (
                <a
                  key={tx.hash}
                  href={explorerTxUrl(tx.hash)}
                  target="_blank"
                  rel="noreferrer"
                  className="sealescrow-tile flex min-w-0 flex-col justify-between gap-2 rounded-[8px] bg-[var(--surface-2)] p-4 text-xs"
                >
                  <span className="truncate font-medium text-[var(--text-secondary)]">
                    {tx.label}
                  </span>
                  <span className="inline-flex min-w-0 items-center justify-between gap-1 font-mono text-[var(--text-primary)]">
                    <span className="truncate">{shortenAddress(tx.hash, 4)}</span>
                    <ExternalLink className="size-3 shrink-0 stroke-[1.5] text-[var(--text-muted)]" />
                  </span>
                </a>
              ))}
            </div>

            <div className="flex flex-col justify-between gap-3 rounded-[8px] bg-[var(--surface-2)] p-4 text-xs text-[var(--text-secondary)] lg:col-span-5">
              <div className="flex items-start gap-2">
                <Lock className="mt-0.5 size-3.5 shrink-0 stroke-[1.5] text-[var(--text-muted)]" />
                <span>
                  Deal #1 Ciphertext Handle:{' '}
                  <code className="text-[var(--text-primary)]">
                    {shortenHandle(VERIFIED_PROOF_TXS.deal1EncryptedHandle)}
                  </code>{' '}
                  zero plaintext exposed on BscScan.
                </span>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => handleCopy('handle-1', VERIFIED_PROOF_TXS.deal1EncryptedHandle)}
                  className="inline-flex items-center gap-2 rounded-[4px] bg-[var(--surface-3)] px-3 py-1 text-xs font-medium text-[var(--text-primary)] transition-colors hover:opacity-90 active:scale-[0.97]"
                >
                  {copiedKey === 'handle-1' ? (
                    <Check className="size-3.5 stroke-[1.5] text-[var(--status-ok-text)]" />
                  ) : (
                    <Copy className="size-3.5 stroke-[1.5]" />
                  )}
                  <span>{copiedKey === 'handle-1' ? 'Copied' : 'Copy Handle'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Live Session Transactions */}
        {sessionTxs.length > 0 && (
          <div className="space-y-3 pt-2">
            <p className="text-[11px] font-medium uppercase leading-none tracking-[0.08em] text-[var(--text-muted)]">
              Your Live Session Transactions ({sessionTxs.length})
            </p>
            <div className="space-y-2">
              {sessionTxs.map((tx) => (
                <a
                  key={tx.id}
                  href={explorerTxUrl(tx.hash)}
                  target="_blank"
                  rel="noreferrer"
                  className="sealescrow-tile flex flex-wrap items-center justify-between gap-2 rounded-[8px] bg-[var(--surface-2)] px-4 py-3 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <Badge variant="default">TX</Badge>
                    <span className="font-medium text-[var(--text-primary)]">{tx.label}</span>
                    {tx.handle && (
                      <span className="text-[var(--text-secondary)]">
                        Handle:{' '}
                        <code className="text-[var(--text-primary)]">
                          {shortenHandle(tx.handle)}
                        </code>
                      </span>
                    )}
                  </div>
                  <span className="inline-flex items-center gap-1 font-mono text-[var(--text-primary)]">
                    <span>{shortenAddress(tx.hash, 5)}</span>
                    <ExternalLink className="size-3 stroke-[1.5] text-[var(--text-muted)]" />
                  </span>
                </a>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
