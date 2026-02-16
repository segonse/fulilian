// 角色卡片组件 — 头像 + 星级 + 等级 + 属性图标 + 名字
import { Graphics } from "pixi.js";
import { UIComponent } from "../framework/UIComponent";
import { UIText } from "../framework/UIText";
import { UISprite } from "../framework/UISprite";
import { StarRating } from "./StarRating";
import { Theme, getElementColor, getRarityColor } from "../theme/Theme";

export interface CharacterCardOptions {
  id: string;
  name: string;
  level: number;
  stars: number;
  rarity: string; // 'R' | 'SR' | 'SSR'
  element: string;
  icon?: string; // emoji 占位图标
  portraitSrc?: string; // 立绘路径
  width?: number;
  height?: number;
  selected?: boolean;
  onClick?: (charId: string) => void;
}

export class CharacterCard extends UIComponent {
  private _bg: Graphics;
  private _portrait: UISprite | UIText;
  private _nameText: UIText;
  private _levelText: UIText;
  private _starRating: StarRating;
  private _rarityStrip: Graphics;
  private _elementBadge: UIText;
  private _selectedBorder: Graphics;
  private _charId: string;
  private _selected: boolean;
  private _onClick: ((charId: string) => void) | null;

  constructor(options: CharacterCardOptions) {
    const w = options.width ?? 120;
    const h = options.height ?? 160;
    super({ width: w, height: h, interactive: true });

    this._charId = options.id;
    this._selected = options.selected ?? false;
    this._onClick = options.onClick ?? null;

    const rarityColor = getRarityColor(options.rarity);
    const elemColor = getElementColor(options.element);

    // 背景
    this._bg = new Graphics();
    this._bg.roundRect(0, 0, w, h, Theme.radius.lg);
    this._bg.fill({ color: Theme.colors.surface, alpha: 0.95 });
    this._bg.roundRect(0, 0, w, h, Theme.radius.lg);
    this._bg.stroke({
      color: Theme.colors.surfaceBorder,
      width: 1,
      alpha: 0.4,
    });
    this.addChild(this._bg);

    // 稀有度顶部色条
    this._rarityStrip = new Graphics();
    this._rarityStrip.rect(0, 0, w, 4);
    this._rarityStrip.fill({ color: rarityColor });
    this.addChild(this._rarityStrip);

    // 头像区域
    const portraitSize = w - 16;
    const portraitY = 10;
    if (options.portraitSrc) {
      this._portrait = new UISprite({
        src: options.portraitSrc,
        width: portraitSize,
        height: portraitSize,
        x: 8,
        y: portraitY,
        fit: "cover",
        rounded: true,
        radius: Theme.radius.md,
      });
    } else {
      // emoji 占位
      this._portrait = new UIText({
        text: options.icon ?? "👤",
        style: { fontSize: portraitSize * 0.6 },
      });
      this._portrait.x = Math.round((w - this._portrait.compWidth) / 2);
      this._portrait.y =
        portraitY + Math.round((portraitSize - this._portrait.compHeight) / 2);
    }
    this.addChild(this._portrait);

    // 属性徽章（右上角）
    const elemMap: Record<string, string> = {
      fire: "🔥",
      ice: "❄️",
      thunder: "⚡",
      light: "✨",
      dark: "🌑",
      none: "",
    };
    this._elementBadge = new UIText({
      text: elemMap[options.element] ?? "",
      style: { fontSize: 14 },
      x: w - 22,
      y: 10,
    });
    this.addChild(this._elementBadge);

    // 等级
    const infoY = portraitY + portraitSize + 4;
    this._levelText = new UIText({
      text: `Lv.${options.level}`,
      style: {
        fontSize: Theme.fontSize.xs,
        fill: Theme.colors.textDim,
      },
    });
    this._levelText.x = Math.round((w - this._levelText.compWidth) / 2);
    this._levelText.y = infoY;
    this.addChild(this._levelText);

    // 名字
    this._nameText = new UIText({
      text: options.name,
      style: {
        fontSize: Theme.fontSize.sm,
        fill: Theme.colors.text,
        fontWeight: "bold",
      },
    });
    this._nameText.x = Math.round((w - this._nameText.compWidth) / 2);
    this._nameText.y = infoY + 14;
    this.addChild(this._nameText);

    // 星级
    this._starRating = new StarRating({
      stars: options.stars,
      maxStars: 6,
      size: 8,
    });
    this._starRating.x = Math.round((w - this._starRating.compWidth) / 2);
    this._starRating.y = infoY + 30;
    this.addChild(this._starRating);

    // 选中边框
    this._selectedBorder = new Graphics();
    this.addChild(this._selectedBorder);
    this._drawSelectedBorder();

    // 交互
    this.eventMode = "static";
    this.cursor = "pointer";
    this.on("pointerover", () => {
      if (!this._selected) {
        this._bg.clear();
        this._bg.roundRect(0, 0, w, h, Theme.radius.lg);
        this._bg.fill({ color: Theme.colors.surfaceHover, alpha: 0.95 });
        this._bg.roundRect(0, 0, w, h, Theme.radius.lg);
        this._bg.stroke({
          color: Theme.colors.surfaceBorder,
          width: 1,
          alpha: 0.6,
        });
      }
    });
    this.on("pointerout", () => {
      if (!this._selected) {
        this._bg.clear();
        this._bg.roundRect(0, 0, w, h, Theme.radius.lg);
        this._bg.fill({ color: Theme.colors.surface, alpha: 0.95 });
        this._bg.roundRect(0, 0, w, h, Theme.radius.lg);
        this._bg.stroke({
          color: Theme.colors.surfaceBorder,
          width: 1,
          alpha: 0.4,
        });
      }
    });
    this.on("pointerdown", () => {
      this._onClick?.(this._charId);
    });
  }

  private _drawSelectedBorder(): void {
    this._selectedBorder.clear();
    if (this._selected) {
      this._selectedBorder.roundRect(
        0,
        0,
        this._compWidth,
        this._compHeight,
        Theme.radius.lg,
      );
      this._selectedBorder.stroke({
        color: Theme.colors.primary,
        width: 2,
        alpha: 0.9,
      });
    }
  }

  get charId(): string {
    return this._charId;
  }

  get selected(): boolean {
    return this._selected;
  }

  set selected(value: boolean) {
    this._selected = value;
    this._drawSelectedBorder();
  }

  updateLevel(level: number): void {
    this._levelText.text = `Lv.${level}`;
    this._levelText.x = Math.round(
      (this._compWidth - this._levelText.compWidth) / 2,
    );
  }

  updateStars(stars: number): void {
    this._starRating.stars = stars;
    this._starRating.x = Math.round(
      (this._compWidth - this._starRating.compWidth) / 2,
    );
  }
}
