// 全局类型定义 — 生产级扩展版
// 此文件将最终替换 types.ts

// ===== 基础枚举 =====

export type ElementType =
  | "fire"
  | "ice"
  | "thunder"
  | "light"
  | "dark"
  | "none";
export type Rarity = "R" | "SR" | "SSR";
export type RoleType = "attacker" | "mage" | "tank" | "healer" | "support";
export type EquipSlot = "weapon" | "armor" | "accessory";
export type ItemType = "consumable" | "material" | "key" | "awakening";
export type AIType = "random" | "smart" | "defensive" | "aggressive" | "boss";
export type SkillType = "physical" | "magical";
export type SkillTarget =
  | "single"
  | "all"
  | "self"
  | "ally_single"
  | "ally_all"
  | "random_enemy";
export type SkillEffect = "damage" | "heal" | "buff" | "debuff" | "shield";
export type StatusEffectType =
  | "poison"
  | "burn"
  | "stun"
  | "silence"
  | "bleed"
  | "freeze"
  | "sleep";
export type FormationRow = "front" | "back";

// ===== 属性克制 =====

export const ELEMENT_ADVANTAGE: Record<ElementType, ElementType[]> = {
  fire: ["ice"],
  ice: ["thunder"],
  thunder: ["fire"],
  light: ["dark"],
  dark: ["light"],
  none: [],
};

export const ELEMENT_BONUS = 1.5;
export const ELEMENT_RESIST = 0.7;

// ===== 属性 =====

export interface Stats {
  maxHp: number;
  maxMp: number;
  atk: number;
  mag: number;
  def: number;
  mdf: number;
  spd: number;
  crit: number;
  critDmg: number;
}

// ===== 状态异常 =====

export interface StatusEffectDef {
  type: StatusEffectType;
  chance: number;
  duration: number;
  power?: number;
}

export interface ActiveStatusEffect {
  type: StatusEffectType;
  duration: number;
  power: number;
  source: string;
}

export const STATUS_EFFECT_INFO: Record<
  StatusEffectType,
  { name: string; icon: string; color: number }
> = {
  poison: { name: "中毒", icon: "☠️", color: 0x22c55e },
  burn: { name: "灼烧", icon: "🔥", color: 0xf97316 },
  stun: { name: "眩晕", icon: "💫", color: 0xfbbf24 },
  silence: { name: "沉默", icon: "🔇", color: 0x8b5cf6 },
  bleed: { name: "流血", icon: "🩸", color: 0xef4444 },
  freeze: { name: "冻结", icon: "🧊", color: 0x60a5fa },
  sleep: { name: "睡眠", icon: "💤", color: 0x94a3b8 },
};

// ===== 被动技能 =====

export type PassiveTrigger =
  | "battle_start"
  | "turn_start"
  | "on_attack"
  | "on_hit"
  | "hp_below_30"
  | "on_kill"
  | "on_ally_death"
  | "on_heal"
  | "on_crit";

export interface PassiveSkillDef {
  id: string;
  name: string;
  description: string;
  trigger: PassiveTrigger;
  effect: {
    type:
      | "stat_boost"
      | "heal"
      | "energy_gain"
      | "damage_bonus"
      | "shield"
      | "cleanse";
    stat?: string;
    value: number;
    duration?: number;
    target?: "self" | "all_allies";
  };
}

// ===== Buff 定义 =====

export interface BuffDef {
  stat: keyof Pick<Stats, "atk" | "mag" | "def" | "mdf" | "spd">;
  multiplier: number;
  duration: number;
}

export interface ActiveBuff {
  stat: string;
  multiplier: number;
  duration: number;
  source: string;
}

// ===== 技能 =====

export interface SkillDef {
  id: string;
  name: string;
  description: string;
  type: SkillType;
  target: SkillTarget;
  effect: SkillEffect;
  power: number;
  mpCost: number;
  hits?: number;
  buff?: BuffDef;
  element?: ElementType;
  statusEffect?: StatusEffectDef;
  energyCost?: number;
  isUltimate?: boolean;
  // 技能等级系统（生产级扩展）
  levelScaling?: {
    powerPerLevel: number; // 每级增加的倍率
    mpCostReduction: number; // 每级降低的 MP 消耗
    maxLevel: number;
  };
}

// ===== 技能特效 =====

export interface SkillEffectConfig {
  casterAnim: "attack" | "cast";
  color: number;
  particleCount: number;
  hasBeam: boolean;
  beamColor?: number;
  beamWidth?: number;
  screenShake: number;
  screenFlash: boolean;
  screenFlashColor?: number;
  effectDuration: number;
  hitEffect: "burst" | "slash" | "explode" | "none";
}

// ===== 角色动画 =====

