// src/game_logic/online_game_manager.js
import { auth } from '../firebase_config.js';
import { EventDispatcher } from '../utils/event_dispatcher.js';
import { GameStateManager } from './managers/GameStateManager.js';
import { ActionHandler } from './managers/ActionHandler.js';
import { TurnManager } from './managers/TurnManager.js';
import { FirebaseSyncManager } from './managers/FirebaseSyncManager.js';
import { Card, CardTypes, Keywords, GiantCard, AuraLacaioCard } from './card.js';
import { QuestType } from './quest_manager.js';

export class OnlineGameManager {
    constructor(uiManager, questManager) {
        this.uiManager = uiManager;
        this.eventDispatcher = new EventDispatcher();
        this.questManager = questManager;
        
        const urlParams = new URLSearchParams(window.location.search);
        const gameId = urlParams.get('gameId');
        if (!gameId) {
            alert("ID do jogo não encontrado.");
            window.location.href = 'play_selection.html';
            return;
        }

        this.state = new GameStateManager();
        this.actions = new ActionHandler(this, this.state, this.eventDispatcher, this.questManager);
        this.turn = new TurnManager(this.state, this.uiManager);
        this.sync = new FirebaseSyncManager(gameId);

        this.state.localPlayerRole = auth.currentUser?.uid;
        this.selectedAttacker = null;
        this.isTargeting = null;
        
        this.lastProcessedTurn = 0;
    }

    async start() {
        this.setupCoreListeners();
        this.setupUIEventListeners();
        this.uiManager.setGameManager(this);
        this.sync.listenForUpdates(
            (gameData) => this.handleGameDataUpdate(gameData)
        );
        document.addEventListener('turnTimeEnd', async () => {
            await this.endTurn();
        });

        document.addEventListener('state:changed', (e) => this.onGameStateChanged(e.detail.state));
    }

    onGameStateChanged(newState) {
        this.uiManager.updateStatus(newState.player, newState.opponent, newState.turnOwner);
        this.uiManager.renderHands(newState.player.hand, newState.opponent.hand);
        this.uiManager.renderFields(newState.player.field, newState.opponent.field);
        this.recalculateAllCosts();
    }
    
    handleGameDataUpdate(gameData) {
        if (!gameData || !gameData.gameState) return;
        if (gameData.winner && !this.state.isGameOver) { this.endGame(gameData.winner); return; }
        if (this.state.isGameOver) return;
        
        this.state.updateStateFromFirebase(gameData.gameState, gameData);
        
        if (this.state.turnOwner === 'player' && this.state.currentTurnNumber > this.lastProcessedTurn) {
            this.lastProcessedTurn = this.state.currentTurnNumber;
            this.turn.startPlayerTurn();
            this.sync.commitGameState(this.state); 
        } else if (this.state.turnOwner === 'opponent') {
            this.turn.clearPlayerTurnTimer();
        }

        document.dispatchEvent(new CustomEvent('state:changed', { detail: { state: this.state } }));
    }
    
    setupUIEventListeners() {
        document.addEventListener('ui:endTurnClicked', () => this.endTurn());
        document.addEventListener('ui:surrenderClicked', () => this.surrender());
        document.addEventListener('ui:targetSelected', e => {
            const { targetId } = e.detail;
            if (this.isTargeting) {
                this.selectTarget(targetId);
            } else if (this.selectedAttacker && targetId === 'opponentFace') { 
                this.attackFace();
            }
        });
        document.addEventListener('ui:cardDragStarted', e => {
            this.previewTargetsForCard(e.detail.cardUid);
        });
        document.addEventListener('ui:cardDragEnded', () => {
            this.clearTargetPreview();
        });
        document.addEventListener('ui:cardClicked', e => {
            const { cardUid, where, ownerSide, canAfford } = e.detail;
            if (this.isTargeting) {
                this.selectTarget(cardUid);
            } else if (where === "field") {
                if (ownerSide === "player" && this.state.getCardByUid(cardUid)?.type === CardTypes.LACAIO) {
                    this.selectAttacker(cardUid);
                }
                if (ownerSide === "opponent" && this.state.getCardByUid(cardUid)?.type === CardTypes.LACAIO) {
                    this.attack(cardUid);
                }
            } else if (where === "hand" && canAfford) {
                const cardInHand = this.state.player.hand.find(c => c.uid === cardUid);
                if (cardInHand && !cardInHand.abilities?.onPlay?.isValidTarget) {
                    this.playCardFromHand(cardUid, null, null);
                }
            }
        });
        document.addEventListener('ui:cardDropped', e => {
            const { draggedCardUid, targetUid, insertIndex } = e.detail;
            const cardInHand = this.state.player.hand.find(c => c.uid === draggedCardUid);
            if (cardInHand) {
                this.playCardFromHand(draggedCardUid, targetUid, insertIndex);
            }
        });
    }

