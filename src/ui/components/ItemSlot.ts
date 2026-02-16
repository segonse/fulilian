// 道具/装备格子组件 — 图标 + 数量 + 稀有度边框 + 悬停高亮
import { Graphics } from 'pixi.js';
import { UIComponent } from '../framework/UIComponent';
import { UIText } from '../framework/UIText';
import { Theme, getRarityColor } from '../theme/Theme';

export interface ItemSlotOptions {
  itemId?: string;
  icon?: string;
  count?: number;
  rarity?: string;       // 'R' | 'SR' | 'SSR' | 'common'
  size?: number;
  empty?: boolean;
  equipped?: boolean;
  onClick?: (itemId: string) => void;
}

export class ItemSlot extends UIComponent {
  private _bg: Graphics;
  private _iconText: UIText | null = null;
  private _countText: UIText | null = null;
  private _equippedBadge: UIText | null = null;
  private _itemId: string;
  private _empty: boolean;
  private _onClick: ((itemId: string) => void) | null;

  constructor(options: ItemSlotOptions = {}) {
    const size = options.size ?? 64;
    super({ width: size, height: size, interactive: true });

    this._itemId = options.itemId ?? '';
    this._empty = options.empty ?? !options.icon;
    this._onClick = options.onClick ?? null;

    const rarityColor = options.rarity ? getRarityColor(options.rarity) : Theme.colors.surfaceBorder;

    // 背景
    this._bg = new Graphics();
    this._bg.roundRect(0, 0, size, size, Theme.radius.md);
    this._bg.fill({ color: this._empty ? Theme.colors.surfaceLight : Theme.colors.surface, alpha: 0.9 });
    this._bg.roundRect(0, 0, size, size, Theme.radius.md);
    this._bg.stroke({
      color: this._empty ? Theme.colors.surfaceBorder : rarityColor,
      width: this._empty ? 1 : 1.5,
      alpha: this._empty ? 0.3 : 0.7,
    });
    this.addChild(this._bg);

    // 图标
    if (options.icon) {
      this._iconText = new UIText({
        text: options.icon,
        style: { fontSize: size * 0.45 },
      });
      this._iconText.x = Math.round((size - this._iconText.compWidth) / 2);
      this._iconText.y = Math.round((size - this._iconText.compHeight) / 2) - (options.count ? 4 : 0);
      this.addChild(this._iconText);
    }

    // 数量（右下角）
    if (options.count && options.count > 1) {
      this._countText = new UIText({
        text: `×${options.count}`,
        style: {
          fontSize: Theme.fontSize.xs,
          fill: Theme.colors.textDim,
          fontWeight: 'bold',
        },
      });
      this._countText.x = size - this._countText.compWidth - 4;
      this._countText.y = size - this._countText.compHeight - 2;
      this.addChild(this._countText);
    }

    // 已装备标记
    if (options.equipped) {
      this._equippedBadge = new UIText({
        text: 'E',
        style: {
          fontSize: 9,
          fill: Theme.colors.textBright,
          fontWeight: 'bold',
        },
      });
      // 带背景的小徽章
      const badge = new Graphics();
      badge.roundRect(0, 0, 14, 14, 3);
      badge.fill({ color: Theme.colors.primary, alpha: 0.9 });
      badge.x = size - 16;
      badge.y = 2;
      this.addChild(badge);
      this._equippedBadge.x = size - 14;
      this._equippedBadge.y = 3;
      this.addChild(this._equippedBadge);
    }

    // 交互
    this.eventMode = 'static';
    this.cursor = this._empty ? 'default' : 'pointer';

    this.on('pointerover', () => {
      if (this._empty) return;
      this._bg.clear();
      this._bg.roundRect(0, 0, size, size, Theme.radius.md);
      this._bg.fill({ color: Theme.colors.surfaceHover, alpha: 0.95 });
      this._bg.roundRect(0, 0, size, size, Theme.radius.md);
      this._bg.stroke({ color: rarityColor, width: 2, alpha: 0.9 });
    });

    this.on('pointerout', () => {
      if (this._empty) return;
      this._bg.clear();
      this._bg.roundRect(0, 0, size, size, Theme.radius.md);
      this._bg.fill({ color: Theme.colors.surface, alpha: 0.9 });
      this._bg.roundRect(0, 0, size, size, Theme.radius.md);
      this._bg.stroke({ color: rarityColor, width: 1.5, alpha: 0.7 });
    });

    this.on('pointerdown', () => {
      if (this._empty || !this._itemId) return;
      this._onClick?.(this._itemId);
    });
  }

  get itemId(): string {
    return this._itemId;
  }

  get isEmpty(): boolean {
    return this._empty;
  }
}
