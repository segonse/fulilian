// 货币显示组件 — 图标 + 数字，支持动画变化
import gsap from 'gsap';
import { UIComponent } from '../framework/UIComponent';
import { UIText } from '../framework/UIText';
import { Theme } from '../theme/Theme';

export interface CurrencyDisplayOptions {
  icon?: string;
  value?: number;
  color?: number;
  fontSize?: number;
  animated?: boolean;
}

export class CurrencyDisplay extends UIComponent {
  private _icon: UIText;
  private _valueText: UIText;
  private _value: number;
  private _displayValue: number;
  private _animated: boolean;

  constructor(options: CurrencyDisplayOptions = {}) {
    super();
    this._value = options.value ?? 0;
    this._displayValue = this._value;
    this._animated = options.animated ?? true;

    const fontSize = options.fontSize ?? Theme.fontSize.md;

    this._icon = new UIText({
      text: options.icon ?? '💰',
      style: { fontSize },
    });
    this.addChild(this._icon);

    this._valueText = new UIText({
      text: this._formatValue(this._value),
      style: {
        fontSize,
        fill: options.color ?? Theme.colors.gold,
        fontWeight: 'bold',
      },
    });
    this._valueText.x = this._icon.compWidth + Theme.spacing.xs;
    this.addChild(this._valueText);

    this._compWidth = this._valueText.x + this._valueText.compWidth;
    this._compHeight = Math.max(this._icon.compHeight, this._valueText.compHeight);
  }

  get value(): number {
    return this._value;
  }

  setValue(value: number): void {
    const oldValue = this._value;
    this._value = value;

    if (this._animated && oldValue !== value) {
      const obj = { v: this._displayValue };
      gsap.to(obj, {
        v: value,
        duration: 0.5,
        ease: 'power2.out',
        onUpdate: () => {
          this._displayValue = Math.round(obj.v);
          this._valueText.text = this._formatValue(this._displayValue);
          this._compWidth = this._valueText.x + this._valueText.compWidth;
        },
      });
    } else {
      this._displayValue = value;
      this._valueText.text = this._formatValue(value);
      this._compWidth = this._valueText.x + this._valueText.compWidth;
    }
  }

  private _formatValue(v: number): string {
    if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
    if (v >= 10_000) return `${(v / 1_000).toFixed(1)}K`;
    return v.toLocaleString();
  }
}
