// src/utils/pack_manager.js

import { CARD_POOL, Rarities } from '../game_logic/card.js';

export class Pack {
  constructor(name, collection, price) {
    this.name = name;
    this.collection = collection;
    this.price = price;
    this.cardsInPack = 5;
    this.guaranteedEpicPack = 45; // Pacote no qual a Épica é garantida
  }

  // A função open agora implementa a nova lógica para todas as 5 cartas
  open(playerData) {
    // Filtra as cartas da coleção e as separa por raridade
    const cardsFromCollection = CARD_POOL.filter(c => c.collection === this.collection);
    
    const commons = cardsFromCollection.filter(c => c.rarity === Rarities.COMMON);
    const uncommons = cardsFromCollection.filter(c => c.rarity === Rarities.UNCOMMON);
    const rares = cardsFromCollection.filter(c => c.rarity === Rarities.RARE);
    const epics = cardsFromCollection.filter(c => c.rarity === Rarities.EPIC);
    
    const openedCards = [];
    let hasPulledEpicThisPack = false;

    // Função auxiliar para pegar uma carta aleatória de uma lista
    const getRandomCard = (list) => {
        if (!list || list.length === 0) return null;
        return list[Math.floor(Math.random() * list.length)];
    };

    // 1. O contador de "azar" é incrementado UMA VEZ por pacote.
    playerData.packsSinceLastEpic++;

    // 2. A chance progressiva de obter uma Épica é calculada para este pacote.
    let epicChance = 0;
    if (playerData.packsSinceLastEpic >= this.guaranteedEpicPack) {
        epicChance = 1.0; // 100% de chance no pacote 45
    } else {
        const startChance = 0.01; // 1% de chance no primeiro pacote
        const endChance = 0.20;   // 20% de chance no pacote 44
        const totalPacksForCurve = this.guaranteedEpicPack - 1;

        // Interpolação linear: a chance aumenta um pouco a cada pacote
        const chanceIncreasePerPack = (endChance - startChance) / totalPacksForCurve;
        epicChance = startChance + (playerData.packsSinceLastEpic - 1) * chanceIncreasePerPack;
    }

    // 3. O sistema sorteia cada uma das 5 cartas individualmente.
    for (let i = 0; i < this.cardsInPack; i++) {
        const rand = Math.random();
        let cardToAdd = null;

        // Chances fixas para as outras raridades
        const RARE_CHANCE = 0.05; // 5%
        const UNCOMMON_CHANCE = 0.25; // 25%

        // Sorteio em cascata: da mais rara para a mais comum
        if (rand < epicChance) {
            cardToAdd = getRandomCard(epics);
            if (cardToAdd) {
                hasPulledEpicThisPack = true; // Marca que uma épica foi obtida neste pacote
            }
        } else if (rand < epicChance + RARE_CHANCE) {
            cardToAdd = getRandomCard(rares);
        } else if (rand < epicChance + RARE_CHANCE + UNCOMMON_CHANCE) {
            cardToAdd = getRandomCard(uncommons);
        } else {
            cardToAdd = getRandomCard(commons);
        }
        
        // Medida de segurança caso uma lista de raridade esteja vazia
        if (!cardToAdd) {
            cardToAdd = getRandomCard(commons);
        }
        openedCards.push(cardToAdd);
    }

    // 4. Se uma Épica foi obtida, o contador é zerado para o próximo pacote.
    if (hasPulledEpicThisPack) {
        playerData.packsSinceLastEpic = 0;
    }

    // Filtra nulos (segurança extra) e retorna clones das cartas sorteadas
    return openedCards.filter(c => c).map(c => c.clone());
  }
}