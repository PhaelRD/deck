// src/game_logic/card.js

import * as effects from './effects.js';
const { L } = effects;
import { T } from '../utils/target_utils.js';

export const CardTypes = Object.freeze({
  LACAIO: 'LACAIO',
  SPELL: 'SPELL',
});

export const Rarities = Object.freeze({
  COMMON: 'comum',
  UNCOMMON: 'incomum',
  RARE: 'raro',
  EPIC: 'épico',
});

export const Keywords = Object.freeze({
    TAUNT: 'TAUNT',
    CHARGE: 'CHARGE',
    SLEEPING: 'SLEEPING',
});

export class Card {
  constructor(id, name, type, cost, text, rarity = Rarities.COMMON, collection = 'Base', abilities = null) {
    this.id = id;
    this.name = name;
    this.type = type;
    this.cost = cost;
    this.currentCost = cost;
    this.text = text;
    this.uid = Math.random().toString(36).slice(2);
    this.rarity = rarity;
    this.collection = collection;
    this.abilities = abilities;
  }
  
  clone() { return new this.constructor(); }

  // NOVO: Método de serialização base.
  serialize() {
    return {
      id: this.id,
      uid: this.uid,
      currentCost: this.currentCost
    };
  }

  // NOVO: Método estático para desserialização (substitui createCardInstance).
  static fromData(cardData) {
    if (!cardData || !cardData.id) return null;
    const cardTemplate = CARD_POOL.find(c => c.id === cardData.id);
    if (!cardTemplate) return null;

    const card = cardTemplate.clone();
    
    card.uid = cardData.uid;
    card.currentCost = cardData.currentCost ?? card.cost;

    if (card.type === CardTypes.LACAIO) {
        card.atk = cardData.atk ?? card.atk;
        card.hp = cardData.hp ?? card.hp;
        card.maxHp = cardData.maxHp ?? card.maxHp;
        card.hasAttackedThisTurn = cardData.hasAttackedThisTurn ?? false;
        if (cardData.keywords) {
            card.keywords = new Set(cardData.keywords);
        }
    }
    return card;
  }
}

export class LacaioCard extends Card {
  constructor(id, name, cost, atk, hp, text, rarity, collection, abilities, keywords = []) {
    super(id, name, CardTypes.LACAIO, cost, text, rarity, collection, abilities);
    this.atk = atk;
    this.hp = hp;
    this.maxHp = hp;
    this.hasAttackedThisTurn = false;
    this.keywords = new Set(keywords);
  }

  takeDamage(amount, source) { this.hp -= amount; }

  // NOVO: Estende o método de serialização da classe pai.
  serialize() {
    // Pega os dados base do Card.serialize()
    const data = super.serialize();
    // Adiciona as propriedades específicas do Lacaio.
    Object.assign(data, {
      atk: this.atk,
      hp: this.hp,
      maxHp: this.maxHp,
      hasAttackedThisTurn: this.hasAttackedThisTurn,
      keywords: Array.from(this.keywords)
    });
    return data;
  }

  clone() {
    const newCard = new LacaioCard(this.id, this.name, this.cost, this.atk, this.hp, this.text, this.rarity, this.collection, this.abilities, Array.from(this.keywords));
    newCard.maxHp = this.maxHp;
    return newCard;
  }
}

export class GiantCard extends LacaioCard {
    clone() {
        const newCard = new GiantCard(this.id, this.name, this.cost, this.atk, this.hp, this.text, this.rarity, this.collection, this.abilities, Array.from(this.keywords));
        newCard.maxHp = this.maxHp;
        return newCard;
    }
}

export class AuraLacaioCard extends LacaioCard {
    constructor(id, name, cost, atk, hp, text, rarity, collection, auraEffect, keywords = []) {
        super(id, name, cost, atk, hp, text, rarity, collection, null, keywords);
        this.auraEffect = auraEffect;
    }
    clone() {
        const newCard = new AuraLacaioCard(this.id, this.name, this.cost, this.atk, this.hp, this.text, this.rarity, this.collection, this.auraEffect, Array.from(this.keywords));
        newCard.maxHp = this.maxHp;
        return newCard;
    }
}

export class SpellCard extends Card {
  constructor(id, name, cost, text, rarity, collection, abilities) {
    super(id, name, CardTypes.SPELL, cost, text, rarity, collection, abilities);
  }
  // Feitiços não têm propriedades extras, então não precisam de um método serialize() próprio.
  // Eles usarão o da classe Card.
  clone() {
    return new SpellCard(this.id, this.name, this.cost, this.text, this.rarity, this.collection, this.abilities);
  }
}

