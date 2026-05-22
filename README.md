# 💧 AquaToken Faucet — ERC-20 Token DApp

A full-stack decentralized application (DApp) that distributes ERC-20 tokens with enforced rate limits. Built with Solidity, Hardhat, React, and ethers.js. Fully containerized with Docker.

![Solidity](https://img.shields.io/badge/Solidity-0.8.20-363636?logo=solidity)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react)
![Hardhat](https://img.shields.io/badge/Hardhat-2.19-FFF100?logo=hardhat)
![Docker](https://img.shields.io/badge/Docker-Ready-2496ED?logo=docker)
![License](https://img.shields.io/badge/License-MIT-green)

---

## 📋 Table of Contents

- [Overview](#overview)
- [Architecture](#architecture)
- [Deployed Contracts](#deployed-contracts)
- [Quick Start](#quick-start)
- [Configuration](#configuration)
- [Smart Contracts](#smart-contracts)
- [Frontend](#frontend)
- [Testing](#testing)
- [Docker Deployment](#docker-deployment)
- [Design Decisions](#design-decisions)
- [Security Considerations](#security-considerations)
- [Evaluation Interface](#evaluation-interface)
- [Known Limitations](#known-limitations)

---

## Overview

**AquaToken Faucet** is a token distribution system deployed on Sepolia testnet. Users connect their MetaMask wallet and claim **100 AQUA** tokens per request, subject to:

- ⏱️ **24-hour cooldown** between consecutive claims
- 🔒 **1,000 AQUA lifetime limit** per address (10 claims total)
- ⏸️ **Admin pause** functionality for emergency control

All rate limits are enforced **on-chain** — no centralized backend required.

### Application Preview

![AquaToken Faucet DApp](screenshots/dapp-preview.png)

---

## Architecture

```
┌──────────────────────────────────────────────────────┐
│                    Frontend (React)                   │
│  ┌─────────────┐  ┌──────────────┐  ┌─────────────┐ │
│  │   Wallet     │  │   Contract   │  │   Eval      │ │
│  │   Manager    │  │   Interface  │  │   Interface  │ │
│  │  (EIP-1193)  │  │  (ethers.js) │  │ (__EVAL__)  │ │
│  └──────┬───────┘  └──────┬───────┘  └─────────────┘ │
│         │                 │                           │
│         ▼                 ▼                           │
│  ┌─────────────────────────────────────┐              │
│  │      BrowserProvider / Signer       │              │
│  └──────────────┬──────────────────────┘              │
└─────────────────┼────────────────────────────────────┘
                  │  JSON-RPC
                  ▼
┌──────────────────────────────────────────────────────┐
│              Sepolia Testnet (Ethereum)               │
│                                                       │
│  ┌─────────────────┐     ┌──────────────────────┐    │
│  │   AquaToken     │◄────│   TokenFaucet         │    │
│  │   (ERC-20)      │     │   (Rate Limiter)      │    │
│  │                 │     │                        │    │
│  │ • balanceOf()   │     │ • requestTokens()     │    │
│  │ • transfer()    │     │ • canClaim()           │    │
│  │ • approve()     │     │ • remainingAllowance() │    │
│  │ • mint() [faucet│     │ • setPaused() [admin]  │    │
│  │   only]         │     │                        │    │
│  └─────────────────┘     └──────────────────────┘    │
└──────────────────────────────────────────────────────┘
```

### Component Interaction Flow

1. **User** connects MetaMask wallet → Frontend reads wallet address
2. **Frontend** queries `canClaim()`, `remainingAllowance()`, `balanceOf()` via JSON-RPC
3. **User** clicks "Claim" → Frontend calls `requestTokens()` via signer
4. **Faucet contract** validates (cooldown, limit, pause) → calls `token.mint()`
5. **Token contract** mints tokens, emits `Transfer` event
6. **Frontend** detects event / refreshes data → updates UI

---

## Deployed Contracts

> **Network:** Sepolia Testnet

| Contract | Address | Etherscan |
|----------|---------|-----------|
| AquaToken (ERC-20) | `<DEPLOYED_TOKEN_ADDRESS>` | [View on Etherscan](https://sepolia.etherscan.io/address/<DEPLOYED_TOKEN_ADDRESS>) |
| TokenFaucet | `<DEPLOYED_FAUCET_ADDRESS>` | [View on Etherscan](https://sepolia.etherscan.io/address/<DEPLOYED_FAUCET_ADDRESS>) |

> **Note:** Replace `<DEPLOYED_TOKEN_ADDRESS>` and `<DEPLOYED_FAUCET_ADDRESS>` with actual addresses after deployment.
> Run `npm run deploy:sepolia` to deploy and the script will auto-verify on Etherscan.

---

## Quick Start

### Prerequisites

- [Node.js](https://nodejs.org/) v18+ (v20 recommended)
- [MetaMask](https://metamask.io/) browser extension
- [Docker](https://www.docker.com/) (for containerized deployment)
- Sepolia testnet ETH (get from [Sepolia Faucet](https://sepoliafaucet.com/))

### Option 1: Docker (Recommended)

```bash
# Clone the repository
git clone <repo-url>
cd ERC-Token

# Configure environment
cp .env.example .env
# Edit .env with your values (RPC URL, contract addresses)

# Start the application
docker compose up --build

# Access at http://localhost:3000
```

### Option 2: Local Development

```bash
# Install contract dependencies
npm install

# Compile contracts
npx hardhat compile

# Run tests (45 tests)
npx hardhat test

# Deploy to Sepolia
npx hardhat run scripts/deploy.js --network sepolia

# Install frontend dependencies
cd frontend
npm install

# Start dev server
npm run dev
# Access at http://localhost:3000
```

---

## Configuration

### Environment Variables

| Variable | Description | Example |
|----------|-------------|---------|
| `SEPOLIA_RPC_URL` | Sepolia JSON-RPC endpoint | `https://sepolia.infura.io/v3/YOUR_KEY` |
| `DEPLOYER_PRIVATE_KEY` | Wallet private key for deployment | `0xabcdef...` |
| `ETHERSCAN_API_KEY` | Etherscan API key for verification | `YOUR_API_KEY` |
| `VITE_RPC_URL` | RPC URL for frontend | `https://sepolia.infura.io/v3/YOUR_KEY` |
| `VITE_TOKEN_ADDRESS` | Deployed AquaToken address | `0x...` |
| `VITE_FAUCET_ADDRESS` | Deployed TokenFaucet address | `0x...` |

---

## Smart Contracts

### AquaToken (`contracts/Token.sol`)

An ERC-20 token built on OpenZeppelin's audited implementation.

| Property | Value |
|----------|-------|
| Name | AquaToken |
| Symbol | AQUA |
| Decimals | 18 |
| Max Supply | 1,000,000 AQUA |
| Minting | Restricted to faucet contract only |

**Key Features:**
- Fixed maximum supply enforced on-chain
- Faucet-only minting via `onlyMinter` modifier
- Admin can update minter address (for contract upgrades)
- Full ERC-20 compliance (transfer, approve, allowance, transferFrom)

### TokenFaucet (`contracts/TokenFaucet.sol`)

Rate-limited token distribution contract.

| Parameter | Value | Rationale |
|-----------|-------|-----------|
| `FAUCET_AMOUNT` | 100 AQUA (100 × 10¹⁸) | Generous per-claim amount for testing |
| `COOLDOWN_TIME` | 24 hours (86,400 seconds) | Prevents spam while allowing daily claims |
| `MAX_CLAIM_AMOUNT` | 1,000 AQUA (1,000 × 10¹⁸) | 10 lifetime claims per address |

**Required Public Functions:**
- `requestTokens()` — Claim tokens (reverts if conditions not met)
- `canClaim(address)` — Returns boolean eligibility
- `remainingAllowance(address)` — Returns remaining lifetime allowance
- `isPaused()` — Returns pause state
- `setPaused(bool)` — Admin-only pause control

**Events:**
- `TokensClaimed(address indexed user, uint256 amount, uint256 timestamp)`
- `FaucetPaused(bool paused)`

**Revert Messages:**
- `"TokenFaucet: faucet is currently paused"`
- `"TokenFaucet: cooldown period not elapsed"`
- `"TokenFaucet: lifetime claim limit reached"`
- `"AquaToken: would exceed max supply"` (from token contract)

---

## Frontend

### Tech Stack

| Technology | Purpose |
|------------|---------|
| React 19 | UI framework |
| Vite | Build tool & dev server |
| ethers.js v6 | Blockchain interactions |
| Vanilla CSS | Styling (glassmorphism design) |

### Features

- 🦊 MetaMask wallet connection & disconnection
- 💰 Real-time token balance display
- ⏱️ Live cooldown countdown timer
- 📊 Lifetime usage progress bar
- 🔔 Toast notifications for all operations
- 🔗 Transaction hash links to Etherscan
- ⚡ Auto-refresh every 15 seconds + event-driven updates
- 📱 Fully responsive design

### Evaluation Interface

The frontend exposes `window.__EVAL__` for programmatic testing:

```javascript
// Connect wallet → returns address string
await window.__EVAL__.connectWallet()

// Claim tokens → returns tx hash string
await window.__EVAL__.requestTokens()

// Query balance → returns string (base units)
await window.__EVAL__.getBalance("0x...")

// Check eligibility → returns boolean
await window.__EVAL__.canClaim("0x...")

// Remaining allowance → returns string (base units)
await window.__EVAL__.getRemainingAllowance("0x...")

// Contract addresses → returns { token: "0x...", faucet: "0x..." }
await window.__EVAL__.getContractAddresses()
```

---

## Testing

### Smart Contract Tests (45 tests)

```bash
npx hardhat test
```

**Coverage:**

| Category | Tests | Description |
|----------|-------|-------------|
| Token Basics | 13 | Name, symbol, decimals, supply, minting, ERC-20 ops |
| Successful Claims | 6 | First claim, after cooldown, multi-user |
| Cooldown | 3 | Immediate re-claim, just before boundary, at boundary |
| Lifetime Limits | 4 | Up to limit, exceeding limit, allowance tracking |
| canClaim | 5 | Fresh, cooldown, post-cooldown, limit reached, paused |
| Pause Mechanism | 8 | Admin pause/unpause, events, access control |
| Edge Cases | 3 | Zero balances, independent cooldowns/limits |

**Time manipulation:** Tests use Hardhat's `time.increase()` to simulate 24-hour cooldowns without waiting.

---

## Docker Deployment

### Build & Run

```bash
docker compose up --build
```

- Frontend served at **http://localhost:3000**
- Health endpoint at **http://localhost:3000/health** (returns HTTP 200)
- Application ready within 60 seconds

### Architecture

- **Build stage:** Node.js 20 Alpine — compiles React with Vite
- **Serve stage:** Nginx Alpine — serves static files with SPA routing
- Healthcheck runs every 10 seconds via `curl`

---

## Design Decisions

### Token Economics

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Max Supply | 1M AQUA | Large enough for many users on testnet |
| Per Claim | 100 AQUA | Meaningful amount for testing token transfers |
| Lifetime Cap | 1,000 AQUA | 10 claims per address — enough to test, prevents abuse |
| Cooldown | 24 hours | Standard faucet interval, discourages sybil attacks |
| Decimals | 18 | Standard ERC-20 convention |

### Architecture Choices

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Contract Framework | Hardhat | Mature ecosystem, excellent testing with time manipulation |
| Token Base | OpenZeppelin ERC20 | Audited, battle-tested implementation |
| Frontend | React + Vite | Fast HMR, modern build tooling |
| Blockchain Library | ethers.js v6 | Type-safe, clean API, smaller bundle than web3.js |
| Styling | Vanilla CSS | Full control over glassmorphism design, no extra deps |
| Docker Serve | Nginx | Lightweight, fast static file serving |

### Deployment Strategy

The deployment script uses **deterministic address prediction** via `ethers.getCreateAddress()` to resolve the circular dependency (Token needs Faucet address for minter, Faucet needs Token address). This avoids a second transaction to set the minter post-deployment.

---

## Security Considerations

1. **Checks-Effects-Interactions Pattern**: In `requestTokens()`, state variables (`lastClaimAt`, `totalClaimed`) are updated *before* the external `token.mint()` call, preventing reentrancy.

2. **Access Control**: Only the designated minter (faucet) can mint tokens. Only the admin can pause/unpause. Enforced via modifiers.

3. **Overflow Protection**: Solidity 0.8.20 has built-in overflow/underflow checks. No need for SafeMath.

4. **Input Validation**: Constructor validates non-zero addresses. All public functions validate preconditions before execution.

5. **Fixed Constants**: `FAUCET_AMOUNT`, `COOLDOWN_TIME`, and `MAX_CLAIM_AMOUNT` are immutable constants — cannot be changed after deployment.

6. **Event Emission**: All state changes emit events for off-chain monitoring and transparency.

7. **Clear Revert Messages**: Every revert condition has a descriptive message for debugging.

---

## Known Limitations

1. **Single Admin**: Only the deployer is admin. No multi-sig or role transfer mechanism.
2. **No Upgradability**: Contracts are not upgradeable (proxy pattern not used). This is intentional for simplicity and transparency.
3. **MetaMask Only**: Frontend tested with MetaMask. Other EIP-1193 wallets should work but are untested.
4. **Sepolia Only**: Configured for Sepolia testnet. Change RPC URL and redeploy for other networks.
5. **No Admin UI**: Pause/unpause must be done via direct contract interaction (Etherscan or script).
6. **Clock Dependency**: Cooldown relies on `block.timestamp`, which has ~12-second granularity on Ethereum.

---

## Project Structure

```
ERC-Token/
├── contracts/
│   ├── Token.sol              # AquaToken ERC-20 contract
│   └── TokenFaucet.sol        # Faucet with rate limiting
├── test/
│   └── TokenFaucet.test.js    # 45 comprehensive tests
├── scripts/
│   └── deploy.js              # Deployment + Etherscan verification
├── frontend/
│   ├── src/
│   │   ├── App.jsx            # Main React component
│   │   ├── index.css          # Premium dark design system
│   │   ├── main.jsx           # React entry point
│   │   └── utils/
│   │       ├── contracts.js   # ABIs and addresses
│   │       ├── wallet.js      # ethers.js wallet integration
│   │       └── eval.js        # window.__EVAL__ interface
│   ├── index.html             # HTML template with SEO
│   ├── vite.config.js         # Vite configuration
│   ├── nginx.conf             # Nginx config for Docker
│   ├── Dockerfile             # Multi-stage Docker build
│   └── package.json           # Frontend dependencies
├── docker-compose.yml         # Container orchestration
├── hardhat.config.js          # Hardhat configuration
├── .env.example               # Environment template
├── .gitignore                 # Git ignore rules
├── package.json               # Root dependencies
└── README.md                  # This documentation
```

---

## License

MIT License — See [LICENSE](LICENSE) for details.
