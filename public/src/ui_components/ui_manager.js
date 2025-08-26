// src/ui_components/ui_manager.js
import { Keywords } from '../game_logic/card.js';
import { CardRenderer } from './game_ui/CardRenderer.js'; 

const $ = sel => document.querySelector(sel);
const $$ = sel => Array.from(document.querySelectorAll(sel));
function cssEscape(s) { return String(s).replace(/"/g, '\\"'); }

export class UIManager {
  constructor() {
    this.gameManager = null;
    this.cardRenderer = new CardRenderer(null);

    this.elements = {
        btnEndTurn: $("#btnEndTurn"),
        btnSurrender: $("#btnSurrender"),
        opponentFace: $("#opponentFace"),
        playerFace: $("#playerFace"),
        playerName: $("#playerName"),
        opponentName: $("#opponentName"),
        plyHP: $("#plyHP"),
        plyMana: $("#plyMana"),
        plyManaMax: $("#plyManaMax"),
        playerDeckCount: $("#playerDeckCount"),
        oppHP: $("#oppHP"),
        oppMana: $("#oppMana"),
        oppManaMax: $("#oppManaMax"),
        opponentDeckCount: $("#opponentDeckCount"),
        turnLabel: $("#turnLabel"),
        playerHand: $("#playerHand"),
        opponentHand: $("#opponentHand"),
        playerField: $("#playerField"),
        opponentField: $("#opponentField"),
        turnTimer: $("#turnTimer"),
        turnTimerIndicator: $("#turnTimerIndicator"),
        endGameModal: $('#endGameModal'),
        endGameTitle: $('#endGameTitle'),
        endGameMessage: $('#endGameMessage')
    };

    if (this.elements.btnEndTurn) {
        this.setupEventListeners();
    }
  }

  setGameManager(gameManager) {
    this.gameManager = gameManager;
    this.cardRenderer.setGameManager(gameManager);
  }

  startTurnTimer(duration) {
    if (!this.elements.turnTimer || !this.elements.turnTimerIndicator) return;
    this.elements.turnTimer.style.display = 'block';
    this.elements.turnTimerIndicator.style.transition = 'none';
    this.elements.turnTimerIndicator.style.width = '100%';
    setTimeout(() => {
        this.elements.turnTimerIndicator.style.transition = `width ${duration / 1000}s linear`;
        this.elements.turnTimerIndicator.style.width = '0%';
    }, 50);
  }

  stopTurnTimer() {
      if (!this.elements.turnTimer || !this.elements.turnTimerIndicator) return;
      this.elements.turnTimer.style.display = 'none';
      this.elements.turnTimerIndicator.style.transition = 'none';
      this.elements.turnTimerIndicator.style.width = '100%';
  }

  setupEventListeners() {
    this.elements.btnEndTurn.addEventListener("click", () => {
        document.dispatchEvent(new CustomEvent('ui:endTurnClicked'));
    });
    this.elements.btnSurrender.addEventListener("click", () => {
        document.dispatchEvent(new CustomEvent('ui:surrenderClicked'));
    });

    this.elements.opponentFace.addEventListener("click", () => {
      document.dispatchEvent(new CustomEvent('ui:targetSelected', { detail: { targetId: 'opponentFace' } }));
    });

    this.elements.playerFace.addEventListener("click", () => {
        document.dispatchEvent(new CustomEvent('ui:targetSelected', { detail: { targetId: 'playerFace' } }));
    });
  }

  updateStatus(player, opponent, turnOwner) {
    this.elements.playerName.textContent = player.name;
    this.elements.opponentName.textContent = opponent.name;
    this.elements.plyHP.textContent = player.hp;
    this.elements.plyMana.textContent = player.mana;
    this.elements.plyManaMax.textContent = player.manaMax;
    this.elements.playerDeckCount.textContent = player.deck.length;
    this.elements.oppHP.textContent = opponent.hp;
    this.elements.oppMana.textContent = opponent.mana;
    this.elements.oppManaMax.textContent = opponent.manaMax;
    this.elements.opponentDeckCount.textContent = opponent.deck.length;
    this.elements.turnLabel.textContent = turnOwner === "player" ? "Sua Vez" : `Vez de ${opponent.name}`;
    this.elements.btnEndTurn.disabled = turnOwner !== "player";
  }

  renderHands(playerHand, opponentHand) {
    this.elements.playerHand.innerHTML = "";
    playerHand.forEach((card) => this.elements.playerHand.appendChild(this.cardRenderer.renderCard(card, "hand")));
    
    this.elements.opponentHand.innerHTML = "";
    opponentHand.forEach(() => this.elements.opponentHand.appendChild(this.cardRenderer.renderCardBack()));
  }

  renderFields(playerField, opponentField) {
    this.elements.playerField.innerHTML = "";
    this.elements.opponentField.innerHTML = "";
    
    if (this.gameManager.state && playerField.length < this.gameManager.state.MAX_FIELD_SIZE) {
        for (let i = 0; i <= playerField.length; i++) {
            this.elements.playerField.appendChild(this.createDropZone(i));
            if (i < playerField.length) {
                this.elements.playerField.appendChild(this.cardRenderer.renderCard(playerField[i], "field", "player"));
            }
        }
    } else {
        playerField.forEach(card => this.elements.playerField.appendChild(this.cardRenderer.renderCard(card, "field", "player")));
    }
    
    opponentField.forEach((card) => this.elements.opponentField.appendChild(this.cardRenderer.renderCard(card, "field", "opponent")));
    
    this.makeDroppableZones();
  }

  createDropZone(index) { const el = document.createElement("div"); el.className = "drop-zone droppable"; el.dataset.side = "player"; el.dataset.index = index; return el; }

  makeDroppableZones() {
    const zones = $$(".droppable, #playerField .card, #opponentField .card, .face-target");
    zones.forEach(zone => {
      zone.ondragover = e => { e.preventDefault(); zone.classList.add("over"); };
      zone.ondragleave = () => zone.classList.remove("over");
      zone.ondrop = e => {
        e.preventDefault();
        e.stopPropagation();
        zone.classList.remove('over');
        const draggedCardUid = e.dataTransfer.getData('text/card');
        if (!draggedCardUid) return;

        const target = e.currentTarget;
        let targetUid = target.dataset.uid || null;
        let insertIndex = target.dataset.index !== undefined ? parseInt(target.dataset.index, 10) : null;
        if (target.classList.contains('face-target')) {
            targetUid = target.id;
        }

        document.dispatchEvent(new CustomEvent('ui:cardDropped', {
            detail: { draggedCardUid, targetUid, insertIndex }
        }));
      };
    });
  }

  highlightAttacker(uid) {
    $$("#playerField .card").forEach(c => c.classList.remove("attacker"));
    const el = $(`#playerField .card[data-uid="${cssEscape(uid)}"]`);
    if (el) el.classList.add("attacker");
  }
  highlightValidTargets(opponentField) {
      this.clearHighlights();
      const tauntLacaios = opponentField.filter(c => c.keywords.has(Keywords.TAUNT));
      const targets = tauntLacaios.length > 0 ? tauntLacaios : opponentField;
      targets.forEach(l => {
          const el = $(`#opponentField .card[data-uid="${cssEscape(l.uid)}"]`);
          if(el) el.classList.add('targetable-attack');
      });
      if (tauntLacaios.length === 0) this.elements.opponentFace.classList.add('targetable-attack');
  }
  highlightTargets(validTargets) {
    this.clearHighlights();
    validTargets.forEach(target => {
        let element;
        if (target.type === 'LACAIO') element = $(`.field .card[data-uid="${cssEscape(target.uid)}"]`);
        else if (target === this.gameManager.state.player) element = this.elements.playerFace;
        else if (target === this.gameManager.state.opponent) element = this.elements.opponentFace;
        if (element) element.classList.add('targetable');
    });
  }
  clearHighlights() {
    $$('.field .card, .face-target').forEach(c => {
        c.classList.remove('targetable', 'targetable-attack');
    });
  }
  clearAttackerSelection() {
    $$("#playerField .card").forEach(c => c.classList.remove("attacker"));
    this.clearHighlights();
  }
  showAlert(message) { alert(message); }
  showEndGameModal(didWin) {
      const { endGameModal, endGameTitle, endGameMessage } = this.elements;
      if (didWin) {
          endGameTitle.textContent = 'Vitória!';
          endGameTitle.className = 'victory';
          endGameMessage.textContent = 'Você derrotou seu oponente.';
      } else {
          endGameTitle.textContent = 'Derrota!';
          endGameTitle.className = 'defeat';
          endGameMessage.textContent = 'Você foi derrotado.';
      }
      endGameModal.style.display = 'flex';
  }
}