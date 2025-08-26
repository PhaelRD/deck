import { auth } from '../firebase_config.js';
import { PlayerData } from '../user/player_data.js';
import { QuestManager, QUEST_POOL, RewardType } from '../game_logic/quest_manager.js';

auth.onAuthStateChanged(async user => {
    if (user) {
        await initializeQuestsPage();
    } else {
        window.location.href = 'login.html';
    }
});

async function initializeQuestsPage() {
    const playerData = new PlayerData();
    await playerData.load();
    const questManager = new QuestManager(playerData);
    questManager.assignDailyQuests();
    renderQuests(playerData, questManager);
}

function renderQuests(playerData, questManager) {
    const questListEl = document.getElementById('quest-list');
    questListEl.innerHTML = '';

    if (playerData.activeQuests.length === 0) {
        questListEl.innerHTML = '<p class="status-message">Você não tem missões ativas. Volte amanhã!</p>';
        return;
    }

    // --- Ícones SVG ---
    const checkIconSVG = `<svg class="quest-icon completed-check" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/></svg>`;
    const questIconSVG = `<svg class="quest-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm-1 14H5c-.55 0-1-.45-1-1V7c0-.55.45-1 1-1h14c.55 0 1 .45 1 1v10c0 .55-.45 1-1 1zM8 11h8v2H8zm0 4h5v2H8z"/></svg>`;
    const giftIconSVG = `<svg class="icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M20 6h-2.58l-2-2H8.58l-2 2H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm0 14H4V8h16v12zM12 10c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z"/></svg>`;


    playerData.activeQuests.forEach(questData => {
        const questTemplate = QUEST_POOL.find(q => q.id === questData.id);
        if (!questTemplate) return;

        const questItemEl = document.createElement('div');
        questItemEl.className = 'quest-item';
        
        const isCompleted = questData.isCompleted;
        if (isCompleted) {
            questItemEl.classList.add('completed');
        }

        const progressPercent = (questData.progress / questTemplate.targetValue) * 100;
        const rewardText = questTemplate.rewardType === RewardType.GOLD ?
            `${questTemplate.rewardAmount} Ouro` :
            `${questTemplate.rewardAmount} Poeira`;

        let content = `
            <div class="quest-header">
                ${isCompleted ? checkIconSVG : questIconSVG}
                <div class="quest-description">${questTemplate.description} (${questData.progress}/${questTemplate.targetValue})</div>
            </div>
            <div class="quest-progress-bar">
                <div class="quest-progress" style="width: ${progressPercent}%"></div>
            </div>
            <div class="quest-reward">Recompensa: ${rewardText}</div>
        `;
        
        if (isCompleted) {
            content += `
            <button class="claim-button" data-quest-id="${questData.id}">
                ${giftIconSVG}
                <span>Coletar</span>
            </button>`;
        }

        questItemEl.innerHTML = content;
        questListEl.appendChild(questItemEl);
    });

    questListEl.addEventListener('click', e => {
        const claimButton = e.target.closest('.claim-button');
        if (claimButton) {
            const questId = claimButton.dataset.questId;
            if (questManager.claimReward(questId)) {
                // Re-renderiza a lista de missões após coletar a recompensa
                renderQuests(playerData, questManager);
            }
        }
    });
}