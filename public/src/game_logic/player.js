// src/game_logic/player.js
import { Keywords, CardTypes } from './card.js';

export class Player {
  constructor(name, isAI = false) {
    this.name = name;
    this.hp = 30;
    this.mana = 0;
    this.manaMax = 0;
    this.hand = [];
    this.field = [];
    this.deck = [];
    this.fatigueCounter = 0;
    this.isAI = isAI;
    this.damageTaken = 0;
    this.maxHandSize = 10;
  }

  serialize() {
    return {
      hp: this.hp,
      mana: this.mana,
      manaMax: this.manaMax,
      fatigue: this.fatigueCounter,
      damageTaken: this.damageTaken,
      deck: this.deck.map(c => c.serialize()),
      hand: this.hand.map(c => c.serialize()),
      field: this.field.map(c => c.serialize())
    };
  }

  takeDamage(amount) {
    this.hp -= amount;
    this.damageTaken += amount;
    if (this.hp < 0) this.hp = 0;
  }
  heal(amount, maxHP) { this.hp = Math.min(maxHP, this.hp + amount); }
  gainMana() { this.manaMax = Math.min(10, this.manaMax + 1); this.mana = this.manaMax; }
  drawCard() {
    if (this.deck.length > 0) return { drawnCard: this.deck.pop() };
    return { fatigue: true };
  }
  shuffleDeck() {
    for (let i = this.deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [this.deck[i], this.deck[j]] = [this.deck[j], this.deck[i]];
    }
  }
  canPlayCard(card) { return this.mana >= (card.cost || 0); }
  addCardToHand(card) { if (this.hand.length < this.maxHandSize) this.hand.push(card); }
  addCardToField(card, index) {
    if (card.type === CardTypes.LACAIO && !card.keywords.has(Keywords.CHARGE)) {
        card.keywords.add(Keywords.SLEEPING);
    }
    if (index !== null && index !== undefined && index >= 0 && index <= this.field.length) {
      this.field.splice(index, 0, card);
    } else {
      this.field.push(card);
    }
  }
  removeCardFromField(uid) {
    const index = this.field.findIndex(c => c.uid === uid);
    if (index > -1) {
      this.field.splice(index, 1);
      return true;
    }
    return false;
  }

  wakeUpLacaios() {
    this.field.forEach(card => {
      if (card.type === CardTypes.LACAIO) {
        card.keywords.delete(Keywords.SLEEPING);
      }
    });
  }

  resetLacaioAttacks() {
    this.field.forEach(card => {
      if (card.type === CardTypes.LACAIO) {
        card.hasAttackedThisTurn = false;
      }
    });
  }
}