// 战斗引擎 — 纯逻辑层，通过事件驱动通知渲染层
// 与旧 BattleManager 相比：完全解耦渲染、使用 FSM、支持阵型、更清晰的架构
import { EventEmitter } from "pixi.js";
import { DataManager } from "../data/DataManager";
import { CharacterSystem } from "../systems/CharacterSystem";
import { TeamSystem } from "../systems/TeamSystem";
import {
  calculateDamage,
  calculateHeal,
  calculateShield,
} from "./DamageCalculator";
import { decideAction } from "./AIController";
import type {
  BattleUnit,
  BattleAction,
  SkillDef,
  ElementType,
  CharacterDef,
  EnemyGroupDef,
  EnemyDef,
  FormationRow,
  StatusEffectType,
  ActiveStatusEffect,
  ActiveBuff,
  PassiveSkillDef,
  AnimationEventType,
  AnimationEventData,
} from "../data/types.new";
import { STATUS_EFFECT_INFO } from "../data/types.new";

// ===== 战斗状态 =====

export type BattleState =
  | "init"
  | "round_start"
  | "turn_start"
  | "player_input"
  | "enemy_ai"
  | "animating"
  | "turn_end"
  | "round_end"
  | "victory"
  | "defeat";

// ===== 战斗事件 =====

export interface BattleEvents {
  // 状态变化
  "state-change": { from: BattleState; to: BattleState };
  // 回合开始/结束
  "round-start": { round: number };
  "round-end": { round: number };
  // 单位回合
  "turn-start": { unit: BattleUnit };
  "turn-end": { unit: BattleUnit };
  // 等待玩家输入
  "await-input": { unit: BattleUnit };
  // 动画事件（渲染层监听）
  animation: { type: AnimationEventType; data: AnimationEventData };
  // 伤害/治疗
  damage: {
    attacker: BattleUnit;
    target: BattleUnit;
    amount: number;
    isCritical: boolean;
    element: "super" | "resist" | "normal";
  };
  heal: { caster: BattleUnit; target: BattleUnit; amount: number };
  shield: { caster: BattleUnit; target: BattleUnit; amount: number };
  // 状态变化
  "unit-died": { unit: BattleUnit };
  "status-applied": { target: BattleUnit; status: StatusEffectType };
  "status-removed": { target: BattleUnit; status: StatusEffectType };
  "buff-applied": { target: BattleUnit; buff: ActiveBuff };
  "energy-change": { unit: BattleUnit; amount: number };
  // 被动触发
  "passive-triggered": { unit: BattleUnit; passive: PassiveSkillDef };
  // 战斗日志
  log: { message: string };
  // 战斗结束
  "battle-end": { result: "victory" | "defeat" };
  // 数据刷新（UI 应重新渲染）
  update: {};
}

// ===== BattleEngine =====

export class BattleEngine extends EventEmitter {
  // 单位
  party: BattleUnit[] = [];
  enemies: BattleUnit[] = [];
  allUnits: BattleUnit[] = [];
  turnOrder: BattleUnit[] = [];
  currentTurnIndex = 0;
  roundNumber = 0;

  // 状态
  state: BattleState = "init";
  battleLog: string[] = [];

  // 控制
  isAuto = false;
  speedMultiplier = 1;

  // 被动触发记录
  private _passiveTriggered = new Set<string>();

  // 敌人组 ID（用于掉落等）
  enemyGroupId: string;

  constructor(enemyGroupId: string) {
    super();
    this.enemyGroupId = enemyGroupId;
  }

  // ===== 初始化 =====

  init(): void {
    // 从 TeamSystem 获取当前编队
    const teamMembers = TeamSystem.getActiveTeamMembers();
    this.party = teamMembers.map((m) => {
      const def = DataManager.getCharacter(m.charId);
      if (!def) throw new Error(`角色 ${m.charId} 不存在`);
      return this._createPartyUnit(def, m.position);
    });

    // 从 DataManager 获取敌人组
    const group = DataManager.getEnemyGroup(this.enemyGroupId);
    if (!group) throw new Error(`敌人组 ${this.enemyGroupId} 不存在`);
    this.enemies = group.enemies.map((e) => this._createEnemyUnit(e));

    this.allUnits = [...this.party, ...this.enemies];
    this._setState("init");
  }

