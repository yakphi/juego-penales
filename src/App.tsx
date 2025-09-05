import React, { useState, useEffect, useCallback } from 'react';
import { Timer, Trophy, User, Bot, Target, Users } from 'lucide-react';
import confetti from 'canvas-confetti';
import { MultiplayerGame } from './components/MultiplayerGame';

interface GameState {
  currentRound: number;
  currentTurn: number; // 0 = Player kicks, 1 = Player saves
  playerScore: number;
  computerScore: number;
  gamePhase: 'waiting' | 'selecting' | 'revealing' | 'finished';
  playerChoice: number | null;
  computerChoice: number | null;
  timeLeft: number;
  lastResult: 'goal' | 'save' | null;
}

function App() {
  const [gameMode, setGameMode] = useState<'menu' | 'singleplayer' | 'multiplayer'>('menu');
  const [gameState, setGameState] = useState<GameState>({
    currentRound: 1,
    currentTurn: 0,
    playerScore: 0,
    computerScore: 0,
    gamePhase: 'waiting',
    playerChoice: null,
    computerChoice: null,
    timeLeft: 10,
    lastResult: null
  });

  const [gameStarted, setGameStarted] = useState(false);
  const [autoAdvance, setAutoAdvance] = useState(false);

  // Reset game state when changing modes
  const resetToMenu = () => {
    setGameMode('menu');
    setGameStarted(false);
    setGameState({
      currentRound: 1,
      currentTurn: 0,
      playerScore: 0,
      computerScore: 0,
      gamePhase: 'waiting',
      playerChoice: null,
      computerChoice: null,
      timeLeft: 10,
      lastResult: null
    });
  };

  const isPlayerKicking = () => gameState.currentTurn === 0;
  const getCurrentRole = () => isPlayerKicking() ? 'Pateas' : 'Atajas';

  const resetTurn = useCallback(() => {
    setGameState(prev => ({
      ...prev,
      gamePhase: 'selecting',
      playerChoice: null,
      computerChoice: null,
      timeLeft: 10,
      lastResult: null
    }));
  }, []);

  const nextTurn = useCallback(() => {
    setGameState(prev => {
      const newTurn = prev.currentTurn === 0 ? 1 : 0;
      const newRound = newTurn === 0 ? prev.currentRound + 1 : prev.currentRound;
      
      if (newRound > 5) {
        return {
          ...prev,
          gamePhase: 'finished'
        };
      }
      
      return {
        ...prev,
        currentTurn: newTurn,
        currentRound: newRound,
        gamePhase: autoAdvance ? 'selecting' : 'waiting',
        playerChoice: null,
        computerChoice: null,
        timeLeft: 10,
        lastResult: null
      };
    });
  }, [autoAdvance]);

  // Computer makes random choice when player selects
  const makeComputerChoice = useCallback(() => {
    return Math.floor(Math.random() * 5) + 1;
  }, []);

  // Trigger confetti effect for goals
  const triggerConfetti = useCallback(() => {
    confetti({
      particleCount: 100,
      spread: 70,
      origin: { y: 0.6 },
      colors: ['#10B981', '#059669', '#047857', '#065F46']
    });
  }, []);

  // Timer effect
  useEffect(() => {
    let interval: NodeJS.Timeout;
    
    if (gameState.gamePhase === 'selecting' && gameState.timeLeft > 0) {
      interval = setInterval(() => {
        setGameState(prev => {
          if (prev.timeLeft <= 1) {
            // Time's up - set default choice for player
            const playerChoice = prev.playerChoice ?? (isPlayerKicking() ? 3 : 3); // Default to middle
            const computerChoice = makeComputerChoice();
            
            let isGoal: boolean;
            let newScore: { playerScore: number; computerScore: number };
            
            if (isPlayerKicking()) {
              // Player is kicking, computer is saving
              isGoal = playerChoice !== computerChoice;
              newScore = isGoal
                ? { playerScore: prev.playerScore + 1, computerScore: prev.computerScore }
                : { playerScore: prev.playerScore, computerScore: prev.computerScore };
            } else {
              // Player is saving, computer is kicking
              isGoal = computerChoice !== playerChoice;
              newScore = isGoal
                ? { playerScore: prev.playerScore, computerScore: prev.computerScore + 1 }
                : { playerScore: prev.playerScore, computerScore: prev.computerScore };
            }
            
            return {
              ...prev,
              ...newScore,
              playerChoice,
              computerChoice,
              gamePhase: 'revealing',
              timeLeft: 0,
              lastResult: isGoal ? 'goal' : 'save'
            };
          }
          return { ...prev, timeLeft: prev.timeLeft - 1 };
        });
      }, 1000);
    }
    
    return () => clearInterval(interval);
  }, [gameState.gamePhase, gameState.timeLeft, makeComputerChoice, isPlayerKicking]);

  // Trigger confetti when there's a goal
  useEffect(() => {
    if (gameState.lastResult === 'goal') {
      triggerConfetti();
    }
  }, [gameState.lastResult, triggerConfetti]);

  // Auto-advance from revealing phase
  useEffect(() => {
    if (gameState.gamePhase === 'revealing') {
      const timeout = setTimeout(() => {
        nextTurn();
      }, 3000);
      return () => clearTimeout(timeout);
    }
  }, [gameState.gamePhase, nextTurn]);

  const handlePlayerChoice = (position: number) => {
    if (gameState.gamePhase !== 'selecting' || gameState.playerChoice !== null) return;
    
    const computerChoice = makeComputerChoice();
    
    let isGoal: boolean;
    let newScore: { playerScore: number; computerScore: number };
    
    if (isPlayerKicking()) {
      // Player is kicking, computer is saving
      isGoal = position !== computerChoice;
      newScore = isGoal
        ? { playerScore: gameState.playerScore + 1, computerScore: gameState.computerScore }
        : { playerScore: gameState.playerScore, computerScore: gameState.computerScore };
    } else {
      // Player is saving, computer is kicking
      isGoal = computerChoice !== position;
      newScore = isGoal
        ? { playerScore: gameState.playerScore, computerScore: gameState.computerScore + 1 }
        : { playerScore: gameState.playerScore, computerScore: gameState.computerScore };
    }
    
    setGameState(prev => ({
      ...prev,
      ...newScore,
      playerChoice: position,
      computerChoice,
      gamePhase: 'revealing',
      lastResult: isGoal ? 'goal' : 'save'
    }));
    
    // Trigger confetti if it's a goal
    if (isGoal) {
      triggerConfetti();
    }
  };

  const startGame = () => {
    setGameStarted(true);
    if (autoAdvance) {
      setGameState(prev => ({ ...prev, gamePhase: 'selecting', timeLeft: 10 }));
    } else {
      resetTurn();
    }
  };

  const restartGame = () => {
    setGameState({
      currentRound: 1,
      currentTurn: 0,
      playerScore: 0,
      computerScore: 0,
      gamePhase: 'waiting',
      playerChoice: null,
      computerChoice: null,
      timeLeft: 10,
      lastResult: null
    });
    setGameStarted(false);
  };

  const renderGoal = () => {
    const showChoices = gameState.gamePhase === 'revealing';
    
    const getPositionContent = (pos: number) => {
      const isPlayerChoice = gameState.playerChoice === pos;
      const isComputerChoice = gameState.computerChoice === pos;
      
      if (!showChoices) return pos.toString();
      
      if (isPlayerChoice && isComputerChoice) {
        // Both chose same position - save
        return isPlayerKicking() ? '⚽🥅' : '🥅⚽';
      } else if (isPlayerChoice) {
        // Player's choice
        return isPlayerKicking() ? '⚽' : '🥅';
      } else if (isComputerChoice) {
        // Computer's choice
        return isPlayerKicking() ? '🥅' : '⚽';
      }
      return '';
    };
    
    const getPositionStyle = (pos: number) => {
      const isPlayerChoice = gameState.playerChoice === pos;
      const isComputerChoice = gameState.computerChoice === pos;
      
      if (!showChoices) {
        return gameState.gamePhase === 'selecting'
          ? 'hover:bg-green-100 hover:text-green-700 cursor-pointer'
          : 'cursor-not-allowed';
      }
      
      if (isPlayerChoice && isComputerChoice) {
        return 'bg-red-100 text-red-700'; // Save
      } else if (isPlayerChoice || isComputerChoice) {
        return 'bg-green-100 text-green-700'; // Goal
      }
      return '';
    };
    
    return (
      <div className="flex flex-col items-center">
        {/* Goal Table */}
        <div className="bg-green-100 border-4 border-white rounded-lg p-4 shadow-lg">
          <table className="w-full border-collapse">
            <tbody>
              {/* Fila Superior */}
              <tr>
                <td className="w-32 h-24 p-2">
                  <button
                    onClick={() => handlePlayerChoice(1)}
                    disabled={gameState.gamePhase !== 'selecting'}
                    className={`
                      w-full h-full rounded-lg border-2 border-green-600 bg-green-600 bg-opacity-80 
                      text-white font-bold text-lg shadow-lg transition-all duration-200
                      ${getPositionStyle(1)}
                      ${gameState.gamePhase === 'selecting' ? 'hover:scale-105 hover:bg-opacity-100' : ''}
                    `}
                  >
                    {getPositionContent(1) || '1'}
                  </button>
                </td>
                <td className="w-32 h-48 p-2" rowSpan={2}>
                  <button
                    onClick={() => handlePlayerChoice(3)}
                    disabled={gameState.gamePhase !== 'selecting'}
                    className={`
                      w-full h-full rounded-lg border-2 border-green-600 bg-green-600 bg-opacity-80 
                      text-white font-bold text-lg shadow-lg transition-all duration-200
                      ${getPositionStyle(3)}
                      ${gameState.gamePhase === 'selecting' ? 'hover:scale-105 hover:bg-opacity-100' : ''}
                    `}
                  >
                    {getPositionContent(3) || '3'}
                  </button>
                </td>
                <td className="w-32 h-24 p-2">
                  <button
                    onClick={() => handlePlayerChoice(4)}
                    disabled={gameState.gamePhase !== 'selecting'}
                    className={`
                      w-full h-full rounded-lg border-2 border-green-600 bg-green-600 bg-opacity-80 
                      text-white font-bold text-lg shadow-lg transition-all duration-200
                      ${getPositionStyle(4)}
                      ${gameState.gamePhase === 'selecting' ? 'hover:scale-105 hover:bg-opacity-100' : ''}
                    `}
                  >
                    {getPositionContent(4) || '4'}
                  </button>
                </td>
              </tr>
              {/* Fila Inferior */}
              <tr>
                <td className="w-32 h-24 p-2">
                  <button
                    onClick={() => handlePlayerChoice(2)}
                    disabled={gameState.gamePhase !== 'selecting'}
                    className={`
                      w-full h-full rounded-lg border-2 border-green-600 bg-green-600 bg-opacity-80 
                      text-white font-bold text-lg shadow-lg transition-all duration-200
                      ${getPositionStyle(2)}
                      ${gameState.gamePhase === 'selecting' ? 'hover:scale-105 hover:bg-opacity-100' : ''}
                    `}
                  >
                    {getPositionContent(2) || '2'}
                  </button>
                </td>
                {/* La casilla 3 ocupa ambas filas con rowSpan={2} */}
                <td className="w-32 h-24 p-2">
                  <button
                    onClick={() => handlePlayerChoice(5)}
                    disabled={gameState.gamePhase !== 'selecting'}
                    className={`
                      w-full h-full rounded-lg border-2 border-green-600 bg-green-600 bg-opacity-80 
                      text-white font-bold text-lg shadow-lg transition-all duration-200
                      ${getPositionStyle(5)}
                      ${gameState.gamePhase === 'selecting' ? 'hover:scale-105 hover:bg-opacity-100' : ''}
                    `}
                  >
                    {getPositionContent(5) || '5'}
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        
        {/* Position Legend */}
        <div className="mt-6 text-center text-sm text-gray-600">
          <div className="grid grid-cols-3 gap-4 max-w-md mx-auto">
            <div className="text-center">
              <div className="w-8 h-8 rounded-lg bg-green-600 text-white text-xs flex items-center justify-center mx-auto mb-1">1</div>
              <span>Izq. Arriba</span>
            </div>
            <div className="text-center">
              <div className="w-8 h-16 rounded-lg bg-green-600 text-white text-xs flex items-center justify-center mx-auto mb-1">3</div>
              <span>Centro</span>
            </div>
            <div className="text-center">
              <div className="w-8 h-8 rounded-lg bg-green-600 text-white text-xs flex items-center justify-center mx-auto mb-1">4</div>
              <span>Der. Arriba</span>
            </div>
            <div className="text-center">
              <div className="w-8 h-8 rounded-lg bg-green-600 text-white text-xs flex items-center justify-center mx-auto mb-1">2</div>
              <span>Izq. Abajo</span>
            </div>
            <div></div>
            <div className="text-center">
              <div className="w-8 h-8 rounded-lg bg-green-600 text-white text-xs flex items-center justify-center mx-auto mb-1">5</div>
              <span>Der. Abajo</span>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // Main menu
  if (gameMode === 'menu') {
    return (
      <div className="min-h-screen bg-gradient-to-b from-green-400 to-green-600 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-md w-full text-center">
          <div className="mb-6">
            <Target className="w-16 h-16 text-green-600 mx-auto mb-4" />
            <h1 className="text-3xl font-bold text-gray-800 mb-2">Penales ⚽</h1>
            <p className="text-gray-600">Elige tu modo de juego</p>
          </div>
          
          <div className="space-y-4">
            <button
              onClick={() => setGameMode('singleplayer')}
              className="w-full bg-green-600 text-white py-4 px-6 rounded-lg font-bold text-lg hover:bg-green-700 transition-colors flex items-center justify-center gap-3"
            >
              <Bot className="w-6 h-6" />
              Vs Computadora
            </button>
            
            <button
              onClick={() => setGameMode('multiplayer')}
              className="w-full bg-blue-600 text-white py-4 px-6 rounded-lg font-bold text-lg hover:bg-blue-700 transition-colors flex items-center justify-center gap-3"
            >
              <Users className="w-6 h-6" />
              Multijugador Online
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Multiplayer mode
  if (gameMode === 'multiplayer') {
    return <MultiplayerGame onBackToMenu={resetToMenu} />;
  }

  // Single player mode
  if (!gameStarted) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-green-400 to-green-600 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-md w-full text-center">
          <div className="mb-6">
            <Bot className="w-16 h-16 text-green-600 mx-auto mb-4" />
            <h1 className="text-3xl font-bold text-gray-800 mb-2">Vs Computadora</h1>
            <p className="text-gray-600">Jugador vs IA</p>
          </div>
          
          <div className="bg-gray-50 rounded-lg p-4 mb-6 text-left text-sm">
            <h3 className="font-semibold mb-2">Reglas:</h3>
            <ul className="space-y-1 text-gray-600">
              <li>• 5 rondas, 2 turnos por ronda</li>
              <li>• Alternas entre patear y atajar</li>
              <li>• La computadora elige al azar</li>
              <li>• 10 segundos para elegir</li>
              <li>• Gol si no coinciden las casillas</li>
              <li>• Gana quien tenga más goles</li>
            </ul>
          </div>
          
          <div className="mb-6">
            <label className="flex items-center justify-center gap-2 text-sm text-gray-600">
              <input
                type="checkbox"
                checked={autoAdvance}
                onChange={(e) => setAutoAdvance(e.target.checked)}
                className="rounded border-gray-300 text-green-600 focus:ring-green-500"
              />
              <span>Turnos automáticos (sin botón "Comenzar Turno")</span>
            </label>
          </div>
          
          <div className="space-y-3">
            <button
              onClick={startGame}
              className="w-full bg-green-600 text-white py-3 px-6 rounded-lg font-bold text-lg hover:bg-green-700 transition-colors"
            >
              Comenzar Juego
            </button>
            
            <button
              onClick={resetToMenu}
              className="w-full text-gray-600 hover:text-gray-800 transition-colors"
            >
              ← Volver al menú
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (gameState.gamePhase === 'finished') {
    const winner = gameState.playerScore > gameState.computerScore ? 'Jugador' : 
                   gameState.computerScore > gameState.playerScore ? 'Computadora' : 'Empate';
    
    return (
      <div className="min-h-screen bg-gradient-to-b from-green-400 to-green-600 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-md w-full text-center">
          <Trophy className="w-16 h-16 text-yellow-500 mx-auto mb-4" />
          <h1 className="text-3xl font-bold text-gray-800 mb-4">
            {winner === 'Empate' ? '¡Empate!' : `¡${winner} Gana!`}
          </h1>
          
          <div className="bg-gray-50 rounded-lg p-4 mb-6">
            <div className="text-2xl font-bold text-gray-800">
              {gameState.playerScore} - {gameState.computerScore}
            </div>
            <div className="text-sm text-gray-600 mt-1 flex items-center justify-center gap-2">
              <User className="w-4 h-4" />
              <span>Jugador vs Computadora</span>
              <Bot className="w-4 h-4" />
            </div>
          </div>
          
          <button
            onClick={restartGame}
            className="w-full bg-green-600 text-white py-3 px-6 rounded-lg font-bold text-lg hover:bg-green-700 transition-colors mb-3"
          >
            Jugar de Nuevo
          </button>
          
          <button
            onClick={resetToMenu}
            className="w-full text-gray-600 hover:text-gray-800 transition-colors"
          >
            ← Volver al menú
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-green-400 to-green-600 p-4">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="bg-white rounded-2xl shadow-lg p-6 mb-6">
          <div className="flex justify-between items-center mb-4">
            <div className="flex items-center gap-2">
              <Target className="w-6 h-6 text-green-600" />
              <span className="font-bold text-gray-800">Ronda {gameState.currentRound}/5</span>
            </div>
            
            <div className="text-2xl font-bold text-gray-800 flex items-center gap-2">
              <User className="w-6 h-6 text-blue-600" />
              {gameState.playerScore} - {gameState.computerScore}
              <Bot className="w-6 h-6 text-red-600" />
            </div>
            
            {gameState.gamePhase === 'selecting' && (
              <div className="flex items-center gap-2">
                <Timer className="w-5 h-5 text-orange-500" />
                <div className={`text-2xl font-bold ${gameState.timeLeft <= 3 ? 'text-red-500' : 'text-orange-500'}`}>
                  {gameState.timeLeft}
                </div>
              </div>
            )}
          </div>
          
          {gameState.gamePhase === 'waiting' && (
            <div className="text-center">
              <button
                onClick={resetTurn}
                className="bg-green-600 text-white py-2 px-6 rounded-lg font-bold hover:bg-green-700 transition-colors"
              >
                Comenzar Turno
              </button>
            </div>
          )}
          
          {/* Auto-advance toggle during game */}
          <div className="text-center mt-4">
            <label className="flex items-center justify-center gap-2 text-sm text-gray-600">
              <input
                type="checkbox"
                checked={autoAdvance}
                onChange={(e) => setAutoAdvance(e.target.checked)}
                className="rounded border-gray-300 text-green-600 focus:ring-green-500"
              />
              <span>Turnos automáticos</span>
            </label>
          </div>
        </div>

        {/* Game Area */}
        <div className="space-y-6">
          {/* Current Turn Info */}
          <div className="bg-white rounded-xl shadow-lg p-6 text-center">
            <div className="flex items-center justify-center gap-3 mb-3">
              {isPlayerKicking() ? (
                <>
                  <User className="w-8 h-8 text-blue-600" />
                  <span className="text-2xl">⚽</span>
                  <Bot className="w-8 h-8 text-red-600" />
                </>
              ) : (
                <>
                  <Bot className="w-8 h-8 text-red-600" />
                  <span className="text-2xl">⚽</span>
                  <User className="w-8 h-8 text-blue-600" />
                </>
              )}
            </div>
            <h2 className="text-xl font-bold text-gray-800 mb-2">
              {getCurrentRole()} • La computadora {isPlayerKicking() ? 'ataja' : 'patea'}
            </h2>
            {gameState.lastResult && (
              <div className={`text-lg font-bold ${
                gameState.lastResult === 'goal' ? 'text-green-600' : 'text-red-600'
              }`}>
                {gameState.lastResult === 'goal' ? '⚽ ¡GOL!' : '🥅 ¡ATAJADA!'}
              </div>
            )}
          </div>

          {/* Goal */}
          <div className="bg-white rounded-xl shadow-lg p-8">
            <h3 className="text-lg font-bold text-center mb-6 text-green-600">
              {isPlayerKicking() ? 'Elige dónde patear' : 'Elige dónde atajar'}
            </h3>
            {renderGoal()}
            
            {gameState.gamePhase === 'revealing' && (
              <div className="mt-6 text-center text-sm text-gray-600">
                <p className="mb-2">
                  {isPlayerKicking() 
                    ? `Pateaste al ${gameState.playerChoice} • La computadora atajó al ${gameState.computerChoice}`
                    : `La computadora pateó al ${gameState.computerChoice} • Atajaste al ${gameState.playerChoice}`
                  }
                </p>
                <p>Preparando siguiente turno...</p>
              </div>
            )}
          </div>

          {/* Game Status */}
          <div className="bg-white rounded-xl shadow-lg p-4 text-center text-sm text-gray-600">
            {gameState.gamePhase === 'selecting' && (
              <p>Tienes {gameState.timeLeft} segundos para elegir tu casilla</p>
            )}
            {autoAdvance && gameState.gamePhase === 'waiting' && (
              <p>Modo automático activado - Los turnos avanzan automáticamente</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;