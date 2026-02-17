// 新场景管理器 — 支持场景栈、过渡动画、预加载
import { Container, Graphics } from 'pixi.js';
import gsap from 'gsap';
import { Theme } from '../ui/theme/Theme';

// ===== 场景接口 =====

export interface GameScene {
  name: string;
  // 场景根容器
  container: Container;
  // 生命周期
  init(): Promise<void>;
  update(delta: number): void;
  destroy(): void;
  // 暂停/恢复（被其他场景覆盖时）
  onPause?(): void;
  onResume?(): void;
  // 窗口大小变化
  onResize?(width: number, height: number): void;
}

// ===== 场景工厂 =====

export type SceneFactory = () => GameScene;

// ===== 过渡动画类型 =====

export type TransitionType = 'fade' | 'slide_left' | 'slide_right' | 'slide_up' | 'none';

export interface TransitionOptions {
  type: TransitionType;
  duration: number;
}

const DEFAULT_TRANSITION: TransitionOptions = {
  type: 'fade',
  duration: 0.3,
};

// ===== 场景管理器 =====

export class SceneManagerNew {
  private _stack: GameScene[] = [];
  private _factories: Map<string, SceneFactory> = new Map();
  private _stage: Container;
  private _overlay: Graphics;
  private _transitioning = false;
  private _screenW: number;
  private _screenH: number;

  constructor(stage: Container, screenW: number, screenH: number) {
    this._stage = stage;
    this._screenW = screenW;
    this._screenH = screenH;

    // 过渡遮罩层
    this._overlay = new Graphics();
    this._overlay.rect(0, 0, screenW, screenH);
    this._overlay.fill({ color: 0x000000 });
    this._overlay.alpha = 0;
    this._overlay.visible = false;
    this._overlay.eventMode = 'static'; // 过渡时阻止交互
  }

  // ===== 注册场景工厂 =====

  register(name: string, factory: SceneFactory): void {
    this._factories.set(name, factory);
  }

  // ===== 当前场景 =====

  get current(): GameScene | null {
    return this._stack.length > 0 ? this._stack[this._stack.length - 1] : null;
  }

  get stackSize(): number {
    return this._stack.length;
  }

  get isTransitioning(): boolean {
    return this._transitioning;
  }

  // ===== 场景操作 =====

  // 切换场景（清除栈，推入新场景）
  async switchTo(
    name: string,
    transition: Partial<TransitionOptions> = {},
  ): Promise<void> {
    if (this._transitioning) return;
    this._transitioning = true;

    const t = { ...DEFAULT_TRANSITION, ...transition };
    const factory = this._factories.get(name);
    if (!factory) {
      console.error(`场景 "${name}" 未注册`);
      this._transitioning = false;
      return;
    }

    // 过渡动画：淡出
    await this._transitionOut(t);

    // 销毁所有旧场景
    for (const scene of this._stack) {
      this._stage.removeChild(scene.container);
      scene.destroy();
    }
    this._stack = [];

    // 创建新场景
    const newScene = factory();
    await this._initAndAddScene(newScene);

    // 过渡动画：淡入
    await this._transitionIn(t);

    this._transitioning = false;
  }

  // 推入场景（叠加在当前场景上）
  async push(
    name: string,
    transition: Partial<TransitionOptions> = {},
  ): Promise<void> {
    if (this._transitioning) return;
    this._transitioning = true;

    const t = { ...DEFAULT_TRANSITION, ...transition };
    const factory = this._factories.get(name);
    if (!factory) {
      console.error(`场景 "${name}" 未注册`);
      this._transitioning = false;
      return;
    }

    // 暂停当前场景
    const current = this.current;
    if (current) {
      current.onPause?.();
    }

    // 创建新场景
    const newScene = factory();
    await this._initAndAddScene(newScene);

    // 入场动画
    await this._animateIn(newScene, t);

    this._transitioning = false;
  }

  // 弹出顶层场景
  async pop(
    transition: Partial<TransitionOptions> = {},
  ): Promise<void> {
    if (this._transitioning || this._stack.length <= 1) return;
    this._transitioning = true;

    const t = { ...DEFAULT_TRANSITION, ...transition };
    const topScene = this._stack.pop()!;

    // 退场动画
    await this._animateOut(topScene, t);

    // 销毁
    this._stage.removeChild(topScene.container);
    topScene.destroy();

    // 恢复下层场景
    const resumed = this.current;
    if (resumed) {
      resumed.onResume?.();
    }

    this._transitioning = false;
  }

