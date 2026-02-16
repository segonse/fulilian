// 战斗 HUD — 行动顺序条、能量条、必杀技、倍速/自动、状态异常显示
import { SKILLS } from "../data/skills";
import { STATUS_EFFECT_INFO } from "../data/types";
import type { BattleUnit, BattleAction, SkillDef } from "../data/types";
import type { BattleManager } from "../battle/BattleManager";
import { eventBus } from "../core/EventBus";

const ELEMENT_ICON: Record<string, string> = {
  fire: "🔥",
  ice: "❄️",
  thunder: "⚡",
  light: "☀️",
  dark: "🌙",
  none: "",
};

export class BattleHUD {
  private container: HTMLElement;
  private battle: BattleManager;
  private selectedAction: "attack" | "skill" | null = null;
  private selectedSkillId: string | null = null;
  private onTargetSelect: ((targetId: string) => void) | null = null;

  constructor(battle: BattleManager) {
    this.battle = battle;
    this.container = document.getElementById("ui-layer")!;
    this.container.innerHTML = "";
    this.container.className = "battle-hud";
    this.buildLayout();
  }

  private buildLayout(): void {
    this.container.innerHTML = `
      <div class="hud-top">
        <div class="hud-top-row">
          <div id="turn-indicator" class="turn-indicator"></div>
          <div class="battle-controls">
            <button class="btn btn-ctrl" id="btn-speed">1x</button>
            <button class="btn btn-ctrl" id="btn-auto">AUTO</button>
          </div>
        </div>
        <div id="turn-order-bar" class="turn-order-bar"></div>
      </div>
      <div class="hud-bottom">
        <div class="hud-party" id="hud-party"></div>
        <div class="hud-bottom-main">
          <div id="action-menu" class="action-menu"></div>
          <div id="battle-log" class="battle-log"></div>
        </div>
      </div>
      <div id="overlay" class="overlay"></div>
    `;
    // 绑定倍速/自动按钮
    this.bindControls();
  }

  private bindControls(): void {
    document.getElementById("btn-speed")!.onclick = () => {
      const speeds = [1, 2, 3];
      const idx = speeds.indexOf(this.battle.speedMultiplier);
      this.battle.speedMultiplier = speeds[(idx + 1) % speeds.length];
      document.getElementById("btn-speed")!.textContent =
        `${this.battle.speedMultiplier}x`;
    };
    document.getElementById("btn-auto")!.onclick = () => {
      this.battle.isAuto = !this.battle.isAuto;
      const btn = document.getElementById("btn-auto")!;
      btn.classList.toggle("active", this.battle.isAuto);
      btn.textContent = this.battle.isAuto ? "AUTO ✓" : "AUTO";
      // 如果当前是玩家回合且刚开启自动，立即触发自动行动
      if (this.battle.isAuto && this.battle.state === "player_turn") {
        const unit = this.battle.getCurrentUnit();
        if (unit && !unit.isEnemy) {
          this.battle.submitAction({ type: "attack" });
        }
      }
    };
  }

  render(): void {
    this.renderTurnOrderBar();
    this.renderPartyStatus();
    this.renderActionMenu();
    this.renderBattleLog();
    this.renderTurnIndicator();
    this.renderOverlay();
  }

  // ===== 行动顺序条 =====
  private renderTurnOrderBar(): void {
    const el = document.getElementById("turn-order-bar")!;
    el.innerHTML = "";
    const current = this.battle.getCurrentUnit();

    for (const unit of this.battle.turnOrder) {
      if (unit.isDead) continue;
      const isCurrent = current && current.id === unit.id;
      const elemIcon = ELEMENT_ICON[unit.element] || "";
      const statusIcons = unit.statusEffects
        .map((e) => STATUS_EFFECT_INFO[e.type].icon)
        .join("");
      el.innerHTML += `
        <div class="turn-order-unit ${isCurrent ? "current" : ""} ${unit.isEnemy ? "enemy" : "ally"}">
          <span class="to-icon">${unit.visual.icon}</span>
          <span class="to-name">${unit.name}</span>
          <span class="to-elem">${elemIcon}</span>
          ${statusIcons ? `<span class="to-status">${statusIcons}</span>` : ""}
        </div>
      `;
    }
  }

