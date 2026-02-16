// UI 列表布局 — 垂直或水平排列子组件，支持间距
import { UIComponent, UIComponentOptions } from './UIComponent';
import { Theme } from '../theme/Theme';

export interface UIListOptions extends UIComponentOptions {
  direction?: 'vertical' | 'horizontal';
  gap?: number;
  // 子元素对齐方式
  align?: 'start' | 'center' | 'end';
  // 是否自动调整尺寸
  autoSize?: boolean;
}

export class UIList extends UIComponent {
  private _direction: 'vertical' | 'horizontal';
  private _gap: number;
  private _align: 'start' | 'center' | 'end';
  private _autoSize: boolean;
  private _items: UIComponent[] = [];

  constructor(options: UIListOptions = {}) {
    super(options);
    this._direction = options.direction ?? 'vertical';
    this._gap = options.gap ?? Theme.spacing.md;
    this._align = options.align ?? 'start';
    this._autoSize = options.autoSize ?? true;
  }

  // ===== 子元素管理 =====

  addItem(item: UIComponent): this {
    this._items.push(item);
    this.addChild(item);
    this._layout();
    return this;
  }

  addItems(items: UIComponent[]): this {
    for (const item of items) {
      this._items.push(item);
      this.addChild(item);
    }
    this._layout();
    return this;
  }

  removeItem(item: UIComponent): this {
    const idx = this._items.indexOf(item);
    if (idx >= 0) {
      this._items.splice(idx, 1);
      this.removeChild(item);
      this._layout();
    }
    return this;
  }

  clearItems(): this {
    for (const item of this._items) {
      this.removeChild(item);
    }
    this._items = [];
    this._layout();
    return this;
  }

  getItems(): UIComponent[] {
    return [...this._items];
  }

  getItemAt(index: number): UIComponent | undefined {
    return this._items[index];
  }

  get itemCount(): number {
    return this._items.length;
  }

  // ===== 布局 =====

  private _layout(): void {
    if (this._direction === 'vertical') {
      this._layoutVertical();
    } else {
      this._layoutHorizontal();
    }
  }

  private _layoutVertical(): void {
    let y = 0;
    let maxW = 0;

    for (const item of this._items) {
      item.y = y;
      y += item.compHeight + this._gap;
      maxW = Math.max(maxW, item.compWidth);
    }

    // 对齐
    if (this._align !== 'start') {
      const refW = this._compWidth > 0 ? this._compWidth : maxW;
      for (const item of this._items) {
        if (this._align === 'center') {
          item.x = Math.round((refW - item.compWidth) / 2);
        } else if (this._align === 'end') {
          item.x = refW - item.compWidth;
        }
      }
    }

    if (this._autoSize) {
      const totalH = y > 0 ? y - this._gap : 0;
      this._compWidth = this._compWidth > 0 ? this._compWidth : maxW;
      this._compHeight = totalH;
    }
  }

  private _layoutHorizontal(): void {
    let x = 0;
    let maxH = 0;

    for (const item of this._items) {
      item.x = x;
      x += item.compWidth + this._gap;
      maxH = Math.max(maxH, item.compHeight);
    }

    // 对齐
    if (this._align !== 'start') {
      const refH = this._compHeight > 0 ? this._compHeight : maxH;
      for (const item of this._items) {
        if (this._align === 'center') {
          item.y = Math.round((refH - item.compHeight) / 2);
        } else if (this._align === 'end') {
          item.y = refH - item.compHeight;
        }
      }
    }

    if (this._autoSize) {
      const totalW = x > 0 ? x - this._gap : 0;
      this._compWidth = totalW;
      this._compHeight = this._compHeight > 0 ? this._compHeight : maxH;
    }
  }

  // 手动刷新布局
  refresh(): void {
    this._layout();
  }

  // 设置间距
  setGap(gap: number): this {
    this._gap = gap;
    this._layout();
    return this;
  }

  // 获取总内容尺寸
  get totalContentHeight(): number {
    if (this._items.length === 0) return 0;
    if (this._direction === 'vertical') {
      return this._items.reduce((sum, item) => sum + item.compHeight, 0) +
        this._gap * (this._items.length - 1);
    }
    return Math.max(...this._items.map((item) => item.compHeight));
  }

  get totalContentWidth(): number {
    if (this._items.length === 0) return 0;
    if (this._direction === 'horizontal') {
      return this._items.reduce((sum, item) => sum + item.compWidth, 0) +
        this._gap * (this._items.length - 1);
    }
    return Math.max(...this._items.map((item) => item.compWidth));
  }
}
