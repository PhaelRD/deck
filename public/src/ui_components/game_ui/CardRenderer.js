// src/ui_components/game_ui/CardRenderer.js

import { CardTypes, Keywords } from '../../game_logic/card.js';

const cardTemplate = document.getElementById('card-template');
function sanitize(str) { return String(str).replace(/[&<>"']/g, s => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[s])); }

export class CardRenderer {
    constructor(gameManager) {
        this.gameManager = gameManager;
    }

    // NOVO: Método para injetar o gameManager
    setGameManager(gameManager) {
        this.gameManager = gameManager;
    }

    renderCard(card, where, ownerSide) {
        const cardElement = cardTemplate.content.cloneNode(true).querySelector('.card');
        
        // --- Lógica de dados ---
        cardElement.dataset.uid = card.uid;
        cardElement.querySelector('.name').textContent = sanitize(card.name);
        cardElement.querySelector('.cost').textContent = `${card.currentCost ?? "-"}`;
        cardElement.querySelector('.tag').textContent = card.type;
        cardElement.querySelector('.description').innerHTML = sanitize(card.text || "");

        if (card.type === CardTypes.LACAIO) {
            cardElement.querySelector('.atk').textContent = `⚔ ${card.atk}`;
            cardElement.querySelector('.hpstat').textContent = `❤ ${card.hp}`;
        }

        // --- Lógica de Estilos e Classes ---
        if (card.rarity) cardElement.classList.add(card.rarity);
        if (card.keywords?.has(Keywords.TAUNT)) cardElement.classList.add("taunt");
        if (where === 'field' && card.type === CardTypes.LACAIO && (card.keywords.has(Keywords.SLEEPING) || card.hasAttackedThisTurn)) cardElement.classList.add("sleeping");
        if (where === 'field' && card.type === CardTypes.LACAIO && card.hp < card.maxHp) cardElement.classList.add("damaged");
        if (card.currentCost < card.cost) cardElement.querySelector('.cost').classList.add('reduced-cost');

        // --- CORREÇÃO: Lógica de jogabilidade agora verifica se o gameManager existe ---
        let canAfford = true;
        let isPlayerTurn = false;

        if (this.gameManager && this.gameManager.state) {
            isPlayerTurn = this.gameManager.state.turnOwner === "player";
            canAfford = this.gameManager.state.player.mana >= card.currentCost;
            if (where === 'hand' && !canAfford) {
                cardElement.classList.add('unaffordable');
            }
        }
        
        cardElement.draggable = where === "hand" && isPlayerTurn && canAfford;

        // --- Adicionar Eventos ---
        this.addCardEventListeners(cardElement, card, where, ownerSide, canAfford);

        return cardElement;
    }
    
    addCardEventListeners(element, card, where, ownerSide, canAfford) {
        element.addEventListener("dragstart", (e) => {
            document.dispatchEvent(new CustomEvent('ui:cardDragStarted', { detail: { cardUid: card.uid } }));
            e.dataTransfer.setData("text/card", card.uid);
            setTimeout(() => element.classList.add("dragging"), 0);
        });

        element.addEventListener("dragend", () => {
            document.dispatchEvent(new CustomEvent('ui:cardDragEnded'));
            element.classList.remove("dragging");
        });
        
        element.addEventListener("click", () => {
            document.dispatchEvent(new CustomEvent('ui:cardClicked', { 
                detail: { cardUid: card.uid, where, ownerSide, canAfford } 
            }));
        });
    }

    renderCardBack() {
        const el = document.createElement("div");
        el.className = "card-back";
        return el;
    }
}