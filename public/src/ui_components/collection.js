// src/ui_components/collection.js
import { PlayerData } from '../user/player_data.js';
import { CARD_POOL, CraftingCosts } from '../game_logic/card.js';
// CORREÇÃO: Importa o CardRenderer em vez do UIManager
import { CardRenderer } from './game_ui/CardRenderer.js';
import { auth } from '../firebase_config.js';

// Espera o estado de autenticação mudar
auth.onAuthStateChanged(async user => {
    if (user) {
        // Se o usuário estiver logado, inicializa a página
        await initializeCollectionPage();
    } else {
        // Se não, redireciona para o login
        window.location.href = 'login.html';
    }
});

async function initializeCollectionPage() {
    // --- ELEMENTOS DO DOM ---
    const playerData = new PlayerData();
    await playerData.load(); // Carrega os dados do jogador logado
    // CORREÇÃO: Cria uma instância do CardRenderer
    const cardRenderer = new CardRenderer(null);

    const playerDustEl = document.getElementById('playerDust');
    const collectionGridEl = document.getElementById('collectionGrid');
    const rarityFilterEl = document.getElementById('rarityFilter');
    const collectionFilterEl = document.getElementById('collectionFilter');
    const quantityFilterEl = document.getElementById('quantityFilter');

    // Elementos do Modal
    const cardDetailModal = document.getElementById('cardDetailModal');
    const closeModalBtn = document.getElementById('closeModalBtn');
    const modalCardView = document.getElementById('modalCardView');
    const modalCardDetails = document.getElementById('modalCardDetails');

    // --- FUNÇÕES PRINCIPAIS ---
    function updateCurrencyDisplay() {
        playerDustEl.textContent = playerData.dust;
    }

    function renderCollection() {
        collectionGridEl.innerHTML = '';
        const selectedRarity = rarityFilterEl.value;
        const selectedCollection = collectionFilterEl.value;
        const selectedQuantity = quantityFilterEl.value;

        const filteredPool = CARD_POOL.filter(card => {
            const quantity = playerData.collection[card.id] || 0;
            const rarityMatch = selectedRarity === 'all' || card.rarity === selectedRarity;
            const collectionMatch = selectedCollection === 'all' || card.collection === selectedCollection;
            const quantityMatch = selectedQuantity === 'all' ||
                                  (selectedQuantity === 'owned' && quantity > 0) ||
                                  (selectedQuantity === 'unowned' && quantity === 0);
            return rarityMatch && collectionMatch && quantityMatch;
        });

        const sortedCardPool = [...filteredPool].sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name));

        sortedCardPool.forEach(cardTpl => {
            const quantity = playerData.collection[cardTpl.id] || 0;
            const container = document.createElement('div');
            container.className = 'collection-card-container';
            container.dataset.cardId = cardTpl.id;
            if (quantity === 0) container.classList.add('unowned');

            // CORREÇÃO: Usa a instância do cardRenderer para renderizar o card
            const cardEl = cardRenderer.renderCard(cardTpl.clone(), 'collection');
            cardEl.draggable = false;
            container.appendChild(cardEl);

            if (quantity > 0) {
                const quantityBadge = document.createElement('div');
                quantityBadge.className = 'card-quantity';
                quantityBadge.textContent = `x${quantity}`;
                container.appendChild(quantityBadge);
            }
            collectionGridEl.appendChild(container);
        });
    }

    // --- FUNÇÕES DO MODAL ---
    function openDetailModal(cardId) {
        const cardData = playerData.getCardDataById(cardId);
        if (!cardData) return;

        modalCardView.innerHTML = '';
        // CORREÇÃO: Usa a instância do cardRenderer aqui também
        const cardEl = cardRenderer.renderCard(cardData.clone(), 'modal');
        modalCardView.appendChild(cardEl);

        const quantity = playerData.collection[cardId] || 0;
        const costs = CraftingCosts[cardData.rarity];
        
        const quantityDisplay = `<div class="modal-card-quantity">Você possui: ${quantity}</div>`;
        const craftButton = `<button class="craft-button" data-card-id="${cardId}">Criar (${costs.craft} Poeira)</button>`;
        const disenchantButton = `<button class="disenchant-button" data-card-id="${cardId}">Pó (+${costs.disenchant})</button>`;
        
        modalCardDetails.innerHTML = quantityDisplay + (quantity > 0 ? craftButton + disenchantButton : craftButton);
        cardDetailModal.style.display = 'flex';
    }

    function closeModal() {
        cardDetailModal.style.display = 'none';
    }

    function handleCraft(cardId) {
        const card = playerData.getCardDataById(cardId);
        const cost = CraftingCosts[card.rarity].craft;
        if (playerData.spendDust(cost)) {
            playerData.addCard(cardId);
            openDetailModal(cardId);
            rerender();
        } else {
            alert("Poeira insuficiente!");
        }
    }

    function handleDisenchant(cardId) {
        const card = playerData.getCardDataById(cardId);
        const value = CraftingCosts[card.rarity].disenchant;
        if (playerData.removeCard(cardId)) {
            playerData.addDust(value);
            openDetailModal(cardId);
            rerender();
        }
    }

    function rerender() {
        updateCurrencyDisplay();
        renderCollection();
    }

    // --- EVENT LISTENERS ---
    collectionGridEl.addEventListener('click', (e) => {
        const container = e.target.closest('.collection-card-container');
        if (container?.dataset.cardId) openDetailModal(container.dataset.cardId);
    });
    modalCardDetails.addEventListener('click', (e) => {
        const cardId = e.target.dataset.cardId;
        if (!cardId) return;
        if (e.target.classList.contains('craft-button')) handleCraft(cardId);
        if (e.target.classList.contains('disenchant-button')) handleDisenchant(cardId);
    });
    closeModalBtn.addEventListener('click', closeModal);
    cardDetailModal.addEventListener('click', (e) => {
        if (e.target === cardDetailModal) closeModal();
    });
    rarityFilterEl.addEventListener('change', renderCollection);
    collectionFilterEl.addEventListener('change', renderCollection);
    quantityFilterEl.addEventListener('change', renderCollection);

    // --- EXECUÇÃO INICIAL ---
    rerender();
}