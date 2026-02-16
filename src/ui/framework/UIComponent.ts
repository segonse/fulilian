// UI 组件基类 — 所有 PixiJS UI 元素的根类
import { Container, Graphics } from 'pixi.js';
import gsap from 'gsap';

export interface UIComponentOptions {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  anchor?: { x: number; y: number };
  interactive?: boolean;
  visible?: boolean;
  alpha?: number;
}

export abstract class UIComponent extends Container {
  protected _compWidth: number;
  protected _compHeight: number;
  protected _debugGraphics: Graphics | null = null;

  constructor(options: UIComponentOptions = {}) {
    super();
    this._compWidth = options.width ?? 0;
    this._compHeight = options.height ?? 0;

    if (options.x !== undefined) this.x = options.x;
    if (options.y !== undefined) this.y = options.y;
    if (options.interactive !== undefined) this.eventMode = options.interactive ? 'static' : 'passive';
    if (options.visible !== undefined) this.visible = options.visible;
    if (options.alpha !== undefined) this.alpha = options.alpha;
    if (options.anchor) {
      this.pivot.set(
        this._compWidth * options.anchor.x,
        this._compHeight * options.anchor.y,
      );
    }
  }

  // ===== 尺寸管理 =====

  get compWidth(): number {
    return this._compWidth;
  }

  get compHeight(): number {
    return this._compHeight;
  }

  setSize(w: number, h: number): this {
    this._compWidth = w;
    this._compHeight = h;
    this.onResize(w, h);
    return this;
  }

  setPosition(x: number, y: number): this {
    this.x = x;
    this.y = y;
    return this;
  }

  // 在父容器中居中
  centerIn(parentW: number, parentH: number): this {
    this.x = Math.round((parentW - this._compWidth) / 2);
    this.y = Math.round((parentH - this._compHeight) / 2);
    return this;
  }

  // 水平居中
  centerX(parentW: number): this {
    this.x = Math.round((parentW - this._compWidth) / 2);
    return this;
  }

  // 垂直居中
  centerY(parentH: number): this {
    this.y = Math.round((parentH - this._compHeight) / 2);
    return this;
  }

  // ===== GSAP 补间动画 =====

  tweenTo(
    props: gsap.TweenVars,
    duration: number = 0.3,
    ease: string = 'power2.out',
  ): gsap.core.Tween {
    return gsap.to(this, { ...props, duration, ease });
  }

  tweenFrom(
    props: gsap.TweenVars,
    duration: number = 0.3,
    ease: string = 'power2.out',
  ): gsap.core.Tween {
    return gsap.from(this, { ...props, duration, ease });
  }

  // 淡入
  fadeIn(duration: number = 0.3): gsap.core.Tween {
    this.visible = true;
    return gsap.fromTo(this, { alpha: 0 }, { alpha: 1, duration, ease: 'power2.out' });
  }

  // 淡出
  fadeOut(duration: number = 0.3): gsap.core.Tween {
    return gsap.to(this, {
      alpha: 0,
      duration,
      ease: 'power2.in',
      onComplete: () => {
        this.visible = false;
      },
    });
  }

  // 弹入效果
  popIn(duration: number = 0.4): gsap.core.Tween {
    this.visible = true;
    return gsap.fromTo(
      this.scale,
      { x: 0.5, y: 0.5 },
      { x: 1, y: 1, duration, ease: 'back.out(1.7)' },
    );
  }

  // 滑入
  slideIn(
    from: 'left' | 'right' | 'top' | 'bottom',
    distance: number = 50,
    duration: number = 0.3,
  ): gsap.core.Tween {
    this.visible = true;
    const props: gsap.TweenVars = { alpha: 0 };
    if (from === 'left') props.x = this.x - distance;
    if (from === 'right') props.x = this.x + distance;
    if (from === 'top') props.y = this.y - distance;
    if (from === 'bottom') props.y = this.y + distance;
    return gsap.from(this, { ...props, duration, ease: 'power2.out' });
  }

  // 震动效果
  shake(intensity: number = 4, duration: number = 0.3): gsap.core.Tween {
    const origX = this.x;
    return gsap.to(this, {
      x: origX + intensity,
      duration: duration / 6,
      ease: 'power1.inOut',
      repeat: 5,
      yoyo: true,
      onComplete: () => {
        this.x = origX;
      },
    });
  }

  // ===== 生命周期钩子 =====

  // 窗口/父容器大小变化时调用
  protected onResize(_w: number, _h: number): void {
    // 子类覆写
  }

  // ===== 调试 =====

  showDebugBounds(color: number = 0xff0000): void {
    if (!this._debugGraphics) {
      this._debugGraphics = new Graphics();
      this.addChild(this._debugGraphics);
    }
    this._debugGraphics.clear();
    this._debugGraphics.rect(0, 0, this._compWidth, this._compHeight);
    this._debugGraphics.stroke({ color, width: 1, alpha: 0.5 });
  }

  hideDebugBounds(): void {
    if (this._debugGraphics) {
      this._debugGraphics.clear();
    }
  }

  // ===== 销毁 =====

  override destroy(options?: boolean | { children?: boolean; texture?: boolean; textureSource?: boolean }): void {
    gsap.killTweensOf(this);
    gsap.killTweensOf(this.scale);
    super.destroy(options);
  }
}
