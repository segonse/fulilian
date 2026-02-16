// 任务与成就系统 — 每日/每周/成就/主线任务的追踪与奖励发放
import { SaveManager } from '../core/SaveManager';
import { EconomySystem } from './EconomySystem';
import type { QuestType, QuestConditionType } from '../data/types.new';

// ===== 任务定义 =====

export interface QuestDef {
  id: string;
  name: string;
  description: string;
  type: QuestType;
  conditions: {
    type: QuestConditionType;
    target?: string;
    count: number;
  }[];
  rewards: {
    gold?: number;
    diamonds?: number;
    items?: { itemId: string; count: number }[];
    exp?: number;
  };
  // 每日/每周任务自动重置
  resetOnDaily?: boolean;
  resetOnWeekly?: boolean;
}

// ===== 内置任务数据 =====

const QUEST_DATA: QuestDef[] = [
  // ===== 每日任务 =====
  {
    id: 'daily_battle_3',
    name: '日常巡逻',
    description: '完成 3 场战斗',
    type: 'daily',
    conditions: [{ type: 'win_battles', count: 3 }],
    rewards: { gold: 500, diamonds: 10 },
    resetOnDaily: true,
  },
  {
    id: 'daily_battle_5',
    name: '英勇战士',
    description: '完成 5 场战斗',
    type: 'daily',
    conditions: [{ type: 'win_battles', count: 5 }],
    rewards: { gold: 1000, diamonds: 20 },
    resetOnDaily: true,
  },
  {
    id: 'daily_enhance',
    name: '装备强化',
    description: '强化装备 1 次',
    type: 'daily',
    conditions: [{ type: 'enhance_equipment', count: 1 }],
    rewards: { gold: 300 },
    resetOnDaily: true,
  },
  {
    id: 'daily_gacha',
    name: '命运的抉择',
    description: '进行 1 次招募',
    type: 'daily',
    conditions: [{ type: 'gacha_pull', count: 1 }],
    rewards: { gold: 500 },
    resetOnDaily: true,
  },

  // ===== 每周任务 =====
  {
    id: 'weekly_battle_20',
    name: '周间勇士',
    description: '本周完成 20 场战斗',
    type: 'weekly',
    conditions: [{ type: 'win_battles', count: 20 }],
    rewards: { gold: 5000, diamonds: 100 },
    resetOnWeekly: true,
  },
  {
    id: 'weekly_level_up',
    name: '成长之路',
    description: '本周将任意角色提升 3 级',
    type: 'weekly',
    conditions: [{ type: 'level_character', count: 3 }],
    rewards: { gold: 3000, diamonds: 50 },
    resetOnWeekly: true,
  },

  // ===== 成就 =====
  {
    id: 'ach_first_battle',
    name: '初战',
    description: '完成第一场战斗',
    type: 'achievement',
    conditions: [{ type: 'win_battles', count: 1 }],
    rewards: { diamonds: 50 },
  },
  {
    id: 'ach_battles_50',
    name: '历战之勇',
    description: '完成 50 场战斗',
    type: 'achievement',
    conditions: [{ type: 'win_battles', count: 50 }],
    rewards: { diamonds: 200 },
  },
  {
    id: 'ach_battles_200',
    name: '百战百胜',
    description: '完成 200 场战斗',
    type: 'achievement',
    conditions: [{ type: 'win_battles', count: 200 }],
    rewards: { diamonds: 500 },
  },
  {
    id: 'ach_clear_1_6',
    name: '击败阿乌拉',
    description: '通关 1-6',
    type: 'achievement',
    conditions: [{ type: 'clear_stage', target: '1-6', count: 1 }],
    rewards: { diamonds: 100 },
  },
  {
    id: 'ach_clear_2_6',
    name: '击败奎尔',
    description: '通关 2-6',
    type: 'achievement',
    conditions: [{ type: 'clear_stage', target: '2-6', count: 1 }],
    rewards: { diamonds: 200 },
  },
  {
    id: 'ach_gacha_10',
    name: '初次招募',
    description: '进行 10 次招募',
    type: 'achievement',
    conditions: [{ type: 'gacha_pull', count: 10 }],
    rewards: { diamonds: 100 },
  },
  {
    id: 'ach_level_20',
    name: '渐入佳境',
    description: '将任意角色提升至 20 级',
    type: 'achievement',
    conditions: [{ type: 'level_character', count: 20 }],
    rewards: { diamonds: 150 },
  },
  {
    id: 'ach_gold_spender',
    name: '大手笔',
    description: '累计消费 50000 金币',
    type: 'achievement',
    conditions: [{ type: 'spend_gold', count: 50000 }],
    rewards: { diamonds: 100 },
  },
];

// ===== QuestSystem =====

class QuestSystemClass {
  private _quests: Map<string, QuestDef> = new Map();

  constructor() {
    for (const q of QUEST_DATA) {
      this._quests.set(q.id, q);
    }
  }

  // ===== 查询 =====

  getQuest(id: string): QuestDef | undefined {
    return this._quests.get(id);
  }

  // 获取某类型的所有任务及其进度
  getQuestsByType(type: QuestType): QuestStatus[] {
    const save = SaveManager.data;
    if (!save) return [];

    return Array.from(this._quests.values())
      .filter(q => q.type === type)
      .map(q => this._getQuestStatus(q, save));
  }

  // 获取所有可领取奖励的任务
  getClaimableQuests(): QuestStatus[] {
    const save = SaveManager.data;
    if (!save) return [];

    return Array.from(this._quests.values())
      .map(q => this._getQuestStatus(q, save))
      .filter(s => s.completed && !s.claimed);
  }

