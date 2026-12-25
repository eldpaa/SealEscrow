import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { network } from 'hardhat';
import { formatEther } from 'viem';

import {
  BSC_TESTNET,
  CUSDC_MOCK_ABI,
  USDC_MOCK_ABI,
  ZAMA_ACL_ABI,
} from './constants.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const contractsRoot = path.resolve(__dirname, '..');
const exportsDir = path.join(contractsRoot, 'exports');
const abiDir = path.join(exportsDir, 'abi');

async function main() {
  const connection = await network.create();
  const { viem } = connection;
  const publicClient = await viem.getPublicClient();
  const chainId = await publicClient.getChainId();

  if (chainId !== BSC_TESTNET.chainId) {
    throw new Error(
      `Expected BSC Testnet (chainId ${BSC_TESTNET.chainId}), got chainId ${chainId}. Run with --network bscTestnet.`,
    );
  }

  const walletClients = await viem.getWalletClients();
  const deployer = walletClients[0];
  if (!deployer) {
    throw new Error(
      'No deployer account configured. Set PRIVATE_KEY in SealEscrow/contracts/.env before deploying.',
    );
  }

  const balance = await publicClient.getBalance({ address: deployer.account.address });
  console.log(`Network       : ${BSC_TESTNET.name} (chainId ${chainId})`);
  console.log(`Deployer      : ${deployer.account.address}`);
  console.log(`tBNB Balance  : ${formatEther(balance)} tBNB`);
  console.log(`cUSDCMock Arg : ${BSC_TESTNET.contracts.cUSDCMock}`);

  if (balance === 0n) {
    throw new Error(
      `Deployer ${deployer.account.address} has 0 tBNB. Fund it via a free BSC Testnet faucet first.`,
    );
  }

  console.log('\nDeploying SealEscrow...');
  const { contract: escrow, deploymentTransaction } = await viem.sendDeploymentTransaction(
    'SealEscrow',
    [BSC_TESTNET.contracts.cUSDCMock],
  );

  console.log(`Deployment TX : ${deploymentTransaction.hash}`);
  const receipt = await publicClient.waitForTransactionReceipt({
    hash: deploymentTransaction.hash,
  });

  if (receipt.status !== 'success') {
    throw new Error(`Deployment transaction failed: ${deploymentTransaction.hash}`);
  }

  const deployedToken = await escrow.read.token();
  const protocolId = await escrow.read.confidentialProtocolId();

  console.log(`SealEscrow    : ${escrow.address}`);
  console.log(`Block Number  : ${receipt.blockNumber}`);
  console.log(`Gas Used      : ${receipt.gasUsed}`);
  console.log(`Token Stored  : ${deployedToken}`);
  console.log(`Protocol ID   : ${protocolId}`);
  console.log(`Explorer Addr : ${BSC_TESTNET.explorerUrl}/address/${escrow.address}`);
  console.log(`Explorer TX   : ${BSC_TESTNET.explorerUrl}/tx/${deploymentTransaction.hash}`);

  // Export deployment metadata & ABIs to contracts/exports/ (never touching frontend/ during Phase 3)
  await mkdir(abiDir, { recursive: true });

  const artifactPath = path.join(
    contractsRoot,
    'artifacts',
    'contracts',
    'SealEscrow.sol',
    'SealEscrow.json',
  );
  const sealEscrowArtifact = JSON.parse(await readFile(artifactPath, 'utf8')) as {
    abi: unknown;
  };

  await writeFile(
    path.join(abiDir, 'SealEscrow.json'),
    `${JSON.stringify(sealEscrowArtifact.abi, null, 2)}\n`,
    'utf8',
  );
  await writeFile(
    path.join(abiDir, 'cUSDCMock.json'),
    `${JSON.stringify(CUSDC_MOCK_ABI, null, 2)}\n`,
    'utf8',
  );
  await writeFile(
    path.join(abiDir, 'USDCMock.json'),
    `${JSON.stringify(USDC_MOCK_ABI, null, 2)}\n`,
    'utf8',
  );
  await writeFile(
    path.join(abiDir, 'ACL.json'),
    `${JSON.stringify(ZAMA_ACL_ABI, null, 2)}\n`,
    'utf8',
  );

  const deploymentRecord = {
    network: 'bscTestnet',
    chainId: BSC_TESTNET.chainId,
    explorerUrl: BSC_TESTNET.explorerUrl,
    relayerUrl: BSC_TESTNET.relayerUrl,
    deployedAt: new Date().toISOString(),
    deployer: deployer.account.address,
    txHash: deploymentTransaction.hash,
    blockNumber: receipt.blockNumber.toString(),
    contracts: {
      SealEscrow: escrow.address,
      ...BSC_TESTNET.contracts,
    },
  };

  await writeFile(
    path.join(exportsDir, 'bscTestnet.json'),
    `${JSON.stringify(deploymentRecord, null, 2)}\n`,
    'utf8',
  );

  console.log(`\nExported deployment info & ABIs to: ${exportsDir}`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
