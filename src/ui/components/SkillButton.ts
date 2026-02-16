// 技能按钮组件 — 图标 + 技能名 + MP消耗 + 冷却遮罩 + 悬停提示
import { Graphics } from 'pixi.js';
import { UIComponent } from '../framework/UIComponent';
import { UIText } from '../framework/UIText';
import { Theme } from '../theme/Theme';
import { getElementColor } from '../theme/Theme';

export interface SkillButtonOptions {
  id: string;
  name: string;
  description?: string;
  mpCost?: number;
  energyCost?: number;
  element?: string;
  isUltimate?: boolean;
  disabled?: boolean;
  width?: number;
  height?: number;
  onClick?: (skillId: string) => void;
}

export class SkillButton extends UIComponent {
  private _bg: Graphics;
  private _nameText: UIText;
  private _costText: UIText;
  private _elementStrip: Graphics | null = null;
  private _disabledOverlay: Graphics;
  private _skillId: string;
  private _disabled: boolean;
  private _hovered = false;
  private _pressed = false;
  private _onClick: ((skillId: string) => void) | null;
  private _isUltimate: boolean;

  constructor(options: SkillButtonOptions) {
    const w = options.width ?? 180;
    const h = options.height ?? 44;
    super({ width: w, height: h, interactive: true });

    this._skillId = options.id;
    this._disabled = options.disabled ?? false;
    this._onClick = options.onClick ?? null;
    this._isUltimate = options.isUltimate ?? false;

    // 背景
    this._bg = new Graphics();
    this.addChild(this._bg);

    // 属性色条（左侧 3px 竖条）
    if (options.element && options.element !== 'none') {
      this._elementStrip = new Graphics();
      this._elementStrip.roundRect(0, 0, 3, h, 2);
      this._elementStrip.fill({ color: getElementColor(options.element) });
      this.addChild(this._elementStrip);
    }

    // 技能名
    const textStartX = this._elementStrip ? 10 : 8;
    this._nameText = new UIText({
      text: this._isUltimate ? `⚡ ${options.name}` : options.name,
      style: {
        fontSize: Theme.fontSize.sm,
        fill: this._isUltimate ? Theme.colors.gold : Theme.colors.text,
        fontWeight: this._isUltimate ? 'bold' : 'normal',
      },
      x: textStartX,
      y: 6,
    });
    this.addChild(this._nameText);

    // 消耗显示
    const costLabel = options.isUltimate
      ? `⚡${options.energyCost ?? 100}`
      : `MP ${options.mpCost ?? 0}`;
    this._costText = new UIText({
      text: costLabel,
      style: {
        fontSize: Theme.fontSize.xs,
        fill: options.isUltimate ? Theme.colors.energy : Theme.colors.mp,
      },
      x: textStartX,
      y: 24,
    });
    this.addChild(this._costText);

    // 禁用遮罩
    this._disabledOverlay = new Graphics();
    this.addChild(this._disabledOverlay);

    this._draw();
    this._bindEvents();
  }

  private _draw(): void {
    const w = this._compWidth;
    const h = this._compHeight;

    let bgColor: number;
    if (this._disabled) {
      bgColor = Theme.colors.btnDisabled;
    } else if (this._pressed) {
      bgColor = this._isUltimate ? 0x8b6914 : Theme.colors.btnPrimaryPressed;
    } else if (this._hovered) {
      bgColor = this._isUltimate ? 0x4a3a0a : Theme.colors.surfaceHover;
    } else {
      bgColor = this._isUltimate ? 0x2a1f05 : Theme.colors.surface;
    }

    this._bg.clear();
    this._bg.roundRect(0, 0, w, h, Theme.radius.md);
    this._bg.fill({ color: bgColor, alpha: 0.9 });
    this._bg.roundRect(0, 0, w, h, Theme.radius.md);
    this._bg.stroke({
      color: this._isUltimate ? Theme.colors.gold : Theme.colors.surfaceBorder,
      width: this._isUltimate ? 1.5 : 1,
      alpha: this._disabled ? 0.2 : 0.5,
    });

    // 禁用遮罩
    this._disabledOverlay.clear();
    if (this._disabled) {
      this._disabledOverlay.roundRect(0, 0, w, h, Theme.radius.md);
      this._disabledOverlay.fill({ color: 0x000000, alpha: 0.4 });
    }
  }

  private _bindEvents(): void {
    this.eventMode = 'static';
    this.cursor = this._disabled ? 'default' : 'pointer';

    this.on('pointerover', () => {
      if (this._disabled) return;
      this._hovered = true;
      this._draw();
    });
    this.on('pointerout', () => {
      this._hovered = false;
      this._pressed = false;
      this._draw();
    });
    this.on('pointerdown', () => {
      if (this._disabled) return;
      this._pressed = true;
      this._draw();
    });
    this.on('pointerup', () => {
      if (this._disabled || !this._pressed) return;
      this._pressed = false;
      this._draw();
      this._onClick?.(this._skillId);
    });
    this.on('pointerupoutside', () => {
      this._pressed = false;
      this._draw();
    });
  }

  // ===== 公共 API =====

  get skillId(): string {
    return this._skillId;
  }

  get disabled(): boolean {
    return this._disabled;
  }

  set disabled(value: boolean) {
    this._disabled = value;
    this.cursor = value ? 'default' : 'pointer';
    this._nameText.alpha = value ? 0.4 : 1;
    this._costText.alpha = value ? 0.4 : 1;
    this._draw();
  }

  set onClick(fn: ((skillId: string) => void) | null) {
    this._onClick = fn;
  }
}
