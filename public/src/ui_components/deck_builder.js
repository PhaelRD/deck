// src/ui_components/deck_builder.js

import { PlayerData } from '../user/player_data.js';
import { CARD_POOL } from '../game_logic/card.js';
// CORREÇÃO: Importa o CardRenderer no lugar do UIManager
import { CardRenderer } from './game_ui/CardRenderer.js'; 
import { auth } from '../firebase_config.js';

auth.onAuthStateChanged(async user => {
    if (user) {
        await initializeDeckBuilderPage();
    } else {
        window.location.href = 'login.html';
    }
});

async function initializeDeckBuilderPage() {
    const playerData = new PlayerData();
    await playerData.load();
    // CORREÇÃO: Cria uma instância do CardRenderer
    const cardRenderer = new CardRenderer(null); 

    let currentDeckIndex = 0;
    const MAX_DECK_SIZE = 30;
    const MAX_COPIES = 2;

    const collectionGridEl = document.getElementById('collectionGrid');
    const deckListEl = document.getElementById('deckList');
    const deckSelectorEl = document.getElementById('deckSelector');
    const deckNameInputEl = document.getElementById('deckNameInput');
    const deckCardCountEl = document.getElementById('deckCardCount');
    const manaFilterEl = document.getElementById('manaFilter');
    const collectionFilterEl = document.getElementById('collectionFilter');

    function renderAll() {
        renderDeckSelector();
        renderDeckList();
        renderCollection();
    }

    function renderDeckSelector() {
        deckSelectorEl.innerHTML = '';
        playerData.decks.forEach((deck, index) => {
            const option = document.createElement('option');
            option.value = index;
            option.textContent = `${deck.name} ${!deck.isValid ? '(Inválido)' : ''}`;
            option.selected = index === currentDeckIndex;
            deckSelectorEl.appendChild(option);
        });
    }

    function renderDeckList() {
        const currentDeck = playerData.decks[currentDeckIndex];
        deckNameInputEl.value = currentDeck.name;
        deckCardCountEl.textContent = `${currentDeck.cards.length}/${MAX_DECK_SIZE}`;
        deckListEl.innerHTML = '';

        deckCardCountEl.classList.toggle('valid-deck', currentDeck.cards.length === MAX_DECK_SIZE);
        deckCardCountEl.classList.toggle('invalid-deck', currentDeck.cards.length !== MAX_DECK_SIZE);

        const cardCountsInDeck = currentDeck.cards.reduce((acc, cardId) => {
            acc[cardId] = (acc[cardId] || 0) + 1;
            return acc;
        }, {});

        const sortedCards = Object.keys(cardCountsInDeck)
            .map(id => playerData.getCardDataById(id))
            .filter(card => card)
            .sort((a,b) => a.cost - b.cost || a.name.localeCompare(b.name));

        sortedCards.forEach(cardData => {
            const item = document.createElement('div');
            item.className = 'deck-card-item';
            item.dataset.cardId = cardData.id;
            item.style.borderLeftColor = `var(--rarity-${cardData.rarity.toLowerCase()})`;
            
            const ownedCount = playerData.collection[cardData.id] || 0;
            const inDeckCount = cardCountsInDeck[cardData.id];
            if (inDeckCount > ownedCount) {
                item.classList.add('invalid-card');
            }

            item.innerHTML = `<div class="deck-card-cost">${cardData.cost}</div><div class="deck-card-name">${cardData.name}</div><div class="deck-card-quantity">x${inDeckCount}</div>`;
            deckListEl.appendChild(item);
        });
    }

    function renderCollection() {
        collectionGridEl.innerHTML = '';
        const currentDeck = playerData.decks[currentDeckIndex];
        const deckCardCounts = currentDeck.cards.reduce((acc, cardId) => { acc[cardId] = (acc[cardId] || 0) + 1; return acc; }, {});

        const selectedMana = manaFilterEl.value;
        const selectedCollection = collectionFilterEl.value;

        const filteredPool = CARD_POOL.filter(card => {
            const collectionMatch = selectedCollection === 'all' || card.collection === selectedCollection;
            let manaMatch = true;
            if (selectedMana !== 'all') {
                manaMatch = selectedMana === '7+' ? card.cost >= 7 : card.cost === parseInt(selectedMana, 10);
            }
            return collectionMatch && manaMatch;
        });

        filteredPool.forEach(cardTpl => {
            const ownedCount = playerData.collection[cardTpl.id] || 0;
            const inDeckCount = deckCardCounts[cardTpl.id] || 0;

            // CORREÇÃO: Usa a instância do cardRenderer para renderizar o card
            const cardEl = cardRenderer.renderCard(cardTpl.clone(), 'collection'); 
            cardEl.dataset.cardId = cardTpl.id;
            
            if (ownedCount === 0) {
                cardEl.classList.add('unowned-in-collection');
            } else if (inDeckCount >= MAX_COPIES || currentDeck.cards.length >= MAX_DECK_SIZE || inDeckCount >= ownedCount) {
                cardEl.classList.add('deck-limit-reached');
            }
            
            collectionGridEl.appendChild(cardEl);
        });
    }

    function saveCurrentDeck() {
        const currentDeck = playerData.decks[currentDeckIndex];
        playerData.saveDeck(currentDeckIndex, deckNameInputEl.value, currentDeck.cards);
    }

    function addCardToDeck(cardId) {
        const currentDeck = playerData.decks[currentDeckIndex];
        const ownedCount = playerData.collection[cardId] || 0;
        const inDeckCount = currentDeck.cards.filter(id => id === cardId).length;
        if (currentDeck.cards.length >= MAX_DECK_SIZE || inDeckCount >= MAX_COPIES || inDeckCount >= ownedCount) return;
        currentDeck.cards.push(cardId);
        saveCurrentDeck();
        renderAll();
    }

    function removeCardFromDeck(cardId) {
        const currentDeck = playerData.decks[currentDeckIndex];
        const cardIndex = currentDeck.cards.lastIndexOf(cardId);
        if (cardIndex > -1) {
            currentDeck.cards.splice(cardIndex, 1);
            saveCurrentDeck();
            renderAll();
        }
    }

    deckSelectorEl.addEventListener('change', (e) => {
        saveCurrentDeck();
        currentDeckIndex = parseInt(e.target.value, 10);
        renderAll();
    });
    deckNameInputEl.addEventListener('blur', () => {
        saveCurrentDeck();
        renderDeckSelector();
    });
    collectionGridEl.addEventListener('click', (e) => {
        const card = e.target.closest('.card');
        if (card && card.dataset.cardId && !card.classList.contains('deck-limit-reached') && !card.classList.contains('unowned-in-collection')) {
            addCardToDeck(card.dataset.cardId);
        }
    });
    deckListEl.addEventListener('click', (e) => {
        const item = e.target.closest('.deck-card-item');
        if (item?.dataset.cardId) removeCardFromDeck(item.dataset.cardId);
    });
    manaFilterEl.addEventListener('change', renderCollection);
    collectionFilterEl.addEventListener('change', renderCollection);
    
    renderAll();
}