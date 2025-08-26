// src/ui_components/matchmaking.js
import { auth, db } from '../firebase_config.js';
import { PlayerData } from '../user/player_data.js';

let queueListener = null;
let queueCountListener = null;

auth.onAuthStateChanged(async user => {
    if (user) {
        await initializeMatchmaking();
    } else {
        window.location.href = 'login.html';
    }
});

async function initializeMatchmaking() {
    const playerData = new PlayerData();
    await playerData.load();

    const urlParams = new URLSearchParams(window.location.search);
    const queueType = urlParams.get('queue');
    const queueCountMessage = document.getElementById('queueCountMessage');

    if (!queueType) {
        alert('Tipo de fila inválido!');
        window.location.href = 'play_selection.html';
        return;
    }

    listenForQueueChanges(queueType, queueCountMessage);

    const playerId = auth.currentUser.uid;
    const playerQueueRef = db.collection('matchmakingQueue').doc(playerId);

    document.getElementById('cancelButton').addEventListener('click', () => leaveQueue(playerQueueRef));
    window.addEventListener('beforeunload', () => leaveQueue(playerQueueRef));

    const opponentFound = await findOpponent(queueType, playerId, playerData.username);

    if (!opponentFound) {
        await enterQueue(playerQueueRef, playerId, playerData.username, queueType);
    }
}

function listenForQueueChanges(queueType, element) {
    const query = db.collection('matchmakingQueue').where('queueType', '==', queueType);

    queueCountListener = query.onSnapshot(snapshot => {
        const count = snapshot.size;
        if (count > 0) {
            element.textContent = `${count} jogador(es) na fila.`;
        } else {
            element.textContent = 'Buscando jogadores...';
        }
    }, error => {
        console.error("Erro ao ouvir a fila:", error);
        element.textContent = '';
    });
}

async function enterQueue(playerQueueRef, playerId, playerName, queueType) {
    console.log("Nenhum oponente encontrado. Entrando na fila...");
    await playerQueueRef.set({
        playerId,
        playerName,
        queueType,
        status: 'waiting',
        timestamp: firebase.firestore.FieldValue.serverTimestamp()
    });

    queueListener = playerQueueRef.onSnapshot(doc => {
        const data = doc.data();
        if (data && data.status === 'matched' && data.gameId) {
            console.log(`Pareado! Entrando no jogo: ${data.gameId}`);
            if(queueListener) queueListener();
            
            window.location.href = `deck_selection.html?gameId=${data.gameId}`;
        }
    });
}

async function findOpponent(queueType, currentPlayerId, currentPlayerName) {
    console.log("Procurando por um oponente...");
    
    const query = db.collection('matchmakingQueue')
        .where('queueType', '==', queueType)
        .where('status', '==', 'waiting')
        .orderBy('timestamp', 'asc')
        .limit(10); 

    const snapshot = await query.get();
    if (snapshot.empty) {
        return false;
    }

    const opponentDoc = snapshot.docs.find(doc => doc.id !== currentPlayerId);

    if (!opponentDoc) {
        console.log("Apenas você está na fila.");
        return false;
    }

    const opponentData = opponentDoc.data();
    const opponentId = opponentDoc.id;

    try {
        const gameId = await createGameWithTransaction(opponentId, opponentData, currentPlayerId, currentPlayerName);
        console.log(`Jogo criado com sucesso: ${gameId}`);
        
        window.location.href = `deck_selection.html?gameId=${gameId}`;
        return true;

    } catch (error) {
        console.error("Falha ao parear (outro jogador pode ter sido mais rápido):", error.message);
        return false;
    }
}

async function createGameWithTransaction(opponentId, opponentData, currentPlayerId, currentPlayerName) {
    const opponentQueueRef = db.collection('matchmakingQueue').doc(opponentId);
    const newGameRef = db.collection('games').doc();

    await db.runTransaction(async (transaction) => {
        const opponentDoc = await transaction.get(opponentQueueRef);
        if (!opponentDoc.exists || opponentDoc.data().status !== 'waiting') {
            throw new Error("Oponente não está mais esperando na fila.");
        }
        
        // MODIFICADO: Adiciona o status inicial para cada jogador
        transaction.set(newGameRef, {
            gameId: newGameRef.id,
            player1: { id: opponentId, name: opponentData.playerName, status: 'selecting' },
            player2: { id: currentPlayerId, name: currentPlayerName, status: 'selecting' },
            status: 'starting',
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
            gameState: {} 
        });

        transaction.update(opponentQueueRef, { status: 'matched', gameId: newGameRef.id });
    });
    
    return newGameRef.id;
}

async function leaveQueue(playerQueueRef) {
    console.log("Saindo da fila...");
    if (queueListener) {
        queueListener(); 
        queueListener = null;
    }
    if (queueCountListener) {
        queueCountListener();
        queueCountListener = null;
    }
    try {
        await playerQueueRef.delete();
    } catch (error) {
        console.error("Erro ao remover da fila:", error);
    }
    window.location.href = 'play_selection.html';
}