// UI 按钮组件 — 支持四态（normal/hover/pressed/disabled）、图标、音效回调
import { Graphics, FederatedPointerEvent } from 'pixi.js';
import gsap from 'gsap';
import { UIComponent, UIComponentOptions } from './UIComponent';
import { UIText } from './UIText';
import { Theme } from '../theme/Theme';

export interface UIButtonStyle {
  bgColor: number;
  bgHoverColor: number;
  bgPressedColor: number;
  bgDisabledColor: number;
  textColor: number;
  textDisabledColor: number;
  fontSize: number;
  radius: number;
  borderColor?: number;
  borderWidth?: number;
  paddingX: number;
  paddingY: number;
}

export interface UIButtonOptions extends UIComponentOptions {
  label?: string;
  style?: Partial<UIButtonStyle>;
  preset?: 'primary' | 'secondary' | 'danger' | 'ghost';
  icon?: string;
  disabled?: boolean;
  onClick?: () => void;
  onHover?: () => void;
}

// 预设按钮样式
const BUTTON_PRESETS: Record<string, Partial<UIButtonStyle>> = {
  primary: {
    bgColor: Theme.colors.btnPrimary,
    bgHoverColor: Theme.colors.btnPrimaryHover,
    bgPressedColor: Theme.colors.btnPrimaryPressed,
    textColor: Theme.colors.textBright,
    radius: Theme.radius.md,
  },
  secondary: {
    bgColor: Theme.colors.btnSecondary,
    bgHoverColor: Theme.colors.btnSecondaryHover,
    bgPressedColor: Theme.colors.surfaceLight,
    textColor: Theme.colors.text,
    radius: Theme.radius.md,
    borderColor: Theme.colors.surfaceBorder,
    borderWidth: 1,
  },
  danger: {
    bgColor: Theme.colors.btnDanger,
    bgHoverColor: Theme.colors.btnDangerHover,
    bgPressedColor: 0xdc2626,
    textColor: Theme.colors.textBright,
    radius: Theme.radius.md,
  },
  ghost: {
    bgColor: 0x000000,
    bgHoverColor: Theme.colors.surfaceLight,
    bgPressedColor: Theme.colors.surface,
    textColor: Theme.colors.textDim,
    radius: Theme.radius.md,
  },
};

const DEFAULT_STYLE: UIButtonStyle = {
  bgColor: Theme.colors.btnPrimary,
  bgHoverColor: Theme.colors.btnPrimaryHover,
  bgPressedColor: Theme.colors.btnPrimaryPressed,
  bgDisabledColor: Theme.colors.btnDisabled,
  textColor: Theme.colors.textBright,
  textDisabledColor: Theme.colors.textMuted,
  fontSize: Theme.fontSize.md,
  radius: Theme.radius.md,
  paddingX: Theme.spacing.xl,
  paddingY: Theme.spacing.lg,
};

export class UIButton extends UIComponent {
  private _bg: Graphics;
  private _label: UIText | null = null;
  private _iconText: UIText | null = null;
  private _style: UIButtonStyle;
  private _disabled: boolean;
  private _pressed = false;
  private _hovered = false;
  private _onClick: (() => void) | null;
  private _onHover: (() => void) | null;

  constructor(options: UIButtonOptions = {}) {
    super({ ...options, interactive: true });

    // 合并样式
    const presetStyle = options.preset ? BUTTON_PRESETS[options.preset] : {};
    this._style = { ...DEFAULT_STYLE, ...presetStyle, ...options.style };
    this._disabled = options.disabled ?? false;
    this._onClick = options.onClick ?? null;
    this._onHover = options.onHover ?? null;

    // 背景
    this._bg = new Graphics();
    this.addChild(this._bg);

    // 图标
    if (options.icon) {
      this._iconText = new UIText({
        text: options.icon,
        style: { fontSize: this._style.fontSize + 2 },
      });
      this.addChild(this._iconText);
    }

    // 文本标签
    if (options.label) {
      this._label = new UIText({
        text: options.label,
        preset: 'button',
        style: {
          fontSize: this._style.fontSize,
          fill: this._disabled ? this._style.textDisabledColor : this._style.textColor,
        },
      });
      this.addChild(this._label);
    }

    // 计算尺寸
    this._computeSize();
    this._draw();
    this._layoutContent();

    // 绑定交互事件
    this.eventMode = 'static';
    this.cursor = this._disabled ? 'default' : 'pointer';
    this._bindEvents();
  }

  // ===== 尺寸计算 =====

  private _computeSize(): void {
    if (this._compWidth > 0 && this._compHeight > 0) return; // 已指定尺寸

    let contentW = 0;
    let contentH = 0;

    if (this._iconText) {
      contentW += this._iconText.compWidth;
      contentH = Math.max(contentH, this._iconText.compHeight);
    }
    if (this._label) {
      if (this._iconText) contentW += Theme.spacing.md;
      contentW += this._label.compWidth;
      contentH = Math.max(contentH, this._label.compHeight);
    }

    if (this._compWidth <= 0) {
      this._compWidth = contentW + this._style.paddingX * 2;
    }
    if (this._compHeight <= 0) {
      this._compHeight = contentH + this._style.paddingY * 2;
    }
  }

