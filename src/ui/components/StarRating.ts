// 星级显示组件 — 显示 1-6★，支持空星/满星
import { UIComponent } from '../framework/UIComponent';
import { UIText } from '../framework/UIText';
import { Theme } from '../theme/Theme';

export interface StarRatingOptions {
  stars: number;        // 当前星数
  maxStars?: number;    // 最大星数（默认 6）
  size?: number;        // 星号字号
  filledColor?: number; // 满星颜色
  emptyColor?: number;  // 空星颜色
  gap?: number;
}

export class StarRating extends UIComponent {
  private _stars: number;
  private _maxStars: number;
  private _starTexts: UIText[] = [];
  private _size: number;
  private _filledColor: number;
  private _emptyColor: number;
  private _gap: number;

  constructor(options: StarRatingOptions) {
    super();
    this._stars = options.stars;
    this._maxStars = options.maxStars ?? 6;
    this._size = options.size ?? 14;
    this._filledColor = options.filledColor ?? Theme.colors.gold;
    this._emptyColor = options.emptyColor ?? Theme.colors.textMuted;
    this._gap = options.gap ?? 1;

    this._buildStars();
  }

  private _buildStars(): void {
    // 清除旧星
    for (const t of this._starTexts) {
      this.removeChild(t);
      t.destroy();
    }
    this._starTexts = [];

    let x = 0;
    for (let i = 0; i < this._maxStars; i++) {
      const filled = i < this._stars;
      const star = new UIText({
        text: '★',
        style: {
          fontSize: this._size,
          fill: filled ? this._filledColor : this._emptyColor,
        },
      });
      star.x = x;
      star.y = 0;
      this.addChild(star);
      this._starTexts.push(star);
      x += star.compWidth + this._gap;
    }

    this._compWidth = x > 0 ? x - this._gap : 0;
    this._compHeight = this._starTexts[0]?.compHeight ?? this._size;
  }

  get stars(): number {
    return this._stars;
  }

  set stars(value: number) {
    this._stars = Math.max(0, Math.min(value, this._maxStars));
    this._buildStars();
  }
}
