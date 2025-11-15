/**
 * Script de interacción con CommunityReputationToken
 * 
 * Uso:
 * npx hardhat run scripts/interact.js --network localhost
 * npx hardhat run scripts/interact.js --network sepolia
 */

const hre = require("hardhat");
const readline = require('readline');

// Configurar readline para input del usuario
const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

function question(query) {
    return new Promise(resolve => rl.question(query, resolve));
}

async function main() {
    console.log("\n========================================");
    console.log("  COMMUNITY REPUTATION TOKEN - INTERACT");
    console.log("========================================\n");

    // Solicitar dirección del contrato
    const contractAddress = await question("Ingresa la dirección del contrato: ");
    
    if (!contractAddress || contractAddress.length !== 42) {
        console.log("❌ Dirección inválida");
        rl.close();
        return;
    }

    // Conectar al contrato
    const [signer] = await hre.ethers.getSigners();
    console.log(`\nUsando cuenta: ${signer.address}`);
    
    const contract = await hre.ethers.getContractAt(
        "CommunityReputationToken",
        contractAddress,
        signer
    );

    console.log("✅ Contrato conectado\n");

    // Obtener información del sistema
    const systemInfo = await contract.getSystemInfo();
    const owner = await contract.owner();
    const isModerator = await contract.moderadores(signer.address);
    const myPoints = await contract.reputacion(signer.address);
    
    console.log("📊 INFORMACIÓN DEL SISTEMA");
    console.log("─────────────────────────────────────");
    console.log(`Nombre: ${systemInfo[0]}`);
    console.log(`Versión: ${systemInfo[1]}`);
    console.log(`Total Supply: ${systemInfo[2].toString()} puntos`);
    console.log(`Máximo por TX: ${systemInfo[3].toString()} puntos`);
    console.log(`Owner: ${owner}`);
    console.log("\n👤 TU INFORMACIÓN");
    console.log("─────────────────────────────────────");
    console.log(`Dirección: ${signer.address}`);
    console.log(`Tus puntos: ${myPoints.toString()}`);
    console.log(`Eres owner: ${signer.address.toLowerCase() === owner.toLowerCase() ? 'Sí' : 'No'}`);
    console.log(`Eres moderador: ${isModerator ? 'Sí' : 'No'}`);
    console.log("\n");

    // Menú interactivo
    let continuar = true;
    
    while (continuar) {
        console.log("\n📋 MENÚ DE OPCIONES");
        console.log("─────────────────────────────────────");
        console.log("1. Consultar puntos de un usuario");
        console.log("2. Otorgar puntos (Moderador/Owner)");
        console.log("3. Deducir puntos (Moderador/Owner)");
        console.log("4. Agregar moderador (Owner)");
        console.log("5. Remover moderador (Owner)");
        console.log("6. Ver información del sistema");
        console.log("7. Verificar si es moderador");
        console.log("0. Salir");
        console.log("─────────────────────────────────────");
        
        const opcion = await question("\nSelecciona una opción: ");
        
        try {
            switch(opcion) {
                case '1':
                    await consultarPuntos(contract);
                    break;
                
                case '2':
                    await otorgarPuntos(contract, signer);
                    break;
                
                case '3':
                    await deducirPuntos(contract, signer);
                    break;
                
                case '4':
                    await agregarModerador(contract, signer, owner);
                    break;
                
                case '5':
                    await removerModerador(contract, signer, owner);
                    break;
                
                case '6':
                    await verInformacion(contract);
                    break;
                
                case '7':
                    await verificarModerador(contract);
                    break;
                
                case '0':
                    continuar = false;
                    console.log("\n👋 ¡Hasta luego!");
                    break;
                
                default:
                    console.log("❌ Opción inválida");
            }
        } catch (error) {
            console.log(`\n❌ Error: ${error.reason || error.message}\n`);
        }
    }
    
    rl.close();
}

// ============================================
// FUNCIONES DE INTERACCIÓN
// ============================================

async function consultarPuntos(contract) {
    const address = await question("Dirección del usuario: ");
    
    if (!hre.ethers.isAddress(address)) {
        console.log("❌ Dirección inválida");
        return;
    }
    
    const points = await contract.getPoints(address);
    console.log(`\n✅ Puntos: ${points.toString()}`);
}

