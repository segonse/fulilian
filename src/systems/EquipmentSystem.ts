// 装备系统 — 装备实例管理、强化、套装效果、随机副属性
import { SaveManager } from '../core/SaveManager';
import type { SaveEquipmentInstance } from '../core/SaveManager';
import type { Stats, EquipSlot, EquipRarity } from '../data/types.new';

// ===== 装备模板（临时内联，后续迁移到 JSON 数据表） =====

export interface EquipmentTemplate {
  id: string;
  name: string;
  description: string;
  slot: EquipSlot;
  icon: string;
  rarity: EquipRarity;
  statBonus: Partial<Stats>;
  maxEnhance: number;
  enhanceStatScale: number;  // 每级强化属性倍率 (如 0.1 = +10%/级)
  setId?: string;
  restrictTo?: string[];
  price: number;
}

// 临时装备模板表（后续由 DataManager 管理）
const EQUIPMENT_TEMPLATES: Record<string, EquipmentTemplate> = {
  staff_basic: { id: 'staff_basic', name: '学徒法杖', description: '普通的魔法杖', slot: 'weapon', icon: '🪄', rarity: 'common', statBonus: { mag: 5 }, maxEnhance: 10, enhanceStatScale: 0.08, price: 100 },
  staff_zoltraak: { id: 'staff_zoltraak', name: 'Zoltraak 之杖', description: '为施放一般攻击魔法而特制的法杖', slot: 'weapon', icon: '🪄', rarity: 'rare', statBonus: { mag: 12, spd: 3 }, maxEnhance: 12, enhanceStatScale: 0.1, restrictTo: ['frieren'], price: 500 },
  staff_fern: { id: 'staff_fern', name: '费伦的魔杖', description: '强化连续施法', slot: 'weapon', icon: '🪄', rarity: 'rare', statBonus: { mag: 10, crit: 5 }, maxEnhance: 12, enhanceStatScale: 0.1, restrictTo: ['fern'], price: 500 },
  axe_iron: { id: 'axe_iron', name: '铁战斧', description: '结实的铁制战斧', slot: 'weapon', icon: '🪓', rarity: 'common', statBonus: { atk: 8 }, maxEnhance: 10, enhanceStatScale: 0.08, restrictTo: ['stark'], price: 120 },
  axe_eisen: { id: 'axe_eisen', name: '艾泽尔的战斧', description: '蕴含强大的力量', slot: 'weapon', icon: '🪓', rarity: 'epic', statBonus: { atk: 20, def: 5, crit: 8 }, maxEnhance: 15, enhanceStatScale: 0.12, restrictTo: ['stark'], price: 1200 },
  robe_basic: { id: 'robe_basic', name: '旅行法袍', description: '朴素但实用', slot: 'armor', icon: '🧥', rarity: 'common', statBonus: { def: 3, mdf: 5 }, maxEnhance: 10, enhanceStatScale: 0.08, price: 80 },
  armor_plate: { id: 'armor_plate', name: '板甲', description: '极高的物理防御', slot: 'armor', icon: '🛡️', rarity: 'rare', statBonus: { def: 15, maxHp: 30 }, maxEnhance: 12, enhanceStatScale: 0.1, restrictTo: ['stark'], price: 600 },
  robe_mage: { id: 'robe_mage', name: '贤者之袍', description: '增强魔力和魔法防御', slot: 'armor', icon: '🧥', rarity: 'epic', statBonus: { mdf: 12, mag: 8, maxMp: 15 }, maxEnhance: 15, enhanceStatScale: 0.12, price: 800 },
  ring_mana: { id: 'ring_mana', name: '魔力戒指', description: '增加魔力上限', slot: 'accessory', icon: '💍', rarity: 'common', statBonus: { maxMp: 10 }, maxEnhance: 10, enhanceStatScale: 0.08, price: 150 },
  amulet_crit: { id: 'amulet_crit', name: '会心护符', description: '提升暴击率', slot: 'accessory', icon: '📿', rarity: 'rare', statBonus: { crit: 10, critDmg: 0.2 }, maxEnhance: 12, enhanceStatScale: 0.1, price: 400 },
  pendant_himmel: { id: 'pendant_himmel', name: '勇者的吊坠', description: '全属性提升', slot: 'accessory', icon: '✨', rarity: 'legendary', statBonus: { maxHp: 20, atk: 5, mag: 5, def: 5, mdf: 5, spd: 3 }, maxEnhance: 15, enhanceStatScale: 0.15, price: 2000 },
};

