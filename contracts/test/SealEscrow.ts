import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { network } from 'hardhat';
import {
  encodeAbiParameters,
  getAddress,
  getContract,
  keccak256,
  parseAbi,
  stringToHex,
  zeroAddress,
  zeroHash,
  type Address,
  type Hex,
} from 'viem';

const ACL_ABI = parseAbi([
  'function delegateForUserDecryption(address delegate, address contractAddress, uint64 expirationDate) external',
  'function revokeDelegationForUserDecryption(address delegate, address contractAddress) external',
  'function getUserDecryptionDelegationExpirationDate(address delegator, address delegate, address contractAddress) external view returns (uint64)',
  'function isHandleDelegatedForUserDecryption(address delegator, address delegate, address contractAddress, bytes32 handle) external view returns (bool)',
]);

function encodeDealData(vendor: Address, memoHash: Hex): Hex {
  return encodeAbiParameters(
    [
      { name: 'vendor', type: 'address' },
      { name: 'memoHash', type: 'bytes32' },
    ],
    [vendor, memoHash],
  );
}

void describe('SealEscrow', async function () {
  async function deployFixture() {
    const connection = await network.create();
    const { fhevm, viem, provider } = connection;
    const publicClient = await viem.getPublicClient();
    const [client, vendor, auditor, otherClient, otherVendor, outsider] =
      await viem.getWalletClients();

    const token = await viem.deployContract('MockConfidentialUSDC');
    const escrow = await viem.deployContract('SealEscrow', [token.address]);

    await fhevm.assertCoprocessorInitialized(token.address, 'MockConfidentialUSDC');
    await fhevm.assertCoprocessorInitialized(escrow.address, 'SealEscrow');

    const { ACLAddress } = await fhevm.getCoprocessorConfig(escrow.address);

    async function mintTo(recipient: Address, amount: bigint) {
      const hash = await token.write.mint([recipient, amount]);
      await publicClient.waitForTransactionReceipt({ hash });
    }

    async function fundDeal(
      senderWallet: typeof client,
      vendorAddress: Address,
      amount: bigint,
      memoHash: Hex = zeroHash,
    ) {
      const encrypted = await fhevm.helpers.encryptUint64({
        value: amount,
        contractAddress: token.address,
        userAddress: senderWallet.account.address,
      });

      const data = encodeDealData(vendorAddress, memoHash);
      const hash = await token.write.confidentialTransferAndCall(
        [escrow.address, encrypted.externalEuint64, encrypted.inputProof, data],
        { account: senderWallet.account },
      );
      await publicClient.waitForTransactionReceipt({ hash });
      return hash;
    }

    async function decryptUint64AtBlock(
      handle: Hex,
      contractAddress: Address,
      userAddress: Address,
      delegatorAddress?: Address,
    ): Promise<bigint> {
      const latestBlock = await publicClient.getBlock();
      const nowSec = BigInt(Math.floor(Date.now() / 1000));
      const minTs = latestBlock.timestamp < nowSec ? latestBlock.timestamp : nowSec;
      const startTimestamp = minTs > 10n ? minTs - 10n : 0n;
      return fhevm.helpers.decryptUint64({
        euint64: handle,
        contractAddress,
        userAddress,
        options: {
          validity: {
            startTimestamp,
            durationDays: 1,
          },
          ...(delegatorAddress ? { delegatorAddress } : {}),
        },
      });
    }

    async function decryptTokenBalance(holder: Address): Promise<bigint> {
      const handle = await token.read.confidentialBalanceOf([holder]);
      if (handle === zeroHash) return 0n;
      return decryptUint64AtBlock(handle, token.address, holder);
    }

    return {
      connection,
      fhevm,
      viem,
      provider,
      publicClient,
      token,
      escrow,
      ACLAddress,
      client,
      vendor,
      auditor,
      otherClient,
      otherVendor,
      outsider,
      mintTo,
      fundDeal,
      decryptUint64AtBlock,
      decryptTokenBalance,
    };
  }

  // ---------------------------------------------------------------------------
  // Test 1 (2.2): Happy Path — Create & Fund Deal, Balance Update, Decrypt
  // ---------------------------------------------------------------------------
  void it('Test 1 (Happy Path): creates & funds deal via 1-tx callback and lets Client & Vendor decrypt exact amount', async function () {
    const {
      fhevm,
      token,
      escrow,
      client,
      vendor,
      mintTo,
      fundDeal,
      decryptUint64AtBlock,
      decryptTokenBalance,
    } = await deployFixture();

    const initialBalance = 1_000_000_000n; // 1,000 cUSDC (6 decimals)
    const dealAmount = 250_000_000n; // 250 cUSDC
    const memoHash = keccak256(stringToHex('INV-2026-001'));

    await mintTo(client.account.address, initialBalance);
    await fundDeal(client, vendor.account.address, dealAmount, memoHash);

    // Verify deal metadata and index helpers
    assert.equal(await escrow.read.dealCount(), 1n);
    assert.deepEqual(await escrow.read.getClientDealIds([client.account.address]), [1n]);
    assert.deepEqual(await escrow.read.getVendorDealIds([vendor.account.address]), [1n]);

    const deal = await escrow.read.getDeal([1n]);
    assert.equal(deal.id, 1n);
    assert.equal(getAddress(deal.client), getAddress(client.account.address));
    assert.equal(getAddress(deal.vendor), getAddress(vendor.account.address));
    assert.equal(deal.status, 0); // DealStatus.Funded
    assert.equal(deal.memoHash, memoHash);
    assert.ok(deal.createdAt > 0n);
    assert.notEqual(deal.amount, zeroHash);

    // Verify Client balance decreased and Escrow contract holds exact encrypted balance
    assert.equal(
      await decryptTokenBalance(client.account.address),
      initialBalance - dealAmount,
    );
    const escrowBalanceHandle = await token.read.confidentialBalanceOf([escrow.address]);
    assert.equal(
      await fhevm.cleartextDb.readUint64({ euint64: escrowBalanceHandle }),
      dealAmount,
    );

    // Verify both Client and Vendor can user-decrypt deal.amount
    const clientDecrypted = await decryptUint64AtBlock(
      deal.amount,
      escrow.address,
      client.account.address,
    );
    const vendorDecrypted = await decryptUint64AtBlock(
      deal.amount,
      escrow.address,
      vendor.account.address,
    );

    assert.equal(clientDecrypted, dealAmount);
    assert.equal(vendorDecrypted, dealAmount);
  });

  void it('Test 1b (Callback Guards): rejects invalid constructor, direct non-token callback, self-deal, zero vendor, and bad payload', async function () {
    const { viem, fhevm, token, escrow, client, mintTo } = await deployFixture();

    await assert.rejects(
      viem.deployContract('SealEscrow', [zeroAddress]),
      /InvalidTokenAddress/,
    );

    // Direct call to onConfidentialTransferReceived from an EOA (not token) must revert
    await assert.rejects(
      escrow.write.onConfidentialTransferReceived(
        [
          client.account.address,
          client.account.address,
          zeroHash,
          encodeDealData(client.account.address, zeroHash),
        ],
        { account: client.account },
      ),
      /UnauthorizedTokenCallback/,
    );

    await mintTo(client.account.address, 500_000_000n);

    // Self-deal (vendor == client) must revert
    const encSelf = await fhevm.helpers.encryptUint64({
      value: 100_000_000n,
      contractAddress: token.address,
      userAddress: client.account.address,
    });
    await assert.rejects(
      token.write.confidentialTransferAndCall(
        [
          escrow.address,
          encSelf.externalEuint64,
          encSelf.inputProof,
          encodeDealData(client.account.address, zeroHash),
        ],
        { account: client.account },
      ),
      /InvalidVendor/,
    );

    // Zero vendor address must revert
    const encZero = await fhevm.helpers.encryptUint64({
      value: 100_000_000n,
      contractAddress: token.address,
      userAddress: client.account.address,
    });
    await assert.rejects(
      token.write.confidentialTransferAndCall(
        [
          escrow.address,
          encZero.externalEuint64,
          encZero.inputProof,
          encodeDealData(zeroAddress, zeroHash),
        ],
        { account: client.account },
      ),
      /InvalidVendor/,
    );

    // Malformed callback data (not 64 bytes) must revert
    const encBadData = await fhevm.helpers.encryptUint64({
      value: 100_000_000n,
      contractAddress: token.address,
      userAddress: client.account.address,
    });
    await assert.rejects(
      token.write.confidentialTransferAndCall(
        [escrow.address, encBadData.externalEuint64, encBadData.inputProof, '0x1234'],
        { account: client.account },
      ),
      /InvalidCallbackData/,
    );
  });

  // ---------------------------------------------------------------------------
  // Test 2 (2.3): Release Deal & Prevent Double-Release / Cancel-After-Release
  // ---------------------------------------------------------------------------
  void it('Test 2 (Release): transfers funds to Vendor and blocks double-release or cancel', async function () {
    const {
      fhevm,
      publicClient,
      token,
      escrow,
      client,
      vendor,
      mintTo,
      fundDeal,
      decryptTokenBalance,
    } = await deployFixture();

    const dealAmount = 400_000_000n; // 400 cUSDC
    await mintTo(client.account.address, 600_000_000n);
    await fundDeal(client, vendor.account.address, dealAmount);

    const releaseHash = await escrow.write.releaseDeal([1n], { account: client.account });
    await publicClient.waitForTransactionReceipt({ hash: releaseHash });

    const deal = await escrow.read.getDeal([1n]);
    assert.equal(deal.status, 1); // DealStatus.Released

    // Vendor decrypts exact received balance; escrow balance is 0
    assert.equal(await decryptTokenBalance(vendor.account.address), dealAmount);
    assert.equal(await decryptTokenBalance(client.account.address), 200_000_000n);
    const escrowBalanceHandle = await token.read.confidentialBalanceOf([escrow.address]);
    assert.equal(
      await fhevm.cleartextDb.readUint64({ euint64: escrowBalanceHandle }),
      0n,
    );

    // Double-release and cancel-after-release must revert
    await assert.rejects(
      escrow.write.releaseDeal([1n], { account: client.account }),
      /InvalidDealStatus/,
    );
    await assert.rejects(
      escrow.write.cancelDeal([1n], { account: client.account }),
      /InvalidDealStatus/,
    );
  });

  // ---------------------------------------------------------------------------
  // Test 3 (2.3): Cancel Deal & Prevent Double-Cancel / Release-After-Cancel
  // ---------------------------------------------------------------------------
  void it('Test 3 (Cancel): refunds funds to Client and blocks double-cancel or release', async function () {
    const {
      fhevm,
      publicClient,
      token,
      escrow,
      client,
      vendor,
      mintTo,
      fundDeal,
      decryptTokenBalance,
    } = await deployFixture();

    const initialBalance = 600_000_000n;
    const dealAmount = 350_000_000n;
    await mintTo(client.account.address, initialBalance);
    await fundDeal(client, vendor.account.address, dealAmount);

    assert.equal(
      await decryptTokenBalance(client.account.address),
      initialBalance - dealAmount,
    );

    const cancelHash = await escrow.write.cancelDeal([1n], { account: client.account });
    await publicClient.waitForTransactionReceipt({ hash: cancelHash });

    const deal = await escrow.read.getDeal([1n]);
    assert.equal(deal.status, 2); // DealStatus.Cancelled

    // Client fully refunded; vendor gets 0; escrow balance is 0
    assert.equal(await decryptTokenBalance(client.account.address), initialBalance);
    assert.equal(await decryptTokenBalance(vendor.account.address), 0n);
    const escrowBalanceHandle = await token.read.confidentialBalanceOf([escrow.address]);
    assert.equal(
      await fhevm.cleartextDb.readUint64({ euint64: escrowBalanceHandle }),
      0n,
    );

    // Double-cancel and release-after-cancel must revert
    await assert.rejects(
      escrow.write.cancelDeal([1n], { account: client.account }),
      /InvalidDealStatus/,
    );
    await assert.rejects(
      escrow.write.releaseDeal([1n], { account: client.account }),
      /InvalidDealStatus/,
    );
  });

  // ---------------------------------------------------------------------------
  // Test 4 (2.4): Unauthorized Access — Release/Cancel Revert & Decrypt Fails
  // ---------------------------------------------------------------------------
  void it('Test 4 (Unauthorized Access): blocks Vendor/outsider release & cancel and rejects unauthorized decryption', async function () {
    const { escrow, client, vendor, outsider, mintTo, fundDeal, decryptUint64AtBlock } =
      await deployFixture();

    await mintTo(client.account.address, 500_000_000n);
    await fundDeal(client, vendor.account.address, 300_000_000n);

    // Vendor cannot release or cancel
    await assert.rejects(
      escrow.write.releaseDeal([1n], { account: vendor.account }),
      /OnlyClient/,
    );
    await assert.rejects(
      escrow.write.cancelDeal([1n], { account: vendor.account }),
      /OnlyClient/,
    );

    // Random outsider cannot release or cancel
    await assert.rejects(
      escrow.write.releaseDeal([1n], { account: outsider.account }),
      /OnlyClient/,
    );
    await assert.rejects(
      escrow.write.cancelDeal([1n], { account: outsider.account }),
      /OnlyClient/,
    );

    // Non-existent deal reverts with DealNotFound
    await assert.rejects(escrow.read.getDeal([999n]), /DealNotFound/);
    await assert.rejects(
      escrow.write.releaseDeal([999n], { account: client.account }),
      /DealNotFound/,
    );
    await assert.rejects(
      escrow.write.cancelDeal([999n], { account: client.account }),
      /DealNotFound/,
    );

    // Unauthorized outsider cannot user-decrypt the deal amount (must fail on ACL, not timestamp)
    const deal = await escrow.read.getDeal([1n]);
    await assert.rejects(
      decryptUint64AtBlock(deal.amount, escrow.address, outsider.account.address),
      (err: unknown) => {
        const msg = String(err);
        assert.ok(!msg.includes('CleartextErrorStartTimestampInFuture'), msg);
        assert.ok(!msg.includes('startTimestamp is set in the future'), msg);
        assert.ok(!msg.includes('request has expired'), msg);
        return true;
      },
    );
  });

  // ---------------------------------------------------------------------------
  // Test 5 (2.5): ERC-7984 Silent Failure Protection (No Cross-Client Drain)
  // ---------------------------------------------------------------------------
  void it('Test 5 (ERC-7984 Silent Failure): records 0 on insufficient balance and releasing does NOT drain other clients funds', async function () {
    const {
      fhevm,
      publicClient,
      token,
      escrow,
      client,
      vendor,
      otherClient,
      otherVendor,
      mintTo,
      fundDeal,
      decryptUint64AtBlock,
      decryptTokenBalance,
    } = await deployFixture();

    const honestDeposit = 1_000_000_000n; // 1,000 cUSDC
    const attackerBalance = 100_000_000n; // 100 cUSDC
    const attackerOverfundAttempt = 500_000_000n; // 500 cUSDC (> balance!)

    // Honest Client A funds Deal #1 with 1,000 cUSDC
    await mintTo(client.account.address, honestDeposit);
    await fundDeal(client, vendor.account.address, honestDeposit);

    // Client B only has 100 cUSDC, tries to fund Deal #2 with 500 cUSDC -> ERC-7984 silently transfers 0
    await mintTo(otherClient.account.address, attackerBalance);
    await fundDeal(otherClient, otherVendor.account.address, attackerOverfundAttempt);

    const deal2 = await escrow.read.getDeal([2n]);

    // Stored deal.amount MUST decrypt to 0 for both Client B and Vendor B
    assert.equal(
      await decryptUint64AtBlock(deal2.amount, escrow.address, otherClient.account.address),
      0n,
    );
    assert.equal(
      await decryptUint64AtBlock(deal2.amount, escrow.address, otherVendor.account.address),
      0n,
    );

    // Client B's balance is untouched; Escrow still only holds Client A's 1,000 cUSDC
    assert.equal(await decryptTokenBalance(otherClient.account.address), attackerBalance);
    const escrowBalanceBefore = await token.read.confidentialBalanceOf([escrow.address]);
    assert.equal(
      await fhevm.cleartextDb.readUint64({ euint64: escrowBalanceBefore }),
      honestDeposit,
    );

    // Releasing Deal #2 transfers 0 to Vendor B and leaves Client A's 1,000 cUSDC untouched
    const release2Hash = await escrow.write.releaseDeal([2n], {
      account: otherClient.account,
    });
    await publicClient.waitForTransactionReceipt({ hash: release2Hash });

    assert.equal(await decryptTokenBalance(otherVendor.account.address), 0n);
    const escrowBalanceAfterAttack = await token.read.confidentialBalanceOf([escrow.address]);
    assert.equal(
      await fhevm.cleartextDb.readUint64({ euint64: escrowBalanceAfterAttack }),
      honestDeposit,
    );

    // Honest Client A can still release Deal #1 and Vendor A receives full 1,000 cUSDC
    const release1Hash = await escrow.write.releaseDeal([1n], {
      account: client.account,
    });
    await publicClient.waitForTransactionReceipt({ hash: release1Hash });

    assert.equal(await decryptTokenBalance(vendor.account.address), honestDeposit);
  });

  // ---------------------------------------------------------------------------
  // Test 6 (2.6): Option A ACL Delegation Cycle — Delegate -> Decrypt -> Revoke & Expiry
  // ---------------------------------------------------------------------------
  void it('Test 6 (Option A ACL Delegation): Client EOA delegates on Zama ACL, Auditor decrypts, then revocation & expiration block Auditor', async function () {
    const {
      provider,
      publicClient,
      escrow,
      ACLAddress,
      client,
      vendor,
      auditor,
      mintTo,
      fundDeal,
      decryptUint64AtBlock,
    } = await deployFixture();

    const dealAmount = 750_000_000n; // 750 cUSDC
    await mintTo(client.account.address, 1_000_000_000n);
    await fundDeal(client, vendor.account.address, dealAmount);

    const deal = await escrow.read.getDeal([1n]);

    const aclAsClient = getContract({
      address: ACLAddress,
      abi: ACL_ABI,
      client: { public: publicClient, wallet: client },
    });

    const assertAclReject = (err: unknown) => {
      const msg = String(err);
      assert.ok(!msg.includes('CleartextErrorStartTimestampInFuture'), msg);
      assert.ok(!msg.includes('startTimestamp is set in the future'), msg);
      assert.ok(!msg.includes('request has expired'), msg);
      return true;
    };

    // 1. Before delegation: Auditor cannot decrypt directly OR via delegation
    assert.equal(
      await aclAsClient.read.isHandleDelegatedForUserDecryption([
        client.account.address,
        auditor.account.address,
        escrow.address,
        deal.amount,
      ]),
      false,
    );
    await assert.rejects(
      decryptUint64AtBlock(
        deal.amount,
        escrow.address,
        auditor.account.address,
        client.account.address,
      ),
      assertAclReject,
    );

    // 2. Client EOA delegates read access directly on Zama ACL with future expiry
    const latestBlock = await publicClient.getBlock();
    const expiry1 = latestBlock.timestamp + 3600n;

    const delegateHash = await aclAsClient.write.delegateForUserDecryption([
      auditor.account.address,
      escrow.address,
      expiry1,
    ]);
    await publicClient.waitForTransactionReceipt({ hash: delegateHash });

    assert.equal(
      await aclAsClient.read.getUserDecryptionDelegationExpirationDate([
        client.account.address,
        auditor.account.address,
        escrow.address,
      ]),
      expiry1,
    );
    assert.equal(
      await aclAsClient.read.isHandleDelegatedForUserDecryption([
        client.account.address,
        auditor.account.address,
        escrow.address,
        deal.amount,
      ]),
      true,
    );

    // 3. Auditor decrypts Client's deal amount via delegated user decryption
    const auditorDecrypted = await decryptUint64AtBlock(
      deal.amount,
      escrow.address,
      auditor.account.address,
      client.account.address,
    );
    assert.equal(auditorDecrypted, dealAmount);

    // 4. Client EOA revokes delegation directly on Zama ACL -> Auditor decryption must fail
    const revokeHash = await aclAsClient.write.revokeDelegationForUserDecryption([
      auditor.account.address,
      escrow.address,
    ]);
    await publicClient.waitForTransactionReceipt({ hash: revokeHash });

    assert.equal(
      await aclAsClient.read.getUserDecryptionDelegationExpirationDate([
        client.account.address,
        auditor.account.address,
        escrow.address,
      ]),
      0n,
    );
    assert.equal(
      await aclAsClient.read.isHandleDelegatedForUserDecryption([
        client.account.address,
        auditor.account.address,
        escrow.address,
        deal.amount,
      ]),
      false,
    );
    await assert.rejects(
      decryptUint64AtBlock(
        deal.amount,
        escrow.address,
        auditor.account.address,
        client.account.address,
      ),
      assertAclReject,
    );

    // 5. Time expiration check: delegate with short expiry -> decrypt works -> warp past expiry -> fails
    const blockBeforeExpiryTest = await publicClient.getBlock();
    const shortExpiry = blockBeforeExpiryTest.timestamp + 60n;

    const delegate2Hash = await aclAsClient.write.delegateForUserDecryption([
      auditor.account.address,
      escrow.address,
      shortExpiry,
    ]);
    await publicClient.waitForTransactionReceipt({ hash: delegate2Hash });

    assert.equal(
      await decryptUint64AtBlock(
        deal.amount,
        escrow.address,
        auditor.account.address,
        client.account.address,
      ),
      dealAmount,
    );

    // Advance chain time past shortExpiry
    await provider.request({ method: 'evm_increaseTime', params: [120] });
    await provider.request({ method: 'evm_mine', params: [] });

    assert.equal(
      await aclAsClient.read.isHandleDelegatedForUserDecryption([
        client.account.address,
        auditor.account.address,
        escrow.address,
        deal.amount,
      ]),
      false,
    );
    await assert.rejects(
      decryptUint64AtBlock(
        deal.amount,
        escrow.address,
        auditor.account.address,
        client.account.address,
      ),
      assertAclReject,
    );
  });
});
