// 回合制战斗系统核心 — 含属性克制、暴击、状态异常、能量系统、被动技能、自动战斗
import { SKILLS } from "../data/skills";
import {
  ELEMENT_ADVANTAGE,
  ELEMENT_BONUS,
  ELEMENT_RESIST,
  STATUS_EFFECT_INFO,
} from "../data/types";
import type {
  BattleUnit,
  BattleAction,
  CharacterDef,
  EnemyGroupDef,
  EnemyDef,
  AnimationEventType,
  AnimationEventData,
  ActiveBuff,
  SkillDef,
  ElementType,
  StatusEffectType,
  ActiveStatusEffect,
  PassiveSkillDef,
} from "../data/types";

function createBattleUnit(
  data: CharacterDef | EnemyDef,
  isEnemy: boolean,
): BattleUnit {
  const stats = isEnemy
    ? { ...(data as EnemyDef).stats }
    : { ...(data as CharacterDef).baseStats };
  return {
    id: data.id,
    name: data.name,
    isEnemy,
    isBoss: (data as EnemyDef).isBoss || false,
    skills: data.skills,
    ultimateSkill: (data as any).ultimateSkill || null,
    passive: data.passive || null,
    ai: (data as EnemyDef).ai || null,
    visual: data.visual,
    element: data.element || "none",
    hp: stats.maxHp,
    mp: stats.maxMp,
    maxHp: stats.maxHp,
    maxMp: stats.maxMp,
    atk: stats.atk,
    mag: stats.mag,
    def: stats.def,
    mdf: stats.mdf,
    spd: stats.spd,
    crit: stats.crit || 5,
    critDmg: stats.critDmg || 1.5,
    energy: 0,
    maxEnergy: 100,
    baseAtk: stats.atk,
    baseMag: stats.mag,
    baseDef: stats.def,
    baseMdf: stats.mdf,
    buffs: [],
    statusEffects: [],
    isDefending: false,
    isDead: false,
  };
}

export type OnUpdateFn = () => void;
export type OnAnimationFn = (
  eventType: AnimationEventType,
  data: AnimationEventData,
) => Promise<void>;

export class BattleManager {
  party: BattleUnit[];
  enemies: BattleUnit[];
  allUnits: BattleUnit[];
  turnOrder: BattleUnit[] = [];
  currentTurnIndex = 0;
  roundNumber = 0;
  battleLog: string[] = [];
  state:
    | "preparing"
    | "player_turn"
    | "enemy_turn"
    | "animating"
    | "victory"
    | "defeat" = "preparing";
  onUpdate: OnUpdateFn;
  onAnimation: OnAnimationFn | null = null;

  // 自动战斗 & 倍速
  isAuto = false;
  speedMultiplier = 1; // 1, 2, 3

  // 被动技能已触发记录（避免重复触发 hp_below_30 等）
  private passiveTriggered: Set<string> = new Set();

  constructor(
    party: CharacterDef[],
    enemyGroup: EnemyGroupDef,
    onUpdate: OnUpdateFn,
  ) {
    this.party = party.map((c) => createBattleUnit(c, false));
    this.enemies = enemyGroup.enemies.map((e) => createBattleUnit(e, true));
    this.allUnits = [...this.party, ...this.enemies];
    this.onUpdate = onUpdate;
  }

  async start(): Promise<void> {
    this.log(`⚔️ 遭遇了 ${this.enemies.map((e) => e.name).join("、")}！`);
    // 触发 battle_start 被动
    for (const u of this.allUnits) {
      await this.checkPassive(u, "battle_start");
    }
    await this.nextRound();
  }

  async nextRound(): Promise<void> {
    this.roundNumber++;
    this.log(`\n— 第 ${this.roundNumber} 回合 —`);
    this.allUnits.forEach((u) => (u.isDefending = false));
    this.turnOrder = this.allUnits
      .filter((u) => !u.isDead)
      .sort((a, b) => b.spd - a.spd);
    this.currentTurnIndex = 0;
    await this.processNextTurn();
  }