  // ===== 开始战斗 =====

  async start(): Promise<void> {
    this._log(`⚔️ 遭遇了 ${this.enemies.map((e) => e.name).join("、")}！`);

    // 触发 battle_start 被动
    for (const u of this.allUnits) {
      await this._checkPassive(u, "battle_start");
    }

    this._emitUpdate();
    await this._nextRound();
  }

  // ===== 回合流程 =====

  private async _nextRound(): Promise<void> {
    this.roundNumber++;
    this._setState("round_start");
    this._log(`\n— 第 ${this.roundNumber} 回合 —`);
    this.emit("round-start", { round: this.roundNumber });

    // 重置防御姿态
    this.allUnits.forEach((u) => {
      u.isDefending = false;
    });

    // 按速度排序
    this.turnOrder = this.allUnits
      .filter((u) => !u.isDead)
      .sort((a, b) => b.spd - a.spd);
    this.currentTurnIndex = 0;

    await this._processNextTurn();
  }

  private async _processNextTurn(): Promise<void> {
    // 检查战斗结束
    if (this._checkBattleEnd()) return;

    // 跳过死亡单位
    while (
      this.currentTurnIndex < this.turnOrder.length &&
      this.turnOrder[this.currentTurnIndex].isDead
    ) {
      this.currentTurnIndex++;
    }

    // 所有人行动完毕 → 回合结束
    if (this.currentTurnIndex >= this.turnOrder.length) {
      this._tickBuffs();
      this._tickStatusEffects();
      this._setState("round_end");
      this.emit("round-end", { round: this.roundNumber });
      this._emitUpdate();
      await this._delay(200);
      await this._nextRound();
      return;
    }

    const unit = this.turnOrder[this.currentTurnIndex];
    this._setState("turn_start");
    this.emit("turn-start", { unit });

    // 眩晕/冻结/睡眠检查
    if (
      this._hasStatus(unit, "stun") ||
      this._hasStatus(unit, "freeze") ||
      this._hasStatus(unit, "sleep")
    ) {
      const effectName = this._hasStatus(unit, "stun")
        ? "眩晕"
        : this._hasStatus(unit, "freeze")
          ? "冻结"
          : "睡眠";
      this._log(`💫 ${unit.name} 处于${effectName}状态，无法行动！`);
      this._emitUpdate();
      await this._delay(600);
      this.currentTurnIndex++;
      await this._processNextTurn();
      return;
    }

    // 触发 turn_start 被动
    await this._checkPassive(unit, "turn_start");

    if (unit.isEnemy) {
      this._setState("enemy_ai");
      this._emitUpdate();
      await this._delay(400);
      // AI 决策
      const action = decideAction({
        self: unit,
        allies: this.enemies.filter((e) => !e.isDead),
        enemies: this.party.filter((p) => !p.isDead),
        getSkill: (id) => DataManager.getSkill(id),
        roundNumber: this.roundNumber,
      });
      await this._executeAction(unit, action);
      this.currentTurnIndex++;
      await this._processNextTurn();
    } else {
      if (this.isAuto) {
        // 自动战斗
        this._setState("animating");
        this._emitUpdate();
        await this._delay(200);
        const action = this._autoPlayerAction(unit);
        await this._executeAction(unit, action);
        this.currentTurnIndex++;
        await this._processNextTurn();
      } else {
        // 等待玩家输入
        this._setState("player_input");
        this.emit("await-input", { unit });
        this._emitUpdate();
      }
    }
  }

  // ===== 玩家提交行动 =====

  async submitAction(action: BattleAction): Promise<void> {
    if (this.state !== "player_input") return;
    const unit = this.getCurrentUnit();
    if (!unit || unit.isEnemy) return;

    // 沉默检查
    if (
      (action.type === "skill" || action.type === "ultimate") &&
      this._hasStatus(unit, "silence")
    ) {
      this._log(`🔇 ${unit.name} 处于沉默状态，无法使用技能！`);
      this._emitUpdate();
      return; // 不消耗回合，让玩家重新选择
    }

    this._setState("animating");
    await this._executeAction(unit, action);
    this._emitUpdate();
    this.currentTurnIndex++;
    await this._processNextTurn();
  }

