import 'dotenv/config';

import fhevmPlugin from '@fhevm/hardhat-plugin-v3';
import hardhatToolboxViemPlugin from '@nomicfoundation/hardhat-toolbox-viem';
import { defineConfig } from 'hardhat/config';

const bscTestnetRpc = process.env.BSC_TESTNET_RPC?.trim() || 'https://bsc-testnet-rpc.publicnode.com';
const rawPrivateKey = process.env.PRIVATE_KEY?.trim();
const deployerAccounts =
  rawPrivateKey && /^0x[0-9a-fA-F]{64}$/.test(rawPrivateKey)
    ? [rawPrivateKey]
    : rawPrivateKey && /^[0-9a-fA-F]{64}$/.test(rawPrivateKey)
      ? [`0x${rawPrivateKey}`]
      : [];

const bscscanApiKey = process.env.BSCSCAN_API_KEY?.trim();

export default defineConfig({
  plugins: [hardhatToolboxViemPlugin, fhevmPlugin],
  solidity: {
    profiles: {
      default: {
        version: '0.8.27',
        settings: {
          optimizer: {
            enabled: true,
            runs: 200,
          },
        },
      },
      production: {
        version: '0.8.27',
        settings: {
          optimizer: {
            enabled: true,
            runs: 200,
          },
        },
      },
    },
  },
  networks: {
    hardhatMainnet: {
      type: 'edr-simulated',
      chainType: 'l1',
    },
    localhost: {
      type: 'http',
      chainType: 'l1',
      chainId: 31337,
      url: 'http://127.0.0.1:8545',
    },
    bscTestnet: {
      type: 'http',
      chainType: 'l1',
      chainId: 97,
      url: bscTestnetRpc,
      accounts: deployerAccounts,
    },
  },
  verify: {
    sourcify: {
      enabled: true,
    },
    etherscan: bscscanApiKey
      ? {
          apiKey: bscscanApiKey,
          enabled: true,
        }
      : {
          enabled: false,
        },
  },
});
