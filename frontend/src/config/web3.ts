import { QueryClient } from '@tanstack/react-query';
import { createConfig as createZamaConfig } from '@zama-fhe/react-sdk/wagmi';
import { bscTestnet as bscTestnetFhe, sepolia as sepoliaFhe, type FheChain } from '@zama-fhe/sdk/chains';
import { web } from '@zama-fhe/sdk/web';
import { defineChain } from 'viem';
import { createConfig, fallback, http } from 'wagmi';
import { bscTestnet } from 'wagmi/chains';
import { injected } from 'wagmi/connectors';
import { BSC_TESTNET_RPC, SEPOLIA_RPC } from './contracts';

const BSC_TESTNET_FALLBACK_RPC = 'https://bsc-testnet.drpc.org';

/**
 * Custom BSC Testnet chain definition using standard HTTPS (port 443) public RPCs
 * instead of :8545, preventing eth_chainId rejections on mobile wallets & restricted networks.
 */
export const sealEscrowBscChain = defineChain({
  ...bscTestnet,
  rpcUrls: {
    default: {
      http: [BSC_TESTNET_RPC, BSC_TESTNET_FALLBACK_RPC],
    },
  },
});

export const wagmiConfig = createConfig({
  chains: [sealEscrowBscChain],
  connectors: [injected()],
  multiInjectedProviderDiscovery: true,
  transports: {
    [sealEscrowBscChain.id]: fallback([http(BSC_TESTNET_RPC), http(BSC_TESTNET_FALLBACK_RPC)]),
  },
});

const sepoliaKeyVerificationChain = {
  ...sepoliaFhe,
  network: SEPOLIA_RPC,
} as const satisfies FheChain;

export const sealEscrowFheChain = {
  ...bscTestnetFhe,
  network: BSC_TESTNET_RPC,
  keyVerification: {
    chain: sepoliaKeyVerificationChain,
  },
} as const satisfies FheChain;

export const zamaConfig = createZamaConfig({
  chains: [sealEscrowFheChain],
  wagmiConfig,
  relayers: {
    [sealEscrowFheChain.id]: web({
      offloadWorker: '/encrypt.worker.js',
    }),
  },
});

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});
