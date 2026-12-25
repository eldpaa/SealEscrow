import { useEffect, useState } from 'react';
import { KeyRound, Layers, Lock, ShieldCheck } from 'lucide-react';
import { usePublicClient } from 'wagmi';
import { ABIS, BSC_TESTNET_CHAIN_ID, CONTRACTS } from '@/config/contracts';

export function TelemetryStrip() {
  const publicClient = usePublicClient({ chainId: BSC_TESTNET_CHAIN_ID });
  const [totalDeals, setTotalDeals] = useState<string>('—');

  useEffect(() => {
    if (!publicClient) return;
    let active = true;
    void (async () => {
      try {
        const count = (await publicClient.readContract({
          address: CONTRACTS.SealEscrow,
          abi: ABIS.SealEscrow,
          functionName: 'dealCount',
        })) as bigint;
        if (active) setTotalDeals(count.toString());
      } catch {
        // Keep fallback dash if RPC is momentarily busy
      }
    })();
    return () => {
      active = false;
    };
  }, [publicClient]);

  const tiles = [
    {
      label: 'Protocol Stack',
      value: 'Zama FHEVM',
      sub: 'ERC-7984 · 1-Tx Callback',
      icon: Layers,
    },
    {
      label: 'On-Chain Privacy',
      value: 'euint64 Sealed',
      sub: 'Zero plaintext on BscScan',
      icon: Lock,
    },
    {
      label: 'Compliance Model',
      value: 'Option A · ACL',
      sub: 'EOA revocable & expirable',
      icon: KeyRound,
    },
    {
      label: 'BSC Testnet Deals',
      value: totalDeals,
      sub: 'Sourcify Verified · Chain 97',
      icon: ShieldCheck,
    },
  ];

  return (
    <section
      aria-label="Protocol overview"
      className="sealescrow-card rounded-[24px] bg-[var(--surface-1)] p-4 shadow-card"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {tiles.map((tile) => {
          const Icon = tile.icon;
          return (
            <div
              key={tile.label}
              className="sealescrow-tile flex flex-col justify-between rounded-[8px] bg-[var(--surface-2)] p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium uppercase leading-none tracking-[0.08em] text-[var(--text-muted)]">
                  {tile.label}
                </span>
                <Icon className="size-4 stroke-[1.5] text-[var(--text-muted)]" />
              </div>
              <div className="mt-4 space-y-1">
                <p className="font-mono text-lg font-bold leading-[1.1] tracking-[-0.03em] text-[var(--text-primary)]">
                  {tile.value}
                </p>
                <p className="text-xs font-normal leading-[1.6] text-[var(--text-secondary)]">
                  {tile.sub}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
