// 大厅主界面 — 6 个入口按钮 + 顶部货币栏 + 角色展示
import { Container, Graphics, Text, Sprite } from "pixi.js";
import gsap from "gsap";
import type { GameScene } from "../core/SceneManager";
import { GameApp } from "../core/GameApp";
import { SaveManager } from "../core/SaveManager";
import { EconomySystem } from "../systems/EconomySystem";
import { CharacterSystem } from "../systems/CharacterSystem";
import { QuestSystem } from "../systems/QuestSystem";
import { Theme } from "../ui/theme/Theme";

// 大厅入口按钮配置
const LOBBY_BUTTONS = [
  { id: "adventure", icon: "⚔️", label: "冒险", scene: "map", color: 0xef4444 },
  {
    id: "character",
    icon: "👤",
    label: "角色",
    scene: "character",
    color: 0x6c63ff,
  },
  { id: "team", icon: "🛡️", label: "编队", scene: "team", color: 0x4ade80 },
  { id: "gacha", icon: "🎲", label: "招募", scene: "gacha", color: 0xfbbf24 },
  {
    id: "inventory",
    icon: "🎒",
    label: "背包",
    scene: "inventory",
    color: 0x60a5fa,
  },
  { id: "quest", icon: "📜", label: "任务", scene: "quest", color: 0xa78bfa },
  {
    id: "settings",
    icon: "⚙️",
    label: "设置",
    scene: "settings",
    color: 0x64748b,
  },
];

export class LobbyScreen implements GameScene {
  name = "lobby";
  container = new Container();

  private _currencyTexts: { gold: Text; diamond: Text; stamina: Text } | null =
    null;

  async init(): Promise<void> {
    const { width: W, height: H } = GameApp.instance;

    // BGM
    GameApp.instance.audio.playBgm("intermission");

    // 每日重置检查
    EconomySystem.checkDailyReset();

    // 背景
    const bg = new Graphics();
    bg.rect(0, 0, W, H);
    bg.fill({ color: Theme.colors.bg });
    this.container.addChild(bg);

    // 背景装饰
    this._drawBackgroundDecor(W, H);

    // 顶部货币栏
    this._buildTopBar(W);

    // 中央角色展示区域
    await this._buildCharacterShowcase(W, H);

    // 底部按钮面板
    this._buildBottomNav(W, H);

    // 可领取任务提示
    const claimable = QuestSystem.getClaimableQuests();
    if (claimable.length > 0) {
      this._showQuestBadge(W, H, claimable.length);
    }
  }

  update(_delta: number): void {
    // 刷新货币显示
    if (this._currencyTexts) {
      this._currencyTexts.gold.text = `💰 ${EconomySystem.getCurrency("gold")}`;
      this._currencyTexts.diamond.text = `💎 ${EconomySystem.getCurrency("diamond")}`;
      this._currencyTexts.stamina.text = `⚡ ${EconomySystem.getStamina()}/${EconomySystem.getMaxStamina()}`;
    }
  }

  destroy(): void {
    this._currencyTexts = null;
    this.container.destroy({ children: true });
    this.container = new Container();
  }

  // ===== 背景装饰 =====

  private _drawBackgroundDecor(W: number, H: number): void {
    const decor = new Graphics();
    // 渐变光晕
    decor.circle(W / 2, H * 0.35, 200);
    decor.fill({ color: Theme.colors.primary, alpha: 0.03 });
    decor.circle(W / 2, H * 0.35, 120);
    decor.fill({ color: Theme.colors.accent, alpha: 0.04 });

    // 底部渐变
    decor.rect(0, H * 0.7, W, H * 0.3);
    decor.fill({ color: 0x000000, alpha: 0.3 });

    this.container.addChild(decor);
  }

  // ===== 顶部货币栏 =====

  private _buildTopBar(W: number): void {
    const bar = new Container();
    bar.y = 0;

    const barBg = new Graphics();
    barBg.rect(0, 0, W, 44);
    barBg.fill({ color: Theme.colors.surface, alpha: 0.85 });
    barBg.moveTo(0, 44);
    barBg.lineTo(W, 44);
    barBg.stroke({ color: Theme.colors.surfaceBorder, width: 1, alpha: 0.5 });
    bar.addChild(barBg);

    // 玩家等级
    const lvl = SaveManager.data?.playerLevel ?? 1;
    const lvlText = new Text({
      text: `Lv.${lvl}`,
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 14,
        fill: Theme.colors.textPrimary,
      },
    });
    lvlText.x = 12;
    lvlText.y = 14;
    bar.addChild(lvlText);