// ... (CARD_POOL e o resto do arquivo permanecem exatamente iguais)
export const CARD_POOL = [
  new LacaioCard('warrior', 'Guerreiro', 1, 2, 2, '', Rarities.COMMON, 'Base'),
  new LacaioCard('archer', 'Arqueira', 2, 3, 2, '', Rarities.COMMON, 'Base'),
  new LacaioCard('golem', 'Golem', 3, 2, 5, '', Rarities.COMMON, 'Base'),
  new LacaioCard('swift_wolf', 'Lobo Veloz', 3, 3, 1, 'Investida', Rarities.COMMON, 'Base', null, [Keywords.CHARGE]),
  new LacaioCard('assault_boar', 'Javali de Assalto', 4, 2, 4, 'Investida, Provocar', Rarities.UNCOMMON, 'Base', null, [Keywords.CHARGE, Keywords.TAUNT]),
  new LacaioCard('guardian_golem', 'Golem Guardião', 4, 3, 5, 'Provocar', Rarities.UNCOMMON, 'Base', null, [Keywords.TAUNT]),
  new LacaioCard('young_dr', 'Dragão Jovem', 5, 5, 4, '', Rarities.UNCOMMON, 'Base'),
  new LacaioCard('dragon', 'Dragão', 8, 5, 7, '', Rarities.RARE, 'Base'),
  new LacaioCard('engineer', 'Eng. Goblin', 5, 2, 3, 'Grito de Guerra: Cause 3 de dano a um inimigo aleatório.', Rarities.RARE, 'Base', { onPlay: { execute: L.dealRandomDamage(3) } }),
  new LacaioCard('cleric', 'Clérigo do Sol', 3, 1, 2, 'Grito de Guerra: Conceda +1 de vida a um lacaio aliado.', Rarities.UNCOMMON, 'Base', { onPlay: { execute: L.buff(0, 1), isValidTarget: T.FRIENDLY_MINION_NOT_SELF } }),
  new LacaioCard('protective_blacksmith', 'Ferreiro Protetor', 2, 2, 3, 'Grito de Guerra: Conceda Provocar a um lacaio aliado.', Rarities.UNCOMMON, 'Base', { onPlay: { execute: L.grantKeyword('TAUNT'), isValidTarget: T.FRIENDLY_MINION_NO_TAUNT } }),
  new LacaioCard('stone_general', 'General de Pedra', 6, 4, 6, 'Provocar. Grito de Guerra: Conceda Provocar aos lacaios adjacentes.', Rarities.EPIC, 'Base', { onPlay: { execute: L.grantTauntToAdjacents() } }, [Keywords.TAUNT]),
  new LacaioCard('pack_leader', 'Líder da Matilha', 7, 5, 5, 'Investida. Grito de Guerra: Invoque dois Lobos Velozes 3/1.', Rarities.EPIC, 'Base', { onPlay: { execute: L.summon('swift_wolf', 2) } }, [Keywords.CHARGE]),
  new AuraLacaioCard('emperor_sorcerer', 'Feiticeiro Imperador', 6, 4, 4, 'Seus feitiços custam (1) a menos.', Rarities.EPIC, 'Base', { type: 'COST_REDUCTION', value: 1, appliesTo: CardTypes.SPELL }),
  new GiantCard('magma_giant', 'Gigante Magma', 20, 8, 8, 'Custa (1) a menos para cada ponto de dano que seu herói sofreu.', Rarities.EPIC, 'Base'),
  new SpellCard('fireball', 'Bola de Fogo', 5, 'Causa 6 de dano.', Rarities.RARE, 'Base', { onPlay: { execute: L.dealDamage(6), isValidTarget: T.ANY_CHARACTER } }),
  new SpellCard('heal', 'Cura Simples', 2, 'Cura 2 de vida.', Rarities.COMMON, 'Base', { onPlay: { execute: L.heal(2), isValidTarget: T.DAMAGED_CHARACTER } }),
  // CORREÇÃO: A regra de alvo foi alterada de T.ANY_MINION para a nova T.ANY_MINION_NO_TAUNT.
  new SpellCard('fortification', 'Fortificação', 1, 'Conceda Provocar a um lacaio.', Rarities.UNCOMMON, 'Base', { onPlay: { execute: L.grantKeyword('TAUNT'), isValidTarget: T.ANY_MINION_NO_TAUNT } }),
  new SpellCard('the_silence', 'O Silêncio', 3, 'Destrói um lacaio com Provocar.', Rarities.UNCOMMON, 'Base', { onPlay: { execute: L.destroy(), isValidTarget: T.MINION_WITH_TAUNT } }),
  new SpellCard('protectors_blessing', 'Bênção do Protetor', 4, 'Conceda +3/+3 a um lacaio com Provocar.', Rarities.RARE, 'Base', { onPlay: { execute: L.buff(3, 3), isValidTarget: T.MINION_WITH_TAUNT } }),
  new SpellCard('bestial_fury', 'Fúria Bestial', 4, 'Conceda +2/+2 e Investida a um lacaio.', Rarities.RARE, 'Base', { onPlay: { execute: (context) => { L.buff(2, 2)(context); L.grantKeyword('CHARGE')(context); }, isValidTarget: T.ANY_MINION } }),
  new SpellCard('arcane_sweep', 'Varredura Arcana', 3, 'Causa 2 de dano a todos os lacaios inimigos.', Rarities.RARE, 'Base', { onPlay: { execute: L.aoeDamage(2) } }),
  new SpellCard('twisting_nether', 'Vazio Retorcido', 8, 'Destrói todos os lacaios.', Rarities.EPIC, 'Base', { onPlay: { execute: L.boardClear() } }),
  new SpellCard('arcane_intellect', 'Intelecto Arcano', 3, 'Compre 2 cartas.', Rarities.COMMON, 'Base', { onPlay: { execute: L.draw(2) } }),
];

export function randomFromPool(n = 1) {
  const out = [];
  for (let i = 0; i < n; i++) {
    out.push(CARD_POOL[Math.floor(Math.random() * CARD_POOL.length)].clone());
  }
  return out;
}

export const CraftingCosts = Object.freeze({
    [Rarities.COMMON]: { craft: 40, disenchant: 5 },
    [Rarities.UNCOMMON]: { craft: 100, disenchant: 20 },
    [Rarities.RARE]: { craft: 400, disenchant: 100 },
    [Rarities.EPIC]: { craft: 1600, disenchant: 400 },
});