export interface SpriteAnimDef {
  frames?: string[];
  duration: number;
  loop: boolean;
  offsetX?: number;
  offsetY?: number;
  scaleX?: number;
  scaleY?: number;
  alpha?: number;
  rotation?: number;
}

export interface CharacterAnimConfig {
  idle: SpriteAnimDef;
  attack: SpriteAnimDef;
  hurt: SpriteAnimDef;
  cast: SpriteAnimDef;
  death: SpriteAnimDef;
  defend: SpriteAnimDef;
  victory?: SpriteAnimDef;
}

// ===== 角色视觉 =====

export interface CharacterVisual {
  primaryColor: number;
  secondaryColor: number;
  spriteSheet?: string;
  icon: string;
  width: number;
  height: number;
}

// ===== 角色定义（生产级扩展） =====

export interface CharacterDef {
  id: string;
  name: string;
  nameEn: string;
  rarity: Rarity;
  role: RoleType;
  description: string;
  element: ElementType;
  baseStats: Stats;
  // 每级属性成长（百分比）
  growthRates: Partial<Stats>;
  skills: string[];
  ultimateSkill?: string;
  passive?: PassiveSkillDef;
  // 觉醒系统（1-6★）
  maxAwakening: number;
  // 好感度奖励
  affinityBonuses?: {
    level: number;
    reward: { type: "stat" | "skill" | "story"; value: string };
  }[];
  visual: CharacterVisual;
  animConfig?: CharacterAnimConfig;
}

// ===== 敌人 =====

export interface EnemyDef {
  id: string;
  name: string;
  stats: Stats;
  skills: string[];
  ai: AIType;
  isBoss?: boolean;
  element: ElementType;
  passive?: PassiveSkillDef;
  ultimateSkill?: string;
  visual: CharacterVisual;
  animConfig?: CharacterAnimConfig;
}

export interface EnemyGroupDef {
  id: string;
  name: string;
  enemies: EnemyDef[];
  background: string;
}

// ===== 装备（生产级扩展） =====

export type EquipRarity = "common" | "rare" | "epic" | "legendary";

export interface EquipmentDef {
  id: string;
  name: string;
  description: string;
  slot: EquipSlot;
  icon: string;
  rarity: EquipRarity;
  statBonus: Partial<Stats>;
  element?: ElementType;
  price: number;
  restrictTo?: string[];
  // 生产级扩展
  maxEnhance: number; // 最大强化等级 (+0~+15)
  enhanceStatScale: number; // 每级强化属性倍率
  setId?: string; // 套装 ID
}

// ===== 套装效果 =====

export interface EquipSetDef {
  id: string;
  name: string;
  pieces: string[]; // 属于该套装的装备 ID
  bonuses: {
    count: number; // 需要穿戴的件数
    effect: Partial<Stats>; // 属性加成
    special?: string; // 特殊效果描述
  }[];
}

// ===== 道具 =====

export interface ItemDef {
  id: string;
  name: string;
  description: string;
  type: ItemType;
  icon: string;
  rarity: "common" | "rare" | "epic";
  effect?: {
    type: "heal_hp" | "heal_mp" | "revive" | "buff_atk" | "buff_def" | "awaken";
    value: number;
    duration?: number;
  };
  price: number;
  sellPrice?: number;
  usableInBattle?: boolean;
  maxStack: number;
}

// ===== 掉落表 =====

export interface DropItem {
  itemId: string;
  chance: number;
  minCount: number;
  maxCount: number;
}

// ===== 关卡/章节 =====

export interface StageDef {
  id: string;
  name: string;
  chapter: number;
  stageIndex: number;
  description: string;
  difficulty: "normal" | "hard" | "nightmare";
  enemyGroupId: string;
  staminaCost: number;
  recommendedLevel: number;
  rewards: {
    exp: number;
    gold: number;
    drops: DropItem[];
  };
  // 首次通关奖励
  firstClearRewards?: {
    diamonds?: number;
    itemId?: string;
    itemCount?: number;
  };
  // 前置关卡（需要先通过才能解锁）
  prerequisite?: string;
  // 关卡对话（战前/战后）
  dialogueBefore?: string; // 对话脚本 ID
  dialogueAfter?: string;
}

export interface ChapterDef {
  id: string;
  name: string;
  description: string;
  stages: string[]; // 关卡 ID 列表
  unlockCondition?: string; // 解锁条件描述
}

// ===== 抽卡池 =====

