// src/game_logic/managers/TurnManager.js

export class TurnManager {
    constructor(gameStateManager, uiManager) {
        this.state = gameStateManager;
        this.ui = uiManager;
        this.TURN_DURATION = 45000;
        this.turnTimerId = null;
    }

    /**
     * Lógica de início de turno centralizada.
     * Agora é responsável por preparar o turno do jogador local.
     */
    startPlayerTurn() {
        if (this.state.turnOwner !== 'player') return;

        const player = this.state.player;
        player.gainMana();
        this.drawCardForPlayer(player);
        player.wakeUpLacaios();
        player.resetLacaioAttacks();
        
        this.startPlayerTurnTimer();

        // CORREÇÃO: A chamada extra para renderFields foi removida daqui
        // para evitar renderizações duplicadas, pois agora é controlada
        // pelo OnlineGameManager.
    }

    /**
     * A função endTurn agora é mais simples.
     * Ela apenas finaliza o turno atual, sem preparar o próximo.
     */
    endTurn() {
        if (this.state.isGameOver || this.state.turnOwner !== 'player') return false;
        
        this.clearPlayerTurnTimer();
        
        this.state.turnOwner = 'opponent';
        this.state.currentTurnNumber++;
        return true; 
    }
    
    drawCardForPlayer(player) {
        const drawResult = player.drawCard();
        if (drawResult.drawnCard) {
            document.dispatchEvent(new CustomEvent('game:cardDrawn', { 
                detail: { player: player, card: drawResult.drawnCard } 
            }));
        } else if (drawResult.fatigue) {
            player.fatigueCounter++;
            const damage = player.fatigueCounter;
            player.takeDamage(damage);
        }
    }

    startPlayerTurnTimer() {
        this.clearPlayerTurnTimer();
        this.ui.startTurnTimer(this.TURN_DURATION);
        this.turnTimerId = setTimeout(() => {
            document.dispatchEvent(new CustomEvent('turnTimeEnd')); 
        }, this.TURN_DURATION);
    }

    clearPlayerTurnTimer() {
        if (this.turnTimerId) {
            clearTimeout(this.turnTimerId);
            this.turnTimerId = null;
        }
        this.ui.stopTurnTimer();
    }
}