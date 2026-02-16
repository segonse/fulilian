// 回合制战斗系统核心（TypeScript 版）
import { SKILLS } from '../data/skills';
import type {
  BattleUnit, BattleAction, CharacterDef, EnemyGroupDef,
  AnimationEventType, AnimationEventData, ActiveBuff, SkillDef,
} from '../data/types';

function createBattleUnit(data: CharacterDef | any, isEnemy: boolean): BattleUnit {
  const stats = isEnemy ? { ...data.stats } : { ...data.baseStats };
  return {
    id: data.id,
    name: data.name,
    isEnemy,
    isBoss: data.isBoss || false,
    skills: data.skills,
    ai: data.ai || null,
    visual: data.visual,
    hp: stats.maxHp, mp: stats.maxMp,
    maxHp: stats.maxHp, maxMp: stats.maxMp,
    atk: stats.atk, mag: stats.mag, def: stats.def, mdf: stats.mdf, spd: stats.spd,
    baseAtk: stats.atk, baseMag: stats.mag, baseDef: stats.def, baseMdf: stats.mdf,
    buffs: [], isDefending: false, isDead: false,
  };
}

export type OnUpdateFn = () => void;
export type OnAnimationFn = (eventType: AnimationEventType, data: AnimationEventData) => Promise<void>;

export class BattleManager {
  party: BattleUnit[];
  enemies: BattleUnit[];
  allUnits: BattleUnit[];
  turnOrder: BattleUnit[] = [];
  currentTurnIndex = 0;
  roundNumber = 0;
  battleLog: string[] = [];
  state: 'preparing' | 'player_turn' | 'enemy_turn' | 'animating' | 'victory' | 'defeat' = 'preparing';
  onUpdate: OnUpdateFn;
  onAnimation: OnAnimationFn | null = null;

  constructor(party: CharacterDef[], enemyGroup: EnemyGroupDef, onUpdate: OnUpdateFn) {
    this.party = party.map((c) => createBattleUnit(c, false));
    this.enemies = enemyGroup.enemies.map((e) => createBattleUnit(e, true));
    this.allUnits = [...this.party, ...this.enemies];
    this.onUpdate = onUpdate;
  }

  async start(): Promise<void> {
    this.log(`⚔️ 遭遇了 ${this.enemies.map((e) => e.name).join('、')}！`);
    await this.nextRound();
  }

  async nextRound(): Promise<void> {
    this.roundNumber++;
    this.log(`\n— 第 ${this.roundNumber} 回合 —`);
    this.allUnits.forEach((u) => (u.isDefending = false));
    this.turnOrder = this.allUnits.filter((u) => !u.isDead).sort((a, b) => b.spd - a.spd);
    this.currentTurnIndex = 0;
    await this.processNextTurn();
  }

  async processNextTurn(): Promise<void> {
    if (this.checkBattleEnd()) return;
    while (this.currentTurnIndex < this.turnOrder.length && this.turnOrder[this.currentTurnIndex].isDead) {
      this.currentTurnIndex++;
    }
    if (this.currentTurnIndex >= this.turnOrder.length) {
      this.tickBuffs();
      await this.nextRound();
      return;
    }
    const unit = this.turnOrder[this.currentTurnIndex];
    if (unit.isEnemy) {
      this.state = 'enemy_turn';
      this.onUpdate();
      await this.delay(400);
      await this.executeEnemyAI(unit);
      this.currentTurnIndex++;
      await this.processNextTurn();
    } else {
      this.state = 'player_turn';
      this.onUpdate();
    }
  }

  getCurrentUnit(): BattleUnit | null {
    return this.currentTurnIndex < this.turnOrder.length ? this.turnOrder[this.currentTurnIndex] : null;
  }

  async submitAction(action: BattleAction): Promise<void> {
    const unit = this.getCurrentUnit();
    if (!unit || unit.isEnemy || this.state === 'animating') return;
    this.state = 'animating';

    if (action.type === 'defend') {
      await this.executeDefend(unit);
    } else if (action.type === 'attack') {
      const target = this.findTarget(unit, action.targetId, true);
      if (target) await this.executeBasicAttack(unit, target);
    } else if (action.type === 'skill') {
      const skill = SKILLS[action.skillId!];
      if (!skill) { this.state = 'player_turn'; return; }
      if (unit.mp < skill.mpCost) {
        this.log(`${unit.name} 的魔力不足！`);
        this.state = 'player_turn';
        this.onUpdate();
        return;
      }
      await this.executeSkill(unit, skill, action.targetId);
    }
    this.onUpdate();
    this.currentTurnIndex++;
    await this.processNextTurn();
  }

  // ===== 执行动作 =====