    // 金币
    const goldText = new Text({
      text: `💰 ${EconomySystem.getCurrency("gold")}`,
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 13,
        fill: Theme.colors.gold,
      },
    });
    goldText.x = W - 360;
    goldText.y = 14;
    bar.addChild(goldText);

    // 钻石
    const diamondText = new Text({
      text: `💎 ${EconomySystem.getCurrency("diamond")}`,
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 13,
        fill: Theme.colors.info,
      },
    });
    diamondText.x = W - 240;
    diamondText.y = 14;
    bar.addChild(diamondText);

    // 体力
    const staminaText = new Text({
      text: `⚡ ${EconomySystem.getStamina()}/${EconomySystem.getMaxStamina()}`,
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 13,
        fill: Theme.colors.energy,
      },
    });
    staminaText.x = W - 120;
    staminaText.y = 14;
    bar.addChild(staminaText);

    this._currencyTexts = {
      gold: goldText,
      diamond: diamondText,
      stamina: staminaText,
    };
    this.container.addChild(bar);
  }

  // ===== 中央角色展示 =====

  private async _buildCharacterShowcase(W: number, H: number): Promise<void> {
    const showcase = new Container();
    showcase.y = 60;

    // 标题
    const title = new Text({
      text: "葬送的芙莉蓮",
      style: {
        fontFamily: Theme.fonts.display,
        fontSize: 28,
        fill: Theme.colors.textPrimary,
        dropShadow: {
          color: Theme.colors.primary,
          blur: 8,
          distance: 0,
          alpha: 0.3,
        },
      },
    });
    title.anchor.set(0.5, 0);
    title.x = W / 2;
    title.y = 10;
    showcase.addChild(title);

    // 角色头像列表
    const chars = CharacterSystem.getAllUnlockedCharacters();
    const cardW = 80;
    const cardH = 100;
    const gap = 12;
    const totalW = chars.length * (cardW + gap) - gap;
    const startX = (W - totalW) / 2;

    for (let i = 0; i < chars.length; i++) {
      const info = chars[i];
      const card = new Container();
      card.x = startX + i * (cardW + gap);
      card.y = 60;

      // 卡片背景
      const cardBg = new Graphics();
      const rarityColor =
        info.def.rarity === "SSR"
          ? Theme.colors.raritySSR
          : info.def.rarity === "SR"
            ? Theme.colors.raritySR
            : Theme.colors.rarityR;
      cardBg.roundRect(0, 0, cardW, cardH, 8);
      cardBg.fill({ color: Theme.colors.surface, alpha: 0.7 });
      cardBg.roundRect(0, 0, cardW, cardH, 8);
      cardBg.stroke({ color: rarityColor, width: 1, alpha: 0.5 });
      card.addChild(cardBg);

      // 角色图像
      const tex = await GameApp.instance.assets.getCharacterTextureAsync(
        info.def.id,
        info.def.visual,
        false,
      );
      const charSprite = new Sprite(tex);
      const spriteH = 45;
      const sScale = spriteH / tex.height;
      charSprite.scale.set(sScale);
      charSprite.anchor.set(0.5);
      charSprite.x = cardW / 2;
      charSprite.y = 30;
      card.addChild(charSprite);

      // 角色名
      const name = new Text({
        text: info.def.name,
        style: {
          fontFamily: Theme.fonts.body,
          fontSize: 11,
          fill: Theme.colors.text,
        },
      });
      name.anchor.set(0.5);
      name.x = cardW / 2;
      name.y = 60;
      card.addChild(name);

      // 等级
      const lv = new Text({
        text: `Lv.${info.state?.level ?? 1}`,
        style: {
          fontFamily: Theme.fonts.body,
          fontSize: 10,
          fill: Theme.colors.textDim,
        },
      });
      lv.anchor.set(0.5);
      lv.x = cardW / 2;
      lv.y = 78;
      card.addChild(lv);

      // 稀有度星
      const stars = new Text({
        text: "★".repeat(info.state?.awakening ?? 1),
        style: { fontSize: 9, fill: rarityColor },
      });
      stars.anchor.set(0.5);
      stars.x = cardW / 2;
      stars.y = 92;
      card.addChild(stars);

      // 点击进入角色详情
      card.eventMode = "static";
      card.cursor = "pointer";
      card.on("pointertap", () => {
        console.log(`查看角色: ${info.def.name}`);
      });

      // 入场动画
      card.alpha = 0;
      card.y += 20;
      gsap.to(card, {
        alpha: 1,
        y: card.y - 20,
        duration: 0.4,
        delay: 0.1 + i * 0.08,
        ease: Theme.ease.out,
      });

      showcase.addChild(card);
    }

    this.container.addChild(showcase);
  }

  // ===== 底部导航按钮 =====

  private _buildBottomNav(W: number, H: number): void {
    const nav = new Container();

    // 底部面板背景
    const navH = 140;
    const navY = H - navH;
    const navBg = new Graphics();
    navBg.roundRect(0, navY, W, navH, 16);
    navBg.fill({ color: Theme.colors.surface, alpha: 0.9 });
    navBg.moveTo(16, navY);
    navBg.lineTo(W - 16, navY);
    navBg.stroke({ color: Theme.colors.surfaceBorder, width: 1, alpha: 0.4 });
    nav.addChild(navBg);

    // 按钮布局：6 个均匀分布
    const btnSize = 70;
    const gap =
      (W - LOBBY_BUTTONS.length * btnSize) / (LOBBY_BUTTONS.length + 1);

    LOBBY_BUTTONS.forEach((cfg, i) => {
      const btn = new Container();
      const bx = gap + i * (btnSize + gap) + btnSize / 2;
      const by = navY + navH / 2;
      btn.x = bx;
      btn.y = by;

      // 按钮背景
      const bg = new Graphics();
      bg.circle(0, -8, btnSize / 2 - 4);
      bg.fill({ color: cfg.color, alpha: 0.15 });
      bg.circle(0, -8, btnSize / 2 - 4);
      bg.stroke({ color: cfg.color, width: 1.5, alpha: 0.4 });
      btn.addChild(bg);

      // 图标
      const icon = new Text({
        text: cfg.icon,
        style: { fontSize: 24 },
      });
      icon.anchor.set(0.5);
      icon.y = -10;
      btn.addChild(icon);

      // 文字
      const label = new Text({
        text: cfg.label,
        style: {
          fontFamily: Theme.fonts.body,
          fontSize: 12,
          fill: Theme.colors.text,
        },
      });
      label.anchor.set(0.5);
      label.y = 22;
      btn.addChild(label);

      // 交互
      btn.eventMode = "static";
      btn.cursor = "pointer";
      btn.on("pointerover", () => {
        gsap.to(btn.scale, { x: 1.1, y: 1.1, duration: 0.15 });
      });
      btn.on("pointerout", () => {
        gsap.to(btn.scale, { x: 1, y: 1, duration: 0.15 });
      });
      btn.on("pointertap", () => this._onNavTap(cfg));

      // 入场动画
      btn.alpha = 0;
      btn.y += 30;
      gsap.to(btn, {
        alpha: 1,
        y: btn.y - 30,
        duration: 0.4,
        delay: 0.2 + i * 0.06,
        ease: Theme.ease.bounce,
      });

      nav.addChild(btn);
    });

    this.container.addChild(nav);
  }

  // ===== 任务提示徽标 =====

  private _showQuestBadge(W: number, H: number, count: number): void {
    // 在任务按钮位置附近显示红点
    const badge = new Graphics();
    badge.circle(0, 0, 10);
    badge.fill({ color: Theme.colors.danger });

    const num = new Text({
      text: `${count}`,
      style: { fontFamily: Theme.fonts.body, fontSize: 10, fill: 0xffffff },
    });
    num.anchor.set(0.5);

    const container = new Container();
    container.addChild(badge, num);

    // 任务是第 6 个按钮
    const btnSize = 70;
    const gap =
      (W - LOBBY_BUTTONS.length * btnSize) / (LOBBY_BUTTONS.length + 1);
    container.x = gap + 5 * (btnSize + gap) + btnSize / 2 + 20;
    container.y = H - 140 + 26;

    gsap.to(container.scale, {
      x: 1.2,
      y: 1.2,
      duration: 0.6,
      yoyo: true,
      repeat: -1,
      ease: "sine.inOut",
    });

    this.container.addChild(container);
  }

  // ===== 导航处理 =====

  private async _onNavTap(cfg: (typeof LOBBY_BUTTONS)[number]): Promise<void> {
    const scenes = GameApp.instance.scenes;

    switch (cfg.scene) {
      case "map":
        await scenes.switchTo("map", { type: "slide_left", duration: 0.3 });
        break;
      case "character":
        await scenes.switchTo("character", { type: "fade", duration: 0.3 });
        break;
      case "team":
        await scenes.switchTo("team", { type: "fade", duration: 0.3 });
        break;
      case "gacha":
        await scenes.switchTo("gacha", { type: "fade", duration: 0.3 });
        break;
      case "inventory":
        await scenes.switchTo("inventory", { type: "fade", duration: 0.3 });
        break;
      case "quest":
        await scenes.switchTo("quest", { type: "fade", duration: 0.3 });
        break;
      case "settings":
        await scenes.switchTo("settings", { type: "fade", duration: 0.3 });
        break;
    }
  }
}
