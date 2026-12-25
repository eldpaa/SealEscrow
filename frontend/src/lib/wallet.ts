export interface PopularWalletInfo {
  key: 'metamask' | 'trust' | 'okx' | 'coinbase' | 'rabby' | 'bitget';
  name: string;
  tagline: string;
  matchPattern: RegExp;
  downloadUrl: string;
  getMobileDeepLink?: (dappUrl: string, hostPath: string) => string;
}

export function hasInjectedProvider(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean((window as { ethereum?: unknown }).ethereum);
}

export function isMobileDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
}

export function getDappUrls(): { fullUrl: string; hostPath: string } {
  if (typeof window === 'undefined') {
    return {
      fullUrl: 'https://sealescrow.vercel.app',
      hostPath: 'sealescrow.vercel.app',
    };
  }
  const fullUrl = window.location.href;
  const hostPath = `${window.location.host}${window.location.pathname}${window.location.search}`;
  return { fullUrl, hostPath };
}

export function getMetaMaskDeepLink(): string {
  const { hostPath } = getDappUrls();
  return `https://metamask.app.link/dapp/${hostPath}`;
}

export const POPULAR_WALLETS: PopularWalletInfo[] = [
  {
    key: 'metamask',
    name: 'MetaMask',
    tagline: 'Most popular EVM wallet',
    matchPattern: /metamask/i,
    downloadUrl: 'https://metamask.io/download/',
    getMobileDeepLink: (_fullUrl, hostPath) => `https://metamask.app.link/dapp/${hostPath}`,
  },
  {
    key: 'trust',
    name: 'Trust Wallet',
    tagline: 'BNB Chain & multi-chain',
    matchPattern: /trust/i,
    downloadUrl: 'https://trustwallet.com/download',
    getMobileDeepLink: (fullUrl) =>
      `https://link.trustwallet.com/open_url?coin_id=20000714&url=${encodeURIComponent(fullUrl)}`,
  },
  {
    key: 'okx',
    name: 'OKX Wallet',
    tagline: 'Web3 browser & extension',
    matchPattern: /okx/i,
    downloadUrl: 'https://www.okx.com/download',
    getMobileDeepLink: (fullUrl) =>
      `https://www.okx.com/download?deeplink=${encodeURIComponent(`okx://wallet/dapp/url?dappUrl=${encodeURIComponent(fullUrl)}`)}`,
  },
  {
    key: 'coinbase',
    name: 'Coinbase Wallet',
    tagline: 'Self-custody smart wallet',
    matchPattern: /coinbase/i,
    downloadUrl: 'https://www.coinbase.com/wallet/downloads',
    getMobileDeepLink: (fullUrl) =>
      `https://go.cb-w.com/dapp?cb_url=${encodeURIComponent(fullUrl)}`,
  },
  {
    key: 'rabby',
    name: 'Rabby Wallet',
    tagline: 'Security-first EVM extension',
    matchPattern: /rabby/i,
    downloadUrl: 'https://rabby.io/',
  },
  {
    key: 'bitget',
    name: 'Bitget Wallet',
    tagline: 'Multi-chain mobile & browser',
    matchPattern: /bitget|bitkeep/i,
    downloadUrl: 'https://web3.bitget.com/en/wallet-download',
    getMobileDeepLink: (fullUrl) =>
      `https://bkcode.vip?action=dapp&url=${encodeURIComponent(fullUrl)}`,
  },
];

export function isProviderMissingError(message: string): boolean {
  return /provider not found|no ethereum provider|window\.ethereum/i.test(message);
}

export function formatWalletError(message: string): string {
  if (isProviderMissingError(message)) {
    return isMobileDevice()
      ? 'Open SealEscrow inside your wallet app browser below to connect.'
      : 'No wallet extension detected yet. Install any wallet below to connect.';
  }
  if (/eth_chainId|failed to fetch|network error/i.test(message)) {
    return 'Wallet could not verify BSC Testnet RPC. Retry or switch to BSC Testnet (97) inside your wallet.';
  }
  if (/user rejected|user denied|cancelled|canceled/i.test(message)) {
    return 'Connection request was cancelled in your wallet.';
  }
  return message.split('Version:')[0].trim() || 'Could not connect wallet. Please try again.';
}
