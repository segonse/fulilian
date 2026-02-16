// 独立伤害计算模块 — 纯函数，无副作用
import {
  ELEMENT_ADVANTAGE,
  ELEMENT_BONUS,
  ELEMENT_RESIST,
} from '../data/types.new';
import type { BattleUnit, SkillDef, ElementType } from '../data/types.new';

// ===== 伤害计算结果 =====

export interface DamageResult {
  rawDamage: number;
  finalDamage: number;
  isCritical: boolean;
  elementAdvantage: 'super' | 'resist' | 'normal';
  shieldAbsorbed: number;
  overkill: number;
}

// ===== 伤害计算 =====

export function calculateDamage(
  attacker: BattleUnit,
  target: BattleUnit,
  power: number,
  isPhysical: boolean,
  element: ElementType,
): DamageResult {
  const atkStat = isPhysical ? attacker.atk : attacker.mag;
  const defStat = isPhysical ? target.def : target.mdf;

  // 基础伤害 = 攻击 × 倍率 - 防御 × 0.5
  let damage = Math.max(1, Math.round(atkStat * power - defStat * 0.5));

  // 属性克制
  let elementAdvantage: 'super' | 'resist' | 'normal' = 'normal';
  if (element !== 'none' && target.element !== 'none') {
    if (ELEMENT_ADVANTAGE[element]?.includes(target.element)) {
      damage = Math.round(damage * ELEMENT_BONUS);
      elementAdvantage = 'super';
    } else if (ELEMENT_ADVANTAGE[target.element]?.includes(element)) {
      damage = Math.round(damage * ELEMENT_RESIST);
      elementAdvantage = 'resist';
    }
  }

  // 暴击
  const isCritical = Math.random() * 100 < attacker.crit;
  if (isCritical) {
    damage = Math.round(damage * attacker.critDmg);
  }

  // 防御姿态减伤
  if (target.isDefending) {
    damage = Math.round(damage * 0.5);
  }

  // 阵型修正
  // （前排防御加成已在 BattleEngine 创建 BattleUnit 时计入）

  // 护盾吸收
  let shieldAbsorbed = 0;
  const finalDamage = Math.max(1, damage);

  if (target.shield > 0) {
    shieldAbsorbed = Math.min(target.shield, finalDamage);
  }

  const actualDamage = finalDamage - shieldAbsorbed;
  const overkill = Math.max(0, actualDamage - target.hp);

  return {
    rawDamage: damage,
    finalDamage: actualDamage,
    isCritical,
    elementAdvantage,
    shieldAbsorbed,
    overkill,
  };
}

// ===== 治疗计算 =====

export function calculateHeal(
  caster: BattleUnit,
  power: number,
): number {
  return Math.round(caster.mag * power);
}

// ===== 护盾计算 =====

export function calculateShield(
  caster: BattleUnit,
  power: number,
): number {
  return Math.round(caster.mag * power);
}

// ===== 预估伤害（UI 用） =====

export function estimateDamage(
  attacker: BattleUnit,
  target: BattleUnit,
  skill?: SkillDef,
): { min: number; max: number } {
  const isPhysical = skill
    ? skill.type === 'physical'
    : attacker.atk >= attacker.mag;
  const atkStat = isPhysical ? attacker.atk : attacker.mag;
  const defStat = isPhysical ? target.def : target.mdf;
  const power = skill ? skill.power : 1.0;
  const hits = skill?.hits || 1;
  const element = skill?.element || attacker.element;

  let base = Math.max(1, Math.round(atkStat * power - defStat * 0.5));

  let min = base;
  let max = base;

  // 属性克制范围
  if (element !== 'none' && target.element !== 'none') {
    if (ELEMENT_ADVANTAGE[element]?.includes(target.element)) {
      min = Math.round(min * ELEMENT_BONUS);
      max = Math.round(max * ELEMENT_BONUS);
    } else if (ELEMENT_ADVANTAGE[target.element]?.includes(element)) {
      min = Math.round(min * ELEMENT_RESIST);
      max = Math.round(max * ELEMENT_RESIST);
    }
  }

  // 暴击上限
  max = Math.round(max * attacker.critDmg);

  return { min: min * hits, max: max * hits };
}