  async executeBasicAttack(attacker: BattleUnit, target: BattleUnit): Promise<void> {
    const isPhysical = attacker.mag <= attacker.atk;
    const atkStat = isPhysical ? attacker.atk : attacker.mag;
    const defStat = isPhysical ? target.def : target.mdf;
    const damage = Math.max(1, Math.round(atkStat - defStat * 0.5));
    const actual = this.applyDamage(target, damage);
    this.log(`${attacker.name} 对 ${target.name} 发动${isPhysical ? '物理' : '魔法'}攻击，造成 ${actual} 点伤害！`);
    await this.emitAnim(isPhysical ? 'physicalAttack' : 'magicalAttack', { attacker, target, damage: actual, isPhysical });
    if (target.isDead) await this.emitAnim('death', { target });
  }

  async executeSkill(unit: BattleUnit, skill: SkillDef, targetId?: string): Promise<void> {
    unit.mp -= skill.mpCost;

    if (skill.effect === 'damage') {
      const targets = this.getSkillTargets(unit, skill, targetId, true);
      const hits = skill.hits || 1;
      const isAoe = skill.target === 'all';

      if (isAoe) {
        const damages: number[] = [];
        for (const t of targets) {
          let total = 0;
          for (let i = 0; i < hits; i++) {
            const as = skill.type === 'physical' ? unit.atk : unit.mag;
            const ds = skill.type === 'physical' ? t.def : t.mdf;
            total += this.applyDamage(t, Math.max(1, Math.round(as * skill.power - ds * 0.5)));
          }
          damages.push(total);
          this.log(`${unit.name} 对 ${t.name} 使用了【${skill.name}】，造成 ${total} 点伤害！`);
        }
        await this.emitAnim('aoeAttack', { attacker: unit, targets, damages, skill });
        for (const t of targets) { if (t.isDead) await this.emitAnim('death', { target: t }); }
      } else {
        for (const t of targets) {
          let total = 0;
          for (let i = 0; i < hits; i++) {
            const as = skill.type === 'physical' ? unit.atk : unit.mag;
            const ds = skill.type === 'physical' ? t.def : t.mdf;
            total += this.applyDamage(t, Math.max(1, Math.round(as * skill.power - ds * 0.5)));
          }
          this.log(`${unit.name} 对 ${t.name} 使用了【${skill.name}】，${hits > 1 ? `${hits}次攻击共` : ''}造成 ${total} 点伤害！`);
          await this.emitAnim(skill.type === 'physical' ? 'physicalSkill' : 'magicalSkill', { attacker: unit, target: t, damage: total, skill });
          if (t.isDead) await this.emitAnim('death', { target: t });
        }
      }
    } else if (skill.effect === 'buff') {
      const targets = this.getSkillTargets(unit, skill, undefined, false);
      for (const t of targets) {
        t.buffs.push({ stat: skill.buff!.stat, multiplier: skill.buff!.multiplier, duration: skill.buff!.duration, source: skill.name });
        this.applyBuffStat(t, skill.buff!.stat, skill.buff!.multiplier);
        const sn = this.statName(skill.buff!.stat);
        this.log(`${unit.name} 使用了【${skill.name}】，${t.name} 的 ${sn} ${skill.buff!.multiplier > 1 ? '提升' : '降低'}了！`);
        await this.emitAnim('buff', { caster: unit, target: t, skill, isPositive: skill.buff!.multiplier > 1, statName: sn });
      }
    } else if (skill.effect === 'debuff') {
      const targets = this.getSkillTargets(unit, skill, targetId, true);
      for (const t of targets) {
        let dmg = 0;
        if (skill.power > 0) {
          const as = skill.type === 'physical' ? unit.atk : unit.mag;
          const ds = skill.type === 'physical' ? t.def : t.mdf;
          dmg = this.applyDamage(t, Math.max(1, Math.round(as * skill.power - ds * 0.5)));
        }
        t.buffs.push({ stat: skill.buff!.stat, multiplier: skill.buff!.multiplier, duration: skill.buff!.duration, source: skill.name });
        this.applyBuffStat(t, skill.buff!.stat, skill.buff!.multiplier);
        const sn = this.statName(skill.buff!.stat);
        this.log(`${unit.name} 对 ${t.name} 使用了【${skill.name}】，${t.name} 的 ${sn} 降低了！`);
        await this.emitAnim('debuff', { caster: unit, target: t, skill, damage: dmg, statName: sn });
        if (t.isDead) await this.emitAnim('death', { target: t });
      }
    } else if (skill.effect === 'heal') {
      const amt = Math.round(unit.mag * skill.power);
      unit.hp = Math.min(unit.maxHp, unit.hp + amt);
      this.log(`${unit.name} 使用了【${skill.name}】，恢复了 ${amt} 点生命！`);
      await this.emitAnim('heal', { caster: unit, target: unit, healAmount: amt });
    }
  }