  private renderPartyStatus(): void {
    const el = document.getElementById("hud-party")!;
    el.innerHTML = "";
    const current = this.battle.getCurrentUnit();

    for (const m of this.battle.party) {
      const hpPct = Math.round((m.hp / m.maxHp) * 100);
      const mpPct = Math.round((m.mp / m.maxMp) * 100);
      const energyPct = Math.round((m.energy / m.maxEnergy) * 100);
      const hpClass = hpPct <= 25 ? "danger" : hpPct <= 50 ? "warning" : "";
      const active =
        current && current.id === m.id && !m.isEnemy ? "active" : "";
      const dead = m.isDead ? "dead" : "";
      const elemIcon = ELEMENT_ICON[m.element] || "";
      const statusIcons = m.statusEffects
        .map((e) => STATUS_EFFECT_INFO[e.type].icon)
        .join(" ");

      el.innerHTML += `
        <div class="party-status ${active} ${dead}">
          <div class="ps-header">
            <span class="ps-name">${elemIcon} ${m.name}</span>
            ${statusIcons ? `<span class="ps-status">${statusIcons}</span>` : ""}
          </div>
          <div class="ps-bars">
            <div class="bar-container"><div class="hp-bar ${hpClass}" style="width:${hpPct}%"></div><span class="bar-text">HP ${m.hp}/${m.maxHp}</span></div>
            <div class="bar-container small"><div class="mp-bar" style="width:${mpPct}%"></div><span class="bar-text">MP ${m.mp}/${m.maxMp}</span></div>
            <div class="bar-container small energy"><div class="energy-bar" style="width:${energyPct}%"></div><span class="bar-text">EN ${m.energy}/${m.maxEnergy}</span></div>
          </div>
        </div>
      `;
    }
  }