  async processNextTurn(): Promise<void> {
    if (this.checkBattleEnd()) return;
    while (
      this.currentTurnIndex < this.turnOrder.length &&
      this.turnOrder[this.currentTurnIndex].isDead
    ) {
      this.currentTurnIndex++;
    }
    if (this.currentTurnIndex >= this.turnOrder.length) {
      this.tickBuffs();
      this.tickStatusEffects();
      await this.nextRound();
      return;
    }
    const unit = this.turnOrder[this.currentTurnIndex];

    // 检查眩晕状态
    if (this.hasStatus(unit, "stun")) {
      this.log(`💫 ${unit.name} 处于眩晕状态，无法行动！`);
      this.onUpdate();
      await this.delay(this.getDelay(600));
      this.currentTurnIndex++;
      await this.processNextTurn();
      return;
    }

    // 触发 turn_start 被动
    await this.checkPassive(unit, "turn_start");

    if (unit.isEnemy) {
      this.state = "enemy_turn";
      this.onUpdate();
      await this.delay(this.getDelay(400));
      await this.executeEnemyAI(unit);
      this.currentTurnIndex++;
      await this.processNextTurn();
    } else {
      // 自动战斗模式
      if (this.isAuto) {
        this.state = "animating";
        this.onUpdate();
        await this.delay(this.getDelay(200));
        await this.executeAutoAction(unit);
        this.onUpdate();
        this.currentTurnIndex++;
        await this.processNextTurn();
      } else {
        this.state = "player_turn";
        this.onUpdate();
      }
    }
  }

  getCurrentUnit(): BattleUnit | null {
    return this.currentTurnIndex < this.turnOrder.length
      ? this.turnOrder[this.currentTurnIndex]
      : null;
  }

  async submitAction(action: BattleAction): Promise<void> {
    const unit = this.getCurrentUnit();
    if (!unit || unit.isEnemy || this.state === "animating") return;
    this.state = "animating";

    // 检查沉默
    if (
      (action.type === "skill" || action.type === "ultimate") &&
      this.hasStatus(unit, "silence")
    ) {
      this.log(`🔇 ${unit.name} 处于沉默状态，无法使用技能！`);
      this.state = "player_turn";
      this.onUpdate();
      return;
    }

    if (action.type === "defend") {
      await this.executeDefend(unit);
    } else if (action.type === "attack") {
      const target = this.findTarget(unit, action.targetId, true);
      if (target) await this.executeBasicAttack(unit, target);
    } else if (action.type === "ultimate") {
      const skill = SKILLS[action.skillId!];
      if (!skill || unit.energy < (skill.energyCost || 100)) {
        this.log(`${unit.name} 的能量不足！`);
        this.state = "player_turn";
        this.onUpdate();
        return;
      }
      unit.energy -= skill.energyCost || 100;
      // 必杀技 Cut-In 演出
      await this.emitAnim("ultimateCutIn", { attacker: unit, skill });
      await this.executeSkill(unit, skill, action.targetId);
    } else if (action.type === "skill") {
      const skill = SKILLS[action.skillId!];
      if (!skill) {
        this.state = "player_turn";
        return;
      }
      if (unit.mp < skill.mpCost) {
        this.log(`${unit.name} 的魔力不足！`);
        this.state = "player_turn";
        this.onUpdate();
        return;
      }
      await this.executeSkill(unit, skill, action.targetId);
    }
    this.onUpdate();
    this.currentTurnIndex++;
    await this.processNextTurn();
  }

  // ===== 自动战斗 AI =====
  private async executeAutoAction(unit: BattleUnit): Promise<void> {
    const alive = this.getAliveEnemies();
    if (!alive.length) return;

    // 优先使用必杀技
    if (unit.ultimateSkill && unit.energy >= 100) {
      const ult = SKILLS[unit.ultimateSkill];
      if (ult) {
        unit.energy -= ult.energyCost || 100;
        const target = alive.reduce((a, b) => (a.hp < b.hp ? a : b));
        await this.executeSkill(unit, ult, target.id);
        return;
      }
    }

    // 然后使用最强技能
    const usable = unit.skills
      .map((sid) => SKILLS[sid])
      .filter((s) => s && unit.mp >= s.mpCost && !s.isUltimate);
    if (usable.length > 0) {
      const best = usable.reduce((a, b) => (b.power > a.power ? b : a));
      const target = alive.reduce((a, b) => (a.hp < b.hp ? a : b));
      await this.executeSkill(unit, best, target.id);
      return;
    }

    // 普通攻击
    const target = alive.reduce((a, b) => (a.hp < b.hp ? a : b));
    await this.executeBasicAttack(unit, target);
  }

