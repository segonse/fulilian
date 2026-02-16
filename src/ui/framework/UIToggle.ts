// UI 开关按钮 — 支持开/关两态切换，带动画
import { Graphics, FederatedPointerEvent } from 'pixi.js';
import gsap from 'gsap';
import { UIComponent, UIComponentOptions } from './UIComponent';
import { Theme } from '../theme/Theme';

export interface UIToggleOptions extends UIComponentOptions {
  value?: boolean;
  trackWidth?: number;
  trackHeight?: number;
  thumbSize?: number;
  onColor?: number;
  offColor?: number;
  thumbColor?: number;
  onChange?: (value: boolean) => void;
}

export class UIToggle extends UIComponent {
  private _track: Graphics;
  private _thumb: Graphics;
  private _value: boolean;
  private _trackWidth: number;
  private _trackHeight: number;
  private _thumbSize: number;
  private _onColor: number;
  private _offColor: number;
  private _thumbColor: number;
  private _onChange: ((value: boolean) => void) | null;

  constructor(options: UIToggleOptions = {}) {
    super({ ...options, interactive: true });

    this._value = options.value ?? false;
    this._trackWidth = options.trackWidth ?? 44;
    this._trackHeight = options.trackHeight ?? 24;
    this._thumbSize = options.thumbSize ?? 18;
    this._onColor = options.onColor ?? Theme.colors.primary;
    this._offColor = options.offColor ?? Theme.colors.surfaceLight;
    this._thumbColor = options.thumbColor ?? Theme.colors.textBright;
    this._onChange = options.onChange ?? null;

    this._compWidth = this._trackWidth;
    this._compHeight = this._trackHeight;

    // 轨道
    this._track = new Graphics();
    this.addChild(this._track);

    // 滑块
    this._thumb = new Graphics();
    this.addChild(this._thumb);

    this._draw();

    // 交互
    this.eventMode = 'static';
    this.cursor = 'pointer';
    this.on('pointerdown', this._onTap, this);
  }

  private _draw(): void {
    const tw = this._trackWidth;
    const th = this._trackHeight;
    const r = th / 2;

    // 轨道
    this._track.clear();
    this._track.roundRect(0, 0, tw, th, r);
    this._track.fill({
      color: this._value ? this._onColor : this._offColor,
      alpha: this._value ? 1 : 0.6,
    });

    // 滑块
    const padding = (th - this._thumbSize) / 2;
    const thumbX = this._value
      ? tw - this._thumbSize - padding
      : padding;
    const thumbY = padding;

    this._thumb.clear();
    this._thumb.circle(
      thumbX + this._thumbSize / 2,
      thumbY + this._thumbSize / 2,
      this._thumbSize / 2,
    );
    this._thumb.fill({ color: this._thumbColor });
  }

  private _onTap(_e: FederatedPointerEvent): void {
    this._value = !this._value;
    this._animateToggle();
    this._onChange?.(this._value);
  }

  private _animateToggle(): void {
    const th = this._trackHeight;
    const tw = this._trackWidth;
    const padding = (th - this._thumbSize) / 2;
    const targetX = this._value
      ? tw - this._thumbSize - padding
      : padding;

    // 动画滑块
    gsap.to(this._thumb, {
      x: 0, // 重新绘制来处理
      duration: 0.2,
      ease: 'power2.out',
      onUpdate: () => this._draw(),
    });
    // 实际上直接重绘就可以了，因为 _draw 会根据 _value 设置位置
    this._draw();
  }

  // ===== 公共 API =====

  get value(): boolean {
    return this._value;
  }

  set value(v: boolean) {
    if (this._value === v) return;
    this._value = v;
    this._draw();
  }

  set onChange(fn: ((value: boolean) => void) | null) {
    this._onChange = fn;
  }

  override destroy(options?: boolean | { children?: boolean; texture?: boolean; textureSource?: boolean }): void {
    this.off('pointerdown', this._onTap, this);
    super.destroy(options);
  }
}
