// 角色系统 — 升级、觉醒、技能等级、好感度、属性计算
import { DataManager } from '../data/DataManager';
import { SaveManager } from '../core/SaveManager';
import type { SaveCharacterState } from '../core/SaveManager';
import type { CharacterDef, Stats, Rarity } from '../data/types.new';

// ===== 升级经验表 =====

// 等级 N → N+1 所需经验
const EXP_TABLE: number[] = [];
const MAX_LEVEL = 60;

// 生成经验表：基础 100，每级 +15% 递增
for (let i = 0; i <= MAX_LEVEL; i++) {
  EXP_TABLE[i] = Math.round(100 * Math.pow(1.12, i));
}

// 等级上限（由觉醒等级决定）
const AWAKENING_LEVEL_CAP: Record<number, number> = {
  1: 20,
  2: 30,
  3: 40,
  4: 45,
  5: 50,
  6: 60,
};

// 觉醒所需碎片数
const AWAKENING_SHARD_COST: Record<number, number> = {
  1: 10,   // 1★ → 2★
  2: 20,   // 2★ → 3★
  3: 40,   // 3★ → 4★
  4: 80,   // 4★ → 5★
  5: 150,  // 5★ → 6★
};

// 觉醒属性加成倍率
const AWAKENING_STAT_BONUS: Record<number, number> = {
  1: 1.0,
  2: 1.05,
  3: 1.12,
  4: 1.20,
  5: 1.30,
  6: 1.45,
};

// 技能升级消耗（金币）
const SKILL_LEVEL_COST: number[] = [
  0,     // Lv 1（初始）
  500,   // → Lv 2
  1000,  // → Lv 3
  2000,  // → Lv 4
  4000,  // → Lv 5
  8000,  // → Lv 6
  15000, // → Lv 7
  25000, // → Lv 8
  40000, // → Lv 9
  60000, // → Lv 10
];

const MAX_SKILL_LEVEL = 10;

// 好感度经验来源
const AFFINITY_PER_BATTLE = 2;
const AFFINITY_PER_GIFT = 10;
const MAX_AFFINITY = 100;

// 稀有度基础属性倍率
const RARITY_STAT_MULTIPLIER: Record<Rarity, number> = {
  R: 0.85,
  SR: 1.0,
  SSR: 1.15,
};

// ===== CharacterSystem =====

class CharacterSystemClass {

  // ===== 属性计算 =====

  // 计算角色当前完整属性（等级 + 觉醒 + 装备）
  getComputedStats(charId: string): Stats | null {
    const def = DataManager.getCharacter(charId);
    const state = this._getState(charId);
    if (!def || !state) return null;

    const level = state.level;
    const awakening = state.awakening;
    const rarityMult = RARITY_STAT_MULTIPLIER[def.rarity] ?? 1.0;
    const awakeMult = AWAKENING_STAT_BONUS[awakening] ?? 1.0;
    const growth = def.growthRates ?? {};

    // 基础 + 等级成长 + 觉醒加成 + 稀有度
    const compute = (base: number, growthRate: number): number => {
      return Math.round((base + growthRate * (level - 1)) * rarityMult * awakeMult);
    };

    const stats: Stats = {
      maxHp: compute(def.baseStats.maxHp, growth.maxHp ?? 0),
      maxMp: compute(def.baseStats.maxMp, growth.maxMp ?? 0),
      atk: compute(def.baseStats.atk, growth.atk ?? 0),
      mag: compute(def.baseStats.mag, growth.mag ?? 0),
      def: compute(def.baseStats.def, growth.def ?? 0),
      mdf: compute(def.baseStats.mdf, growth.mdf ?? 0),
      spd: def.baseStats.spd, // 速度不随等级增长
      crit: Math.min(80, def.baseStats.crit + Math.floor((level - 1) * (growth.crit ?? 0))),
      critDmg: def.baseStats.critDmg + (level - 1) * (growth.critDmg ?? 0),
    };

    // TODO: 叠加装备属性（需要 EquipmentSystem）

    return stats;
  }

  // 获取角色战力评分（用于 UI 显示）
  getCombatPower(charId: string): number {
    const stats = this.getComputedStats(charId);
    if (!stats) return 0;
    return Math.round(
      stats.maxHp * 0.3 +
      stats.atk * 2 +
      stats.mag * 2 +
      stats.def * 1.5 +
      stats.mdf * 1.5 +
      stats.spd * 1.2 +
      stats.crit * 3 +
      stats.critDmg * 50
    );
  }

