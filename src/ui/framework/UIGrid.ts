// UI 网格布局 — 按列数排列子组件
import { UIComponent, UIComponentOptions } from './UIComponent';
import { Theme } from '../theme/Theme';

export interface UIGridOptions extends UIComponentOptions {
  cols?: number;
  cellWidth?: number;
  cellHeight?: number;
  gapX?: number;
  gapY?: number;
  autoSize?: boolean;
}

export class UIGrid extends UIComponent {
  private _cols: number;
  private _cellWidth: number;
  private _cellHeight: number;
  private _gapX: number;
  private _gapY: number;
  private _autoSize: boolean;
  private _items: UIComponent[] = [];

  constructor(options: UIGridOptions = {}) {
    super(options);
    this._cols = options.cols ?? 4;
    this._cellWidth = options.cellWidth ?? 80;
    this._cellHeight = options.cellHeight ?? 80;
    this._gapX = options.gapX ?? Theme.spacing.md;
    this._gapY = options.gapY ?? Theme.spacing.md;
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

  get itemCount(): number {
    return this._items.length;
  }

  // ===== 布局 =====

  private _layout(): void {
    for (let i = 0; i < this._items.length; i++) {
      const col = i % this._cols;
      const row = Math.floor(i / this._cols);
      const item = this._items[i];

      item.x = col * (this._cellWidth + this._gapX);
      item.y = row * (this._cellHeight + this._gapY);
    }

    if (this._autoSize) {
      const rows = Math.ceil(this._items.length / this._cols);
      this._compWidth = this._cols * this._cellWidth + (this._cols - 1) * this._gapX;
      this._compHeight = rows > 0
        ? rows * this._cellHeight + (rows - 1) * this._gapY
        : 0;
    }
  }

  refresh(): void {
    this._layout();
  }

  // 获取总行数
  get rowCount(): number {
    return Math.ceil(this._items.length / this._cols);
  }

  // 获取格子坐标
  getCellPosition(index: number): { x: number; y: number } {
    const col = index % this._cols;
    const row = Math.floor(index / this._cols);
    return {
      x: col * (this._cellWidth + this._gapX),
      y: row * (this._cellHeight + this._gapY),
    };
  }
}
