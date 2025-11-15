const { expect } = require("chai");
const { ethers } = require("hardhat");
const { loadFixture } = require("@nomicfoundation/hardhat-toolbox/network-helpers");

describe("CommunityReputationToken", function () {
  // Fixture para desplegar el contrato antes de cada test
  async function deployContractFixture() {
    const MAXIMO_PUNTOS = 1000;
    
    const [owner, moderador1, moderador2, usuario1, usuario2, usuario3] = 
      await ethers.getSigners();

    const CommunityReputationToken = await ethers.getContractFactory("CommunityReputationToken");
    const contract = await CommunityReputationToken.deploy(MAXIMO_PUNTOS);

    return { 
      contract, 
      owner, 
      moderador1, 
      moderador2, 
      usuario1, 
      usuario2, 
      usuario3,
      MAXIMO_PUNTOS 
    };
  }

  describe("Deployment", function () {
    it("Debe desplegar con el owner correcto", async function () {
      const { contract, owner } = await loadFixture(deployContractFixture);
      expect(await contract.owner()).to.equal(owner.address);
    });

    it("Debe inicializar con máximo de puntos correcto", async function () {
      const { contract, MAXIMO_PUNTOS } = await loadFixture(deployContractFixture);
      expect(await contract.maximoPuntosPorTransaccion()).to.equal(MAXIMO_PUNTOS);
    });

    it("Debe inicializar con totalSupply en 0", async function () {
      const { contract } = await loadFixture(deployContractFixture);
      expect(await contract.totalSupply()).to.equal(0);
    });

    it("Debe tener el nombre y versión correctos", async function () {
      const { contract } = await loadFixture(deployContractFixture);
      const info = await contract.getSystemInfo();
      expect(info[0]).to.equal("Community Reputation Token");
      expect(info[1]).to.equal("1.0.0");
    });
  });

  describe("Gestión de Moderadores", function () {
    it("Owner puede agregar moderadores", async function () {
      const { contract, moderador1 } = await loadFixture(deployContractFixture);
      
      await expect(contract.addModerator(moderador1.address))
        .to.emit(contract, "ModeratorAdded")
      
      expect(await contract.isModerator(moderador1.address)).to.be.true;
    });

    it("Owner puede remover moderadores", async function () {
      const { contract, moderador1 } = await loadFixture(deployContractFixture);
      
      await contract.addModerator(moderador1.address);
      expect(await contract.isModerator(moderador1.address)).to.be.true;
      
      await expect(contract.removeModerator(moderador1.address))
        .to.emit(contract, "ModeratorRemoved");
      
      expect(await contract.isModerator(moderador1.address)).to.be.false;
    });

    it("No permite agregar address(0) como moderador", async function () {
      const { contract } = await loadFixture(deployContractFixture);
      
      await expect(
        contract.addModerator(ethers.ZeroAddress)
      ).to.be.revertedWith("Direccion invalida");
    });

    it("No permite agregar el mismo moderador dos veces", async function () {
      const { contract, moderador1 } = await loadFixture(deployContractFixture);
      
      await contract.addModerator(moderador1.address);
      
      await expect(
        contract.addModerator(moderador1.address)
      ).to.be.revertedWith("Ya es moderador");
    });

    it("Solo owner puede agregar moderadores", async function () {
      const { contract, moderador1, usuario1 } = await loadFixture(deployContractFixture);
      
      await expect(
        contract.connect(usuario1).addModerator(moderador1.address)
      ).to.be.revertedWithCustomError(contract, "OwnableUnauthorizedAccount");
    });

    it("Solo owner puede remover moderadores", async function () {
      const { contract, moderador1, usuario1 } = await loadFixture(deployContractFixture);
      
      await contract.addModerator(moderador1.address);
      
      await expect(
        contract.connect(usuario1).removeModerator(moderador1.address)
      ).to.be.revertedWithCustomError(contract, "OwnableUnauthorizedAccount");
    });
  });

  describe("Asignación de Puntos", function () {
    it("Moderador puede otorgar puntos", async function () {
      const { contract, moderador1, usuario1 } = await loadFixture(deployContractFixture);
      
      await contract.addModerator(moderador1.address);
      const cantidad = 100;
      
     await expect(
  contract.connect(moderador1).awardPoints(usuario1.address, cantidad)
)
  .to.emit(contract, "PointsAwarded");

expect(await contract.getPoints(usuario1.address)).to.equal(cantidad);
expect(await contract.totalSupply()).to.equal(cantidad);
    });

    it("Owner puede otorgar puntos sin ser moderador", async function () {
      const { contract, owner, usuario1 } = await loadFixture(deployContractFixture);
      
      const cantidad = 200;
      
      await contract.connect(owner).awardPoints(usuario1.address, cantidad);
      
      expect(await contract.getPoints(usuario1.address)).to.equal(cantidad);
    });

    it("No permite otorgar puntos que excedan el máximo", async function () {
      const { contract, moderador1, usuario1, MAXIMO_PUNTOS } = 
        await loadFixture(deployContractFixture);
      
      await contract.addModerator(moderador1.address);
      
      await expect(
        contract.connect(moderador1).awardPoints(usuario1.address, MAXIMO_PUNTOS + 1)
      ).to.be.revertedWith("Cantidad excede el maximo permitido");
    });

    it("No permite otorgar 0 puntos", async function () {
      const { contract, moderador1, usuario1 } = await loadFixture(deployContractFixture);
      
      await contract.addModerator(moderador1.address);
      
      await expect(
        contract.connect(moderador1).awardPoints(usuario1.address, 0)
      ).to.be.revertedWith("Cantidad debe ser mayor a cero");
    });

    it("No permite otorgarse puntos a sí mismo", async function () {
      const { contract, moderador1 } = await loadFixture(deployContractFixture);
      
      await contract.addModerator(moderador1.address);
      
      await expect(
        contract.connect(moderador1).awardPoints(moderador1.address, 100)
      ).to.be.revertedWith("No puede otorgarse puntos a si mismo");
    });

    it("Usuario sin permisos no puede otorgar puntos", async function () {
      const { contract, usuario1, usuario2 } = await loadFixture(deployContractFixture);
      
      await expect(
        contract.connect(usuario1).awardPoints(usuario2.address, 100)
      ).to.be.revertedWith("No autorizado: solo moderadores u owner");
    });

    it("Acumula puntos correctamente en múltiples transacciones", async function () {
      const { contract, moderador1, usuario1 } = await loadFixture(deployContractFixture);
      
      await contract.addModerator(moderador1.address);
      
      await contract.connect(moderador1).awardPoints(usuario1.address, 100);
      await contract.connect(moderador1).awardPoints(usuario1.address, 150);
      await contract.connect(moderador1).awardPoints(usuario1.address, 50);
      
      expect(await contract.getPoints(usuario1.address)).to.equal(300);
      expect(await contract.totalSupply()).to.equal(300);
    });
  });

  describe("Deducción de Puntos", function () {
    it("Moderador puede deducir puntos", async function () {
      const { contract, moderador1, usuario1 } = await loadFixture(deployContractFixture);
      
      await contract.addModerator(moderador1.address);
      
      // Primero otorgar puntos
      await contract.connect(moderador1).awardPoints(usuario1.address, 200);
      
      // Luego deducir
      const deduccion = 50;
     const tx = await contract.connect(moderador1).deductPoints(usuario1.address, deduccion);
await expect(tx)
  .to.emit(contract, "PointsDeducted");
      expect(await contract.getPoints(usuario1.address)).to.equal(150);
      expect(await contract.totalSupply()).to.equal(150);
    });

    it("No permite deducir más puntos de los que tiene", async function () {
      const { contract, moderador1, usuario1 } = await loadFixture(deployContractFixture);
      
      await contract.addModerator(moderador1.address);
      await contract.connect(moderador1).awardPoints(usuario1.address, 100);
      
      await expect(
        contract.connect(moderador1).deductPoints(usuario1.address, 101)
      ).to.be.revertedWith("Saldo insuficiente de reputacion");
    });

    it("No permite deducir 0 puntos", async function () {
      const { contract, moderador1, usuario1 } = await loadFixture(deployContractFixture);
      
      await contract.addModerator(moderador1.address);
      await contract.connect(moderador1).awardPoints(usuario1.address, 100);
      
      await expect(
        contract.connect(moderador1).deductPoints(usuario1.address, 0)
      ).to.be.revertedWith("Cantidad debe ser mayor a cero");
    });

    it("Usuario sin permisos no puede deducir puntos", async function () {
      const { contract, moderador1, usuario1, usuario2 } = 
        await loadFixture(deployContractFixture);
      
      await contract.addModerator(moderador1.address);
      await contract.connect(moderador1).awardPoints(usuario1.address, 100);
      
      await expect(
        contract.connect(usuario2).deductPoints(usuario1.address, 50)
      ).to.be.revertedWith("No autorizado: solo moderadores u owner");
    });

    it("Puede deducir todos los puntos", async function () {
      const { contract, moderador1, usuario1 } = await loadFixture(deployContractFixture);
      
      await contract.addModerator(moderador1.address);
      await contract.connect(moderador1).awardPoints(usuario1.address, 100);
      await contract.connect(moderador1).deductPoints(usuario1.address, 100);
      
      expect(await contract.getPoints(usuario1.address)).to.equal(0);
      expect(await contract.totalSupply()).to.equal(0);
    });
  });

  describe("Consulta de Puntos", function () {
    it("Cualquiera puede consultar puntos", async function () {
      const { contract, moderador1, usuario1, usuario2 } = 
        await loadFixture(deployContractFixture);
      
      await contract.addModerator(moderador1.address);
      await contract.connect(moderador1).awardPoints(usuario1.address, 250);
      
      // Usuario sin permisos especiales puede consultar
      expect(await contract.connect(usuario2).getPoints(usuario1.address)).to.equal(250);
    });

    it("getMultiplePoints retorna múltiples saldos correctamente", async function () {
      const { contract, moderador1, usuario1, usuario2, usuario3 } = 
        await loadFixture(deployContractFixture);
      
      await contract.addModerator(moderador1.address);
      await contract.connect(moderador1).awardPoints(usuario1.address, 100);
      await contract.connect(moderador1).awardPoints(usuario2.address, 200);
      await contract.connect(moderador1).awardPoints(usuario3.address, 300);
      
      const saldos = await contract.getMultiplePoints([
        usuario1.address,
        usuario2.address,
        usuario3.address
      ]);
      
      expect(saldos[0]).to.equal(100);
      expect(saldos[1]).to.equal(200);
      expect(saldos[2]).to.equal(300);
    });

    it("hasMinimumPoints verifica correctamente", async function () {
      const { contract, moderador1, usuario1 } = await loadFixture(deployContractFixture);
      
      await contract.addModerator(moderador1.address);
      await contract.connect(moderador1).awardPoints(usuario1.address, 150);
      
      expect(await contract.hasMinimumPoints(usuario1.address, 100)).to.be.true;
      expect(await contract.hasMinimumPoints(usuario1.address, 150)).to.be.true;
      expect(await contract.hasMinimumPoints(usuario1.address, 151)).to.be.false;
    });
  });

  describe("Configuración del Sistema", function () {
    it("Owner puede actualizar máximo de puntos", async function () {
      const { contract, owner } = await loadFixture(deployContractFixture);
      
      const nuevoMaximo = 2000;
      
    await expect(contract.connect(owner).setMaximoPuntos(nuevoMaximo))
  .to.emit(contract, "MaximoPuntosActualizado");

expect(await contract.maximoPuntosPorTransaccion()).to.equal(nuevoMaximo);
    });

    it("No permite establecer máximo de 0", async function () {
      const { contract, owner } = await loadFixture(deployContractFixture);
      
      await expect(
        contract.connect(owner).setMaximoPuntos(0)
      ).to.be.revertedWith("Cantidad debe ser mayor a cero");
    });

    it("Solo owner puede actualizar máximo", async function () {
      const { contract, usuario1 } = await loadFixture(deployContractFixture);
      
      await expect(
        contract.connect(usuario1).setMaximoPuntos(2000)
      ).to.be.revertedWithCustomError(contract, "OwnableUnauthorizedAccount");
    });
  });

  describe("Escenarios Complejos", function () {
    it("Escenario completo de comunidad", async function () {
      const { contract, owner, moderador1, moderador2, usuario1, usuario2 } = 
        await loadFixture(deployContractFixture);
      
      // 1. Owner agrega moderadores
      await contract.connect(owner).addModerator(moderador1.address);
      await contract.connect(owner).addModerator(moderador2.address);
      
      // 2. Moderadores otorgan puntos
      await contract.connect(moderador1).awardPoints(usuario1.address, 100);
      await contract.connect(moderador2).awardPoints(usuario1.address, 50);
      await contract.connect(moderador1).awardPoints(usuario2.address, 200);
      
      // 3. Verificar saldos
      expect(await contract.getPoints(usuario1.address)).to.equal(150);
      expect(await contract.getPoints(usuario2.address)).to.equal(200);
      expect(await contract.totalSupply()).to.equal(350);
      
      // 4. Deducir puntos por infracción
      await contract.connect(moderador1).deductPoints(usuario1.address, 30);
      expect(await contract.getPoints(usuario1.address)).to.equal(120);
      
      // 5. Owner remueve un moderador
      await contract.connect(owner).removeModerator(moderador2.address);
      expect(await contract.isModerator(moderador2.address)).to.be.false;
      
      // 6. Moderador removido ya no puede otorgar puntos
      await expect(
        contract.connect(moderador2).awardPoints(usuario1.address, 50)
      ).to.be.revertedWith("No autorizado: solo moderadores u owner");
    });
  });
});