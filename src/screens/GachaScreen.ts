// 抽卡画面 — 单抽/十连、保底进度、结果展示
import { Container, Graphics, Text, Sprite } from "pixi.js";
import gsap from "gsap";
import type { GameScene } from "../core/SceneManager";
import { GameApp } from "../core/GameApp";
import { GachaSystem, type GachaResult } from "../systems/GachaSystem";
import { EconomySystem } from "../systems/EconomySystem";
import { DataManager } from "../data/DataManager";
import { Theme, getRarityColor } from "../ui/theme/Theme";

export class GachaScreen implements GameScene {
  name = "gacha";
  container = new Container();

  private _resultContainer: Container | null = null;

  async init(): Promise<void> {
    const { width: W, height: H } = GameApp.instance;

    // 背景
    const bg = new Graphics();
    bg.rect(0, 0, W, H);
    bg.fill({ color: 0x0c0818 });
    this.container.addChild(bg);

    // 装饰光效
    const glow = new Graphics();
    glow.circle(W / 2, H * 0.35, 150);
    glow.fill({ color: Theme.colors.energy, alpha: 0.03 });
    glow.circle(W / 2, H * 0.35, 80);
    glow.fill({ color: Theme.colors.energy, alpha: 0.05 });
    this.container.addChild(glow);

    // 顶部
    this._buildTopBar(W);

    // 池子信息
    this._buildPoolInfo(W, H);

    // 抽卡按钮
    this._buildPullButtons(W, H);

    // 返回按钮
    this._buildBackBtn();
  }

  update(_delta: number): void {}

  destroy(): void {
    this._resultContainer = null;
    this.container.destroy({ children: true });
    this.container = new Container();
  }

  // ===== 顶部 =====

  private _buildTopBar(W: number): void {
    const bar = new Graphics();
    bar.rect(0, 0, W, 44);
    bar.fill({ color: Theme.colors.surface, alpha: 0.85 });
    this.container.addChild(bar);

    const title = new Text({
      text: "招募",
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

    // 钻石
    const diamond = new Text({
      text: `💎 ${EconomySystem.getCurrency("diamond")}`,
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 13,
        fill: Theme.colors.info,
      },
    });
    diamond.x = W - 120;
    diamond.y = 14;
    this.container.addChild(diamond);
  }

  // ===== 池子信息 =====

  private _buildPoolInfo(W: number, H: number): void {
    const poolInfo = GachaSystem.getPoolInfo("standard");
    if (!poolInfo) return;

    const panel = new Container();
    panel.y = 60;

    const panelBg = new Graphics();
    panelBg.roundRect(W * 0.1, 0, W * 0.8, 200, 12);
    panelBg.fill({ color: Theme.colors.surface, alpha: 0.6 });
    panelBg.roundRect(W * 0.1, 0, W * 0.8, 200, 12);
    panelBg.stroke({ color: Theme.colors.energy, width: 1, alpha: 0.3 });
    panel.addChild(panelBg);

    // 池名
    const poolName = new Text({
      text: `🌟 ${poolInfo.name}`,
      style: {
        fontFamily: Theme.fonts.display,
        fontSize: 22,
        fill: Theme.colors.energy,
      },
    });
    poolName.anchor.set(0.5, 0);
    poolName.x = W / 2;
    poolName.y = 16;
    panel.addChild(poolName);

    // 概率显示
    const rates = new Text({
      text: `SSR: ${GachaSystem.getCurrentSSRRate("standard").toFixed(1)}%  |  SR: ${poolInfo.rates.SR}%  |  R: ${poolInfo.rates.R}%`,
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 13,
        fill: Theme.colors.textDim,
      },
    });
    rates.anchor.set(0.5, 0);
    rates.x = W / 2;
    rates.y = 50;
    panel.addChild(rates);

    // 保底进度
    const pity = GachaSystem.getPityCount("standard");
    const remaining = GachaSystem.getRemainingPity("standard");
    const pityText = new Text({
      text: `保底进度: ${pity}/90  (还差 ${remaining} 抽)`,
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 12,
        fill: Theme.colors.accent,
      },
    });
    pityText.anchor.set(0.5, 0);
    pityText.x = W / 2;
    pityText.y = 75;
    panel.addChild(pityText);

    // 保底进度条
    const barW = W * 0.6;
    const barH = 8;
    const barX = W * 0.2;
    const barY = 100;

