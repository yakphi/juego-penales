import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Timer, Trophy, User, Users, Copy, Wifi, WifiOff } from 'lucide-react';
import confetti from 'canvas-confetti';
import { supabase, Game } from '../lib/supabase';

interface MultiplayerGameProps {
  onBackToMenu: () => void;
}

export function MultiplayerGame({ onBackToMenu }: MultiplayerGameProps) {
  const [playerId] = useState(() => `player_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`);
  const [gameMode, setGameMode] = useState<'menu' | 'create' | 'join' | 'playing'>('menu');
  
  // Debug logging for gameMode changes
  useEffect(() => {
  }, [gameMode]);
  const [gameCode, setGameCode] = useState('');
  const [inputCode, setInputCode] = useState('');
  const [game, setGame] = useState<Game | null>(null);
  
  const [connectionStatus, setConnectionStatus] = useState<'connecting' | 'connected' | 'disconnected'>('disconnected');
  const [connectionTimer, setConnectionTimer] = useState(20);
  const [error, setError] = useState<string | null>(null);
  const confettiRoundRef = useRef<number>(-1);
  const nextTurnTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const isCreator = game?.creator_id === playerId;
  const isMyTurn = () => {
    if (!game) return false;
    
    // En la fase de selecting, ambos jugadores pueden elegir simultáneamente
    // Solo verificamos que no hayan elegido ya
    if (game.game_phase === 'selecting') {
      const myChoice = isCreator ? game.creator_choice : game.joiner_choice;
      const canPlay = myChoice === null; // Puedo jugar si no he elegido aún
      
      
      return canPlay;
    }
    
    // En otras fases, usar la lógica original
    const result = (game.current_turn === 0 && isCreator) || (game.current_turn === 1 && !isCreator);
    
    
    return result;
  };

  const getCurrentRole = () => {
    if (!game) return '';
    const isKicking = (game.current_turn === 0 && isCreator) || (game.current_turn === 1 && !isCreator);
    return isKicking ? 'Pateas' : 'Atajas';
  };

  const getOpponentRole = () => {
    if (!game) return '';
    const isKicking = (game.current_turn === 0 && isCreator) || (game.current_turn === 1 && !isCreator);
    return isKicking ? 'Ataja' : 'Patea';
  };

  // Define variables that are used in multiple places
  const myChoice = isCreator ? game?.creator_choice : game?.joiner_choice;
  const opponentChoice = isCreator ? game?.joiner_choice : game?.creator_choice;
  const showChoices = game?.game_phase === 'revealing' && game.creator_choice !== null && game.joiner_choice !== null;

  // Helper functions defined with useCallback
  const triggerConfetti = useCallback(() => {
    confetti({
      particleCount: 100,
      spread: 70,
      origin: { y: 0.6 },
      colors: ['#10B981', '#059669', '#047857', '#065F46']
    });
  }, []);

  const updateGameTimer = useCallback(async (newTime: number) => {
    if (!game || !isCreator) return;

    await supabase
      .from('games')
      .update({ time_left: newTime })
      .eq('id', game.id);
  }, [game, isCreator]);

  const handlePlayerChoice = useCallback(async (position: number) => {
    if (!game || !isMyTurn() || game.game_phase !== 'selecting') return;

    const updateData: any = {
      time_left: 0
    };

    if (isCreator) {
      updateData.creator_choice = position;
    } else {
      updateData.joiner_choice = position;
    }

    // Check if both players have chosen
    const otherPlayerChoice = isCreator ? game.joiner_choice : game.creator_choice;
    if (otherPlayerChoice !== null) {
      // Both players have chosen, calculate result and update scores
      updateData.game_phase = 'revealing';
      
      // Calculate result
      const creatorChoice = isCreator ? position : otherPlayerChoice;
      const joinerChoice = isCreator ? otherPlayerChoice : position;
      
      const isGoal = creatorChoice !== joinerChoice;
      const isCreatorKicking = game.current_turn === 0;
      
      if (isCreatorKicking) {
        // Creator kicks, joiner saves
        if (isGoal) {
          updateData.creator_score = game.creator_score + 1;
        }
      } else {
        // Joiner kicks, creator saves
        if (isGoal) {
          updateData.joiner_score = game.joiner_score + 1;
        }
      }
      
      updateData.last_result = isGoal ? 'goal' : 'save';
    }

    const { error } = await supabase
      .from('games')
      .update(updateData)
      .eq('id', game.id);

    if (error) {
      console.error('Error updating game:', error);
    }
  }, [game, isMyTurn, isCreator]);

  const nextTurn = useCallback(async () => {
    if (!game || !isCreator) {
      return;
    }

    const newTurn = game.current_turn === 0 ? 1 : 0;
    const newRound = newTurn === 0 ? game.current_round + 1 : game.current_round;
    
    if (newRound > 5) {
      // Game finished
      const winner = game.creator_score > game.joiner_score ? 'creator' : 
                     game.joiner_score > game.creator_score ? 'joiner' : 'tie';
      
      const { error } = await supabase
        .from('games')
        .update({
          status: 'finished',
          game_phase: 'finished',
          winner
        })
        .eq('id', game.id);
        
      if (error) {
        console.error('Error finishing game:', error);
      }
    } else {
      const { error } = await supabase
        .from('games')
        .update({
          current_turn: newTurn,
          current_round: newRound,
          game_phase: 'selecting',
          creator_choice: null,
          joiner_choice: null,
          time_left: 10,
          last_result: null
        })
        .eq('id', game.id);
        
      if (error) {
        console.error('Error updating to next turn:', error);
      }
    }
  }, [game, isCreator]);

  // Polling para actualizaciones del juego cada segundo
  useEffect(() => {
    if (!game?.id || gameMode === 'menu') {
      return;
    }


    const pollGame = async () => {
      try {
        
        const { data, error } = await supabase
          .from('games')
          .select('*')
          .eq('id', game.id)
          .single();

        if (error) {
          console.error('❌ Error polling game:', error);
          return;
        }

        if (data) {
          const updatedGame = data as Game;
          
          // Solo actualizar si hay cambios significativos
          const hasChanges = 
            updatedGame.status !== game.status ||
            updatedGame.game_phase !== game.game_phase ||
            updatedGame.current_turn !== game.current_turn ||
            updatedGame.current_round !== game.current_round ||
            updatedGame.creator_score !== game.creator_score ||
            updatedGame.joiner_score !== game.joiner_score ||
            updatedGame.time_left !== game.time_left ||
            updatedGame.creator_choice !== game.creator_choice ||
            updatedGame.joiner_choice !== game.joiner_choice ||
            updatedGame.last_result !== game.last_result ||
            updatedGame.joiner_id !== game.joiner_id;

          if (hasChanges) {
            setGame(updatedGame);
            
            // Trigger confetti on goals - solo una vez por ronda usando useRef
            
            if (updatedGame.last_result === 'goal' && 
                updatedGame.current_round !== confettiRoundRef.current) {
              confettiRoundRef.current = updatedGame.current_round;
              triggerConfetti();
            }

            // Auto-transition to playing mode when game starts
            if (updatedGame.status === 'playing' && gameMode !== 'playing') {
              setGameMode('playing');
            }
          }
        }
      } catch (err) {
        console.error('❌ Error in polling:', err);
      }
    };

    // Poll inmediatamente y luego cada segundo
    pollGame();
    const interval = setInterval(pollGame, 1000);

    return () => {
      clearInterval(interval);
    };
  }, [game?.id, gameMode]); // Removed triggerConfetti to prevent constant restarts


  // Connection timer
  useEffect(() => {
    if (connectionStatus === 'connecting' && connectionTimer > 0) {
      const timer = setTimeout(() => {
        setConnectionTimer(prev => prev - 1);
      }, 1000);
      return () => clearTimeout(timer);
    } else if (connectionTimer === 0) {
      setConnectionStatus('disconnected');
      setError('Tiempo de conexión agotado');
    }
  }, [connectionStatus, connectionTimer]);

  // Game timer
  useEffect(() => {
    if (game?.game_phase === 'selecting' && game.time_left > 0 && isMyTurn()) {
      const timer = setTimeout(async () => {
        if (game.time_left <= 1) {
          // Time's up - make default choice
          await handlePlayerChoice(3); // Default to center
        } else {
          await updateGameTimer(game.time_left - 1);
        }
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [game?.game_phase, game?.time_left, isMyTurn, handlePlayerChoice, updateGameTimer]);

  // Auto advance from revealing phase - solo el creador actualiza la DB
  useEffect(() => {
    console.log('🔍 Auto-advance useEffect triggered:', {
      game_phase: game?.game_phase,
      isCreator,
      willAutoAdvance: game?.game_phase === 'revealing' && isCreator,
      willWait: game?.game_phase === 'revealing' && !isCreator
    });
    
    // Limpiar timeout anterior si existe
    if (nextTurnTimeoutRef.current) {
      clearTimeout(nextTurnTimeoutRef.current);
      nextTurnTimeoutRef.current = null;
    }
    
    if (game?.game_phase === 'revealing' && isCreator) {
      console.log('🔄 Auto-advancing to next turn in 3 seconds (creator only)');
      nextTurnTimeoutRef.current = setTimeout(async () => {
        await nextTurn();
        nextTurnTimeoutRef.current = null;
      }, 3000);
    } else if (game?.game_phase === 'revealing') {
      console.log('🔄 Waiting for creator to advance to next turn (joiner)');
    }
    
    // Cleanup function
    return () => {
      if (nextTurnTimeoutRef.current) {
        clearTimeout(nextTurnTimeoutRef.current);
        nextTurnTimeoutRef.current = null;
      }
    };
  }, [game?.game_phase, isCreator]); // Removed nextTurn from dependencies

  const createGame = async () => {
    try {
      setConnectionStatus('connecting');
      setConnectionTimer(20);
      setError(null);
      
      const { data, error } = await supabase
        .from('games')
        .insert({
          creator_id: playerId,
        })
        .select()
        .single();

      if (error) throw error;

      setGame(data);
      setGameCode(data.game_code);
      setGameMode('create');
      setConnectionStatus('connected');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al crear el juego');
      setConnectionStatus('disconnected');
    }
  };

  const joinGame = async () => {
    console.log('🚪 Attempting to join game with code:', inputCode);
    
    if (!inputCode.trim()) {
      console.log('❌ No code provided');
      setError('Ingresa un código de juego');
      return;
    }

    try {
      console.log('🔄 Setting gameMode to join');
      setGameMode('join');
      setConnectionStatus('connecting');
      setConnectionTimer(20);
      setError(null);

      console.log('🔍 Searching for game with code:', inputCode.toUpperCase());
      
      // Find game by code
      const { data: gameData, error: findError } = await supabase
        .from('games')
        .select('*')
        .eq('game_code', inputCode.toUpperCase())
        .eq('status', 'waiting')
        .maybeSingle();

      console.log('🎯 Game search result:', { gameData, findError });

      if (findError || !gameData) {
        throw new Error('Juego no encontrado o ya iniciado');
      }

      console.log('✅ Game found, attempting to join...', {
        gameId: gameData.id,
        playerId,
        currentStatus: gameData.status
      });

      // Join game
      const { data, error } = await supabase
        .from('games')
        .update({
          joiner_id: playerId,
          status: 'playing',
          game_phase: 'selecting'
        })
        .eq('id', gameData.id)
        .select()
        .single();

      console.log('🎮 Join game result:', { data, error });

      if (error) throw error;

      console.log('🎉 Successfully joined game, updating state...', {
        gameStatus: data.status,
        gamePhase: data.game_phase,
        joinerId: data.joiner_id
      });

      setGame(data);
      setConnectionStatus('connected');
      console.log('🎮 Setting gameMode to playing');
      setGameMode('playing');
      
      console.log('✅ Join complete - final state should be playing mode');
    } catch (err) {
      console.error('❌ Error joining game:', err);
      setError(err instanceof Error ? err.message : 'Error al unirse al juego');
      setConnectionStatus('disconnected');
      setGameMode('menu');
    }
  };

  const copyGameCode = () => {
    navigator.clipboard.writeText(gameCode);
  };

  const renderGoal = () => {
    if (!game) return null;

    const getPositionContent = (pos: number) => {
      if (!showChoices) {
        // Show only my choice if I've chosen, otherwise show position number
        if (myChoice === pos) {
          return isMyTurn() ? '⚽' : '🥅';
        }
        return pos.toString();
      }
      
      const isMyChoice = myChoice === pos;
      const isOpponentChoice = opponentChoice === pos;
      
      if (isMyChoice && isOpponentChoice) {
        return '⚽🥅'; // Save
      } else if (isMyChoice) {
        return isMyTurn() ? '⚽' : '🥅';
      } else if (isOpponentChoice) {
        return isMyTurn() ? '🥅' : '⚽';
      }
      return '';
    };
    
    const getPositionStyle = (pos: number) => {
      if (!showChoices) {
        // Highlight my choice if I've made one
        if (myChoice === pos) {
          return 'bg-blue-100 text-blue-700';
        }
        return game.game_phase === 'selecting' && isMyTurn()
          ? 'hover:bg-green-100 hover:text-green-700 cursor-pointer'
          : 'cursor-not-allowed opacity-50';
      }
      
      const isMyChoice = myChoice === pos;
      const isOpponentChoice = opponentChoice === pos;
      
      if (isMyChoice && isOpponentChoice) {
        return 'bg-red-100 text-red-700'; // Save
      } else if (isMyChoice || isOpponentChoice) {
        return 'bg-green-100 text-green-700'; // Goal
      }
      return '';
    };
    
    return (
      <div className="flex flex-col items-center">
        <div className="bg-green-100 border-4 border-white rounded-lg p-4 shadow-lg">
          <table className="w-full border-collapse">
            <tbody>
              <tr>
                <td className="w-32 h-24 p-2">
                  <button
                    onClick={() => handlePlayerChoice(1)}
                    disabled={game.game_phase !== 'selecting' || !isMyTurn()}
                    className={`
                      w-full h-full rounded-lg border-2 border-green-600 bg-green-600 bg-opacity-80 
                      text-white font-bold text-lg shadow-lg transition-all duration-200
                      ${getPositionStyle(1)}
                      ${game.game_phase === 'selecting' && isMyTurn() ? 'hover:scale-105 hover:bg-opacity-100' : ''}
                    `}
                  >
                    {getPositionContent(1) || '1'}
                  </button>
                </td>
                <td className="w-32 h-48 p-2" rowSpan={2}>
                  <button
                    onClick={() => handlePlayerChoice(3)}
                    disabled={game.game_phase !== 'selecting' || !isMyTurn()}
                    className={`
                      w-full h-full rounded-lg border-2 border-green-600 bg-green-600 bg-opacity-80 
                      text-white font-bold text-lg shadow-lg transition-all duration-200
                      ${getPositionStyle(3)}
                      ${game.game_phase === 'selecting' && isMyTurn() ? 'hover:scale-105 hover:bg-opacity-100' : ''}
                    `}
                  >
                    {getPositionContent(3) || '3'}
                  </button>
                </td>
                <td className="w-32 h-24 p-2">
                  <button
                    onClick={() => handlePlayerChoice(4)}
                    disabled={game.game_phase !== 'selecting' || !isMyTurn()}
                    className={`
                      w-full h-full rounded-lg border-2 border-green-600 bg-green-600 bg-opacity-80 
                      text-white font-bold text-lg shadow-lg transition-all duration-200
                      ${getPositionStyle(4)}
                      ${game.game_phase === 'selecting' && isMyTurn() ? 'hover:scale-105 hover:bg-opacity-100' : ''}
                    `}
                  >
                    {getPositionContent(4) || '4'}
                  </button>
                </td>
              </tr>
              <tr>
                <td className="w-32 h-24 p-2">
                  <button
                    onClick={() => handlePlayerChoice(2)}
                    disabled={game.game_phase !== 'selecting' || !isMyTurn()}
                    className={`
                      w-full h-full rounded-lg border-2 border-green-600 bg-green-600 bg-opacity-80 
                      text-white font-bold text-lg shadow-lg transition-all duration-200
                      ${getPositionStyle(2)}
                      ${game.game_phase === 'selecting' && isMyTurn() ? 'hover:scale-105 hover:bg-opacity-100' : ''}
                    `}
                  >
                    {getPositionContent(2) || '2'}
                  </button>
                </td>
                <td className="w-32 h-24 p-2">
                  <button
                    onClick={() => handlePlayerChoice(5)}
                    disabled={game.game_phase !== 'selecting' || !isMyTurn()}
                    className={`
                      w-full h-full rounded-lg border-2 border-green-600 bg-green-600 bg-opacity-80 
                      text-white font-bold text-lg shadow-lg transition-all duration-200
                      ${getPositionStyle(5)}
                      ${game.game_phase === 'selecting' && isMyTurn() ? 'hover:scale-105 hover:bg-opacity-100' : ''}
                    `}
                  >
                    {getPositionContent(5) || '5'}
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  // Menu inicial
  if (gameMode === 'menu') {
    console.log('🏠 Rendering menu screen');
    return (
      <div className="min-h-screen bg-gradient-to-b from-blue-400 to-blue-600 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-md w-full text-center">
          <Users className="w-16 h-16 text-blue-600 mx-auto mb-4" />
          <h1 className="text-3xl font-bold text-gray-800 mb-6">Multijugador</h1>
          
          <div className="space-y-4">
            <button
              onClick={createGame}
              className="w-full bg-blue-600 text-white py-3 px-6 rounded-lg font-bold text-lg hover:bg-blue-700 transition-colors"
            >
              Crear Partido
            </button>
            
            <div className="space-y-2">
              <input
                type="text"
                placeholder="Código del juego"
                value={inputCode}
                onChange={(e) => setInputCode(e.target.value.toUpperCase())}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg text-center font-mono text-lg"
                maxLength={6}
              />
              <button
                onClick={joinGame}
                className="w-full bg-green-600 text-white py-3 px-6 rounded-lg font-bold text-lg hover:bg-green-700 transition-colors"
              >
                Unirse al Partido
              </button>
            </div>
          </div>
          
          {error && (
            <div className="mt-4 p-3 bg-red-100 text-red-700 rounded-lg text-sm">
              {error}
            </div>
          )}
          
          <button
            onClick={onBackToMenu}
            className="mt-6 text-gray-600 hover:text-gray-800 transition-colors"
          >
            ← Volver al menú
          </button>
        </div>
      </div>
    );
  }

  // Joining game
  if (gameMode === 'join') {
    console.log('🔄 Rendering join screen (loading)...');
    return (
      <div className="min-h-screen bg-gradient-to-b from-blue-400 to-blue-600 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-md w-full text-center">
          <h1 className="text-2xl font-bold text-gray-800 mb-4">Uniéndose al partido...</h1>
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
        </div>
      </div>
    );
  }

  // Esperando jugador
  if (gameMode === 'create' && game?.status === 'waiting') {
    console.log('⏳ Rendering waiting for player screen');
    return (
      <div className="min-h-screen bg-gradient-to-b from-blue-400 to-blue-600 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-md w-full text-center">
          <div className="flex items-center justify-center mb-4">
            {connectionStatus === 'connected' ? (
              <Wifi className="w-8 h-8 text-green-600" />
            ) : (
              <WifiOff className="w-8 h-8 text-red-600" />
            )}
          </div>
          
          <h1 className="text-2xl font-bold text-gray-800 mb-4">Esperando Jugador</h1>
          
          <div className="bg-gray-50 rounded-lg p-4 mb-6">
            <p className="text-sm text-gray-600 mb-2">Código del juego:</p>
            <div className="flex items-center justify-center gap-2">
              <span className="text-3xl font-mono font-bold text-blue-600">{gameCode}</span>
              <button
                onClick={copyGameCode}
                className="p-2 text-gray-600 hover:text-gray-800 transition-colors"
                title="Copiar código"
              >
                <Copy className="w-5 h-5" />
              </button>
            </div>
          </div>
          
          <div className="text-center">
            <div className="text-2xl font-bold text-blue-600 mb-2">{connectionTimer}s</div>
            <p className="text-sm text-gray-600">Tiempo restante de conexión</p>
          </div>
          
          <button
            onClick={onBackToMenu}
            className="mt-6 text-gray-600 hover:text-gray-800 transition-colors"
          >
            ← Cancelar
          </button>
        </div>
      </div>
    );
  }

  // Juego terminado
  if (game?.status === 'finished') {
    console.log('🏆 Rendering game finished screen');
    const myScore = isCreator ? game.creator_score : game.joiner_score;
    const opponentScore = isCreator ? game.joiner_score : game.creator_score;
    const winner = myScore > opponentScore ? 'Tú' : 
                   opponentScore > myScore ? 'Oponente' : 'Empate';
    
    return (
      <div className="min-h-screen bg-gradient-to-b from-blue-400 to-blue-600 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-md w-full text-center">
          <Trophy className="w-16 h-16 text-yellow-500 mx-auto mb-4" />
          <h1 className="text-3xl font-bold text-gray-800 mb-4">
            {winner === 'Empate' ? '¡Empate!' : `¡${winner} Ganas!`}
          </h1>
          
          <div className="bg-gray-50 rounded-lg p-4 mb-6">
            <div className="text-2xl font-bold text-gray-800">
              {myScore} - {opponentScore}
            </div>
            <div className="text-sm text-gray-600 mt-1">
              Tú vs Oponente
            </div>
          </div>
          
          <button
            onClick={onBackToMenu}
            className="w-full bg-blue-600 text-white py-3 px-6 rounded-lg font-bold text-lg hover:bg-blue-700 transition-colors"
          >
            Volver al Menú
          </button>
        </div>
      </div>
    );
  }

  // Juego en progreso
  if (!game) {
    return null;
  }


  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-400 to-blue-600 p-4">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="bg-white rounded-2xl shadow-lg p-6 mb-6">
          <div className="flex justify-between items-center mb-4">
            <div className="flex items-center gap-2">
              <Users className="w-6 h-6 text-blue-600" />
              <span className="font-bold text-gray-800">Ronda {game.current_round}/5</span>
            </div>
            
            <div className="text-2xl font-bold text-gray-800 flex items-center gap-2">
              <User className="w-6 h-6 text-blue-600" />
              {isCreator ? game.creator_score : game.joiner_score} - {isCreator ? game.joiner_score : game.creator_score}
              <User className="w-6 h-6 text-green-600" />
            </div>
            
            {game.game_phase === 'selecting' && isMyTurn() && (
              <div className="flex items-center gap-2">
                <Timer className="w-5 h-5 text-orange-500" />
                <div className={`text-2xl font-bold ${game.time_left <= 3 ? 'text-red-500' : 'text-orange-500'}`}>
                  {game.time_left}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Game Area */}
        <div className="space-y-6">
          {/* Current Turn Info */}
          <div className="bg-white rounded-xl shadow-lg p-6 text-center">
            <h2 className="text-xl font-bold text-gray-800 mb-2">
              {isMyTurn() ? `${getCurrentRole()} • Oponente ${getOpponentRole()}` : `Oponente ${getOpponentRole()} • Tú ${getCurrentRole()}`}
            </h2>
            {game.last_result && (
              <div className={`text-lg font-bold ${
                game.last_result === 'goal' ? 'text-green-600' : 'text-red-600'
              }`}>
                {game.last_result === 'goal' ? '⚽ ¡GOL!' : '🥅 ¡ATAJADA!'}
              </div>
            )}
            {!isMyTurn() && game.game_phase === 'selecting' && !myChoice && (
              <p className="text-gray-600">Esperando al oponente...</p>
            )}
            {myChoice && game.game_phase === 'selecting' && !showChoices && (
              <p className="text-blue-600">Has elegido. Esperando al oponente...</p>
            )}
          </div>

          {/* Goal */}
          <div className="bg-white rounded-xl shadow-lg p-8">
            <h3 className="text-lg font-bold text-center mb-6 text-blue-600">
              {showChoices 
                ? 'Resultado del turno'
                : myChoice
                ? 'Esperando al oponente...'
                : isMyTurn() 
                ? (getCurrentRole() === 'Pateas' ? 'Elige dónde patear' : 'Elige dónde atajar')
                : 'Esperando al oponente...'
              }
            </h3>
            {renderGoal()}
            
            {showChoices && (
              <div className="mt-6 text-center text-sm text-gray-600">
                <p className="mb-2">
                  {isCreator 
                    ? `Tú: ${game.creator_choice} • Oponente: ${game.joiner_choice}`
                    : `Tú: ${game.joiner_choice} • Oponente: ${game.creator_choice}`
                  }
                </p>
                <p>Preparando siguiente turno...</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}