  // 获取每日任务完成数 / 总数
  getDailyProgress(): { completed: number; total: number } {
    const dailyQuests = this.getQuestsByType('daily');
    return {
      completed: dailyQuests.filter(q => q.completed).length,
      total: dailyQuests.length,
    };
  }

  // ===== 进度更新 =====

  // 通用进度更新接口：某个条件类型发生了，增加计数
  recordProgress(conditionType: QuestConditionType, target?: string, amount: number = 1): void {
    const save = SaveManager.data;
    if (!save) return;

    for (const quest of this._quests.values()) {
      // 已完成且已领取的跳过
      if (save.completedQuests.includes(quest.id)) continue;

      for (const cond of quest.conditions) {
        if (cond.type !== conditionType) continue;
        if (cond.target && cond.target !== target) continue;

        const key = this._getProgressKey(quest, cond);
        const current = save.questProgress[key] ?? 0;
        save.questProgress[key] = current + amount;
      }
    }
  }

  // 快捷方法
  recordBattleWin(): void {
    this.recordProgress('win_battles');
  }

  recordStageClear(stageId: string): void {
    this.recordProgress('clear_stage', stageId);
  }

  recordLevelUp(levels: number = 1): void {
    this.recordProgress('level_character', undefined, levels);
  }

  recordGachaPull(count: number = 1): void {
    this.recordProgress('gacha_pull', undefined, count);
  }

  recordEquipEnhance(): void {
    this.recordProgress('enhance_equipment');
  }

  recordGoldSpent(amount: number): void {
    this.recordProgress('spend_gold', undefined, amount);
  }

  // ===== 领取奖励 =====

  claimReward(questId: string): boolean {
    const save = SaveManager.data;
    if (!save) return false;

    const quest = this._quests.get(questId);
    if (!quest) return false;

    const status = this._getQuestStatus(quest, save);
    if (!status.completed || status.claimed) return false;

    // 标记已领取
    save.completedQuests.push(questId);

    // 发放奖励
    const r = quest.rewards;
    if (r.gold) EconomySystem.addCurrency('gold', r.gold);
    if (r.diamonds) EconomySystem.addCurrency('diamond', r.diamonds);
    // 道具奖励后续对接 InventorySystem

    console.log(`🎁 领取任务奖励: ${quest.name}`);
    return true;
  }

  // 批量领取所有可领取的
  claimAllRewards(): number {
    let count = 0;
    for (const quest of this.getClaimableQuests()) {
      if (this.claimReward(quest.id)) count++;
    }
    return count;
  }

  // ===== 每日/每周重置 =====

  resetDaily(): void {
    const save = SaveManager.data;
    if (!save) return;

    for (const quest of this._quests.values()) {
      if (!quest.resetOnDaily) continue;

      // 重置进度
      for (const cond of quest.conditions) {
        const key = this._getProgressKey(quest, cond);
        save.questProgress[key] = 0;
      }
      // 从已完成列表中移除（可再次完成）
      save.completedQuests = save.completedQuests.filter(id => id !== quest.id);
    }
  }

  resetWeekly(): void {
    const save = SaveManager.data;
    if (!save) return;

    for (const quest of this._quests.values()) {
      if (!quest.resetOnWeekly) continue;

      for (const cond of quest.conditions) {
        const key = this._getProgressKey(quest, cond);
        save.questProgress[key] = 0;
      }
      save.completedQuests = save.completedQuests.filter(id => id !== quest.id);
    }
  }

  // ===== 内部方法 =====

  private _getProgressKey(
    quest: QuestDef,
    cond: { type: QuestConditionType; target?: string },
  ): string {
    return `${quest.id}_${cond.type}${cond.target ? `_${cond.target}` : ''}`;
  }

  private _getQuestStatus(quest: QuestDef, save: NonNullable<typeof SaveManager.data>): QuestStatus {
    const claimed = save.completedQuests.includes(quest.id);

    // 检查所有条件是否达成
    let completed = true;
    const conditionProgress: { current: number; required: number }[] = [];

    for (const cond of quest.conditions) {
      const key = this._getProgressKey(quest, cond);

      // 成就类任务可能用全局统计
      let current: number;
      if (quest.type === 'achievement') {
        current = this._getGlobalProgress(cond, save);
      } else {
        current = save.questProgress[key] ?? 0;
      }

      conditionProgress.push({
        current: Math.min(current, cond.count),
        required: cond.count,
      });

      if (current < cond.count) completed = false;
    }

    return {
      id: quest.id,
      name: quest.name,
      description: quest.description,
      type: quest.type,
      completed,
      claimed,
      conditions: conditionProgress,
      rewards: quest.rewards,
    };
  }

  // 成就使用全局统计数据
  private _getGlobalProgress(
    cond: { type: QuestConditionType; target?: string; count: number },
    save: NonNullable<typeof SaveManager.data>,
  ): number {
    switch (cond.type) {
      case 'win_battles':
        return save.stats.totalVictories;
      case 'clear_stage':
        return save.clearedStages.includes(cond.target ?? '') ? 1 : 0;
      case 'gacha_pull':
        return save.stats.totalGachaPulls;
      case 'spend_gold':
        return save.stats.totalGoldSpent;
      case 'level_character':
        // 返回最高等级角色的等级
        return Math.max(...save.characters.map(c => c.level), 0);
      default:
        return save.questProgress[`${cond.type}_${cond.target ?? ''}`] ?? 0;
    }
  }
}

// ===== 任务状态（UI 用） =====

export interface QuestStatus {
  id: string;
  name: string;
  description: string;
  type: QuestType;
  completed: boolean;
  claimed: boolean;
  conditions: { current: number; required: number }[];
  rewards: QuestDef['rewards'];
}

// 导出单例
export const QuestSystem = new QuestSystemClass();