  // ===== 升级 =====

  getExpToNextLevel(level: number): number {
    if (level >= MAX_LEVEL) return 999999;
    return EXP_TABLE[level] ?? 999999;
  }

  getLevelCap(charId: string): number {
    const state = this._getState(charId);
    if (!state) return 20;
    return AWAKENING_LEVEL_CAP[state.awakening] ?? 20;
  }

  // 增加经验（返回是否升级）
  addExp(charId: string, amount: number): { leveledUp: boolean; newLevel: number; overflow: number } {
    const state = this._getState(charId);
    if (!state) return { leveledUp: false, newLevel: 0, overflow: 0 };

    const cap = this.getLevelCap(charId);
    const oldLevel = state.level;
    let exp = state.exp + amount;
    let level = state.level;

    // 连续升级
    while (level < cap && exp >= this.getExpToNextLevel(level)) {
      exp -= this.getExpToNextLevel(level);
      level++;
    }

    // 到达上限后多余经验
    const overflow = level >= cap ? exp : 0;
    if (level >= cap) exp = 0;

    state.level = level;
    state.exp = exp;

    return {
      leveledUp: level > oldLevel,
      newLevel: level,
      overflow,
    };
  }

  // 战斗胜利后全队加经验
  addBattleExp(expPerMember: number): { id: string; leveledUp: boolean; newLevel: number }[] {
    const save = SaveManager.data;
    if (!save) return [];

    const results: { id: string; leveledUp: boolean; newLevel: number }[] = [];
    for (const char of save.characters) {
      const r = this.addExp(char.id, expPerMember);
      results.push({ id: char.id, leveledUp: r.leveledUp, newLevel: r.newLevel });
    }
    return results;
  }

  // ===== 觉醒 =====

  getAwakeningLevel(charId: string): number {
    return this._getState(charId)?.awakening ?? 1;
  }

  getAwakeningCost(currentAwakening: number): { shards: number; gold: number } | null {
    if (currentAwakening >= 6) return null;
    return {
      shards: AWAKENING_SHARD_COST[currentAwakening] ?? 999,
      gold: currentAwakening * 5000,
    };
  }

  canAwaken(charId: string): boolean {
    const state = this._getState(charId);
    const save = SaveManager.data;
    if (!state || !save) return false;
    if (state.awakening >= 6) return false;

    const cost = this.getAwakeningCost(state.awakening);
    if (!cost) return false;

    // 检查碎片（碎片 itemId = `shard_${charId}`）
    const shardCount = save.inventory.find(
      s => s.itemId === `shard_${charId}`
    )?.count ?? 0;

    return shardCount >= cost.shards && save.currencies.gold >= cost.gold;
  }

  // 执行觉醒
  awaken(charId: string): boolean {
    if (!this.canAwaken(charId)) return false;

    const state = this._getState(charId);
    const save = SaveManager.data;
    if (!state || !save) return false;

    const cost = this.getAwakeningCost(state.awakening)!;

    // 扣除碎片
    const shardSlot = save.inventory.find(s => s.itemId === `shard_${charId}`);
    if (shardSlot) {
      shardSlot.count -= cost.shards;
      if (shardSlot.count <= 0) {
        save.inventory = save.inventory.filter(s => s.itemId !== `shard_${charId}`);
      }
    }

    // 扣除金币
    save.currencies.gold -= cost.gold;

    // 提升觉醒
    state.awakening++;

    console.log(`⭐ ${charId} 觉醒到 ${state.awakening}★`);
    return true;
  }

  // ===== 技能等级 =====

  getSkillLevel(charId: string, skillId: string): number {
    const state = this._getState(charId);
    if (!state) return 1;
    return state.skillLevels[skillId] ?? 1;
  }

  getSkillUpgradeCost(currentLevel: number): number {
    if (currentLevel >= MAX_SKILL_LEVEL) return 0;
    return SKILL_LEVEL_COST[currentLevel] ?? 999999;
  }

  canUpgradeSkill(charId: string, skillId: string): boolean {
    const state = this._getState(charId);
    const save = SaveManager.data;
    if (!state || !save) return false;

    const currentLevel = state.skillLevels[skillId] ?? 1;
    if (currentLevel >= MAX_SKILL_LEVEL) return false;

    const cost = this.getSkillUpgradeCost(currentLevel);
    return save.currencies.gold >= cost;
  }