  getCurrentUnit(): BattleUnit | null {
    return this.currentTurnIndex < this.turnOrder.length
      ? this.turnOrder[this.currentTurnIndex]
      : null;
  }

  // ===== 执行行动 =====

  private async _executeAction(
    unit: BattleUnit,
    action: BattleAction,
  ): Promise<void> {
    switch (action.type) {
      case "attack":
        await this._executeBasicAttack(unit, action.targetId);
        break;
      case "skill":
        await this._executeSkill(unit, action.skillId!, action.targetId);
        break;
      case "ultimate":
        await this._executeUltimate(unit, action.skillId!, action.targetId);
        break;
      case "defend":
        await this._executeDefend(unit);
        break;
    }
    this.emit("turn-end", { unit });
  }

  // ===== 基础攻击 =====

  private async _executeBasicAttack(
    attacker: BattleUnit,
    targetId?: string,
  ): Promise<void> {
    const target = this._findTarget(attacker, targetId, true);
    if (!target) return;

    const isPhysical = attacker.atk >= attacker.mag;
    const result = calculateDamage(
      attacker,
      target,
      1.0,
      isPhysical,
      attacker.element,
    );
    const actual = this._applyDamage(target, result.finalDamage);
    this._gainEnergy(attacker, 15);

    const critText = result.isCritical ? "【暴击】" : "";
    const elemText =
      result.elementAdvantage === "super"
        ? "【克制】"
        : result.elementAdvantage === "resist"
          ? "【抵抗】"
          : "";
    this._log(
      `${attacker.name} 对 ${target.name} 发动攻击，${critText}${elemText}造成 ${actual} 点伤害！`,
    );

    this.emit("animation", {
      type: isPhysical ? "physicalAttack" : "magicalAttack",
      data: {
        attacker,
        target,
        damage: actual,
        isPhysical,
        isCritical: result.isCritical,
        elementAdvantage: result.elementAdvantage,
      },
    });
    await this._delay(500);

    if (target.isDead) {
      this.emit("animation", { type: "death", data: { target } });
      await this._checkPassive(attacker, "on_kill");
    }
    await this._checkPassive(attacker, "on_attack");
    if (!target.isDead) await this._checkPassive(target, "on_hit");
  }

  // ===== 技能 =====

  private async _executeSkill(
    unit: BattleUnit,
    skillId: string,
    targetId?: string,
  ): Promise<void> {
    const skill = DataManager.getSkill(skillId);
    if (!skill) return;

    if (unit.mp < skill.mpCost) {
      this._log(`${unit.name} 的魔力不足！`);
      return;
    }
    unit.mp -= skill.mpCost;
    await this._resolveSkill(unit, skill, targetId);
  }

  private async _executeUltimate(
    unit: BattleUnit,
    skillId: string,
    targetId?: string,
  ): Promise<void> {
    const skill = DataManager.getSkill(skillId);
    if (!skill) return;

    const cost = skill.energyCost ?? 100;
    if (unit.energy < cost) {
      this._log(`${unit.name} 的能量不足！`);
      return;
    }
    unit.energy -= cost;

    // Cut-In 演出
    this.emit("animation", {
      type: "ultimateCutIn",
      data: { attacker: unit, skill },
    });
    await this._delay(800);

    await this._resolveSkill(unit, skill, targetId);
  }