// ===== 强化消耗 =====

function getEnhanceCost(currentLevel: number, rarity: EquipRarity): number {
  const baseCost: Record<EquipRarity, number> = {
    common: 200,
    rare: 500,
    epic: 1000,
    legendary: 2000,
  };
  return Math.round(baseCost[rarity] * Math.pow(1.3, currentLevel));
}

// 强化成功率（高等级逐渐降低）
function getEnhanceSuccessRate(currentLevel: number): number {
  if (currentLevel < 5) return 100;
  if (currentLevel < 10) return 90 - (currentLevel - 5) * 5;
  if (currentLevel < 13) return 60 - (currentLevel - 10) * 10;
  return Math.max(10, 30 - (currentLevel - 13) * 10);
}

// ===== 随机副属性池 =====

const SUB_STAT_POOL: { stat: string; min: number; max: number }[] = [
  { stat: 'atk', min: 1, max: 8 },
  { stat: 'mag', min: 1, max: 8 },
  { stat: 'def', min: 1, max: 6 },
  { stat: 'mdf', min: 1, max: 6 },
  { stat: 'maxHp', min: 5, max: 30 },
  { stat: 'maxMp', min: 2, max: 10 },
  { stat: 'spd', min: 1, max: 3 },
  { stat: 'crit', min: 1, max: 5 },
];

// ===== EquipmentSystem =====

class EquipmentSystemClass {
  private _nextInstanceId = 1;

  // ===== 模板查询 =====

  getTemplate(equipId: string): EquipmentTemplate | undefined {
    return EQUIPMENT_TEMPLATES[equipId];
  }

  getAllTemplates(): EquipmentTemplate[] {
    return Object.values(EQUIPMENT_TEMPLATES);
  }

  // ===== 实例管理 =====

  // 创建装备实例（掉落/购买时调用）
  createInstance(equipId: string, subStatCount: number = 0): SaveEquipmentInstance | null {
    const template = EQUIPMENT_TEMPLATES[equipId];
    if (!template) return null;

    const save = SaveManager.data;
    if (!save) return null;

    const instanceId = `eq_${Date.now()}_${this._nextInstanceId++}`;

    // 生成随机副属性
    const subStats: { stat: string; value: number }[] = [];
    const usedStats = new Set(Object.keys(template.statBonus));
    const available = SUB_STAT_POOL.filter(s => !usedStats.has(s.stat));

    for (let i = 0; i < subStatCount && available.length > 0; i++) {
      const idx = Math.floor(Math.random() * available.length);
      const pool = available.splice(idx, 1)[0];
      const value = pool.min + Math.floor(Math.random() * (pool.max - pool.min + 1));
      subStats.push({ stat: pool.stat, value });
    }

    const instance: SaveEquipmentInstance = {
      instanceId,
      equipId,
      enhanceLevel: 0,
      subStats,
      equippedBy: null,
    };

    save.equipmentInstances.push(instance);
    return instance;
  }

  // 获取装备实例
  getInstance(instanceId: string): SaveEquipmentInstance | undefined {
    return SaveManager.data?.equipmentInstances.find(e => e.instanceId === instanceId);
  }

  // 获取角色已装备的装备实例
  getEquippedInstance(charId: string, slot: EquipSlot): SaveEquipmentInstance | undefined {
    const charState = SaveManager.data?.characters.find(c => c.id === charId);
    if (!charState) return undefined;
    const instanceId = charState.equipment[slot];
    if (!instanceId) return undefined;
    return this.getInstance(instanceId);
  }

