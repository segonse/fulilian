// 游戏主类 — 初始化 PixiJS、管理全局状态
import { Application } from "pixi.js";
import { SceneManager } from "./SceneManager";
import { AssetLoader } from "./AssetLoader";
import { eventBus } from "./EventBus";

export class Game {
  app!: Application;
  sceneManager: SceneManager;
  assetLoader!: AssetLoader;

  private static instance: Game;

  private constructor() {
    this.sceneManager = new SceneManager();
  }

  static getInstance(): Game {
    if (!Game.instance) {
      Game.instance = new Game();
    }
    return Game.instance;
  }

  async init(): Promise<void> {
    this.app = new Application();
    await this.app.init({
      canvas: document.getElementById("game-canvas") as HTMLCanvasElement,
      width: 960,
      height: 640,
      backgroundColor: 0x0a0e1a,
      antialias: true,
      resolution: window.devicePixelRatio || 1,
      autoDensity: true,
    });

    this.assetLoader = new AssetLoader(this.app);

    // 主循环
    this.app.ticker.add((ticker) => {
      this.sceneManager.update(ticker.deltaTime);
    });

    // 监听窗口大小变化
    window.addEventListener("resize", () => this.onResize());
    this.onResize();
  }

  private onResize(): void {
    const parent = this.app.canvas.parentElement;
    if (parent) {
      const w = parent.clientWidth;
      const h = parent.clientHeight;
      this.app.renderer.resize(w, h);
      eventBus.emit("resize", { width: w, height: h });
    }
  }

  // 获取画布尺寸
  get width(): number {
    return this.app.renderer.width;
  }

  get height(): number {
    return this.app.renderer.height;
  }
}
