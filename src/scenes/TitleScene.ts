// 标题场景
import { Container, Text, Graphics } from "pixi.js";
import { Game } from "../core/Game";
import { GameState } from "../core/GameState";
import { eventBus } from "../core/EventBus";
import type { Scene } from "../data/types";

export class TitleScene implements Scene {
  name = "title";
  private container: Container = new Container();
  private game: Game;

  constructor() {
    this.game = Game.getInstance();
  }

  async init(): Promise<void> {
    const w = this.game.width;
    const h = this.game.height;
    const gs = GameState.getInstance();
    const hasSave = gs.hasSave();

    // 背景
    const bg = new Graphics();
    bg.rect(0, 0, w, h);
    bg.fill({ color: 0x0a0e1a });

    // 装饰光斑
    bg.circle(w * 0.3, h * 0.4, 200);
    bg.fill({ color: 0x6c63ff, alpha: 0.05 });
    bg.circle(w * 0.7, h * 0.6, 150);
    bg.fill({ color: 0xff6b9d, alpha: 0.04 });

    this.container.addChild(bg);

    // 标题
    const title = new Text({
      text: "葬送的芙莉蓮",
      style: {
        fontFamily: "Noto Sans SC, sans-serif",
        fontSize: 48,
        fontWeight: "700",
        fill: [0xe2e8f0, 0xc4b5fd, 0xa78bfa],
        letterSpacing: 4,
      },
    });
    title.anchor.set(0.5);
    title.x = w / 2;
    title.y = h * 0.25;
    this.container.addChild(title);

    // 副标题
    const subtitle = new Text({
      text: "回 憶 之 旅",
      style: {
        fontFamily: "Noto Sans SC, sans-serif",
        fontSize: 22,
        fill: 0x94a3b8,
        fontWeight: "300",
        letterSpacing: 8,
      },
    });
    subtitle.anchor.set(0.5);
    subtitle.x = w / 2;
    subtitle.y = h * 0.33;
    this.container.addChild(subtitle);

    // 类型标签
    const desc = new Text({
      text: "回合制 RPG · 原型演示",
      style: {
        fontFamily: "Noto Sans SC, sans-serif",
        fontSize: 14,
        fill: 0x64748b,
      },
    });
    desc.anchor.set(0.5);
    desc.x = w / 2;
    desc.y = h * 0.39;
    this.container.addChild(desc);

    // 按钮布局
    const btnW = 200;
    const btnH = 46;
    let btnY = h * 0.5;

    // 有存档时显示"继续游戏"按钮
    if (hasSave) {
      const contBtn = this.createButton(
        w / 2,
        btnY,
        btnW,
        btnH,
        "继续游戏",
        0x16a34a,
      );
      contBtn.on("pointerdown", () => {
        eventBus.emit("continue-game");
      });
      btnY += btnH + 12;
    }

    // 开始新游戏按钮
    const newBtn = this.createButton(
      w / 2,
      btnY,
      btnW,
      btnH,
      hasSave ? "新的冒险" : "开始冒险",
      0x6c63ff,
    );
    newBtn.on("pointerdown", () => {
      if (hasSave) {
        gs.deleteSave();
        // 重新创建 GameState 需要重置
        gs.currentStage = 0;
        gs.partyState.forEach((p) => {
          p.level = 1;
          p.exp = 0;
        });
        gs.stats = {
          totalBattles: 0,
          totalVictories: 0,
          totalDefeats: 0,
          totalDamageDealt: 0,
          totalHealingDone: 0,
          playTimeMs: 0,
        };
      }
      eventBus.emit("start-game");
    });

    // 角色预览（含等级信息）
    const partyLabels = gs.partyState.map((p) => {
      const icons: Record<string, string> = {
        frieren: "🧝‍♀️",
        fern: "🧙‍♀️",
        stark: "⚔️",
      };
      const names: Record<string, string> = {
        frieren: "芙莉蓮",
        fern: "费伦",
        stark: "修塔尔克",
      };
      return `${icons[p.id] || ""} ${names[p.id] || p.id} Lv.${p.level}`;
    });

    const partyText = new Text({
      text: partyLabels.join("    "),
      style: {
        fontFamily: "Noto Sans SC, sans-serif",
        fontSize: 14,
        fill: 0x64748b,
      },
    });
    partyText.anchor.set(0.5);
    partyText.x = w / 2;
    partyText.y = h * 0.75;
    this.container.addChild(partyText);

    // 统计信息（有存档时显示）
    if (hasSave && gs.stats.totalBattles > 0) {
      const statsText = new Text({
        text: `战斗 ${gs.stats.totalBattles} 次 · 胜利 ${gs.stats.totalVictories} 次`,
        style: {
          fontFamily: "Noto Sans SC, sans-serif",
          fontSize: 12,
          fill: 0x475569,
        },
      });
      statsText.anchor.set(0.5);
      statsText.x = w / 2;
      statsText.y = h * 0.82;
      this.container.addChild(statsText);
    }

    this.game.app.stage.addChild(this.container);
  }

  // 创建带标签的按钮
  private createButton(
    cx: number,
    y: number,
    w: number,
    h: number,
    label: string,
    color: number,
  ): Graphics {
    const btn = new Graphics();
    btn.roundRect(cx - w / 2, y, w, h, 10);
    btn.fill({ color });
    btn.eventMode = "static";
    btn.cursor = "pointer";
    this.container.addChild(btn);

    const text = new Text({
      text: label,
      style: {
        fontFamily: "Noto Sans SC, sans-serif",
        fontSize: 17,
        fill: 0xffffff,
        fontWeight: "600",
      },
    });
    text.anchor.set(0.5);
    text.x = cx;
    text.y = y + h / 2;
    this.container.addChild(text);

    btn.on("pointerover", () => {
      btn.tint = 0xccccff;
    });
    btn.on("pointerout", () => {
      btn.tint = 0xffffff;
    });

    return btn;
  }

  update(_delta: number): void {
    // 标题场景暂无帧更新
  }

  destroy(): void {
    this.container.removeFromParent();
    this.container.destroy({ children: true });
  }
}