  private async _resolveSkill(
    unit: BattleUnit,
    skill: SkillDef,
    targetId?: string,
  ): Promise<void> {
    const skillElement = skill.element || unit.element;

    if (skill.effect === "damage") {
      const targets = this._getSkillTargets(unit, skill, targetId, true);
      const hits = skill.hits || 1;
      const isAoe = skill.target === "all";

      for (const t of targets) {
        let totalDmg = 0;
        let anyCrit = false;
        let elemAdv: "super" | "resist" | "normal" = "normal";

        for (let i = 0; i < hits; i++) {
          const isPhysical = skill.type === "physical";
          const result = calculateDamage(
            unit,
            t,
            skill.power,
            isPhysical,
            skillElement,
          );
          const actual = this._applyDamage(t, result.finalDamage);
          totalDmg += actual;
          if (result.isCritical) anyCrit = true;
          elemAdv = result.elementAdvantage;
        }

        const cT = anyCrit ? "【暴击】" : "";
        const eT =
          elemAdv === "super"
            ? "【克制】"
            : elemAdv === "resist"
              ? "【抵抗】"
              : "";
        this._log(
          `${unit.name} 对 ${t.name} 使用了【${skill.name}】，${cT}${eT}造成 ${totalDmg} 点伤害！`,
        );

        // 状态异常
        if (skill.statusEffect && !t.isDead)
          this._tryApplyStatus(unit, t, skill);

        this.emit("animation", {
          type: isAoe
            ? "aoeAttack"
            : skill.type === "physical"
              ? "physicalSkill"
              : "magicalSkill",
          data: {
            attacker: unit,
            target: t,
            damage: totalDmg,
            skill,
            isCritical: anyCrit,
            elementAdvantage: elemAdv,
          },
        });
      }
      this._gainEnergy(unit, isAoe ? 20 : 15);
      await this._delay(500);

      for (const t of targets) {
        if (t.isDead) {
          this.emit("animation", { type: "death", data: { target: t } });
          await this._checkPassive(unit, "on_kill");
        }
      }
      await this._checkPassive(unit, "on_attack");
    } else if (skill.effect === "heal") {
      const targets = this._getSkillTargets(unit, skill, targetId, false);
      for (const t of targets) {
        const amt = calculateHeal(unit, skill.power);
        const healed = Math.min(t.maxHp - t.hp, amt);
        t.hp = Math.min(t.maxHp, t.hp + amt);
        this._log(
          `${unit.name} 使用了【${skill.name}】，${t.name} 恢复了 ${healed} 点生命！`,
        );
        this.emit("animation", {
          type: "heal",
          data: { caster: unit, target: t, healAmount: healed },
        });
        await this._checkPassive(unit, "on_heal");
      }
      this._gainEnergy(unit, 10);
      await this._delay(400);
    } else if (skill.effect === "buff") {
      const targets = this._getSkillTargets(unit, skill, undefined, false);
      for (const t of targets) {
        if (skill.buff) {
          const buff: ActiveBuff = {
            stat: skill.buff.stat,
            multiplier: skill.buff.multiplier,
            duration: skill.buff.duration,
            source: skill.name,
          };
          t.buffs.push(buff);
          this._applyBuffStat(t, buff.stat, buff.multiplier);
          this._log(
            `${unit.name} 使用了【${skill.name}】，${t.name} 的属性提升了！`,
          );
          this.emit("animation", {
            type: "buff",
            data: { caster: unit, target: t, skill, isPositive: true },
          });
        }
      }
      this._gainEnergy(unit, 10);
      await this._delay(400);
    } else if (skill.effect === "debuff") {
      const targets = this._getSkillTargets(unit, skill, targetId, true);
      for (const t of targets) {
        if (skill.power > 0) {
          const isPhysical = skill.type === "physical";
          const result = calculateDamage(
            unit,
            t,
            skill.power,
            isPhysical,
            skillElement,
          );
          this._applyDamage(t, result.finalDamage);
        }
        if (skill.buff) {
          const debuff: ActiveBuff = {
            stat: skill.buff.stat,
            multiplier: skill.buff.multiplier,
            duration: skill.buff.duration,
            source: skill.name,
          };
          t.buffs.push(debuff);
          this._applyBuffStat(t, debuff.stat, debuff.multiplier);
          this._log(
            `${unit.name} 对 ${t.name} 使用了【${skill.name}】，${t.name} 的属性降低了！`,
          );
        }
        if (skill.statusEffect && !t.isDead)
          this._tryApplyStatus(unit, t, skill);
        this.emit("animation", {
          type: "debuff",
          data: { caster: unit, target: t, skill },
        });
        if (t.isDead)
          this.emit("animation", { type: "death", data: { target: t } });
      }
      this._gainEnergy(unit, 10);
      await this._delay(400);
    } else if (skill.effect === "shield") {
      const targets = this._getSkillTargets(unit, skill, targetId, false);
      for (const t of targets) {
        const amt = calculateShield(unit, skill.power);
        t.shield += amt;
        this._log(
          `${unit.name} 使用了【${skill.name}】，${t.name} 获得 ${amt} 点护盾！`,
        );
        this.emit("animation", {
          type: "buff",
          data: {
            caster: unit,
            target: t,
            skill,
            isPositive: true,
            shieldAmount: amt,
          },
        });
      }
      this._gainEnergy(unit, 10);
      await this._delay(400);
    }
  }

