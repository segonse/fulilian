// 背包画面 — 装备管理（查看/装备/强化/分解）
import { Container, Graphics, Text } from "pixi.js";
import gsap from "gsap";
import type { GameScene } from "../core/SceneManager";
import { GameApp } from "../core/GameApp";
import {
  EquipmentSystem,
  type EquipmentTemplate,
} from "../systems/EquipmentSystem";
import { CharacterSystem } from "../systems/CharacterSystem";
import { SaveManager, type SaveEquipmentInstance } from "../core/SaveManager";
import { Theme } from "../ui/theme/Theme";
import type { EquipSlot } from "../data/types.new";

// 稀有度颜色
const RARITY_COLOR: Record<string, number> = {
  common: 0x94a3b8,
  rare: 0x60a5fa,
  epic: 0xa855f7,
  legendary: 0xfbbf24,
};

// 标签页
type TabId = "all" | "weapon" | "armor" | "accessory";
const TABS: { id: TabId; label: string }[] = [
  { id: "all", label: "全部" },
  { id: "weapon", label: "武器" },
  { id: "armor", label: "防具" },
  { id: "accessory", label: "饰品" },
];

export class InventoryScreen implements GameScene {
  name = "inventory";
  container = new Container();

  private _currentTab: TabId = "all";
  private _selectedInst: SaveEquipmentInstance | null = null;
  private _detailPanel: Container | null = null;

  async init(): Promise<void> {
    const { width: W, height: H } = GameApp.instance;

    // 背景
    const bg = new Graphics();
    bg.rect(0, 0, W, H);
    bg.fill({ color: Theme.colors.bg });
    this.container.addChild(bg);

    this._buildTopBar(W);
    this._buildTabs(W);
    this._buildItemGrid(W, H);
    this._buildBackBtn();
  }

  update(_delta: number): void {}

  destroy(): void {
    this._detailPanel = null;
    this.container.destroy({ children: true });
    this.container = new Container();
  }

  // ===== 顶部栏 =====

  private _buildTopBar(W: number): void {
    const bar = new Graphics();
    bar.rect(0, 0, W, 44);
    bar.fill({ color: Theme.colors.surface, alpha: 0.85 });
    this.container.addChild(bar);

    const title = new Text({
      text: "背包",
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 18,
        fill: Theme.colors.textPrimary,
      },
    });
    title.anchor.set(0.5, 0.5);
    title.x = W / 2;
    title.y = 22;
    this.container.addChild(title);

