// 标题画面 — 游戏启动首屏 + 存档选择
import { Container, Graphics, Text } from "pixi.js";
import gsap from "gsap";
import type { GameScene } from "../core/SceneManager";
import { GameApp } from "../core/GameApp";
import { SaveManager } from "../core/SaveManager";
import { Theme } from "../ui/theme/Theme";

export class TitleScreen implements GameScene {
  name = "title";
  container = new Container();

  private _particles: { g: Graphics; vx: number; vy: number }[] = [];

  async init(): Promise<void> {
    const { width: W, height: H } = GameApp.instance;

    // BGM
    GameApp.instance.audio.playBgm("title");

    // 背景
    const bg = new Graphics();
    bg.rect(0, 0, W, H);
    bg.fill({ color: 0x0a0e1a });
    this.container.addChild(bg);

    // 星空粒子
    for (let i = 0; i < 60; i++) {
      const star = new Graphics();
      const size = 1 + Math.random() * 2;
      star.circle(0, 0, size);
      star.fill({ color: 0xffffff, alpha: 0.2 + Math.random() * 0.5 });
      star.x = Math.random() * W;
      star.y = Math.random() * H;
      this.container.addChild(star);
      this._particles.push({
        g: star,
        vx: (Math.random() - 0.5) * 0.3,
        vy: (Math.random() - 0.5) * 0.2,
      });
    }

    // 魔法光环装饰
    const glow = new Graphics();
    glow.circle(W / 2, H * 0.35, 120);
    glow.fill({ color: Theme.colors.accent, alpha: 0.04 });
    glow.circle(W / 2, H * 0.35, 80);
    glow.fill({ color: Theme.colors.accent, alpha: 0.06 });
    glow.circle(W / 2, H * 0.35, 40);
    glow.fill({ color: Theme.colors.accent, alpha: 0.08 });
    this.container.addChild(glow);

    // 标题
    const title = new Text({
      text: "葬送的芙莉蓮",
      style: {
        fontFamily: Theme.fonts.display,
        fontSize: 48,
        fill: Theme.colors.textPrimary,
        dropShadow: {
          color: Theme.colors.accent,
          blur: 12,
          distance: 0,
          alpha: 0.6,
        },
      },
    });
    title.anchor.set(0.5);
    title.x = W / 2;
    title.y = H * 0.28;
    title.alpha = 0;
    this.container.addChild(title);

    // 副标题
    const subtitle = new Text({
      text: "— 魔法之旅 RPG —",
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 18,
        fill: Theme.colors.textSecondary,
      },
    });
    subtitle.anchor.set(0.5);
    subtitle.x = W / 2;
    subtitle.y = H * 0.37;
    subtitle.alpha = 0;
    this.container.addChild(subtitle);

    // 入场动画
    gsap.to(title, {
      alpha: 1,
      y: H * 0.25,
      duration: 1.2,
      ease: "power2.out",
    });
    gsap.to(subtitle, {
      alpha: 1,
      duration: 1,
      delay: 0.5,
      ease: "power2.out",
    });

    // 按钮区域
    const btnY = H * 0.52;
    const btnGap = 60;

    // 新游戏按钮
    this._createButton("新游戏", W / 2, btnY, 0.7, () => {
      this._startNewGame();
    });

    // 继续游戏（有存档时才显示）
    const hasSave =
      SaveManager.hasAutoSave() ||
      SaveManager.getSlotSummaries().some((s) => s !== null);
    if (hasSave) {
      this._createButton("继续游戏", W / 2, btnY + btnGap, 0.9, () => {
        this._continueGame();
      });
    }

    // 存档管理
    this._createButton(
      "存档管理",
      W / 2,
      btnY + btnGap * (hasSave ? 2 : 1),
      hasSave ? 1.1 : 0.9,
      () => {
        this._showSaveSlots();
      },
    );

    // 版本号
    const ver = new Text({
      text: "v0.4.0 — 编队增强 & 音频合成",
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 12,
        fill: Theme.colors.textMuted,
      },
    });
    ver.anchor.set(0.5, 1);
    ver.x = W / 2;
    ver.y = H - 12;
    this.container.addChild(ver);
  }

  update(delta: number): void {
    const { width: W, height: H } = GameApp.instance;
    for (const p of this._particles) {
      p.g.x += p.vx * delta;
      p.g.y += p.vy * delta;
      if (p.g.x < 0) p.g.x = W;
      if (p.g.x > W) p.g.x = 0;
      if (p.g.y < 0) p.g.y = H;
      if (p.g.y > H) p.g.y = 0;
    }
  }

  destroy(): void {
    this._particles = [];
    this.container.destroy({ children: true });
    this.container = new Container();
  }

  // ===== 按钮工厂 =====

  private _createButton(
    label: string,
    x: number,
    y: number,
    delay: number,
    onClick: () => void,
  ): void {
    const btnW = 220;
    const btnH = 44;
    const btn = new Container();
    btn.x = x;
    btn.y = y;

    const bg = new Graphics();
    bg.roundRect(-btnW / 2, -btnH / 2, btnW, btnH, 8);
    bg.fill({ color: Theme.colors.surface, alpha: 0.6 });
    bg.roundRect(-btnW / 2, -btnH / 2, btnW, btnH, 8);
    bg.stroke({ color: Theme.colors.accent, width: 1, alpha: 0.4 });
    btn.addChild(bg);

    const txt = new Text({
      text: label,
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 18,
        fill: Theme.colors.textPrimary,
      },
    });
    txt.anchor.set(0.5);
    btn.addChild(txt);

    btn.eventMode = "static";
    btn.cursor = "pointer";
    btn.alpha = 0;

    btn.on("pointerover", () => {
      gsap.to(bg, { alpha: 0.9, duration: 0.15 });
      gsap.to(btn.scale, { x: 1.05, y: 1.05, duration: 0.15 });
    });
    btn.on("pointerout", () => {
      gsap.to(bg, { alpha: 0.6, duration: 0.15 });
      gsap.to(btn.scale, { x: 1, y: 1, duration: 0.15 });
    });
    btn.on("pointertap", onClick);

    gsap.to(btn, { alpha: 1, duration: 0.6, delay, ease: "power2.out" });

    this.container.addChild(btn);
  }

  // ===== 操作 =====

  private async _startNewGame(): Promise<void> {
    SaveManager.createNew(0);
    await GameApp.instance.scenes.switchTo("lobby", {
      type: "fade",
      duration: 0.5,
    });
  }

  private async _continueGame(): Promise<void> {
    // 尝试加载自动存档
    if (SaveManager.hasAutoSave()) {
      SaveManager.loadAutoSave();
    } else {
      // 加载第一个有效槽位
      const slots = SaveManager.getSlotSummaries();
      const validSlot = slots.findIndex((s) => s !== null);
      if (validSlot >= 0) SaveManager.load(validSlot);
      else {
        SaveManager.createNew(0);
      }
    }
    await GameApp.instance.scenes.switchTo("lobby", {
      type: "fade",
      duration: 0.5,
    });
  }

  private _showSaveSlots(): void {
    // 简易存档槽选择（后续可升级为完整的 SaveScreen）
    const slots = SaveManager.getSlotSummaries();
    let msg = "存档槽:\n";
    slots.forEach((s, i) => {
      if (s) {
        const time = new Date(s.savedAt).toLocaleString();
        msg += `[${i}] Lv.${s.playerLevel} | ${s.characterCount}角色 | ${time}\n`;
      } else {
        msg += `[${i}] 空\n`;
      }
    });
    // 暂时用控制台输出，后续替换为 UIDialog
    console.log(msg);
  }
}
