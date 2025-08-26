// src/game_logic/managers/ActionHandler.js
import { CardTypes, Keywords, CARD_POOL } from '../card.js';
import { QuestType } from '../quest_manager.js';

export class ActionHandler {
    constructor(gameManager, gameStateManager, eventDispatcher, questManager) {
        this.gameManager = gameManager;
        this.state = gameStateManager;
        this.events = eventDispatcher;
        this.questManager = questManager;
        this.selectedAttacker = null;
    }

    playCard(cardUid, targetUid, insertIndex) {
        if (this.state.isGameOver || this.state.turnOwner !== 'player') return false;
        const card = this.state.player.hand.find(c => c.uid === cardUid);
        if (!card || this.state.player.mana < card.currentCost) return false;

        if (card.type === CardTypes.LACAIO && this.state.player.field.length >= this.state.MAX_FIELD_SIZE) {
            // Log removido daqui
            return false;
        }

        let target = null;
        if (targetUid) {
            const allTargets = [...this.state.player.field, ...this.state.opponent.field, this.state.player, this.state.opponent];
            target = allTargets.find(t => t.uid === targetUid) || (targetUid === 'playerFace' ? this.state.player : (targetUid === 'opponentFace' ? this.state.opponent : null));
        }

        if (card.type === CardTypes.SPELL && card.abilities?.onPlay?.isValidTarget) {
            if (!target || !card.abilities.onPlay.isValidTarget(target, this.state.player, this.gameManager, card)) {
                return false;
            }
        }
        
        const cardIndex = this.state.player.hand.findIndex(c => c.uid === cardUid);
        const playedCard = this.state.player.hand.splice(cardIndex, 1)[0];
        this.state.player.mana -= playedCard.currentCost;
        
        if (this.questManager) {
            this.questManager.updateQuestProgress(QuestType.PLAY_CARDS, 1);
        }

        this.gameManager.uiManager.renderHands(this.state.player.hand, this.state.opponent.hand);
        
        this.events.dispatch('cardPlay', { card: playedCard, caster: this.state.player, target, insertIndex });
        return true;
    }
    
    attack(attackerUid, defenderUid) {
        if (this.state.isGameOver || this.state.turnOwner !== 'player') return false;
        const attacker = this.state.player.field.find(c => c.uid === attackerUid);
        const defender = this.state.opponent.field.find(c => c.uid === defenderUid);

        if (!attacker || !defender || this.state.opponent.field.some(c => c.keywords.has(Keywords.TAUNT)) && !defender.keywords.has(Keywords.TAUNT)) {
          return false;
        }
        
        this.resolveCombat(attacker, defender);
        return true;
    }
    
    attackFace(attackerUid) {
        if (this.state.isGameOver || this.state.turnOwner !== 'player') return false;
        const attacker = this.state.player.field.find(c => c.uid === attackerUid);
        if (!attacker || this.state.opponent.field.some(c => c.keywords.has(Keywords.TAUNT))) return false;

        attacker.hasAttackedThisTurn = true;
        this.dealDamage(attacker.atk, this.state.opponent, attacker);
        this.selectedAttacker = null;
        return true;
    }

    resolveCombat(attacker, defender) {
        attacker.hasAttackedThisTurn = true;
        this.dealDamage(attacker.atk, defender, attacker);
        this.dealDamage(defender.atk, attacker, defender);
        this.selectedAttacker = null;
    }

    checkEndGame() {
        if (this.state.player.hp <= 0) return this.state.localPlayerRole === 'player1' ? 'player2' : 'player1';
        if (this.state.opponent.hp <= 0) return this.state.localPlayerRole;
        return null;
    }

    dealDamage(amount, target, source) {
        if (!target) return;
        
        if (this.questManager && target === this.state.opponent && this.state.turnOwner === 'player') {
            this.questManager.updateQuestProgress(QuestType.DEAL_DAMAGE, amount);
        }

        if (target.takeDamage) target.takeDamage(amount);
        else target.hp -= amount;

        if (target.hp <= 0 && target.type === 'LACAIO') {
            this.destroyMinion(target);
        }
    }

    healCharacter(amount, target) {
        if (!target) return;
        if (target.heal) target.heal(amount, this.state.MAX_PLAYER_HP);
        else target.hp = Math.min(target.maxHp, target.hp + amount);
    }
    
    destroyMinion(target) {
        if (!target || target.type !== 'LACAIO') return;
        const owner = this.state.findCardOwner(target);
        if (owner) {
            owner.removeCardFromField(target.uid);
        }
    }

    summonMinion(cardId, owner) {
        if (owner.field.length >= this.state.MAX_FIELD_SIZE) return;

        const template = CARD_POOL.find(c => c.id === cardId);
        if (template) {
            const newMinion = template.clone();
            owner.addCardToField(newMinion);
            if (this.questManager && owner === this.state.player) {
                this.questManager.updateQuestProgress(QuestType.SUMMON_MINIONS, 1);
            }
        }
    }
}