    enterTargetingMode(sourceCard, onTargetSelectedCallback) {
        if (this.state.isGameOver) return;
        this.isTargeting = { source: sourceCard, callback: onTargetSelectedCallback };
        const effect = sourceCard.abilities?.onPlay;
        if (!effect || !effect.isValidTarget) { this.cancelTargetingMode(); return; }
        const validTargets = [];
        [...this.state.player.field, ...this.state.opponent.field, this.state.player, this.state.opponent].forEach(p => {
            if (effect.isValidTarget(p, this.state.player, this, sourceCard)) validTargets.push(p);
        });
        if (validTargets.length > 0) {
            this.uiManager.highlightTargets(validTargets);
        } else {
            this.cancelTargetingMode();
            onTargetSelectedCallback(null);
        }
    }

    cancelTargetingMode() { this.isTargeting = null; this.uiManager.clearHighlights(); }

    selectTarget(targetIdentifier) {
        if (this.state.isGameOver || !this.isTargeting) return;
        const allTargets = [...this.state.player.field, ...this.state.opponent.field, this.state.player, this.state.opponent];
        let target = allTargets.find(t => t.uid === targetIdentifier) || (targetIdentifier === 'playerFace' ? this.state.player : (targetIdentifier === 'opponentFace' ? this.state.opponent : null));
        const effect = this.isTargeting.source.abilities?.onPlay;
        if (target && effect && effect.isValidTarget(target, this.state.player, this, this.isTargeting.source)) {
            this.isTargeting.callback(target);
            this.cancelTargetingMode();
        }
    }

    selectAttacker(uid) {
        if (this.state.isGameOver || this.state.turnOwner !== 'player' || this.isTargeting) return;
        const card = this.state.player.field.find(c => c.uid === uid);
        if (!card || card.keywords.has(Keywords.SLEEPING) || card.hasAttackedThisTurn) {
            this.selectedAttacker = null;
            this.uiManager.clearAttackerSelection();
            return;
        }
        this.selectedAttacker = uid;
        this.uiManager.highlightAttacker(uid);
        this.uiManager.highlightValidTargets(this.state.opponent.field);
    }

    drawCardForPlayer(player) {
        this.turn.drawCardForPlayer(player);
    }

    previewTargetsForCard(cardUid) {
        if (this.state.isGameOver || this.isTargeting) return;
        const card = this.state.player.hand.find(c => c.uid === cardUid);
        const effect = card?.abilities?.onPlay;
        if (!card || !effect?.isValidTarget) return;
        const validTargets = [];
        [...this.state.player.field, ...this.state.opponent.field, this.state.player, this.state.opponent].forEach(p => {
            if (effect.isValidTarget(p, this.state.player, this, card)) validTargets.push(p);
        });
        this.uiManager.highlightTargets(validTargets);
    }

    clearTargetPreview() { if (!this.isTargeting) this.uiManager.clearHighlights(); }

    async playCardFromHand(uid, targetUid, insertIndex) {
        const cardPlayed = this.state.player.hand.find(c => c.uid === uid);
        if (!cardPlayed) return;
        if (cardPlayed.type === CardTypes.SPELL && cardPlayed.abilities?.onPlay?.isValidTarget && !targetUid) {
            return;
        }
        const success = this.actions.playCard(uid, targetUid, insertIndex);
        if (success) {
            this.uiManager.renderFields(this.state.player.field, this.state.opponent.field);
        }
    }

    async attack(defenderUid) {
        if (!this.selectedAttacker) return;
        const success = this.actions.attack(this.selectedAttacker, defenderUid);
        if (success) {
            this.selectedAttacker = null;
            this.uiManager.clearAttackerSelection();
            await this.checkForEndAndCommit();
            this.uiManager.renderFields(this.state.player.field, this.state.opponent.field);
            this.uiManager.updateStatus(this.state.player, this.state.opponent, this.state.turnOwner);
        }
    }

