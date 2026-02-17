// 任务画面 — 每日/每周/成就任务列表与领取奖励
import { Container, Graphics, Text } from "pixi.js";
import gsap from "gsap";
import type { GameScene } from "../core/SceneManager";
import { GameApp } from "../core/GameApp";
import { QuestSystem, type QuestStatus } from "../systems/QuestSystem";
import { Theme } from "../ui/theme/Theme";
import type { QuestType } from "../data/types.new";

type TabId = QuestType;
const TABS: { id: TabId; label: string }[] = [
  { id: "daily", label: "每日" },
  { id: "weekly", label: "每周" },
  { id: "achievement", label: "成就" },
];

export class QuestScreen implements GameScene {
  name = "quest";
  container = new Container();

  private _currentTab: TabId = "daily";

  async init(): Promise<void> {
    const { width: W, height: H } = GameApp.instance;

    // 背景
    const bg = new Graphics();
    bg.rect(0, 0, W, H);
    bg.fill({ color: Theme.colors.bg });
    this.container.addChild(bg);

    this._buildTopBar(W);
    this._buildTabs(W);
    this._buildQuestList(W, H);
    this._buildBackBtn();
  }

  update(_delta: number): void {}

  destroy(): void {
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
      text: "任务",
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

    // 一键领取按钮
    const claimable = QuestSystem.getClaimableQuests();
    if (claimable.length > 0) {
      const claimAll = new Container();
      claimAll.x = W - 100;
      claimAll.y = 8;

      const claimBg = new Graphics();
      claimBg.roundRect(0, 0, 88, 28, 6);
      claimBg.fill({ color: Theme.colors.success, alpha: 0.7 });
      claimAll.addChild(claimBg);

      const claimTxt = new Text({
        text: `全部领取(${claimable.length})`,
        style: { fontFamily: Theme.fonts.body, fontSize: 11, fill: 0xffffff },
      });
      claimTxt.anchor.set(0.5);
      claimTxt.x = 44;
      claimTxt.y = 14;
      claimAll.addChild(claimTxt);

      claimAll.eventMode = "static";
      claimAll.cursor = "pointer";
      claimAll.on("pointertap", () => {
        QuestSystem.claimAllRewards();
        this._rebuild();
      });

      this.container.addChild(claimAll);
    }
  }

  // ===== 标签页 =====

