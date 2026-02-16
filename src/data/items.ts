// 装备与道具数据定义
import type { ElementType } from './types';

// ===== 装备类型 =====
export type EquipSlot = 'weapon' | 'armor' | 'accessory';

export interface EquipmentDef {
  id: string;
  name: string;
  description: string;
  slot: EquipSlot;
  icon: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  // 属性加成（直接加算）
  statBonus: Partial<{
    maxHp: number;
    maxMp: number;
    atk: number;
    mag: number;
    def: number;
    mdf: number;
    spd: number;
    crit: number;
    critDmg: number;
  }>;
  // 附加属性
  element?: ElementType;
  // 购买价格
  price: number;
  // 装备限制（角色 ID，留空表示所有角色可装备）
  restrictTo?: string[];
}

// ===== 消耗品 =====
export type ItemType = 'consumable' | 'material' | 'key';

export interface ItemDef {
  id: string;
  name: string;
  description: string;
  type: ItemType;
  icon: string;
  rarity: 'common' | 'rare' | 'epic';
  // 消耗品效果
  effect?: {
    type: 'heal_hp' | 'heal_mp' | 'revive' | 'buff_atk' | 'buff_def';
    value: number;       // 回复量或增益倍率
    duration?: number;   // buff 持续回合数
  };
  // 价格
  price: number;
  // 是否可在战斗中使用
  usableInBattle?: boolean;
  // 堆叠上限
  maxStack: number;
}

// ===== 装备数据 =====
export const EQUIPMENTS: Record<string, EquipmentDef> = {
  // --- 武器 ---
  staff_basic: {
    id: 'staff_basic',
    name: '学徒法杖',
    description: '普通的魔法杖，适合初学者使用',
    slot: 'weapon',
    icon: '🪄',
    rarity: 'common',
    statBonus: { mag: 5 },
    price: 100,
  },
  staff_zoltraak: {
    id: 'staff_zoltraak',
    name: 'Zoltraak 之杖',
    description: '为施放一般攻击魔法而特制的法杖',
    slot: 'weapon',
    icon: '🪄',
    rarity: 'rare',
    statBonus: { mag: 12, spd: 3 },
    element: 'ice',
    price: 500,
    restrictTo: ['frieren'],
  },
  staff_fern: {
    id: 'staff_fern',
    name: '费伦的魔杖',
    description: '芙莉蓮赠予费伦的魔杖，强化连续施法',
    slot: 'weapon',
    icon: '🪄',
    rarity: 'rare',
    statBonus: { mag: 10, crit: 5 },
    element: 'thunder',
    price: 500,
    restrictTo: ['fern'],
  },
  axe_iron: {
    id: 'axe_iron',
    name: '铁战斧',
    description: '结实的铁制战斧',
    slot: 'weapon',
    icon: '🪓',
    rarity: 'common',
    statBonus: { atk: 8 },
    price: 120,
    restrictTo: ['stark'],
  },
  axe_eisen: {
    id: 'axe_eisen',
    name: '艾泽尔的战斧',
    description: '传承自师父的战斧，蕴含强大的力量',
    slot: 'weapon',
    icon: '🪓',
    rarity: 'epic',
    statBonus: { atk: 20, def: 5, crit: 8 },
    element: 'fire',
    price: 1200,
    restrictTo: ['stark'],
  },

  // --- 防具 ---
  robe_basic: {
    id: 'robe_basic',
    name: '旅行法袍',
    description: '朴素但实用的旅行法袍',
    slot: 'armor',
    icon: '🧥',
    rarity: 'common',
    statBonus: { def: 3, mdf: 5 },
    price: 80,
  },
  armor_plate: {
    id: 'armor_plate',
    name: '板甲',
    description: '厚重的板甲，提供极高的物理防御',
    slot: 'armor',
    icon: '🛡️',
    rarity: 'rare',
    statBonus: { def: 15, maxHp: 30, spd: -3 },
    price: 600,
    restrictTo: ['stark'],
  },
  robe_mage: {
    id: 'robe_mage',
    name: '贤者之袍',
    description: '增强魔力和魔法防御的高等法袍',
    slot: 'armor',
    icon: '🧥',
    rarity: 'epic',
    statBonus: { mdf: 12, mag: 8, maxMp: 15 },
    price: 800,
  },

  // --- 饰品 ---
  ring_mana: {
    id: 'ring_mana',
    name: '魔力戒指',
    description: '增加魔力上限的戒指',
    slot: 'accessory',
    icon: '💍',
    rarity: 'common',
    statBonus: { maxMp: 10 },
    price: 150,
  },
  amulet_crit: {
    id: 'amulet_crit',
    name: '会心护符',
    description: '提升暴击率的神秘护符',
    slot: 'accessory',
    icon: '📿',
    rarity: 'rare',
    statBonus: { crit: 10, critDmg: 0.2 },
    price: 400,
  },
  pendant_himmel: {
    id: 'pendant_himmel',
    name: '勇者的吊坠',
    description: '曾属于勇者辛美尔的吊坠，全属性提升',
    slot: 'accessory',
    icon: '✨',
    rarity: 'legendary',
    statBonus: { maxHp: 20, atk: 5, mag: 5, def: 5, mdf: 5, spd: 3 },
    price: 2000,
  },
};

