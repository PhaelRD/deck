// src/user/player_data.js
import { CARD_POOL } from '../game_logic/card.js';
import { auth, db } from '../firebase_config.js';

export class PlayerData {
  constructor() {
    this.uid = null;
    this.username = null;
    this.gold = 0;
    this.dust = 0;
    this.collection = {};
    this.decks = [];
    this.packsSinceLastEpic = 0;
    this.activeQuests = [];
    this.lastQuestAssignment = null;
  }

  async load() {
    const user = auth.currentUser;
    if (!user) {
      console.error("Nenhum usuário logado para carregar os dados.");
      window.location.href = 'login.html';
      return false;
    }
    this.uid = user.uid;

    const docRef = db.collection('players').doc(this.uid);
    const doc = await docRef.get();

    if (doc.exists) {
      const data = doc.data();
      this.username = data.username || null;
      this.gold = data.gold || 0;
      this.dust = data.dust || 0;
      this.collection = data.collection || {};
      this.decks = data.decks || [];
      this.packsSinceLastEpic = data.packsSinceLastEpic || 0;
      this.activeQuests = data.activeQuests || [];
      this.lastQuestAssignment = data.lastQuestAssignment || null;
    } else {
      this.username = null;
      this.gold = 1000;
      this.dust = 0;
      this.collection = {};
      this.decks = [];
      this.packsSinceLastEpic = 0;
      this.activeQuests = [];
      this.lastQuestAssignment = null;
      await this.save();
    }
    
    while (this.decks.length < 5) {
        this.decks.push({ name: `Deck ${this.decks.length + 1}`, cards: [], isValid: true });
    }

    this.validateDecks();
    
    return true;
  }

  async save() {
    if (!this.uid) {
      console.error("Não é possível salvar, UID do usuário não definido.");
      return;
    }
    const data = {
      username: this.username,
      gold: this.gold,
      dust: this.dust,
      collection: this.collection,
      decks: this.decks,
      packsSinceLastEpic: this.packsSinceLastEpic,
      activeQuests: this.activeQuests,
      lastQuestAssignment: this.lastQuestAssignment,
    };
    await db.collection('players').doc(this.uid).set(data);
  }

  static async usernameExists(username) {
      const snapshot = await db.collection('players').where('username', '==', username).limit(1).get();
      return !snapshot.empty;
  }

  validateDecks() {
      this.decks.forEach(deck => {
          const cardCountsInDeck = deck.cards.reduce((acc, cardId) => {
              acc[cardId] = (acc[cardId] || 0) + 1;
              return acc;
          }, {});

          let isDeckStillValid = true;
          for (const cardId in cardCountsInDeck) {
              const ownedCount = this.collection[cardId] || 0;
              if (ownedCount < cardCountsInDeck[cardId]) {
                  isDeckStillValid = false;
                  break;
              }
          }
          deck.isValid = isDeckStillValid;
      });
  }

  addCard(cardId) {
    if (!this.collection[cardId]) this.collection[cardId] = 0;
    this.collection[cardId]++;
    this.validateDecks();
    this.save();
  }

  removeCard(cardId) {
    if (this.collection[cardId] && this.collection[cardId] > 0) {
      this.collection[cardId]--;
      if (this.collection[cardId] === 0) delete this.collection[cardId];
      
      this.validateDecks();
      this.save();
      return true;
    }
    return false;
  }

  addGold(amount) { this.gold += amount; this.save(); }
  spendGold(amount) {
    if (this.gold >= amount) { this.gold -= amount; this.save(); return true; }
    return false;
  }

  addDust(amount) { this.dust += amount; this.save(); }
  spendDust(amount) {
    if (this.dust >= amount) { this.dust -= amount; this.save(); return true; }
    return false;
  }

  getCardDataById(cardId) {
    return CARD_POOL.find(c => c.id === cardId);
  }

  saveDeck(deckIndex, name, cards) {
    if (this.decks[deckIndex]) {
        this.decks[deckIndex].name = name;
        this.decks[deckIndex].cards = cards;
        this.validateDecks();
        this.save();
    }
  }
}