  // 获取背包中未装备的装备列表
  getUnequippedInstances(): SaveEquipmentInstance[] {
    return SaveManager.data?.equipmentInstances.filter(e => e.equippedBy === null) ?? [];
  }

  // 获取指定槽位可用的装备（未装备 + 角色限制匹配）
  getAvailableForSlot(charId: string, slot: EquipSlot): SaveEquipmentInstance[] {
    return this.getUnequippedInstances().filter(inst => {
      const template = EQUIPMENT_TEMPLATES[inst.equipId];
      if (!template) return false;
      if (template.slot !== slot) return false;
      if (template.restrictTo && !template.restrictTo.includes(charId)) return false;
      return true;
    });
  }

  // ===== 装备/卸下 =====

  equip(charId: string, instanceId: string): boolean {
    const save = SaveManager.data;
    if (!save) return false;

    const instance = this.getInstance(instanceId);
    if (!instance) return false;

    const template = EQUIPMENT_TEMPLATES[instance.equipId];
    if (!template) return false;

    // 检查角色限制
    if (template.restrictTo && !template.restrictTo.includes(charId)) return false;

    const charState = save.characters.find(c => c.id === charId);
    if (!charState) return false;

    // 卸下旧装备
    const oldInstanceId = charState.equipment[template.slot];
    if (oldInstanceId) {
      const oldInst = this.getInstance(oldInstanceId);
      if (oldInst) oldInst.equippedBy = null;
    }

    // 如果此装备正被别人穿，先卸下
    if (instance.equippedBy) {
      const otherChar = save.characters.find(c => c.id === instance.equippedBy);
      if (otherChar) {
        for (const slot of ['weapon', 'armor', 'accessory'] as EquipSlot[]) {
          if (otherChar.equipment[slot] === instanceId) {
            otherChar.equipment[slot] = undefined;
          }
        }
      }
    }

    // 装备
    charState.equipment[template.slot] = instanceId;
    instance.equippedBy = charId;

    return true;
  }

  unequip(charId: string, slot: EquipSlot): boolean {
    const save = SaveManager.data;
    if (!save) return false;

    const charState = save.characters.find(c => c.id === charId);
    if (!charState) return false;

    const instanceId = charState.equipment[slot];
    if (!instanceId) return false;

    const instance = this.getInstance(instanceId);
    if (instance) instance.equippedBy = null;

    charState.equipment[slot] = undefined;
    return true;
  }

  // ===== 强化 =====

  getEnhanceCost(instanceId: string): { gold: number; successRate: number } | null {
    const instance = this.getInstance(instanceId);
    if (!instance) return null;

    const template = EQUIPMENT_TEMPLATES[instance.equipId];
    if (!template) return null;

    if (instance.enhanceLevel >= template.maxEnhance) return null;

    return {
      gold: getEnhanceCost(instance.enhanceLevel, template.rarity),
      successRate: getEnhanceSuccessRate(instance.enhanceLevel),
    };
  }

  enhance(instanceId: string): 'success' | 'fail' | 'max' | 'no_gold' | 'not_found' {
    const instance = this.getInstance(instanceId);
    if (!instance) return 'not_found';

    const template = EQUIPMENT_TEMPLATES[instance.equipId];
    if (!template) return 'not_found';

    if (instance.enhanceLevel >= template.maxEnhance) return 'max';

    const cost = getEnhanceCost(instance.enhanceLevel, template.rarity);
    const save = SaveManager.data;
    if (!save || save.currencies.gold < cost) return 'no_gold';

    // 扣除金币
    save.currencies.gold -= cost;
    save.stats.totalGoldSpent += cost;

    // 判定成功率
    const rate = getEnhanceSuccessRate(instance.enhanceLevel);
    if (Math.random() * 100 < rate) {
      instance.enhanceLevel++;

      // 每 +3 级追加一条随机副属性（或强化已有副属性）
      if (instance.enhanceLevel % 3 === 0) {
        this._addOrBoostSubStat(instance, template);
      }

      return 'success';
    }

    return 'fail';
  }