  // ===== 执行动作 =====

  async executeBasicAttack(
    attacker: BattleUnit,
    target: BattleUnit,
  ): Promise<void> {
    const isPhysical = attacker.mag <= attacker.atk;
    const result = this.calcDamage(
      attacker,
      target,
      isPhysical ? attacker.atk : attacker.mag,
      isPhysical ? target.def : target.mdf,
      1.0,
      attacker.element,
    );
    const actual = this.applyDamage(target, result.damage);
    this.gainEnergy(attacker, 15);

    const critText = result.isCritical ? "【暴击】" : "";
    const elemText =
      result.elementAdvantage === "super"
        ? "【克制】"
        : result.elementAdvantage === "resist"
          ? "【抵抗】"
          : "";
    this.log(
      `${attacker.name} 对 ${target.name} 发动${isPhysical ? "物理" : "魔法"}攻击，${critText}${elemText}造成 ${actual} 点伤害！`,
    );
    await this.emitAnim(isPhysical ? "physicalAttack" : "magicalAttack", {
      attacker,
      target,
      damage: actual,
      isPhysical,
      isCritical: result.isCritical,
      elementAdvantage: result.elementAdvantage,
    });
    if (target.isDead) {
      await this.emitAnim("death", { target });
      await this.checkPassive(attacker, "on_kill");
    }
    await this.checkPassive(attacker, "on_attack");
    if (!target.isDead) await this.checkPassive(target, "on_hit");
  }

