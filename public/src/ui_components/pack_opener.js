// src/ui_components/pack_opener.js
import { PlayerData } from '../user/player_data.js';
import { Pack } from '../utils/pack_manager.js';
import { CardRenderer } from './game_ui/CardRenderer.js';
import { auth } from '../firebase_config.js';

// Espera o estado de autenticação mudar
auth.onAuthStateChanged(async user => {
    if (user) {
        // Se o usuário estiver logado, inicializa a página
        await initializePackOpenerPage();
    } else {
        // Se não, redireciona para o login
        window.location.href = 'login.html';
    }
});

async function initializePackOpenerPage() {
    // --- CONFIGURAÇÃO ---
    const availablePacks = [
        new Pack('Pacote Base', 'Base', 100),
    ];

    // --- INICIALIZAÇÃO ---
    const playerData = new PlayerData();
    await playerData.load();
    const cardRenderer = new CardRenderer(null); // Usamos o CardRenderer diretamente

    const playerGoldEl = document.getElementById('playerGold');
    const packShopEl = document.getElementById('packShop');
    const packRevealModal = document.getElementById('packRevealModal');
    const revealedCardsContainer = document.getElementById('revealedCardsContainer');
    const closeRevealModalBtn = document.getElementById('closeRevealModal');

    // --- FUNÇÕES ---
    function updateGoldDisplay() {
        playerGoldEl.textContent = playerData.gold;
    }

    function renderPacks() {
        packShopEl.innerHTML = '';
        availablePacks.forEach(pack => {
            const packEl = document.createElement('div');
            packEl.className = 'pack-item';
            packEl.innerHTML = `
                <h3>${pack.name}</h3>
                <p>Contém 5 cartas da coleção ${pack.collection}.</p>
                <button class="buy-pack-button" data-collection="${pack.collection}">
                    Comprar (${pack.price} Ouro)
                </button>
            `;
            packShopEl.appendChild(packEl);
        });
    }

    function buyPack(collectionName) {
        const pack = availablePacks.find(p => p.collection === collectionName);
        if (!pack) return;

        if (playerData.spendGold(pack.price)) {
            const openedCards = pack.open(playerData);
            openedCards.forEach(card => playerData.addCard(card.id));
            playerData.save();
            showRevealedCards(openedCards);
            updateGoldDisplay();
        } else {
            alert('Ouro insuficiente!');
        }
    }

    function showRevealedCards(cards) {
        revealedCardsContainer.innerHTML = '';
        cards.forEach(card => {
            const cardContainer = document.createElement('div');
            cardContainer.className = 'card-reveal-container';
            cardContainer.classList.add(card.rarity.toLowerCase()); 

            const cardBack = document.createElement('div');
            cardBack.className = 'card-back';
            
            // CORREÇÃO: Usamos a instância do cardRenderer para renderizar o card
            const cardFront = cardRenderer.renderCard(card, 'reveal');
            cardFront.draggable = false;
            cardFront.classList.add('card-front');

            cardContainer.append(cardBack, cardFront);
            revealedCardsContainer.appendChild(cardContainer);
        });
        packRevealModal.style.display = 'flex';
    }

    function hideRevealModal() {
        packRevealModal.style.display = 'none';
    }

    // --- EVENT LISTENERS ---
    packShopEl.addEventListener('click', (e) => {
        if (e.target.classList.contains('buy-pack-button')) {
            buyPack(e.target.dataset.collection);
        }
    });
    closeRevealModalBtn.addEventListener('click', () => {
        const unrevealedCards = revealedCardsContainer.querySelectorAll('.card-reveal-container:not(.revealed)');
        if (unrevealedCards.length > 0) {
            unrevealedCards.forEach(card => card.classList.add('revealed'));
            setTimeout(hideRevealModal, 1000);
        } else {
            hideRevealModal();
        }
    });
    revealedCardsContainer.addEventListener('click', (e) => {
        const cardContainer = e.target.closest('.card-reveal-container');
        if (cardContainer && !cardContainer.classList.contains('revealed')) {
            cardContainer.classList.add('revealed');
        }
    });

    // --- EXECUÇÃO INICIAL ---
    updateGoldDisplay();
    renderPacks();
}