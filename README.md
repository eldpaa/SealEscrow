# SealEscrow

**Confidential B2B Milestone Escrow on BNB Smart Chain Testnet (Chain ID `97`)**

SealEscrow lets Web3 teams fund contractor milestone escrows using encrypted **ERC-7984 (`cUSDCMock`)** balances powered by **Zama FHEVM** — keeping exact compensation and burn rates hidden from public block explorers while giving **Client**, **Vendor**, and **authorized Auditors** verifiable, revocable read access for accounting and tax compliance.

- **Live App (Vercel):** https://sealescrow.vercel.app
- **Verified Smart Contract (Sourcify Exact Match):** https://sourcify.dev/server/repo-ui/97/0xB211039f1AEEBA5115934EfFab758CCD0773B9fc
- **Contract on BscScan Testnet:** https://testnet.bscscan.com/address/0xB211039f1AEEBA5115934EfFab758CCD0773B9fc
- **Hackathon:** BNB Privacy Hackathon (HackQuest) — Track: Zama (Confidential Onchain Finance)

---

## Problem & Solution

| Approach | Vendor Rate Privacy | Proof of Locked Funds | Accountant / Tax Compliance |
| --- | --- | --- | --- |
| Standard ERC-20 / USDC Transfer | Publicly exposed forever | Public | Public |
| Privacy Mixers | Hidden | Hard to verify on-chain | Blocked / high compliance risk |
| **SealEscrow (Zama FHEVM + ERC-7984)** | **Encrypted on-chain (`euint64`)** | **Client & Vendor verify privately** | **Time-bounded, revocable read access** |

### How SealEscrow Works
1. **1-Tx Confidential Funding:** Client encrypts the deal amount client-side (WASM via `@zama-fhe/sdk`) and calls `cUSDCMock.confidentialTransferAndCall(...)`. `SealEscrow.onConfidentialTransferReceived(...)` records the **actual transferred encrypted handle** and grants persistent ACL permissions to the contract, Client, and Vendor.
2. **Private Verification & Settlement:** Vendor verifies locked funds by decrypting the deal handle via Zama KMS user decryption. Client can either `releaseDeal(dealId)` to pay the Vendor or `cancelDeal(dealId)` to refund the full encrypted balance.
3. **Option A — Revocable Auditor Delegation:** Instead of routing delegation through the escrow contract (which reverts with `SenderCannotBeContractAddress` under Zama FHEVM), the Client's EOA calls `delegateForUserDecryption` / `revokeDelegationForUserDecryption` **directly on Zama's official ACL contract** with a Unix expiration timestamp.

---

## Architecture

```mermaid
flowchart LR
    C["Client Wallet (EOA)"] -->|"1. Encrypt amount (WASM)"| SDK["@zama-fhe/sdk"]
    SDK -->|"2. confidentialTransferAndCall()"| T["cUSDCMock (ERC-7984)"]
    T -->|"3. onConfidentialTransferReceived(amount)"| E["SealEscrow.sol"]
    E -->|"FHE.allowThis + allow(client, vendor)"| ACL["Zama ACL Contract"]
    C -->|"Option A: delegateForUserDecryption(expiry)\n/ revokeDelegationForUserDecryption()"| ACL
    V["Vendor Wallet"] -->|"Private User Decrypt"| ACL
    A["Auditor / CPA Wallet"] -->|"Time-Bounded Read Decrypt"| ACL
    E -->|"releaseDeal / cancelDeal"| T
```

### Security & Engineering Highlights
- **ERC-7984 Silent-Failure Protection:** Under OpenZeppelin ERC-7984, transfers exceeding balance do not revert — they silently transfer an encrypted `0`. `SealEscrow` stores the `amount` handle returned by the ERC-7984 callback directly, ensuring releasing an underfunded deal can never drain other clients' escrowed funds.
- **Strict Option A ACL Delegation:** Zero auditor grant/revoke functions live on `SealEscrow.sol`; all user-decryption delegations execute directly between the Client EOA and Zama's ACL contract (`0x9Adac873Ae2f737AF011f0778305Cff0B220ac36`).
- **CEI & Reentrancy Protection:** `ReentrancyGuard` + state status updates (`Funded` → `Released` / `Cancelled`) strictly precede external `token.confidentialTransfer(...)` calls.
- **Zero-Server Client Architecture:** Static React SPA hosted on Vercel with `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp` headers enabled for threaded WASM encryption (`encrypt.worker.js`).
- **Multi-Wallet Support (EIP-6963):** Auto-detects installed browser wallets and supports MetaMask, Trust Wallet, OKX Wallet, Coinbase Wallet, Rabby Wallet, and Bitget Wallet with HTTPS fallback RPCs on BSC Testnet (Chain ID `97`).

---

## Honest Threat Model

SealEscrow intentionally balances **commercial confidentiality** with **AML / auditability**. It does **not** claim to be an anonymous payment mixer.

| Data Element | On-Chain Visibility | Reason |
| --- | --- | --- |
| Deal amount (`euint64` handle) | **Encrypted** | Protects contractor rates, salaries, and burn rate |
| Client & Vendor `cUSDCMock` balances | **Encrypted** | Prevents treasury snooping & negotiation leverage |
| Wallet addresses (`client`, `vendor`, `auditor`) | Public | Enables verifiable counterparty identity & AML compliance |
| Deal ID, status (`Funded` / `Released` / `Cancelled`), timestamp | Public | Provides clean event indexing and audit trail |
| Invoice memo reference | Optional `keccak256` hash (`memoHash`) | Prevents leaking off-chain invoice text |

