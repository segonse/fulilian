// 角色详情面板 — 装备管理 + 背包 + 属性查看
import { GameState, EXP_TABLE } from "../core/GameState";
import { PARTY_MEMBERS } from "../data/characters";
import { EQUIPMENTS, ITEMS, RARITY_COLOR } from "../data/items";
import { SKILLS } from "../data/skills";
import type { EquipSlot, EquipmentDef } from "../data/items";

const SLOT_LABELS: Record<EquipSlot, string> = {
  weapon: "🗡️ 武器",
  armor: "🛡️ 防具",
  accessory: "💍 饰品",
};

const CHAR_NAMES: Record<string, string> = {
  frieren: "芙莉蓮",
  fern: "费伦",
  stark: "修塔尔克",
};
const CHAR_ICONS: Record<string, string> = {
  frieren: "🧝‍♀️",
  fern: "🧙‍♀️",
  stark: "⚔️",
};

export class PartyPanel {
  private overlay: HTMLElement;
  private selectedCharId: string;
  private onClose: (() => void) | null = null;
  private currentTab: "stats" | "equip" | "items" = "stats";

  constructor() {
    this.selectedCharId = PARTY_MEMBERS[0].id;
    this.overlay = document.createElement("div");
    this.overlay.className = "party-panel-overlay";
  }

  open(onClose?: () => void): void {
    this.onClose = onClose || null;
    document.getElementById("ui-layer")!.appendChild(this.overlay);
    this.render();
  }

  close(): void {
    this.overlay.remove();
    if (this.onClose) this.onClose();
  }