  // 替换顶层场景
  async replace(
    name: string,
    transition: Partial<TransitionOptions> = {},
  ): Promise<void> {
    if (this._transitioning) return;
    this._transitioning = true;

    const t = { ...DEFAULT_TRANSITION, ...transition };
    const factory = this._factories.get(name);
    if (!factory) {
      console.error(`场景 "${name}" 未注册`);
      this._transitioning = false;
      return;
    }

    // 过渡出
    await this._transitionOut(t);

    // 销毁顶层
    if (this._stack.length > 0) {
      const old = this._stack.pop()!;
      this._stage.removeChild(old.container);
      old.destroy();
    }

    // 创建新场景
    const newScene = factory();
    await this._initAndAddScene(newScene);

    // 过渡入
    await this._transitionIn(t);

    this._transitioning = false;
  }

  // ===== 每帧更新 =====

  update(delta: number): void {
    // 只更新顶层场景
    const top = this.current;
    if (top) {
      top.update(delta);
    }
  }

  // ===== 窗口大小变化 =====

  resize(width: number, height: number): void {
    this._screenW = width;
    this._screenH = height;

    // 更新遮罩
    this._overlay.clear();
    this._overlay.rect(0, 0, width, height);
    this._overlay.fill({ color: 0x000000 });

    // 通知所有场景
    for (const scene of this._stack) {
      scene.onResize?.(width, height);
    }
  }

  // ===== 内部方法 =====

  private async _initAndAddScene(scene: GameScene): Promise<void> {
    await scene.init();
    this._stack.push(scene);
    this._stage.addChild(scene.container);
    // 确保遮罩在最上层
    if (this._overlay.parent === this._stage) {
      this._stage.removeChild(this._overlay);
    }
    this._stage.addChild(this._overlay);
  }

  // 全屏淡出（黑屏）
  private _transitionOut(options: TransitionOptions): Promise<void> {
    if (options.type === 'none' || options.duration <= 0) {
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      this._overlay.visible = true;
      this._overlay.alpha = 0;
      gsap.to(this._overlay, {
        alpha: 1,
        duration: options.duration / 2,
        ease: 'power2.in',
        onComplete: resolve,
      });
    });
  }

  // 全屏淡入（从黑屏恢复）
  private _transitionIn(options: TransitionOptions): Promise<void> {
    if (options.type === 'none' || options.duration <= 0) {
      this._overlay.visible = false;
      this._overlay.alpha = 0;
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      gsap.to(this._overlay, {
        alpha: 0,
        duration: options.duration / 2,
        ease: 'power2.out',
        onComplete: () => {
          this._overlay.visible = false;
          resolve();
        },
      });
    });
  }

  // 单个场景入场动画
  private _animateIn(scene: GameScene, options: TransitionOptions): Promise<void> {
    if (options.type === 'none' || options.duration <= 0) {
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      const container = scene.container;
      switch (options.type) {
        case 'fade':
          container.alpha = 0;
          gsap.to(container, { alpha: 1, duration: options.duration, ease: 'power2.out', onComplete: resolve });
          break;
        case 'slide_left':
          container.x = this._screenW;
          container.alpha = 1;
          gsap.to(container, { x: 0, duration: options.duration, ease: 'power2.out', onComplete: resolve });
          break;
        case 'slide_right':
          container.x = -this._screenW;
          container.alpha = 1;
          gsap.to(container, { x: 0, duration: options.duration, ease: 'power2.out', onComplete: resolve });
          break;
        case 'slide_up':
          container.y = this._screenH;
          container.alpha = 1;
          gsap.to(container, { y: 0, duration: options.duration, ease: 'power2.out', onComplete: resolve });
          break;
        default:
          resolve();
      }
    });
  }

  // 单个场景退场动画
  private _animateOut(scene: GameScene, options: TransitionOptions): Promise<void> {
    if (options.type === 'none' || options.duration <= 0) {
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      const container = scene.container;
      switch (options.type) {
        case 'fade':
          gsap.to(container, { alpha: 0, duration: options.duration, ease: 'power2.in', onComplete: resolve });
          break;
        case 'slide_left':
          gsap.to(container, { x: -this._screenW, duration: options.duration, ease: 'power2.in', onComplete: resolve });
          break;
        case 'slide_right':
          gsap.to(container, { x: this._screenW, duration: options.duration, ease: 'power2.in', onComplete: resolve });
          break;
        case 'slide_up':
          gsap.to(container, { y: -this._screenH, duration: options.duration, ease: 'power2.in', onComplete: resolve });
          break;
        default:
          resolve();
      }
    });
  }
}
