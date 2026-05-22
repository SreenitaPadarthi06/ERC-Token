const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log("═══════════════════════════════════════════════════════");
  console.log("  AquaToken Faucet — Deployment Script");
  console.log("═══════════════════════════════════════════════════════");
  console.log(`  Deployer : ${deployer.address}`);
  console.log(
    `  Balance  : ${hre.ethers.formatEther(await hre.ethers.provider.getBalance(deployer.address))} ETH`
  );
  console.log("───────────────────────────────────────────────────────");

  // ── 1. Predict faucet address so we can pass it to Token constructor ──
  const nonce = await hre.ethers.provider.getTransactionCount(deployer.address);
  const faucetFutureAddr = hre.ethers.getCreateAddress({
    from: deployer.address,
    nonce: nonce + 1, // Token at nonce, Faucet at nonce+1
  });
  console.log(`  Predicted Faucet address: ${faucetFutureAddr}`);

  // ── 2. Deploy AquaToken ──
  console.log("\n  [1/2] Deploying AquaToken...");
  const Token = await hre.ethers.getContractFactory("AquaToken");
  const token = await Token.deploy(faucetFutureAddr);
  await token.waitForDeployment();
  const tokenAddr = await token.getAddress();
  console.log(`  ✓ AquaToken deployed at: ${tokenAddr}`);

  // ── 3. Deploy TokenFaucet ──
  console.log("  [2/2] Deploying TokenFaucet...");
  const Faucet = await hre.ethers.getContractFactory("TokenFaucet");
  const faucet = await Faucet.deploy(tokenAddr);
  await faucet.waitForDeployment();
  const faucetAddr = await faucet.getAddress();
  console.log(`  ✓ TokenFaucet deployed at: ${faucetAddr}`);

  // Verify predicted address matches
  if (faucetAddr !== faucetFutureAddr) {
    console.error("  ✗ Faucet address mismatch! Minter won't work.");
    process.exit(1);
  }
  console.log("  ✓ Faucet address matches prediction — minter role OK");

  // ── 4. Log summary ──
  console.log("\n═══════════════════════════════════════════════════════");
  console.log("  Deployment Summary");
  console.log("═══════════════════════════════════════════════════════");
  console.log(`  AquaToken  : ${tokenAddr}`);
  console.log(`  TokenFaucet: ${faucetAddr}`);
  console.log(`  Network    : ${hre.network.name}`);
  console.log("═══════════════════════════════════════════════════════");

  // ── 5. Write deployment info for frontend ──
  const fs = require("fs");
  const deploymentInfo = {
    network: hre.network.name,
    tokenAddress: tokenAddr,
    faucetAddress: faucetAddr,
    deployer: deployer.address,
    timestamp: new Date().toISOString(),
  };
  fs.writeFileSync(
    "deployment.json",
    JSON.stringify(deploymentInfo, null, 2)
  );
  console.log("  ✓ Saved deployment.json");

  // ── 6. Verify on Etherscan (skip for localhost) ──
  if (hre.network.name !== "localhost" && hre.network.name !== "hardhat") {
    console.log("\n  Waiting 30s for Etherscan to index...");
    await new Promise((r) => setTimeout(r, 30000));

    try {
      console.log("  Verifying AquaToken...");
      await hre.run("verify:verify", {
        address: tokenAddr,
        constructorArguments: [faucetAddr],
      });
      console.log("  ✓ AquaToken verified");
    } catch (e) {
      console.log(`  ⚠ AquaToken verification: ${e.message}`);
    }

    try {
      console.log("  Verifying TokenFaucet...");
      await hre.run("verify:verify", {
        address: faucetAddr,
        constructorArguments: [tokenAddr],
      });
      console.log("  ✓ TokenFaucet verified");
    } catch (e) {
      console.log(`  ⚠ TokenFaucet verification: ${e.message}`);
    }
  }

  console.log("\n  🎉 Deployment complete!\n");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
