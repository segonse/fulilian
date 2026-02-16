// 关卡地图场景 — 显示关卡节点、队伍信息、经验进度
import { Container, Text, Graphics } from "pixi.js";
import { Game } from "../core/Game";
import { GameState, EXP_TABLE } from "../core/GameState";
import { eventBus } from "../core/EventBus";
import { PartyPanel } from "../ui/PartyPanel";
import type { Scene } from "../data/types";

interface StageNode {
  id: string;
  name: string;
  desc: string;
  x: number; // 相对坐标 0~1
  y: number;
  eventName: string; // 点击后触发的事件
  isBoss?: boolean;
  unlockStage?: number; // 需要 currentStage >= 此值才解锁
}

const STAGES: StageNode[] = [
  {
    id: "soldiers",
    name: "魔族巡逻队",
    desc: "两名魔族士兵在前方巡逻",
    x: 0.3,
    y: 0.55,
    eventName: "map-stage-soldiers",
    unlockStage: 0,
  },
  {
    id: "boss",
    name: "阿乌拉",
    desc: "魔族将军 · 断头的阿乌拉",
    x: 0.7,
    y: 0.35,
    eventName: "map-stage-boss",
    isBoss: true,
    unlockStage: 2,
  },
];

export class MapScene implements Scene {
  name = "map";
  private container: Container = new Container();
  private game: Game;

  constructor() {
    this.game = Game.getInstance();
  }

  async init(): Promise<void> {
    const w = this.game.width;
    const h = this.game.height;
    const gs = GameState.getInstance();

    // 背景
    const bg = new Graphics();
    bg.rect(0, 0, w, h);
    bg.fill({ color: 0x0c1220 });
    // 装饰网格线
    for (let i = 0; i < w; i += 60) {
      bg.moveTo(i, 0);
      bg.lineTo(i, h);
      bg.stroke({ color: 0x1a2340, width: 1 });
    }
    for (let j = 0; j < h; j += 60) {
      bg.moveTo(0, j);
      bg.lineTo(w, j);
      bg.stroke({ color: 0x1a2340, width: 1 });
    }
    this.container.addChild(bg);

    // 标题
    const title = new Text({
      text: "关卡地图",
      style: {
        fontFamily: "Noto Sans SC, sans-serif",
        fontSize: 28,
        fontWeight: "700",
        fill: 0xe2e8f0,
      },
    });
    title.anchor.set(0.5, 0);
    title.x = w / 2;
    title.y = 16;
    this.container.addChild(title);

    // 绘制连接线
    if (STAGES.length >= 2) {
      const line = new Graphics();
      for (let i = 0; i < STAGES.length - 1; i++) {
        const a = STAGES[i];
        const b = STAGES[i + 1];
        line.moveTo(a.x * w, a.y * h);
        line.lineTo(b.x * w, b.y * h);
        line.stroke({ color: 0x334155, width: 2 });
      }
      this.container.addChild(line);
    }

    // 绘制关卡节点
    for (const stage of STAGES) {
      const isUnlocked = (stage.unlockStage ?? 0) <= gs.currentStage;
      const sx = stage.x * w;
      const sy = stage.y * h;

      const node = new Graphics();
      const radius = stage.isBoss ? 30 : 24;
      const color = !isUnlocked ? 0x334155 : stage.isBoss ? 0xdc2626 : 0x6c63ff;

      node.circle(sx, sy, radius);
      node.fill({ color });
      if (isUnlocked) {
        node.circle(sx, sy, radius + 3);
        node.stroke({ color: 0xffd700, width: 2 });
      }
      this.container.addChild(node);

      // 图标
      const icon = new Text({
        text: stage.isBoss ? "😈" : "👹",
        style: { fontSize: 20 },
      });
      icon.anchor.set(0.5);
      icon.x = sx;
      icon.y = sy;
      this.container.addChild(icon);

      // 名称
      const nameText = new Text({
        text: stage.name,
        style: {
          fontFamily: "Noto Sans SC, sans-serif",
          fontSize: 14,
          fontWeight: "600",
          fill: isUnlocked ? 0xe2e8f0 : 0x475569,
        },
      });
      nameText.anchor.set(0.5, 0);
      nameText.x = sx;
      nameText.y = sy + radius + 6;
      this.container.addChild(nameText);

      // 锁定标记
      if (!isUnlocked) {
        const lock = new Text({
          text: "🔒",
          style: { fontSize: 16 },
        });
        lock.anchor.set(0.5);
        lock.x = sx + radius;
        lock.y = sy - radius;
        this.container.addChild(lock);
      }

      // 点击事件
      if (isUnlocked) {
        node.eventMode = "static";
        node.cursor = "pointer";
        node.on("pointerover", () => {
          node.tint = 0xddddff;
        });
        node.on("pointerout", () => {
          node.tint = 0xffffff;
        });
        node.on("pointerdown", () => {
          eventBus.emit(stage.eventName);
        });
      }
    }

    // 底部队伍信息面板
    this.drawPartyPanel(w, h, gs);

    // 返回标题按钮
    const backBtn = new Graphics();
    backBtn.roundRect(16, 16, 80, 32, 6);
    backBtn.fill({ color: 0x334155 });
    backBtn.eventMode = "static";
    backBtn.cursor = "pointer";
    this.container.addChild(backBtn);

    const backText = new Text({
      text: "← 返回",
      style: {
        fontFamily: "Noto Sans SC, sans-serif",
        fontSize: 13,
        fill: 0xe2e8f0,
        fontWeight: "600",
      },
    });
    backText.anchor.set(0.5);
    backText.x = 56;
    backText.y = 32;
    this.container.addChild(backText);

    backBtn.on("pointerdown", () => {
      eventBus.emit("back-title");
    });

    // 队伍按钮
    const partyBtn = new Graphics();
    partyBtn.roundRect(w - 96, 16, 80, 32, 6);
    partyBtn.fill({ color: 0x6c63ff });
    partyBtn.eventMode = "static";
    partyBtn.cursor = "pointer";
    this.container.addChild(partyBtn);

    const partyBtnText = new Text({
      text: "👥 队伍",
      style: {
        fontFamily: "Noto Sans SC, sans-serif",
        fontSize: 13,
        fill: 0xffffff,
        fontWeight: "600",
      },
    });
    partyBtnText.anchor.set(0.5);
    partyBtnText.x = w - 56;
    partyBtnText.y = 32;
    this.container.addChild(partyBtnText);

    partyBtn.on("pointerdown", () => {
      const panel = new PartyPanel();
      panel.open(() => {
        // 关闭后重新渲染地图（刷新装备加成后的属性）
        this.destroy();
        this.container = new Container();
        this.init();
      });
    });

    this.game.app.stage.addChild(this.container);
  }