  private renderActionMenu(): void {
    const el = document.getElementById("action-menu")!;
    el.innerHTML = "";
    const unit = this.battle.getCurrentUnit();

    if (!unit || unit.isEnemy || this.battle.state !== "player_turn") {
      const text =
        this.battle.state === "animating" ? "执行中..." : "等待中...";
      el.innerHTML = `<div class="waiting-text">${text}</div>`;
      return;
    }

    if (this.selectedAction === "attack") {
      el.innerHTML = `
        <div class="action-hint">👆 点击敌人选择攻击目标</div>
        <button class="btn btn-cancel" id="btn-cancel">取消</button>
      `;
      document.getElementById("btn-cancel")!.onclick = () => {
        this.selectedAction = null;
        this.disableTargetSelect();
        this.render();
      };
      this.enableTargetSelect((id) => {
        this.battle.submitAction({ type: "attack", targetId: id });
        this.selectedAction = null;
        this.disableTargetSelect();
      });
      return;
    }

    if (this.selectedAction === "skill") {
      if (!this.selectedSkillId) {
        this.renderSkillList(unit);
        return;
      }

      const sk = SKILLS[this.selectedSkillId];
      const actionType = sk.isUltimate ? "ultimate" : "skill";
      if (
        sk.target === "self" ||
        sk.target === "ally_all" ||
        sk.target === "all"
      ) {
        this.battle.submitAction({
          type: actionType,
          skillId: this.selectedSkillId,
        });
        this.selectedAction = null;
        this.selectedSkillId = null;
        return;
      }

      el.innerHTML = `
        <div class="action-hint">👆 选择【${sk.name}】的目标</div>
        <button class="btn btn-cancel" id="btn-cancel2">取消</button>
      `;
      document.getElementById("btn-cancel2")!.onclick = () => {
        this.selectedAction = null;
        this.selectedSkillId = null;
        this.disableTargetSelect();
        this.render();
      };
      this.enableTargetSelect((id) => {
        this.battle.submitAction({
          type: actionType,
          skillId: this.selectedSkillId!,
          targetId: id,
        });
        this.selectedAction = null;
        this.selectedSkillId = null;
        this.disableTargetSelect();
      });
      return;
    }

    // 主菜单
    const hasUlt = unit.ultimateSkill && unit.energy >= 100;
    const ultSkill = unit.ultimateSkill ? SKILLS[unit.ultimateSkill] : null;
    el.innerHTML = `
      <div class="action-title">${ELEMENT_ICON[unit.element] || ""} ${unit.name} 的回合</div>
      <div class="action-buttons">
        <button class="btn btn-attack" id="btn-atk">⚔️ 攻击</button>
        <button class="btn btn-skill-menu" id="btn-sk">✨ 技能</button>
        <button class="btn btn-defend" id="btn-def">🛡️ 防御</button>
        ${hasUlt && ultSkill ? `<button class="btn btn-ultimate" id="btn-ult">💠 ${ultSkill.name}</button>` : ""}
      </div>
    `;
    document.getElementById("btn-atk")!.onclick = () => {
      this.selectedAction = "attack";
      this.render();
    };
    document.getElementById("btn-sk")!.onclick = () => {
      this.selectedAction = "skill";
      this.selectedSkillId = null;
      this.render();
    };
    document.getElementById("btn-def")!.onclick = () => {
      this.selectedAction = null;
      this.battle.submitAction({ type: "defend" });
    };
    if (hasUlt && ultSkill) {
      document.getElementById("btn-ult")!.onclick = () => {
        this.selectedAction = "skill";
        this.selectedSkillId = unit.ultimateSkill!;
        this.render();
      };
    }
  }

  private renderSkillList(unit: BattleUnit): void {
    const el = document.getElementById("action-menu")!;
    const targetLabel = (t: string) =>
      ({ single: "单体", all: "全体", self: "自身", ally_all: "全体友方" })[
        t
      ] || t;
    const typeLabel = (t: string) => (t === "physical" ? "⚔️ 物理" : "✨ 魔法");
    const effectLabel = (e: string) =>
      ({ damage: "伤害", heal: "回复", buff: "增益", debuff: "减益" })[e] || e;
    const elemLabel = (e?: string) =>
      e && e !== "none" ? ELEMENT_ICON[e] || "" : "";

    let html = '<div class="skill-list">';
    for (const sid of unit.skills) {
      const sk = SKILLS[sid];
      if (!sk) continue;
      const ok = unit.mp >= sk.mpCost;
      html += `
        <div class="skill-item ${ok ? "" : "disabled"}">
          <button class="btn btn-skill ${ok ? "" : "disabled"}" data-sid="${sid}" ${ok ? "" : "disabled"}>
            <span class="skill-name">${elemLabel(sk.element)} ${sk.name}</span>
            <span class="mp-cost">MP ${sk.mpCost}</span>
          </button>
          <div class="skill-tooltip">
            <div class="tooltip-title">${sk.name}</div>
            <div class="tooltip-tags">
              <span class="tag tag-type">${typeLabel(sk.type)}</span>
              <span class="tag tag-target">${targetLabel(sk.target)}</span>
              <span class="tag tag-effect">${effectLabel(sk.effect)}</span>
              ${sk.element && sk.element !== "none" ? `<span class="tag tag-element">${ELEMENT_ICON[sk.element]} ${sk.element}</span>` : ""}
              ${sk.hits && sk.hits > 1 ? `<span class="tag tag-hits">${sk.hits}连击</span>` : ""}
            </div>
            <div class="tooltip-desc">${sk.description}</div>
            ${sk.power > 0 ? `<div class="tooltip-power">威力: ${Math.round(sk.power * 100)}%</div>` : ""}
            ${sk.statusEffect ? `<div class="tooltip-status">${STATUS_EFFECT_INFO[sk.statusEffect.type].icon} ${sk.statusEffect.chance}%概率附加${STATUS_EFFECT_INFO[sk.statusEffect.type].name}</div>` : ""}
            ${sk.buff ? `<div class="tooltip-buff">${sk.buff.multiplier > 1 ? "↑" : "↓"} ${{ atk: "攻击力", mag: "魔法力", def: "防御力", mdf: "魔防" }[sk.buff.stat]} ×${sk.buff.multiplier} (${sk.buff.duration}回合)</div>` : ""}
          </div>
        </div>
      `;
    }
    html += `<button class="btn btn-cancel" id="btn-back">返回</button></div>`;
    el.innerHTML = html;

    el.querySelectorAll(".btn-skill:not(.disabled)").forEach((btn) => {
      (btn as HTMLElement).onclick = () =>
        this.onSkillPicked((btn as HTMLElement).dataset.sid!);
    });
    document.getElementById("btn-back")!.onclick = () => {
      this.selectedAction = null;
      this.selectedSkillId = null;
      this.render();
    };
  }