  // ===== 防御 =====

  private async _executeDefend(unit: BattleUnit): Promise<void> {
    unit.isDefending = true;
    this._gainEnergy(unit, 20);
    this._log(`${unit.name} 进入了防御姿态！`);
    this.emit("animation", { type: "defend", data: { target: unit } });
    await this._delay(300);
  }

  // ===== 自动战斗 AI =====

  private _autoPlayerAction(unit: BattleUnit): BattleAction {
    const enemies = this.getAliveEnemies();
    if (!enemies.length) return { type: "defend" };

    // 必杀技优先
    if (unit.ultimateSkill && unit.energy >= 100) {
      return {
        type: "ultimate",
        skillId: unit.ultimateSkill,
        targetId: enemies[0].id,
      };
    }

    // 最强技能
    const usable = unit.skills
      .map((sid) => DataManager.getSkill(sid))
      .filter(
        (s): s is SkillDef => !!s && !s.isUltimate && unit.mp >= s.mpCost,
      );

    if (usable.length > 0) {
      const best = usable.reduce((a, b) => (b.power > a.power ? b : a));
      const target = enemies.reduce((a, b) => (a.hp < b.hp ? a : b));
      return { type: "skill", skillId: best.id, targetId: target.id };
    }

    const target = enemies.reduce((a, b) => (a.hp < b.hp ? a : b));
    return { type: "attack", targetId: target.id };
  }

  // ===== 辅助方法 =====

  getAliveParty(): BattleUnit[] {
    return this.party.filter((p) => !p.isDead);
  }
  getAliveEnemies(): BattleUnit[] {
    return this.enemies.filter((e) => !e.isDead);
  }

  private _findTarget(
    caster: BattleUnit,
    targetId: string | undefined,
    hostile: boolean,
  ): BattleUnit | undefined {
    const pool = caster.isEnemy
      ? hostile
        ? this.party
        : this.enemies
      : hostile
        ? this.enemies
        : this.party;
    return (
      pool.find((u) => u.id === targetId && !u.isDead) ||
      pool.find((u) => !u.isDead)
    );
  }

  private _getSkillTargets(
    caster: BattleUnit,
    skill: SkillDef,
    targetId: string | undefined,
    hostile: boolean,
  ): BattleUnit[] {
    if (skill.target === "self") return [caster];
    if (skill.target === "all")
      return (
        hostile
          ? caster.isEnemy
            ? this.party
            : this.enemies
          : caster.isEnemy
            ? this.enemies
            : this.party
      ).filter((u) => !u.isDead);
    if (skill.target === "ally_all")
      return (caster.isEnemy ? this.enemies : this.party).filter(
        (u) => !u.isDead,
      );
    if (skill.target === "ally_single") {
      const t = this._findTarget(caster, targetId, false);
      return t ? [t] : [];
    }
    const t = this._findTarget(caster, targetId, hostile);
    return t ? [t] : [];
  }

  private _applyDamage(target: BattleUnit, amount: number): number {
    let dmg = Math.max(1, amount);

    // 护盾吸收
    if (target.shield > 0) {
      const absorbed = Math.min(target.shield, dmg);
      target.shield -= absorbed;
      dmg -= absorbed;
      if (target.shield <= 0) {
        this.emit("animation", { type: "shieldBreak", data: { target } });
      }
    }

    target.hp = Math.max(0, target.hp - dmg);
    if (target.hp === 0 && !target.isDead) {
      target.isDead = true;
      this._log(`💀 ${target.name} 被击败了！`);
      this.emit("unit-died", { unit: target });
      // 通知队友
      const allies = target.isEnemy ? this.enemies : this.party;
      for (const a of allies) {
        if (!a.isDead) this._checkPassive(a, "on_ally_death");
      }
    }
    // 被击后 hp_below_30 检查
    if (!target.isDead && target.hp / target.maxHp < 0.3) {
      this._checkPassive(target, "hp_below_30");
    }
    // 被击获能
    if (!target.isDead) this._gainEnergy(target, 5);
    return dmg;
  }

