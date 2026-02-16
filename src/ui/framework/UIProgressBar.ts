// UI 进度条组件 — 用于 HP/MP/EXP/能量 等条形显示
import { Graphics } from 'pixi.js';
import gsap from 'gsap';
import { UIComponent, UIComponentOptions } from './UIComponent';
import { UIText } from './UIText';
import { Theme } from '../theme/Theme';

export interface UIProgressBarOptions extends UIComponentOptions {
  value?: number;
  maxValue?: number;
  barColor?: number;
  bgColor?: number;
  borderColor?: number;
  radius?: number;
  showText?: boolean;
  textFormat?: 'value' | 'percent' | 'both';
  // 颜色阈值（HP 条变色用）
  thresholds?: { ratio: number; color: number }[];
  // 动画
  animated?: boolean;
  animDuration?: number;
  // 延迟条（HP 减少时的白色残影）
  showTrail?: boolean;
  trailColor?: number;
}

export class UIProgressBar extends UIComponent {
  private _bg: Graphics;
  private _trail: Graphics | null = null;
  private _fill: Graphics;
  private _border: Graphics;
  private _text: UIText | null = null;

  private _value: number;
  private _maxValue: number;
  private _displayValue: number; // 动画用的显示值
  private _trailValue: number;
  private _barColor: number;
  private _bgColor: number;
  private _borderColor: number;
  private _radius: number;
  private _showText: boolean;
  private _textFormat: 'value' | 'percent' | 'both';
  private _thresholds: { ratio: number; color: number }[];
  private _animated: boolean;
  private _animDuration: number;
  private _showTrail: boolean;
  private _trailColor: number;

  constructor(options: UIProgressBarOptions = {}) {
    super({
      width: options.width ?? 200,
      height: options.height ?? 16,
      ...options,
    });

    this._value = options.value ?? 100;
    this._maxValue = options.maxValue ?? 100;
    this._displayValue = this._value;
    this._trailValue = this._value;
    this._barColor = options.barColor ?? Theme.colors.hp;
    this._bgColor = options.bgColor ?? 0x1a1a2e;
    this._borderColor = options.borderColor ?? Theme.colors.surfaceBorder;
    this._radius = options.radius ?? Theme.radius.sm;
    this._showText = options.showText ?? false;
    this._textFormat = options.textFormat ?? 'both';
    this._thresholds = options.thresholds ?? [];
    this._animated = options.animated ?? true;
    this._animDuration = options.animDuration ?? 0.4;
    this._showTrail = options.showTrail ?? false;
    this._trailColor = options.trailColor ?? 0xffffff;

    // 背景
    this._bg = new Graphics();
    this.addChild(this._bg);

    // 延迟条
    if (this._showTrail) {
      this._trail = new Graphics();
      this.addChild(this._trail);
    }

    // 填充条
    this._fill = new Graphics();
    this.addChild(this._fill);

    // 边框
    this._border = new Graphics();
    this.addChild(this._border);

    // 文字
    if (this._showText) {
      this._text = new UIText({
        text: '',
        style: {
          fontSize: Math.max(9, this._compHeight - 4),
          fill: Theme.colors.textBright,
          fontWeight: 'bold',
        },
      });
      this.addChild(this._text);
    }

    this._draw();
  }

  // ===== 绘制 =====

