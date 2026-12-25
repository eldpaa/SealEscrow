import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { formatUnits, parseUnits } from 'viem';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const CUSDC_DECIMALS = 6;

export function formatUsdc(raw: bigint): string {
  const formatted = formatUnits(raw, CUSDC_DECIMALS);
  const [whole, frac = ''] = formatted.split('.');
  const withCommas = Number(whole).toLocaleString('en-US');
  const trimmedFrac = frac.replace(/0+$/, '');
  return trimmedFrac ? `${withCommas}.${trimmedFrac.slice(0, 6)}` : `${withCommas}.00`;
}

export function parseUsdcInput(input: string): bigint | null {
  const cleaned = input.trim();
  if (!cleaned || !/^\d+(\.\d{1,6})?$/.test(cleaned)) return null;
  try {
    const parsed = parseUnits(cleaned, CUSDC_DECIMALS);
    return parsed > 0n ? parsed : null;
  } catch {
    return null;
  }
}

export function shortenAddress(address: string, chars = 4): string {
  if (!address || address.length < chars * 2 + 2) return address;
  return `${address.slice(0, chars + 2)}...${address.slice(-chars)}`;
}

export function shortenHandle(handle: string): string {
  if (!handle || handle.length < 18) return handle;
  return `${handle.slice(0, 10)}...${handle.slice(-8)}`;
}

export function formatTimestamp(unixSeconds: bigint | number): string {
  const num = Number(unixSeconds);
  if (!num) return '—';
  return new Date(num * 1000).toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export function extractErrorMessage(err: unknown): string {
  if (!err) return 'Unknown error';
  if (typeof err === 'string') return err;
  if (typeof err === 'object') {
    const e = err as { shortMessage?: string; message?: string; cause?: { shortMessage?: string; message?: string } };
    const raw = e.shortMessage || e.cause?.shortMessage || e.message || e.cause?.message;
    if (raw) {
      if (/User rejected|User denied|SigningRejected/i.test(raw)) {
        return 'Wallet signature or transaction rejected by user.';
      }
      if (/AlreadyDelegatedOrRevokedInSameBlock/i.test(raw)) {
        return 'ACL already updated in this block. Wait ~3 seconds for the next BSC block and retry.';
      }
      if (/NotDelegatedYet/i.test(raw)) {
        return 'No active delegation found for this auditor on SealEscrow.';
      }
      if (/ExpirationDateInThePast/i.test(raw)) {
        return 'Expiration timestamp must be in the future.';
      }
      if (/SenderCannotBeDelegate|DelegateCannotBeContractAddress/i.test(raw)) {
        return 'Auditor address cannot be your own wallet or the SealEscrow contract.';
      }
      return raw.length > 220 ? `${raw.slice(0, 220)}...` : raw;
    }
  }
  return 'Transaction or FHE request failed.';
}
