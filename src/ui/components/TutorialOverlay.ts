// 新手引导遮罩 — 高亮指定区域 + 提示文字 + 步骤序列
import { Container, Graphics, Text } from 'pixi.js';
import gsap from 'gsap';
import { Theme } from '../theme/Theme';
import { SaveManager } from '../../core/SaveManager';

// 引导步骤定义
export interface TutorialStep {
  id: string;
  // 高亮矩形区域（屏幕坐标）
  highlight?: { x: number; y: number; w: number; h: number };
  // 提示文字
  text: string;
  // 文字位置
  textPosition?: 'top' | 'bottom' | 'center';
  // 箭头指向
  arrowDirection?: 'up' | 'down' | 'left' | 'right';
}

export class TutorialOverlay extends Container {
  private _steps: TutorialStep[] = [];
  private _currentStep = 0;
  private _overlay: Graphics | null = null;
  private _textBox: Container | null = null;
  private _onComplete: (() => void) | null = null;
  private _screenW: number;
  private _screenH: number;

  constructor(screenW: number, screenH: number) {
    super();
    this._screenW = screenW;
    this._screenH = screenH;
  }

  // 启动引导序列
  start(steps: TutorialStep[], onComplete?: () => void): void {
    this._steps = steps;
    this._currentStep = 0;
    this._onComplete = onComplete ?? null;

    // 整体可点击推进
    this.eventMode = 'static';
    this.on('pointertap', () => this._advance());

    this._showStep();
  }

  private _showStep(): void {
    // 清除旧内容
    this._clearContent();

    if (this._currentStep >= this._steps.length) {
      this._finish();
      return;
    }

    const step = this._steps[this._currentStep];

    // 半透明遮罩（挖洞高亮）
    const overlay = new Graphics();
    overlay.rect(0, 0, this._screenW, this._screenH);
    overlay.fill({ color: 0x000000, alpha: 0.6 });

    // 高亮区域（透明挖洞效果用亮色矩形模拟）
    if (step.highlight) {
      const h = step.highlight;
      // 清除高亮区域（用背景色覆盖遮罩）
      overlay.roundRect(h.x - 4, h.y - 4, h.w + 8, h.h + 8, 8);
      overlay.cut();

      // 高亮边框
      const border = new Graphics();
      border.roundRect(h.x - 4, h.y - 4, h.w + 8, h.h + 8, 8);
      border.stroke({ color: Theme.colors.accent, width: 2, alpha: 0.8 });
      this.addChild(border);

      // 脉冲动画
      gsap.to(border, { alpha: 0.4, duration: 0.8, yoyo: true, repeat: -1, ease: 'sine.inOut' });
    }

    this._overlay = overlay;
    this.addChildAt(overlay, 0);

    // 提示文字框
    const textBox = new Container();
    const pos = step.textPosition ?? 'bottom';

    const boxW = Math.min(this._screenW - 40, 400);
    const bg = new Graphics();
    bg.roundRect(0, 0, boxW, 70, 10);
    bg.fill({ color: Theme.colors.surface, alpha: 0.92 });
    bg.roundRect(0, 0, boxW, 70, 10);
    bg.stroke({ color: Theme.colors.accent, width: 1, alpha: 0.4 });
    textBox.addChild(bg);

    const txt = new Text({
      text: step.text,
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 14,
        fill: Theme.colors.textPrimary,
        wordWrap: true,
        wordWrapWidth: boxW - 24,
        lineHeight: 22,
      },
    });
    txt.x = 12;
    txt.y = 12;
    textBox.addChild(txt);

    // 步骤指示器
    const stepIndicator = new Text({
      text: `${this._currentStep + 1}/${this._steps.length}  点击继续 ▶`,
      style: { fontFamily: Theme.fonts.body, fontSize: 10, fill: Theme.colors.textDim },
    });
    stepIndicator.anchor.set(1, 0);
    stepIndicator.x = boxW - 8;
    stepIndicator.y = 52;
    textBox.addChild(stepIndicator);

    // 定位
    textBox.x = (this._screenW - boxW) / 2;
    if (pos === 'top') {
      textBox.y = 20;
    } else if (pos === 'center') {
      textBox.y = (this._screenH - 70) / 2;
    } else {
      textBox.y = this._screenH - 100;
    }

    // 如果有高亮区域，根据高亮位置调整文字位置
    if (step.highlight) {
      const h = step.highlight;
      if (h.y > this._screenH / 2) {
        textBox.y = Math.max(20, h.y - 90);
      } else {
        textBox.y = Math.min(this._screenH - 100, h.y + h.h + 16);
      }
    }

    // 入场动画
    textBox.alpha = 0;
    textBox.y += 10;
    gsap.to(textBox, { alpha: 1, y: textBox.y - 10, duration: 0.3, ease: 'power2.out' });

    this._textBox = textBox;
    this.addChild(textBox);
  }

  private _advance(): void {
    this._currentStep++;
    this._showStep();
  }

  private _clearContent(): void {
    if (this._overlay) {
      this._overlay.destroy();
      this._overlay = null;
    }
    if (this._textBox) {
      this._textBox.destroy({ children: true });
      this._textBox = null;
    }
    this.removeChildren();
  }

  private _finish(): void {
    this._clearContent();
    this.removeAllListeners();

    // 标记引导已完成
    const save = SaveManager.data;
    if (save) {
      (save as any).tutorialCompleted = true;
      SaveManager.autoSave();
    }

    if (this._onComplete) this._onComplete();
    this.destroy();
  }

  // 静态方法：检查是否需要显示引导
  static shouldShowTutorial(): boolean {
    const save = SaveManager.data;
    return save ? !(save as any).tutorialCompleted : true;
  }
}
