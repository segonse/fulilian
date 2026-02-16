// AI 控制器 — 敌人行为策略模式
import type { BattleUnit, SkillDef, BattleAction, AIType } from '../data/types.new';

// ===== AI 决策接口 =====

export interface AIContext {
  self: BattleUnit;
  allies: BattleUnit[];       // 存活的同阵营单位
  enemies: BattleUnit[];      // 存活的敌方单位
  getSkill: (id: string) => SkillDef | undefined;
  roundNumber: number;
}

// ===== AI 策略 =====

export function decideAction(ctx: AIContext): BattleAction {
  switch (ctx.self.ai) {
    case 'smart':
      return smartAI(ctx);
    case 'defensive':
      return defensiveAI(ctx);
    case 'aggressive':
      return aggressiveAI(ctx);
    default:
      return randomAI(ctx);
  }
}

// ===== 随机 AI =====

function randomAI(ctx: AIContext): BattleAction {
  const { self, enemies } = ctx;

  // 检查必杀技
  if (self.ultimateSkill && self.energy >= 100) {
    const target = pickWeakest(enemies);
    return { type: 'ultimate', skillId: self.ultimateSkill, targetId: target.id };
  }

  // 随机选技能
  const usable = getUsableSkills(ctx);
  if (usable.length > 0) {
    const skill = usable[Math.floor(Math.random() * usable.length)];
    const target = pickRandomTarget(ctx, skill);
    return { type: 'skill', skillId: skill.id, targetId: target?.id };
  }

  // 普通攻击
  const target = enemies[Math.floor(Math.random() * enemies.length)];
  return { type: 'attack', targetId: target.id };
}

// ===== 智能 AI =====

function smartAI(ctx: AIContext): BattleAction {
  const { self, allies, enemies } = ctx;
  const hpRatio = self.hp / self.maxHp;
  const isSilenced = self.statusEffects.some(e => e.type === 'silence');

  // 必杀技优先
  if (!isSilenced && self.ultimateSkill && self.energy >= 100) {
    const ult = ctx.getSkill(self.ultimateSkill);
    if (ult) {
      const target = pickWeakest(enemies);
      return { type: 'ultimate', skillId: ult.id, targetId: target.id };
    }
  }

  // 沉默时只能普攻
  if (isSilenced) {
    const target = pickWeakest(enemies);
    return { type: 'attack', targetId: target.id };
  }

  // HP 低时优先治疗
  if (hpRatio < 0.3) {
    const healSkill = getUsableSkills(ctx).find(s => s.effect === 'heal');
    if (healSkill) {
      return { type: 'skill', skillId: healSkill.id, targetId: self.id };
    }
    // 没有治疗技能，防御
    return { type: 'defend' };
  }

  // 多目标时优先 AOE
  if (enemies.length >= 2 && Math.random() < 0.4) {
    const aoe = getUsableSkills(ctx).find(s => s.target === 'all');
    if (aoe) {
      return { type: 'skill', skillId: aoe.id, targetId: enemies[0].id };
    }
  }

  // 选择最高伤害技能打最弱目标
  const dmgSkills = getUsableSkills(ctx).filter(s => s.effect === 'damage');
  if (dmgSkills.length > 0) {
    const bestSkill = dmgSkills.reduce((a, b) => b.power > a.power ? b : a);
    const target = pickWeakest(enemies);
    return { type: 'skill', skillId: bestSkill.id, targetId: target.id };
  }

  // Buff 技能
  const buffSkill = getUsableSkills(ctx).find(s => s.effect === 'buff');
  if (buffSkill && Math.random() < 0.3) {
    return { type: 'skill', skillId: buffSkill.id, targetId: self.id };
  }

  // 普通攻击
  const target = pickWeakest(enemies);
  return { type: 'attack', targetId: target.id };
}

// ===== 防御型 AI =====

function defensiveAI(ctx: AIContext): BattleAction {
  const { self, enemies } = ctx;
  const hpRatio = self.hp / self.maxHp;

  // HP 低时防御
  if (hpRatio < 0.5 && Math.random() < 0.5) {
    return { type: 'defend' };
  }

  // 治疗优先
  const healSkill = getUsableSkills(ctx).find(s => s.effect === 'heal');
  if (healSkill && hpRatio < 0.7) {
    return { type: 'skill', skillId: healSkill.id, targetId: self.id };
  }

  // 其余同智能 AI
  return smartAI(ctx);
}

// ===== 攻击型 AI =====

function aggressiveAI(ctx: AIContext): BattleAction {
  const { self, enemies } = ctx;

  // 必杀技
  if (self.ultimateSkill && self.energy >= 100) {
    const target = pickWeakest(enemies);
    return { type: 'ultimate', skillId: self.ultimateSkill, targetId: target.id };
  }

  // 始终用最强技能
  const dmgSkills = getUsableSkills(ctx).filter(s => s.effect === 'damage');
  if (dmgSkills.length > 0) {
    const bestSkill = dmgSkills.reduce((a, b) => b.power > a.power ? b : a);
    const target = pickWeakest(enemies);
    return { type: 'skill', skillId: bestSkill.id, targetId: target.id };
  }

  // 普通攻击
  const target = pickWeakest(enemies);
  return { type: 'attack', targetId: target.id };
}

// ===== 辅助函数 =====

function getUsableSkills(ctx: AIContext): SkillDef[] {
  return ctx.self.skills
    .map(sid => ctx.getSkill(sid))
    .filter((s): s is SkillDef =>
      s !== undefined && !s.isUltimate && ctx.self.mp >= s.mpCost
    );
}

function pickWeakest(units: BattleUnit[]): BattleUnit {
  return units.reduce((a, b) => a.hp < b.hp ? a : b);
}

function pickRandomTarget(ctx: AIContext, skill: SkillDef): BattleUnit | undefined {
  if (skill.target === 'self') return ctx.self;
  if (skill.target === 'ally_all' || skill.target === 'ally_single') {
    return ctx.allies[Math.floor(Math.random() * ctx.allies.length)];
  }
  return ctx.enemies[Math.floor(Math.random() * ctx.enemies.length)];
}
