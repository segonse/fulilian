// UI 滚动容器 — 支持 mask 裁剪、拖拽滚动、惯性、滚动条
import {
  Container,
  Graphics,
  FederatedPointerEvent,
  FederatedWheelEvent,
} from "pixi.js";
import gsap from "gsap";
import { UIComponent, UIComponentOptions } from "./UIComponent";
import { Theme } from "../theme/Theme";

export interface UIScrollViewOptions extends UIComponentOptions {
  // 滚动方向
  direction?: "vertical" | "horizontal" | "both";
  // 是否显示滚动条
  showScrollbar?: boolean;
  scrollbarColor?: number;
  scrollbarWidth?: number;
  // 惯性滚动
  inertia?: boolean;
  // 弹性回弹
  bounce?: boolean;
}

export class UIScrollView extends UIComponent {
  private _content: Container;
  private _maskGraphics: Graphics;
  private _scrollbarV: Graphics | null = null;
  private _scrollbarH: Graphics | null = null;

  private _direction: "vertical" | "horizontal" | "both";
  private _showScrollbar: boolean;
  private _scrollbarColor: number;
  private _scrollbarWidth: number;
  private _inertia: boolean;
  private _bounce: boolean;

  // 滚动状态
  private _scrollX = 0;
  private _scrollY = 0;
  private _isDragging = false;
  private _lastPointerY = 0;
  private _lastPointerX = 0;
  private _velocityX = 0;
  private _velocityY = 0;
  private _inertiaTween: gsap.core.Tween | null = null;

  constructor(options: UIScrollViewOptions = {}) {
    super({ ...options, interactive: true });

    this._direction = options.direction ?? "vertical";
    this._showScrollbar = options.showScrollbar ?? true;
    this._scrollbarColor = options.scrollbarColor ?? Theme.colors.textMuted;
    this._scrollbarWidth = options.scrollbarWidth ?? 4;
    this._inertia = options.inertia ?? true;
    this._bounce = options.bounce ?? true;

    // 遮罩
    this._maskGraphics = new Graphics();
    this._maskGraphics.rect(0, 0, this._compWidth, this._compHeight);
    this._maskGraphics.fill({ color: 0xffffff });
    this.addChild(this._maskGraphics);

    // 内容容器
    this._content = new Container();
    this._content.mask = this._maskGraphics;
    this.addChild(this._content);

    // 滚动条
    if (this._showScrollbar) {
      if (this._direction === "vertical" || this._direction === "both") {
        this._scrollbarV = new Graphics();
        this.addChild(this._scrollbarV);
      }
      if (this._direction === "horizontal" || this._direction === "both") {
        this._scrollbarH = new Graphics();
        this.addChild(this._scrollbarH);
      }
    }

    // 交互事件
    this.eventMode = "static";
    this.on("pointerdown", this._onDragStart, this);
    this.on("pointermove", this._onDragMove, this);
    this.on("pointerup", this._onDragEnd, this);
    this.on("pointerupoutside", this._onDragEnd, this);
    this.on("wheel", this._onWheel as any, this);
  }

  // ===== 内容管理 =====

  // 获取内容容器（往这里添加子元素）
  get content(): Container {
    return this._content;
  }

  // 内容总高度（需要手动设置或通过子元素计算）
  private _contentHeight = 0;
  private _contentWidth = 0;

  get contentHeight(): number {
    return this._contentHeight;
  }

  set contentHeight(value: number) {
    this._contentHeight = value;
    this._updateScrollbar();
  }

  get contentWidth(): number {
    return this._contentWidth;
  }

  set contentWidth(value: number) {
    this._contentWidth = value;
    this._updateScrollbar();
  }

  // 重新计算内容尺寸（基于子元素包围盒）
  refreshContentSize(): void {
    const bounds = this._content.getLocalBounds();
    this._contentHeight = bounds.y + bounds.height;
    this._contentWidth = bounds.x + bounds.width;
    this._updateScrollbar();
  }

  // ===== 滚动控制 =====

  get scrollY(): number {
    return this._scrollY;
  }

  get scrollX(): number {
    return this._scrollX;
  }

  scrollTo(x: number, y: number, animated: boolean = true): void {
    const maxScrollX = Math.max(0, this._contentWidth - this._compWidth);
    const maxScrollY = Math.max(0, this._contentHeight - this._compHeight);
    const targetX = Math.max(0, Math.min(x, maxScrollX));
    const targetY = Math.max(0, Math.min(y, maxScrollY));

    if (animated) {
      gsap.to(this, {
        _scrollX: targetX,
        _scrollY: targetY,
        duration: 0.3,
        ease: "power2.out",
        onUpdate: () => this._applyScroll(),
      });
    } else {
      this._scrollX = targetX;
      this._scrollY = targetY;
      this._applyScroll();
    }
  }

  scrollToTop(animated: boolean = true): void {
    this.scrollTo(this._scrollX, 0, animated);
  }

  scrollToBottom(animated: boolean = true): void {
    this.scrollTo(this._scrollX, this._contentHeight, animated);
  }

  // ===== 内部方法 =====

  private _applyScroll(): void {
    this._content.x = -this._scrollX;
    this._content.y = -this._scrollY;
    this._updateScrollbar();
  }