**Known Testnet / v1 Limitations**
- Supports Zama's official `cUSDCMock` (ERC-7984, 6 decimals) on BSC Testnet only.
- Single full release or cancel per deal (no partial milestone tranches or dispute arbitration in v1).
- Depends on Zama Testnet Relayer / KMS availability for client-side encryption and user decryption.
- `SealEscrow` is unaudited hackathon software built for **BSC Testnet** — do not use with mainnet funds.

---

## Deployed BSC Testnet Addresses (Chain ID `97`)

| Contract | Address | Source |
| --- | --- | --- |
| **SealEscrow** | `0xB211039f1AEEBA5115934EfFab758CCD0773B9fc` | Deployed & verified (Block `150008089`, Protocol ID `10001`) |
| **cUSDCMock** (ERC-7984 Proxy) | `0xbD875FBC6048461f703691793049Da082CeF9e78` | Official Zama Protocol Registry (`bscTestnet`) |
| **USDCMock** (ERC-20 Underlying) | `0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC` | Official Zama Protocol Registry (`bscTestnet`) |
| **ACL** (`BNB_ACL_HOST`) | `0x9Adac873Ae2f737AF011f0778305Cff0B220ac36` | Official Zama Protocol Registry (`bscTestnet`) |
| **FHEVMExecutor** | `0x24f6bBCd97E2FE90E43cb9C32B89A9828d8Ece08` | Official Zama Protocol Registry (`bscTestnet`) |
| **KMSVerifier** | `0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB` | Official Zama Protocol Registry (`bscTestnet`) |
| **InputVerifier** | `0xDd378841F0125656b97818d9d371e1027Df4c424` | Official Zama Protocol Registry (`bscTestnet`) |

### Verified End-to-End Proof Transactions (Deal #1)
- **Deploy SealEscrow:** [`0xe15d4f...81495`](https://testnet.bscscan.com/tx/0xe15d4f1583dbb01b41a5fb07daf6c38d66f2669ef37cef86547b9e0146581495)
- **Mint USDCMock:** [`0x38e15d...404ea9`](https://testnet.bscscan.com/tx/0x38e15d92a814d736ae104e66d8456a717a377718a540ecb4d7290fb26b404ea9)
- **Approve USDCMock:** [`0x3d734d...d45d10`](https://testnet.bscscan.com/tx/0x3d734df2809c7760fd6118f5420af0f3dcc1af4a0f4a5d207f260464a2d45d10)
- **Wrap to cUSDCMock:** [`0x01f32c...11e7a`](https://testnet.bscscan.com/tx/0x01f32c47c768895f0eab82f4a0757d6620b9bb4338eba15dacd7f39ccd511e7a)
- **Fund Deal #1 (1-Tx Callback):** [`0xd8b3b6...37df9`](https://testnet.bscscan.com/tx/0xd8b3b62871739d73648b6c205a49ae0b8d8fcdd42440f31733c772faf6d37df9) (Encrypted handle: `0xd468a585ab1abfb77d727e3430d5275f33d3f3fe3cff00000000000000610500`)
- **Release Deal #1:** [`0x8a6aaf...6145`](https://testnet.bscscan.com/tx/0x8a6aafe1fa261fb84620534b307c312cc13b91d9a3df2e2cc4b66caa5b836145)

---

## Repository Structure

```text
SealEscrow/
├── contracts/          # Hardhat v3 + Solidity 0.8.27 (@fhevm/solidity, ERC-7984)
│   ├── contracts/      # SealEscrow.sol + local mocks
│   ├── deploy/         # BSC Testnet deploy & E2E interaction scripts
│   ├── exports/        # Exported ABIs & verified BSC Testnet manifest JSONs
│   └── test/           # Unit, silent-failure, auth & ACL delegation tests
├── frontend/           # React 18 + TypeScript + Vite 5 + Tailwind v3 + shadcn/ui
│   ├── public/         # favicon.svg & official local wallet SVGs
│   ├── src/            # HeaderBar, ClientTab, VendorTab, AuditorTab, WalletModal
│   └── vercel.json     # COOP / COEP headers for Zama WASM worker
└── demo-video/         # Remotion 4 founder demo source (60s 1080p)
```

---

## Local Setup

> Package manager is locked to **`npm`** (`package-lock.json`). Never commit `.env` files, private keys, or wallet mnemonics.

### 1. Smart Contracts & Tests (`contracts/`)
```bash
cd contracts
npm install
cp .env.example .env   # Fill PRIVATE_KEY & RPC only for testnet deployments
npm run compile
npm test               # Runs Hardhat tests including ERC-7984 silent-failure & ACL cycle
```

### 2. Frontend (`frontend/`)
```bash
cd frontend
npm install
npm run typecheck
npm run dev            # Copies encrypt.worker.js and starts Vite on http://localhost:5173
```

To build for production:
```bash
npm run build
```

---

## Roadmap (v2)

- **Multi-token ERC-7984 Support:** Extend escrow settlement beyond `cUSDCMock` to support additional confidential tokens (e.g., `cUSDT`, `cBTC`, wrapped confidential assets) once official deployments exist on BNB Chain.
- **Multi-Milestone Partial Releases:** Split a single engagement into sequential encrypted milestones.
- **WalletConnect / Reown AppKit QR Flow:** Optional QR pairing for mobile-to-desktop connections alongside EIP-6963 browser discovery.
- **Independent Smart Contract Audit & Mainnet Readiness.**

---

## License

MIT
