// AI 控制器 — 敌人行为策略模式
import type {
  BattleUnit,
  SkillDef,
  BattleAction,
  AIType,
} from "../data/types.new";
import { DataManager } from "../data/DataManager";

// ===== AI 决策接口 =====

export interface AIContext {
  self: BattleUnit;
  allies: BattleUnit[]; // 存活的同阵营单位
  enemies: BattleUnit[]; // 存活的敌方单位
  getSkill: (id: string) => SkillDef | undefined;
  roundNumber: number;
}

// ===== AI 策略 =====

export function decideAction(ctx: AIContext): BattleAction {
  switch (ctx.self.ai) {
    case "smart":
      return smartAI(ctx);
    case "defensive":
      return defensiveAI(ctx);
    case "aggressive":
      return aggressiveAI(ctx);
    case "boss":
      return bossAI(ctx);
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
    return {
      type: "ultimate",
      skillId: self.ultimateSkill,
      targetId: target.id,
    };
  }

  // 随机选技能
  const usable = getUsableSkills(ctx);
  if (usable.length > 0) {
    const skill = usable[Math.floor(Math.random() * usable.length)];
    const target = pickRandomTarget(ctx, skill);
    return { type: "skill", skillId: skill.id, targetId: target?.id };
  }

  // 普通攻击
  const target = enemies[Math.floor(Math.random() * enemies.length)];
  return { type: "attack", targetId: target.id };
}

// ===== 智能 AI =====

function smartAI(ctx: AIContext): BattleAction {
  const { self, allies, enemies } = ctx;
  const hpRatio = self.hp / self.maxHp;
  const isSilenced = self.statusEffects.some((e) => e.type === "silence");

  // 必杀技优先
  if (!isSilenced && self.ultimateSkill && self.energy >= 100) {
    const ult = ctx.getSkill(self.ultimateSkill);
    if (ult) {
      const target = pickWeakest(enemies);
      return { type: "ultimate", skillId: ult.id, targetId: target.id };
    }
  }

  // 沉默时只能普攻
  if (isSilenced) {
    const target = pickWeakest(enemies);
    return { type: "attack", targetId: target.id };
  }

  // HP 低时优先治疗
  if (hpRatio < 0.3) {
    const healSkill = getUsableSkills(ctx).find((s) => s.effect === "heal");
    if (healSkill) {
      return { type: "skill", skillId: healSkill.id, targetId: self.id };
    }
    // 没有治疗技能，防御
    return { type: "defend" };
  }

  // 多目标时优先 AOE
  if (enemies.length >= 2 && Math.random() < 0.4) {
    const aoe = getUsableSkills(ctx).find((s) => s.target === "all");
    if (aoe) {
      return { type: "skill", skillId: aoe.id, targetId: enemies[0].id };
    }
  }

  // 选择最高伤害技能打最弱目标
  const dmgSkills = getUsableSkills(ctx).filter((s) => s.effect === "damage");
  if (dmgSkills.length > 0) {
    const bestSkill = dmgSkills.reduce((a, b) => (b.power > a.power ? b : a));
    const target = pickWeakest(enemies);
    return { type: "skill", skillId: bestSkill.id, targetId: target.id };
  }

  // Buff 技能
  const buffSkill = getUsableSkills(ctx).find((s) => s.effect === "buff");
  if (buffSkill && Math.random() < 0.3) {
    return { type: "skill", skillId: buffSkill.id, targetId: self.id };
  }

  // 普通攻击
  const target = pickWeakest(enemies);
  return { type: "attack", targetId: target.id };
}

// ===== 防御型 AI =====

function defensiveAI(ctx: AIContext): BattleAction {
  const { self, enemies } = ctx;
  const hpRatio = self.hp / self.maxHp;

  // HP 低时防御
  if (hpRatio < 0.5 && Math.random() < 0.5) {
    return { type: "defend" };
  }

  // 治疗优先
  const healSkill = getUsableSkills(ctx).find((s) => s.effect === "heal");
  if (healSkill && hpRatio < 0.7) {
    return { type: "skill", skillId: healSkill.id, targetId: self.id };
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
    return {
      type: "ultimate",
      skillId: self.ultimateSkill,
      targetId: target.id,
    };
  }

  // 始终用最强技能
  const dmgSkills = getUsableSkills(ctx).filter((s) => s.effect === "damage");
  if (dmgSkills.length > 0) {
    const bestSkill = dmgSkills.reduce((a, b) => (b.power > a.power ? b : a));
    const target = pickWeakest(enemies);
    return { type: "skill", skillId: bestSkill.id, targetId: target.id };
  }

  // 普通攻击
  const target = pickWeakest(enemies);
  return { type: "attack", targetId: target.id };
}

// ===== Boss AI（阶段转换 + 特殊技能序列） =====

