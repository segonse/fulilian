// UI 文本组件 — 支持自动换行、富文本样式、打字机效果
import { Text, TextStyle, TextStyleOptions } from 'pixi.js';
import gsap from 'gsap';
import { UIComponent, UIComponentOptions } from './UIComponent';
import { Theme } from '../theme/Theme';

export interface UITextOptions extends UIComponentOptions {
  text?: string;
  style?: Partial<TextStyleOptions>;
  maxWidth?: number;
  // 预设样式快捷方式
  preset?: 'title' | 'heading' | 'body' | 'caption' | 'button' | 'damage';
}

// 预设样式定义
const PRESETS: Record<string, Partial<TextStyleOptions>> = {
  title: {
    fontSize: Theme.fontSize.title,
    fontWeight: 'bold',
    fill: Theme.colors.textBright,
    dropShadow: {
      alpha: 0.5,
      angle: Math.PI / 4,
      blur: 4,
      color: 0x000000,
      distance: 2,
    },
  },
  heading: {
    fontSize: Theme.fontSize.xl,
    fontWeight: 'bold',
    fill: Theme.colors.text,
  },
  body: {
    fontSize: Theme.fontSize.md,
    fill: Theme.colors.text,
    wordWrap: true,
    lineHeight: 22,
  },
  caption: {
    fontSize: Theme.fontSize.sm,
    fill: Theme.colors.textDim,
  },
  button: {
    fontSize: Theme.fontSize.md,
    fontWeight: 'bold',
    fill: Theme.colors.textBright,
  },
  damage: {
    fontSize: Theme.fontSize.xxl,
    fontWeight: 'bold',
    fill: Theme.colors.danger,
    stroke: { color: 0x000000, width: 3 },
  },
};

export class UIText extends UIComponent {
  private _textObj: Text;
  private _typewriterTween: gsap.core.Tween | null = null;

  constructor(options: UITextOptions = {}) {
    super(options);

    // 合并预设与自定义样式
    const presetStyle = options.preset ? PRESETS[options.preset] : {};
    const mergedStyle: Partial<TextStyleOptions> = {
      fontFamily: Theme.fonts.main,
      fontSize: Theme.fontSize.md,
      fill: Theme.colors.text,
      ...presetStyle,
      ...options.style,
    };

    if (options.maxWidth) {
      mergedStyle.wordWrap = true;
      mergedStyle.wordWrapWidth = options.maxWidth;
    }

    this._textObj = new Text({
      text: options.text ?? '',
      style: new TextStyle(mergedStyle),
    });

    this.addChild(this._textObj);
    this._compWidth = this._textObj.width;
    this._compHeight = this._textObj.height;
  }

  // ===== 文本内容 =====

  get text(): string {
    return this._textObj.text;
  }

  set text(value: string) {
    this._textObj.text = value;
    this._compWidth = this._textObj.width;
    this._compHeight = this._textObj.height;
  }

  // ===== 样式修改 =====

  setColor(color: number): this {
    this._textObj.style.fill = color;
    return this;
  }

  setFontSize(size: number): this {
    this._textObj.style.fontSize = size;
    this._compWidth = this._textObj.width;
    this._compHeight = this._textObj.height;
    return this;
  }

  setMaxWidth(width: number): this {
    this._textObj.style.wordWrap = true;
    this._textObj.style.wordWrapWidth = width;
    this._compWidth = this._textObj.width;
    this._compHeight = this._textObj.height;
    return this;
  }

  // ===== 打字机效果 =====

  typewrite(text: string, charsPerSecond: number = 30): Promise<void> {
    return new Promise((resolve) => {
      this.stopTypewrite();
      const fullText = text;
      let currentLength = 0;
      this._textObj.text = '';

      const duration = fullText.length / charsPerSecond;
      const obj = { length: 0 };

      this._typewriterTween = gsap.to(obj, {
        length: fullText.length,
        duration,
        ease: 'none',
        onUpdate: () => {
          const newLength = Math.floor(obj.length);
          if (newLength !== currentLength) {
            currentLength = newLength;
            this._textObj.text = fullText.slice(0, currentLength);
            this._compWidth = this._textObj.width;
            this._compHeight = this._textObj.height;
          }
        },
        onComplete: () => {
          this._textObj.text = fullText;
          this._typewriterTween = null;
          resolve();
        },
      });
    });
  }

  // 跳过打字机效果，直接显示全文
  skipTypewrite(): void {
    if (this._typewriterTween) {
      this._typewriterTween.progress(1);
      this._typewriterTween = null;
    }
  }

  get isTyping(): boolean {
    return this._typewriterTween !== null && this._typewriterTween.isActive();
  }

  private stopTypewrite(): void {
    if (this._typewriterTween) {
      this._typewriterTween.kill();
      this._typewriterTween = null;
    }
  }

  // ===== 访问内部 Text 对象 =====

  get textObject(): Text {
    return this._textObj;
  }

  // ===== 销毁 =====

  override destroy(options?: boolean | { children?: boolean; texture?: boolean; textureSource?: boolean }): void {
    this.stopTypewrite();
    super.destroy(options);
  }
}