  private _addOrBoostSubStat(instance: SaveEquipmentInstance, template: EquipmentTemplate): void {
    if (instance.subStats.length < 4) {
      // 新增副属性
      const usedStats = new Set([
        ...Object.keys(template.statBonus),
        ...instance.subStats.map(s => s.stat),
      ]);
      const available = SUB_STAT_POOL.filter(s => !usedStats.has(s.stat));
      if (available.length > 0) {
        const pool = available[Math.floor(Math.random() * available.length)];
        const value = pool.min + Math.floor(Math.random() * (pool.max - pool.min + 1));
        instance.subStats.push({ stat: pool.stat, value });
        return;
      }
    }

    // 强化已有副属性
    if (instance.subStats.length > 0) {
      const idx = Math.floor(Math.random() * instance.subStats.length);
      const pool = SUB_STAT_POOL.find(s => s.stat === instance.subStats[idx].stat);
      if (pool) {
        const boost = pool.min + Math.floor(Math.random() * (pool.max - pool.min + 1));
        instance.subStats[idx].value += boost;
      }
    }
  }

  // ===== 属性计算 =====

  // 获取装备实例的总属性加成（基础 + 强化 + 副属性）
  getInstanceStats(instanceId: string): Partial<Stats> {
    const instance = this.getInstance(instanceId);
    if (!instance) return {};

    const template = EQUIPMENT_TEMPLATES[instance.equipId];
    if (!template) return {};

    const result: Record<string, number> = {};

    // 基础属性 × (1 + 强化等级 × 强化倍率)
    const enhanceMult = 1 + instance.enhanceLevel * template.enhanceStatScale;
    for (const [stat, val] of Object.entries(template.statBonus)) {
      result[stat] = Math.round((val as number) * enhanceMult);
    }

    // 副属性
    for (const sub of instance.subStats) {
      result[sub.stat] = (result[sub.stat] ?? 0) + sub.value;
    }

    return result as Partial<Stats>;
  }

  // 获取角色所有装备的总属性加成
  getCharacterEquipStats(charId: string): Partial<Stats> {
    const save = SaveManager.data;
    if (!save) return {};

    const charState = save.characters.find(c => c.id === charId);
    if (!charState) return {};

    const total: Record<string, number> = {};

    for (const slot of ['weapon', 'armor', 'accessory'] as EquipSlot[]) {
      const instId = charState.equipment[slot];
      if (!instId) continue;
      const stats = this.getInstanceStats(instId);
      for (const [stat, val] of Object.entries(stats)) {
        total[stat] = (total[stat] ?? 0) + (val as number);
      }
    }

    return total as Partial<Stats>;
  }

  // ===== 分解 =====

  dismantle(instanceId: string): { gold: number; materials: { id: string; count: number }[] } | null {
    const save = SaveManager.data;
    if (!save) return null;

    const instance = this.getInstance(instanceId);
    if (!instance) return null;
    if (instance.equippedBy) return null; // 不能分解穿着的

    const template = EQUIPMENT_TEMPLATES[instance.equipId];
    if (!template) return null;

    // 计算回收金币（30% 原价 + 50% 强化投入）
    let goldReturn = Math.round(template.price * 0.3);
    for (let i = 0; i < instance.enhanceLevel; i++) {
      goldReturn += Math.round(getEnhanceCost(i, template.rarity) * 0.5);
    }

    // 回收材料
    const materials: { id: string; count: number }[] = [];
    if (template.rarity === 'rare' || template.rarity === 'epic' || template.rarity === 'legendary') {
      materials.push({ id: 'equip_shard', count: instance.enhanceLevel + 1 });
    }

    // 发放金币
    save.currencies.gold += goldReturn;

    // 删除实例
    save.equipmentInstances = save.equipmentInstances.filter(e => e.instanceId !== instanceId);

    return { gold: goldReturn, materials };
  }
}

// 导出单例
export const EquipmentSystem = new EquipmentSystemClass();