  async executeSkill(
    unit: BattleUnit,
    skill: SkillDef,
    targetId?: string,
  ): Promise<void> {
    if (!skill.isUltimate) unit.mp -= skill.mpCost;
    const skillElement = skill.element || unit.element;

    if (skill.effect === "damage") {
      const targets = this.getSkillTargets(unit, skill, targetId, true);
      const hits = skill.hits || 1;
      const isAoe = skill.target === "all";

      if (isAoe) {
        const damages: number[] = [];
        const critFlags: boolean[] = [];
        const elemFlags: ("super" | "resist" | "normal")[] = [];
        for (const t of targets) {
          let total = 0;
          let anyCrit = false;
          let elemAdv: "super" | "resist" | "normal" = "normal";
          for (let i = 0; i < hits; i++) {
            const as = skill.type === "physical" ? unit.atk : unit.mag;
            const ds = skill.type === "physical" ? t.def : t.mdf;
            const r = this.calcDamage(
              unit,
              t,
              as,
              ds,
              skill.power,
              skillElement,
            );
            total += this.applyDamage(t, r.damage);
            if (r.isCritical) anyCrit = true;
            elemAdv = r.elementAdvantage;
          }
          damages.push(total);
          critFlags.push(anyCrit);
          elemFlags.push(elemAdv);
          const cT = anyCrit ? "【暴击】" : "";
          const eT =
            elemAdv === "super"
              ? "【克制】"
              : elemAdv === "resist"
                ? "【抵抗】"
                : "";
          this.log(
            `${unit.name} 对 ${t.name} 使用了【${skill.name}】，${cT}${eT}造成 ${total} 点伤害！`,
          );
          // 状态异常
          if (skill.statusEffect && !t.isDead)
            this.tryApplyStatus(unit, t, skill);
        }
        this.gainEnergy(unit, 20);
        await this.emitAnim("aoeAttack", {
          attacker: unit,
          targets,
          damages,
          skill,
          isCritical: critFlags.some(Boolean),
          elementAdvantage: elemFlags[0],
        });
        for (const t of targets) {
          if (t.isDead) {
            await this.emitAnim("death", { target: t });
            await this.checkPassive(unit, "on_kill");
          }
        }
      } else {
        for (const t of targets) {
          let total = 0;
          let anyCrit = false;
          let elemAdv: "super" | "resist" | "normal" = "normal";
          for (let i = 0; i < hits; i++) {
            const as = skill.type === "physical" ? unit.atk : unit.mag;
            const ds = skill.type === "physical" ? t.def : t.mdf;
            const r = this.calcDamage(
              unit,
              t,
              as,
              ds,
              skill.power,
              skillElement,
            );
            total += this.applyDamage(t, r.damage);
            if (r.isCritical) anyCrit = true;
            elemAdv = r.elementAdvantage;
          }
          const cT = anyCrit ? "【暴击】" : "";
          const eT =
            elemAdv === "super"
              ? "【克制】"
              : elemAdv === "resist"
                ? "【抵抗】"
                : "";
          this.log(
            `${unit.name} 对 ${t.name} 使用了【${skill.name}】，${hits > 1 ? `${hits}次攻击` : ""}${cT}${eT}共造成 ${total} 点伤害！`,
          );
          this.gainEnergy(unit, 15);
          // 状态异常
          if (skill.statusEffect && !t.isDead)
            this.tryApplyStatus(unit, t, skill);
          await this.emitAnim(
            skill.type === "physical" ? "physicalSkill" : "magicalSkill",
            {
              attacker: unit,
              target: t,
              damage: total,
              skill,
              isCritical: anyCrit,
              elementAdvantage: elemAdv,
            },
          );
          if (t.isDead) {
            await this.emitAnim("death", { target: t });
            await this.checkPassive(unit, "on_kill");
          }
        }
      }
      await this.checkPassive(unit, "on_attack");
    } else if (skill.effect === "buff") {
      const targets = this.getSkillTargets(unit, skill, undefined, false);
      for (const t of targets) {
        t.buffs.push({
          stat: skill.buff!.stat,
          multiplier: skill.buff!.multiplier,
          duration: skill.buff!.duration,
          source: skill.name,
        });
        this.applyBuffStat(t, skill.buff!.stat, skill.buff!.multiplier);
        const sn = this.statName(skill.buff!.stat);
        this.log(
          `${unit.name} 使用了【${skill.name}】，${t.name} 的 ${sn} ${skill.buff!.multiplier > 1 ? "提升" : "降低"}了！`,
        );
        await this.emitAnim("buff", {
          caster: unit,
          target: t,
          skill,
          isPositive: skill.buff!.multiplier > 1,
          statName: sn,
        });
      }
      this.gainEnergy(unit, 10);
    } else if (skill.effect === "debuff") {
      const targets = this.getSkillTargets(unit, skill, targetId, true);
      for (const t of targets) {
        let dmg = 0;
        if (skill.power > 0) {
          const as = skill.type === "physical" ? unit.atk : unit.mag;
          const ds = skill.type === "physical" ? t.def : t.mdf;
          const r = this.calcDamage(unit, t, as, ds, skill.power, skillElement);
          dmg = this.applyDamage(t, r.damage);
        }
        t.buffs.push({
          stat: skill.buff!.stat,
          multiplier: skill.buff!.multiplier,
          duration: skill.buff!.duration,
          source: skill.name,
        });
        this.applyBuffStat(t, skill.buff!.stat, skill.buff!.multiplier);
        const sn = this.statName(skill.buff!.stat);
        this.log(
          `${unit.name} 对 ${t.name} 使用了【${skill.name}】，${t.name} 的 ${sn} 降低了！`,
        );
        if (skill.statusEffect && !t.isDead)
          this.tryApplyStatus(unit, t, skill);
        await this.emitAnim("debuff", {
          caster: unit,
          target: t,
          skill,
          damage: dmg,
          statName: sn,
        });
        if (t.isDead) await this.emitAnim("death", { target: t });
      }
      this.gainEnergy(unit, 10);
    } else if (skill.effect === "heal") {
      const amt = Math.round(unit.mag * skill.power);
      unit.hp = Math.min(unit.maxHp, unit.hp + amt);
      this.log(`${unit.name} 使用了【${skill.name}】，恢复了 ${amt} 点生命！`);
      await this.emitAnim("heal", {
        caster: unit,
        target: unit,
        healAmount: amt,
      });
      this.gainEnergy(unit, 10);
    }
  }