  private _buildTabs(W: number): void {
    const tabContainer = new Container();
    tabContainer.y = 52;

    TABS.forEach((tab, i) => {
      const tw = 100;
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

      // 标签文字 + 可领取数量
      const quests = QuestSystem.getQuestsByType(tab.id);
      const claimCount = quests.filter((q) => q.completed && !q.claimed).length;
      const labelStr =
        claimCount > 0 ? `${tab.label} (${claimCount})` : tab.label;

      const label = new Text({
        text: labelStr,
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

      // 红点
      if (claimCount > 0 && !isActive) {
        const dot = new Graphics();
        dot.circle(tw - 6, 6, 4);
        dot.fill({ color: Theme.colors.danger });
        btn.addChild(dot);
      }

      btn.eventMode = "static";
      btn.cursor = "pointer";
      btn.on("pointertap", () => {
        this._currentTab = tab.id;
        this._rebuild();
      });

      tabContainer.addChild(btn);
    });

    this.container.addChild(tabContainer);
  }

  // ===== 任务列表 =====

  private _buildQuestList(W: number, H: number): void {
    const quests = QuestSystem.getQuestsByType(this._currentTab);
    const list = new Container();
    list.y = 90;

    if (quests.length === 0) {
      const empty = new Text({
        text: "暂无此类任务",
        style: {
          fontFamily: Theme.fonts.body,
          fontSize: 14,
          fill: Theme.colors.textMuted,
        },
      });
      empty.anchor.set(0.5, 0);
      empty.x = W / 2;
      empty.y = 60;
      list.addChild(empty);
      this.container.addChild(list);
      return;
    }

    // 每日完成进度汇总
    if (this._currentTab === "daily") {
      const progress = QuestSystem.getDailyProgress();
      const summary = new Text({
        text: `今日完成: ${progress.completed}/${progress.total}`,
        style: {
          fontFamily: Theme.fonts.body,
          fontSize: 12,
          fill: Theme.colors.accent,
        },
      });
      summary.x = 16;
      summary.y = 0;
      list.addChild(summary);
    }

    const cardH = 80;
    const gap = 8;
    const startY = this._currentTab === "daily" ? 24 : 0;

    quests.forEach((quest, i) => {
      const card = this._buildQuestCard(quest, W, i);
      card.y = startY + i * (cardH + gap);
      list.addChild(card);
    });

    this.container.addChild(list);
  }

  private _buildQuestCard(
    quest: QuestStatus,
    W: number,
    index: number,
  ): Container {
    const card = new Container();
    const cardW = W - 32;
    const cardH = 74;
    card.x = 16;

    // 背景
    const bg = new Graphics();
    bg.roundRect(0, 0, cardW, cardH, 8);
    if (quest.claimed) {
      bg.fill({ color: Theme.colors.surface, alpha: 0.3 });
    } else if (quest.completed) {
      bg.fill({ color: Theme.colors.surface, alpha: 0.7 });
      bg.roundRect(0, 0, cardW, cardH, 8);
      bg.stroke({ color: Theme.colors.success, width: 1.5, alpha: 0.5 });
    } else {
      bg.fill({ color: Theme.colors.surface, alpha: 0.5 });
    }
    card.addChild(bg);

    // 任务名
    const name = new Text({
      text: quest.name,
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 14,
        fill: quest.claimed ? Theme.colors.textMuted : Theme.colors.textPrimary,
      },
    });
    name.x = 12;
    name.y = 8;
    card.addChild(name);

    // 描述
    const desc = new Text({
      text: quest.description,
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 10,
        fill: Theme.colors.textDim,
      },
    });
    desc.x = 12;
    desc.y = 28;
    card.addChild(desc);

    // 进度条
    const cond = quest.conditions[0];
    if (cond) {
      const barW = 200;
      const barH = 6;
      const barX = 12;
      const barY = 48;
      const ratio = Math.min(1, cond.current / cond.required);

      const barBg = new Graphics();
      barBg.roundRect(barX, barY, barW, barH, 3);
      barBg.fill({ color: 0x1a1a2e });
      card.addChild(barBg);

      const barFill = new Graphics();
      barFill.roundRect(barX, barY, barW * ratio, barH, 3);
      barFill.fill({
        color: quest.completed ? Theme.colors.success : Theme.colors.primary,
        alpha: 0.8,
      });
      card.addChild(barFill);

      const progressText = new Text({
        text: `${cond.current}/${cond.required}`,
        style: {
          fontFamily: Theme.fonts.body,
          fontSize: 9,
          fill: Theme.colors.textDim,
        },
      });
      progressText.x = barX + barW + 8;
      progressText.y = barY - 2;
      card.addChild(progressText);
    }

    // 奖励预览
    const rewardParts: string[] = [];
    if (quest.rewards.gold) rewardParts.push(`💰${quest.rewards.gold}`);
    if (quest.rewards.diamonds) rewardParts.push(`💎${quest.rewards.diamonds}`);
    if (quest.rewards.exp) rewardParts.push(`✨${quest.rewards.exp}exp`);
    const rewardText = new Text({
      text: rewardParts.join("  "),
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 10,
        fill: Theme.colors.gold,
      },
    });
    rewardText.x = 12;
    rewardText.y = 58;
    card.addChild(rewardText);

    // 状态/领取按钮
    if (quest.claimed) {
      const badge = new Text({
        text: "✅ 已领取",
        style: {
          fontFamily: Theme.fonts.body,
          fontSize: 11,
          fill: Theme.colors.textMuted,
        },
      });
      badge.x = cardW - 80;
      badge.y = 28;
      card.addChild(badge);
    } else if (quest.completed) {
      const claimBtn = new Container();
      claimBtn.x = cardW - 90;
      claimBtn.y = 20;

      const claimBg = new Graphics();
      claimBg.roundRect(0, 0, 76, 30, 6);
      claimBg.fill({ color: Theme.colors.success, alpha: 0.8 });
      claimBtn.addChild(claimBg);

      const claimTxt = new Text({
        text: "领取奖励",
        style: { fontFamily: Theme.fonts.body, fontSize: 12, fill: 0xffffff },
      });
      claimTxt.anchor.set(0.5);
      claimTxt.x = 38;
      claimTxt.y = 15;
      claimBtn.addChild(claimTxt);

      claimBtn.eventMode = "static";
      claimBtn.cursor = "pointer";
      claimBtn.on("pointertap", (e) => {
        e.stopPropagation();
        QuestSystem.claimReward(quest.id);
        this._rebuild();
      });

      card.addChild(claimBtn);
    } else {
      const badge = new Text({
        text: "进行中",
        style: {
          fontFamily: Theme.fonts.body,
          fontSize: 11,
          fill: Theme.colors.info,
        },
      });
      badge.x = cardW - 60;
      badge.y = 28;
      card.addChild(badge);
    }

    // 入场动画
    card.alpha = 0;
    gsap.to(card, {
      alpha: 1,
      duration: 0.25,
      delay: 0.05 + index * 0.04,
      ease: Theme.ease.out,
    });

    return card;
  }

  // ===== 返回按钮 =====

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
