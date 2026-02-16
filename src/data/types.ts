// 全局类型定义

// ===== 属性相关 =====
export interface Stats {
  maxHp: number;
  maxMp: number;
  atk: number;
  mag: number;
  def: number;
  mdf: number;
  spd: number;
}

// ===== 技能相关 =====
export type SkillType = 'physical' | 'magical';
export type SkillTarget = 'single' | 'all' | 'self' | 'ally_all';
export type SkillEffect = 'damage' | 'heal' | 'buff' | 'debuff';

export interface BuffDef {
  stat: keyof Pick<Stats, 'atk' | 'mag' | 'def' | 'mdf'>;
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
export type AIType = 'random' | 'smart';

export interface EnemyDef {
  id: string;
  name: string;
  stats: Stats;
  skills: string[];
  ai: AIType;
  isBoss?: boolean;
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
  ai: AIType | null;
  visual: CharacterVisual;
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
  // 基础属性（用于 buff 还原）
  baseAtk: number;
  baseMag: number;
  baseDef: number;
  baseMdf: number;
  // 状态
  buffs: ActiveBuff[];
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
export type ActionType = 'attack' | 'skill' | 'defend';

export interface BattleAction {
  type: ActionType;
  skillId?: string;
  targetId?: string;
}

// ===== 动画事件 =====
export type AnimationEventType =
  | 'physicalAttack'
  | 'magicalAttack'
  | 'physicalSkill'
  | 'magicalSkill'
  | 'aoeAttack'
  | 'buff'
  | 'debuff'
  | 'heal'
  | 'defend'
  | 'death';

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
  casterAnim: 'attack' | 'cast';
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
  hitEffect: 'burst' | 'slash' | 'explode' | 'none';
}
