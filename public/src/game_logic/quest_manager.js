// src/game_logic/quest_manager.js

export const QuestType = Object.freeze({
    PLAY_CARDS: 'play_cards',
    WIN_GAMES: 'win_games',
    DEAL_DAMAGE: 'deal_damage',
    SUMMON_MINIONS: 'summon_minions',
});

export const RewardType = Object.freeze({
    GOLD: 'gold',
    DUST: 'dust',
});

class Quest {
    constructor({ id, description, type, targetValue, rewardType, rewardAmount }) {
        this.id = id;
        this.description = description;
        this.type = type;
        this.targetValue = targetValue;
        this.rewardType = rewardType;
        this.rewardAmount = rewardAmount;
        this.progress = 0;
        this.isCompleted = false;
    }

    updateProgress(value) {
        if (this.isCompleted) return;
        this.progress += value;
        if (this.progress >= this.targetValue) {
            this.progress = this.targetValue;
            this.isCompleted = true;
        }
    }

    static fromData(data) {
        const quest = new Quest(QUEST_POOL.find(q => q.id === data.id));
        quest.progress = data.progress || 0;
        quest.isCompleted = data.isCompleted || false;
        return quest;
    }
}

export const QUEST_POOL = [
    new Quest({ id: 'win1', description: 'Vença 1 jogo', type: QuestType.WIN_GAMES, targetValue: 1, rewardType: RewardType.GOLD, rewardAmount: 40 }),
    new Quest({ id: 'win3', description: 'Vença 3 jogos', type: QuestType.WIN_GAMES, targetValue: 3, rewardType: RewardType.GOLD, rewardAmount: 60 }),
    new Quest({ id: 'play30', description: 'Jogue 30 cartas', type: QuestType.PLAY_CARDS, targetValue: 30, rewardType: RewardType.DUST, rewardAmount: 20 }),
    new Quest({ id: 'damage50', description: 'Cause 50 de dano a heróis inimigos', type: QuestType.DEAL_DAMAGE, targetValue: 50, rewardType: RewardType.GOLD, rewardAmount: 50 }),
    new Quest({ id: 'summon20', description: 'Invoque 20 lacaios', type: QuestType.SUMMON_MINIONS, targetValue: 20, rewardType: RewardType.DUST, rewardAmount: 15 }),
];

export class QuestManager {
    constructor(playerData) {
        this.playerData = playerData;
    }

    assignDailyQuests() {
        const now = new Date();
        const lastQuestDate = this.playerData.lastQuestAssignment ? new Date(this.playerData.lastQuestAssignment) : null;

        if (!lastQuestDate || now.getDate() !== lastQuestDate.getDate() || now.getMonth() !== lastQuestDate.getMonth() || now.getFullYear() !== lastQuestDate.getFullYear()) {
            const availableQuests = QUEST_POOL.filter(quest =>
                !this.playerData.activeQuests.some(activeQuest => activeQuest.id === quest.id)
            );

            const questsToAssignCount = 3 - this.playerData.activeQuests.length;
            for (let i = 0; i < questsToAssignCount && availableQuests.length > 0; i++) {
                const randomIndex = Math.floor(Math.random() * availableQuests.length);
                this.playerData.activeQuests.push({
                    id: availableQuests[randomIndex].id,
                    progress: 0,
                    isCompleted: false
                });
                availableQuests.splice(randomIndex, 1);
            }

            this.playerData.lastQuestAssignment = now.toISOString();
            this.playerData.save();
        }
    }

    updateQuestProgress(questType, amount) {
        this.playerData.activeQuests.forEach(questData => {
            const questTemplate = QUEST_POOL.find(q => q.id === questData.id);
            if (questTemplate && questTemplate.type === questType && !questData.isCompleted) {
                const quest = Quest.fromData(questData);
                quest.updateProgress(amount);
                questData.progress = quest.progress;
                questData.isCompleted = quest.isCompleted;
            }
        });
        this.playerData.save();
    }

    claimReward(questId) {
        const questData = this.playerData.activeQuests.find(q => q.id === questId);
        if (questData && questData.isCompleted) {
            const questTemplate = QUEST_POOL.find(q => q.id === questData.id);
            if (questTemplate.rewardType === RewardType.GOLD) {
                this.playerData.addGold(questTemplate.rewardAmount);
            } else if (questTemplate.rewardType === RewardType.DUST) {
                this.playerData.addDust(questTemplate.rewardAmount);
            }

            this.playerData.activeQuests = this.playerData.activeQuests.filter(q => q.id !== questId);
            this.playerData.save();
            return true;
        }
        return false;
    }
}