// ===== 道具数据 =====
export const ITEMS: Record<string, ItemDef> = {
  potion_hp: {
    id: 'potion_hp',
    name: '治愈药水',
    description: '恢复 50 HP',
    type: 'consumable',
    icon: '🧪',
    rarity: 'common',
    effect: { type: 'heal_hp', value: 50 },
    price: 30,
    usableInBattle: true,
    maxStack: 10,
  },
  potion_hp_large: {
    id: 'potion_hp_large',
    name: '大治愈药水',
    description: '恢复 150 HP',
    type: 'consumable',
    icon: '🧪',
    rarity: 'rare',
    effect: { type: 'heal_hp', value: 150 },
    price: 100,
    usableInBattle: true,
    maxStack: 5,
  },
  potion_mp: {
    id: 'potion_mp',
    name: '魔力药水',
    description: '恢复 30 MP',
    type: 'consumable',
    icon: '💧',
    rarity: 'common',
    effect: { type: 'heal_mp', value: 30 },
    price: 50,
    usableInBattle: true,
    maxStack: 10,
  },
  revive_herb: {
    id: 'revive_herb',
    name: '复苏草',
    description: '复活一名倒下的队友，恢复 30% HP',
    type: 'consumable',
    icon: '🌿',
    rarity: 'rare',
    effect: { type: 'revive', value: 0.3 },
    price: 200,
    usableInBattle: true,
    maxStack: 3,
  },
  atk_food: {
    id: 'atk_food',
    name: '力量料理',
    description: '提升攻击力 20%，持续 3 回合',
    type: 'consumable',
    icon: '🍖',
    rarity: 'common',
    effect: { type: 'buff_atk', value: 1.2, duration: 3 },
    price: 60,
    usableInBattle: true,
    maxStack: 5,
  },
  demon_shard: {
    id: 'demon_shard',
    name: '魔族碎片',
    description: '击败魔族后掉落的魔力结晶，可出售',
    type: 'material',
    icon: '💎',
    rarity: 'common',
    price: 25,
    maxStack: 99,
  },
};

// 战斗掉落配置
export interface DropItem {
  itemId: string;
  chance: number;  // 0-100
  minCount: number;
  maxCount: number;
}

export const BATTLE_DROPS: Record<string, DropItem[]> = {
  soldiers: [
    { itemId: 'demon_shard', chance: 80, minCount: 1, maxCount: 3 },
    { itemId: 'potion_hp', chance: 40, minCount: 1, maxCount: 1 },
  ],
  boss: [
    { itemId: 'demon_shard', chance: 100, minCount: 3, maxCount: 6 },
    { itemId: 'potion_hp_large', chance: 60, minCount: 1, maxCount: 2 },
    { itemId: 'amulet_crit', chance: 30, minCount: 1, maxCount: 1 },
    { itemId: 'pendant_himmel', chance: 10, minCount: 1, maxCount: 1 },
  ],
};

// 稀有度颜色映射
export const RARITY_COLOR: Record<string, string> = {
  common: '#94a3b8',
  rare: '#60a5fa',
  epic: '#a78bfa',
  legendary: '#fbbf24',
};