  private _gainEnergy(unit: BattleUnit, amount: number): void {
    const old = unit.energy;
    unit.energy = Math.min(unit.maxEnergy, unit.energy + amount);
    if (unit.energy !== old) {
      this.emit("energy-change", { unit, amount: unit.energy - old });
    }
  }

  // ===== 状态异常 =====

  private _tryApplyStatus(
    caster: BattleUnit,
    target: BattleUnit,
    skill: SkillDef,
  ): void {
    const se = skill.statusEffect!;
    if (Math.random() * 100 >= se.chance) return;
    if (target.statusEffects.some((e) => e.type === se.type)) return;

    const info = STATUS_EFFECT_INFO[se.type];
    target.statusEffects.push({
      type: se.type,
      duration: se.duration,
      power: se.power || 0,
      source: skill.name,
    });
    this._log(`${info.icon} ${target.name} 被施加了【${info.name}】状态！`);
    this.emit("status-applied", { target, status: se.type });
  }

  private _hasStatus(unit: BattleUnit, type: StatusEffectType): boolean {
    return unit.statusEffects.some((e) => e.type === type);
  }

  private _tickStatusEffects(): void {
    for (const unit of this.allUnits) {
      if (unit.isDead) continue;
      unit.statusEffects = unit.statusEffects.filter((e) => {
        if (e.type === "poison" || e.type === "burn" || e.type === "bleed") {
          const dot = Math.max(1, Math.round(unit.maxHp * e.power));
          this._applyDamage(unit, dot);
          const info = STATUS_EFFECT_INFO[e.type];
          this._log(
            `${info.icon} ${unit.name} 受到【${info.name}】伤害 ${dot}！`,
          );
        }
        e.duration--;
        if (e.duration <= 0) {
          const info = STATUS_EFFECT_INFO[e.type];
          this._log(`${unit.name} 的【${info.name}】状态消失了`);
          this.emit("status-removed", { target: unit, status: e.type });
          return false;
        }
        return true;
      });
    }
  }

  // ===== Buff 管理 =====

  private _applyBuffStat(unit: BattleUnit, stat: string, mult: number): void {
    const baseKey = `base${stat.charAt(0).toUpperCase()}${stat.slice(1)}`;
    const base = (unit as any)[baseKey];
    if (base !== undefined) (unit as any)[stat] = Math.round(base * mult);
  }

  private _tickBuffs(): void {
    for (const unit of this.allUnits) {
      if (unit.isDead) continue;
      unit.buffs = unit.buffs.filter((b) => {
        b.duration--;
        if (b.duration <= 0) {
          const baseKey = `base${b.stat.charAt(0).toUpperCase()}${b.stat.slice(1)}`;
          const base = (unit as any)[baseKey];
          if (base !== undefined) (unit as any)[b.stat] = base;
          this._log(`${unit.name} 的【${b.source}】效果消失了`);
          return false;
        }
        return true;
      });
    }
  }

  // ===== 被动技能 =====

  private async _checkPassive(
    unit: BattleUnit,
    trigger: string,
  ): Promise<void> {
    if (!unit.passive || unit.isDead) return;
    if (unit.passive.trigger !== trigger) return;

    const key = `${unit.id}_${trigger}`;
    if (trigger === "hp_below_30") {
      if (unit.hp / unit.maxHp >= 0.3) return;
      if (this._passiveTriggered.has(key)) return;
      this._passiveTriggered.add(key);
    }

    const p = unit.passive;
    this._log(`💡 ${unit.name} 的被动【${p.name}】发动了！`);
    this.emit("passive-triggered", { unit, passive: p });

    if (p.effect.type === "stat_boost" && p.effect.stat) {
      unit.buffs.push({
        stat: p.effect.stat,
        multiplier: p.effect.value,
        duration: p.effect.duration || 99,
        source: p.name,
      });
      this._applyBuffStat(unit, p.effect.stat, p.effect.value);
    } else if (p.effect.type === "energy_gain") {
      this._gainEnergy(unit, p.effect.value);
    } else if (p.effect.type === "heal") {
      const amt = Math.round(unit.maxHp * p.effect.value);
      unit.hp = Math.min(unit.maxHp, unit.hp + amt);
    }
  }

