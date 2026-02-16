// 游戏状态管理 — 玩家进度、队伍、库存的持久化管理
import { PARTY_MEMBERS } from "../data/characters";
import { EQUIPMENTS, ITEMS, BATTLE_DROPS } from "../data/items";
import type { EquipSlot, EquipmentDef, DropItem } from "../data/items";
import type { CharacterDef } from "../data/types";

// ===== 存档数据结构 =====
export interface SaveData {
  version: number;
  currentStage: number;
  partyState: PartyMemberState[];
  unlockedStages: string[];
  stats: GameStats;
  // 背包、金币、装备
  inventory: InventorySlot[];
  gold: number;
  savedAt: number;
}

export interface PartyMemberState {
  id: string;
  level: number;
  exp: number;
  // 装备槽位
  equipment: {
    weapon?: string; // 装备 ID
    armor?: string;
    accessory?: string;
  };
}

export interface InventorySlot {
  itemId: string;
  count: number;
}

export interface GameStats {
  totalBattles: number;
  totalVictories: number;
  totalDefeats: number;
  totalDamageDealt: number;
  totalHealingDone: number;
  playTimeMs: number;
}

const SAVE_KEY = "fulilian_save";
const SAVE_VERSION = 2;

// 升级所需经验表（等级 → 升到下一级所需经验）
export const EXP_TABLE: number[] = [
  0, // Lv 0 → 1（不需要）
  100, // Lv 1 → 2
  200, // Lv 2 → 3
  350, // Lv 3 → 4
  550, // Lv 4 → 5
  800, // Lv 5 → 6
  1100, // Lv 6 → 7
  1500, // Lv 7 → 8
  2000, // Lv 8 → 9
  2600, // Lv 9 → 10
];

// 每级属性成长倍率
const LEVEL_STAT_GROWTH = 0.08; // 每级 +8% 基础属性

export class GameState {
  private static instance: GameState;

  currentStage = 0;
  partyState: PartyMemberState[] = [];
  unlockedStages: string[] = ["soldiers"];
  inventory: InventorySlot[] = [];
  gold = 0;
  stats: GameStats = {
    totalBattles: 0,
    totalVictories: 0,
    totalDefeats: 0,
    totalDamageDealt: 0,
    totalHealingDone: 0,
    playTimeMs: 0,
  };
  private startTime = Date.now();

  private constructor() {
    // 初始化队伍状态
    this.partyState = PARTY_MEMBERS.map((c) => ({
      id: c.id,
      level: 1,
      exp: 0,
      equipment: {},
    }));
    // 初始背包：给几个基础药水
    this.addItem("potion_hp", 3);
    this.addItem("potion_mp", 2);
  }

  static getInstance(): GameState {
    if (!GameState.instance) {
      GameState.instance = new GameState();
    }
    return GameState.instance;
  }

  // ===== 经验与等级 =====

  // 战斗胜利后获得经验
  addBattleExp(
    expPerMember: number,
  ): { id: string; leveledUp: boolean; newLevel: number }[] {
    const results: { id: string; leveledUp: boolean; newLevel: number }[] = [];
    for (const member of this.partyState) {
      const oldLevel = member.level;
      member.exp += expPerMember;
      // 检查升级
      while (
        member.level < EXP_TABLE.length &&
        member.exp >= this.getExpToNext(member.level)
      ) {
        member.exp -= this.getExpToNext(member.level);
        member.level++;
      }
      results.push({
        id: member.id,
        leveledUp: member.level > oldLevel,
        newLevel: member.level,
      });
    }
    return results;
  }

  // 获取升到下一级所需经验
  getExpToNext(level: number): number {
    if (level >= EXP_TABLE.length) return 99999;
    return EXP_TABLE[level];
  }

  // 根据等级 + 装备获取属性加成后的角色定义
  getScaledParty(): CharacterDef[] {
    return PARTY_MEMBERS.map((base) => {
      const state = this.partyState.find((p) => p.id === base.id);
      if (!state) return base;

      const mult =
        state.level > 1 ? 1 + (state.level - 1) * LEVEL_STAT_GROWTH : 1;
      const stats = {
        maxHp: Math.round(base.baseStats.maxHp * mult),
        maxMp: Math.round(
          base.baseStats.maxMp * (1 + (state.level - 1) * 0.03),
        ),
        atk: Math.round(base.baseStats.atk * mult),
        mag: Math.round(base.baseStats.mag * mult),
        def: Math.round(base.baseStats.def * mult),
        mdf: Math.round(base.baseStats.mdf * mult),
        spd: base.baseStats.spd,
        crit: Math.min(
          80,
          base.baseStats.crit + Math.floor((state.level - 1) * 0.5),
        ),
        critDmg: base.baseStats.critDmg,
      };

      // 叠加装备加成
      for (const slotKey of ["weapon", "armor", "accessory"] as EquipSlot[]) {
        const eqId = state.equipment[slotKey];
        if (!eqId) continue;
        const eq = EQUIPMENTS[eqId];
        if (!eq) continue;
        for (const [stat, val] of Object.entries(eq.statBonus)) {
          if (stat in stats) {
            (stats as any)[stat] += val as number;
          }
        }
      }

      return { ...base, baseStats: stats };
    });
  }

