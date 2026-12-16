# EthProof — On-Chain Credential Verification

**Issue. Verify. Trust.**

EthProof is a blockchain-powered credential management and verification DApp built on Ethereum. It enables authorized issuers to issue and manage digital credentials, while allowing anyone to independently verify their authenticity directly on-chain.

🌐 **Live Demo:** https://ethproof.vercel.app/  
💻 **GitHub:** https://github.com/KrushnaSPPUDoT-code/ethproof  
🔗 **Network:** Ethereum Sepolia Testnet

---

## ✨ Features

### 1. Credential Management
- Issue digital credentials to wallet addresses.
- Assign credential types and unique credential IDs.
- View and manage issued credentials through the dashboard.
- Revoke credentials on-chain when necessary.

### 2. Public Credential Verification
- Verify credentials without connecting a wallet.
- Retrieve credential information using its ID.
- Check on-chain validity and revocation status.
- Independently verify records against Ethereum Sepolia.

### 3. Issuer Authorization
- Wallet-based authentication using MetaMask.
- Smart-contract-based issuer permissions.
- Authorized issuers can issue credentials.
- Contract owner can manage issuer authorization.

### 4. Evidence Verification
- Upload supporting evidence files.
- Generate SHA-256 hashes for evidence.
- Verify evidence integrity by comparing file hashes.
- Associate evidence hashes with credential records.

### 5. QR Codes & Sharing
- Generate QR codes for credentials.
- Share verification links.
- Allow third parties to access public credential verification.

### 6. Dashboard & User Experience
- Redesigned dashboard with a dedicated navigation system.
- Overview and quick-access feature sections.
- Credential management and verification interfaces.
- Galaxy-inspired visual design and responsive interface.

---

## 🛠️ Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, Vite 8 |
| Smart Contracts | Solidity |
| Blockchain | Ethereum Sepolia |
| Blockchain Development | Hardhat |
| Web3 Integration | Ethers.js 6 |
| Wallet | MetaMask |
| Icons | Lucide React |
| QR Generation | qrcode.react |
| Evidence Integrity | SHA-256 |
| Deployment | Vercel |
| Version Control | Git & GitHub |

---

## ⛓️ Smart Contract Deployment

**Network:** Ethereum Sepolia Testnet  
**Chain ID:** `11155111`

**Contract Address:**

`0x1e6Bb2917698870D35134785A0f6E0149a59Ea84`

[View Smart Contract on Etherscan](https://sepolia.etherscan.io/address/0x1e6Bb2917698870D35134785A0f6E0149a59Ea84)

**Deployment Transaction:**

[View Deployment Transaction](https://sepolia.etherscan.io/tx/0x45ca0f86290e1ab8725d9f77e17cf93a5be03145732bd5d9fb46d9378c019421)

### Core Smart Contract Functions

- `setIssuer(address, bool)` — Manage authorized issuers.
- `issueCredential(address, string, bytes32)` — Issue credentials with associated evidence hashes.
- `verifyCredential(uint256)` — Retrieve credential details and validity.
- `revokeCredential(uint256)` — Revoke an issued credential.

---

## 🚀 Run Locally

### Prerequisites
- Node.js and npm
- MetaMask browser extension
- Ethereum Sepolia network configured in MetaMask

### Installation

```bash
git clone https://github.com/KrushnaSPPUDoT-code/ethproof.git

cd ethproof

npm install
```

### Start Development Server

```bash
npm run dev
```

Open the local URL provided by Vite, usually:

`http://localhost:5173`

### Production Build

```bash
npm run build
```

The production build is generated in the `dist/` directory.

---

## 🌍 Deployment

EthProof is deployed on **Vercel** and connected to its GitHub repository for continuous deployment.

Live application: https://ethproof.vercel.app/

The frontend interacts with the existing Ethereum Sepolia smart contract. The contract is already deployed; frontend updates do not require redeploying it.

---

## 🔐 Network & Security Notes

- The application currently operates on Ethereum Sepolia Testnet.
- Credential issuance requires an authorized issuer wallet.
- Public verification does not require wallet connectivity.
- A connected wallet does not automatically receive issuer permissions.
- Sepolia is a test network; its assets have no intended real-world monetary value.

---

## 👩‍💻 Author

**Krushna Jagtap**  
B.Sc. Blockchain Technology

[GitHub Profile](https://github.com/KrushnaSPPUDoT-code)

---

*Built for the EFDEVCON × SPPU Hackathon and Project on Ethereum(Sem3)*