  // ===== 战斗结束检查 =====

  private _checkBattleEnd(): boolean {
    if (this.enemies.every((e) => e.isDead)) {
      this._setState("victory");
      this._log("\n🎉 战斗胜利！");
      this.emit("battle-end", { result: "victory" });
      this._emitUpdate();
      return true;
    }
    if (this.party.every((p) => p.isDead)) {
      this._setState("defeat");
      this._log("\n💔 战斗失败...");
      this.emit("battle-end", { result: "defeat" });
      this._emitUpdate();
      return true;
    }
    return false;
  }

  // ===== 单位创建 =====

  private _createPartyUnit(
    def: CharacterDef,
    position: FormationRow,
  ): BattleUnit {
    const stats = CharacterSystem.getComputedStats(def.id) ?? def.baseStats;
    const formEffect = TeamSystem.getFormationEffect(position);

    return {
      id: def.id,
      name: def.name,
      isEnemy: false,
      isBoss: false,
      skills: def.skills,
      ultimateSkill: def.ultimateSkill ?? null,
      passive: def.passive ?? null,
      ai: null,
      visual: def.visual,
      element: def.element,
      formation: position,
      hp: Math.round(stats.maxHp * (formEffect.hpMult ?? 1)),
      mp: stats.maxMp,
      maxHp: Math.round(stats.maxHp * (formEffect.hpMult ?? 1)),
      maxMp: stats.maxMp,
      atk: Math.round(stats.atk * (formEffect.atkMult ?? 1)),
      mag: Math.round(stats.mag * (formEffect.magMult ?? 1)),
      def: Math.round(stats.def * (formEffect.defMult ?? 1)),
      mdf: stats.mdf,
      spd: Math.round(stats.spd * (formEffect.spdMult ?? 1)),
      crit: stats.crit,
      critDmg: stats.critDmg,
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
      shield: 0,
    };
  }

  private _createEnemyUnit(def: EnemyDef): BattleUnit {
    return {
      id: def.id,
      name: def.name,
      isEnemy: true,
      isBoss: def.isBoss ?? false,
      skills: def.skills,
      ultimateSkill: def.ultimateSkill ?? null,
      passive: def.passive ?? null,
      ai: def.ai,
      visual: def.visual,
      element: def.element,
      formation: "front",
      hp: def.stats.maxHp,
      mp: def.stats.maxMp,
      maxHp: def.stats.maxHp,
      maxMp: def.stats.maxMp,
      atk: def.stats.atk,
      mag: def.stats.mag,
      def: def.stats.def,
      mdf: def.stats.mdf,
      spd: def.stats.spd,
      crit: def.stats.crit ?? 5,
      critDmg: def.stats.critDmg ?? 1.5,
      energy: 0,
      maxEnergy: 100,
      baseAtk: def.stats.atk,
      baseMag: def.stats.mag,
      baseDef: def.stats.def,
      baseMdf: def.stats.mdf,
      buffs: [],
      statusEffects: [],
      isDefending: false,
      isDead: false,
      shield: 0,
    };
  }

  // ===== 工具 =====

  private _setState(state: BattleState): void {
    const from = this.state;
    this.state = state;
    this.emit("state-change", { from, to: state });
  }

  private _log(msg: string): void {
    this.battleLog.push(msg);
    this.emit("log", { message: msg });
  }

  private _emitUpdate(): void {
    this.emit("update", {});
  }

  private _delay(base: number): Promise<void> {
    return new Promise((r) =>
      setTimeout(r, Math.round(base / this.speedMultiplier)),
    );
  }
}
