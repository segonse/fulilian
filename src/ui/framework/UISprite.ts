// UI 图片组件 — 支持加载中占位、加载失败 fallback、缩放适配
import { Sprite, Texture, Graphics, Assets } from 'pixi.js';
import { UIComponent, UIComponentOptions } from './UIComponent';
import { Theme } from '../theme/Theme';

export interface UISpriteOptions extends UIComponentOptions {
  // 纹理来源（已加载的 Texture 或资源路径）
  texture?: Texture;
  src?: string;
  // 占位颜色（加载中/失败时）
  placeholderColor?: number;
  placeholderIcon?: string;
  // 缩放模式
  fit?: 'contain' | 'cover' | 'fill' | 'none';
  // 圆角裁剪
  rounded?: boolean;
  radius?: number;
}

export class UISprite extends UIComponent {
  private _sprite: Sprite | null = null;
  private _placeholder: Graphics;
  private _mask: Graphics | null = null;
  private _fit: 'contain' | 'cover' | 'fill' | 'none';
  private _loaded = false;

  constructor(options: UISpriteOptions = {}) {
    super({
      width: options.width ?? 64,
      height: options.height ?? 64,
      ...options,
    });

    this._fit = options.fit ?? 'contain';

    // 占位图
    this._placeholder = new Graphics();
    this._placeholder.roundRect(
      0, 0,
      this._compWidth, this._compHeight,
      options.radius ?? Theme.radius.sm,
    );
    this._placeholder.fill({
      color: options.placeholderColor ?? Theme.colors.surfaceLight,
      alpha: 0.6,
    });
    this.addChild(this._placeholder);

    // 圆角裁剪遮罩
    if (options.rounded) {
      this._mask = new Graphics();
      this._mask.roundRect(
        0, 0,
        this._compWidth, this._compHeight,
        options.radius ?? Theme.radius.sm,
      );
      this._mask.fill({ color: 0xffffff });
      this.addChild(this._mask);
    }

    // 加载纹理
    if (options.texture) {
      this._setTexture(options.texture);
    } else if (options.src) {
      this._loadTexture(options.src);
    }
  }

  // ===== 纹理加载 =====

  private async _loadTexture(src: string): Promise<void> {
    try {
      const texture = await Assets.load<Texture>(src);
      if (this.destroyed) return;
      this._setTexture(texture);
    } catch (e) {
      console.warn(`UISprite: 加载纹理失败 "${src}"`, e);
      // 保持占位图
    }
  }

  private _setTexture(texture: Texture): void {
    if (this._sprite) {
      this.removeChild(this._sprite);
      this._sprite.destroy();
    }

    this._sprite = new Sprite(texture);
    this._applyFit();

    if (this._mask) {
      this._sprite.mask = this._mask;
    }

    // 插入到占位图上方
    const idx = this.getChildIndex(this._placeholder);
    this.addChildAt(this._sprite, idx + 1);

    // 隐藏占位图
    this._placeholder.visible = false;
    this._loaded = true;
  }

  private _applyFit(): void {
    if (!this._sprite) return;
    const tw = this._compWidth;
    const th = this._compHeight;
    const iw = this._sprite.texture.width;
    const ih = this._sprite.texture.height;

    if (iw === 0 || ih === 0) return;

    switch (this._fit) {
      case 'contain': {
        const scale = Math.min(tw / iw, th / ih);
        this._sprite.width = iw * scale;
        this._sprite.height = ih * scale;
        this._sprite.x = (tw - this._sprite.width) / 2;
        this._sprite.y = (th - this._sprite.height) / 2;
        break;
      }
      case 'cover': {
        const scale = Math.max(tw / iw, th / ih);
        this._sprite.width = iw * scale;
        this._sprite.height = ih * scale;
        this._sprite.x = (tw - this._sprite.width) / 2;
        this._sprite.y = (th - this._sprite.height) / 2;
        break;
      }
      case 'fill': {
        this._sprite.width = tw;
        this._sprite.height = th;
        this._sprite.x = 0;
        this._sprite.y = 0;
        break;
      }
      case 'none': {
        this._sprite.x = (tw - iw) / 2;
        this._sprite.y = (th - ih) / 2;
        break;
      }
    }
  }

  // ===== 公共 API =====

  get isLoaded(): boolean {
    return this._loaded;
  }

  // 替换纹理
  setTexture(texture: Texture): void {
    this._setTexture(texture);
  }

  // 通过路径加载
  async loadFrom(src: string): Promise<void> {
    await this._loadTexture(src);
  }

  // 重写尺寸变化
  protected override onResize(_w: number, _h: number): void {
    this._applyFit();
    // 重新绘制占位图和遮罩
    this._placeholder.clear();
    this._placeholder.roundRect(0, 0, this._compWidth, this._compHeight, Theme.radius.sm);
    this._placeholder.fill({ color: Theme.colors.surfaceLight, alpha: 0.6 });

    if (this._mask) {
      this._mask.clear();
      this._mask.roundRect(0, 0, this._compWidth, this._compHeight, Theme.radius.sm);
      this._mask.fill({ color: 0xffffff });
    }
  }
}
