// src/utils/target_utils.js
import { Keywords } from '../game_logic/card.js';

/**
 * @typedef {object} EffectContext
 * @property {OnlineGameManager} game - A instância do OnlineGameManager.
 * (Resto da documentação)
 */

export const T = {
    ANY_CHARACTER: (target) => target,
    ANY_MINION: (target) => target && target.type === 'LACAIO',
    
    // NOVO: Regra para selecionar qualquer lacaio que ainda não tenha Provocar.
    ANY_MINION_NO_TAUNT: (target) => T.ANY_MINION(target) && !target.keywords.has(Keywords.TAUNT),

    // CORREÇÃO: Acessa o estado através de game.state
    FRIENDLY_MINION: (target, caster, game) => T.ANY_MINION(target) && game.state.player.field.includes(target),
    
    FRIENDLY_MINION_NOT_SELF: (target, caster, game, sourceCard) => T.FRIENDLY_MINION(target, caster, game) && target.uid !== sourceCard.uid,
    
    FRIENDLY_MINION_NO_TAUNT: (target, caster, game, sourceCard) => T.FRIENDLY_MINION_NOT_SELF(target, caster, game, sourceCard) && !target.keywords.has(Keywords.TAUNT),
    
    // CORREÇÃO: Acessa o estado através de game.state
    ENEMY_CHARACTER: (target, caster, game) => target === (caster === game.state.player ? game.state.opponent : game.state.player) || (T.ANY_MINION(target) && (caster === game.state.player ? game.state.opponent.field.includes(target) : game.state.player.field.includes(target))),

    MINION_WITH_TAUNT: (target) => T.ANY_MINION(target) && target.keywords.has(Keywords.TAUNT),
    
    // CORREÇÃO: Acessa o estado através de game.state para obter MAX_PLAYER_HP
    DAMAGED_CHARACTER: (target, caster, game) => target && (target.hp < (target.maxHp || game.state.MAX_PLAYER_HP))
};