  private _updateScrollbar(): void {
    // 垂直滚动条
    if (this._scrollbarV) {
      this._scrollbarV.clear();
      if (this._contentHeight > this._compHeight) {
        const viewRatio = this._compHeight / this._contentHeight;
        const barH = Math.max(20, this._compHeight * viewRatio);
        const maxScroll = this._contentHeight - this._compHeight;
        const barY =
          maxScroll > 0
            ? (this._scrollY / maxScroll) * (this._compHeight - barH)
            : 0;

        this._scrollbarV.roundRect(
          this._compWidth - this._scrollbarWidth - 2,
          barY,
          this._scrollbarWidth,
          barH,
          this._scrollbarWidth / 2,
        );
        this._scrollbarV.fill({ color: this._scrollbarColor, alpha: 0.4 });
      }
    }

    // 水平滚动条
    if (this._scrollbarH) {
      this._scrollbarH.clear();
      if (this._contentWidth > this._compWidth) {
        const viewRatio = this._compWidth / this._contentWidth;
        const barW = Math.max(20, this._compWidth * viewRatio);
        const maxScroll = this._contentWidth - this._compWidth;
        const barX =
          maxScroll > 0
            ? (this._scrollX / maxScroll) * (this._compWidth - barW)
            : 0;

        this._scrollbarH.roundRect(
          barX,
          this._compHeight - this._scrollbarWidth - 2,
          barW,
          this._scrollbarWidth,
          this._scrollbarWidth / 2,
        );
        this._scrollbarH.fill({ color: this._scrollbarColor, alpha: 0.4 });
      }
    }
  }

  // ===== 拖拽滚动 =====

  private _onDragStart(e: FederatedPointerEvent): void {
    this._isDragging = true;
    this._lastPointerX = e.globalX;
    this._lastPointerY = e.globalY;
    this._velocityX = 0;
    this._velocityY = 0;
    this._killInertiaTween();
  }

  private _onDragMove(e: FederatedPointerEvent): void {
    if (!this._isDragging) return;

    const dx = e.globalX - this._lastPointerX;
    const dy = e.globalY - this._lastPointerY;
    this._lastPointerX = e.globalX;
    this._lastPointerY = e.globalY;

    // 记录速度（用于惯性）
    this._velocityX = dx;
    this._velocityY = dy;

    const canScrollX =
      this._direction === "horizontal" || this._direction === "both";
    const canScrollY =
      this._direction === "vertical" || this._direction === "both";

    if (canScrollX) this._scrollX = Math.max(0, this._scrollX - dx);
    if (canScrollY) this._scrollY = Math.max(0, this._scrollY - dy);

    // 限制范围
    const maxScrollX = Math.max(0, this._contentWidth - this._compWidth);
    const maxScrollY = Math.max(0, this._contentHeight - this._compHeight);
    this._scrollX = Math.min(this._scrollX, maxScrollX);
    this._scrollY = Math.min(this._scrollY, maxScrollY);

    this._applyScroll();
  }

  private _onDragEnd(_e: FederatedPointerEvent): void {
    if (!this._isDragging) return;
    this._isDragging = false;

    // 惯性滚动
    if (
      this._inertia &&
      (Math.abs(this._velocityX) > 1 || Math.abs(this._velocityY) > 1)
    ) {
      const targetX = this._scrollX - this._velocityX * 10;
      const targetY = this._scrollY - this._velocityY * 10;

      const maxScrollX = Math.max(0, this._contentWidth - this._compWidth);
      const maxScrollY = Math.max(0, this._contentHeight - this._compHeight);

      this._inertiaTween = gsap.to(this, {
        _scrollX: Math.max(0, Math.min(targetX, maxScrollX)),
        _scrollY: Math.max(0, Math.min(targetY, maxScrollY)),
        duration: 0.6,
        ease: "power3.out",
        onUpdate: () => this._applyScroll(),
      });
    }
  }

  // ===== 鼠标滚轮 =====

  private _onWheel(e: FederatedWheelEvent): void {
    const wheelEvent = e;
    const canScrollY =
      this._direction === "vertical" || this._direction === "both";
    const canScrollX =
      this._direction === "horizontal" || this._direction === "both";

    if (canScrollY && wheelEvent.deltaY !== undefined) {
      this._scrollY += wheelEvent.deltaY * 0.5;
      const maxScroll = Math.max(0, this._contentHeight - this._compHeight);
      this._scrollY = Math.max(0, Math.min(this._scrollY, maxScroll));
    }
    if (canScrollX && wheelEvent.deltaX !== undefined) {
      this._scrollX += wheelEvent.deltaX * 0.5;
      const maxScroll = Math.max(0, this._contentWidth - this._compWidth);
      this._scrollX = Math.max(0, Math.min(this._scrollX, maxScroll));
    }

    this._applyScroll();
  }

  private _killInertiaTween(): void {
    if (this._inertiaTween) {
      this._inertiaTween.kill();
      this._inertiaTween = null;
    }
  }

  // ===== 重新设置尺寸 =====

  override setSize(w: number, h: number): this {
    super.setSize(w, h);
    // 更新遮罩
    this._maskGraphics.clear();
    this._maskGraphics.rect(0, 0, w, h);
    this._maskGraphics.fill({ color: 0xffffff });
    this._applyScroll();
    return this;
  }

  // ===== 销毁 =====

  override destroy(
    options?:
      | boolean
      | { children?: boolean; texture?: boolean; textureSource?: boolean },
  ): void {
    this._killInertiaTween();
    this.off("pointerdown", this._onDragStart, this);
    this.off("pointermove", this._onDragMove, this);
    this.off("pointerup", this._onDragEnd, this);
    this.off("pointerupoutside", this._onDragEnd, this);
    this.off("wheel", this._onWheel as any, this);
    super.destroy(options);
  }
}
