// ABI for AquaToken (ERC-20)
export const TOKEN_ABI = [
  "function name() view returns (string)",
  "function symbol() view returns (string)",
  "function decimals() view returns (uint8)",
  "function totalSupply() view returns (uint256)",
  "function balanceOf(address account) view returns (uint256)",
  "function transfer(address to, uint256 value) returns (bool)",
  "function approve(address spender, uint256 value) returns (bool)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function transferFrom(address from, address to, uint256 value) returns (bool)",
  "function MAX_SUPPLY() view returns (uint256)",
  "function minter() view returns (address)",
  "function admin() view returns (address)",
  "event Transfer(address indexed from, address indexed to, uint256 value)",
  "event Approval(address indexed owner, address indexed spender, uint256 value)",
];

// ABI for TokenFaucet
export const FAUCET_ABI = [
  "function requestTokens()",
  "function canClaim(address user) view returns (bool)",
  "function remainingAllowance(address user) view returns (uint256)",
  "function isPaused() view returns (bool)",
  "function lastClaimAt(address) view returns (uint256)",
  "function totalClaimed(address) view returns (uint256)",
  "function FAUCET_AMOUNT() view returns (uint256)",
  "function COOLDOWN_TIME() view returns (uint256)",
  "function MAX_CLAIM_AMOUNT() view returns (uint256)",
  "function admin() view returns (address)",
  "function token() view returns (address)",
  "function paused() view returns (bool)",
  "function setPaused(bool _paused)",
  "event TokensClaimed(address indexed user, uint256 amount, uint256 timestamp)",
  "event FaucetPaused(bool paused)",
];

// Contract addresses from environment variables
export const TOKEN_ADDRESS =
  import.meta.env.VITE_TOKEN_ADDRESS || "0x0000000000000000000000000000000000000000";
export const FAUCET_ADDRESS =
  import.meta.env.VITE_FAUCET_ADDRESS || "0x0000000000000000000000000000000000000000";
export const RPC_URL =
  import.meta.env.VITE_RPC_URL || "https://rpc.sepolia.org";