export interface GachaPoolDef {
  id: string;
  name: string;
  description: string;
  type: "standard" | "limited" | "event";
  // 稀有度概率
  rates: {
    R: number; // 例如 80
    SR: number; // 例如 17
    SSR: number; // 例如 3
  };
  // UP 角色（提升出率）
  upCharacters?: {
    charId: string;
    rateUp: number; // 在同稀有度中的占比
  }[];
  // 保底机制
  pity: {
    softPityStart: number; // 软保底开始（提升概率）
    hardPity: number; // 硬保底（必出）
    guaranteedUp: boolean; // 硬保底是否保证 UP 角色
  };
  // 单次抽卡消耗
  costPerPull: { currency: string; amount: number };
  // 十连优惠
  tenPullDiscount?: { currency: string; amount: number };
}

// ===== 任务 =====

export type QuestType = "daily" | "weekly" | "achievement" | "story";
export type QuestConditionType =
  | "clear_stage"
  | "win_battles"
  | "level_character"
  | "equip_item"
  | "spend_gold"
  | "gacha_pull"
  | "enhance_equipment";

export interface QuestDef {
  id: string;
  name: string;
  description: string;
  type: QuestType;
  conditions: {
    type: QuestConditionType;
    target?: string; // 目标 ID（如关卡 ID、角色 ID）
    count: number; // 需要达成的次数
  }[];
  rewards: {
    gold?: number;
    diamonds?: number;
    items?: { itemId: string; count: number }[];
    exp?: number;
  };
}

// ===== 对话脚本 =====

export interface DialogueChoice {
  text: string;
  nextDialogueId?: string; // 跳转到另一个对话脚本
  affinity?: { charId: string; amount: number }; // 好感度变化
}

export interface DialogueLine {
  speaker: string; // 说话者名字（空字符串 = 旁白）
  speakerId?: string; // 角色 ID（用于加载立绘）
  text: string;
  emotion?: string; // 表情标签
  speakerPosition?: "left" | "center" | "right";
  effect?: "shake" | "flash" | "fadeIn" | "fadeOut"; // 画面特效
  choices?: DialogueChoice[]; // 选项分支
  bgm?: string; // 切换 BGM
}

export interface DialogueScript {
  id: string;
  background?: string; // 对话背景
  lines: DialogueLine[];
}

// ===== 战斗运行时 =====

export interface BattleUnit {
  id: string;
  name: string;
  isEnemy: boolean;
  isBoss: boolean;
  skills: string[];
  ultimateSkill: string | null;
  passive: PassiveSkillDef | null;
  ai: AIType | null;
  visual: CharacterVisual;
  element: ElementType;
  formation: FormationRow;
  // 当前属性
  hp: number;
  mp: number;
  maxHp: number;
  maxMp: number;
  atk: number;
  mag: number;
  def: number;
  mdf: number;
  spd: number;
  crit: number;
  critDmg: number;
  // 能量
  energy: number;
  maxEnergy: number;
  // 基础属性
  baseAtk: number;
  baseMag: number;
  baseDef: number;
  baseMdf: number;
  // 状态
  buffs: ActiveBuff[];
  statusEffects: ActiveStatusEffect[];
  isDefending: boolean;
  isDead: boolean;
  // 护盾
  shield: number;
}

// ===== 战斗行动 =====

export type ActionType = "attack" | "skill" | "defend" | "ultimate" | "item";

export interface BattleAction {
  type: ActionType;
  skillId?: string;
  targetId?: string;
  itemId?: string;
}

// ===== 动画事件 =====

export type AnimationEventType =
  | "physicalAttack"
  | "magicalAttack"
  | "physicalSkill"
  | "magicalSkill"
  | "aoeAttack"
  | "buff"
  | "debuff"
  | "heal"
  | "defend"
  | "death"
  | "ultimateCutIn"
  | "shieldBreak";

export interface AnimationEventData {
  attacker?: BattleUnit;
  target?: BattleUnit;
  targets?: BattleUnit[];
  damage?: number;
  damages?: number[];
  skill?: SkillDef;
  isPhysical?: boolean;
  isPositive?: boolean;
  statName?: string;
  healAmount?: number;
  caster?: BattleUnit;
  isCritical?: boolean;
  elementAdvantage?: "super" | "resist" | "normal";
  statusApplied?: StatusEffectType;
  shieldAmount?: number;
}

// ===== 场景系统 =====

export interface Scene {
  name: string;
  init(): Promise<void>;
  update(delta: number): void;
  destroy(): void;
  // 生命周期扩展
  onPause?(): void;
  onResume?(): void;
}

// ===== 货币 =====

export type CurrencyType = "gold" | "diamond" | "friendship" | "stamina";

export interface CurrencyDef {
  id: CurrencyType;
  name: string;
  icon: string;
  maxAmount: number;
  // 体力回复（仅 stamina 用）
  regenRate?: number; // 每分钟回复量
  regenMax?: number; // 自然回复上限
}
