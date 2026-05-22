import {
  connectWallet as _connectWallet,
  requestTokens as _requestTokens,
  getBalance as _getBalance,
  canClaim as _canClaim,
  getRemainingAllowance as _getRemainingAllowance,
} from "./wallet";
import { TOKEN_ADDRESS, FAUCET_ADDRESS } from "./contracts";

/**
 * Evaluation interface — exposed on window.__EVAL__ for automated testing.
 * All numeric values are returned as strings to handle large numbers.
 * Functions throw descriptive errors on failure.
 */
window.__EVAL__ = {
  /**
   * Trigger wallet connection and return the connected address.
   * @returns {Promise<string>} Ethereum address (checksummed)
   */
  connectWallet: async () => {
    try {
      const address = await _connectWallet();
      if (!address) throw new Error("No address returned from wallet");
      return address;
    } catch (err) {
      throw new Error(`connectWallet failed: ${err.message}`);
    }
  },

  /**
   * Call faucet.requestTokens(), wait for confirmation, return tx hash.
   * @returns {Promise<string>} Transaction hash
   */
  requestTokens: async () => {
    try {
      const txHash = await _requestTokens();
      if (!txHash) throw new Error("No transaction hash returned");
      return txHash;
    } catch (err) {
      // Parse revert reasons from the error
      const reason = parseRevertReason(err);
      throw new Error(`requestTokens failed: ${reason}`);
    }
  },

  /**
   * Query token balance for an address.
   * @param {string} address
   * @returns {Promise<string>} Balance in base units (wei)
   */
  getBalance: async (address) => {
    try {
      if (!address) throw new Error("Address is required");
      return await _getBalance(address);
    } catch (err) {
      throw new Error(`getBalance failed: ${err.message}`);
    }
  },

  /**
   * Check if an address can currently claim tokens.
   * @param {string} address
   * @returns {Promise<boolean>}
   */
  canClaim: async (address) => {
    try {
      if (!address) throw new Error("Address is required");
      return await _canClaim(address);
    } catch (err) {
      throw new Error(`canClaim failed: ${err.message}`);
    }
  },

  /**
   * Get remaining lifetime claim allowance.
   * @param {string} address
   * @returns {Promise<string>} Remaining amount in base units
   */
  getRemainingAllowance: async (address) => {
    try {
      if (!address) throw new Error("Address is required");
      return await _getRemainingAllowance(address);
    } catch (err) {
      throw new Error(`getRemainingAllowance failed: ${err.message}`);
    }
  },

  /**
   * Return deployed contract addresses.
   * @returns {Promise<{token: string, faucet: string}>}
   */
  getContractAddresses: async () => {
    return {
      token: TOKEN_ADDRESS,
      faucet: FAUCET_ADDRESS,
    };
  },
};

/**
 * Parse revert reason from ethers.js error object.
 */
function parseRevertReason(err) {
  if (err?.reason) return err.reason;
  if (err?.data?.message) return err.data.message;
  if (err?.message?.includes("user rejected")) return "Transaction rejected by user";
  if (err?.message?.includes("insufficient funds")) return "Insufficient ETH for gas";
  return err?.message || "Unknown error";
}
