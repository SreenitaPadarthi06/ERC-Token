import { ethers } from "ethers";
import {
  TOKEN_ABI,
  FAUCET_ABI,
  TOKEN_ADDRESS,
  FAUCET_ADDRESS,
  RPC_URL,
} from "./contracts";

// ──────────────────────── Provider / Signer ────────────────────────

/**
 * Get a read-only JSON-RPC provider (for querying without wallet).
 */
export function getReadProvider() {
  return new ethers.JsonRpcProvider(RPC_URL);
}

/**
 * Get a BrowserProvider connected to the user's wallet (MetaMask, etc.).
 */
export function getBrowserProvider() {
  if (!window.ethereum) {
    throw new Error("No Ethereum wallet detected. Please install MetaMask.");
  }
  return new ethers.BrowserProvider(window.ethereum);
}

/**
 * Get a signer from the browser wallet.
 */
export async function getSigner() {
  const provider = getBrowserProvider();
  return provider.getSigner();
}

// ──────────────────────── Contract Instances ────────────────────────

export function getTokenContract(signerOrProvider) {
  return new ethers.Contract(TOKEN_ADDRESS, TOKEN_ABI, signerOrProvider);
}

export function getFaucetContract(signerOrProvider) {
  return new ethers.Contract(FAUCET_ADDRESS, FAUCET_ABI, signerOrProvider);
}

// ──────────────────────── Wallet ────────────────────────

/**
 * Connect to MetaMask, returns array of connected addresses.
 */
export async function connectWallet() {
  if (!window.ethereum) {
    throw new Error("No Ethereum wallet detected. Please install MetaMask.");
  }
  const accounts = await window.ethereum.request({
    method: "eth_requestAccounts",
  });
  return accounts[0];
}

/**
 * Disconnect wallet (clear local state — EIP-1193 has no formal disconnect).
 */
export function disconnectWallet() {
  // MetaMask doesn't support programmatic disconnect;
  // we just clear our app state.
  return true;
}

// ──────────────────────── Read Functions ────────────────────────

export async function getBalance(address) {
  const provider = getReadProvider();
  const token = getTokenContract(provider);
  const balance = await token.balanceOf(address);
  return balance.toString();
}

export async function canClaim(address) {
  const provider = getReadProvider();
  const faucet = getFaucetContract(provider);
  return faucet.canClaim(address);
}

export async function getRemainingAllowance(address) {
  const provider = getReadProvider();
  const faucet = getFaucetContract(provider);
  const allowance = await faucet.remainingAllowance(address);
  return allowance.toString();
}

export async function getLastClaimAt(address) {
  const provider = getReadProvider();
  const faucet = getFaucetContract(provider);
  const ts = await faucet.lastClaimAt(address);
  return Number(ts);
}

export async function getCooldownTime() {
  const provider = getReadProvider();
  const faucet = getFaucetContract(provider);
  const cd = await faucet.COOLDOWN_TIME();
  return Number(cd);
}

export async function getFaucetAmount() {
  const provider = getReadProvider();
  const faucet = getFaucetContract(provider);
  const amt = await faucet.FAUCET_AMOUNT();
  return amt.toString();
}

export async function getIsPaused() {
  const provider = getReadProvider();
  const faucet = getFaucetContract(provider);
  return faucet.isPaused();
}

// ──────────────────────── Write Functions ────────────────────────

export async function requestTokens() {
  const signer = await getSigner();
  const faucet = getFaucetContract(signer);
  const tx = await faucet.requestTokens();
  const receipt = await tx.wait();
  return tx.hash;
}

// ──────────────────────── Event Listener ────────────────────────

export function listenToClaimEvents(callback) {
  const provider = getReadProvider();
  const faucet = getFaucetContract(provider);
  faucet.on("TokensClaimed", (user, amount, timestamp) => {
    callback({ user, amount: amount.toString(), timestamp: Number(timestamp) });
  });
  return () => faucet.removeAllListeners("TokensClaimed");
}
