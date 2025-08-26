// src/main.js
import { UIManager } from './ui_components/ui_manager.js';
import { auth } from './firebase_config.js';
import { OnlineGameManager } from './game_logic/online_game_manager.js';
import { PlayerData } from './user/player_data.js';
import { QuestManager } from './game_logic/quest_manager.js';

if (document.querySelector('.game-layout')) {
  auth.onAuthStateChanged(async user => {
      if (user) {
          const urlParams = new URLSearchParams(window.location.search);
          const gameId = urlParams.get('gameId');

          if (!gameId) {
              console.error("Nenhum ID de jogo encontrado. Redirecionando...");
              window.location.href = 'play_selection.html';
              return;
          }

          const playerData = new PlayerData();
          await playerData.load();
          const questManager = new QuestManager(playerData);

          const uiManager = new UIManager();
          const gameManager = new OnlineGameManager(uiManager, questManager);
          
          uiManager.setGameManager(gameManager);
          gameManager.start();

      } else {
          console.error("Nenhum usuário autenticado. Redirecionando para o login.");
          window.location.href = 'login.html';
      }
  });
}