  private _draw(): void {
    const w = this._compWidth;
    const h = this._compHeight;
    const r = this._radius;
    const ratio = this._maxValue > 0 ? this._displayValue / this._maxValue : 0;
    const fillW = Math.max(0, Math.round(w * Math.min(1, ratio)));

    // 背景
    this._bg.clear();
    this._bg.roundRect(0, 0, w, h, r);
    this._bg.fill({ color: this._bgColor, alpha: 0.8 });

    // 延迟条
    if (this._trail) {
      const trailRatio = this._maxValue > 0 ? this._trailValue / this._maxValue : 0;
      const trailW = Math.max(0, Math.round(w * Math.min(1, trailRatio)));
      this._trail.clear();
      if (trailW > 0) {
        this._trail.roundRect(0, 0, trailW, h, r);
        this._trail.fill({ color: this._trailColor, alpha: 0.3 });
      }
    }

    // 当前色（根据阈值）
    let color = this._barColor;
    for (const t of this._thresholds) {
      if (ratio <= t.ratio) {
        color = t.color;
        break;
      }
    }

    // 填充
    this._fill.clear();
    if (fillW > 0) {
      this._fill.roundRect(0, 0, fillW, h, r);
      this._fill.fill({ color });
    }

    // 边框
    this._border.clear();
    this._border.roundRect(0, 0, w, h, r);
    this._border.stroke({ color: this._borderColor, width: 1, alpha: 0.3 });

    // 文字
    if (this._text) {
      const v = Math.round(this._displayValue);
      const m = Math.round(this._maxValue);
      if (this._textFormat === 'value') {
        this._text.text = `${v}/${m}`;
      } else if (this._textFormat === 'percent') {
        this._text.text = `${Math.round(ratio * 100)}%`;
      } else {
        this._text.text = `${v}/${m}`;
      }
      // 居中
      this._text.x = Math.round((w - this._text.compWidth) / 2);
      this._text.y = Math.round((h - this._text.compHeight) / 2);
    }
  }

  // ===== 值操作 =====

  get value(): number {
    return this._value;
  }

  get maxValue(): number {
    return this._maxValue;
  }

  get ratio(): number {
    return this._maxValue > 0 ? this._value / this._maxValue : 0;
  }

  setValue(value: number, maxValue?: number, instant: boolean = false): void {
    const oldValue = this._value;
    this._value = Math.max(0, Math.min(value, maxValue ?? this._maxValue));
    if (maxValue !== undefined) this._maxValue = maxValue;

    if (instant || !this._animated) {
      this._displayValue = this._value;
      this._trailValue = this._value;
      this._draw();
      return;
    }

    // 动画过渡填充条
    gsap.to(this, {
      _displayValue: this._value,
      duration: this._animDuration,
      ease: 'power2.out',
      onUpdate: () => this._draw(),
    });

    // 延迟条动画（减少时慢慢追上）
    if (this._showTrail && this._value < oldValue) {
      this._trailValue = oldValue;
      gsap.to(this, {
        _trailValue: this._value,
        duration: this._animDuration + 0.3,
        delay: 0.2,
        ease: 'power2.out',
        onUpdate: () => this._draw(),
      });
    } else {
      this._trailValue = this._value;
    }
  }

  setBarColor(color: number): void {
    this._barColor = color;
    this._draw();
  }

  // 快捷方法：HP 条预设
  static createHPBar(width: number = 150, height: number = 14): UIProgressBar {
    return new UIProgressBar({
      width,
      height,
      barColor: Theme.colors.hp,
      showText: true,
      showTrail: true,
      animated: true,
      thresholds: [
        { ratio: 0.2, color: Theme.colors.hpDanger },
        { ratio: 0.5, color: Theme.colors.hpWarning },
      ],
    });
  }

  // 快捷方法：MP 条预设
  static createMPBar(width: number = 150, height: number = 10): UIProgressBar {
    return new UIProgressBar({
      width,
      height,
      barColor: Theme.colors.mp,
      showText: true,
      animated: true,
    });
  }

  // 快捷方法：能量条预设
  static createEnergyBar(width: number = 150, height: number = 8): UIProgressBar {
    return new UIProgressBar({
      width,
      height,
      barColor: Theme.colors.energy,
      showText: false,
      animated: true,
    });
  }

  // 快捷方法：经验条预设
  static createEXPBar(width: number = 200, height: number = 10): UIProgressBar {
    return new UIProgressBar({
      width,
      height,
      barColor: Theme.colors.exp,
      showText: true,
      textFormat: 'percent',
      animated: true,
    });
  }
}
