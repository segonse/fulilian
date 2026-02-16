// UI 面板组件 — 带圆角背景、边框、内边距的容器
import { Graphics } from 'pixi.js';
import { UIComponent, UIComponentOptions } from './UIComponent';
import { Theme } from '../theme/Theme';

export interface UIPanelOptions extends UIComponentOptions {
  bgColor?: number;
  bgAlpha?: number;
  borderColor?: number;
  borderWidth?: number;
  borderAlpha?: number;
  radius?: number;
  padding?: number;
  paddingX?: number;
  paddingY?: number;
  // 渐变背景（从上到下）
  gradientTop?: number;
  gradientBottom?: number;
  // 阴影
  shadow?: boolean;
  shadowAlpha?: number;
}

export class UIPanel extends UIComponent {
  private _bg: Graphics;
  private _shadow: Graphics | null = null;
  private _options: Required<
    Pick<UIPanelOptions, 'bgColor' | 'bgAlpha' | 'borderColor' | 'borderWidth' | 'borderAlpha' | 'radius' | 'padding' | 'paddingX' | 'paddingY' | 'shadow' | 'shadowAlpha'>
  > & Pick<UIPanelOptions, 'gradientTop' | 'gradientBottom'>;

  constructor(options: UIPanelOptions = {}) {
    super(options);

    this._options = {
      bgColor: options.bgColor ?? Theme.colors.surface,
      bgAlpha: options.bgAlpha ?? 0.95,
      borderColor: options.borderColor ?? Theme.colors.surfaceBorder,
      borderWidth: options.borderWidth ?? 1,
      borderAlpha: options.borderAlpha ?? 0.4,
      radius: options.radius ?? Theme.radius.lg,
      padding: options.padding ?? Theme.spacing.xl,
      paddingX: options.paddingX ?? options.padding ?? Theme.spacing.xl,
      paddingY: options.paddingY ?? options.padding ?? Theme.spacing.xl,
      shadow: options.shadow ?? false,
      shadowAlpha: options.shadowAlpha ?? 0.3,
      gradientTop: options.gradientTop,
      gradientBottom: options.gradientBottom,
    };

    // 阴影层
    if (this._options.shadow) {
      this._shadow = new Graphics();
      this.addChildAt(this._shadow, 0);
    }

    // 背景层
    this._bg = new Graphics();
    this.addChildAt(this._bg, this._shadow ? 1 : 0);

    this._drawBackground();
  }

  private _drawBackground(): void {
    const o = this._options;
    const w = this._compWidth;
    const h = this._compHeight;
    if (w <= 0 || h <= 0) return;

    // 阴影
    if (this._shadow) {
      this._shadow.clear();
      this._shadow.roundRect(3, 3, w, h, o.radius);
      this._shadow.fill({ color: 0x000000, alpha: o.shadowAlpha });
    }

    // 背景
    this._bg.clear();
    this._bg.roundRect(0, 0, w, h, o.radius);
    this._bg.fill({ color: o.bgColor, alpha: o.bgAlpha });

    // 边框
    if (o.borderWidth > 0) {
      this._bg.roundRect(0, 0, w, h, o.radius);
      this._bg.stroke({
        color: o.borderColor,
        width: o.borderWidth,
        alpha: o.borderAlpha,
      });
    }
  }

  // ===== 内容区域 =====

  // 获取内容区域偏移（padding 内部）
  get contentX(): number {
    return this._options.paddingX;
  }

  get contentY(): number {
    return this._options.paddingY;
  }

  get contentWidth(): number {
    return this._compWidth - this._options.paddingX * 2;
  }

  get contentHeight(): number {
    return this._compHeight - this._options.paddingY * 2;
  }

  // 在 padding 内部添加子组件
  addContent(child: UIComponent): this {
    child.x += this._options.paddingX;
    child.y += this._options.paddingY;
    this.addChild(child);
    return this;
  }

  // ===== 动态修改 =====

  setBgColor(color: number, alpha?: number): this {
    this._options.bgColor = color;
    if (alpha !== undefined) this._options.bgAlpha = alpha;
    this._drawBackground();
    return this;
  }

  setBorderColor(color: number): this {
    this._options.borderColor = color;
    this._drawBackground();
    return this;
  }

  // 重写 setSize 以重新绘制背景
  override setSize(w: number, h: number): this {
    super.setSize(w, h);
    this._drawBackground();
    return this;
  }

  protected override onResize(w: number, h: number): void {
    this._drawBackground();
  }
}