  async executeDefend(unit: BattleUnit): Promise<void> {
    unit.isDefending = true;
    this.log(`${unit.name} 进入了防御姿态！`);
    await this.emitAnim('defend', { target: unit });
  }

  // ===== 敌人 AI =====
  async executeEnemyAI(enemy: BattleUnit): Promise<void> {
    const skills = enemy.skills.map((sid) => SKILLS[sid]).filter(Boolean);
    const alive = this.party.filter((u) => !u.isDead);
    if (!alive.length) return;

    let skill: SkillDef | undefined;
    let target: BattleUnit | undefined;

    if (enemy.ai === 'smart') {
      const ratio = enemy.hp / enemy.maxHp;
      const heal = skills.find((s) => s.effect === 'heal');
      if (ratio < 0.3 && heal) {
        skill = heal; target = enemy;
      } else if (alive.length >= 2 && Math.random() < 0.4) {
        skill = skills.find((s) => s.target === 'all') || skills[0];
        target = alive[Math.floor(Math.random() * alive.length)];
      } else {
        const dmgSkills = skills.filter((s) => s.effect === 'damage');
        skill = dmgSkills[Math.floor(Math.random() * dmgSkills.length)];
        target = alive.reduce((a, b) => (a.hp < b.hp ? a : b));
      }
    } else {
      skill = skills[Math.floor(Math.random() * skills.length)];
      target = alive[Math.floor(Math.random() * alive.length)];
    }

    if (skill) await this.executeSkill(enemy, skill, target?.id);
  }

  // ===== 辅助方法 =====

  private getSkillTargets(caster: BattleUnit, skill: SkillDef, targetId: string | undefined, isHostile: boolean): BattleUnit[] {
    if (skill.target === 'self') return [caster];
    if (skill.target === 'all') return this.getPool(caster, isHostile).filter((u) => !u.isDead);
    if (skill.target === 'ally_all') return (caster.isEnemy ? this.enemies : this.party).filter((u) => !u.isDead);
    const t = this.findTarget(caster, targetId, isHostile);
    return t ? [t] : [];
  }

  private getPool(caster: BattleUnit, isHostile: boolean): BattleUnit[] {
    return caster.isEnemy
      ? (isHostile ? this.party : this.enemies)
      : (isHostile ? this.enemies : this.party);
  }

  findTarget(caster: BattleUnit, targetId: string | undefined, isHostile: boolean): BattleUnit | undefined {
    const pool = this.getPool(caster, isHostile);
    return pool.find((u) => u.id === targetId && !u.isDead) || pool.find((u) => !u.isDead);
  }

  private applyDamage(target: BattleUnit, raw: number): number {
    let dmg = target.isDefending ? Math.round(raw * 0.5) : raw;
    dmg = Math.max(1, dmg);
    target.hp = Math.max(0, target.hp - dmg);
    if (target.hp === 0) {
      target.isDead = true;
      this.log(`💀 ${target.name} 被击败了！`);
    }
    return dmg;
  }

  private applyBuffStat(unit: BattleUnit, stat: string, mult: number): void {
    const base = (unit as any)[`base${stat.charAt(0).toUpperCase()}${stat.slice(1)}`];
    if (base !== undefined) (unit as any)[stat] = Math.round(base * mult);
  }

  private tickBuffs(): void {
    for (const unit of this.allUnits) {
      if (unit.isDead) continue;
      unit.buffs = unit.buffs.filter((b) => {
        b.duration--;
        if (b.duration <= 0) {
          const base = (unit as any)[`base${b.stat.charAt(0).toUpperCase()}${b.stat.slice(1)}`];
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
      this.state = 'victory';
      this.log('\n🎉 战斗胜利！');
      this.onUpdate();
      return true;
    }
    if (this.party.every((p) => p.isDead)) {
      this.state = 'defeat';
      this.log('\n💔 战斗失败...');
      this.onUpdate();
      return true;
    }
    return false;
  }

  getAliveEnemies(): BattleUnit[] { return this.enemies.filter((e) => !e.isDead); }
  getAliveParty(): BattleUnit[] { return this.party.filter((p) => !p.isDead); }

  private statName(stat: string): string {
    const m: Record<string, string> = { atk: '攻击力', mag: '魔法力', def: '防御力', mdf: '魔法防御', spd: '速度' };
    return m[stat] || stat;
  }

  log(msg: string): void { this.battleLog.push(msg); }

  private async emitAnim(type: AnimationEventType, data: AnimationEventData): Promise<void> {
    if (this.onAnimation) {
      await this.onAnimation(type, data);
      this.onUpdate();
    }
  }

  private delay(ms: number): Promise<void> { return new Promise((r) => setTimeout(r, ms)); }
}
