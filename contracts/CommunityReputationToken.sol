// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title CommunityReputationToken
 * @dev Sistema de gestión descentralizada de reputación y recompensas (D.R.R.)
 * @notice Este contrato implementa un sistema de puntos de reputación no transferibles
 * para comunidades digitales, con control de acceso basado en roles
 * 
 * Desarrollado por:

 * - Escudero Marusich, Octavio Matias - Leg. 89866
 * - Morales, Emiliano Javier - Leg. 54112
 * - Silvestri Brian - Leg 76860
 * 
 * Universidad Tecnológica Nacional - Facultad Regional Córdoba
 * Cátedra Blockchain - 5K3A
 */
contract CommunityReputationToken is Ownable, ReentrancyGuard {
    
    // ============ Variables de Estado ============
    
    /// @notice Mapeo de direcciones a saldos de reputación
    mapping(address => uint256) public reputacion;
    
    /// @notice Mapeo de direcciones autorizadas como moderadores
    mapping(address => bool) public moderadores;
    
    /// @notice Total de puntos en circulación en el sistema
    uint256 public totalSupply;
    
    /// @notice Límite máximo de puntos por transacción
    uint256 public maximoPuntosPorTransaccion;
    
    /// @notice Nombre del sistema de reputación
    string public constant NOMBRE = "Community Reputation Token";
    
    /// @notice Versión del contrato
    string public constant VERSION = "1.0.0";
    
    // ============ Eventos ============
    
    /// @notice Emitido cuando se otorgan puntos a un usuario
    event PointsAwarded(
        address indexed usuario,
        uint256 cantidad,
        address indexed otorgadoPor,
        uint256 timestamp
    );
    
    /// @notice Emitido cuando se deducen puntos de un usuario
    event PointsDeducted(
        address indexed usuario,
        uint256 cantidad,
        address indexed deducidoPor,
        uint256 timestamp
    );
    
    /// @notice Emitido cuando se agrega un nuevo moderador
    event ModeratorAdded(
        address indexed moderador,
        address indexed agregadoPor,
        uint256 timestamp
    );
    
    /// @notice Emitido cuando se remueve un moderador
    event ModeratorRemoved(
        address indexed moderador,
        address indexed removidoPor,
        uint256 timestamp
    );
    
    /// @notice Emitido cuando se actualiza el límite máximo de puntos
    event MaximoPuntosActualizado(
        uint256 anteriorMaximo,
        uint256 nuevoMaximo,
        uint256 timestamp
    );
    
    // ============ Modificadores ============
    
    /// @notice Verifica que solo moderadores u owner puedan ejecutar
    modifier onlyModerator() {
        require(
            moderadores[msg.sender] || msg.sender == owner(),
            "No autorizado: solo moderadores u owner"
        );
        _;
    }
    
    /// @notice Verifica que la dirección no sea la dirección cero
    modifier validAddress(address _addr) {
        require(_addr != address(0), "Direccion invalida");
        _;
    }
    
    /// @notice Verifica que la cantidad sea mayor a cero
    modifier validAmount(uint256 _cantidad) {
        require(_cantidad > 0, "Cantidad debe ser mayor a cero");
        _;
    }
    
    // ============ Constructor ============
    
    /// @notice Inicializa el contrato con configuración inicial
    /// @param _maximoPuntos Límite inicial de puntos por transacción
    constructor(uint256 _maximoPuntos) Ownable(msg.sender) {
        require(_maximoPuntos > 0, "Maximo debe ser mayor a cero");
        maximoPuntosPorTransaccion = _maximoPuntos;
        
        emit MaximoPuntosActualizado(0, _maximoPuntos, block.timestamp);
    }
    
    // ============ Funciones de Gestión de Moderadores ============
    
    /**
     * @notice Agrega un nuevo moderador al sistema
     * @param _moderador Dirección del nuevo moderador
     */
    function addModerator(address _moderador) 
        external 
        onlyOwner 
        validAddress(_moderador) 
    {
        require(!moderadores[_moderador], "Ya es moderador");
        require(_moderador != owner(), "Owner no necesita ser moderador");
        
        moderadores[_moderador] = true;
        
        emit ModeratorAdded(_moderador, msg.sender, block.timestamp);
    }
    
    /**
     * @notice Remueve un moderador del sistema
     * @param _moderador Dirección del moderador a remover
     */
    function removeModerator(address _moderador) 
        external 
        onlyOwner 
        validAddress(_moderador) 
    {
        require(moderadores[_moderador], "No es moderador");
        
        moderadores[_moderador] = false;
        
        emit ModeratorRemoved(_moderador, msg.sender, block.timestamp);
    }
    
    /**
     * @notice Verifica si una dirección es moderador
     * @param _addr Dirección a verificar
     * @return bool true si es moderador, false en caso contrario
     */
    function isModerator(address _addr) external view returns (bool) {
        return moderadores[_addr];
    }
    
    // ============ Funciones de Gestión de Puntos ============
    
    /**
     * @notice Otorga puntos de reputación a un usuario
     * @param _usuario Dirección del usuario que recibe los puntos
     * @param _cantidad Cantidad de puntos a otorgar
     */
    function awardPoints(address _usuario, uint256 _cantidad)
        external
        onlyModerator
        validAddress(_usuario)
        validAmount(_cantidad)
        nonReentrant
    {
        require(
            _cantidad <= maximoPuntosPorTransaccion,
            "Cantidad excede el maximo permitido"
        );
        require(_usuario != msg.sender, "No puede otorgarse puntos a si mismo");
        
        reputacion[_usuario] += _cantidad;
        totalSupply += _cantidad;
        
        emit PointsAwarded(_usuario, _cantidad, msg.sender, block.timestamp);
    }
    
    /**
     * @notice Deduce puntos de reputación de un usuario
     * @param _usuario Dirección del usuario al que se le deducen puntos
     * @param _cantidad Cantidad de puntos a deducir
     */
    function deductPoints(address _usuario, uint256 _cantidad)
        external
        onlyModerator
        validAddress(_usuario)
        validAmount(_cantidad)
        nonReentrant
    {
        require(
            reputacion[_usuario] >= _cantidad,
            "Saldo insuficiente de reputacion"
        );
        
        reputacion[_usuario] -= _cantidad;
        totalSupply -= _cantidad;
        
        emit PointsDeducted(_usuario, _cantidad, msg.sender, block.timestamp);
    }
    
    /**
     * @notice Consulta el saldo de reputación de un usuario
     * @param _usuario Dirección del usuario a consultar
     * @return uint256 Saldo de puntos de reputación
     */
    function getPoints(address _usuario) 
        external 
        view 
        validAddress(_usuario) 
        returns (uint256) 
    {
        return reputacion[_usuario];
    }
    
    /**
     * @notice Consulta múltiples saldos de reputación
     * @param _usuarios Array de direcciones a consultar
     * @return uint256[] Array con los saldos correspondientes
     */
    function getMultiplePoints(address[] calldata _usuarios)
        external
        view
        returns (uint256[] memory)
    {
        uint256[] memory saldos = new uint256[](_usuarios.length);
        
        for (uint256 i = 0; i < _usuarios.length; i++) {
            require(_usuarios[i] != address(0), "Direccion invalida en array");
            saldos[i] = reputacion[_usuarios[i]];
        }
        
        return saldos;
    }
    
    // ============ Funciones de Configuración ============
    
    /**
     * @notice Actualiza el límite máximo de puntos por transacción
     * @param _nuevoMaximo Nuevo límite máximo
     */
    function setMaximoPuntos(uint256 _nuevoMaximo) 
        external 
        onlyOwner 
        validAmount(_nuevoMaximo) 
    {
        uint256 anteriorMaximo = maximoPuntosPorTransaccion;
        maximoPuntosPorTransaccion = _nuevoMaximo;
        
        emit MaximoPuntosActualizado(
            anteriorMaximo, 
            _nuevoMaximo, 
            block.timestamp
        );
    }
    
    // ============ Funciones de Vista ============
    
    /**
     * @notice Retorna información general del sistema
     * @return nombre Nombre del sistema
     * @return version Versión del contrato
     * @return supply Total de puntos en circulación
     * @return maxPuntos Límite máximo por transacción
     */
    function getSystemInfo() 
        external 
        view 
        returns (
            string memory nombre,
            string memory version,
            uint256 supply,
            uint256 maxPuntos
        ) 
    {
        return (
            NOMBRE,
            VERSION,
            totalSupply,
            maximoPuntosPorTransaccion
        );
    }
    
    /**
     * @notice Verifica si un usuario tiene al menos cierta cantidad de puntos
     * @param _usuario Dirección del usuario
     * @param _minimo Cantidad mínima requerida
     * @return bool true si cumple el mínimo, false en caso contrario
     */
    function hasMinimumPoints(address _usuario, uint256 _minimo)
        external
        view
        validAddress(_usuario)
        returns (bool)
    {
        return reputacion[_usuario] >= _minimo;
    }
}