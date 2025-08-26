// src/game_logic/effects.js
import { CARD_POOL, Keywords } from './card.js';
import { T } from '../utils/target_utils.js';

export const L = {
    dealDamage: (amount) => function({ game, target, card }) {
        if (!target) return;
        game.eventDispatcher.dispatch('dealDamage', { amount, target, source: card });
    },

    dealRandomDamage: (amount) => function({ game, caster, card }) {
        const opponent = caster === game.state.player ? game.state.opponent : game.state.player;
        const potentialTargets = [...opponent.field, opponent];
        if (potentialTargets.length === 0) {
            return;
        }
        const target = potentialTargets[Math.floor(Math.random() * potentialTargets.length)];
        game.eventDispatcher.dispatch('dealDamage', { amount, target, source: card });
    },

    heal: (amount) => function({ game, target }) {
        if (!target) return;
        game.eventDispatcher.dispatch('healCharacter', { amount, target });
    },

    grantKeyword: (keyword) => function({ game, target, card }) {
        if (!target || target.type !== 'LACAIO') return;
        target.keywords.add(keyword);
        if (keyword === Keywords.CHARGE) {
            target.keywords.delete(Keywords.SLEEPING);
        }
    },

    buff: (atk, hp) => function({ game, target }) {
        if (!target || target.type !== 'LACAIO') return;
        target.atk += atk;
        target.hp += hp;
        target.maxHp += hp;
    },

    destroy: () => function({ game, target }) {
        if (!target || target.type !== 'LACAIO') return;
        game.eventDispatcher.dispatch('destroyMinion', { target });
    },

    draw: (amount) => function({ game, caster }) {
        for (let i = 0; i < amount; i++) {
            game.drawCardForPlayer(caster);
        }
    },

    aoeDamage: (amount) => function({ game, caster, card }) {
        const opponent = caster === game.state.player ? game.state.opponent : game.state.player;
        const targets = [...opponent.field];
        if (targets.length === 0) {
            return;
        }
        targets.forEach(minion => {
            game.eventDispatcher.dispatch('dealDamage', { amount, target: minion, source: card });
        });
    },

    boardClear: () => function({ game }) {
        const allMinions = [...game.state.player.field, ...game.state.opponent.field];
        if (allMinions.length === 0) return;
        allMinions.forEach(minion => {
            game.eventDispatcher.dispatch('destroyMinion', { target: minion });
        });
    },

    summon: (cardId, count) => function({ game, caster }) {
        for (let i = 0; i < count; i++) {
            game.eventDispatcher.dispatch('summonMinion', { cardId, owner: caster });
        }
    },

    grantTauntToAdjacents: () => function({ game, caster, card }) {
        const position = caster.field.findIndex(m => m.uid === card.uid);
        if (position === -1) return;
        const targets = [caster.field[position - 1], caster.field[position + 1]].filter(Boolean);
        targets.forEach(target => {
            if (target.type === 'LACAIO' && !target.keywords.has(Keywords.TAUNT)) {
                target.keywords.add(Keywords.TAUNT);
            }
        });
    }
};