function bossAI(ctx: AIContext): BattleAction {
  const { self, allies, enemies } = ctx;
  const hpRatio = self.hp / self.maxHp;
  const isSilenced = self.statusEffects.some((e) => e.type === "silence");

  // 阶段 1：HP > 60%——混合战术
  // 阶段 2：HP 30-60%——强化攻击
  // 阶段 3：HP < 30%——狂暴模式

  // 必杀技优先（任何阶段）
  if (!isSilenced && self.ultimateSkill && self.energy >= 100) {
    const ult = ctx.getSkill(self.ultimateSkill);
    if (ult) {
      const target = scoreTargets(enemies, "damage");
      return { type: "ultimate", skillId: ult.id, targetId: target.id };
    }
  }

  if (isSilenced) {
    return { type: "attack", targetId: scoreTargets(enemies, "damage").id };
  }

  // 阶段 3：狂暴模式——全力攻击，不防御
  if (hpRatio < 0.3) {
    // 优先 AOE
    const aoe = getUsableSkills(ctx).find(
      (s) => s.target === "all" && s.effect === "damage",
    );
    if (aoe) {
      return { type: "skill", skillId: aoe.id, targetId: enemies[0].id };
    }
    // 最强单体
    const dmgSkills = getUsableSkills(ctx).filter((s) => s.effect === "damage");
    if (dmgSkills.length > 0) {
      const best = dmgSkills.reduce((a, b) => (b.power > a.power ? b : a));
      return {
        type: "skill",
        skillId: best.id,
        targetId: scoreTargets(enemies, "damage").id,
      };
    }
    return { type: "attack", targetId: scoreTargets(enemies, "damage").id };
  }

  // 阶段 2：强化攻击——Debuff + 高伤害技能
  if (hpRatio < 0.6) {
    // 每 3 回合尝试 Debuff
    if (ctx.roundNumber % 3 === 0) {
      const debuff = getUsableSkills(ctx).find((s) => s.effect === "debuff");
      if (debuff) {
        const target = scoreTargets(enemies, "threat");
        return { type: "skill", skillId: debuff.id, targetId: target.id };
      }
    }
    // 高伤害技能打威胁最大的目标
    const dmgSkills = getUsableSkills(ctx).filter((s) => s.effect === "damage");
    if (dmgSkills.length > 0) {
      const best = dmgSkills.reduce((a, b) => (b.power > a.power ? b : a));
      return {
        type: "skill",
        skillId: best.id,
        targetId: scoreTargets(enemies, "threat").id,
      };
    }
    return { type: "attack", targetId: scoreTargets(enemies, "threat").id };
  }

  // 阶段 1：混合战术
  const r = Math.random();
  if (r < 0.25) {
    // Buff 自己或队友
    const buff = getUsableSkills(ctx).find((s) => s.effect === "buff");
    if (buff) {
      const target =
        allies.length > 1
          ? allies[Math.floor(Math.random() * allies.length)]
          : self;
      return { type: "skill", skillId: buff.id, targetId: target.id };
    }
  } else if (r < 0.5 && enemies.length >= 2) {
    // AOE
    const aoe = getUsableSkills(ctx).find((s) => s.target === "all");
    if (aoe) return { type: "skill", skillId: aoe.id, targetId: enemies[0].id };
  }

  // 默认攻击行为
  const dmgSkills = getUsableSkills(ctx).filter((s) => s.effect === "damage");
  if (dmgSkills.length > 0) {
    const skill = dmgSkills[Math.floor(Math.random() * dmgSkills.length)];
    return {
      type: "skill",
      skillId: skill.id,
      targetId: scoreTargets(enemies, "balanced").id,
    };
  }
  return { type: "attack", targetId: scoreTargets(enemies, "balanced").id };
}

// ===== 目标评分系统 =====

type ScoringMode = "damage" | "threat" | "balanced";

function scoreTargets(enemies: BattleUnit[], mode: ScoringMode): BattleUnit {
  let bestScore = -Infinity;
  let bestTarget = enemies[0];

  for (const e of enemies) {
    let score = 0;
    const hpRatio = e.hp / e.maxHp;

    switch (mode) {
      case "damage":
        // 优先攻击低 HP 目标（确保击杀）
        score = (1 - hpRatio) * 50 + (e.maxHp < 200 ? 20 : 0);
        break;
      case "threat":
        // 优先攻击高威胁目标（高攻/魔力）
        score = Math.max(e.atk, e.mag) * 2 + (1 - hpRatio) * 10;
        // 治疗者优先级更高
        if (
          e.skills.some((s) => {
            const def = DataManager?.getSkill?.(s);
            return def?.effect === "heal";
          })
        )
          score += 30;
        break;
      case "balanced":
        // 平衡考虑 HP 和威胁
        score = (1 - hpRatio) * 30 + Math.max(e.atk, e.mag);
        break;
    }

    if (score > bestScore) {
      bestScore = score;
      bestTarget = e;
    }
  }

  return bestTarget;
}

// ===== 辅助函数 =====

function getUsableSkills(ctx: AIContext): SkillDef[] {
  return ctx.self.skills
    .map((sid) => ctx.getSkill(sid))
    .filter(
      (s): s is SkillDef =>
        s !== undefined && !s.isUltimate && ctx.self.mp >= s.mpCost,
    );
}

function pickWeakest(units: BattleUnit[]): BattleUnit {
  return units.reduce((a, b) => (a.hp < b.hp ? a : b));
}

function pickRandomTarget(
  ctx: AIContext,
  skill: SkillDef,
): BattleUnit | undefined {
  if (skill.target === "self") return ctx.self;
  if (skill.target === "ally_all" || skill.target === "ally_single") {
    return ctx.allies[Math.floor(Math.random() * ctx.allies.length)];
  }
  return ctx.enemies[Math.floor(Math.random() * ctx.enemies.length)];
}