    // 金币
    const gold = SaveManager.data?.currencies.gold ?? 0;
    const goldText = new Text({
      text: `💰 ${gold}`,
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 13,
        fill: Theme.colors.gold,
      },
    });
    goldText.x = W - 120;
    goldText.y = 14;
    this.container.addChild(goldText);
  }

  // ===== 标签页 =====

  private _buildTabs(W: number): void {
    const tabContainer = new Container();
    tabContainer.y = 52;

    TABS.forEach((tab, i) => {
      const tw = 80;
      const btn = new Container();
      btn.x = 12 + i * (tw + 6);

      const isActive = tab.id === this._currentTab;
      const bg = new Graphics();
      bg.roundRect(0, 0, tw, 28, 6);
      bg.fill({
        color: isActive ? Theme.colors.primary : Theme.colors.surface,
        alpha: isActive ? 0.7 : 0.4,
      });
      btn.addChild(bg);

      const label = new Text({
        text: tab.label,
        style: {
          fontFamily: Theme.fonts.body,
          fontSize: 11,
          fill: isActive ? 0xffffff : Theme.colors.textDim,
        },
      });
      label.anchor.set(0.5);
      label.x = tw / 2;
      label.y = 14;
      btn.addChild(label);

      btn.eventMode = "static";
      btn.cursor = "pointer";
      btn.on("pointertap", () => {
        this._currentTab = tab.id;
        this._selectedInst = null;
        this._rebuild();
      });

      tabContainer.addChild(btn);
    });

    this.container.addChild(tabContainer);
  }

  // ===== 装备网格 =====

  private _buildItemGrid(W: number, H: number): void {
    const allInst = SaveManager.data?.equipmentInstances ?? [];
    const filtered =
      this._currentTab === "all"
        ? allInst
        : allInst.filter((inst) => {
            const tpl = EquipmentSystem.getTemplate(inst.equipId);
            return tpl && tpl.slot === this._currentTab;
          });

    const grid = new Container();
    grid.y = 90;

    const cardW = 90;
    const cardH = 100;
    const gap = 8;
    const cols = Math.floor((W * 0.55) / (cardW + gap));

    if (filtered.length === 0) {
      const emptyText = new Text({
        text: "暂无装备\n通过战斗获取装备掉落吧！",
        style: {
          fontFamily: Theme.fonts.body,
          fontSize: 13,
          fill: Theme.colors.textMuted,
          align: "center",
        },
      });
      emptyText.anchor.set(0.5, 0);
      emptyText.x = W * 0.275;
      emptyText.y = 80;
      grid.addChild(emptyText);
    }

    filtered.forEach((inst, i) => {
      const tpl = EquipmentSystem.getTemplate(inst.equipId);
      if (!tpl) return;

      const col = i % cols;
      const row = Math.floor(i / cols);

      const card = new Container();
      card.x = 12 + col * (cardW + gap);
      card.y = row * (cardH + gap);

      const isSelected = this._selectedInst?.instanceId === inst.instanceId;
      const rarityColor = RARITY_COLOR[tpl.rarity] ?? 0x94a3b8;

      const cardBg = new Graphics();
      cardBg.roundRect(0, 0, cardW, cardH, 6);
      cardBg.fill({
        color: isSelected ? Theme.colors.primary : Theme.colors.surface,
        alpha: isSelected ? 0.5 : 0.6,
      });
      cardBg.roundRect(0, 0, cardW, cardH, 6);
      cardBg.stroke({
        color: rarityColor,
        width: isSelected ? 2 : 1,
        alpha: isSelected ? 0.8 : 0.4,
      });
      card.addChild(cardBg);

      // 图标
      const icon = new Text({ text: tpl.icon, style: { fontSize: 24 } });
      icon.anchor.set(0.5);
      icon.x = cardW / 2;
      icon.y = 20;
      card.addChild(icon);

      // 名称
      const name = new Text({
        text: tpl.name,
        style: {
          fontFamily: Theme.fonts.body,
          fontSize: 10,
          fill: rarityColor,
        },
      });
      name.anchor.set(0.5);
      name.x = cardW / 2;
      name.y = 42;
      card.addChild(name);

      // 强化等级
      if (inst.enhanceLevel > 0) {
        const lvl = new Text({
          text: `+${inst.enhanceLevel}`,
          style: {
            fontFamily: Theme.fonts.body,
            fontSize: 10,
            fill: Theme.colors.energy,
          },
        });
        lvl.x = cardW - 24;
        lvl.y = 2;
        card.addChild(lvl);
      }

      // 装备状态
      if (inst.equippedBy) {
        const equipped = new Text({
          text: `⚙️ 已装备`,
          style: {
            fontFamily: Theme.fonts.body,
            fontSize: 8,
            fill: Theme.colors.success,
          },
        });
        equipped.anchor.set(0.5);
        equipped.x = cardW / 2;
        equipped.y = 58;
        card.addChild(equipped);
      }

      // 稀有度标签
      const rBadge = new Text({
        text: tpl.rarity.toUpperCase(),
        style: { fontFamily: Theme.fonts.body, fontSize: 8, fill: rarityColor },
      });
      rBadge.x = 4;
      rBadge.y = 2;
      card.addChild(rBadge);

      // 副属性数量指示
      if (inst.subStats.length > 0) {
        const dots = new Text({
          text: "●".repeat(inst.subStats.length),
          style: { fontSize: 6, fill: Theme.colors.accent },
        });
        dots.anchor.set(0.5);
        dots.x = cardW / 2;
        dots.y = cardH - 10;
        card.addChild(dots);
      }

      card.eventMode = "static";
      card.cursor = "pointer";
      card.on("pointertap", () => {
        this._selectedInst = inst;
        this._showDetail(W, H, inst, tpl);
      });

      grid.addChild(card);
    });

    this.container.addChild(grid);
  }

  // ===== 详情面板 =====

  private _showDetail(
    W: number,
    H: number,
    inst: SaveEquipmentInstance,
    tpl: EquipmentTemplate,
  ): void {
    if (this._detailPanel) {
      this.container.removeChild(this._detailPanel);
      this._detailPanel.destroy({ children: true });
    }

    const panel = new Container();
    const panelX = W * 0.58;
    const panelW = W * 0.4;
    panel.x = panelX;
    panel.y = 90;

    const bg = new Graphics();
    bg.roundRect(0, 0, panelW, H - 100, 8);
    bg.fill({ color: Theme.colors.surface, alpha: 0.8 });
    bg.roundRect(0, 0, panelW, H - 100, 8);
    bg.stroke({ color: Theme.colors.surfaceBorder, width: 1, alpha: 0.5 });
    panel.addChild(bg);

    let y = 12;
    const rarityColor = RARITY_COLOR[tpl.rarity] ?? 0x94a3b8;

    // 图标 + 名称
    const icon = new Text({ text: tpl.icon, style: { fontSize: 36 } });
    icon.x = 12;
    icon.y = y;
    panel.addChild(icon);

    const name = new Text({
      text: `${tpl.name}${inst.enhanceLevel > 0 ? ` +${inst.enhanceLevel}` : ""}`,
      style: { fontFamily: Theme.fonts.body, fontSize: 16, fill: rarityColor },
    });
    name.x = 56;
    name.y = y + 4;
    panel.addChild(name);

    const meta = new Text({
      text: `${tpl.rarity.toUpperCase()} · ${tpl.slot}`,
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 10,
        fill: Theme.colors.textDim,
      },
    });
    meta.x = 56;
    meta.y = y + 26;
    panel.addChild(meta);
    y += 55;

    // 描述
    const desc = new Text({
      text: tpl.description,
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 11,
        fill: Theme.colors.textDim,
        wordWrap: true,
        wordWrapWidth: panelW - 24,
      },
    });
    desc.x = 12;
    desc.y = y;
    panel.addChild(desc);
    y += 28;

    // 属性
    const stats = EquipmentSystem.getInstanceStats(inst.instanceId);
    const statTitle = new Text({
      text: "— 属性 —",
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 11,
        fill: Theme.colors.accent,
      },
    });
    statTitle.x = 12;
    statTitle.y = y;
    panel.addChild(statTitle);
    y += 18;

    for (const [stat, val] of Object.entries(stats)) {
      const line = new Text({
        text: `${stat}: +${val}`,
        style: {
          fontFamily: Theme.fonts.body,
          fontSize: 11,
          fill: Theme.colors.text,
        },
      });
      line.x = 20;
      line.y = y;
      panel.addChild(line);
      y += 16;
    }

    // 副属性
    if (inst.subStats.length > 0) {
      y += 6;
      const subTitle = new Text({
        text: "— 副属性 —",
        style: {
          fontFamily: Theme.fonts.body,
          fontSize: 11,
          fill: Theme.colors.accent,
        },
      });
      subTitle.x = 12;
      subTitle.y = y;
      panel.addChild(subTitle);
      y += 18;

      for (const sub of inst.subStats) {
        const subLine = new Text({
          text: `${sub.stat}: +${sub.value}`,
          style: {
            fontFamily: Theme.fonts.body,
            fontSize: 10,
            fill: Theme.colors.textDim,
          },
        });
        subLine.x = 20;
        subLine.y = y;
        panel.addChild(subLine);
        y += 15;
      }
    }

    // 操作按钮
    y += 12;
    const btnGap = 8;
    const btnW = (panelW - 36) / 2;

    // 强化按钮
    const enhanceCost = EquipmentSystem.getEnhanceCost(inst.instanceId);
    if (enhanceCost) {
      const enhBtn = this._makeBtn(
        `强化 (💰${enhanceCost.gold})`,
        12,
        y,
        btnW,
        Theme.colors.btnPrimary,
        () => {
          const result = EquipmentSystem.enhance(inst.instanceId);
          if (result === "success") console.log("✅ 强化成功！");
          else if (result === "fail") console.log("❌ 强化失败...");
          else if (result === "no_gold") console.log("💰 金币不足");
          this._rebuild();
        },
      );
      panel.addChild(enhBtn);

      const rateText = new Text({
        text: `成功率: ${enhanceCost.successRate}%`,
        style: {
          fontFamily: Theme.fonts.body,
          fontSize: 9,
          fill: Theme.colors.textMuted,
        },
      });
      rateText.x = 12;
      rateText.y = y + 30;
      panel.addChild(rateText);
    }

    // 分解按钮（未装备时可用）
    if (!inst.equippedBy) {
      const disBtn = this._makeBtn(
        "分解",
        12 + btnW + btnGap,
        y,
        btnW,
        Theme.colors.btnDanger,
        () => {
          const result = EquipmentSystem.dismantle(inst.instanceId);
          if (result) console.log(`♻️ 分解获得 ${result.gold} 金币`);
          this._selectedInst = null;
          this._rebuild();
        },
      );
      panel.addChild(disBtn);
    }

    this._detailPanel = panel;
    this.container.addChild(panel);

    panel.alpha = 0;
    gsap.to(panel, { alpha: 1, duration: 0.2, ease: Theme.ease.out });
  }

  private _makeBtn(
    label: string,
    x: number,
    y: number,
    w: number,
    color: number,
    onClick: () => void,
  ): Container {
    const btn = new Container();
    btn.x = x;
    btn.y = y;

    const bg = new Graphics();
    bg.roundRect(0, 0, w, 28, 6);
    bg.fill({ color, alpha: 0.7 });
    btn.addChild(bg);

    const txt = new Text({
      text: label,
      style: { fontFamily: Theme.fonts.body, fontSize: 11, fill: 0xffffff },
    });
    txt.anchor.set(0.5);
    txt.x = w / 2;
    txt.y = 14;
    btn.addChild(txt);

    btn.eventMode = "static";
    btn.cursor = "pointer";
    btn.on("pointertap", onClick);
    return btn;
  }

  private _buildBackBtn(): void {
    const btn = new Container();
    btn.x = 16;
    btn.y = 8;

    const bg = new Graphics();
    bg.roundRect(0, 0, 60, 28, 6);
    bg.fill({ color: Theme.colors.surface, alpha: 0.6 });
    btn.addChild(bg);

    const txt = new Text({
      text: "← 返回",
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 12,
        fill: Theme.colors.textDim,
      },
    });
    txt.x = 8;
    txt.y = 6;
    btn.addChild(txt);

    btn.eventMode = "static";
    btn.cursor = "pointer";
    btn.on("pointertap", async () => {
      await GameApp.instance.scenes.switchTo("lobby", {
        type: "fade",
        duration: 0.3,
      });
    });
    this.container.addChild(btn);
  }

  private _rebuild(): void {
    const children = [...this.container.children];
    children.forEach((c) => c.destroy({ children: true }));
    this.container.removeChildren();
    this.init();
  }
}