  async executeDefend(unit: BattleUnit): Promise<void> {
    unit.isDefending = true;
    this.gainEnergy(unit, 20);
    this.log(`${unit.name} 进入了防御姿态！`);
    await this.emitAnim("defend", { target: unit });
  }

  // ===== 伤害计算（含属性克制 + 暴击）=====
  private calcDamage(
    attacker: BattleUnit,
    target: BattleUnit,
    atkStat: number,
    defStat: number,
    power: number,
    element: ElementType,
  ): {
    damage: number;
    isCritical: boolean;
    elementAdvantage: "super" | "resist" | "normal";
  } {
    let damage = Math.max(1, Math.round(atkStat * power - defStat * 0.5));

    // 属性克制
    let elementAdvantage: "super" | "resist" | "normal" = "normal";
    if (element !== "none" && target.element !== "none") {
      if (ELEMENT_ADVANTAGE[element]?.includes(target.element)) {
        damage = Math.round(damage * ELEMENT_BONUS);
        elementAdvantage = "super";
      } else if (ELEMENT_ADVANTAGE[target.element]?.includes(element)) {
        damage = Math.round(damage * ELEMENT_RESIST);
        elementAdvantage = "resist";
      }
    }

    // 暴击
    const isCritical = Math.random() * 100 < attacker.crit;
    if (isCritical) {
      damage = Math.round(damage * attacker.critDmg);
    }

    return { damage, isCritical, elementAdvantage };
  }

  // ===== 状态异常 =====
  private tryApplyStatus(
    caster: BattleUnit,
    target: BattleUnit,
    skill: SkillDef,
  ): void {
    const se = skill.statusEffect!;
    if (Math.random() * 100 >= se.chance) return;
    // 不重复施加同类型状态
    if (target.statusEffects.some((e) => e.type === se.type)) return;
    const info = STATUS_EFFECT_INFO[se.type];
    target.statusEffects.push({
      type: se.type,
      duration: se.duration,
      power: se.power || 0,
      source: skill.name,
    });
    this.log(`${info.icon} ${target.name} 被施加了【${info.name}】状态！`);
  }

  private hasStatus(unit: BattleUnit, type: StatusEffectType): boolean {
    return unit.statusEffects.some((e) => e.type === type);
  }

  private tickStatusEffects(): void {
    for (const unit of this.allUnits) {
      if (unit.isDead) continue;
      unit.statusEffects = unit.statusEffects.filter((e) => {
        // DOT 伤害（毒/烧/流血）
        if (e.type === "poison" || e.type === "burn" || e.type === "bleed") {
          const dot = Math.max(1, Math.round(unit.maxHp * e.power));
          this.applyDamage(unit, dot);
          const info = STATUS_EFFECT_INFO[e.type];
          this.log(
            `${info.icon} ${unit.name} 受到【${info.name}】伤害 ${dot}！`,
          );
        }
        e.duration--;
        if (e.duration <= 0) {
          const info = STATUS_EFFECT_INFO[e.type];
          this.log(`${unit.name} 的【${info.name}】状态消失了`);
          return false;
        }
        return true;
      });
    }
  }

  // ===== 能量系统 =====
  private gainEnergy(unit: BattleUnit, amount: number): void {
    unit.energy = Math.min(unit.maxEnergy, unit.energy + amount);
  }

