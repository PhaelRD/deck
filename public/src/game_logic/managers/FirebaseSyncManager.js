// src/game_logic/managers/FirebaseSyncManager.js
import { db } from '../../firebase_config.js';

export class FirebaseSyncManager {
    constructor(gameId) {
        this.gameId = gameId;
        this.gameRef = db.collection('games').doc(gameId);
        this.gameListener = null;
    }

    listenForUpdates(onUpdate) {
        this.gameListener = this.gameRef.onSnapshot(doc => {
            const gameData = doc.data();
            if (gameData) onUpdate(gameData);
        });
    }

    async commitGameState(state) {
        const localPlayerState = state.player.serialize();
        const opponentState = state.opponent.serialize();
        
        const opponentRole = state.localPlayerRole === 'player1' ? 'player2' : 'player1';
        const turnOwnerRole = state.turnOwner === 'player' ? state.localPlayerRole : opponentRole;

        const newGameState = {
            turnOwner: turnOwnerRole,
            turnNumber: state.currentTurnNumber,
            [state.localPlayerRole]: localPlayerState,
            [opponentRole]: opponentState,
        };

        try {
            await this.gameRef.update({ gameState: newGameState });
        } catch (e) {
            console.warn("Falha ao salvar o estado do jogo (a partida pode ter terminado).", e);
        }
    }

    async setWinner(winnerRole) {
        await this.gameRef.update({ winner: winnerRole });
    }

    async cleanup() {
        if (this.gameListener) this.gameListener();
        
        try {
            await this.gameRef.delete();
            console.log("Documento do jogo foi removido.");
        } catch (error) {
            console.error("Erro ao remover o jogo do Firestore:", error);
        }
    }
}