  // ===== 绘制背景 =====

  private _draw(): void {
    const s = this._style;
    let bgColor: number;

    if (this._disabled) {
      bgColor = s.bgDisabledColor;
    } else if (this._pressed) {
      bgColor = s.bgPressedColor;
    } else if (this._hovered) {
      bgColor = s.bgHoverColor;
    } else {
      bgColor = s.bgColor;
    }

    this._bg.clear();

    // ghost 样式：未悬停时不画背景
    if (
      !this._disabled &&
      !this._hovered &&
      !this._pressed &&
      bgColor === 0x000000 &&
      s.bgColor === 0x000000
    ) {
      // ghost 未交互态，透明背景
    } else {
      this._bg.roundRect(0, 0, this._compWidth, this._compHeight, s.radius);
      this._bg.fill({ color: bgColor, alpha: bgColor === 0x000000 ? 0 : 1 });
    }

    // 边框
    if (s.borderColor !== undefined && s.borderWidth) {
      this._bg.roundRect(0, 0, this._compWidth, this._compHeight, s.radius);
      this._bg.stroke({ color: s.borderColor, width: s.borderWidth, alpha: 0.6 });
    }
  }

  // ===== 内容布局 =====

  private _layoutContent(): void {
    let contentW = 0;
    if (this._iconText) contentW += this._iconText.compWidth;
    if (this._label) {
      if (this._iconText) contentW += Theme.spacing.md;
      contentW += this._label.compWidth;
    }

    let startX = Math.round((this._compWidth - contentW) / 2);

    if (this._iconText) {
      this._iconText.x = startX;
      this._iconText.y = Math.round(
        (this._compHeight - this._iconText.compHeight) / 2,
      );
      startX += this._iconText.compWidth + Theme.spacing.md;
    }

    if (this._label) {
      this._label.x = startX;
      this._label.y = Math.round(
        (this._compHeight - this._label.compHeight) / 2,
      );
    }
  }

  // ===== 交互事件 =====

  private _bindEvents(): void {
    this.on('pointerover', this._onPointerOver, this);
    this.on('pointerout', this._onPointerOut, this);
    this.on('pointerdown', this._onPointerDown, this);
    this.on('pointerup', this._onPointerUp, this);
    this.on('pointerupoutside', this._onPointerUpOutside, this);
  }

  private _onPointerOver(_e: FederatedPointerEvent): void {
    if (this._disabled) return;
    this._hovered = true;
    this._draw();
    this._onHover?.();
  }

  private _onPointerOut(_e: FederatedPointerEvent): void {
    if (this._disabled) return;
    this._hovered = false;
    this._pressed = false;
    this._draw();
    gsap.to(this.scale, { x: 1, y: 1, duration: 0.1 });
  }

  private _onPointerDown(_e: FederatedPointerEvent): void {
    if (this._disabled) return;
    this._pressed = true;
    this._draw();
    gsap.to(this.scale, { x: 0.95, y: 0.95, duration: 0.08 });
  }

  private _onPointerUp(_e: FederatedPointerEvent): void {
    if (this._disabled) return;
    if (this._pressed) {
      this._pressed = false;
      this._draw();
      gsap.to(this.scale, { x: 1, y: 1, duration: 0.1 });
      this._onClick?.();
    }
  }

  private _onPointerUpOutside(_e: FederatedPointerEvent): void {
    this._pressed = false;
    this._draw();
    gsap.to(this.scale, { x: 1, y: 1, duration: 0.1 });
  }

  // ===== 公共 API =====

  get disabled(): boolean {
    return this._disabled;
  }

  set disabled(value: boolean) {
    this._disabled = value;
    this.cursor = value ? 'default' : 'pointer';
    if (this._label) {
      this._label.setColor(
        value ? this._style.textDisabledColor : this._style.textColor,
      );
    }
    this._draw();
  }

  set label(text: string) {
    if (this._label) {
      this._label.text = text;
      this._computeSize();
      this._draw();
      this._layoutContent();
    }
  }

  set onClick(fn: (() => void) | null) {
    this._onClick = fn;
  }

  // 强制固定宽度
  setFixedWidth(w: number): this {
    this._compWidth = w;
    this._draw();
    this._layoutContent();
    return this;
  }

  // ===== 销毁 =====

  override destroy(options?: boolean | { children?: boolean; texture?: boolean; textureSource?: boolean }): void {
    this.off('pointerover', this._onPointerOver, this);
    this.off('pointerout', this._onPointerOut, this);
    this.off('pointerdown', this._onPointerDown, this);
    this.off('pointerup', this._onPointerUp, this);
    this.off('pointerupoutside', this._onPointerUpOutside, this);
    super.destroy(options);
  }
}