  private render(): void {
    const gs = GameState.getInstance();
    const member = gs.partyState.find((p) => p.id === this.selectedCharId)!;
    const charDef = PARTY_MEMBERS.find((c) => c.id === this.selectedCharId)!;
    const scaled = gs
      .getScaledParty()
      .find((c) => c.id === this.selectedCharId)!;
    const expToNext = gs.getExpToNext(member.level);
    const expPct =
      expToNext > 0 ? Math.round((member.exp / expToNext) * 100) : 100;

    this.overlay.innerHTML = `
      <div class="pp-container">
        <div class="pp-header">
          <div class="pp-char-tabs">
            ${gs.partyState
              .map(
                (p) => `
              <button class="pp-char-tab ${p.id === this.selectedCharId ? "active" : ""}" data-cid="${p.id}">
                ${CHAR_ICONS[p.id] || ""} ${CHAR_NAMES[p.id] || p.id}
                <span class="pp-lv">Lv.${p.level}</span>
              </button>
            `,
              )
              .join("")}
          </div>
          <div class="pp-gold">💰 ${gs.gold}G</div>
          <button class="pp-close" id="pp-close">✕</button>
        </div>

        <div class="pp-body">
          <div class="pp-left">
            <div class="pp-portrait">
              <span class="pp-icon">${charDef.visual.icon}</span>
              <div class="pp-name">${charDef.name}</div>
              <div class="pp-role">${charDef.role} · ${charDef.element}</div>
            </div>
            <div class="pp-exp-bar">
              <div class="pp-exp-fill" style="width:${expPct}%"></div>
              <span class="pp-exp-text">EXP ${member.exp}/${expToNext}</span>
            </div>
            ${
              charDef.passive
                ? `<div class="pp-passive">
              <div class="pp-passive-title">被动: ${charDef.passive.name}</div>
              <div class="pp-passive-desc">${charDef.passive.description}</div>
            </div>`
                : ""
            }
          </div>

          <div class="pp-right">
            <div class="pp-tabs">
              <button class="pp-tab ${this.currentTab === "stats" ? "active" : ""}" data-tab="stats">属性</button>
              <button class="pp-tab ${this.currentTab === "equip" ? "active" : ""}" data-tab="equip">装备</button>
              <button class="pp-tab ${this.currentTab === "items" ? "active" : ""}" data-tab="items">背包</button>
            </div>
            <div class="pp-content" id="pp-content"></div>
          </div>
        </div>
      </div>
    `;

    // 绑定事件
    this.overlay
      .querySelector("#pp-close")!
      .addEventListener("click", () => this.close());

    this.overlay.querySelectorAll(".pp-char-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.selectedCharId = (btn as HTMLElement).dataset.cid!;
        this.render();
      });
    });

    this.overlay.querySelectorAll(".pp-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.currentTab = (btn as HTMLElement).dataset.tab as any;
        this.render();
      });
    });

    // 渲染当前标签页内容
    const contentEl = document.getElementById("pp-content")!;
    if (this.currentTab === "stats") {
      this.renderStats(contentEl, scaled, charDef);
    } else if (this.currentTab === "equip") {
      this.renderEquip(contentEl, member, gs);
    } else if (this.currentTab === "items") {
      this.renderItems(contentEl, gs);
    }
  }

  private renderStats(
    el: HTMLElement,
    scaled: (typeof PARTY_MEMBERS)[0],
    charDef: (typeof PARTY_MEMBERS)[0],
  ): void {
    const s = scaled.baseStats;
    const statRow = (label: string, value: number, base: number) => {
      const diff = value - base;
      const diffText =
        diff > 0
          ? `<span class="stat-bonus">+${diff}</span>`
          : diff < 0
            ? `<span class="stat-penalty">${diff}</span>`
            : "";
      return `<div class="pp-stat-row"><span class="pp-stat-label">${label}</span><span class="pp-stat-value">${value} ${diffText}</span></div>`;
    };
    const b = charDef.baseStats;

    let skillsHtml = '<div class="pp-skills-title">技能列表</div>';
    for (const sid of charDef.skills) {
      const sk = SKILLS[sid];
      if (!sk) continue;
      skillsHtml += `<div class="pp-skill-row"><span class="pp-skill-name">${sk.name}</span><span class="pp-skill-info">MP${sk.mpCost} · ${sk.description.slice(0, 20)}...</span></div>`;
    }
    if (charDef.ultimateSkill) {
      const ult = SKILLS[charDef.ultimateSkill];
      if (ult) {
        skillsHtml += `<div class="pp-skill-row ultimate"><span class="pp-skill-name">💠 ${ult.name}</span><span class="pp-skill-info">${ult.description.slice(0, 25)}...</span></div>`;
      }
    }

    el.innerHTML = `
      <div class="pp-stats-grid">
        ${statRow("HP", s.maxHp, b.maxHp)}
        ${statRow("MP", s.maxMp, b.maxMp)}
        ${statRow("攻击", s.atk, b.atk)}
        ${statRow("魔力", s.mag, b.mag)}
        ${statRow("防御", s.def, b.def)}
        ${statRow("魔防", s.mdf, b.mdf)}
        ${statRow("速度", s.spd, b.spd)}
        ${statRow("暴击", s.crit, b.crit)}
        ${statRow("暴伤", Math.round(s.critDmg * 100), Math.round(b.critDmg * 100))}
      </div>
      ${skillsHtml}
    `;
  }

  private renderEquip(
    el: HTMLElement,
    member: (typeof GameState.prototype.partyState)[0],
    gs: GameState,
  ): void {
    let html = '<div class="pp-equip-slots">';

    for (const slot of ["weapon", "armor", "accessory"] as EquipSlot[]) {
      const eq = gs.getEquipment(this.selectedCharId, slot);
      html += `
        <div class="pp-equip-slot">
          <div class="pp-slot-label">${SLOT_LABELS[slot]}</div>
          <div class="pp-slot-item ${eq ? "" : "empty"}">
            ${
              eq
                ? `
              <span class="pp-eq-icon">${eq.icon}</span>
              <span class="pp-eq-name" style="color:${RARITY_COLOR[eq.rarity]}">${eq.name}</span>
              <span class="pp-eq-stats">${Object.entries(eq.statBonus)
                .map(([k, v]) => `${k}${(v as number) > 0 ? "+" : ""}${v}`)
                .join(" ")}</span>
              <button class="pp-unequip-btn" data-slot="${slot}">卸下</button>
            `
                : '<span class="pp-eq-empty">空</span>'
            }
          </div>
        </div>
      `;
    }
    html += "</div>";

    // 背包中可装备的物品
    const equipable = gs.inventory.filter((s) => {
      const eq = EQUIPMENTS[s.itemId];
      return (
        eq && (!eq.restrictTo || eq.restrictTo.includes(this.selectedCharId))
      );
    });

    if (equipable.length > 0) {
      html +=
        '<div class="pp-equip-available"><div class="pp-section-title">可装备</div>';
      for (const slot of equipable) {
        const eq = EQUIPMENTS[slot.itemId];
        html += `
          <div class="pp-avail-item">
            <span class="pp-eq-icon">${eq.icon}</span>
            <span class="pp-eq-name" style="color:${RARITY_COLOR[eq.rarity]}">${eq.name}</span>
            <span class="pp-eq-stats">${Object.entries(eq.statBonus)
              .map(([k, v]) => `${k}${(v as number) > 0 ? "+" : ""}${v}`)
              .join(" ")}</span>
            <button class="pp-equip-btn" data-eid="${eq.id}">装备</button>
          </div>
        `;
      }
      html += "</div>";
    }

    el.innerHTML = html;

    // 绑定装备/卸下事件
    el.querySelectorAll(".pp-unequip-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const slot = (btn as HTMLElement).dataset.slot as EquipSlot;
        gs.unequip(this.selectedCharId, slot);
        this.render();
      });
    });

    el.querySelectorAll(".pp-equip-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const eid = (btn as HTMLElement).dataset.eid!;
        gs.equip(this.selectedCharId, eid);
        this.render();
      });
    });
  }

  private renderItems(el: HTMLElement, gs: GameState): void {
    if (gs.inventory.length === 0) {
      el.innerHTML = '<div class="pp-empty">背包为空</div>';
      return;
    }

    let html = '<div class="pp-item-list">';
    for (const slot of gs.inventory) {
      const item = ITEMS[slot.itemId];
      const equip = EQUIPMENTS[slot.itemId];
      const name = item?.name || equip?.name || slot.itemId;
      const icon = item?.icon || equip?.icon || "❓";
      const desc = item?.description || equip?.description || "";
      const rarity = item?.rarity || equip?.rarity || "common";

      html += `
        <div class="pp-item-row">
          <span class="pp-item-icon">${icon}</span>
          <div class="pp-item-info">
            <span class="pp-item-name" style="color:${RARITY_COLOR[rarity]}">${name}</span>
            <span class="pp-item-desc">${desc}</span>
          </div>
          <span class="pp-item-count">×${slot.count}</span>
        </div>
      `;
    }
    html += "</div>";
    el.innerHTML = html;
  }
}