    async attackFace() {
        if (!this.selectedAttacker) return;
        const success = this.actions.attackFace(this.selectedAttacker);
        if (success) {
            this.selectedAttacker = null;
            this.uiManager.clearAttackerSelection();
            await this.checkForEndAndCommit();
            this.uiManager.updateStatus(this.state.player, this.state.opponent, this.state.turnOwner);
        }
    }

    async endTurn() { 
        if (this.isTargeting) this.cancelTargetingMode();
        this.selectedAttacker = null;
        this.uiManager.clearAttackerSelection();
        const success = this.turn.endTurn();
        if (success) await this.checkForEndAndCommit();
    }

    async surrender() {
        if (this.state.isGameOver) return;
        this.state.player.hp = 0;
        await this.checkForEndAndCommit();
    }

    async checkForEndAndCommit() {
        const winner = this.actions.checkEndGame();
        if (winner) {
            await this.sync.setWinner(winner);
        } else {
            await this.sync.commitGameState(this.state);
        }
    }

    endGame(winnerRole) {
        this.state.isGameOver = true;
        this.turn.clearPlayerTurnTimer();
        const localPlayerWon = winnerRole === this.state.localPlayerRole;
        if (localPlayerWon && this.questManager) {
            this.questManager.updateQuestProgress(QuestType.WIN_GAMES, 1);
        }
        this.uiManager.showEndGameModal(localPlayerWon);
        this.sync.cleanup();
    }

    registerCardListeners(card) {
        if (!card.abilities) return;
        for (const eventName in card.abilities) {
            const boundListener = card.abilities[eventName].execute.bind(card);
            this.eventDispatcher.addListener(eventName, boundListener);
            if (!card.boundListeners) card.boundListeners = {};
            card.boundListeners[eventName] = boundListener;
        }
    }

    recalculateAllCosts() {
        if (!this.state.player || !this.state.opponent) return;
        const players = [this.state.player, this.state.opponent];
        players.forEach(player => {
            const friendlyAuras = player.field.filter(c => c instanceof AuraLacaioCard);
            player.hand.forEach(card => {
                let cost = card.cost; 
                if (card instanceof GiantCard) {
                    cost = Math.max(0, card.cost - player.damageTaken);
                }
                friendlyAuras.forEach(aura => {
                    if (aura.auraEffect) {
                        if (aura.auraEffect.appliesTo === undefined || card.type === aura.auraEffect.appliesTo) {
                            cost = Math.max(0, cost - aura.auraEffect.value);
                        }
                    }
                });
                card.currentCost = cost;
            });
        });
    }

    setupCoreListeners() {
        document.addEventListener('game:cardDrawn', (e) => {
            const { player, card } = e.detail;
            player.addCardToHand(card);
            this.uiManager.renderHands(this.state.player.hand, this.state.opponent.hand);
            if (player === this.state.player) {
                this.checkForEndAndCommit();
            }
        });

        this.eventDispatcher.addListener('cardPlay', ({ card, caster, target, insertIndex }) => {
            if (this.state.isGameOver) return;
            const executeEffectWithTarget = (chosenTarget) => {
                if (card.abilities?.onPlay?.execute) {
                    card.abilities.onPlay.execute({ game: this, card, caster, target: chosenTarget });
                }
                this.checkForEndAndCommit();
            };
            if (card.type === CardTypes.LACAIO) {
                caster.addCardToField(card, insertIndex);
                this.registerCardListeners(card);

                if (this.questManager && caster === this.state.player) {
                    this.questManager.updateQuestProgress(QuestType.SUMMON_MINIONS, 1);
                }

                if (card.abilities?.onPlay?.isValidTarget && !target) {
                    this.enterTargetingMode(card, executeEffectWithTarget);
                } else {
                    executeEffectWithTarget(target);
                }
            } else if (card.type === CardTypes.SPELL) {
                executeEffectWithTarget(target);
            }
        });
        this.eventDispatcher.addListener('dealDamage', ({ amount, target, source }) => {
            this.actions.dealDamage(amount, target, source);
        });
        this.eventDispatcher.addListener('healCharacter', ({ amount, target }) => {
            this.actions.healCharacter(amount, target);
        });
        this.eventDispatcher.addListener('destroyMinion', ({ target }) => {
            this.actions.destroyMinion(target);
        });
        this.eventDispatcher.addListener('summonMinion', ({ cardId, owner }) => {
            this.actions.summonMinion(cardId, owner);
        });
    }
}