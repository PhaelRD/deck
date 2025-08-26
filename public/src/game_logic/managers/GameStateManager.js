// src/game_logic/managers/GameStateManager.js
import { Player } from '../player.js';
import { Card } from '../card.js';

export class GameStateManager {
    constructor() {
        this.player = null;
        this.opponent = null;
        this.localPlayerRole = null;
        this.turnOwner = null;
        this.currentTurnNumber = 0;
        this.isGameOver = false;
        this.MAX_PLAYER_HP = 30;
        this.MAX_FIELD_SIZE = 5;
    }

    initializePlayers(playerData, opponentData, localPlayerRole) {
        this.player = new Player(playerData.name);
        this.opponent = new Player(opponentData.name);
        this.localPlayerRole = localPlayerRole;
    }

    updateStateFromFirebase(gameState, gameData) {
        if (!this.player || !this.opponent) {
            const playerRole = gameData.player1.id === this.localPlayerRole ? 'player1' : 'player2';
            const opponentRole = playerRole === 'player1' ? 'player2' : 'player1';
            this.initializePlayers(gameData[playerRole], gameData[opponentRole], playerRole);
        }
        
        const playerState = gameState[this.localPlayerRole];
        const opponentState = gameState[this.localPlayerRole === 'player1' ? 'player2' : 'player1'];

        Object.assign(this.player, { hp: playerState.hp, mana: playerState.mana, manaMax: playerState.manaMax, fatigueCounter: playerState.fatigue, damageTaken: playerState.damageTaken });
        Object.assign(this.opponent, { hp: opponentState.hp, mana: opponentState.mana, manaMax: opponentState.manaMax, fatigueCounter: opponentState.fatigue, damageTaken: opponentState.damageTaken });

        this.player.deck = playerState.deck.map(Card.fromData).filter(Boolean);
        this.player.hand = playerState.hand.map(Card.fromData).filter(Boolean);
        this.player.field = playerState.field.map(Card.fromData).filter(Boolean);
        this.opponent.deck = opponentState.deck.map(Card.fromData).filter(Boolean);
        this.opponent.hand = opponentState.hand.map(Card.fromData).filter(Boolean);
        this.opponent.field = opponentState.field.map(Card.fromData).filter(Boolean);
        
        this.turnOwner = gameState.turnOwner === this.localPlayerRole ? 'player' : 'opponent';
        this.currentTurnNumber = gameState.turnNumber;
    }

    getCardByUid(uid) {
        return [...this.player.field, ...this.opponent.field, ...this.player.hand].find(c => c.uid === uid);
    }
    
    findCardOwner(card) {
        if (this.player.field.includes(card) || this.player.hand.includes(card)) return this.player;
        if (this.opponent.field.includes(card) || this.opponent.hand.includes(card)) return this.opponent;
        return null;
    }

    getAllMinions() {
        return [...this.player.field, ...this.opponent.field];
    }
}