async function otorgarPuntos(contract, signer) {
    const address = await question("Dirección del usuario: ");
    const amount = await question("Cantidad de puntos: ");
    
    if (!hre.ethers.isAddress(address)) {
        console.log("❌ Dirección inválida");
        return;
    }
    
    if (isNaN(amount) || amount <= 0) {
        console.log("❌ Cantidad inválida");
        return;
    }
    
    console.log("\n⏳ Procesando transacción...");
    const tx = await contract.connect(signer).awardPoints(address, amount);
    console.log(`📝 Hash de transacción: ${tx.hash}`);
    
    await tx.wait();
    console.log(`✅ ${amount} puntos otorgados exitosamente a ${address}`);
    
    const newBalance = await contract.getPoints(address);
    console.log(`💰 Nuevo saldo: ${newBalance.toString()} puntos`);
}

async function deducirPuntos(contract, signer) {
    const address = await question("Dirección del usuario: ");
    const amount = await question("Cantidad de puntos a deducir: ");
    
    if (!hre.ethers.isAddress(address)) {
        console.log("❌ Dirección inválida");
        return;
    }
    
    if (isNaN(amount) || amount <= 0) {
        console.log("❌ Cantidad inválida");
        return;
    }
    
    const currentBalance = await contract.getPoints(address);
    console.log(`\n💰 Saldo actual: ${currentBalance.toString()} puntos`);
    
    if (currentBalance < amount) {
        console.log("❌ Saldo insuficiente");
        return;
    }
    
    console.log("⏳ Procesando transacción...");
    const tx = await contract.connect(signer).deductPoints(address, amount);
    console.log(`📝 Hash de transacción: ${tx.hash}`);
    
    await tx.wait();
    console.log(`✅ ${amount} puntos deducidos exitosamente de ${address}`);
    
    const newBalance = await contract.getPoints(address);
    console.log(`💰 Nuevo saldo: ${newBalance.toString()} puntos`);
}

async function agregarModerador(contract, signer, owner) {
    if (signer.address.toLowerCase() !== owner.toLowerCase()) {
        console.log("❌ Solo el owner puede agregar moderadores");
        return;
    }
    
    const address = await question("Dirección del nuevo moderador: ");
    
    if (!hre.ethers.isAddress(address)) {
        console.log("❌ Dirección inválida");
        return;
    }
    
    const isMod = await contract.moderadores(address);
    if (isMod) {
        console.log("⚠️ Esta dirección ya es moderador");
        return;
    }
    
    console.log("⏳ Procesando transacción...");
    const tx = await contract.connect(signer).addModerator(address);
    console.log(`📝 Hash de transacción: ${tx.hash}`);
    
    await tx.wait();
    console.log(`✅ Moderador agregado exitosamente: ${address}`);
}

async function removerModerador(contract, signer, owner) {
    if (signer.address.toLowerCase() !== owner.toLowerCase()) {
        console.log("❌ Solo el owner puede remover moderadores");
        return;
    }
    
    const address = await question("Dirección del moderador a remover: ");
    
    if (!hre.ethers.isAddress(address)) {
        console.log("❌ Dirección inválida");
        return;
    }
    
    const isMod = await contract.moderadores(address);
    if (!isMod) {
        console.log("⚠️ Esta dirección no es moderador");
        return;
    }
    
    console.log("⏳ Procesando transacción...");
    const tx = await contract.connect(signer).removeModerator(address);
    console.log(`📝 Hash de transacción: ${tx.hash}`);
    
    await tx.wait();
    console.log(`✅ Moderador removido exitosamente: ${address}`);
}

async function verInformacion(contract) {
    const systemInfo = await contract.getSystemInfo();
    const owner = await contract.owner();
    
    console.log("\n📊 INFORMACIÓN DEL SISTEMA");
    console.log("─────────────────────────────────────");
    console.log(`Nombre: ${systemInfo[0]}`);
    console.log(`Versión: ${systemInfo[1]}`);
    console.log(`Total Supply: ${systemInfo[2].toString()} puntos`);
    console.log(`Máximo por TX: ${systemInfo[3].toString()} puntos`);
    console.log(`Owner: ${owner}`);
}

async function verificarModerador(contract) {
    const address = await question("Dirección a verificar: ");
    
    if (!hre.ethers.isAddress(address)) {
        console.log("❌ Dirección inválida");
        return;
    }
    
    const isMod = await contract.moderadores(address);
    console.log(`\n${isMod ? '✅' : '❌'} ${address} ${isMod ? 'ES' : 'NO ES'} moderador`);
}

// ============================================
// EJECUCIÓN
// ============================================

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error("\n❌ Error fatal:", error);
        process.exit(1);
    });