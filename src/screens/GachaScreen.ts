// 抽卡画面 — 单抽/十连、保底进度、结果展示
import { Container, Graphics, Text } from 'pixi.js';
import gsap from 'gsap';
import type { GameScene } from '../core/SceneManager.new';
import { GameApp } from '../core/GameApp';
import { GachaSystem, type GachaResult } from '../systems/GachaSystem';
import { EconomySystem } from '../systems/EconomySystem';
import { Theme, getRarityColor } from '../ui/theme/Theme';

export class GachaScreen implements GameScene {
  name = 'gacha';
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
      text: '招募',
      style: { fontFamily: Theme.fonts.body, fontSize: 18, fill: Theme.colors.textPrimary },
    });
    title.anchor.set(0.5, 0.5);
    title.x = W / 2;
    title.y = 22;
    this.container.addChild(title);

    // 钻石
    const diamond = new Text({
      text: `💎 ${EconomySystem.getCurrency('diamond')}`,
      style: { fontFamily: Theme.fonts.body, fontSize: 13, fill: Theme.colors.info },
    });
    diamond.x = W - 120;
    diamond.y = 14;
    this.container.addChild(diamond);
  }

  // ===== 池子信息 =====

  private _buildPoolInfo(W: number, H: number): void {
    const poolInfo = GachaSystem.getPoolInfo('standard');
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
      style: { fontFamily: Theme.fonts.display, fontSize: 22, fill: Theme.colors.energy },
    });
    poolName.anchor.set(0.5, 0);
    poolName.x = W / 2;
    poolName.y = 16;
    panel.addChild(poolName);

    // 概率显示
    const rates = new Text({
      text: `SSR: ${GachaSystem.getCurrentSSRRate('standard').toFixed(1)}%  |  SR: ${poolInfo.rates.SR}%  |  R: ${poolInfo.rates.R}%`,
      style: { fontFamily: Theme.fonts.body, fontSize: 13, fill: Theme.colors.textDim },
    });
    rates.anchor.set(0.5, 0);
    rates.x = W / 2;
    rates.y = 50;
    panel.addChild(rates);

    // 保底进度
    const pity = GachaSystem.getPityCount('standard');
    const remaining = GachaSystem.getRemainingPity('standard');
    const pityText = new Text({
      text: `保底进度: ${pity}/90  (还差 ${remaining} 抽)`,
      style: { fontFamily: Theme.fonts.body, fontSize: 12, fill: Theme.colors.accent },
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
    barFill.fill({ color: ratio >= 0.66 ? Theme.colors.energy : Theme.colors.primary, alpha: 0.8 });
    panel.addChild(barFill);

    // 单抽消耗
    const costText = new Text({
      text: `单抽: 💎${poolInfo.costPerPull}  |  十连: 💎${poolInfo.tenPullCost}`,
      style: { fontFamily: Theme.fonts.body, fontSize: 12, fill: Theme.colors.textMuted },
    });
    costText.anchor.set(0.5, 0);
    costText.x = W / 2;
    costText.y = 120;
    panel.addChild(costText);

    // 可获得角色
    const charLine = new Text({
      text: '可获得: 芙莉蓮(SSR) · 费伦(SSR) · 修塔尔克(SSR) · 辛美尔(SSR) · 赛莉耶(SSR) · 海塔(SR) · 艾泽尔(SR)',
      style: { fontFamily: Theme.fonts.body, fontSize: 10, fill: Theme.colors.textMuted, wordWrap: true, wordWrapWidth: W * 0.7 },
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
    const canSingle = GachaSystem.canPull('standard');
    this._createPullBtn('单抽 ×1', W * 0.35, btnY, canSingle, async () => {
      const result = GachaSystem.pull('standard');
      if (result) this._showResults([result]);
    });

    // 十连
    const canTen = GachaSystem.canPullTen('standard');
    this._createPullBtn('十连 ×10', W * 0.65, btnY, canTen, async () => {
      const results = GachaSystem.pullTen('standard');
      if (results) this._showResults(results);
    });
  }

  private _createPullBtn(label: string, x: number, y: number, enabled: boolean, onClick: () => void): void {
    const btnW = 160;
    const btnH = 50;
    const btn = new Container();
    btn.x = x;
    btn.y = y;

    const bg = new Graphics();
    bg.roundRect(-btnW / 2, -btnH / 2, btnW, btnH, 10);
    bg.fill({ color: enabled ? Theme.colors.energy : Theme.colors.btnDisabled, alpha: enabled ? 0.8 : 0.4 });
    if (enabled) {
      bg.roundRect(-btnW / 2, -btnH / 2, btnW, btnH, 10);
      bg.stroke({ color: 0xffffff, width: 1, alpha: 0.2 });
    }
    btn.addChild(bg);

    const txt = new Text({
      text: label,
      style: { fontFamily: Theme.fonts.body, fontSize: 18, fill: enabled ? 0x000000 : Theme.colors.textMuted, fontWeight: 'bold' },
    });
    txt.anchor.set(0.5);
    btn.addChild(txt);

    if (enabled) {
      btn.eventMode = 'static';
      btn.cursor = 'pointer';
      btn.on('pointerover', () => gsap.to(btn.scale, { x: 1.08, y: 1.08, duration: 0.15 }));
      btn.on('pointerout', () => gsap.to(btn.scale, { x: 1, y: 1, duration: 0.15 }));
      btn.on('pointertap', onClick);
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
    mask.eventMode = 'static';
    overlay.addChild(mask);

    // 结果标题
    const hasSSR = results.some(r => r.rarity === 'SSR');
    const titleColor = hasSSR ? Theme.colors.raritySSR : Theme.colors.raritySR;
    const title = new Text({
      text: hasSSR ? '✨ SSR 登场！' : '招募结果',
      style: { fontFamily: Theme.fonts.display, fontSize: 28, fill: titleColor },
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

    results.forEach((r, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const card = new Container();
      card.x = startX + col * (cardW + gap);
      card.y = startY + row * (cardH + gap);

      const rarityColor = getRarityColor(r.rarity);

      // 卡片背景
      const cardBg = new Graphics();
      cardBg.roundRect(0, 0, cardW, cardH, 8);
      cardBg.fill({ color: Theme.colors.surface, alpha: 0.9 });
      cardBg.roundRect(0, 0, cardW, cardH, 8);
      cardBg.stroke({ color: rarityColor, width: 2, alpha: 0.7 });
      card.addChild(cardBg);

      // NEW 标记
      if (r.isNew) {
        const newBadge = new Text({
          text: 'NEW!',
          style: { fontFamily: Theme.fonts.body, fontSize: 9, fill: Theme.colors.danger, fontWeight: 'bold' },
        });
        newBadge.x = 4;
        newBadge.y = 2;
        card.addChild(newBadge);
      }

      // 稀有度
      const rarity = new Text({
        text: r.rarity,
        style: { fontFamily: Theme.fonts.body, fontSize: 10, fill: rarityColor, fontWeight: 'bold' },
      });
      rarity.anchor.set(1, 0);
      rarity.x = cardW - 4;
      rarity.y = 2;
      card.addChild(rarity);

      // 图标
      const icon = new Text({ text: r.charDef.visual.icon, style: { fontSize: 32 } });
      icon.anchor.set(0.5);
      icon.x = cardW / 2;
      icon.y = 40;
      card.addChild(icon);

      // 名字
      const name = new Text({
        text: r.charDef.name,
        style: { fontFamily: Theme.fonts.body, fontSize: 11, fill: Theme.colors.textPrimary },
      });
      name.anchor.set(0.5);
      name.x = cardW / 2;
      name.y = 68;
      card.addChild(name);

      // 碎片（重复）
      if (!r.isNew && r.shardsAwarded > 0) {
        const shardText = new Text({
          text: `碎片 +${r.shardsAwarded}`,
          style: { fontFamily: Theme.fonts.body, fontSize: 9, fill: Theme.colors.textDim },
        });
        shardText.anchor.set(0.5);
        shardText.x = cardW / 2;
        shardText.y = 86;
        card.addChild(shardText);
      }

      // 入场动画
      card.alpha = 0;
      card.scale.set(0.5);
      gsap.to(card, { alpha: 1, duration: 0.3, delay: 0.1 + i * 0.08 });
      gsap.to(card.scale, { x: 1, y: 1, duration: 0.3, delay: 0.1 + i * 0.08, ease: Theme.ease.bounce });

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
      text: '确认',
      style: { fontFamily: Theme.fonts.body, fontSize: 14, fill: 0xffffff },
    });
    closeTxt.anchor.set(0.5);
    closeBtn.addChild(closeTxt);

    closeBtn.eventMode = 'static';
    closeBtn.cursor = 'pointer';
    closeBtn.on('pointertap', () => {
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
      text: '← 返回',
      style: { fontFamily: Theme.fonts.body, fontSize: 12, fill: Theme.colors.textDim },
    });
    txt.x = 8;
    txt.y = 6;
    btn.addChild(txt);

    btn.eventMode = 'static';
    btn.cursor = 'pointer';
    btn.on('pointertap', async () => {
      await GameApp.instance.scenes.switchTo('lobby', { type: 'fade', duration: 0.3 });
    });

    this.container.addChild(btn);
  }

  private _rebuild(): void {
    const children = [...this.container.children];
    children.forEach(c => c.destroy({ children: true }));
    this.container.removeChildren();
    this.init();
  }
}