  private onSkillPicked(skillId: string): void {
    this.selectedSkillId = skillId;
    const sk = SKILLS[skillId];
    const actionType = sk.isUltimate ? "ultimate" : "skill";
    if (
      sk.target === "self" ||
      sk.target === "ally_all" ||
      sk.target === "all"
    ) {
      this.battle.submitAction({ type: actionType, skillId });
      this.selectedAction = null;
      this.selectedSkillId = null;
    } else {
      this.render();
    }
  }

  // 目标选择 — 通知 BattleRenderer 高亮敌人
  enableTargetSelect(callback: (targetId: string) => void): void {
    this.onTargetSelect = callback;
    eventBus.emit("enable-target-select", callback);
  }

  disableTargetSelect(): void {
    this.onTargetSelect = null;
    eventBus.emit("disable-target-select");
  }

  private renderBattleLog(): void {
    const el = document.getElementById("battle-log")!;
    el.innerHTML = "";
    const logs = this.battle.battleLog.slice(-8);
    for (const msg of logs) {
      el.innerHTML += `<div class="log-line">${msg}</div>`;
    }
    el.scrollTop = el.scrollHeight;
  }

  private renderTurnIndicator(): void {
    const el = document.getElementById("turn-indicator")!;
    const unit = this.battle.getCurrentUnit();
    el.textContent = unit
      ? `第 ${this.battle.roundNumber} 回合 — ${unit.name} 的行动`
      : `第 ${this.battle.roundNumber} 回合`;
  }

  private renderOverlay(): void {
    const overlay = document.getElementById("overlay")!;
    if (this.battle.state === "victory") {
      overlay.className = "overlay show victory";
      overlay.innerHTML = `<div class="overlay-content"><h2>🎉 战斗胜利！</h2><p>芙莉蓮一行击败了敌人</p><button class="btn btn-primary" id="btn-next">继续</button></div>`;
      document.getElementById("btn-next")!.onclick = () =>
        eventBus.emit("battle-end", "victory");
    } else if (this.battle.state === "defeat") {
      overlay.className = "overlay show defeat";
      overlay.innerHTML = `<div class="overlay-content"><h2>💔 战斗失败</h2><p>芙莉蓮一行被击败了...</p><button class="btn btn-primary" id="btn-retry">重新挑战</button></div>`;
      document.getElementById("btn-retry")!.onclick = () =>
        eventBus.emit("battle-end", "defeat");
    } else {
      overlay.className = "overlay";
      overlay.innerHTML = "";
    }
  }

  destroy(): void {
    this.disableTargetSelect();
    this.container.innerHTML = "";
  }
}