  // ===== 装备系统 =====

  // 给角色装备，返回被替换的装备 ID
  equip(charId: string, equipId: string): string | null {
    const eq = EQUIPMENTS[equipId];
    if (!eq) return null;
    const member = this.partyState.find((p) => p.id === charId);
    if (!member) return null;
    // 检查限制
    if (eq.restrictTo && !eq.restrictTo.includes(charId)) return null;

    const old = member.equipment[eq.slot] || null;
    member.equipment[eq.slot] = equipId;

    // 从背包移除新装备
    this.removeItem(equipId, 1);
    // 旧装备放回背包
    if (old) this.addItem(old, 1);

    return old;
  }

  // 卸下装备
  unequip(charId: string, slot: EquipSlot): string | null {
    const member = this.partyState.find((p) => p.id === charId);
    if (!member) return null;
    const eqId = member.equipment[slot];
    if (!eqId) return null;

    member.equipment[slot] = undefined;
    this.addItem(eqId, 1);
    return eqId;
  }

  // 获取角色某槽位的装备定义
  getEquipment(charId: string, slot: EquipSlot): EquipmentDef | null {
    const member = this.partyState.find((p) => p.id === charId);
    if (!member) return null;
    const eqId = member.equipment[slot];
    return eqId ? EQUIPMENTS[eqId] || null : null;
  }

  // ===== 背包系统 =====

  addItem(itemId: string, count = 1): void {
    const existing = this.inventory.find((s) => s.itemId === itemId);
    if (existing) {
      existing.count += count;
    } else {
      this.inventory.push({ itemId, count });
    }
  }

  removeItem(itemId: string, count = 1): boolean {
    const slot = this.inventory.find((s) => s.itemId === itemId);
    if (!slot || slot.count < count) return false;
    slot.count -= count;
    if (slot.count <= 0) {
      this.inventory = this.inventory.filter((s) => s.itemId !== itemId);
    }
    return true;
  }

  getItemCount(itemId: string): number {
    return this.inventory.find((s) => s.itemId === itemId)?.count || 0;
  }

  // 战斗胜利后生成掉落物
  generateBattleDrops(
    groupId: string,
  ): { itemId: string; name: string; icon: string; count: number }[] {
    const drops = BATTLE_DROPS[groupId];
    if (!drops) return [];
    const result: {
      itemId: string;
      name: string;
      icon: string;
      count: number;
    }[] = [];

    for (const drop of drops) {
      if (Math.random() * 100 >= drop.chance) continue;
      const count =
        drop.minCount +
        Math.floor(Math.random() * (drop.maxCount - drop.minCount + 1));
      this.addItem(drop.itemId, count);
      // 查找名称
      const item = ITEMS[drop.itemId];
      const equip = EQUIPMENTS[drop.itemId];
      const name = item?.name || equip?.name || drop.itemId;
      const icon = item?.icon || equip?.icon || "❓";
      result.push({ itemId: drop.itemId, name, icon, count });
    }
    return result;
  }

  // ===== 存档系统 =====

  save(): void {
    this.stats.playTimeMs += Date.now() - this.startTime;
    this.startTime = Date.now();

    const data: SaveData = {
      version: SAVE_VERSION,
      currentStage: this.currentStage,
      partyState: this.partyState,
      unlockedStages: this.unlockedStages,
      inventory: this.inventory,
      gold: this.gold,
      stats: { ...this.stats },
      savedAt: Date.now(),
    };

    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
      console.log("💾 游戏已保存");
    } catch (e) {
      console.error("存档失败:", e);
    }
  }

  load(): boolean {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;

      const data: SaveData = JSON.parse(raw);
      if (data.version !== SAVE_VERSION) {
        console.warn("存档版本不匹配，已忽略");
        return false;
      }

      this.currentStage = data.currentStage;
      this.partyState = data.partyState;
      this.unlockedStages = data.unlockedStages;
      this.inventory = data.inventory || [];
      this.gold = data.gold || 0;
      this.stats = data.stats;
      this.startTime = Date.now();

      // 补全装备字段（旧存档兼容）
      for (const p of this.partyState) {
        if (!p.equipment) p.equipment = {};
      }

      console.log("📂 存档已加载");
      return true;
    } catch (e) {
      console.error("读取存档失败:", e);
      return false;
    }
  }

  hasSave(): boolean {
    return localStorage.getItem(SAVE_KEY) !== null;
  }

  deleteSave(): void {
    localStorage.removeItem(SAVE_KEY);
    console.log("🗑️ 存档已删除");
  }

  // 记录战斗统计
  recordBattle(victory: boolean): void {
    this.stats.totalBattles++;
    if (victory) this.stats.totalVictories++;
    else this.stats.totalDefeats++;
  }
}
