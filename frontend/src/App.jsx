import { useState, useEffect, useCallback, useRef } from "react";
import { ethers } from "ethers";
import {
  connectWallet,
  disconnectWallet,
  getBalance,
  canClaim,
  getRemainingAllowance,
  getLastClaimAt,
  getCooldownTime,
  getFaucetAmount,
  getIsPaused,
  requestTokens,
  listenToClaimEvents,
} from "./utils/wallet";

// Import eval interface to expose window.__EVAL__
import "./utils/eval";

function App() {
  // ── State ──
  const [account, setAccount] = useState(null);
  const [balance, setBalance] = useState("0");
  const [claimable, setClaimable] = useState(false);
  const [remaining, setRemaining] = useState("0");
  const [cooldownEnd, setCooldownEnd] = useState(0);
  const [timeLeft, setTimeLeft] = useState(0);
  const [faucetAmount, setFaucetAmount] = useState("0");
  const [maxClaim, setMaxClaim] = useState("0");
  const [isPaused, setIsPaused] = useState(false);
  const [loading, setLoading] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [txHash, setTxHash] = useState(null);
  const toastIdRef = useRef(0);

  // ── Toasts ──
  const addToast = useCallback((type, message) => {
    const id = ++toastIdRef.current;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 6000);
    return id;
  }, []);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // ── Data Refresh ──
  const refreshData = useCallback(
    async (addr) => {
      if (!addr) return;
      try {
        const [bal, can, rem, lastClaim, cd, amt, paused] = await Promise.all([
          getBalance(addr),
          canClaim(addr),
          getRemainingAllowance(addr),
          getLastClaimAt(addr),
          getCooldownTime(),
          getFaucetAmount(),
          getIsPaused(),
        ]);

        setBalance(bal);
        setClaimable(can);
        setRemaining(rem);
        setFaucetAmount(amt);
        setIsPaused(paused);

        // Max claim from remaining + what's already claimed
        // remaining = MAX - totalClaimed, so MAX = remaining + (totalClaimed = MAX - remaining ... no)
        // We'll just read the constant — it's always 1000 AQUA
        setMaxClaim(ethers.parseEther("1000").toString());

        if (lastClaim > 0) {
          setCooldownEnd(lastClaim + cd);
        } else {
          setCooldownEnd(0);
        }
      } catch (err) {
        console.error("Error refreshing data:", err);
      }
    },
    []
  );

  // ── Cooldown Countdown ──
  useEffect(() => {
    const interval = setInterval(() => {
      if (cooldownEnd > 0) {
        const now = Math.floor(Date.now() / 1000);
        const left = cooldownEnd - now;
        setTimeLeft(left > 0 ? left : 0);
      } else {
        setTimeLeft(0);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [cooldownEnd]);

  // ── Wallet Events ──
  useEffect(() => {
    if (!window.ethereum) return;

    const handleAccountsChanged = (accounts) => {
      if (accounts.length === 0) {
        setAccount(null);
        resetState();
      } else {
        setAccount(accounts[0]);
        refreshData(accounts[0]);
      }
    };

    const handleChainChanged = () => {
      window.location.reload();
    };

    window.ethereum.on("accountsChanged", handleAccountsChanged);
    window.ethereum.on("chainChanged", handleChainChanged);

    // Check if already connected
    window.ethereum
      .request({ method: "eth_accounts" })
      .then((accounts) => {
        if (accounts.length > 0) {
          setAccount(accounts[0]);
          refreshData(accounts[0]);
        }
      })
      .catch(console.error);

    return () => {
      window.ethereum.removeListener("accountsChanged", handleAccountsChanged);
      window.ethereum.removeListener("chainChanged", handleChainChanged);
    };
  }, [refreshData]);

  // ── Event Listener ──
  useEffect(() => {
    const unsubscribe = listenToClaimEvents((event) => {
      if (account && event.user.toLowerCase() === account.toLowerCase()) {
        refreshData(account);
      }
    });
    return unsubscribe;
  }, [account, refreshData]);

  // ── Periodic refresh ──
  useEffect(() => {
    if (!account) return;
    const interval = setInterval(() => refreshData(account), 15000);
    return () => clearInterval(interval);
  }, [account, refreshData]);

  const resetState = () => {
    setBalance("0");
    setClaimable(false);
    setRemaining("0");
    setCooldownEnd(0);
    setTimeLeft(0);
    setTxHash(null);
  };

  // ── Handlers ──
  const handleConnect = async () => {
    setConnecting(true);
    try {
      const addr = await connectWallet();
      setAccount(addr);
      refreshData(addr);
      addToast("success", "Wallet connected successfully!");
    } catch (err) {
      addToast("error", err.message);
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnect = () => {
    disconnectWallet();
    setAccount(null);
    resetState();
    addToast("info", "Wallet disconnected.");
  };

  const handleClaim = async () => {
    setLoading(true);
    setTxHash(null);
    try {
      addToast("info", "⏳ Sending transaction… Please confirm in your wallet.");
      const hash = await requestTokens();
      setTxHash(hash);
      addToast("success", "🎉 Tokens claimed successfully!");
      await refreshData(account);
    } catch (err) {
      const reason = parseErrorMessage(err);
      addToast("error", reason);
    } finally {
      setLoading(false);
    }
  };

  // ── Helpers ──
  const formatBalance = (wei) => {
    try {
      const formatted = ethers.formatEther(wei);
      const num = parseFloat(formatted);
      return num % 1 === 0 ? num.toFixed(0) : num.toFixed(2);
    } catch {
      return "0";
    }
  };

  const formatTime = (seconds) => {
    if (seconds <= 0) return "00:00:00";
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${h.toString().padStart(2, "0")}:${m
      .toString()
      .padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const shortenAddress = (addr) =>
    addr ? `${addr.slice(0, 6)}…${addr.slice(-4)}` : "";

  const parseErrorMessage = (err) => {
    if (err?.reason) return err.reason;
    if (err?.message?.includes("user rejected"))
      return "Transaction rejected by user.";
    if (err?.message?.includes("insufficient funds"))
      return "Insufficient ETH for gas fees.";
    if (err?.message?.includes("cooldown"))
      return "Cooldown period not elapsed. Please wait.";
    if (err?.message?.includes("lifetime"))
      return "Lifetime claim limit reached.";
    if (err?.message?.includes("paused"))
      return "Faucet is currently paused.";
    return err?.message || "An unknown error occurred.";
  };

  const claimedAmount = BigInt(maxClaim) - BigInt(remaining || "0");
  const claimProgress =
    BigInt(maxClaim) > 0n
      ? Number((claimedAmount * 100n) / BigInt(maxClaim))
      : 0;

  // ── Render ──
  return (
    <>
      <div className="app-bg" />
      <div className="app-container">
        {/* Header */}
        <header className="header">
          <div className="header-icon">💧</div>
          <h1>AquaToken Faucet</h1>
          <p>Claim free AQUA tokens on Sepolia testnet</p>
          <div style={{ marginTop: 12 }}>
            <span className="network-badge">
              <span style={{ fontSize: 8 }}>🟣</span> Sepolia Testnet
            </span>
          </div>
        </header>

        {/* Wallet Card */}
        <div className="card">
          <div className="card-header">
            <div className="card-header-icon cyan">🔗</div>
            <div>
              <div className="card-title">Wallet</div>
              <div className="card-subtitle">
                {account ? "Connected" : "Not connected"}
              </div>
            </div>
          </div>

          <div className="wallet-section">
            {account ? (
              <>
                <div className="wallet-status connected">
                  <span className="status-dot active" />
                  Connected
                </div>
                <div>
                  <div className="wallet-address" id="wallet-address">
                    {shortenAddress(account)}
                  </div>
                </div>
                <button
                  className="btn btn-outline"
                  onClick={handleDisconnect}
                  id="disconnect-btn"
                >
                  Disconnect
                </button>
              </>
            ) : (
              <div className="disconnected-state">
                <h2>Connect Your Wallet</h2>
                <p>
                  Connect your MetaMask wallet to start claiming free AQUA
                  tokens.
                </p>
                <button
                  className="btn btn-primary"
                  onClick={handleConnect}
                  disabled={connecting}
                  id="connect-btn"
                >
                  {connecting ? (
                    <>
                      <span className="spinner" /> Connecting…
                    </>
                  ) : (
                    <>🦊 Connect MetaMask</>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Main UI — only shown when connected */}
        {account && (
          <>
            {/* Balance & Stats Card */}
            <div className="card">
              <div className="card-header">
                <div className="card-header-icon emerald">💰</div>
                <div>
                  <div className="card-title">Your Balance</div>
                  <div className="card-subtitle">AQUA token holdings</div>
                </div>
              </div>

              <div className="stats-grid">
                <div className="stat-item">
                  <div className="stat-label">Balance</div>
                  <div className="stat-value cyan" id="token-balance">
                    {formatBalance(balance)}
                    <span className="stat-unit">AQUA</span>
                  </div>
                </div>
                <div className="stat-item">
                  <div className="stat-label">Per Claim</div>
                  <div className="stat-value emerald">
                    {formatBalance(faucetAmount)}
                    <span className="stat-unit">AQUA</span>
                  </div>
                </div>
              </div>

              {/* Lifetime Usage Progress */}
              <div className="progress-container">
                <div className="progress-header">
                  <span className="progress-label">Lifetime Usage</span>
                  <span className="progress-value" id="remaining-allowance">
                    {formatBalance(remaining)} / {formatBalance(maxClaim)} AQUA
                    remaining
                  </span>
                </div>
                <div className="progress-bar">
                  <div
                    className="progress-fill"
                    style={{ width: `${claimProgress}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Cooldown & Claim Card */}
            <div className="card">
              <div className="card-header">
                <div className="card-header-icon amber">⏱️</div>
                <div>
                  <div className="card-title">Claim Status</div>
                  <div className="card-subtitle">
                    {isPaused
                      ? "Faucet is paused"
                      : claimable
                      ? "Ready to claim"
                      : "Cooldown active"}
                  </div>
                </div>
              </div>

              {isPaused ? (
                <div className="cooldown-section">
                  <div
                    className="cooldown-timer"
                    style={{ color: "var(--accent-rose)" }}
                  >
                    ⏸ PAUSED
                  </div>
                  <div className="cooldown-label">
                    The faucet is currently paused by admin
                  </div>
                </div>
              ) : (
                <div className="cooldown-section">
                  {timeLeft > 0 ? (
                    <>
                      <div className="cooldown-timer active" id="cooldown-timer">
                        {formatTime(timeLeft)}
                      </div>
                      <div className="cooldown-label">
                        Until next claim is available
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="cooldown-timer ready" id="cooldown-timer">
                        ✓ READY
                      </div>
                      <div className="cooldown-label">
                        You can claim tokens now
                      </div>
                    </>
                  )}
                </div>
              )}

              <div className="claim-area">
                <button
                  className="btn btn-success btn-full"
                  onClick={handleClaim}
                  disabled={!claimable || loading || isPaused}
                  id="claim-btn"
                >
                  {loading ? (
                    <>
                      <span className="spinner" /> Processing…
                    </>
                  ) : (
                    <>💧 Claim {formatBalance(faucetAmount)} AQUA</>
                  )}
                </button>
                {!claimable && !isPaused && timeLeft <= 0 && BigInt(remaining) <= 0n && (
                  <div className="claim-info" style={{ color: "var(--accent-rose)" }}>
                    Lifetime claim limit reached
                  </div>
                )}
              </div>

              {txHash && (
                <div style={{ marginTop: 12, textAlign: "center" }}>
                  <div className="tx-hash" id="tx-hash">
                    Latest tx:{" "}
                    <a
                      href={`https://sepolia.etherscan.io/tx/${txHash}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {txHash.slice(0, 10)}…{txHash.slice(-8)}
                    </a>
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {/* Footer */}
        <footer className="footer">
          <div className="footer-text">
            Built with 💧 |{" "}
            <a
              className="footer-link"
              href="https://sepolia.etherscan.io"
              target="_blank"
              rel="noopener noreferrer"
            >
              Sepolia Etherscan
            </a>
          </div>
        </footer>
      </div>

      {/* Toast Notifications */}
      <div className="toast-container">
        {toasts.map((toast) => (
          <div key={toast.id} className={`toast ${toast.type}`}>
            <span className="toast-icon">
              {toast.type === "success"
                ? "✓"
                : toast.type === "error"
                ? "✗"
                : "ℹ"}
            </span>
            <span>{toast.message}</span>
            <button
              className="toast-close"
              onClick={() => removeToast(toast.id)}
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </>
  );
}

export default App;
