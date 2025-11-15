const hre = require("hardhat");

async function main() {
    const Factory = await hre.ethers.getContractFactory("CommunityReputationToken");

    const contract = await Factory.deploy(1000); // tu parámetro del constructor

    await contract.waitForDeployment();

    console.log("CommunityReputationToken deployed to:", await contract.getAddress());
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
