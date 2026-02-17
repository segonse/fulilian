// 战斗结算画面 — 胜利/失败、经验/金币/掉落展示
import { Container, Graphics, Text } from "pixi.js";
import gsap from "gsap";
import type { GameScene } from "../core/SceneManager";
import { GameApp } from "../core/GameApp";
import { Theme } from "../ui/theme/Theme";

interface BattleResultData {
  result: "victory" | "defeat";
  stageId: string;
  exp?: number;
  gold?: number;
  isFirstClear?: boolean;
  firstClearDiamonds?: number;
  expResults?: { id: string; leveledUp: boolean; newLevel: number }[];
}

export class ResultScreen implements GameScene {
  name = "result";
  container = new Container();

  async init(): Promise<void> {
    const { width: W, height: H } = GameApp.instance;
    const data: BattleResultData = (GameApp.instance as any)
      ._lastBattleResult ?? { result: "defeat", stageId: "" };

    // 背景
    const bg = new Graphics();
    bg.rect(0, 0, W, H);
    bg.fill({ color: Theme.colors.bg });
    this.container.addChild(bg);

    const isVictory = data.result === "victory";

    // 结果标题
    const titleText = isVictory ? "🎉 战斗胜利！" : "💔 战斗失败...";
    const titleColor = isVictory ? Theme.colors.energy : Theme.colors.danger;

    const title = new Text({
      text: titleText,
      style: {
        fontFamily: Theme.fonts.display,
        fontSize: 36,
        fill: titleColor,
        dropShadow: { color: titleColor, blur: 12, distance: 0, alpha: 0.4 },
      },
    });
    title.anchor.set(0.5);
    title.x = W / 2;
    title.y = H * 0.15;
    title.alpha = 0;
    title.scale.set(0.5);
    this.container.addChild(title);

    gsap.to(title, { alpha: 1, duration: 0.6, ease: Theme.ease.out });
    gsap.to(title.scale, {
      x: 1,
      y: 1,
      duration: 0.6,
      ease: Theme.ease.bounce,
    });

    if (isVictory && data.exp !== undefined) {
      // 奖励面板
      const panel = new Container();
      panel.y = H * 0.28;

      const panelBg = new Graphics();
      panelBg.roundRect(W * 0.15, 0, W * 0.7, 240, 12);
      panelBg.fill({ color: Theme.colors.surface, alpha: 0.8 });
      panelBg.roundRect(W * 0.15, 0, W * 0.7, 240, 12);
      panelBg.stroke({
        color: Theme.colors.surfaceBorder,
        width: 1,
        alpha: 0.5,
      });
      panel.addChild(panelBg);

      let lineY = 20;

      // 关卡信息
      const stageText = new Text({
        text: `关卡: ${data.stageId}`,
        style: {
          fontFamily: Theme.fonts.body,
          fontSize: 14,
          fill: Theme.colors.textDim,
        },
      });
      stageText.x = W * 0.2;
      stageText.y = lineY;
      panel.addChild(stageText);
      lineY += 30;

      // 分隔线
      const sep = new Graphics();
      sep.moveTo(W * 0.2, lineY);
      sep.lineTo(W * 0.8, lineY);
      sep.stroke({ color: Theme.colors.surfaceBorder, width: 1, alpha: 0.4 });
      panel.addChild(sep);
      lineY += 15;

      // 经验
      const expText = new Text({
        text: `✨ 经验  +${data.exp}`,
        style: {
          fontFamily: Theme.fonts.body,
          fontSize: 16,
          fill: Theme.colors.exp,
        },
      });
      expText.x = W * 0.2;
      expText.y = lineY;
      panel.addChild(expText);
      lineY += 28;

      // 金币
      const goldText = new Text({
        text: `💰 金币  +${data.gold}`,
        style: {
          fontFamily: Theme.fonts.body,
          fontSize: 16,
          fill: Theme.colors.gold,
        },
      });
      goldText.x = W * 0.2;
      goldText.y = lineY;
      panel.addChild(goldText);
      lineY += 28;

      // 首通奖励
      if (data.isFirstClear && data.firstClearDiamonds) {
        const fcText = new Text({
          text: `💎 首通奖励  +${data.firstClearDiamonds} 钻石`,
          style: {
            fontFamily: Theme.fonts.body,
            fontSize: 16,
            fill: Theme.colors.info,
          },
        });
        fcText.x = W * 0.2;
        fcText.y = lineY;
        panel.addChild(fcText);
        lineY += 28;
      }

      // 升级信息
      if (data.expResults) {
        const levelUps = data.expResults.filter((r) => r.leveledUp);
        if (levelUps.length > 0) {
          lineY += 10;
          const lvText = new Text({
            text: `🎉 ${levelUps.map((r) => `${r.id} → Lv.${r.newLevel}`).join("、")} 升级了！`,
            style: {
              fontFamily: Theme.fonts.body,
              fontSize: 14,
              fill: Theme.colors.success,
            },
          });
          lvText.x = W * 0.2;
          lvText.y = lineY;
          panel.addChild(lvText);
        }
      }

      panel.alpha = 0;
      this.container.addChild(panel);
      gsap.to(panel, {
        alpha: 1,
        duration: 0.5,
        delay: 0.3,
        ease: Theme.ease.out,
      });
    }

    // 底部按钮
    const btnY = H * 0.82;

    if (isVictory) {
      // 返回地图
      this._createBtn("返回地图", W * 0.35, btnY, async () => {
        await GameApp.instance.scenes.switchTo("map", {
          type: "fade",
          duration: 0.3,
        });
      });
      // 返回大厅
      this._createBtn("返回大厅", W * 0.65, btnY, async () => {
        await GameApp.instance.scenes.switchTo("lobby", {
          type: "fade",
          duration: 0.3,
        });
      });
    } else {
      // 重新挑战
      this._createBtn("重新挑战", W * 0.35, btnY, async () => {
        await GameApp.instance.scenes.switchTo("battle", {
          type: "fade",
          duration: 0.4,
        });
      });
      // 返回大厅
      this._createBtn("返回大厅", W * 0.65, btnY, async () => {
        await GameApp.instance.scenes.switchTo("lobby", {
          type: "fade",
          duration: 0.3,
        });
      });
    }
  }

  update(_delta: number): void {}

  destroy(): void {
    this.container.destroy({ children: true });
    this.container = new Container();
  }

  private _createBtn(
    label: string,
    x: number,
    y: number,
    onClick: () => void,
  ): void {
    const btnW = 160;
    const btnH = 44;
    const btn = new Container();
    btn.x = x;
    btn.y = y;

    const bg = new Graphics();
    bg.roundRect(-btnW / 2, -btnH / 2, btnW, btnH, 8);
    bg.fill({ color: Theme.colors.btnPrimary, alpha: 0.7 });
    btn.addChild(bg);

    const txt = new Text({
      text: label,
      style: { fontFamily: Theme.fonts.body, fontSize: 16, fill: 0xffffff },
    });
    txt.anchor.set(0.5);
    btn.addChild(txt);

    btn.eventMode = "static";
    btn.cursor = "pointer";
    btn.on("pointerover", () =>
      gsap.to(btn.scale, { x: 1.05, y: 1.05, duration: 0.15 }),
    );
    btn.on("pointerout", () =>
      gsap.to(btn.scale, { x: 1, y: 1, duration: 0.15 }),
    );
    btn.on("pointertap", onClick);

    btn.alpha = 0;
    gsap.to(btn, { alpha: 1, duration: 0.4, delay: 0.6, ease: Theme.ease.out });

    this.container.addChild(btn);
  }
}