  // ===== 被动技能 =====
  private async checkPassive(unit: BattleUnit, trigger: string): Promise<void> {
    if (!unit.passive || unit.isDead) return;
    if (unit.passive.trigger !== trigger) return;

    const key = `${unit.id}_${trigger}`;
    // hp_below_30 只触发一次
    if (trigger === "hp_below_30") {
      if (unit.hp / unit.maxHp >= 0.3) return;
      if (this.passiveTriggered.has(key)) return;
      this.passiveTriggered.add(key);
    }

    const p = unit.passive;
    this.log(`💡 ${unit.name} 的被动【${p.name}】发动了！`);

    if (p.effect.type === "stat_boost" && p.effect.stat) {
      unit.buffs.push({
        stat: p.effect.stat,
        multiplier: p.effect.value,
        duration: p.effect.duration || 99,
        source: p.name,
      });
      this.applyBuffStat(unit, p.effect.stat, p.effect.value);
    } else if (p.effect.type === "energy_gain") {
      this.gainEnergy(unit, p.effect.value);
    } else if (p.effect.type === "heal") {
      const amt = Math.round(unit.maxHp * p.effect.value);
      unit.hp = Math.min(unit.maxHp, unit.hp + amt);
    }
  }

  // ===== 敌人 AI =====
  async executeEnemyAI(enemy: BattleUnit): Promise<void> {
    const skills = enemy.skills.map((sid) => SKILLS[sid]).filter(Boolean);
    const alive = this.party.filter((u) => !u.isDead);
    if (!alive.length) return;

    // 检查沉默
    const silenced = this.hasStatus(enemy, "silence");

    // 优先使用必杀技
    if (!silenced && enemy.ultimateSkill && enemy.energy >= 100) {
      const ult = SKILLS[enemy.ultimateSkill];
      if (ult) {
        enemy.energy -= ult.energyCost || 100;
        const target = alive.reduce((a, b) => (a.hp < b.hp ? a : b));
        await this.executeSkill(enemy, ult, target.id);
        return;
      }
    }

    let skill: SkillDef | undefined;
    let target: BattleUnit | undefined;

    if (enemy.ai === "smart") {
      const ratio = enemy.hp / enemy.maxHp;
      // HP < 30% 触发被动
      await this.checkPassive(enemy, "hp_below_30");

      const heal = skills.find((s) => s.effect === "heal");
      if (ratio < 0.3 && heal && !silenced) {
        skill = heal;
        target = enemy;
      } else if (alive.length >= 2 && Math.random() < 0.4 && !silenced) {
        skill = skills.find((s) => s.target === "all") || skills[0];
        target = alive[Math.floor(Math.random() * alive.length)];
      } else {
        const dmgSkills = skills.filter((s) => s.effect === "damage");
        skill = dmgSkills[Math.floor(Math.random() * dmgSkills.length)];
        target = alive.reduce((a, b) => (a.hp < b.hp ? a : b));
      }
    } else {
      skill = skills[Math.floor(Math.random() * skills.length)];
      target = alive[Math.floor(Math.random() * alive.length)];
    }

    if (
      silenced &&
      skill &&
      (skill.effect === "buff" || skill.effect === "heal")
    ) {
      // 沉默时只能普攻
      const t = alive[Math.floor(Math.random() * alive.length)];
      await this.executeBasicAttack(enemy, t);
      return;
    }

    if (skill) await this.executeSkill(enemy, skill, target?.id);
  }