  private drawPartyPanel(w: number, h: number, gs: GameState): void {
    const panelH = 90;
    const panelY = h - panelH;

    const panel = new Graphics();
    panel.rect(0, panelY, w, panelH);
    panel.fill({ color: 0x0a0e1a, alpha: 0.9 });
    panel.moveTo(0, panelY);
    panel.lineTo(w, panelY);
    panel.stroke({ color: 0x1e293b, width: 1 });
    this.container.addChild(panel);

    const names: Record<string, string> = {
      frieren: "芙莉蓮",
      fern: "费伦",
      stark: "修塔尔克",
    };
    const icons: Record<string, string> = {
      frieren: "🧝‍♀️",
      fern: "🧙‍♀️",
      stark: "⚔️",
    };

    const memberW = w / gs.partyState.length;

    for (let i = 0; i < gs.partyState.length; i++) {
      const m = gs.partyState[i];
      const cx = memberW * i + memberW / 2;

      // 名称 + 等级
      const nameLabel = new Text({
        text: `${icons[m.id] || ""} ${names[m.id] || m.id}  Lv.${m.level}`,
        style: {
          fontFamily: "Noto Sans SC, sans-serif",
          fontSize: 14,
          fontWeight: "600",
          fill: 0xe2e8f0,
        },
      });
      nameLabel.anchor.set(0.5, 0);
      nameLabel.x = cx;
      nameLabel.y = panelY + 10;
      this.container.addChild(nameLabel);

      // 经验条
      const expToNext = gs.getExpToNext(m.level);
      const expPct = expToNext > 0 ? m.exp / expToNext : 1;
      const barW = memberW - 40;
      const barH = 8;
      const barX = cx - barW / 2;
      const barY = panelY + 36;

      const barBg = new Graphics();
      barBg.roundRect(barX, barY, barW, barH, 4);
      barBg.fill({ color: 0x1e293b });
      this.container.addChild(barBg);

      const barFill = new Graphics();
      barFill.roundRect(barX, barY, barW * expPct, barH, 4);
      barFill.fill({ color: 0x6c63ff });
      this.container.addChild(barFill);

      // 经验数值
      const expLabel = new Text({
        text: `EXP ${m.exp}/${expToNext}`,
        style: {
          fontFamily: "Noto Sans SC, sans-serif",
          fontSize: 11,
          fill: 0x64748b,
        },
      });
      expLabel.anchor.set(0.5, 0);
      expLabel.x = cx;
      expLabel.y = barY + 12;
      this.container.addChild(expLabel);
    }
  }

  update(_delta: number): void {}

  destroy(): void {
    this.container.removeFromParent();
    this.container.destroy({ children: true });
  }
}
