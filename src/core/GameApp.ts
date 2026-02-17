// 新主入口 — 初始化所有系统、注册场景、启动游戏
import { Application } from "pixi.js";
import { SceneManagerNew, type GameScene } from "./SceneManager";
import { AssetLoader } from "./AssetLoader";
import { InputManager } from "./InputManager";
import { SaveManager } from "./SaveManager";
import { DataManager } from "../data/DataManager";
import { AudioManager } from "./AudioManager";

// ===== 全局单例 =====

export class GameApp {
  app!: Application;
  scenes!: SceneManagerNew;
  assets!: AssetLoader;
  audio!: AudioManager;

  // 画布尺寸
  width = 960;
  height = 640;

  // 当前选中的关卡 ID（从地图传递给战斗）
  selectedStageId: string | null = null;

  private static _instance: GameApp;
  private _sessionStart = Date.now();

  private constructor() {}

  static get instance(): GameApp {
    if (!GameApp._instance) {
      GameApp._instance = new GameApp();
    }
    return GameApp._instance;
  }

  async init(): Promise<void> {
    // 1. PixiJS Application
    this.app = new Application();
    await this.app.init({
      canvas: document.getElementById("game-canvas") as HTMLCanvasElement,
      width: this.width,
      height: this.height,
      backgroundColor: 0x0a0e1a,
      antialias: true,
      resolution: window.devicePixelRatio || 1,
      autoDensity: true,
    });

    // 2. 数据管理器
    DataManager.init();

    // 3. 存档管理器
    SaveManager.init();

    // 4. 资源加载器
    this.assets = new AssetLoader(this.app);

    // 5. 场景管理器
    this.scenes = new SceneManagerNew(this.app.stage, this.width, this.height);

    // 6. 输入管理器
    InputManager.init(this.app.canvas as HTMLCanvasElement);

    // 7. 音频管理器
    this.audio = AudioManager.getInstance();
    // 从存档恢复音量设置
    const save = SaveManager.data;
    if (save?.settings) {
      const s = save.settings as any;
      if (s.masterVolume !== undefined)
        this.audio.masterVolume = s.masterVolume;
      if (s.bgmVolume !== undefined) this.audio.bgmVolume = s.bgmVolume;
      if (s.seVolume !== undefined) this.audio.seVolume = s.seVolume;
      if (s.muted !== undefined) this.audio.muted = s.muted;
    }

    // 8. 主循环
    this.app.ticker.add((ticker) => {
      this.scenes.update(ticker.deltaTime);
    });

    // 9. 窗口大小适配
    window.addEventListener("resize", () => this._onResize());
    this._onResize();

    console.log("🎮 GameApp 初始化完成");
  }

  private _onResize(): void {
    const parent = this.app.canvas.parentElement;
    if (!parent) return;
    const w = parent.clientWidth;
    const h = parent.clientHeight;
    this.app.renderer.resize(w, h);
    this.width = w;
    this.height = h;
    this.scenes.resize(w, h);
  }

  destroy(): void {
    this.audio.destroy();
    InputManager.destroy();
    SaveManager.destroy();
    this.app.destroy(true);
  }
}
