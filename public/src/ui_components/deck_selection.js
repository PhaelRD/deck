// src/ui_components/deck_selection.js
import { PlayerData } from '../user/player_data.js';
import { auth, db } from '../firebase_config.js';

const DECK_SIZE = 30;
let gameListener = null;
let playerRole = null;

async function handleLeaveSelection(gameRef) {
    if (gameListener) gameListener();
    if (playerRole && gameRef) {
        await gameRef.update({
            [`${playerRole}.status`]: 'left'
        });
    }
    window.location.href = 'index.html';
}

auth.onAuthStateChanged(async user => {
    if (user) {
        await initializeDeckSelectionPage();
    } else {
        window.location.href = 'login.html';
    }
});

async function initializeDeckSelectionPage() {
    const playerData = new PlayerData();
    await playerData.load();

    const urlParams = new URLSearchParams(window.location.search);
    const gameId = urlParams.get('gameId');

    if (!gameId) {
        alert("ID de jogo inválido. Retornando ao menu.");
        window.location.href = 'play_selection.html';
        return;
    }

    const gameRef = db.collection('games').doc(gameId);
    
    const backButton = document.querySelector('.back-button');
    backButton.addEventListener('click', (e) => {
        e.preventDefault(); 
        handleLeaveSelection(gameRef);
    });

    window.addEventListener('beforeunload', () => handleLeaveSelection(gameRef));

    const headerEl = document.querySelector('.selection-header h1');
    const deckListEl = document.getElementById('deckList');
    deckListEl.innerHTML = ''; 

    headerEl.textContent = 'Escolha seu Deck para a Batalha Online';
    await handleOnlineDeckSelection(playerData, gameId, gameRef, deckListEl);
}

async function handleOnlineDeckSelection(playerData, gameId, gameRef, deckListEl) {
    const gameDoc = await gameRef.get();

    if (!gameDoc.exists) {
        alert("Jogo não encontrado!");
        window.location.href = 'play_selection.html';
        return;
    }

    const gameData = gameDoc.data();
    const playerId = auth.currentUser.uid;
    playerRole = gameData.player1.id === playerId ? 'player1' : 'player2';
    const opponentRole = playerRole === 'player1' ? 'player2' : 'player1';

    if (gameListener) gameListener();
    gameListener = gameRef.onSnapshot(async (doc) => {
        const updatedGameData = doc.data();
        if (!updatedGameData) return;

        if (updatedGameData[opponentRole]?.status === 'left') {
            if(gameListener) gameListener();
            alert('O oponente saiu. Voltando para a fila...');
            await gameRef.delete(); 
            window.location.href = `matchmaking.html?queue=casual`;
            return;
        }

        if (updatedGameData.status === 'initialized') {
            if (gameListener) gameListener();
            window.location.href = `game.html?gameId=${updatedGameData.gameId}`;
            return; 
        }

        const bothDecksSelected = updatedGameData.player1.deck && updatedGameData.player2.deck;

        if (bothDecksSelected && playerRole === 'player1' && updatedGameData.status === 'starting') {
            await gameRef.update({ status: 'initializing' }); 
            
            // CORREÇÃO: Importa a função do novo arquivo 'game_setup.js'
            const { initializeGameState } = await import('../game_logic/game_setup.js');
            // CORREÇÃO: Chama a função diretamente
            await initializeGameState(updatedGameData);
        }
    });

    if (gameData[playerRole].deck) {
        renderWaitingForOpponent(deckListEl);
        return;
    }
    
    const playableDecks = playerData.decks
        .filter(deck => deck.cards.length === DECK_SIZE && deck.isValid);

    if (playableDecks.length === 0) {
        renderNoDecksMessage(deckListEl);
        return;
    }

    playableDecks.forEach(deck => {
        const deckEl = createDeckElement(deck);
        deckEl.addEventListener('click', async () => {
            await gameRef.update({
                [`${playerRole}.deck`]: deck.cards,
                [`${playerRole}.status`]: 'ready'
            });
            renderWaitingForOpponent(deckListEl);
        });
        deckListEl.appendChild(deckEl);
    });
}

function renderWaitingForOpponent(deckListEl) {
    deckListEl.innerHTML = `
        <div class="no-decks-message">
            <h3>Deck selecionado!</h3>
            <p>Aguardando o oponente escolher o deck dele...</p>
        </div>
    `;
}

function createDeckElement(deck) {
    const deckEl = document.createElement('div');
    deckEl.className = 'deck-item';
    if (!deck.isValid) {
        deckEl.classList.add('invalid');
    }
    deckEl.innerHTML = `
        <h3>${deck.name}</h3>
        <p>${deck.cards.length} / ${DECK_SIZE} Cartas</p>
        ${!deck.isValid ? '<span class="invalid-tag">Deck Inválido</span>' : ''}
    `;
    return deckEl;
}

function renderNoDecksMessage(deckListEl) {
    deckListEl.innerHTML = `
        <div class="no-decks-message">
            <h3>Nenhum deck de ${DECK_SIZE} cartas válido encontrado!</h3>
            <p>Vá para "Montar Decks" e crie um deck com exatamente ${DECK_SIZE} cartas para poder jogar.</p>
        </div>
    `;
}