  // ===== 预估伤害（UI 用）=====
  estimateDamage(
    attacker: BattleUnit,
    target: BattleUnit,
    skill?: SkillDef,
  ): { min: number; max: number } {
    const isPhysical = skill
      ? skill.type === "physical"
      : attacker.atk >= attacker.mag;
    const as = isPhysical ? attacker.atk : attacker.mag;
    const ds = isPhysical ? target.def : target.mdf;
    const power = skill ? skill.power : 1.0;
    const hits = skill?.hits || 1;
    const base = Math.max(1, Math.round(as * power - ds * 0.5));
    const element = skill?.element || attacker.element;

    let min = base;
    let max = base;
    // 属性克制范围
    if (element !== "none" && target.element !== "none") {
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

  // ===== 辅助方法 =====

  private getSkillTargets(
    caster: BattleUnit,
    skill: SkillDef,
    targetId: string | undefined,
    isHostile: boolean,
  ): BattleUnit[] {
    if (skill.target === "self") return [caster];
    if (skill.target === "all")
      return this.getPool(caster, isHostile).filter((u) => !u.isDead);
    if (skill.target === "ally_all")
      return (caster.isEnemy ? this.enemies : this.party).filter(
        (u) => !u.isDead,
      );
    const t = this.findTarget(caster, targetId, isHostile);
    return t ? [t] : [];
  }

  private getPool(caster: BattleUnit, isHostile: boolean): BattleUnit[] {
    return caster.isEnemy
      ? isHostile
        ? this.party
        : this.enemies
      : isHostile
        ? this.enemies
        : this.party;
  }

  findTarget(
    caster: BattleUnit,
    targetId: string | undefined,
    isHostile: boolean,
  ): BattleUnit | undefined {
    const pool = this.getPool(caster, isHostile);
    return (
      pool.find((u) => u.id === targetId && !u.isDead) ||
      pool.find((u) => !u.isDead)
    );
  }

  private applyDamage(target: BattleUnit, raw: number): number {
    let dmg = target.isDefending ? Math.round(raw * 0.5) : raw;
    dmg = Math.max(1, dmg);
    target.hp = Math.max(0, target.hp - dmg);
    if (target.hp === 0 && !target.isDead) {
      target.isDead = true;
      this.log(`💀 ${target.name} 被击败了！`);
      // 通知队友
      const allies = target.isEnemy ? this.enemies : this.party;
      for (const a of allies) {
        if (!a.isDead && a.passive?.trigger === "on_ally_death") {
          // 延迟执行以避免循环中的异步问题
          this.checkPassive(a, "on_ally_death");
        }
      }
    }
    // 被击后检查 hp_below_30
    if (!target.isDead && target.hp / target.maxHp < 0.3) {
      this.checkPassive(target, "hp_below_30");
    }
    // 被击获得少量能量
    if (!target.isDead) this.gainEnergy(target, 5);
    return dmg;
  }

  private applyBuffStat(unit: BattleUnit, stat: string, mult: number): void {
    const base = (unit as any)[
      `base${stat.charAt(0).toUpperCase()}${stat.slice(1)}`
    ];
    if (base !== undefined) (unit as any)[stat] = Math.round(base * mult);
  }

  private tickBuffs(): void {
    for (const unit of this.allUnits) {
      if (unit.isDead) continue;
      unit.buffs = unit.buffs.filter((b) => {
        b.duration--;
        if (b.duration <= 0) {
          const base = (unit as any)[
            `base${b.stat.charAt(0).toUpperCase()}${b.stat.slice(1)}`
          ];
          if (base !== undefined) (unit as any)[b.stat] = base;
          this.log(`${unit.name} 的【${b.source}】效果消失了`);
          return false;
        }
        return true;
      });
    }
  }

  private checkBattleEnd(): boolean {
    if (this.enemies.every((e) => e.isDead)) {
      this.state = "victory";
      this.log("\n🎉 战斗胜利！");
      this.onUpdate();
      return true;
    }
    if (this.party.every((p) => p.isDead)) {
      this.state = "defeat";
      this.log("\n💔 战斗失败...");
      this.onUpdate();
      return true;
    }
    return false;
  }

  getAliveEnemies(): BattleUnit[] {
    return this.enemies.filter((e) => !e.isDead);
  }
  getAliveParty(): BattleUnit[] {
    return this.party.filter((p) => !p.isDead);
  }

  private statName(stat: string): string {
    const m: Record<string, string> = {
      atk: "攻击力",
      mag: "魔法力",
      def: "防御力",
      mdf: "魔法防御",
      spd: "速度",
    };
    return m[stat] || stat;
  }

  log(msg: string): void {
    this.battleLog.push(msg);
  }

  private async emitAnim(
    type: AnimationEventType,
    data: AnimationEventData,
  ): Promise<void> {
    if (this.onAnimation) {
      await this.onAnimation(type, data);
      this.onUpdate();
    }
  }

  private getDelay(base: number): number {
    return Math.round(base / this.speedMultiplier);
  }

  private delay(ms: number): Promise<void> {
    return new Promise((r) => setTimeout(r, ms));
  }
}
