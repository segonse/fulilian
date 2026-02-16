// 全局类型定义

// ===== 属性克制系统 =====
export type ElementType =
  | "fire"
  | "ice"
  | "thunder"
  | "light"
  | "dark"
  | "none";

// 克制关系表：key 克制 value 列表中的属性
export const ELEMENT_ADVANTAGE: Record<ElementType, ElementType[]> = {
  fire: ["ice"],
  ice: ["thunder"],
  thunder: ["fire"],
  light: ["dark"],
  dark: ["light"],
  none: [],
};

// 克制倍率
export const ELEMENT_BONUS = 1.5;
export const ELEMENT_RESIST = 0.7;

// ===== 属性相关 =====
export interface Stats {
  maxHp: number;
  maxMp: number;
  atk: number;
  mag: number;
  def: number;
  mdf: number;
  spd: number;
  crit: number; // 暴击率 0-100
  critDmg: number; // 暴击伤害倍率，如 1.5 = 150%
}

// ===== 状态异常 =====
export type StatusEffectType = "poison" | "burn" | "stun" | "silence" | "bleed";

export interface StatusEffectDef {
  type: StatusEffectType;
  chance: number; // 触发概率 0-100
  duration: number; // 持续回合数
  power?: number; // DOT 伤害系数（毒/烧/流血用）
}

// 运行时状态异常实例
export interface ActiveStatusEffect {
  type: StatusEffectType;
  duration: number;
  power: number;
  source: string;
}

// 状态异常描述
export const STATUS_EFFECT_INFO: Record<
  StatusEffectType,
  { name: string; icon: string; color: number }
> = {
  poison: { name: "中毒", icon: "☠️", color: 0x22c55e },
  burn: { name: "灼烧", icon: "🔥", color: 0xf97316 },
  stun: { name: "眩晕", icon: "💫", color: 0xfbbf24 },
  silence: { name: "沉默", icon: "🔇", color: 0x8b5cf6 },
  bleed: { name: "流血", icon: "🩸", color: 0xef4444 },
};

// ===== 被动技能 =====
export type PassiveTrigger =
  | "battle_start" // 战斗开始时
  | "turn_start" // 自身回合开始时
  | "on_attack" // 攻击时
  | "on_hit" // 被击时
  | "hp_below_30" // 生命低于30%时
  | "on_kill" // 击杀时
  | "on_ally_death"; // 友方死亡时

export interface PassiveSkillDef {
  id: string;
  name: string;
  description: string;
  trigger: PassiveTrigger;
  // 效果：可以是属性提升、回复、或特殊效果
  effect: {
    type: "stat_boost" | "heal" | "energy_gain" | "damage_bonus" | "shield";
    stat?: string;
    value: number; // 倍率或固定值
    duration?: number; // buff 持续回合
    target?: "self" | "all_allies";
  };
}

// ===== 技能相关 =====
export type SkillType = "physical" | "magical";
export type SkillTarget = "single" | "all" | "self" | "ally_all";
export type SkillEffect = "damage" | "heal" | "buff" | "debuff";

export interface BuffDef {
  stat: keyof Pick<Stats, "atk" | "mag" | "def" | "mdf">;
  multiplier: number;
  duration: number;
}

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
  element?: ElementType; // 技能属性
  statusEffect?: StatusEffectDef; // 附加状态异常
  energyCost?: number; // 必杀技消耗能量（不填 = 普通技能用 MP）
  isUltimate?: boolean; // 是否必杀技
}

// ===== 角色相关 =====
export interface CharacterDef {
  id: string;
  name: string;
  nameEn: string;
  role: string;
  description: string;
  baseStats: Stats;
  skills: string[];
  ultimateSkill?: string; // 必杀技 ID
  passive?: PassiveSkillDef; // 被动技能
  element: ElementType; // 角色属性
  // 视觉配置
  visual: CharacterVisual;
}

export interface CharacterVisual {
  // 角色主色调（用于生成占位精灵和特效）
  primaryColor: number;
  secondaryColor: number;
  // 精灵图路径（有实际资源时使用）
  spriteSheet?: string;
  // 角色图标 emoji（占位用）
  icon: string;
  // 角色尺寸
  width: number;
  height: number;
}

// ===== 敌人相关 =====
export type AIType = "random" | "smart";

export interface EnemyDef {
  id: string;
  name: string;
  stats: Stats;
  skills: string[];
  ai: AIType;
  isBoss?: boolean;
  element: ElementType; // 敌人属性
  passive?: PassiveSkillDef; // Boss 被动技能
  ultimateSkill?: string; // Boss 必杀技
  visual: CharacterVisual;
}

export interface EnemyGroupDef {
  id: string;
  name: string;
  enemies: EnemyDef[];
  // 战斗背景
  background: string;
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
  // 能量系统（必杀技用）
  energy: number;
  maxEnergy: number;
  // 基础属性（用于 buff 还原）
  baseAtk: number;
  baseMag: number;
  baseDef: number;
  baseMdf: number;
  // 状态
  buffs: ActiveBuff[];
  statusEffects: ActiveStatusEffect[];
  isDefending: boolean;
  isDead: boolean;
}

export interface ActiveBuff {
  stat: string;
  multiplier: number;
  duration: number;
  source: string;
}

// ===== 战斗行动 =====
export type ActionType = "attack" | "skill" | "defend" | "ultimate";

export interface BattleAction {
  type: ActionType;
  skillId?: string;
  targetId?: string;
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
  | "ultimateCutIn";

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
  isCritical?: boolean; // 是否暴击
  elementAdvantage?: "super" | "resist" | "normal"; // 属性克制
  statusApplied?: StatusEffectType; // 附加了什么状态
}

// ===== 场景系统 =====
export interface Scene {
  name: string;
  init(): Promise<void>;
  update(delta: number): void;
  destroy(): void;
}

// ===== 角色动画配置 =====
export interface CharacterAnimConfig {
  // 待机动画
  idle: SpriteAnimDef;
  // 攻击动画
  attack: SpriteAnimDef;
  // 受击动画
  hurt: SpriteAnimDef;
  // 施法动画
  cast: SpriteAnimDef;
  // 死亡动画
  death: SpriteAnimDef;
  // 防御动画
  defend: SpriteAnimDef;
  // 胜利动画
  victory?: SpriteAnimDef;
}

export interface SpriteAnimDef {
  // 帧序列（如有精灵图）
  frames?: string[];
  // 动画时长 (ms)
  duration: number;
  // 是否循环
  loop: boolean;
  // 位移偏移
  offsetX?: number;
  offsetY?: number;
  // 缩放变化
  scaleX?: number;
  scaleY?: number;
  // 透明度变化
  alpha?: number;
  // 旋转 (弧度)
  rotation?: number;
}

// ===== 技能特效配置 =====
export interface SkillEffectConfig {
  // 施法者动画类型
  casterAnim: "attack" | "cast";
  // 特效颜色
  color: number;
  // 粒子数量
  particleCount: number;
  // 光束效果
  hasBeam: boolean;
  beamColor?: number;
  beamWidth?: number;
  // 屏幕震动强度
  screenShake: number;
  // 是否全屏闪光
  screenFlash: boolean;
  screenFlashColor?: number;
  // 特效持续时间
  effectDuration: number;
  // 击中特效类型
  hitEffect: "burst" | "slash" | "explode" | "none";
}
