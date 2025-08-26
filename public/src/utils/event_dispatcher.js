// src/event_dispatcher.js

/**
 * Classe responsável por gerenciar e despachar eventos customizados.
 * Permite que diferentes partes do jogo se comuniquem sem acoplamento direto.
 */
export class EventDispatcher {
    constructor() {
        // Armazena todos os callbacks (ouvintes) para cada evento.
        // A chave é o nome do evento (string), e o valor é um array de callbacks.
        this.listeners = {};
    }

    /**
     * Adiciona um ouvinte para um evento específico.
     * @param {string} eventName - O nome do evento a ser escutado (ex: 'minionDies').
     * @param {Function} callback - A função a ser executada quando o evento for despachado.
     */
    addListener(eventName, callback) {
        // Se este evento ainda não tiver ouvintes, inicializa o array.
        if (!this.listeners[eventName]) {
            this.listeners[eventName] = [];
        }
        this.listeners[eventName].push(callback);
    }

    /**
     * Remove um ouvinte de um evento específico.
     * É crucial para evitar vazamentos de memória, especialmente quando cartas saem de campo.
     * @param {string} eventName - O nome do evento do qual remover o ouvinte.
     * @param {Function} callback - A função exata que foi adicionada anteriormente.
     */
    removeListener(eventName, callback) {
        if (this.listeners[eventName]) {
            // Filtra o array, mantendo apenas os callbacks que não são o que queremos remover.
            this.listeners[eventName] = this.listeners[eventName].filter(
                (listener) => listener !== callback
            );
        }
    }

    /**
     * Despacha um evento, notificando todos os seus ouvintes registrados.
     * @param {string} eventName - O nome do evento a ser despachado.
     * @param {object} context - Um objeto contendo dados relevantes para o evento (ex: { target, source, caster }).
     */
    dispatch(eventName, context) {
        // Se houver ouvintes para este evento, itera sobre eles e os executa.
        if (this.listeners[eventName]) {
            // Passa o contexto para cada ouvinte, permitindo que eles reajam ao evento.
            this.listeners[eventName].forEach((callback) => callback(context));
        }
    }
}