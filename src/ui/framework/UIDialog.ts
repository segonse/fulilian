// UI 模态对话框 — 遮罩 + 居中内容面板 + 关闭按钮
import { Graphics } from "pixi.js";
import gsap from "gsap";
import { UIComponent, UIComponentOptions } from "./UIComponent";
import { UIContainer } from "./UIContainer";
import { UIPanel } from "./UIPanel";
import { UIButton } from "./UIButton";
import { UIText } from "./UIText";
import { Theme } from "../theme/Theme";

export interface UIDialogOptions extends UIComponentOptions {
  // 对话框内容面板尺寸
  panelWidth?: number;
  panelHeight?: number;
  // 标题
  title?: string;
  // 是否显示关闭按钮
  showClose?: boolean;
  // 点击遮罩是否关闭
  closeOnOverlay?: boolean;
  // 关闭回调
  onClose?: () => void;
  // 面板样式
  panelBgColor?: number;
  panelRadius?: number;
}

export class UIDialog extends UIComponent {
  private _overlay: Graphics;
  private _panel: UIPanel;
  private _titleText: UIText | null = null;
  private _closeBtn: UIButton | null = null;
  private _contentContainer: UIComponent;
  private _onClose: (() => void) | null;
  private _panelWidth: number;
  private _panelHeight: number;

  constructor(screenW: number, screenH: number, options: UIDialogOptions = {}) {
    super({ width: screenW, height: screenH, interactive: true });

    this._panelWidth = options.panelWidth ?? 500;
    this._panelHeight = options.panelHeight ?? 400;
    this._onClose = options.onClose ?? null;

    // 遮罩层
    this._overlay = new Graphics();
    this._overlay.rect(0, 0, screenW, screenH);
    this._overlay.fill({
      color: Theme.colors.overlay,
      alpha: Theme.colors.overlayAlpha,
    });
    this._overlay.eventMode = "static";
    this._overlay.cursor = "default";
    if (options.closeOnOverlay !== false) {
      this._overlay.on("pointerdown", () => this.close());
    }
    this.addChild(this._overlay);

    // 面板
    this._panel = new UIPanel({
      width: this._panelWidth,
      height: this._panelHeight,
      bgColor: options.panelBgColor ?? Theme.colors.surface,
      radius: options.panelRadius ?? Theme.radius.xl,
      borderColor: Theme.colors.surfaceBorder,
      borderWidth: 1,
      shadow: true,
    });
    this._panel.x = Math.round((screenW - this._panelWidth) / 2);
    this._panel.y = Math.round((screenH - this._panelHeight) / 2);
    this._panel.eventMode = "static"; // 阻止点击穿透到遮罩
    this._panel.on("pointerdown", (e: any) => e.stopPropagation());
    this.addChild(this._panel);

    // 标题
    const headerY = Theme.spacing.xl;
    if (options.title) {
      this._titleText = new UIText({
        text: options.title,
        preset: "heading",
        x: Theme.spacing.xl,
        y: headerY,
      });
      this._panel.addChild(this._titleText);
    }

    // 关闭按钮
    if (options.showClose !== false) {
      this._closeBtn = new UIButton({
        label: "✕",
        preset: "ghost",
        style: { fontSize: Theme.fontSize.lg, paddingX: 8, paddingY: 4 },
        onClick: () => this.close(),
      });
      this._closeBtn.x =
        this._panelWidth - this._closeBtn.compWidth - Theme.spacing.md;
      this._closeBtn.y = Theme.spacing.md;
      this._panel.addChild(this._closeBtn);
    }

    // 内容容器（标题下方）
    const contentTopY = options.title
      ? headerY + (this._titleText?.compHeight ?? 0) + Theme.spacing.lg
      : Theme.spacing.xl;
    this._contentContainer = new UIContainer({
      x: Theme.spacing.xl,
      y: contentTopY,
      width: this._panelWidth - Theme.spacing.xl * 2,
      height: this._panelHeight - contentTopY - Theme.spacing.xl,
    });
    this._panel.addChild(this._contentContainer);
  }

  // ===== 内容区域 =====

  get contentArea(): UIComponent {
    return this._contentContainer;
  }

  get contentWidth(): number {
    return this._contentContainer.compWidth;
  }

  get contentHeight(): number {
    return this._contentContainer.compHeight;
  }

  // ===== 打开/关闭 =====

  open(): Promise<void> {
    this.visible = true;
    this._overlay.alpha = 0;
    this._panel.alpha = 0;
    this._panel.scale.set(0.8);

    return new Promise((resolve) => {
      gsap.to(this._overlay, { alpha: 1, duration: Theme.duration.fast });
      gsap.to(this._panel, {
        alpha: 1,
        duration: Theme.duration.normal,
        ease: Theme.ease.bounce,
      });
      gsap.to(this._panel.scale, {
        x: 1,
        y: 1,
        duration: Theme.duration.normal,
        ease: Theme.ease.bounce,
        onComplete: resolve,
      });
    });
  }

  close(): Promise<void> {
    return new Promise((resolve) => {
      gsap.to(this._overlay, { alpha: 0, duration: Theme.duration.fast });
      gsap.to(this._panel, {
        alpha: 0,
        duration: Theme.duration.fast,
        ease: Theme.ease.in,
      });
      gsap.to(this._panel.scale, {
        x: 0.85,
        y: 0.85,
        duration: Theme.duration.fast,
        ease: Theme.ease.in,
        onComplete: () => {
          this.visible = false;
          this._onClose?.();
          resolve();
        },
      });
    });
  }

  set onClose(fn: (() => void) | null) {
    this._onClose = fn;
  }
}
