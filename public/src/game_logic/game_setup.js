// src/game_logic/game_setup.js
import { db } from '../firebase_config.js';

function shuffleArray(array) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
}

export async function initializeGameState(gameData) {
    const gameRef = db.collection('games').doc(gameData.gameId);
    const p1_deck = gameData.player1.deck.map(id => ({ id, uid: Math.random().toString(36).slice(2) }));
    const p2_deck = gameData.player2.deck.map(id => ({ id, uid: Math.random().toString(36).slice(2) }));
    shuffleArray(p1_deck);
    shuffleArray(p2_deck);
    const initialGameState = {
        turnOwner: 'player1',
        turnNumber: 1,
        player1: { hp: 30, mana: 1, manaMax: 1, fatigue: 0, damageTaken: 0, deck: p1_deck, hand: p1_deck.splice(0, 3), field: [] },
        player2: { hp: 30, mana: 1, manaMax: 1, fatigue: 0, damageTaken: 0, deck: p2_deck, hand: p2_deck.splice(0, 4), field: [] }
    };
    await gameRef.update({ gameState: initialGameState, winner: null, status: 'initialized' });
}