    const barBg = new Graphics();
    barBg.roundRect(barX, barY, barW, barH, 4);
    barBg.fill({ color: 0x1a1a2e });
    panel.addChild(barBg);

    const barFill = new Graphics();
    const ratio = pity / 90;
    barFill.roundRect(barX, barY, barW * ratio, barH, 4);
    barFill.fill({
      color: ratio >= 0.66 ? Theme.colors.energy : Theme.colors.primary,
      alpha: 0.8,
    });
    panel.addChild(barFill);

    // 单抽消耗
    const costText = new Text({
      text: `单抽: 💎${poolInfo.costPerPull}  |  十连: 💎${poolInfo.tenPullCost}`,
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 12,
        fill: Theme.colors.textMuted,
      },
    });
    costText.anchor.set(0.5, 0);
    costText.x = W / 2;
    costText.y = 120;
    panel.addChild(costText);

    // 可获得角色（动态生成）
    const allChars = DataManager.getAllCharacters();
    const charsByRarity = (r: string) =>
      allChars
        .filter((c) => c.rarity === r)
        .map((c) => `${c.name}(${c.rarity})`)
        .join(" · ");
    const charListStr = [
      charsByRarity("SSR"),
      charsByRarity("SR"),
      charsByRarity("R"),
    ]
      .filter((s) => s.length > 0)
      .join(" · ");
    const charLine = new Text({
      text: `可获得: ${charListStr}`,
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 10,
        fill: Theme.colors.textMuted,
        wordWrap: true,
        wordWrapWidth: W * 0.7,
      },
    });
    charLine.anchor.set(0.5, 0);
    charLine.x = W / 2;
    charLine.y = 150;
    panel.addChild(charLine);

    this.container.addChild(panel);
  }

  // ===== 抽卡按钮 =====

  private _buildPullButtons(W: number, H: number): void {
    const btnY = H * 0.62;

    // 单抽
    const canSingle = GachaSystem.canPull("standard");
    this._createPullBtn("单抽 ×1", W * 0.35, btnY, canSingle, async () => {
      const result = GachaSystem.pull("standard");
      if (result) this._showResults([result]);
    });

    // 十连
    const canTen = GachaSystem.canPullTen("standard");
    this._createPullBtn("十连 ×10", W * 0.65, btnY, canTen, async () => {
      const results = GachaSystem.pullTen("standard");
      if (results) this._showResults(results);
    });
  }

  private _createPullBtn(
    label: string,
    x: number,
    y: number,
    enabled: boolean,
    onClick: () => void,
  ): void {
    const btnW = 160;
    const btnH = 50;
    const btn = new Container();
    btn.x = x;
    btn.y = y;

    const bg = new Graphics();
    bg.roundRect(-btnW / 2, -btnH / 2, btnW, btnH, 10);
    bg.fill({
      color: enabled ? Theme.colors.energy : Theme.colors.btnDisabled,
      alpha: enabled ? 0.8 : 0.4,
    });
    if (enabled) {
      bg.roundRect(-btnW / 2, -btnH / 2, btnW, btnH, 10);
      bg.stroke({ color: 0xffffff, width: 1, alpha: 0.2 });
    }
    btn.addChild(bg);

    const txt = new Text({
      text: label,
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 18,
        fill: enabled ? 0x000000 : Theme.colors.textMuted,
        fontWeight: "bold",
      },
    });
    txt.anchor.set(0.5);
    btn.addChild(txt);

    if (enabled) {
      btn.eventMode = "static";
      btn.cursor = "pointer";
      btn.on("pointerover", () =>
        gsap.to(btn.scale, { x: 1.08, y: 1.08, duration: 0.15 }),
      );
      btn.on("pointerout", () =>
        gsap.to(btn.scale, { x: 1, y: 1, duration: 0.15 }),
      );
      btn.on("pointertap", onClick);
    }

    this.container.addChild(btn);
  }

  // ===== 抽卡结果展示 =====

  private _showResults(results: GachaResult[]): void {
    this._removeResults();

    const { width: W, height: H } = GameApp.instance;
    const overlay = new Container();

    // 遮罩
    const mask = new Graphics();
    mask.rect(0, 0, W, H);
    mask.fill({ color: 0x000000, alpha: 0.85 });
    mask.eventMode = "static";
    overlay.addChild(mask);

    // 结果标题
    const hasSSR = results.some((r) => r.rarity === "SSR");
    const titleColor = hasSSR ? Theme.colors.raritySSR : Theme.colors.raritySR;
    const title = new Text({
      text: hasSSR ? "✨ SSR 登场！" : "招募结果",
      style: {
        fontFamily: Theme.fonts.display,
        fontSize: 28,
        fill: titleColor,
      },
    });
    title.anchor.set(0.5);
    title.x = W / 2;
    title.y = 50;
    overlay.addChild(title);

    // 结果卡片
    const cardW = 80;
    const cardH = 110;
    const gap = 8;
    const cols = Math.min(results.length, 5);
    const rows = Math.ceil(results.length / cols);
    const totalW = cols * (cardW + gap) - gap;
    const startX = (W - totalW) / 2;
    const startY = 90;

    // 按稀有度排序（SSR 排最后，最后揭示更有惊喜感）
    const sorted = [...results].sort((a, b) => {
      const order: Record<string, number> = { R: 0, SR: 1, SSR: 2 };
      return (order[a.rarity] ?? 0) - (order[b.rarity] ?? 0);
    });

    sorted.forEach((r, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const card = new Container();
      card.x = startX + col * (cardW + gap) + cardW / 2;
      card.y = startY + row * (cardH + gap) + cardH / 2;
      card.pivot.set(cardW / 2, cardH / 2);

      const rarityColor = getRarityColor(r.rarity);
      const isSSR = r.rarity === "SSR";
      const revealDelay = 0.3 + i * 0.15;

      // 卡背（翻转前显示）
      const cardBack = new Graphics();
      cardBack.roundRect(0, 0, cardW, cardH, 8);
      cardBack.fill({ color: 0x1a1a3e, alpha: 0.95 });
      cardBack.roundRect(0, 0, cardW, cardH, 8);
      cardBack.stroke({ color: 0x4a4a6e, width: 1, alpha: 0.5 });
      // 卡背装饰
      cardBack.roundRect(8, 8, cardW - 16, cardH - 16, 4);
      cardBack.stroke({ color: 0x6c63ff, width: 1, alpha: 0.2 });
      cardBack.moveTo(cardW / 2, 20);
      cardBack.lineTo(cardW / 2, cardH - 20);
      cardBack.stroke({ color: 0x6c63ff, width: 1, alpha: 0.1 });
      card.addChild(cardBack);

      // 卡面（翻转后显示）
      const cardFace = new Container();
      cardFace.visible = false;

      const cardBg = new Graphics();
      cardBg.roundRect(0, 0, cardW, cardH, 8);
      cardBg.fill({ color: Theme.colors.surface, alpha: 0.9 });
      cardBg.roundRect(0, 0, cardW, cardH, 8);
      cardBg.stroke({
        color: rarityColor,
        width: isSSR ? 3 : 2,
        alpha: isSSR ? 1 : 0.7,
      });
      cardFace.addChild(cardBg);

      // SSR 金色光晕
      if (isSSR) {
        const glow = new Graphics();
        glow.roundRect(-4, -4, cardW + 8, cardH + 8, 10);
        glow.fill({ color: rarityColor, alpha: 0.15 });
        cardFace.addChildAt(glow, 0);
      }

      // NEW 标记
      if (r.isNew) {
        const newBadge = new Text({
          text: "NEW!",
          style: {
            fontFamily: Theme.fonts.body,
            fontSize: 9,
            fill: Theme.colors.danger,
            fontWeight: "bold",
          },
        });
        newBadge.x = 4;
        newBadge.y = 2;
        cardFace.addChild(newBadge);
      }

      // 稀有度
      const rarity = new Text({
        text: r.rarity,
        style: {
          fontFamily: Theme.fonts.body,
          fontSize: 10,
          fill: rarityColor,
          fontWeight: "bold",
        },
      });
      rarity.anchor.set(1, 0);
      rarity.x = cardW - 4;
      rarity.y = 2;
      cardFace.addChild(rarity);

      // 角色图像
      const tex = GameApp.instance.assets.getCharacterTexture(
        r.charDef.id,
        r.charDef.visual,
        false,
      );
      const charSprite = new Sprite(tex);
      const sScale = 45 / tex.height;
      charSprite.scale.set(sScale);
      charSprite.anchor.set(0.5);
      charSprite.x = cardW / 2;
      charSprite.y = 40;
      cardFace.addChild(charSprite);

      // 名字
      const name = new Text({
        text: r.charDef.name,
        style: {
          fontFamily: Theme.fonts.body,
          fontSize: 11,
          fill: Theme.colors.textPrimary,
        },
      });
      name.anchor.set(0.5);
      name.x = cardW / 2;
      name.y = 68;
      cardFace.addChild(name);

      // 星级
      const starsText = new Text({
        text: "★".repeat(isSSR ? 3 : r.rarity === "SR" ? 2 : 1),
        style: { fontSize: 10, fill: rarityColor },
      });
      starsText.anchor.set(0.5);
      starsText.x = cardW / 2;
      starsText.y = 85;
      cardFace.addChild(starsText);

      // 碎片（重复）
      if (!r.isNew && r.shardsAwarded > 0) {
        const shardText = new Text({
          text: `碎片 +${r.shardsAwarded}`,
          style: {
            fontFamily: Theme.fonts.body,
            fontSize: 9,
            fill: Theme.colors.textDim,
          },
        });
        shardText.anchor.set(0.5);
        shardText.x = cardW / 2;
        shardText.y = 98;
        cardFace.addChild(shardText);
      }

      card.addChild(cardFace);

      // 翻卡动画序列
      card.alpha = 0;
      card.scale.set(0.3);

      // 阶段 1：卡片从小变大飞入
      gsap.to(card, { alpha: 1, duration: 0.2, delay: revealDelay - 0.2 });
      gsap.to(card.scale, {
        x: 1,
        y: 1,
        duration: 0.25,
        delay: revealDelay - 0.2,
        ease: "back.out(1.5)",
      });

      // 阶段 2：翻转（scaleX 0→1 模拟翻转）
      gsap.to(card.scale, {
        x: 0,
        duration: 0.12,
        delay: revealDelay,
        ease: "power2.in",
        onComplete: () => {
          cardBack.visible = false;
          cardFace.visible = true;

          // SSR 特效
          if (isSSR) {
            // 屏幕闪白
            const flash = new Graphics();
            flash.rect(0, 0, W, H);
            flash.fill({ color: rarityColor, alpha: 0.4 });
            flash.alpha = 0;
            overlay.addChild(flash);
            gsap.to(flash, { alpha: 1, duration: 0.08 });
            gsap.to(flash, {
              alpha: 0,
              duration: 0.4,
              delay: 0.08,
              onComplete: () => flash.destroy(),
            });

            // 粒子爆发
            for (let p = 0; p < 12; p++) {
              const particle = new Graphics();
              const pSize = 2 + Math.random() * 3;
              particle.circle(0, 0, pSize);
              particle.fill({ color: rarityColor, alpha: 0.8 });
              particle.x = card.x;
              particle.y = card.y;
              overlay.addChild(particle);
              const angle = (Math.PI * 2 * p) / 12;
              const dist = 50 + Math.random() * 40;
              gsap.to(particle, {
                x: card.x + Math.cos(angle) * dist,
                y: card.y + Math.sin(angle) * dist,
                alpha: 0,
                duration: 0.6,
                ease: "power2.out",
                onComplete: () => particle.destroy(),
              });
            }

            // 音效
            GameApp.instance.audio.playSe("ultimate");
          } else {
            GameApp.instance.audio.playSe("ui_confirm");
          }
        },
      });
      // 翻转回来
      gsap.to(card.scale, {
        x: 1,
        duration: 0.15,
        delay: revealDelay + 0.12,
        ease: "power2.out",
      });

      overlay.addChild(card);
    });

    // 关闭按钮
    const closeBtn = new Container();
    closeBtn.x = W / 2;
    closeBtn.y = startY + rows * (cardH + gap) + 30;

    const closeBg = new Graphics();
    closeBg.roundRect(-60, -18, 120, 36, 8);
    closeBg.fill({ color: Theme.colors.btnPrimary, alpha: 0.7 });
    closeBtn.addChild(closeBg);

    const closeTxt = new Text({
      text: "确认",
      style: { fontFamily: Theme.fonts.body, fontSize: 14, fill: 0xffffff },
    });
    closeTxt.anchor.set(0.5);
    closeBtn.addChild(closeTxt);

    closeBtn.eventMode = "static";
    closeBtn.cursor = "pointer";
    closeBtn.on("pointertap", () => {
      this._removeResults();
      this._rebuild();
    });
    overlay.addChild(closeBtn);

    this._resultContainer = overlay;
    this.container.addChild(overlay);
  }

  private _removeResults(): void {
    if (this._resultContainer) {
      this._resultContainer.destroy({ children: true });
      this.container.removeChild(this._resultContainer);
      this._resultContainer = null;
    }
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
