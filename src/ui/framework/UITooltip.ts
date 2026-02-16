// UI 悬浮提示 — 跟随鼠标显示的信息框
import { Graphics, FederatedPointerEvent } from 'pixi.js';
import gsap from 'gsap';
import { UIComponent } from './UIComponent';
import { UIText } from './UIText';
import { Theme } from '../theme/Theme';

export interface UITooltipOptions {
  maxWidth?: number;
  bgColor?: number;
  textColor?: number;
  fontSize?: number;
  padding?: number;
  offsetX?: number;
  offsetY?: number;
}

export class UITooltip extends UIComponent {
  private _bg: Graphics;
  private _textObj: UIText;
  private _maxWidth: number;
  private _padding: number;
  private _offsetX: number;
  private _offsetY: number;

  constructor(options: UITooltipOptions = {}) {
    super({ interactive: false });

    this._maxWidth = options.maxWidth ?? 250;
    this._padding = options.padding ?? Theme.spacing.md;
    this._offsetX = options.offsetX ?? 12;
    this._offsetY = options.offsetY ?? 12;

    this._bg = new Graphics();
    this.addChild(this._bg);

    this._textObj = new UIText({
      text: '',
      style: {
        fontSize: options.fontSize ?? Theme.fontSize.sm,
        fill: options.textColor ?? Theme.colors.text,
        wordWrap: true,
        wordWrapWidth: this._maxWidth - this._padding * 2,
        lineHeight: 18,
      },
    });
    this._textObj.x = this._padding;
    this._textObj.y = this._padding;
    this.addChild(this._textObj);

    this.visible = false;
    this.alpha = 0;
  }

  // ===== 显示/隐藏 =====

  show(text: string, globalX: number, globalY: number): void {
    this._textObj.text = text;
    this._drawBg();

    // 定位：确保不超出屏幕
    this.x = globalX + this._offsetX;
    this.y = globalY + this._offsetY;

    this.visible = true;
    gsap.killTweensOf(this);
    gsap.to(this, { alpha: 1, duration: 0.15, ease: 'power2.out' });
  }

  hide(): void {
    gsap.killTweensOf(this);
    gsap.to(this, {
      alpha: 0,
      duration: 0.1,
      ease: 'power2.in',
      onComplete: () => {
        this.visible = false;
      },
    });
  }

  // 跟随鼠标移动
  followPointer(e: FederatedPointerEvent): void {
    if (!this.visible) return;
    this.x = e.globalX + this._offsetX;
    this.y = e.globalY + this._offsetY;
  }

  // 限制在屏幕范围内
  clampToScreen(screenW: number, screenH: number): void {
    if (this.x + this._compWidth > screenW) {
      this.x = screenW - this._compWidth - 4;
    }
    if (this.y + this._compHeight > screenH) {
      this.y = screenH - this._compHeight - 4;
    }
    if (this.x < 0) this.x = 4;
    if (this.y < 0) this.y = 4;
  }

  private _drawBg(): void {
    const w = this._textObj.compWidth + this._padding * 2;
    const h = this._textObj.compHeight + this._padding * 2;
    this._compWidth = w;
    this._compHeight = h;

    this._bg.clear();
    this._bg.roundRect(0, 0, w, h, Theme.radius.md);
    this._bg.fill({ color: 0x1a1a2e, alpha: 0.95 });
    this._bg.roundRect(0, 0, w, h, Theme.radius.md);
    this._bg.stroke({ color: Theme.colors.surfaceBorder, width: 1, alpha: 0.5 });
  }

  // ===== 便捷方法：绑定到目标组件 =====

  static attachTo(
    target: UIComponent,
    tooltip: UITooltip,
    text: string,
    screenW: number,
    screenH: number,
  ): void {
    target.eventMode = 'static';
    target.on('pointerover', (e: FederatedPointerEvent) => {
      tooltip.show(text, e.globalX, e.globalY);
      tooltip.clampToScreen(screenW, screenH);
    });
    target.on('pointermove', (e: FederatedPointerEvent) => {
      tooltip.followPointer(e);
      tooltip.clampToScreen(screenW, screenH);
    });
    target.on('pointerout', () => {
      tooltip.hide();
    });
  }
}