  upgradeSkill(charId: string, skillId: string): boolean {
    if (!this.canUpgradeSkill(charId, skillId)) return false;

    const state = this._getState(charId);
    const save = SaveManager.data;
    if (!state || !save) return false;

    const currentLevel = state.skillLevels[skillId] ?? 1;
    const cost = this.getSkillUpgradeCost(currentLevel);

    save.currencies.gold -= cost;
    state.skillLevels[skillId] = currentLevel + 1;

    console.log(`📈 ${charId} 的技能 ${skillId} 升级到 Lv.${currentLevel + 1}`);
    return true;
  }

  // 获取技能在当前等级下的实际倍率
  getScaledSkillPower(charId: string, skillId: string): number {
    const skill = DataManager.getSkill(skillId);
    if (!skill) return 0;

    const level = this.getSkillLevel(charId, skillId);
    const scaling = skill.levelScaling;
    if (!scaling || level <= 1) return skill.power;

    return skill.power + scaling.powerPerLevel * (level - 1);
  }

  // ===== 好感度 =====

  getAffinity(charId: string): number {
    return this._getState(charId)?.affinity ?? 0;
  }

  addAffinity(charId: string, amount: number): number {
    const state = this._getState(charId);
    if (!state) return 0;
    state.affinity = Math.min(MAX_AFFINITY, state.affinity + amount);
    return state.affinity;
  }

  addBattleAffinity(charId: string): number {
    return this.addAffinity(charId, AFFINITY_PER_BATTLE);
  }

  // 检查好感度奖励
  getUnlockedAffinityRewards(charId: string): { level: number; reward: any }[] {
    const def = DataManager.getCharacter(charId);
    const affinity = this.getAffinity(charId);
    if (!def || !def.affinityBonuses) return [];

    return def.affinityBonuses.filter(b => affinity >= b.level);
  }

  // ===== 角色解锁 =====

  isUnlocked(charId: string): boolean {
    const save = SaveManager.data;
    return save?.unlockedCharacters.includes(charId) ?? false;
  }

  unlockCharacter(charId: string): boolean {
    const save = SaveManager.data;
    if (!save) return false;
    if (save.unlockedCharacters.includes(charId)) return false;

    const def = DataManager.getCharacter(charId);
    if (!def) return false;

    save.unlockedCharacters.push(charId);
    save.characters.push({
      id: charId,
      level: 1,
      exp: 0,
      awakening: 1,
      skillLevels: {},
      affinity: 0,
      equipment: {},
    });

    console.log(`🎉 解锁角色: ${def.name}`);
    return true;
  }

  // ===== 获取完整的角色信息（定义 + 存档状态 + 计算属性） =====

  getFullCharacterInfo(charId: string): FullCharacterInfo | null {
    const def = DataManager.getCharacter(charId);
    const state = this._getState(charId);
    const stats = this.getComputedStats(charId);
    if (!def) return null;

    return {
      def,
      state: state ?? null,
      computedStats: stats,
      combatPower: this.getCombatPower(charId),
      levelCap: this.getLevelCap(charId),
      expToNext: state ? this.getExpToNextLevel(state.level) : 0,
      canAwaken: this.canAwaken(charId),
      isUnlocked: this.isUnlocked(charId),
    };
  }

  // 获取所有已解锁角色的完整信息
  getAllUnlockedCharacters(): FullCharacterInfo[] {
    const save = SaveManager.data;
    if (!save) return [];

    return save.unlockedCharacters
      .map(id => this.getFullCharacterInfo(id))
      .filter((info): info is FullCharacterInfo => info !== null)
      .sort((a, b) => {
        // 按稀有度 → 战力排序
        const rarityOrder: Record<string, number> = { SSR: 3, SR: 2, R: 1 };
        const ra = rarityOrder[a.def.rarity] ?? 0;
        const rb = rarityOrder[b.def.rarity] ?? 0;
        if (ra !== rb) return rb - ra;
        return b.combatPower - a.combatPower;
      });
  }

  // ===== 内部方法 =====

  private _getState(charId: string): SaveCharacterState | undefined {
    return SaveManager.data?.characters.find(c => c.id === charId);
  }
}

// ===== 角色完整信息接口 =====

export interface FullCharacterInfo {
  def: CharacterDef;
  state: SaveCharacterState | null;
  computedStats: Stats | null;
  combatPower: number;
  levelCap: number;
  expToNext: number;
  canAwaken: boolean;
  isUnlocked: boolean;
}

// 导出单例
export const CharacterSystem = new CharacterSystemClass();
