import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { bscTestnet as fhevmBscTestnet, sepolia as fhevmSepolia } from '@fhevm/sdk/chains';
import {
  createFhevmClient,
  hasFhevmRuntimeConfig,
  initFhevmRuntime,
  setFhevmRuntimeConfig,
} from '@fhevm/sdk/viem';
import { network } from 'hardhat';
import {
  createPublicClient,
  encodeAbiParameters,
  getAddress,
  getContract,
  http,
  isAddress,
  keccak256,
  stringToHex,
  zeroHash,
  type Address,
  type Hex,
} from 'viem';
import { sepolia as viemSepolia } from 'viem/chains';

import { BSC_TESTNET, CUSDC_MOCK_ABI, USDC_MOCK_ABI } from './constants.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const contractsRoot = path.resolve(__dirname, '..');
const exportsDir = path.join(contractsRoot, 'exports');

// Deterministic non-client demo vendor address (Hardhat account #1) unless overridden via DEMO_VENDOR_ADDRESS
const DEFAULT_DEMO_VENDOR = '0x70997970C51812dc3A010C7d01b50e0d17dc79C8' as Address;

async function main() {
  const deploymentPath = path.join(exportsDir, 'bscTestnet.json');
  const deployment = JSON.parse(await readFile(deploymentPath, 'utf8')) as {
    contracts: { SealEscrow: Address };
  };
  const escrowAddress = getAddress(deployment.contracts.SealEscrow);

  const connection = await network.create();
  const { viem } = connection;
  const publicClient = await viem.getPublicClient();
  const chainId = await publicClient.getChainId();

  if (chainId !== BSC_TESTNET.chainId) {
    throw new Error(
      `Expected BSC Testnet (chainId ${BSC_TESTNET.chainId}), got ${chainId}. Run with --network bscTestnet.`,
    );
  }

  const walletClients = await viem.getWalletClients();
  const clientWallet = walletClients[0];
  if (!clientWallet) {
    throw new Error('No wallet configured. Set PRIVATE_KEY in SealEscrow/contracts/.env.');
  }

  const clientAddress = getAddress(clientWallet.account.address);
  const envVendor = process.env.DEMO_VENDOR_ADDRESS?.trim();
  const vendorAddress =
    envVendor && isAddress(envVendor) ? getAddress(envVendor) : DEFAULT_DEMO_VENDOR;

  if (vendorAddress.toLowerCase() === clientAddress.toLowerCase()) {
    throw new Error('DEMO_VENDOR_ADDRESS must differ from deployer/client address.');
  }

  const usdc = getContract({
    address: BSC_TESTNET.contracts.USDCMock,
    abi: USDC_MOCK_ABI,
    client: { public: publicClient, wallet: clientWallet },
  });

  const cUsdc = getContract({
    address: BSC_TESTNET.contracts.cUSDCMock,
    abi: CUSDC_MOCK_ABI,
    client: { public: publicClient, wallet: clientWallet },
  });

  const escrow = await viem.getContractAt('SealEscrow', escrowAddress);

  const wrapAmount = 10_000_000n; // 10.000000 USDC / cUSDC (6 decimals)
  const dealAmount = 5_000_000n; // 5.000000 cUSDC
  const memoHash = keccak256(stringToHex(`SEALESCROW-E2E-${Date.now()}`));

  console.log(`SealEscrow : ${escrowAddress}`);
  console.log(`Client     : ${clientAddress}`);
  console.log(`Vendor     : ${vendorAddress}`);

  // 1-3. Mint, approve & wrap only if client has no confidential balance yet (or FORCE_MINT=1)
  const existingCBal = await cUsdc.read.confidentialBalanceOf([clientAddress]);
  let mintTx: Hex | null = null;
  let approveTx: Hex | null = null;
  let wrapTx: Hex | null = null;

  if (existingCBal === zeroHash || process.env.FORCE_MINT === '1') {
    console.log('\n[1/5] Minting 10 USDCMock...');
    mintTx = await usdc.write.mint([clientAddress, wrapAmount]);
    await publicClient.waitForTransactionReceipt({ hash: mintTx });
    console.log(`Mint TX    : ${mintTx}`);

    console.log('[2/5] Approving cUSDCMock wrapper...');
    approveTx = await usdc.write.approve([BSC_TESTNET.contracts.cUSDCMock, wrapAmount]);
    await publicClient.waitForTransactionReceipt({ hash: approveTx });
    console.log(`Approve TX : ${approveTx}`);

    console.log('[3/5] Wrapping 10 USDCMock into confidential cUSDCMock...');
    wrapTx = await cUsdc.write.wrap([clientAddress, wrapAmount]);
    await publicClient.waitForTransactionReceipt({ hash: wrapTx });
    console.log(`Wrap TX    : ${wrapTx}`);
  } else {
    console.log(`\n[1-3/5] Existing cUSDCMock balance handle detected (${existingCBal}); skipping mint/wrap.`);
  }

  // 4. Encrypt deal amount via Zama SDK & call confidentialTransferAndCall (1-tx deal creation)
  console.log('[4/5] Encrypting 5 cUSDC with @fhevm/sdk and funding deal via 1-tx callback...');
  if (!hasFhevmRuntimeConfig()) {
    setFhevmRuntimeConfig({ singleThread: true });
  }
  await initFhevmRuntime();

  const sepoliaPublicClient = createPublicClient({
    chain: viemSepolia,
    transport: http('https://ethereum-sepolia-rpc.publicnode.com'),
  });

  const fhevmClient = createFhevmClient({
    publicClient,
    chain: fhevmBscTestnet,
    options: {
      keyVerification: {
        chain: fhevmSepolia,
        client: sepoliaPublicClient,
      },
    },
  });
  await fhevmClient.init();

  const { encryptedValue, inputProof } = await fhevmClient.encryptValue({
    value: { type: 'euint64', value: dealAmount },
    contractAddress: BSC_TESTNET.contracts.cUSDCMock,
    userAddress: clientAddress,
  });

  const callbackData = encodeAbiParameters(
    [
      { name: 'vendor', type: 'address' },
      { name: 'memoHash', type: 'bytes32' },
    ],
    [vendorAddress, memoHash],
  );

  const fundTx = await cUsdc.write.confidentialTransferAndCall([
    escrowAddress,
    encryptedValue,
    inputProof,
    callbackData,
  ]);
  await publicClient.waitForTransactionReceipt({ hash: fundTx });

  const dealId = await escrow.read.dealCount();
  const dealAfterFund = await escrow.read.getDeal([dealId]);
  console.log(`Fund TX    : ${fundTx}`);
  console.log(`Explorer   : ${BSC_TESTNET.explorerUrl}/tx/${fundTx}`);
  console.log(`Deal ID    : ${dealId}`);
  console.log(`Enc Handle : ${dealAfterFund.amount}`);
  console.log(`Status     : ${dealAfterFund.status} (0 = Funded)`);

  // 5. Release deal to Vendor
  console.log('\n[5/5] Releasing deal to Vendor...');
  const releaseTx = await escrow.write.releaseDeal([dealId], {
    account: clientWallet.account,
  });
  await publicClient.waitForTransactionReceipt({ hash: releaseTx });

  const dealAfterRelease = await escrow.read.getDeal([dealId]);
  console.log(`Release TX : ${releaseTx}`);
  console.log(`Explorer   : ${BSC_TESTNET.explorerUrl}/tx/${releaseTx}`);
  console.log(`Status     : ${dealAfterRelease.status} (1 = Released)`);

  const e2eRecord = {
    executedAt: new Date().toISOString(),
    chainId: BSC_TESTNET.chainId,
    escrowAddress,
    clientAddress,
    vendorAddress,
    dealId: dealId.toString(),
    encryptedAmountHandle: dealAfterFund.amount,
    memoHash,
    transactions: {
      mintTx,
      approveTx,
      wrapTx,
      fundTx,
      releaseTx,
    },
    explorerLinks: {
      contract: `${BSC_TESTNET.explorerUrl}/address/${escrowAddress}`,
      fundTx: `${BSC_TESTNET.explorerUrl}/tx/${fundTx}`,
      releaseTx: `${BSC_TESTNET.explorerUrl}/tx/${releaseTx}`,
    },
  };

  await writeFile(
    path.join(exportsDir, 'bscTestnet-e2e.json'),
    `${JSON.stringify(e2eRecord, null, 2)}\n`,
    'utf8',
  );
  console.log(`\nSaved E2E proof to: ${path.join(exportsDir, 'bscTestnet-e2e.json')}`);
}

main()
  .then(() => {
    process.exit(0);
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
